import logging
import re
import time
from typing import Dict, List, Optional, Tuple

import httpx

from app.core.config import settings

logger = logging.getLogger("placementpilot.ai_chat")

MAX_NOTE_CONTEXT_CHARS = 12000
MAX_HISTORY_MESSAGES = 8
MODEL_CACHE_TTL_SECONDS = 3600  # 1 hour
PROVIDER_COOLDOWN_SECONDS = 1800  # 30 minutes
REQUEST_TIMEOUT_SECONDS = 5.0

_gemini_models_cache: Tuple[float, List[str]] = (0.0, [])
_groq_models_cache: Tuple[float, List[str]] = (0.0, [])
_provider_cooldown_until: Dict[str, float] = {}


def _is_in_cooldown(provider: str) -> bool:
    return time.time() < _provider_cooldown_until.get(provider, 0.0)


def _mark_cooldown(provider: str, seconds: int = PROVIDER_COOLDOWN_SECONDS) -> None:
    _provider_cooldown_until[provider] = time.time() + seconds


def _clear_cooldown(provider: str) -> None:
    _provider_cooldown_until.pop(provider, None)


def _word_tokens(text: str) -> List[str]:
    stop = {
        "the", "and", "for", "that", "this", "with", "from", "are", "was", "were",
        "been", "have", "has", "had", "not", "but", "can", "will", "into", "their",
        "they", "them", "then", "than", "also", "more", "most", "such", "when",
        "where", "which", "while", "about", "what", "explain", "tell", "give",
    }
    return [w for w in re.findall(r"[a-zA-Z0-9_+#-]{3,}", text.lower()) if w not in stop]


def _local_fallback_reply(
    question: str,
    note_title: Optional[str] = None,
    note_subject: Optional[str] = None,
    note_text: Optional[str] = None,
    diagnostics: Optional[List[str]] = None,
) -> str:
    diag_note = ""
    if diagnostics:
        diag_note = "\n\nProvider status: " + " | ".join(diagnostics)

    if note_text:
        sentences = [
            s.strip()
            for s in re.split(r"(?<=[.!?])\s+|\n+", note_text)
            if len(s.strip()) > 20
        ]
        q_tokens = set(_word_tokens(question))
        scored: List[Tuple[float, str]] = []
        for sent in sentences:
            s_tokens = set(_word_tokens(sent))
            overlap = len(q_tokens & s_tokens)
            if overlap > 0 and q_tokens:
                scored.append((overlap / len(q_tokens), sent))
        scored.sort(key=lambda x: -x[0])
        if scored:
            excerpts = "\n".join(f"- {s}" for _, s in scored[:3])
            return (
                f"From your {note_subject or 'lecture'} notes ({note_title}):\n\n"
                f"{excerpts}"
                f"{diag_note}"
            )
        return (
            f"I searched {note_title} but couldn't find an exact keyword match for your question. "
            "Try rephrasing with key terms from your note."
            f"{diag_note}"
        )

    if diagnostics:
        return (
            "Live AI providers could not be reached for this request.\n\n"
            f"Diagnostics: {' | '.join(diagnostics)}"
        )

    return (
        "Live AI chat is currently running in Local Mode because no GEMINI_API_KEY or GROQ_API_KEY is configured yet.\n\n"
        "To activate free live AI responses:\n"
        "1. Add GROQ_API_KEY or GEMINI_API_KEY in Vercel → Project → Settings → Environment Variables.\n"
        "2. Redeploy your app."
    )


def _build_system_prompt(
    note_title: Optional[str] = None,
    note_subject: Optional[str] = None,
    note_text: Optional[str] = None,
) -> str:
    base = (
        "You are PlacementPilot AI, a concise, accurate, and encouraging study tutor "
        "for engineering students preparing for exams and campus placements. "
        "Reply clearly and concisely using neat markdown (headings, bullet points, compact tables, code blocks when useful)."
    )
    if note_text:
        clipped = note_text.strip()[:MAX_NOTE_CONTEXT_CHARS]
        return (
            f"{base}\n\n"
            f"The student is studying the following lecture note:\n"
            f"- Title: {note_title or 'Untitled Note'}\n"
            f"- Subject: {note_subject or 'General'}\n\n"
            f"--- LECTURE NOTE CONTENT ---\n{clipped}\n--- END LECTURE NOTE ---\n\n"
            "Prioritize answering accurately from the lecture note content above. "
            "If the student asks for broader intuition, examples, or placement questions, "
            "build cleanly on top of the note concepts and clearly distinguish extra context."
        )
    return base


async def _discover_groq_models(client: httpx.AsyncClient, api_key: str) -> List[str]:
    global _groq_models_cache
    now = time.time()
    cached_at, cached_models = _groq_models_cache
    if cached_models and (now - cached_at) < MODEL_CACHE_TTL_SECONDS:
        return cached_models

    discovered: List[str] = []
    try:
        resp = await client.get(
            "https://api.groq.com/openai/v1/models",
            headers={"Authorization": f"Bearer {api_key}"},
        )
        if resp.status_code == 200:
            for m in resp.json().get("data") or []:
                model_id = (m.get("id") or "").strip()
                if not model_id:
                    continue
                low = model_id.lower()
                if any(
                    bad in low
                    for bad in ("whisper", "tts", "playai", "guard", "safeguard", "embed", "audio", "vision", "orpheus")
                ):
                    continue
                discovered.append(model_id)
    except Exception as exc:
        logger.warning("Groq model discovery failed: %s", type(exc).__name__)

    if discovered:
        def _rank(mid: str) -> Tuple[int, str]:
            low = mid.lower()
            if "llama-3.1-8b" in low:
                return (0, mid)
            if "llama-3.3-70b" in low:
                return (1, mid)
            if "gpt-oss" in low or "qwen" in low:
                return (2, mid)
            if "llama" in low:
                return (3, mid)
            return (4, mid)

        discovered.sort(key=_rank)
        discovered = discovered[:3]
        _groq_models_cache = (now, discovered)
        return discovered

    return ["llama-3.1-8b-instant", settings.GROQ_MODEL.strip() or "llama-3.3-70b-versatile"]


async def _discover_gemini_models(client: httpx.AsyncClient, api_key: str) -> List[str]:
    global _gemini_models_cache
    now = time.time()
    cached_at, cached_models = _gemini_models_cache
    if cached_models and (now - cached_at) < MODEL_CACHE_TTL_SECONDS:
        return cached_models

    discovered: List[str] = []
    try:
        resp = await client.get(
            "https://generativelanguage.googleapis.com/v1beta/models",
            headers={"x-goog-api-key": api_key},
        )
        if resp.status_code == 200:
            for m in resp.json().get("models") or []:
                methods = m.get("supportedGenerationMethods") or []
                name = (m.get("name") or "").replace("models/", "").strip()
                if not name or "generateContent" not in methods:
                    continue
                low = name.lower()
                if any(
                    bad in low
                    for bad in ("embed", "imagen", "veo", "aqa", "tts", "audio", "live", "whisper", "robotics", "computer-use", "image")
                ):
                    continue
                discovered.append(name)
    except Exception as exc:
        logger.warning("Gemini model discovery failed: %s", type(exc).__name__)

    if discovered:
        def _rank(name: str) -> Tuple[int, str]:
            low = name.lower()
            if "flash" in low and "lite" not in low and "preview" not in low and "exp" not in low:
                return (0, name)
            if "flash" in low and "preview" not in low and "exp" not in low:
                return (1, name)
            if "flash" in low:
                return (2, name)
            return (3, name)

        discovered.sort(key=_rank)
        discovered = discovered[:2]
        _gemini_models_cache = (now, discovered)
        return discovered

    return [settings.GEMINI_MODEL.strip() or "gemini-2.5-flash", "gemini-2.0-flash"]


async def _call_groq(
    system_prompt: str,
    history: List[Dict[str, str]],
    user_message: str,
) -> Tuple[Optional[str], Optional[str]]:
    api_key = settings.GROQ_API_KEY.strip()
    if not api_key:
        return None, None
    if _is_in_cooldown("groq"):
        return None, None

    messages: List[Dict[str, str]] = [{"role": "system", "content": system_prompt}]
    for msg in history[-MAX_HISTORY_MESSAGES:]:
        role = "assistant" if msg["role"] == "assistant" else "user"
        messages.append({"role": role, "content": msg["content"]})
    messages.append({"role": "user", "content": user_message})

    errors: List[str] = []
    # Try cached/fast default directly FIRST — zero extra /models round-trip on warm requests!
    initial_models = _groq_models_cache[1] or [
        "llama-3.1-8b-instant",
        settings.GROQ_MODEL.strip() or "llama-3.3-70b-versatile",
    ]
    tried = set()

    async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT_SECONDS) as client:
        for model in initial_models:
            tried.add(model)
            res, err, status = await _groq_post(client, api_key, model, messages)
            if res:
                _clear_cooldown("groq")
                return res, None
            if err:
                errors.append(err)
            if status in (401, 403):
                _mark_cooldown("groq")
                return None, f"Groq [{'; '.join(errors[:2])}]"

        # Only discover dynamically if fast defaults failed with 400/404
        for model in await _discover_groq_models(client, api_key):
            if model in tried:
                continue
            res, err, status = await _groq_post(client, api_key, model, messages)
            if res:
                _clear_cooldown("groq")
                return res, None
            if err:
                errors.append(err)
            if status in (401, 403):
                break

    _mark_cooldown("groq", 120)
    return None, f"Groq [{'; '.join(errors[:2]) or 'no response'}]"


async def _groq_post(
    client: httpx.AsyncClient,
    api_key: str,
    model: str,
    messages: List[Dict[str, str]],
) -> Tuple[Optional[str], Optional[str], int]:
    payload = {
        "model": model,
        "messages": messages,
        "temperature": 0.5,
        "max_tokens": 900,
    }
    try:
        resp = await client.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json=payload,
        )
        if resp.status_code == 200:
            choices = resp.json().get("choices") or []
            if choices:
                text = (choices[0].get("message", {}).get("content") or "").strip()
                if text:
                    return text, None, 200
            return None, f"{model}: empty", 200
        msg = ""
        try:
            msg = (resp.json().get("error") or {}).get("message", "")[:70]
        except Exception:
            pass
        return None, f"{model}: HTTP {resp.status_code}" + (f" ({msg})" if msg else ""), resp.status_code
    except Exception as exc:
        return None, f"{model}: {type(exc).__name__}", 0


async def _call_gemini(
    system_prompt: str,
    history: List[Dict[str, str]],
    user_message: str,
) -> Tuple[Optional[str], Optional[str]]:
    api_key = settings.effective_gemini_key
    if not api_key:
        return None, None
    if _is_in_cooldown("gemini"):
        return None, None

    contents: List[Dict] = []
    for msg in history[-MAX_HISTORY_MESSAGES:]:
        role = "model" if msg["role"] == "assistant" else "user"
        contents.append({"role": role, "parts": [{"text": msg["content"]}]})
    contents.append({"role": "user", "parts": [{"text": user_message}]})

    payload = {
        "system_instruction": {"parts": [{"text": system_prompt}]},
        "contents": contents,
        "generationConfig": {
            "temperature": 0.5,
            "maxOutputTokens": 900,
        },
    }

    errors: List[str] = []
    initial_models = _gemini_models_cache[1] or [settings.GEMINI_MODEL.strip() or "gemini-2.5-flash"]
    tried = set()

    async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT_SECONDS) as client:
        for model in initial_models:
            tried.add(model)
            res, err, status = await _gemini_post(client, api_key, model, payload)
            if res:
                _clear_cooldown("gemini")
                return res, None
            if err:
                errors.append(err)
            if status in (401, 403):
                _mark_cooldown("gemini")
                return None, f"Gemini [{'; '.join(errors[:2])}]"

        for model in await _discover_gemini_models(client, api_key):
            if model in tried:
                continue
            res, err, status = await _gemini_post(client, api_key, model, payload)
            if res:
                _clear_cooldown("gemini")
                return res, None
            if err:
                errors.append(err)
            if status in (401, 403):
                break

    _mark_cooldown("gemini", 1800)
    return None, f"Gemini [{'; '.join(errors[:2]) or 'no response'}]"


async def _gemini_post(
    client: httpx.AsyncClient,
    api_key: str,
    model: str,
    payload: Dict,
) -> Tuple[Optional[str], Optional[str], int]:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    try:
        resp = await client.post(
            url,
            headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
            json=payload,
        )
        if resp.status_code == 200:
            candidates = resp.json().get("candidates") or []
            if candidates:
                parts = candidates[0].get("content", {}).get("parts") or []
                text = "".join(p.get("text", "") for p in parts).strip()
                if text:
                    return text, None, 200
            return None, f"{model}: empty", 200
        msg = ""
        try:
            msg = (resp.json().get("error") or {}).get("message", "")[:70]
        except Exception:
            pass
        return None, f"{model}: HTTP {resp.status_code}" + (f" ({msg})" if msg else ""), resp.status_code
    except Exception as exc:
        return None, f"{model}: {type(exc).__name__}", 0


def get_ai_status() -> Dict[str, object]:
    has_gemini = bool(settings.effective_gemini_key)
    has_groq = bool(settings.GROQ_API_KEY.strip())
    if has_groq and not _is_in_cooldown("groq"):
        active = "groq"
    elif has_gemini and not _is_in_cooldown("gemini"):
        active = "gemini"
    elif has_groq:
        active = "groq"
    elif has_gemini:
        active = "gemini"
    else:
        active = "local"
    return {
        "live_ai_enabled": has_gemini or has_groq,
        "active_provider": active,
        "has_gemini": has_gemini,
        "has_groq": has_groq,
    }


async def generate_chat_reply(
    user_message: str,
    history: List[Dict[str, str]],
    note_title: Optional[str] = None,
    note_subject: Optional[str] = None,
    note_text: Optional[str] = None,
) -> Tuple[str, str]:
    """
    Ultra-fast routing:
    Tries Groq first (sub-second LPU inference, direct model call with zero /models overhead),
    falls back to Gemini if Groq is unavailable, and finally falls back cleanly to local mode.
    Failing providers are placed in cooldown so subsequent messages stay instant.
    """
    system_prompt = _build_system_prompt(note_title, note_subject, note_text)
    diagnostics: List[str] = []

    groq_reply, groq_err = await _call_groq(system_prompt, history, user_message)
    if groq_reply:
        return groq_reply, "groq"
    if groq_err:
        diagnostics.append(groq_err)

    gemini_reply, gemini_err = await _call_gemini(system_prompt, history, user_message)
    if gemini_reply:
        return gemini_reply, "gemini"
    if gemini_err:
        diagnostics.append(gemini_err)

    return _local_fallback_reply(user_message, note_title, note_subject, note_text, diagnostics), "local"

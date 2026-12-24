import logging
import re
import time
from typing import Dict, List, Optional, Tuple

import httpx

from app.core.config import settings

logger = logging.getLogger("placementpilot.ai_chat")

MAX_NOTE_CONTEXT_CHARS = 18000
MAX_HISTORY_MESSAGES = 12
MODEL_CACHE_TTL_SECONDS = 3600  # 1 hour

_gemini_models_cache: Tuple[float, List[str]] = (0.0, [])
_groq_models_cache: Tuple[float, List[str]] = (0.0, [])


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
        "1. Add GEMINI_API_KEY in Vercel → Project → Settings → Environment Variables.\n"
        "2. Optionally add GROQ_API_KEY as a fast backup.\n"
        "3. Redeploy your app."
    )


def _build_system_prompt(
    note_title: Optional[str] = None,
    note_subject: Optional[str] = None,
    note_text: Optional[str] = None,
) -> str:
    base = (
        "You are PlacementPilot AI, a concise, accurate, and encouraging study tutor "
        "for engineering students preparing for exams and campus placements. "
        "Use clear formatting with short paragraphs or bullet points when helpful."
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
            raw_models = resp.json().get("models") or []
            for m in raw_models:
                methods = m.get("supportedGenerationMethods") or []
                name = (m.get("name") or "").replace("models/", "").strip()
                if not name or "generateContent" not in methods:
                    continue
                low = name.lower()
                # Skip image, audio, tts, embedding, robotics, computer-use, or preview-only exotic models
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
            if "pro" in low and "preview" not in low:
                return (3, name)
            return (4, name)

        discovered.sort(key=_rank)
        # Keep top 5 candidates
        discovered = discovered[:5]
        _gemini_models_cache = (now, discovered)
        return discovered

    return [settings.GEMINI_MODEL.strip() or "gemini-2.5-flash", "gemini-2.0-flash"]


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
            raw_models = resp.json().get("data") or []
            for m in raw_models:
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
            if "llama-3.3-70b" in low:
                return (0, mid)
            if "llama-3.1-8b" in low:
                return (1, mid)
            if "gpt-oss" in low or "qwen" in low:
                return (2, mid)
            if "llama" in low:
                return (3, mid)
            return (4, mid)

        discovered.sort(key=_rank)
        discovered = discovered[:5]
        _groq_models_cache = (now, discovered)
        return discovered

    return [settings.GROQ_MODEL.strip() or "llama-3.3-70b-versatile", "llama-3.1-8b-instant"]


async def _call_gemini(
    system_prompt: str,
    history: List[Dict[str, str]],
    user_message: str,
) -> Tuple[Optional[str], Optional[str]]:
    api_key = settings.effective_gemini_key
    if not api_key:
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
            "temperature": 0.6,
            "maxOutputTokens": 1024,
        },
    }

    errors: List[str] = []
    async with httpx.AsyncClient(timeout=8.0) as client:
        models_to_try = await _discover_gemini_models(client, api_key)
        for model in models_to_try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
            try:
                resp = await client.post(
                    url,
                    headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
                    json=payload,
                )
                if resp.status_code == 200:
                    data = resp.json()
                    candidates = data.get("candidates") or []
                    if candidates:
                        parts = candidates[0].get("content", {}).get("parts") or []
                        text = "".join(p.get("text", "") for p in parts).strip()
                        if text:
                            return text, None
                    errors.append(f"{model}: empty")
                else:
                    msg = ""
                    try:
                        msg = (resp.json().get("error") or {}).get("message", "")[:70]
                    except Exception:
                        pass
                    errors.append(f"{model}: HTTP {resp.status_code}" + (f" ({msg})" if msg else ""))
                    if resp.status_code in (401, 403):
                        break
            except Exception as exc:
                errors.append(f"{model}: {type(exc).__name__}")
    return None, f"Gemini [{'; '.join(errors[:2]) or 'no response'}]"


async def _call_groq(
    system_prompt: str,
    history: List[Dict[str, str]],
    user_message: str,
) -> Tuple[Optional[str], Optional[str]]:
    api_key = settings.GROQ_API_KEY.strip()
    if not api_key:
        return None, None

    messages: List[Dict[str, str]] = [{"role": "system", "content": system_prompt}]
    for msg in history[-MAX_HISTORY_MESSAGES:]:
        role = "assistant" if msg["role"] == "assistant" else "user"
        messages.append({"role": role, "content": msg["content"]})
    messages.append({"role": "user", "content": user_message})

    errors: List[str] = []
    async with httpx.AsyncClient(timeout=8.0) as client:
        models_to_try = await _discover_groq_models(client, api_key)
        for model in models_to_try:
            payload = {
                "model": model,
                "messages": messages,
                "temperature": 0.6,
                "max_tokens": 1024,
            }
            try:
                resp = await client.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                    json=payload,
                )
                if resp.status_code == 200:
                    data = resp.json()
                    choices = data.get("choices") or []
                    if choices:
                        text = (choices[0].get("message", {}).get("content") or "").strip()
                        if text:
                            return text, None
                    errors.append(f"{model}: empty")
                else:
                    msg = ""
                    try:
                        msg = (resp.json().get("error") or {}).get("message", "")[:70]
                    except Exception:
                        pass
                    errors.append(f"{model}: HTTP {resp.status_code}" + (f" ({msg})" if msg else ""))
                    if resp.status_code in (401, 403):
                        break
            except Exception as exc:
                errors.append(f"{model}: {type(exc).__name__}")
    return None, f"Groq [{'; '.join(errors[:2]) or 'no response'}]"


def get_ai_status() -> Dict[str, object]:
    has_gemini = bool(settings.effective_gemini_key)
    has_groq = bool(settings.GROQ_API_KEY.strip())
    if has_gemini:
        active = "gemini"
    elif has_groq:
        active = "groq"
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
    Returns (reply_text, provider_name) where provider_name is 'gemini' | 'groq' | 'local'.
    Dynamically discovers live active models from Gemini & Groq so retired models never break chat.
    """
    system_prompt = _build_system_prompt(note_title, note_subject, note_text)
    diagnostics: List[str] = []

    gemini_reply, gemini_err = await _call_gemini(system_prompt, history, user_message)
    if gemini_reply:
        return gemini_reply, "gemini"
    if gemini_err:
        diagnostics.append(gemini_err)

    groq_reply, groq_err = await _call_groq(system_prompt, history, user_message)
    if groq_reply:
        return groq_reply, "groq"
    if groq_err:
        diagnostics.append(groq_err)

    return _local_fallback_reply(user_message, note_title, note_subject, note_text, diagnostics), "local"

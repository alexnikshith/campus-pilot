import logging
import re
from typing import Dict, List, Optional, Tuple

import httpx

from app.core.config import settings

logger = logging.getLogger("placementpilot.ai_chat")

MAX_NOTE_CONTEXT_CHARS = 18000
MAX_HISTORY_MESSAGES = 12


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
            f"Diagnostics: {' | '.join(diagnostics)}\n\n"
            "Check your GEMINI_API_KEY and GROQ_API_KEY values in Vercel → Settings → Environment Variables "
            "(make sure they are active, valid API keys with no extra spaces) and redeploy."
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


async def _call_gemini(
    system_prompt: str,
    history: List[Dict[str, str]],
    user_message: str,
) -> Tuple[Optional[str], Optional[str]]:
    api_key = settings.effective_gemini_key
    if not api_key:
        return None, None

    models_to_try = [settings.GEMINI_MODEL.strip() or "gemini-2.5-flash"]
    for fallback_model in ("gemini-2.0-flash", "gemini-1.5-flash"):
        if fallback_model not in models_to_try:
            models_to_try.append(fallback_model)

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

    last_err = "no response"
    async with httpx.AsyncClient(timeout=6.0) as client:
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
                    last_err = f"{model}: empty reply"
                else:
                    msg = ""
                    try:
                        msg = (resp.json().get("error") or {}).get("message", "")[:90]
                    except Exception:
                        pass
                    last_err = f"{model}: HTTP {resp.status_code}" + (f" ({msg})" if msg else "")
                    logger.warning("Gemini error: %s", last_err)
                    if resp.status_code in (401, 403):
                        break
            except Exception as exc:
                last_err = f"{model}: {type(exc).__name__}"
                logger.warning("Gemini exception: %s", last_err)
                break
    return None, f"Gemini [{last_err}]"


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

    models_to_try = [settings.GROQ_MODEL.strip() or "llama-3.3-70b-versatile"]
    for fb in ("llama-3.1-8b-instant", "gemma2-9b-it"):
        if fb not in models_to_try:
            models_to_try.append(fb)

    last_err = "no response"
    async with httpx.AsyncClient(timeout=6.0) as client:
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
                    last_err = f"{model}: empty reply"
                else:
                    msg = ""
                    try:
                        msg = (resp.json().get("error") or {}).get("message", "")[:90]
                    except Exception:
                        pass
                    last_err = f"{model}: HTTP {resp.status_code}" + (f" ({msg})" if msg else "")
                    logger.warning("Groq error: %s", last_err)
                    if resp.status_code in (401, 403):
                        break
            except Exception as exc:
                last_err = f"{model}: {type(exc).__name__}"
                logger.warning("Groq exception: %s", last_err)
                break
    return None, f"Groq [{last_err}]"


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
    Tries Gemini first, then Groq, then falls back cleanly to local note matching.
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

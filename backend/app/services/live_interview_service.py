import json
import re
from decimal import Decimal
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy.orm import Session

from app.models.mock_interview import MockInterview
from app.models.resume import Resume
from app.models.user import User
from app.services.ai_chat_service import _call_gemini, _call_groq


COMPANY_PRESETS: Dict[str, Dict[str, str]] = {
    "general": {
        "label": "Standard Loop",
        "rubric": "Evaluate balanced technical accuracy, communication clarity, and practical engineering depth.",
    },
    "google": {
        "label": "Google Style",
        "rubric": "Emphasize optimal time/space complexity, edge cases, clean algorithms, dry-run thinking, and scalability like a Google L3/L4 interviewer.",
    },
    "amazon": {
        "label": "Amazon LP Style",
        "rubric": "Blend technical depth with Amazon Leadership Principles (Ownership, Customer Obsession, Dive Deep, Bias for Action, Deliver Results). Ask STAR-method follow-ups (Situation, Task, Action, Result).",
    },
    "microsoft": {
        "label": "Microsoft Style",
        "rubric": "Focus on practical problem solving, clean OOP/system fundamentals, debugging mindset, edge cases, and collaborative communication.",
    },
    "tcs_infosys": {
        "label": "TCS / Infosys Campus",
        "rubric": "Conduct a realistic campus placement interview covering core CS fundamentals (DBMS, OS, OOP, CN), basic coding logic, resume project walkthrough, and clear HR fit.",
    },
    "startup": {
        "label": "Startup Full-Stack",
        "rubric": "Focus on pragmatic end-to-end engineering, API/database trade-offs, shipping speed, production debugging, and product ownership.",
    },
}


def _load_latest_resume_context(db: Optional[Session], user: User) -> Tuple[Optional[str], str]:
    if not db:
        return None, ""
    try:
        latest = (
            db.query(Resume)
            .filter(Resume.user_id == user.id)
            .order_by(Resume.updated_at.desc(), Resume.id.desc())
            .first()
        )
        if not latest:
            return None, ""
        skills = ", ".join(str(s) for s in (latest.extracted_skills or [])[:20])
        excerpt = (latest.extracted_text or "").strip()[:1400]
        if not skills and not excerpt:
            return None, ""
        parts = [f"Candidate Resume ({latest.original_filename}):"]
        if skills:
            parts.append(f"- Detected Skills: {skills}")
        if excerpt:
            parts.append(f"- Resume Excerpt:\n{excerpt}")
        return latest.original_filename, "\n".join(parts)
    except Exception:
        return None, ""


def _extract_json_block(text: str) -> Optional[Dict[str, Any]]:
    cleaned = text.strip()
    fence = re.search(r"```(?:json)?\s*(\{.*\})\s*```", cleaned, re.DOTALL)
    if fence:
        cleaned = fence.group(1)
    else:
        brace = re.search(r"\{.*\}", cleaned, re.DOTALL)
        if brace:
            cleaned = brace.group(0)
    try:
        parsed = json.loads(cleaned)
        return parsed if isinstance(parsed, dict) else None
    except json.JSONDecodeError:
        return None


async def _run_llm(system_prompt: str, history: List[Dict[str, str]], prompt: str) -> Tuple[Optional[str], str]:
    groq_reply, _ = await _call_groq(system_prompt, history, prompt)
    if groq_reply:
        return groq_reply, "groq"
    gemini_reply, _ = await _call_gemini(system_prompt, history, prompt)
    if gemini_reply:
        return gemini_reply, "gemini"
    return None, "local"


_FALLBACK_QUESTIONS: Dict[str, List[str]] = {
    "Technical DSA & CS": [
        "Explain how a Hash Map handles collisions and when its lookup time can degrade from O(1) to O(n).",
        "What is the difference between a process and a thread, and why is thread context switching cheaper?",
        "Walk me through finding a cycle in a linked list using O(1) extra space.",
        "Explain ACID properties in DBMS with one concrete real-world transaction example.",
        "When would you choose BFS over DFS on a graph?",
        "What happens step by step during a TCP 3-way handshake and TLS negotiation?",
        "Explain the difference between dynamic programming and greedy algorithms with an example.",
    ],
    "System Design": [
        "Design a URL shortener like bit.ly. How would you generate short codes and handle high read traffic?",
        "How would you design a rate limiter for a public REST API supporting thousands of requests per second?",
        "Explain how you would scale a relational database when reads vastly outnumber writes.",
        "Design a notification service that delivers email, SMS, and push alerts reliably.",
        "What trade-offs guide choosing between SQL and NoSQL for a campus marketplace?",
    ],
    "HR / Behavioral": [
        "Tell me about yourself and one technical project you're most proud of.",
        "Describe a tough bug or deadline crunch you faced. What actions did you take and what was the outcome?",
        "Tell me about a time you disagreed with a teammate's approach. How did you resolve it?",
        "What is one technical weakness you've actively worked to improve recently?",
        "Why are you interested in this role and where do you want to grow in the next 2 years?",
    ],
    "Mixed Full Loop": [
        "Give me a quick intro about your favorite engineering project and the hardest trade-off in it.",
        "Explain how you would design an LRU cache with O(1) get and put operations.",
        "What is the difference between 3NF and BCNF in database normalization?",
        "Describe a time you worked under pressure with a team to deliver a result.",
        "How would you troubleshoot an API endpoint that suddenly becomes slow in production?",
    ],
}


async def run_live_interview_turn(
    user: User,
    role: str,
    category: str,
    difficulty: str,
    total_questions: int,
    question_number: int,
    messages: List[Dict[str, str]],
    db: Optional[Session] = None,
    company_style: str = "general",
    use_resume: bool = True,
) -> Dict[str, Any]:
    first_name = (user.full_name or "Candidate").split(" ")[0]
    is_start = len(messages) == 0
    is_final_reply = question_number > total_questions

    preset = COMPANY_PRESETS.get(company_style, COMPANY_PRESETS["general"])
    resume_filename, resume_context = (
        _load_latest_resume_context(db, user) if use_resume else (None, "")
    )

    if is_final_reply:
        return {
            "reply": (
                f"Thanks for completing all {total_questions} questions, {first_name}! "
                "I have everything I need. Click **Generate Analysis & Score** to view your full interview evaluation."
            ),
            "question_number": total_questions,
            "is_complete": True,
            "provider": "system",
            "company_style": company_style,
            "resume_used": resume_filename,
        }

    resume_block = (
        f"\n\n{resume_context}\n"
        "- Personalize at least 1–2 questions directly around projects, skills, or internships from the candidate's resume above!"
        if resume_context
        else ""
    )

    system_prompt = (
        f"You are an experienced, friendly, realistic technical interviewer conducting a LIVE {difficulty} "
        f"{category} interview ({preset['label']}) for a **{role}** position with candidate **{first_name}**.\n"
        f"Interview Style Guidance: {preset['rubric']}\n\n"
        f"Rules:\n"
        f"- Speak naturally like a real interviewer (NOT a robot, NO rubrics or scores during the interview).\n"
        f"- Keep each turn concise (3–6 lines max).\n"
        f"- Ask **ONE** clear question at a time.\n"
        f"- If this is Question 1, greet {first_name} briefly and ask Question 1.\n"
        f"- If this is after a candidate answer, briefly react to something specific they said (1 short sentence of praise or constructive nudge), then ask Question {question_number} of {total_questions} (can be a natural follow-up or a new relevant topic).\n"
        f"- Never give away the full solution during the interview."
        f"{resume_block}"
    )

    if is_start:
        prompt = f"Start the interview now. Greet {first_name} and ask Question 1 of {total_questions}."
        history: List[Dict[str, str]] = []
    else:
        history = messages[:-1]
        prompt = messages[-1]["content"]

    reply, provider = await _run_llm(system_prompt, history, prompt)
    if not reply:
        bank = _FALLBACK_QUESTIONS.get(category, _FALLBACK_QUESTIONS["Mixed Full Loop"])
        q = bank[(question_number - 1) % len(bank)]
        if is_start:
            reply = f"Hi {first_name}, welcome to your live **{role}** {category} interview ({preset['label']})! Let's jump right in.\n\n**Question {question_number} of {total_questions}:** {q}"
        else:
            reply = f"Got it, thanks for sharing your reasoning.\n\n**Question {question_number} of {total_questions}:** {q}"

    return {
        "reply": reply,
        "question_number": question_number,
        "is_complete": False,
        "provider": provider,
        "company_style": company_style,
        "resume_used": resume_filename,
    }


async def analyze_and_save_live_interview(
    db: Session,
    user: User,
    role: str,
    category: str,
    difficulty: str,
    messages: List[Dict[str, str]],
    delivery_metrics: Optional[Dict[str, Any]] = None,
    company_style: str = "general",
    resume_filename: Optional[str] = None,
) -> MockInterview:
    preset = COMPANY_PRESETS.get(company_style, COMPANY_PRESETS["general"])
    candidate_turns = [m["content"] for m in messages if m.get("role") == "user"]
    transcript_lines = [
        f"{'Interviewer' if m.get('role') == 'assistant' else 'Candidate'}: {m.get('content', '')}"
        for m in messages
    ]
    transcript = "\n".join(transcript_lines)[:12000]

    delivery_context = ""
    if delivery_metrics:
        delivery_context = (
            f"\nDELIVERY METRICS (recorded live):\n"
            f"- Total speaking time: {delivery_metrics.get('total_duration_sec', 0)}s\n"
            f"- Average speaking pace: {delivery_metrics.get('avg_wpm', 0)} WPM (ideal is 120-160 WPM)\n"
            f"- Total filler words: {delivery_metrics.get('total_filler_words', 0)}\n"
            f"- Filler word breakdown: {json.dumps(delivery_metrics.get('filler_breakdown', {}))}\n"
            f"- Voice recorded answers: {delivery_metrics.get('voice_turns', 0)} of {len(candidate_turns)}\n"
        )

    system_prompt = (
        "You are a senior hiring committee interviewer evaluating a completed live interview transcript.\n"
        "Respond ONLY with a valid JSON object matching this exact schema (no markdown commentary outside JSON):\n"
        "{\n"
        '  "technical_accuracy_score": 7.5,\n'
        '  "clarity_score": 8.0,\n'
        '  "completeness_score": 7.0,\n'
        '  "overall_score": 7.5,\n'
        '  "hire_verdict": "Hire",\n'
        '  "summary": "2-3 sentence honest executive assessment.",\n'
        '  "strengths": ["specific strength 1", "specific strength 2"],\n'
        '  "improvements": ["specific improvement 1", "specific improvement 2"],\n'
        '  "communication_tips": ["specific coaching tip on pace, structure, or clarity"],\n'
        '  "question_reviews": [\n'
        '    {\n'
        '      "question": "short question text",\n'
        '      "score": 7.5,\n'
        '      "your_summary": "1 sentence summarizing what the candidate covered",\n'
        '      "feedback": "1-2 sentence targeted critique on gaps or strengths",\n'
        '      "ideal_answer": "concise 2-4 sentence model answer a strong candidate would give"\n'
        '    }\n'
        '  ]\n'
        "}\n"
        'hire_verdict must be one of: "Strong Hire", "Hire", "Lean Hire", "Needs Prep". '
        "Be honest and fair — if answers are very short, vague, or off-topic, score lower (2-5). "
        "Include one item in question_reviews for every question the candidate answered."
    )

    prompt = (
        f"Role: {role}\nInterview Type: {category}\nDifficulty: {difficulty}\n"
        f"Company Style Bar: {preset['label']} — {preset['rubric']}\n"
        f"{f'Resume Used: {resume_filename}' + chr(10) if resume_filename else ''}"
        f"{delivery_context}\n"
        f"TRANSCRIPT:\n{transcript}"
    )

    raw_reply, provider = await _run_llm(system_prompt, [], prompt)
    parsed = _extract_json_block(raw_reply) if raw_reply else None

    def _clamp(val: Any, default: float = 6.0) -> float:
        try:
            return round(max(0.0, min(10.0, float(val))), 1)
        except Exception:
            return default

    if parsed:
        tech = _clamp(parsed.get("technical_accuracy_score"))
        clarity = _clamp(parsed.get("clarity_score"))
        completeness = _clamp(parsed.get("completeness_score"))
        overall = _clamp(parsed.get("overall_score"), round((tech * 0.45 + clarity * 0.25 + completeness * 0.30), 1))
        verdict = str(parsed.get("hire_verdict") or ("Hire" if overall >= 7 else "Needs Prep"))
        if verdict not in ("Strong Hire", "Hire", "Lean Hire", "Needs Prep"):
            verdict = "Strong Hire" if overall >= 8.5 else "Hire" if overall >= 7 else "Lean Hire" if overall >= 5.5 else "Needs Prep"
        summary = str(parsed.get("summary") or "Completed live mock interview session.")
        strengths = [str(s) for s in (parsed.get("strengths") or [])][:5]
        improvements = [str(s) for s in (parsed.get("improvements") or [])][:5]
        comm_tips = [str(s) for s in (parsed.get("communication_tips") or [])][:4]
        raw_reviews = parsed.get("question_reviews") if isinstance(parsed.get("question_reviews"), list) else []
        reviews = []
        for rv in raw_reviews:
            if isinstance(rv, dict):
                reviews.append({
                    "question": str(rv.get("question") or "Interview Question"),
                    "score": _clamp(rv.get("score"), overall),
                    "your_summary": str(rv.get("your_summary") or ""),
                    "feedback": str(rv.get("feedback") or ""),
                    "ideal_answer": str(rv.get("ideal_answer") or ""),
                })
        is_ai = True
    else:
        # Clean deterministic fallback if offline
        total_words = sum(len(t.split()) for t in candidate_turns)
        avg_words = total_words / max(1, len(candidate_turns))
        tech = round(min(9.0, 4.0 + avg_words / 18.0), 1)
        clarity = round(min(9.0, 4.5 + avg_words / 22.0), 1)
        completeness = round(min(9.0, 3.8 + len(candidate_turns) * 0.8), 1)
        overall = round((tech * 0.45 + clarity * 0.25 + completeness * 0.30), 1)
        verdict = "Hire" if overall >= 7 else "Lean Hire" if overall >= 5.5 else "Needs Prep"
        summary = f"Completed {len(candidate_turns)} live interview turns ({total_words} words total). Provide concrete examples and complexity trade-offs to raise your score."
        strengths = ["Completed live interview conversation cleanly", "Engaged across multiple prompts"]
        improvements = ["Expand answers with trade-offs and real examples", "Quantify outcomes using the STAR structure"]
        comm_tips = ["Aim for 120–160 words per minute with concise pauses between key points."]
        reviews = []
        is_ai = False

    record = MockInterview(
        user_id=user.id,
        role=role,
        category=f"Live: {category}",
        question_text=f"Live {difficulty} {category} Interview ({len(candidate_turns)} answers)",
        student_answer=transcript,
        technical_accuracy_score=Decimal(str(tech)),
        clarity_score=Decimal(str(clarity)),
        completeness_score=Decimal(str(completeness)),
        overall_score=Decimal(str(overall)),
        evaluation_rubric={
            "hire_verdict": verdict,
            "difficulty": difficulty,
            "provider": provider,
            "company_style": company_style,
            "company_label": preset["label"],
            "resume_used": resume_filename,
            "question_reviews": reviews,
            "delivery_metrics": delivery_metrics or {},
            "communication_tips": comm_tips,
            "transcript": messages,
        },
        feedback_json={
            "summary": summary,
            "strengths": strengths,
            "improvements": improvements,
            "communication_tips": comm_tips,
            "word_count": sum(len(t.split()) for t in candidate_turns),
            "hire_verdict": verdict,
            "delivery_metrics": delivery_metrics or {},
        },
        is_ai_evaluated=is_ai,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record

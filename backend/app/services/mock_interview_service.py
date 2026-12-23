import re
from decimal import Decimal
from typing import Any, Dict, List, Optional
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import EntityNotFoundException, ForbiddenException
from app.models.mock_interview import MockInterview
from app.models.user import User
from app.schemas.mock_interview import (
    InterviewQuestionPrompt,
    MockInterviewResponse,
    MockInterviewStats,
    MockInterviewSubmitRequest,
)

QUESTION_BANK: List[Dict[str, Any]] = [
    {
        "id": "tf-1",
        "category": "Technical Fundamentals",
        "difficulty": "Medium",
        "question_text": "Explain the difference between optimistic and pessimistic locking in database transaction management, and when you would choose each.",
        "keywords": ["conflict", "version", "timestamp", "commit", "lock", "read", "contention", "rollback", "concurrent"],
        "suggested_points": ["Optimistic checks version/timestamp at commit time", "Pessimistic acquires locks during read/write", "Low vs high contention trade-off"],
    },
    {
        "id": "tf-2",
        "category": "DBMS",
        "difficulty": "Medium",
        "question_text": "What is the difference between 3NF and BCNF? Give an example scenario where BCNF sacrifices dependency preservation.",
        "keywords": ["superkey", "candidate", "functional", "dependency", "transitive", "lossless", "preservation", "decomposition", "redundant"],
        "suggested_points": ["3NF allows prime RHS", "BCNF mandates determinant is a superkey", "Both ensure lossless join; only 3NF guarantees dependency preservation"],
    },
    {
        "id": "os-1",
        "category": "Operating Systems",
        "difficulty": "Hard",
        "question_text": "What is the difference between a process and a thread? How does context switching cost compare between the two?",
        "keywords": ["memory", "address", "space", "stack", "heap", "shared", "tlb", "cache", "context", "switch", "lightweight", "pcb"],
        "suggested_points": ["Isolated vs shared address space", "Shared code/data/heap, separate stack/registers", "Thread switch avoids flushing page tables/TLB"],
    },
    {
        "id": "os-2",
        "category": "Operating Systems",
        "difficulty": "Medium",
        "question_text": "Describe the four Coffman conditions for deadlock and explain one practical strategy to prevent deadlocks in production systems.",
        "keywords": ["mutual", "exclusion", "hold", "wait", "preemption", "circular", "ordering", "timeout", "banker", "resource"],
        "suggested_points": ["Name all four Coffman conditions", "Break circular wait via global lock ordering", "Discuss timeouts or Banker's algorithm"],
    },
    {
        "id": "cn-1",
        "category": "Computer Networks",
        "difficulty": "Medium",
        "question_text": "Walk through what happens step by step when you enter https://example.com in a browser and press Enter.",
        "keywords": ["dns", "ip", "tcp", "handshake", "syn", "tls", "ssl", "http", "get", "server", "render", "dom", "cache"],
        "suggested_points": ["DNS resolution & caching", "TCP 3-way handshake + TLS negotiation", "HTTP GET request, response, DOM/CSS rendering"],
    },
    {
        "id": "prog-1",
        "category": "Programming",
        "difficulty": "Medium",
        "question_text": "Explain how a Hash Map achieves O(1) average lookup time, how collisions are resolved, and when performance degrades to O(n).",
        "keywords": ["hash", "bucket", "collision", "chaining", "probing", "load", "factor", "resize", "rehash", "constant", "worst"],
        "suggested_points": ["Hash function maps key to bucket index", "Separate chaining vs open addressing", "Resizing/rehashing when load factor exceeds threshold"],
    },
    {
        "id": "beh-1",
        "category": "Behavioral",
        "difficulty": "Easy",
        "question_text": "Tell me about a challenging technical bug or project obstacle you encountered and how you resolved it using the STAR method.",
        "keywords": ["situation", "task", "action", "result", "learned", "team", "debug", "root", "cause", "fixed", "improved", "deadline"],
        "suggested_points": ["Clear Situation and Task context", "Specific Actions you personally took", "Measurable Result and takeaway"],
    },
    {
        "id": "beh-2",
        "category": "Behavioral",
        "difficulty": "Medium",
        "question_text": "Describe a situation where you disagreed with a teammate's design choice during a project or hackathon. How did you handle it?",
        "keywords": ["disagree", "listened", "trade-off", "data", "prototype", "compromise", "team", "result", "learned", "communication", "goal"],
        "suggested_points": ["Objective, respectful communication", "Evaluated trade-offs with evidence", "Focused on shared outcome and learning"],
    },
]


def _evaluate_answer(req: MockInterviewSubmitRequest) -> Dict[str, Any]:
    lower = req.student_answer.lower()
    words = re.findall(r"\b\w+\b", lower)
    word_count = len(words)
    sentences = [s.strip() for s in re.split(r"[.!?]+", req.student_answer) if s.strip()]

    # Find matching question bank keywords if available
    matched_q = next((q for q in QUESTION_BANK if q["question_text"].strip().lower() == req.question_text.strip().lower()), None)
    if matched_q:
        target_keywords = matched_q["keywords"]
        suggested_points = matched_q["suggested_points"]
    elif req.category.lower() == "behavioral":
        target_keywords = ["situation", "task", "action", "result", "team", "learned", "impact", "metric", "resolved"]
        suggested_points = ["Structure with STAR (Situation, Task, Action, Result)", "Highlight personal ownership", "Quantify the final outcome"]
    else:
        target_keywords = ["complexity", "trade-off", "example", "performance", "scalability", "memory", "data", "system", "time"]
        suggested_points = ["Define core concept clearly", "Explain trade-offs and edge cases", "Give a concrete real-world example"]

    hits = [kw for kw in target_keywords if kw in lower]
    coverage = len(hits) / max(1, len(target_keywords))

    tech_score = min(10.0, round(4.0 + coverage * 6.0, 2))
    # Clarity favors structured sentences and concise substantive length (40-260 words)
    if 40 <= word_count <= 260:
        len_pts = 4.0
    elif 20 <= word_count < 40 or 260 < word_count <= 400:
        len_pts = 3.0
    else:
        len_pts = 2.0
    structure_pts = min(3.0, len(sentences) * 0.75)
    connector_hits = sum(1 for c in ["because", "therefore", "however", "whereas", "while", "first", "second", "finally", "for example"] if c in lower)
    clarity_score = min(10.0, round(len_pts + structure_pts + min(3.0, connector_hits * 1.0), 2))

    # Completeness checks depth & coverage
    completeness_score = min(10.0, round(3.0 + coverage * 4.5 + min(2.5, word_count / 35.0), 2))
    overall_score = round((tech_score * 0.45 + clarity_score * 0.25 + completeness_score * 0.30), 2)

    strengths: List[str] = []
    improvements: List[str] = []

    if len(hits) >= max(2, len(target_keywords) // 2):
        strengths.append(f"Strong conceptual coverage touching key terms: {', '.join(hits[:5])}.")
    else:
        missing = [kw for kw in target_keywords if kw not in hits][:4]
        improvements.append(f"Incorporate missing domain concepts such as: {', '.join(missing)}.")

    if len(sentences) >= 2 and word_count >= 35:
        strengths.append("Well-structured, multi-sentence response easy for interviewers to follow.")
    else:
        improvements.append("Expand your explanation with a concrete example and edge-case reasoning.")

    if req.category.lower() == "behavioral":
        star_hits = [s for s in ["situation", "task", "action", "result"] if s in lower]
        if len(star_hits) >= 2:
            strengths.append("Good alignment with the STAR behavioral storytelling framework.")
        else:
            improvements.append("Explicitly trace Situation → Task → Action → Result with measurable impact.")

    if not improvements:
        improvements.append("Great answer! Practice delivering it aloud in under 90 seconds for maximum polish.")

    summary_feedback = (
        "Interview-ready response demonstrating solid technical depth and clear communication."
        if overall_score >= 8.0
        else "Good foundation; sharpen structure and explicitly mention trade-offs to reach top-tier readiness."
        if overall_score >= 6.0
        else "Needs deeper technical detail and clearer structure. Review the suggested talking points below."
    )

    return {
        "technical_accuracy_score": Decimal(f"{tech_score:.2f}"),
        "clarity_score": Decimal(f"{clarity_score:.2f}"),
        "completeness_score": Decimal(f"{completeness_score:.2f}"),
        "overall_score": Decimal(f"{overall_score:.2f}"),
        "evaluation_rubric": {
            "criteria": ["Technical Accuracy (45%)", "Communication Clarity (25%)", "Completeness (30%)"],
            "keywords_matched": hits,
            "keyword_coverage_pct": round(coverage * 100, 1),
            "suggested_points": suggested_points,
        },
        "feedback_json": {
            "summary": summary_feedback,
            "strengths": strengths,
            "improvements": improvements,
            "word_count": word_count,
        },
    }


class MockInterviewService:
    def list_questions(self, category: Optional[str] = None) -> List[InterviewQuestionPrompt]:
        items = QUESTION_BANK
        if category and category.lower() != "all":
            items = [q for q in items if q["category"].lower() == category.lower()]
        return [
            InterviewQuestionPrompt(
                id=q["id"],
                category=q["category"],
                difficulty=q["difficulty"],
                question_text=q["question_text"],
                suggested_points=q["suggested_points"],
            )
            for q in items
        ]

    def submit_session(
        self,
        db: Session,
        user: User,
        req: MockInterviewSubmitRequest,
    ) -> MockInterviewResponse:
        eval_data = _evaluate_answer(req)
        session = MockInterview(
            user_id=user.id,
            role=req.role,
            category=req.category,
            question_text=req.question_text,
            student_answer=req.student_answer,
            technical_accuracy_score=eval_data["technical_accuracy_score"],
            clarity_score=eval_data["clarity_score"],
            completeness_score=eval_data["completeness_score"],
            overall_score=eval_data["overall_score"],
            evaluation_rubric=eval_data["evaluation_rubric"],
            feedback_json=eval_data["feedback_json"],
            is_ai_evaluated=False,
        )
        db.add(session)
        db.commit()
        db.refresh(session)
        return MockInterviewResponse.model_validate(session)

    def get_history(self, db: Session, user: User) -> List[MockInterviewResponse]:
        items = db.scalars(
            select(MockInterview)
            .where(MockInterview.user_id == user.id)
            .order_by(MockInterview.created_at.desc(), MockInterview.id.desc())
        ).all()
        return [MockInterviewResponse.model_validate(m) for m in items]

    def get_by_id(self, db: Session, user: User, interview_id: int) -> MockInterviewResponse:
        item = db.get(MockInterview, interview_id)
        if not item:
            raise EntityNotFoundException("MockInterview", interview_id)
        if item.user_id != user.id and user.role not in ("admin", "campus_staff"):
            raise ForbiddenException("You cannot access another student's mock interview.")
        return MockInterviewResponse.model_validate(item)

    def delete_session(self, db: Session, user: User, interview_id: int) -> None:
        item = db.get(MockInterview, interview_id)
        if not item:
            raise EntityNotFoundException("MockInterview", interview_id)
        if item.user_id != user.id and user.role != "admin":
            raise ForbiddenException("You cannot delete another student's mock interview.")
        db.delete(item)
        db.commit()

    def get_stats(self, db: Session, user: User) -> MockInterviewStats:
        items = db.scalars(
            select(MockInterview).where(MockInterview.user_id == user.id)
        ).all()
        if not items:
            return MockInterviewStats()

        scores = [float(i.overall_score) for i in items if i.overall_score is not None]
        avg = sum(scores) / len(scores) if scores else 0.0

        by_cat: Dict[str, List[float]] = {}
        for i in items:
            if i.overall_score is not None:
                by_cat.setdefault(i.category, []).append(float(i.overall_score))

        best_cat = max(by_cat, key=lambda c: sum(by_cat[c]) / len(by_cat[c])) if by_cat else None
        focus_cat = min(by_cat, key=lambda c: sum(by_cat[c]) / len(by_cat[c])) if by_cat else None

        return MockInterviewStats(
            total_sessions=len(items),
            average_overall_score=Decimal(f"{avg:.2f}"),
            best_category=best_cat,
            focus_category=focus_cat,
        )


mock_interview_service = MockInterviewService()

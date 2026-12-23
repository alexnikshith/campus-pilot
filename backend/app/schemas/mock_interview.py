from datetime import datetime
from decimal import Decimal
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field


class InterviewQuestionPrompt(BaseModel):
    id: str
    category: str
    difficulty: str
    question_text: str
    suggested_points: List[str] = Field(default_factory=list)


class MockInterviewSubmitRequest(BaseModel):
    role: str = Field(default="Software Development Engineer (SDE-1)", min_length=2, max_length=120)
    category: str = Field(min_length=2, max_length=80)
    question_text: str = Field(min_length=10, max_length=2000)
    student_answer: str = Field(min_length=15, max_length=10000)


class MockInterviewResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    role: str
    category: str
    question_text: str
    student_answer: str
    technical_accuracy_score: Optional[Decimal] = None
    clarity_score: Optional[Decimal] = None
    completeness_score: Optional[Decimal] = None
    overall_score: Optional[Decimal] = None
    evaluation_rubric: Optional[Dict[str, Any]] = None
    feedback_json: Optional[Dict[str, Any]] = None
    is_ai_evaluated: bool
    created_at: datetime


class MockInterviewStats(BaseModel):
    total_sessions: int = 0
    average_overall_score: Decimal = Decimal("0.00")
    best_category: Optional[str] = None
    focus_category: Optional[str] = None

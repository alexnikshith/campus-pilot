from typing import Any, Dict, List
from pydantic import BaseModel, Field


class AdminQuestionCreateRequest(BaseModel):
    subject: str = Field(min_length=2, max_length=80)
    topic: str = Field(min_length=2, max_length=120)
    difficulty: str = Field(default="medium", pattern="^(easy|medium|hard)$")
    question_text: str = Field(min_length=10)
    options: List[Dict[str, str]] = Field(min_length=2)
    correct_option: str = Field(min_length=1, max_length=10)
    explanation: str = Field(min_length=5)
    marks: int = Field(default=1, ge=1, le=10)


class OpportunityVerifyRequest(BaseModel):
    verification_status: str = Field(pattern="^(verified|unverified|expired)$")


class MarketplaceModerateRequest(BaseModel):
    status: str = Field(pattern="^(available|deactivated|sold)$")


class UserRoleUpdateRequest(BaseModel):
    role: str = Field(pattern="^(student|campus_staff|admin)$")


class UserStatusUpdateRequest(BaseModel):
    is_active: bool


class AdminBroadcastRequest(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    message: str = Field(min_length=4, max_length=500)
    audience: str = Field(default="all", pattern="^(all|student|staff_admin)$")
    link: str = Field(default="/dashboard", max_length=160)


class AdminTicketStatusRequest(BaseModel):
    status: str = Field(pattern="^(open|acknowledged|in_progress|resolved|rejected)$")


class AdminStatsResponse(BaseModel):
    total_users: int = 0
    total_students: int = 0
    total_questions: int = 0
    total_assessments: int = 0
    completed_attempts: int = 0
    total_study_plans: int = 0
    total_resumes: int = 0
    total_mock_interviews: int = 0
    total_lecture_notes: int = 0
    total_opportunities: int = 0
    verified_opportunities: int = 0
    active_marketplace_items: int = 0
    total_clubs: int = 0
    open_facility_tickets: int = 0
    total_facility_tickets: int = 0


class DashboardSummaryResponse(BaseModel):
    assessments_completed: int = 0
    avg_readiness_pct: float = 0.0
    study_plan_completion_pct: float = 0.0
    study_tasks_pending: int = 0
    latest_ats_score: float = 0.0
    mock_interviews_count: int = 0
    lecture_notes_count: int = 0
    saved_opportunities_count: int = 0
    active_applications_count: int = 0
    campus_marketplace_count: int = 0
    campus_clubs_count: int = 0
    open_tickets_count: int = 0
    focus_subject: str = "Complete your diagnostic test"
    raw: Dict[str, Any] = Field(default_factory=dict)

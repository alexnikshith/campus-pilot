from datetime import date, datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, ConfigDict


class StudyPlanTaskResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    study_plan_id: int
    title: str
    description: str
    subject: str
    topic: str
    scheduled_date: date
    estimated_minutes: int
    status: str  # pending, completed
    completed_at: Optional[datetime] = None


class StudyPlanTaskCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str = Field(default="Focused study session", max_length=1000)
    subject: str = Field(min_length=2, max_length=80)
    topic: str = Field(min_length=2, max_length=120)
    scheduled_date: date
    estimated_minutes: int = Field(default=45, ge=10, le=360)


class StudyPlanResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    target_role: str
    title: str
    start_date: date
    end_date: date
    status: str
    total_tasks: int
    completed_tasks: int
    completion_percentage: float = 0.0
    recommendation_rules: Optional[Dict[str, Any]] = None
    tasks: List[StudyPlanTaskResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class StudyPlanGenerateRequest(BaseModel):
    target_role: Optional[str] = Field(None, max_length=120)
    duration_days: int = Field(default=14, ge=3, le=60)
    daily_minutes: Optional[int] = Field(None, ge=30, le=360)
    focus_subjects: Optional[List[str]] = Field(None, description="Optional override of subjects to emphasize")
    assessment_attempt_id: Optional[int] = Field(None, description="Optional specific completed attempt to base the plan on")


class StudyPlanOverviewStats(BaseModel):
    has_active_plan: bool = False
    active_plan_id: Optional[int] = None
    total_tasks: int = 0
    completed_tasks: int = 0
    pending_tasks: int = 0
    completion_percentage: float = 0.0
    today_tasks_count: int = 0
    today_completed_count: int = 0
    streak_days: int = 0
    total_plans: int = 0

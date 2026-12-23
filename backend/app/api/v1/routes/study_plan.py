from typing import List, Optional
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_active_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.common import ResponseEnvelope
from app.schemas.study_plan import (
    StudyPlanGenerateRequest,
    StudyPlanOverviewStats,
    StudyPlanResponse,
    StudyPlanTaskCreate,
    StudyPlanTaskResponse,
)
from app.services.study_plan_service import study_plan_service

router = APIRouter(prefix="/study-plans", tags=["Deterministic Study Planner"])


@router.get("", response_model=ResponseEnvelope[List[StudyPlanResponse]])
def list_study_plans(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    plans = study_plan_service.list_plans(db, current_user)
    return ResponseEnvelope(success=True, data=plans, message="Study plans retrieved successfully")


@router.get("/stats", response_model=ResponseEnvelope[StudyPlanOverviewStats])
def get_study_plan_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    stats = study_plan_service.get_stats(db, current_user)
    return ResponseEnvelope(success=True, data=stats, message="Study plan metrics retrieved successfully")


@router.get("/active", response_model=ResponseEnvelope[Optional[StudyPlanResponse]])
def get_active_study_plan(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    plan = study_plan_service.get_active_plan(db, current_user)
    return ResponseEnvelope(
        success=True,
        data=plan,
        message="Active study plan retrieved" if plan else "No active study plan found",
    )


@router.post(
    "/generate",
    response_model=ResponseEnvelope[StudyPlanResponse],
    status_code=status.HTTP_201_CREATED,
)
def generate_study_plan(
    payload: StudyPlanGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    plan = study_plan_service.generate_plan(db, current_user, payload)
    return ResponseEnvelope(
        success=True,
        data=plan,
        message="Personalized deterministic study plan generated successfully",
    )


@router.get("/{plan_id}", response_model=ResponseEnvelope[StudyPlanResponse])
def get_study_plan(
    plan_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    plan = study_plan_service.get_plan_by_id(db, current_user, plan_id)
    return ResponseEnvelope(success=True, data=plan, message="Study plan retrieved successfully")


@router.post(
    "/{plan_id}/tasks",
    response_model=ResponseEnvelope[StudyPlanTaskResponse],
    status_code=status.HTTP_201_CREATED,
)
def add_custom_task(
    plan_id: int,
    payload: StudyPlanTaskCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    task = study_plan_service.add_task(db, current_user, plan_id, payload)
    return ResponseEnvelope(success=True, data=task, message="Custom task added to study plan")


@router.patch("/tasks/{task_id}/toggle", response_model=ResponseEnvelope[StudyPlanTaskResponse])
def toggle_task_status(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    task = study_plan_service.toggle_task(db, current_user, task_id)
    return ResponseEnvelope(success=True, data=task, message=f"Task marked as {task.status}")


@router.delete("/{plan_id}", response_model=ResponseEnvelope[dict])
def delete_study_plan(
    plan_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    study_plan_service.delete_plan(db, current_user, plan_id)
    return ResponseEnvelope(success=True, data={"deleted_id": plan_id}, message="Study plan deleted")

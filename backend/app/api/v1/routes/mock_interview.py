from typing import List, Optional
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_active_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.common import ResponseEnvelope
from app.schemas.mock_interview import (
    InterviewQuestionPrompt,
    MockInterviewResponse,
    MockInterviewStats,
    MockInterviewSubmitRequest,
)
from app.services.mock_interview_service import mock_interview_service

router = APIRouter(prefix="/interviews", tags=["Mock Interview Simulator"])


@router.get("/questions", response_model=ResponseEnvelope[List[InterviewQuestionPrompt]])
def list_interview_questions(
    category: Optional[str] = Query(None),
    current_user: User = Depends(get_current_active_user),
):
    questions = mock_interview_service.list_questions(category=category)
    return ResponseEnvelope(success=True, data=questions, message="Interview prompts retrieved")


@router.get("/stats", response_model=ResponseEnvelope[MockInterviewStats])
def get_interview_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    stats = mock_interview_service.get_stats(db, current_user)
    return ResponseEnvelope(success=True, data=stats, message="Mock interview statistics retrieved")


@router.get("/history", response_model=ResponseEnvelope[List[MockInterviewResponse]])
def get_interview_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    history = mock_interview_service.get_history(db, current_user)
    return ResponseEnvelope(success=True, data=history, message="Mock interview history retrieved")


@router.post("/sessions", response_model=ResponseEnvelope[MockInterviewResponse], status_code=status.HTTP_201_CREATED)
def submit_interview_session(
    payload: MockInterviewSubmitRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    result = mock_interview_service.submit_session(db, current_user, payload)
    return ResponseEnvelope(success=True, data=result, message="Mock interview evaluated successfully")


@router.get("/{interview_id}", response_model=ResponseEnvelope[MockInterviewResponse])
def get_interview_session(
    interview_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    item = mock_interview_service.get_by_id(db, current_user, interview_id)
    return ResponseEnvelope(success=True, data=item, message="Interview session retrieved")


@router.delete("/{interview_id}", response_model=ResponseEnvelope[dict])
def delete_interview_session(
    interview_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    mock_interview_service.delete_session(db, current_user, interview_id)
    return ResponseEnvelope(success=True, data={"deleted_id": interview_id}, message="Interview session deleted")

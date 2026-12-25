from typing import Any, Dict, List, Optional
import httpx
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_active_user
from app.core.config import settings
from app.db.session import get_db
from app.models.user import User
from app.schemas.common import ResponseEnvelope
from app.schemas.mock_interview import (
    InterviewQuestionPrompt,
    MockInterviewResponse,
    MockInterviewStats,
    MockInterviewSubmitRequest,
)
from app.services.live_interview_service import (
    analyze_and_save_live_interview,
    run_live_interview_turn,
)
from app.services.mock_interview_service import mock_interview_service


class LiveInterviewTurnRequest(BaseModel):
    role: str = Field(default="Software Development Engineer (SDE-1)", min_length=2, max_length=120)
    category: str = Field(default="Mixed Full Loop", min_length=2, max_length=80)
    difficulty: str = Field(default="Medium", pattern="^(Easy|Medium|Hard)$")
    total_questions: int = Field(default=5, ge=2, le=10)
    question_number: int = Field(default=1, ge=1, le=11)
    messages: List[Dict[str, str]] = Field(default_factory=list)
    company_style: str = Field(default="general", max_length=40)
    use_resume: bool = Field(default=True)


class LiveInterviewFinishRequest(BaseModel):
    role: str = Field(default="Software Development Engineer (SDE-1)", min_length=2, max_length=120)
    category: str = Field(default="Mixed Full Loop", min_length=2, max_length=80)
    difficulty: str = Field(default="Medium", pattern="^(Easy|Medium|Hard)$")
    messages: List[Dict[str, str]] = Field(min_length=1)
    delivery_metrics: Optional[Dict[str, Any]] = None
    company_style: str = Field(default="general", max_length=40)
    resume_filename: Optional[str] = None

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


@router.post("/transcribe", response_model=ResponseEnvelope[dict])
async def transcribe_interview_audio(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_active_user),
):
    api_key = (settings.GROQ_API_KEY or "").strip()
    if not api_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Voice transcription service is not configured (missing GROQ_API_KEY).",
        )

    audio_bytes = await file.read()
    if not audio_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Empty audio recording.",
        )
    if len(audio_bytes) > 10 * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Audio recording is too large (max 10 MB).",
        )

    filename = (file.filename or "answer.webm").split("/")[-1]
    raw_content_type = (file.content_type or "audio/webm").split(";")[0].strip().lower()
    if raw_content_type not in (
        "audio/webm",
        "audio/mp4",
        "audio/mpeg",
        "audio/wav",
        "audio/ogg",
        "audio/flac",
        "audio/m4a",
        "audio/x-m4a",
        "video/webm",
    ):
        raw_content_type = "audio/webm"

    last_error = ""
    try:
        async with httpx.AsyncClient(timeout=25.0) as client:
            for model_name in ("whisper-large-v3-turbo", "whisper-large-v3"):
                resp = await client.post(
                    "https://api.groq.com/openai/v1/audio/transcriptions",
                    headers={"Authorization": f"Bearer {api_key}"},
                    files={"file": (filename, audio_bytes, raw_content_type)},
                    data={
                        "model": model_name,
                        "language": "en",
                        "temperature": "0",
                        "prompt": (
                            "Technical software engineering mock interview answer. "
                            "May include terms like DSA, Big-O, hash map, linked list, SQL, DBMS, OS, REST API, React, Python."
                        ),
                        "response_format": "json",
                    },
                )
                if resp.status_code == 200:
                    payload = resp.json()
                    text = str(payload.get("text") or "").strip()
                    return ResponseEnvelope(
                        success=True,
                        data={"text": text, "provider": f"groq-{model_name}"},
                        message="Audio transcribed successfully",
                    )
                last_error = f"{model_name} HTTP {resp.status_code}: {resp.text[:160]}"
    except httpx.TimeoutException:
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Transcription timed out. Please try a shorter recording.",
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Could not reach transcription service ({type(exc).__name__}).",
        )

    raise HTTPException(
        status_code=status.HTTP_502_BAD_GATEWAY,
        detail=f"Voice transcription failed ({last_error or 'unknown error'}). Please try again or type your answer.",
    )


@router.post("/live/turn", response_model=ResponseEnvelope[dict])
async def live_interview_turn(
    payload: LiveInterviewTurnRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    data = await run_live_interview_turn(
        user=current_user,
        role=payload.role,
        category=payload.category,
        difficulty=payload.difficulty,
        total_questions=payload.total_questions,
        question_number=payload.question_number,
        messages=payload.messages,
        db=db,
        company_style=payload.company_style,
        use_resume=payload.use_resume,
    )
    return ResponseEnvelope(success=True, data=data, message="Interviewer turn generated")


@router.post("/live/finish", response_model=ResponseEnvelope[MockInterviewResponse], status_code=status.HTTP_201_CREATED)
async def finish_live_interview(
    payload: LiveInterviewFinishRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    record = await analyze_and_save_live_interview(
        db=db,
        user=current_user,
        role=payload.role,
        category=payload.category,
        difficulty=payload.difficulty,
        messages=payload.messages,
        delivery_metrics=payload.delivery_metrics,
        company_style=payload.company_style,
        resume_filename=payload.resume_filename,
    )
    return ResponseEnvelope(
        success=True,
        data=MockInterviewResponse.model_validate(record),
        message="Live interview analyzed and saved",
    )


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

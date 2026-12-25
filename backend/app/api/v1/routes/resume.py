from typing import List
from fastapi import APIRouter, Depends, File, Form, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_active_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.common import ResponseEnvelope
from app.schemas.resume import ResumeResponse, ResumeTextAnalyzeRequest
from app.services.resume_service import resume_service


class ResumeReanalyzeRequest(BaseModel):
    target_role: str = Field(min_length=2, max_length=120)

router = APIRouter(prefix="/resumes", tags=["ATS Resume Rubric & Scanner"])


@router.get("/roles", response_model=ResponseEnvelope[List[dict]])
def list_resume_roles():
    return ResponseEnvelope(
        success=True,
        data=resume_service.list_roles(),
        message="Supported department job roles retrieved",
    )


@router.get("", response_model=ResponseEnvelope[List[ResumeResponse]])
def list_resumes(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    items = resume_service.list_resumes(db, current_user)
    return ResponseEnvelope(success=True, data=items, message="Resumes retrieved successfully")


@router.post("/upload", response_model=ResponseEnvelope[ResumeResponse], status_code=status.HTTP_201_CREATED)
async def upload_resume_pdf(
    file: UploadFile = File(...),
    target_role: str = Form("Software Development Engineer (SDE-1)"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    result = await resume_service.upload_and_analyze_pdf(db, current_user, file, target_role)
    return ResponseEnvelope(success=True, data=result, message="Resume uploaded and ATS score calculated")


@router.post("/analyze-text", response_model=ResponseEnvelope[ResumeResponse], status_code=status.HTTP_201_CREATED)
def analyze_resume_text(
    payload: ResumeTextAnalyzeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    result = resume_service.analyze_raw_text(db, current_user, payload)
    return ResponseEnvelope(success=True, data=result, message="Resume analyzed and ATS scorecard generated")


@router.post("/{resume_id}/reanalyze", response_model=ResponseEnvelope[ResumeResponse])
def reanalyze_resume(
    resume_id: int,
    payload: ResumeReanalyzeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    result = resume_service.reanalyze_resume(db, current_user, resume_id, payload.target_role)
    return ResponseEnvelope(success=True, data=result, message="Resume re-scored for selected role")


@router.get("/{resume_id}", response_model=ResponseEnvelope[ResumeResponse])
def get_resume(
    resume_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    item = resume_service.get_resume(db, current_user, resume_id)
    return ResponseEnvelope(success=True, data=item, message="Resume scorecard retrieved successfully")


@router.delete("/{resume_id}", response_model=ResponseEnvelope[dict])
def delete_resume(
    resume_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    resume_service.delete_resume(db, current_user, resume_id)
    return ResponseEnvelope(success=True, data={"deleted_id": resume_id}, message="Resume deleted")

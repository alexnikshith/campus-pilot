from datetime import datetime
from decimal import Decimal
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field


class ResumeTextAnalyzeRequest(BaseModel):
    title: str = Field(default="Pasted_Resume.pdf", min_length=2, max_length=200)
    resume_text: str = Field(min_length=40, max_length=50000)
    target_role: str = Field(default="Software Development Engineer (SDE-1)", max_length=120)


class ResumeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    original_filename: str
    file_size_bytes: int
    mime_type: str
    extracted_skills: List[str] = Field(default_factory=list)
    ats_score: Optional[Decimal] = None
    analysis_json: Optional[Dict[str, Any]] = None
    created_at: datetime
    updated_at: datetime

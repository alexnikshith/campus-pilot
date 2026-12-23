from datetime import datetime
from decimal import Decimal
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field


class OpportunityCreateRequest(BaseModel):
    category: str = Field(default="internship", pattern="^(job|internship|hackathon|competition|research|scholarship|placement_prep)$")
    company_name: str = Field(min_length=2, max_length=150)
    job_title: str = Field(min_length=3, max_length=200)
    description: str = Field(min_length=10)
    required_skills: List[str] = Field(default_factory=list)
    eligibility_criteria: str = Field(min_length=3)
    graduation_years: List[int] = Field(default_factory=list)
    minimum_cgpa: Optional[Decimal] = Field(None, ge=0, le=10)
    location: str = Field(default="Remote", max_length=120)
    prize_or_stipend: Optional[str] = Field(None, max_length=100)
    application_url: str = Field(min_length=5, max_length=500)
    deadline: datetime
    source: str = Field(default="Campus Placement Cell", max_length=150)


class OpportunityResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    category: str
    company_name: str
    job_title: str
    description: str
    required_skills: List[str] = Field(default_factory=list)
    eligibility_criteria: str
    graduation_years: List[int] = Field(default_factory=list)
    minimum_cgpa: Optional[Decimal] = None
    location: str
    prize_or_stipend: Optional[str] = None
    application_url: str
    deadline: datetime
    source: str
    verification_status: str
    is_saved: bool = False
    application_status: Optional[str] = None
    application_notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class ApplicationTrackRequest(BaseModel):
    status: str = Field(pattern="^(Interested|Applied|Shortlisted|Interview|Offer|Rejected|Withdrawn)$")
    notes: Optional[str] = Field(None, max_length=2000)


class ApplicationTrackingResponse(BaseModel):
    id: int
    opportunity_id: int
    status: str
    applied_date: Optional[datetime] = None
    notes: Optional[str] = None
    updated_at: datetime
    opportunity: OpportunityResponse

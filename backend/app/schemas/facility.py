from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field


class FacilityTicketCreate(BaseModel):
    facility_area: str = Field(default="hostel", pattern="^(hostel|academic_block|lab|cafeteria|sports)$")
    block_or_building: str = Field(min_length=2, max_length=100)
    room_or_location: str = Field(min_length=2, max_length=100)
    issue_category: str = Field(pattern="^(water|electricity|internet_wifi|carpentry|cleanliness)$")
    title: str = Field(min_length=4, max_length=180)
    description: str = Field(min_length=10, max_length=3000)
    urgency: str = Field(default="medium", pattern="^(low|medium|high|emergency)$")


class FacilityTicketStatusUpdate(BaseModel):
    status: str = Field(pattern="^(open|acknowledged|in_progress|resolved|rejected)$")
    assigned_staff: Optional[str] = Field(None, max_length=120)
    resolution_notes: Optional[str] = Field(None, max_length=2000)


class FacilityTicketResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    reporter_id: int
    reporter_name: str = "Student"
    campus_name: str
    facility_area: str
    block_or_building: str
    room_or_location: str
    issue_category: str
    title: str
    description: str
    urgency: str
    status: str
    assigned_staff: Optional[str] = None
    resolution_notes: Optional[str] = None
    created_at: datetime
    resolved_at: Optional[datetime] = None


class FacilityTicketStats(BaseModel):
    total: int = 0
    open: int = 0
    in_progress: int = 0
    resolved: int = 0

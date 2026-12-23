from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field


class ClubCreateRequest(BaseModel):
    name: str = Field(min_length=3, max_length=150)
    category: str = Field(default="coding", pattern="^(coding|robotics|ai|cultural|design|entrepreneurship)$")
    description: str = Field(min_length=10, max_length=2000)
    logo_url: Optional[str] = Field(None, max_length=300)


class ClubResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    lead_user_id: int
    lead_name: str = "Club Lead"
    campus_name: str
    name: str
    category: str
    description: str
    logo_url: Optional[str] = None
    is_official: bool
    member_count: int = 0
    is_member: bool = False
    created_at: datetime


class CommunityPostCreate(BaseModel):
    post_type: str = Field(default="project_showcase", pattern="^(project_showcase|idea|event_announcement|general)$")
    title: str = Field(min_length=4, max_length=200)
    content: str = Field(min_length=10, max_length=5000)
    tags: List[str] = Field(default_factory=list)


class CommunityPostResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    author_id: int
    author_name: str = "Student"
    campus_name: str
    post_type: str
    title: str
    content: str
    tags: List[str] = Field(default_factory=list)
    is_author: bool = False
    created_at: datetime
    updated_at: datetime


class TeamRequestCreate(BaseModel):
    event_or_project_name: str = Field(min_length=3, max_length=180)
    roles_needed: List[str] = Field(min_length=1)
    description: str = Field(min_length=10, max_length=3000)


class TeamRequestStatusUpdate(BaseModel):
    status: str = Field(pattern="^(open|filled|closed)$")


class TeamRequestResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    creator_id: int
    creator_name: str = "Student"
    campus_name: str
    event_or_project_name: str
    roles_needed: List[str] = Field(default_factory=list)
    description: str
    status: str
    is_creator: bool = False
    created_at: datetime
    updated_at: datetime

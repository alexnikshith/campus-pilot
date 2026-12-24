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
    is_lead: bool = False
    created_at: datetime


class ClubMemberResponse(BaseModel):
    user_id: int
    full_name: str
    email: str
    role: str
    joined_at: datetime


class ClubMessageCreateRequest(BaseModel):
    content: str = Field(min_length=1, max_length=2000)
    is_announcement: bool = False


class ClubMessageResponse(BaseModel):
    id: int
    club_id: int
    author_id: int
    author_name: str
    content: str
    is_announcement: bool = False
    can_delete: bool = False
    created_at: datetime


class ClubEventCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=180)
    description: str = Field(min_length=2, max_length=2000)
    event_date: str = Field(min_length=2, max_length=80)
    location: str = Field(min_length=2, max_length=200)


class ClubEventResponse(BaseModel):
    id: int
    club_id: int
    creator_id: int
    creator_name: str
    title: str
    description: str
    event_date: str
    location: str
    rsvp_count: int = 0
    is_rsvped: bool = False
    can_delete: bool = False
    created_at: datetime


class ClubDetailResponse(BaseModel):
    club: ClubResponse
    members: List[ClubMemberResponse] = Field(default_factory=list)
    messages: List[ClubMessageResponse] = Field(default_factory=list)
    events: List[ClubEventResponse] = Field(default_factory=list)


class CommunityPostCreate(BaseModel):
    post_type: str = Field(default="project_showcase", pattern="^(project_showcase|idea|event_announcement|general)$")
    title: str = Field(min_length=2, max_length=200)
    content: str = Field(min_length=2, max_length=5000)
    tags: List[str] = Field(default_factory=list)


class CommunityPostCommentCreate(BaseModel):
    content: str = Field(min_length=1, max_length=1500)


class CommunityPostCommentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    post_id: int
    author_id: int
    author_name: str = "Student"
    content: str
    can_delete: bool = False
    created_at: datetime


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
    like_count: int = 0
    is_liked: bool = False
    comment_count: int = 0
    comments: List[CommunityPostCommentResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class TeamRequestCreate(BaseModel):
    event_or_project_name: str = Field(min_length=3, max_length=180)
    roles_needed: List[str] = Field(min_length=1)
    description: str = Field(min_length=10, max_length=3000)


class TeamRequestStatusUpdate(BaseModel):
    status: str = Field(pattern="^(open|filled|closed)$")


class TeamJoinRequestCreate(BaseModel):
    role_applied: str = Field(min_length=1, max_length=80)
    message: str = Field(default="", max_length=1000)


class TeamJoinRequestStatusUpdate(BaseModel):
    status: str = Field(pattern="^(accepted|declined)$")


class TeamJoinRequestResponse(BaseModel):
    id: int
    team_request_id: int
    applicant_id: int
    applicant_name: str
    applicant_email: str
    role_applied: str
    message: str
    status: str
    created_at: datetime


class TeamRequestResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    creator_id: int
    creator_name: str = "Student"
    creator_email: str = ""
    campus_name: str
    event_or_project_name: str
    roles_needed: List[str] = Field(default_factory=list)
    description: str
    status: str
    is_creator: bool = False
    join_requests_count: int = 0
    my_join_status: Optional[str] = None
    join_requests: List[TeamJoinRequestResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime

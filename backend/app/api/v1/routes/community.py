from typing import List, Optional
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_active_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.common import ResponseEnvelope
from app.schemas.community import (
    ClubCreateRequest,
    ClubDetailResponse,
    ClubEventCreateRequest,
    ClubEventResponse,
    ClubMessageCreateRequest,
    ClubMessageResponse,
    ClubResponse,
    CommunityPostCommentCreate,
    CommunityPostCommentResponse,
    CommunityPostCreate,
    CommunityPostResponse,
    TeamJoinRequestCreate,
    TeamJoinRequestResponse,
    TeamJoinRequestStatusUpdate,
    TeamRequestCreate,
    TeamRequestResponse,
    TeamRequestStatusUpdate,
)
from app.services.community_service import community_service

router = APIRouter(prefix="/community", tags=["Campus Community & Collaboration"])


@router.get("/clubs", response_model=ResponseEnvelope[List[ClubResponse]])
def list_clubs(
    category: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    clubs = community_service.list_clubs(db, current_user, category=category)
    return ResponseEnvelope(success=True, data=clubs, message="Campus clubs retrieved")


@router.post("/clubs", response_model=ResponseEnvelope[ClubResponse], status_code=status.HTTP_201_CREATED)
def create_club(
    payload: ClubCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    club = community_service.create_club(db, current_user, payload)
    return ResponseEnvelope(success=True, data=club, message="Campus club created")


@router.post("/clubs/{club_id}/join", response_model=ResponseEnvelope[dict])
def join_or_leave_club(
    club_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    res = community_service.toggle_club_membership(db, current_user, club_id)
    return ResponseEnvelope(
        success=True,
        data=res,
        message="Joined club successfully" if res["is_member"] else "Left club",
    )


@router.get("/clubs/{club_id}/detail", response_model=ResponseEnvelope[ClubDetailResponse])
def get_club_detail(
    club_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    detail = community_service.get_club_detail(db, current_user, club_id)
    return ResponseEnvelope(success=True, data=detail, message="Club workspace loaded")


@router.delete("/clubs/{club_id}", response_model=ResponseEnvelope[dict])
def delete_club(
    club_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    community_service.delete_club(db, current_user, club_id)
    return ResponseEnvelope(success=True, data={"deleted_id": club_id}, message="Club deleted")


@router.post("/clubs/{club_id}/messages", response_model=ResponseEnvelope[ClubMessageResponse], status_code=status.HTTP_201_CREATED)
def post_club_message(
    club_id: int,
    payload: ClubMessageCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    msg = community_service.post_club_message(db, current_user, club_id, payload)
    return ResponseEnvelope(success=True, data=msg, message="Message sent")


@router.delete("/clubs/messages/{message_id}", response_model=ResponseEnvelope[dict])
def delete_club_message(
    message_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    community_service.delete_club_message(db, current_user, message_id)
    return ResponseEnvelope(success=True, data={"deleted_id": message_id}, message="Message deleted")


@router.post("/clubs/{club_id}/events", response_model=ResponseEnvelope[ClubEventResponse], status_code=status.HTTP_201_CREATED)
def create_club_event(
    club_id: int,
    payload: ClubEventCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    ev = community_service.create_club_event(db, current_user, club_id, payload)
    return ResponseEnvelope(success=True, data=ev, message="Event scheduled")


@router.delete("/clubs/events/{event_id}", response_model=ResponseEnvelope[dict])
def delete_club_event(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    community_service.delete_club_event(db, current_user, event_id)
    return ResponseEnvelope(success=True, data={"deleted_id": event_id}, message="Event deleted")


@router.post("/clubs/events/{event_id}/rsvp", response_model=ResponseEnvelope[dict])
def toggle_event_rsvp(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    res = community_service.toggle_event_rsvp(db, current_user, event_id)
    return ResponseEnvelope(
        success=True,
        data=res,
        message="RSVP confirmed" if res["is_rsvped"] else "RSVP cancelled",
    )


@router.get("/posts", response_model=ResponseEnvelope[List[CommunityPostResponse]])
def list_posts(
    post_type: Optional[str] = Query(None),
    tag: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    posts = community_service.list_posts(db, current_user, post_type=post_type, tag=tag)
    return ResponseEnvelope(success=True, data=posts, message="Community feed retrieved")


@router.post("/posts", response_model=ResponseEnvelope[CommunityPostResponse], status_code=status.HTTP_201_CREATED)
def create_post(
    payload: CommunityPostCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    post = community_service.create_post(db, current_user, payload)
    return ResponseEnvelope(success=True, data=post, message="Post published to campus feed")


@router.delete("/posts/{post_id}", response_model=ResponseEnvelope[dict])
def delete_post(
    post_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    community_service.delete_post(db, current_user, post_id)
    return ResponseEnvelope(success=True, data={"deleted_id": post_id}, message="Post removed")


@router.post("/posts/{post_id}/like", response_model=ResponseEnvelope[dict])
def toggle_post_like(
    post_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    res = community_service.toggle_post_like(db, current_user, post_id)
    return ResponseEnvelope(
        success=True,
        data=res,
        message="Post liked" if res["is_liked"] else "Like removed",
    )


@router.post("/posts/{post_id}/comments", response_model=ResponseEnvelope[CommunityPostCommentResponse], status_code=status.HTTP_201_CREATED)
def add_post_comment(
    post_id: int,
    payload: CommunityPostCommentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    comment = community_service.add_comment(db, current_user, post_id, payload.content)
    return ResponseEnvelope(success=True, data=comment, message="Comment posted")


@router.delete("/comments/{comment_id}", response_model=ResponseEnvelope[dict])
def delete_post_comment(
    comment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    community_service.delete_comment(db, current_user, comment_id)
    return ResponseEnvelope(success=True, data={"deleted_id": comment_id}, message="Comment deleted")


@router.get("/team-requests", response_model=ResponseEnvelope[List[TeamRequestResponse]])
def list_team_requests(
    status_filter: Optional[str] = Query(None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    items = community_service.list_team_requests(db, current_user, status_filter=status_filter)
    return ResponseEnvelope(success=True, data=items, message="Teammate requests retrieved")


@router.post("/team-requests", response_model=ResponseEnvelope[TeamRequestResponse], status_code=status.HTTP_201_CREATED)
def create_team_request(
    payload: TeamRequestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    item = community_service.create_team_request(db, current_user, payload)
    return ResponseEnvelope(success=True, data=item, message="Teammate request posted")


@router.patch("/team-requests/{req_id}/status", response_model=ResponseEnvelope[TeamRequestResponse])
def update_team_request_status(
    req_id: int,
    payload: TeamRequestStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    item = community_service.update_team_request_status(db, current_user, req_id, payload.status)
    return ResponseEnvelope(success=True, data=item, message=f"Team request marked {item.status}")


@router.delete("/team-requests/{req_id}", response_model=ResponseEnvelope[dict])
def delete_team_request(
    req_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    community_service.delete_team_request(db, current_user, req_id)
    return ResponseEnvelope(success=True, data={"deleted_id": req_id}, message="Team request deleted")


@router.post("/team-requests/{req_id}/apply", response_model=ResponseEnvelope[TeamJoinRequestResponse], status_code=status.HTTP_201_CREATED)
def apply_to_team_request(
    req_id: int,
    payload: TeamJoinRequestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    jr = community_service.apply_to_team_request(db, current_user, req_id, payload)
    return ResponseEnvelope(success=True, data=jr, message="Join request sent to team lead")


@router.patch("/team-join-requests/{join_id}/status", response_model=ResponseEnvelope[TeamJoinRequestResponse])
def respond_to_team_join_request(
    join_id: int,
    payload: TeamJoinRequestStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    jr = community_service.respond_to_join_request(db, current_user, join_id, payload.status)
    return ResponseEnvelope(success=True, data=jr, message=f"Applicant marked {jr.status}")

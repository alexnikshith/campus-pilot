from typing import List, Optional
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.campus import campuses_match
from app.core.exceptions import EntityNotFoundException, ForbiddenException
from app.models.community import CampusClub, ClubMembership, CommunityPost, TeamRequest
from app.models.user import User
from app.schemas.community import (
    ClubCreateRequest,
    ClubResponse,
    CommunityPostCreate,
    CommunityPostResponse,
    TeamRequestCreate,
    TeamRequestResponse,
)


def _club_resp(club: CampusClub, user: User) -> ClubResponse:
    memberships = club.memberships or []
    return ClubResponse(
        id=club.id,
        lead_user_id=club.lead_user_id,
        lead_name=club.lead_user.full_name if club.lead_user else "Club Lead",
        campus_name=club.campus_name,
        name=club.name,
        category=club.category,
        description=club.description,
        logo_url=club.logo_url,
        is_official=club.is_official,
        member_count=len(memberships),
        is_member=any(m.user_id == user.id for m in memberships),
        created_at=club.created_at,
    )


class CommunityService:
    # --- Clubs ---
    def list_clubs(self, db: Session, user: User, category: Optional[str] = None) -> List[ClubResponse]:
        stmt = select(CampusClub).options(
            joinedload(CampusClub.lead_user),
            joinedload(CampusClub.memberships),
        )
        if category and category.lower() != "all":
            stmt = stmt.where(CampusClub.category == category)
        stmt = stmt.order_by(CampusClub.name.asc())
        clubs = db.scalars(stmt).unique().all()
        if user.role != "admin":
            clubs = [c for c in clubs if campuses_match(c.campus_name, user.campus_name)]
        return [_club_resp(c, user) for c in clubs]

    def create_club(self, db: Session, user: User, payload: ClubCreateRequest) -> ClubResponse:
        club = CampusClub(
            lead_user_id=user.id,
            campus_name=user.campus_name,
            name=payload.name.strip(),
            category=payload.category,
            description=payload.description.strip(),
            logo_url=payload.logo_url,
            is_official=(user.role in ("admin", "campus_staff")),
        )
        db.add(club)
        db.flush()
        db.add(ClubMembership(club_id=club.id, user_id=user.id, role="lead"))
        db.commit()
        refreshed = db.scalars(
            select(CampusClub)
            .options(joinedload(CampusClub.lead_user), joinedload(CampusClub.memberships))
            .where(CampusClub.id == club.id)
        ).unique().first()
        return _club_resp(refreshed, user)

    def toggle_club_membership(self, db: Session, user: User, club_id: int) -> dict:
        club = db.get(CampusClub, club_id)
        if not club:
            raise EntityNotFoundException("CampusClub", club_id)
        if user.role != "admin" and not campuses_match(club.campus_name, user.campus_name):
            raise ForbiddenException("You can only join clubs on your own campus.")
        existing = db.scalar(
            select(ClubMembership).where(
                ClubMembership.club_id == club_id,
                ClubMembership.user_id == user.id,
            )
        )
        if existing:
            db.delete(existing)
            db.commit()
            return {"club_id": club_id, "is_member": False}
        db.add(ClubMembership(club_id=club_id, user_id=user.id, role="member"))
        db.commit()
        return {"club_id": club_id, "is_member": True}

    # --- Community Posts ---
    def list_posts(
        self,
        db: Session,
        user: User,
        post_type: Optional[str] = None,
        tag: Optional[str] = None,
    ) -> List[CommunityPostResponse]:
        stmt = select(CommunityPost).options(joinedload(CommunityPost.author))
        if post_type and post_type.lower() != "all":
            stmt = stmt.where(CommunityPost.post_type == post_type)
        stmt = stmt.order_by(CommunityPost.created_at.desc(), CommunityPost.id.desc())
        posts = db.scalars(stmt).all()
        if user.role != "admin":
            posts = [p for p in posts if campuses_match(p.campus_name, user.campus_name)]
        if tag:
            t_low = tag.lower()
            posts = [p for p in posts if any(t_low in x.lower() for x in (p.tags or []))]
        return [
            CommunityPostResponse(
                id=p.id,
                author_id=p.author_id,
                author_name=p.author.full_name if p.author else "Student",
                campus_name=p.campus_name,
                post_type=p.post_type,
                title=p.title,
                content=p.content,
                tags=p.tags or [],
                is_author=(p.author_id == user.id),
                created_at=p.created_at,
                updated_at=p.updated_at,
            )
            for p in posts
        ]

    def create_post(self, db: Session, user: User, payload: CommunityPostCreate) -> CommunityPostResponse:
        post = CommunityPost(
            author_id=user.id,
            campus_name=user.campus_name,
            post_type=payload.post_type,
            title=payload.title.strip(),
            content=payload.content.strip(),
            tags=[t.strip() for t in payload.tags if t.strip()][:8],
        )
        db.add(post)
        db.commit()
        db.refresh(post)
        return CommunityPostResponse(
            id=post.id,
            author_id=post.author_id,
            author_name=user.full_name,
            campus_name=post.campus_name,
            post_type=post.post_type,
            title=post.title,
            content=post.content,
            tags=post.tags or [],
            is_author=True,
            created_at=post.created_at,
            updated_at=post.updated_at,
        )

    def delete_post(self, db: Session, user: User, post_id: int) -> None:
        post = db.get(CommunityPost, post_id)
        if not post:
            raise EntityNotFoundException("CommunityPost", post_id)
        if post.author_id != user.id and user.role not in ("admin", "campus_staff"):
            raise ForbiddenException("You can only delete your own community posts.")
        db.delete(post)
        db.commit()

    # --- Team Requests ---
    def list_team_requests(
        self,
        db: Session,
        user: User,
        status_filter: Optional[str] = None,
    ) -> List[TeamRequestResponse]:
        stmt = select(TeamRequest).options(joinedload(TeamRequest.creator))
        if status_filter and status_filter.lower() != "all":
            stmt = stmt.where(TeamRequest.status == status_filter)
        stmt = stmt.order_by(TeamRequest.created_at.desc(), TeamRequest.id.desc())
        reqs = db.scalars(stmt).all()
        if user.role != "admin":
            reqs = [r for r in reqs if campuses_match(r.campus_name, user.campus_name)]
        return [
            TeamRequestResponse(
                id=r.id,
                creator_id=r.creator_id,
                creator_name=r.creator.full_name if r.creator else "Student",
                campus_name=r.campus_name,
                event_or_project_name=r.event_or_project_name,
                roles_needed=r.roles_needed or [],
                description=r.description,
                status=r.status,
                is_creator=(r.creator_id == user.id),
                created_at=r.created_at,
                updated_at=r.updated_at,
            )
            for r in reqs
        ]

    def create_team_request(self, db: Session, user: User, payload: TeamRequestCreate) -> TeamRequestResponse:
        tr = TeamRequest(
            creator_id=user.id,
            campus_name=user.campus_name,
            event_or_project_name=payload.event_or_project_name.strip(),
            roles_needed=[r.strip() for r in payload.roles_needed if r.strip()],
            description=payload.description.strip(),
            status="open",
        )
        db.add(tr)
        db.commit()
        db.refresh(tr)
        return TeamRequestResponse(
            id=tr.id,
            creator_id=tr.creator_id,
            creator_name=user.full_name,
            campus_name=tr.campus_name,
            event_or_project_name=tr.event_or_project_name,
            roles_needed=tr.roles_needed or [],
            description=tr.description,
            status=tr.status,
            is_creator=True,
            created_at=tr.created_at,
            updated_at=tr.updated_at,
        )

    def update_team_request_status(self, db: Session, user: User, req_id: int, new_status: str) -> TeamRequestResponse:
        tr = db.scalars(
            select(TeamRequest).options(joinedload(TeamRequest.creator)).where(TeamRequest.id == req_id)
        ).first()
        if not tr:
            raise EntityNotFoundException("TeamRequest", req_id)
        if tr.creator_id != user.id and user.role not in ("admin", "campus_staff"):
            raise ForbiddenException("Only the creator can update this team request.")
        tr.status = new_status
        db.commit()
        db.refresh(tr)
        return TeamRequestResponse(
            id=tr.id,
            creator_id=tr.creator_id,
            creator_name=tr.creator.full_name if tr.creator else "Student",
            campus_name=tr.campus_name,
            event_or_project_name=tr.event_or_project_name,
            roles_needed=tr.roles_needed or [],
            description=tr.description,
            status=tr.status,
            is_creator=(tr.creator_id == user.id),
            created_at=tr.created_at,
            updated_at=tr.updated_at,
        )


community_service = CommunityService()

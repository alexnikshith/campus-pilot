from typing import List, Optional
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.core.campus import campuses_match
from app.core.exceptions import EntityNotFoundException, ForbiddenException
from app.db.session import engine
from app.models.community import (
    CampusClub,
    ClubEvent,
    ClubEventRSVP,
    ClubMembership,
    ClubMessage,
    CommunityPost,
    CommunityPostComment,
    CommunityPostLike,
    TeamJoinRequest,
    TeamRequest,
)
from app.models.user import User
from app.services.notification_service import create_notification, notify_many
from app.schemas.community import (
    ClubCreateRequest,
    ClubDetailResponse,
    ClubEventCreateRequest,
    ClubEventResponse,
    ClubMemberResponse,
    ClubMessageCreateRequest,
    ClubMessageResponse,
    ClubResponse,
    CommunityPostCommentResponse,
    CommunityPostCreate,
    CommunityPostResponse,
    TeamJoinRequestCreate,
    TeamJoinRequestResponse,
    TeamRequestCreate,
    TeamRequestResponse,
)

_engagement_tables_ready = False


def _ensure_engagement_tables(db: Session) -> None:
    global _engagement_tables_ready
    if _engagement_tables_ready:
        return
    tables = (
        CommunityPostLike.__table__,
        CommunityPostComment.__table__,
        ClubMessage.__table__,
        ClubEvent.__table__,
        ClubEventRSVP.__table__,
        TeamJoinRequest.__table__,
    )
    try:
        for tbl in tables:
            tbl.create(bind=engine, checkfirst=True)
        _engagement_tables_ready = True
    except Exception:
        try:
            bind = db.get_bind()
            for tbl in tables:
                tbl.create(bind=bind, checkfirst=True)
            _engagement_tables_ready = True
        except Exception:
            pass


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
        is_lead=(club.lead_user_id == user.id or user.role in ("admin", "campus_staff")),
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
        create_notification(
            db,
            recipient_id=club.lead_user_id,
            actor_id=user.id,
            actor_name=user.full_name,
            notif_type="club_join",
            title=f"New member in {club.name}",
            message=f"{user.full_name} joined your club.",
            link="/community",
        )
        return {"club_id": club_id, "is_member": True}

    def _get_club_checked(self, db: Session, user: User, club_id: int) -> CampusClub:
        club = db.scalars(
            select(CampusClub)
            .options(
                joinedload(CampusClub.lead_user),
                joinedload(CampusClub.memberships).joinedload(ClubMembership.user),
            )
            .where(CampusClub.id == club_id)
        ).unique().first()
        if not club:
            raise EntityNotFoundException("CampusClub", club_id)
        if user.role != "admin" and not campuses_match(club.campus_name, user.campus_name):
            raise ForbiddenException("You can only access clubs on your own campus.")
        return club

    def get_club_detail(self, db: Session, user: User, club_id: int) -> ClubDetailResponse:
        _ensure_engagement_tables(db)
        club = self._get_club_checked(db, user, club_id)
        is_mod = club.lead_user_id == user.id or user.role in ("admin", "campus_staff")

        members = [
            ClubMemberResponse(
                user_id=m.user_id,
                full_name=m.user.full_name if m.user else "Student",
                email=m.user.email if m.user else "",
                role="lead" if m.user_id == club.lead_user_id else m.role,
                joined_at=m.joined_at,
            )
            for m in sorted(club.memberships or [], key=lambda x: (x.user_id != club.lead_user_id, x.joined_at))
        ]

        msg_rows = db.scalars(
            select(ClubMessage)
            .options(joinedload(ClubMessage.author))
            .where(ClubMessage.club_id == club_id)
            .order_by(ClubMessage.is_announcement.desc(), ClubMessage.created_at.asc(), ClubMessage.id.asc())
        ).all()
        messages = [
            ClubMessageResponse(
                id=m.id,
                club_id=m.club_id,
                author_id=m.author_id,
                author_name=m.author.full_name if m.author else "Student",
                content=m.content,
                is_announcement=m.is_announcement,
                can_delete=(m.author_id == user.id or is_mod),
                created_at=m.created_at,
            )
            for m in msg_rows
        ]

        ev_rows = db.scalars(
            select(ClubEvent)
            .options(joinedload(ClubEvent.creator), joinedload(ClubEvent.rsvps))
            .where(ClubEvent.club_id == club_id)
            .order_by(ClubEvent.created_at.desc(), ClubEvent.id.desc())
        ).unique().all()
        events = [
            ClubEventResponse(
                id=ev.id,
                club_id=ev.club_id,
                creator_id=ev.creator_id,
                creator_name=ev.creator.full_name if ev.creator else "Club Lead",
                title=ev.title,
                description=ev.description,
                event_date=ev.event_date,
                location=ev.location,
                rsvp_count=len(ev.rsvps or []),
                is_rsvped=any(r.user_id == user.id for r in (ev.rsvps or [])),
                can_delete=(ev.creator_id == user.id or is_mod),
                created_at=ev.created_at,
            )
            for ev in ev_rows
        ]

        return ClubDetailResponse(
            club=_club_resp(club, user),
            members=members,
            messages=messages,
            events=events,
        )

    def delete_club(self, db: Session, user: User, club_id: int) -> None:
        club = db.get(CampusClub, club_id)
        if not club:
            raise EntityNotFoundException("CampusClub", club_id)
        if club.lead_user_id != user.id and user.role not in ("admin", "campus_staff"):
            raise ForbiddenException("Only the club lead or admin can delete this club.")
        db.delete(club)
        db.commit()

    def post_club_message(
        self, db: Session, user: User, club_id: int, payload: ClubMessageCreateRequest
    ) -> ClubMessageResponse:
        _ensure_engagement_tables(db)
        club = self._get_club_checked(db, user, club_id)
        is_mod = club.lead_user_id == user.id or user.role in ("admin", "campus_staff")
        is_member = any(m.user_id == user.id for m in (club.memberships or []))
        if not is_member and not is_mod:
            raise ForbiddenException("Join this club first to participate in the club chat.")
        msg = ClubMessage(
            club_id=club_id,
            author_id=user.id,
            content=payload.content.strip(),
            is_announcement=(payload.is_announcement and is_mod),
        )
        db.add(msg)
        db.commit()
        db.refresh(msg)
        member_ids = [m.user_id for m in (club.memberships or [])]
        notify_many(
            db,
            recipient_ids=member_ids,
            actor_id=user.id,
            actor_name=user.full_name,
            notif_type="club_message",
            title=(f"Announcement in {club.name}" if msg.is_announcement else f"New message in {club.name}"),
            message=f"{user.full_name}: {msg.content[:120]}",
            link="/community",
        )
        return ClubMessageResponse(
            id=msg.id,
            club_id=msg.club_id,
            author_id=msg.author_id,
            author_name=user.full_name,
            content=msg.content,
            is_announcement=msg.is_announcement,
            can_delete=True,
            created_at=msg.created_at,
        )

    def delete_club_message(self, db: Session, user: User, message_id: int) -> None:
        _ensure_engagement_tables(db)
        msg = db.get(ClubMessage, message_id)
        if not msg:
            raise EntityNotFoundException("ClubMessage", message_id)
        club = db.get(CampusClub, msg.club_id)
        is_allowed = (
            msg.author_id == user.id
            or (club and club.lead_user_id == user.id)
            or user.role in ("admin", "campus_staff")
        )
        if not is_allowed:
            raise ForbiddenException("You cannot delete this message.")
        db.delete(msg)
        db.commit()

    def create_club_event(
        self, db: Session, user: User, club_id: int, payload: ClubEventCreateRequest
    ) -> ClubEventResponse:
        _ensure_engagement_tables(db)
        club = self._get_club_checked(db, user, club_id)
        is_mod = club.lead_user_id == user.id or user.role in ("admin", "campus_staff")
        if not is_mod:
            raise ForbiddenException("Only the club lead or admin can schedule club events.")
        ev = ClubEvent(
            club_id=club_id,
            creator_id=user.id,
            title=payload.title.strip(),
            description=payload.description.strip(),
            event_date=payload.event_date.strip(),
            location=payload.location.strip(),
        )
        db.add(ev)
        db.commit()
        db.refresh(ev)
        member_ids = [m.user_id for m in (club.memberships or [])]
        notify_many(
            db,
            recipient_ids=member_ids,
            actor_id=user.id,
            actor_name=user.full_name,
            notif_type="club_event",
            title=f"New event in {club.name}",
            message=f"{ev.title} • {ev.event_date} at {ev.location}",
            link="/community",
        )
        return ClubEventResponse(
            id=ev.id,
            club_id=ev.club_id,
            creator_id=ev.creator_id,
            creator_name=user.full_name,
            title=ev.title,
            description=ev.description,
            event_date=ev.event_date,
            location=ev.location,
            rsvp_count=0,
            is_rsvped=False,
            can_delete=True,
            created_at=ev.created_at,
        )

    def delete_club_event(self, db: Session, user: User, event_id: int) -> None:
        _ensure_engagement_tables(db)
        ev = db.get(ClubEvent, event_id)
        if not ev:
            raise EntityNotFoundException("ClubEvent", event_id)
        club = db.get(CampusClub, ev.club_id)
        is_allowed = (
            ev.creator_id == user.id
            or (club and club.lead_user_id == user.id)
            or user.role in ("admin", "campus_staff")
        )
        if not is_allowed:
            raise ForbiddenException("You cannot delete this event.")
        db.delete(ev)
        db.commit()

    def toggle_event_rsvp(self, db: Session, user: User, event_id: int) -> dict:
        _ensure_engagement_tables(db)
        ev = db.get(ClubEvent, event_id)
        if not ev:
            raise EntityNotFoundException("ClubEvent", event_id)
        existing = db.scalar(
            select(ClubEventRSVP).where(
                ClubEventRSVP.event_id == event_id,
                ClubEventRSVP.user_id == user.id,
            )
        )
        if existing:
            db.delete(existing)
            is_rsvped = False
        else:
            db.add(ClubEventRSVP(event_id=event_id, user_id=user.id))
            is_rsvped = True
        db.commit()
        if is_rsvped:
            create_notification(
                db,
                recipient_id=ev.creator_id,
                actor_id=user.id,
                actor_name=user.full_name,
                notif_type="event_rsvp",
                title="New Event RSVP",
                message=f"{user.full_name} is attending '{ev.title}'.",
                link="/community",
            )
        rsvp_count = (
            db.scalar(select(func.count(ClubEventRSVP.id)).where(ClubEventRSVP.event_id == event_id)) or 0
        )
        return {"event_id": event_id, "is_rsvped": is_rsvped, "rsvp_count": rsvp_count}

    # --- Community Posts ---
    def _serialize_post(self, p: CommunityPost, user: User) -> CommunityPostResponse:
        likes = p.likes or []
        comments = p.comments or []
        is_admin_or_staff = user.role in ("admin", "campus_staff")
        return CommunityPostResponse(
            id=p.id,
            author_id=p.author_id,
            author_name=p.author.full_name if p.author else "Student",
            campus_name=p.campus_name,
            post_type=p.post_type,
            title=p.title,
            content=p.content,
            tags=p.tags or [],
            is_author=(p.author_id == user.id),
            like_count=len(likes),
            is_liked=any(lk.user_id == user.id for lk in likes),
            comment_count=len(comments),
            comments=[
                CommunityPostCommentResponse(
                    id=c.id,
                    post_id=c.post_id,
                    author_id=c.author_id,
                    author_name=c.author.full_name if c.author else "Student",
                    content=c.content,
                    can_delete=(c.author_id == user.id or p.author_id == user.id or is_admin_or_staff),
                    created_at=c.created_at,
                )
                for c in comments
            ],
            created_at=p.created_at,
            updated_at=p.updated_at,
        )

    def list_posts(
        self,
        db: Session,
        user: User,
        post_type: Optional[str] = None,
        tag: Optional[str] = None,
    ) -> List[CommunityPostResponse]:
        _ensure_engagement_tables(db)
        stmt = select(CommunityPost).options(
            joinedload(CommunityPost.author),
            joinedload(CommunityPost.likes),
            joinedload(CommunityPost.comments).joinedload(CommunityPostComment.author),
        )
        if post_type and post_type.lower() != "all":
            stmt = stmt.where(CommunityPost.post_type == post_type)
        stmt = stmt.order_by(CommunityPost.created_at.desc(), CommunityPost.id.desc())
        posts = db.scalars(stmt).unique().all()
        if user.role != "admin":
            posts = [p for p in posts if campuses_match(p.campus_name, user.campus_name)]
        if tag:
            t_low = tag.lower()
            posts = [p for p in posts if any(t_low in x.lower() for x in (p.tags or []))]
        return [self._serialize_post(p, user) for p in posts]

    def create_post(self, db: Session, user: User, payload: CommunityPostCreate) -> CommunityPostResponse:
        _ensure_engagement_tables(db)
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
            like_count=0,
            is_liked=False,
            comment_count=0,
            comments=[],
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

    def toggle_post_like(self, db: Session, user: User, post_id: int) -> dict:
        _ensure_engagement_tables(db)
        post = db.get(CommunityPost, post_id)
        if not post:
            raise EntityNotFoundException("CommunityPost", post_id)
        if user.role != "admin" and not campuses_match(post.campus_name, user.campus_name):
            raise ForbiddenException("You can only interact with posts on your campus.")

        existing = db.scalar(
            select(CommunityPostLike).where(
                CommunityPostLike.post_id == post_id,
                CommunityPostLike.user_id == user.id,
            )
        )
        if existing:
            db.delete(existing)
            is_liked = False
        else:
            db.add(CommunityPostLike(post_id=post_id, user_id=user.id))
            is_liked = True
        db.commit()
        if is_liked:
            create_notification(
                db,
                recipient_id=post.author_id,
                actor_id=user.id,
                actor_name=user.full_name,
                notif_type="like",
                title="New Like on Your Post",
                message=f"{user.full_name} liked your post '{post.title}'.",
                link="/community",
            )
        like_count = (
            db.scalar(select(func.count(CommunityPostLike.id)).where(CommunityPostLike.post_id == post_id)) or 0
        )
        return {"post_id": post_id, "is_liked": is_liked, "like_count": like_count}

    def add_comment(self, db: Session, user: User, post_id: int, content: str) -> CommunityPostCommentResponse:
        _ensure_engagement_tables(db)
        post = db.get(CommunityPost, post_id)
        if not post:
            raise EntityNotFoundException("CommunityPost", post_id)
        if user.role != "admin" and not campuses_match(post.campus_name, user.campus_name):
            raise ForbiddenException("You can only comment on posts on your campus.")

        comment = CommunityPostComment(
            post_id=post_id,
            author_id=user.id,
            content=content.strip(),
        )
        db.add(comment)
        db.commit()
        db.refresh(comment)
        create_notification(
            db,
            recipient_id=post.author_id,
            actor_id=user.id,
            actor_name=user.full_name,
            notif_type="comment",
            title="New Comment on Your Post",
            message=f"{user.full_name} commented on '{post.title}': {comment.content[:100]}",
            link="/community",
        )
        return CommunityPostCommentResponse(
            id=comment.id,
            post_id=comment.post_id,
            author_id=comment.author_id,
            author_name=user.full_name,
            content=comment.content,
            can_delete=True,
            created_at=comment.created_at,
        )

    def delete_comment(self, db: Session, user: User, comment_id: int) -> None:
        _ensure_engagement_tables(db)
        comment = db.get(CommunityPostComment, comment_id)
        if not comment:
            raise EntityNotFoundException("CommunityPostComment", comment_id)
        post = db.get(CommunityPost, comment.post_id)
        is_allowed = (
            comment.author_id == user.id
            or (post and post.author_id == user.id)
            or user.role in ("admin", "campus_staff")
        )
        if not is_allowed:
            raise ForbiddenException("You do not have permission to delete this comment.")
        db.delete(comment)
        db.commit()

    # --- Team Requests ---
    def _serialize_team_request(self, r: TeamRequest, user: User) -> TeamRequestResponse:
        jrs = r.join_requests or []
        is_owner_or_mod = r.creator_id == user.id or user.role in ("admin", "campus_staff")
        mine = next((jr for jr in jrs if jr.applicant_id == user.id), None)
        return TeamRequestResponse(
            id=r.id,
            creator_id=r.creator_id,
            creator_name=r.creator.full_name if r.creator else "Student",
            creator_email=r.creator.email if r.creator else "",
            campus_name=r.campus_name,
            event_or_project_name=r.event_or_project_name,
            roles_needed=r.roles_needed or [],
            description=r.description,
            status=r.status,
            is_creator=(r.creator_id == user.id),
            join_requests_count=len(jrs),
            my_join_status=mine.status if mine else None,
            join_requests=[
                TeamJoinRequestResponse(
                    id=jr.id,
                    team_request_id=jr.team_request_id,
                    applicant_id=jr.applicant_id,
                    applicant_name=jr.applicant.full_name if jr.applicant else "Student",
                    applicant_email=jr.applicant.email if jr.applicant else "",
                    role_applied=jr.role_applied,
                    message=jr.message,
                    status=jr.status,
                    created_at=jr.created_at,
                )
                for jr in sorted(jrs, key=lambda x: x.created_at, reverse=True)
            ]
            if is_owner_or_mod
            else [],
            created_at=r.created_at,
            updated_at=r.updated_at,
        )

    def list_team_requests(
        self,
        db: Session,
        user: User,
        status_filter: Optional[str] = None,
    ) -> List[TeamRequestResponse]:
        _ensure_engagement_tables(db)
        stmt = select(TeamRequest).options(
            joinedload(TeamRequest.creator),
            joinedload(TeamRequest.join_requests).joinedload(TeamJoinRequest.applicant),
        )
        if status_filter and status_filter.lower() != "all":
            stmt = stmt.where(TeamRequest.status == status_filter)
        stmt = stmt.order_by(TeamRequest.created_at.desc(), TeamRequest.id.desc())
        reqs = db.scalars(stmt).unique().all()
        if user.role != "admin":
            reqs = [r for r in reqs if campuses_match(r.campus_name, user.campus_name)]
        return [self._serialize_team_request(r, user) for r in reqs]

    def create_team_request(self, db: Session, user: User, payload: TeamRequestCreate) -> TeamRequestResponse:
        _ensure_engagement_tables(db)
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
            creator_email=user.email,
            campus_name=tr.campus_name,
            event_or_project_name=tr.event_or_project_name,
            roles_needed=tr.roles_needed or [],
            description=tr.description,
            status=tr.status,
            is_creator=True,
            join_requests_count=0,
            my_join_status=None,
            join_requests=[],
            created_at=tr.created_at,
            updated_at=tr.updated_at,
        )

    def delete_team_request(self, db: Session, user: User, req_id: int) -> None:
        tr = db.get(TeamRequest, req_id)
        if not tr:
            raise EntityNotFoundException("TeamRequest", req_id)
        if tr.creator_id != user.id and user.role not in ("admin", "campus_staff"):
            raise ForbiddenException("Only the creator or admin can delete this team request.")
        db.delete(tr)
        db.commit()

    def apply_to_team_request(
        self, db: Session, user: User, req_id: int, payload: TeamJoinRequestCreate
    ) -> TeamJoinRequestResponse:
        _ensure_engagement_tables(db)
        tr = db.get(TeamRequest, req_id)
        if not tr:
            raise EntityNotFoundException("TeamRequest", req_id)
        if tr.creator_id == user.id:
            raise ForbiddenException("You already own this team request.")
        if user.role != "admin" and not campuses_match(tr.campus_name, user.campus_name):
            raise ForbiddenException("You can only apply to team requests on your campus.")

        existing = db.scalar(
            select(TeamJoinRequest).where(
                TeamJoinRequest.team_request_id == req_id,
                TeamJoinRequest.applicant_id == user.id,
            )
        )
        if existing:
            existing.role_applied = payload.role_applied.strip()
            existing.message = payload.message.strip()
            existing.status = "pending"
            jr = existing
        else:
            jr = TeamJoinRequest(
                team_request_id=req_id,
                applicant_id=user.id,
                role_applied=payload.role_applied.strip(),
                message=payload.message.strip(),
                status="pending",
            )
            db.add(jr)
        db.commit()
        db.refresh(jr)

        create_notification(
            db,
            recipient_id=tr.creator_id,
            actor_id=user.id,
            actor_name=user.full_name,
            notif_type="team_join",
            title=f"Team Join Request: {tr.event_or_project_name}",
            message=f"{user.full_name} ({user.email}) applied as {jr.role_applied}.",
            link="/community",
        )
        return TeamJoinRequestResponse(
            id=jr.id,
            team_request_id=jr.team_request_id,
            applicant_id=jr.applicant_id,
            applicant_name=user.full_name,
            applicant_email=user.email,
            role_applied=jr.role_applied,
            message=jr.message,
            status=jr.status,
            created_at=jr.created_at,
        )

    def respond_to_join_request(
        self, db: Session, user: User, join_id: int, new_status: str
    ) -> TeamJoinRequestResponse:
        _ensure_engagement_tables(db)
        jr = db.scalars(
            select(TeamJoinRequest)
            .options(joinedload(TeamJoinRequest.applicant), joinedload(TeamJoinRequest.team_request))
            .where(TeamJoinRequest.id == join_id)
        ).first()
        if not jr:
            raise EntityNotFoundException("TeamJoinRequest", join_id)
        tr = jr.team_request
        if tr.creator_id != user.id and user.role not in ("admin", "campus_staff"):
            raise ForbiddenException("Only the team creator can accept or decline applicants.")

        jr.status = new_status
        db.commit()
        db.refresh(jr)

        create_notification(
            db,
            recipient_id=jr.applicant_id,
            actor_id=user.id,
            actor_name=user.full_name,
            notif_type="team_join",
            title=f"Team Request {new_status.capitalize()}",
            message=f"{user.full_name} {new_status} your request to join '{tr.event_or_project_name}'.",
            link="/community",
        )
        return TeamJoinRequestResponse(
            id=jr.id,
            team_request_id=jr.team_request_id,
            applicant_id=jr.applicant_id,
            applicant_name=jr.applicant.full_name if jr.applicant else "Student",
            applicant_email=jr.applicant.email if jr.applicant else "",
            role_applied=jr.role_applied,
            message=jr.message,
            status=jr.status,
            created_at=jr.created_at,
        )

    def update_team_request_status(self, db: Session, user: User, req_id: int, new_status: str) -> TeamRequestResponse:
        _ensure_engagement_tables(db)
        tr = db.scalars(
            select(TeamRequest)
            .options(
                joinedload(TeamRequest.creator),
                joinedload(TeamRequest.join_requests).joinedload(TeamJoinRequest.applicant),
            )
            .where(TeamRequest.id == req_id)
        ).unique().first()
        if not tr:
            raise EntityNotFoundException("TeamRequest", req_id)
        if tr.creator_id != user.id and user.role not in ("admin", "campus_staff"):
            raise ForbiddenException("Only the creator can update this team request.")
        tr.status = new_status
        db.commit()
        db.refresh(tr)
        return self._serialize_team_request(tr, user)


community_service = CommunityService()

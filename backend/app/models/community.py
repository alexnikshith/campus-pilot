from datetime import datetime, timezone
from typing import Optional, List, TYPE_CHECKING
from sqlalchemy import String, Boolean, Integer, Text, ForeignKey, JSON, DateTime, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.models.base import Base, TimestampMixin

if TYPE_CHECKING:
    from app.models.user import User

class CampusClub(Base):
    __tablename__ = "campus_clubs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    lead_user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False
    )
    campus_name: Mapped[str] = mapped_column(String(120), index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    category: Mapped[str] = mapped_column(
        String(60),
        default="coding",
        index=True,
        nullable=False
    )  # coding, robotics, ai, cultural, design, entrepreneurship
    description: Mapped[str] = mapped_column(Text, nullable=False)
    logo_url: Mapped[Optional[str]] = mapped_column(String(300), nullable=True)
    is_official: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False
    )

    lead_user: Mapped["User"] = relationship("User", back_populates="clubs_led", foreign_keys=[lead_user_id])
    memberships: Mapped[List["ClubMembership"]] = relationship(
        "ClubMembership",
        back_populates="club",
        cascade="all, delete-orphan"
    )
    messages: Mapped[List["ClubMessage"]] = relationship(
        "ClubMessage",
        back_populates="club",
        cascade="all, delete-orphan",
    )
    events: Mapped[List["ClubEvent"]] = relationship(
        "ClubEvent",
        back_populates="club",
        cascade="all, delete-orphan",
    )

    def __repr__(self) -> str:
        return f"<CampusClub id={self.id} name='{self.name}' campus='{self.campus_name}'>"


class ClubMessage(Base):
    __tablename__ = "club_messages"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    club_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("campus_clubs.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    author_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    content: Mapped[str] = mapped_column(Text, nullable=False)
    is_announcement: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    club: Mapped["CampusClub"] = relationship("CampusClub", back_populates="messages")
    author: Mapped["User"] = relationship("User")


class ClubEvent(Base):
    __tablename__ = "club_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    club_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("campus_clubs.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    creator_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    event_date: Mapped[str] = mapped_column(String(80), nullable=False)
    location: Mapped[str] = mapped_column(String(200), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    club: Mapped["CampusClub"] = relationship("CampusClub", back_populates="events")
    creator: Mapped["User"] = relationship("User")
    rsvps: Mapped[List["ClubEventRSVP"]] = relationship(
        "ClubEventRSVP",
        back_populates="event",
        cascade="all, delete-orphan",
    )


class ClubEventRSVP(Base):
    __tablename__ = "club_event_rsvps"
    __table_args__ = (
        UniqueConstraint("event_id", "user_id", name="uq_club_event_user_rsvp"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    event_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("club_events.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    event: Mapped["ClubEvent"] = relationship("ClubEvent", back_populates="rsvps")


class ClubMembership(Base):
    __tablename__ = "club_memberships"
    __table_args__ = (
        UniqueConstraint("club_id", "user_id", name="uq_club_user_membership"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    club_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("campus_clubs.id", ondelete="CASCADE"),
        index=True,
        nullable=False
    )
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False
    )
    role: Mapped[str] = mapped_column(String(40), default="member", nullable=False)  # member, coordinator, lead
    joined_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False
    )

    club: Mapped["CampusClub"] = relationship("CampusClub", back_populates="memberships")
    user: Mapped["User"] = relationship("User", back_populates="club_memberships")


class CommunityPost(Base, TimestampMixin):
    __tablename__ = "community_posts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    author_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False
    )
    campus_name: Mapped[str] = mapped_column(String(120), index=True, nullable=False)
    post_type: Mapped[str] = mapped_column(
        String(50),
        default="project_showcase",
        index=True,
        nullable=False
    )  # project_showcase, idea, event_announcement, general
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    tags: Mapped[list] = mapped_column(JSON, default=list, nullable=False)

    author: Mapped["User"] = relationship("User", back_populates="community_posts")
    likes: Mapped[List["CommunityPostLike"]] = relationship(
        "CommunityPostLike",
        back_populates="post",
        cascade="all, delete-orphan",
    )
    comments: Mapped[List["CommunityPostComment"]] = relationship(
        "CommunityPostComment",
        back_populates="post",
        cascade="all, delete-orphan",
        order_by="CommunityPostComment.created_at.asc()",
    )

    def __repr__(self) -> str:
        return f"<CommunityPost id={self.id} title='{self.title}' type='{self.post_type}'>"


class CommunityPostLike(Base):
    __tablename__ = "community_post_likes"
    __table_args__ = (
        UniqueConstraint("post_id", "user_id", name="uq_community_post_user_like"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    post_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("community_posts.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    post: Mapped["CommunityPost"] = relationship("CommunityPost", back_populates="likes")


class CommunityPostComment(Base):
    __tablename__ = "community_post_comments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    post_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("community_posts.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    author_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    content: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    post: Mapped["CommunityPost"] = relationship("CommunityPost", back_populates="comments")
    author: Mapped["User"] = relationship("User")


class TeamRequest(Base, TimestampMixin):
    __tablename__ = "team_requests"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    creator_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False
    )
    campus_name: Mapped[str] = mapped_column(String(120), index=True, nullable=False)
    event_or_project_name: Mapped[str] = mapped_column(String(180), nullable=False)
    roles_needed: Mapped[list] = mapped_column(JSON, default=list, nullable=False)  # ['Frontend', 'Backend']
    description: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(
        String(30),
        default="open",
        index=True,
        nullable=False
    )  # open, filled, closed

    creator: Mapped["User"] = relationship("User", back_populates="team_requests")
    join_requests: Mapped[List["TeamJoinRequest"]] = relationship(
        "TeamJoinRequest",
        back_populates="team_request",
        cascade="all, delete-orphan",
    )

    def __repr__(self) -> str:
        return f"<TeamRequest id={self.id} event='{self.event_or_project_name}' status='{self.status}'>"


class TeamJoinRequest(Base):
    __tablename__ = "team_join_requests"
    __table_args__ = (
        UniqueConstraint("team_request_id", "applicant_id", name="uq_team_join_applicant"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    team_request_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("team_requests.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    applicant_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    role_applied: Mapped[str] = mapped_column(String(80), nullable=False)
    message: Mapped[str] = mapped_column(Text, default="", nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="pending", nullable=False)  # pending | accepted | declined
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    team_request: Mapped["TeamRequest"] = relationship("TeamRequest", back_populates="join_requests")
    applicant: Mapped["User"] = relationship("User")

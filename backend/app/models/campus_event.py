from datetime import datetime, timezone
from typing import Optional
from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column
from app.models.base import Base


class CampusEvent(Base):
    __tablename__ = "campus_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    creator_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    campus_name: Mapped[str] = mapped_column(String(120), index=True, nullable=False)
    event_category: Mapped[str] = mapped_column(String(30), index=True, nullable=False)  # tech, cultural, campus
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    event_date: Mapped[str] = mapped_column(String(20), index=True, nullable=False)  # YYYY-MM-DD
    event_time: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)  # e.g., 10:00 AM
    venue: Mapped[str] = mapped_column(String(160), default="Main Auditorium", nullable=False)
    organizer: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    registration_url: Mapped[Optional[str]] = mapped_column(String(300), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )


class CampusEventRSVP(Base):
    __tablename__ = "campus_event_rsvps"
    __table_args__ = (
        UniqueConstraint("event_id", "user_id", name="uq_campus_event_user_rsvp"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    event_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("campus_events.id", ondelete="CASCADE"),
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

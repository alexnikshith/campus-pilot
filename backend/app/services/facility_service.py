from datetime import datetime, timezone
from typing import List, Optional
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.campus import campuses_match
from app.core.exceptions import EntityNotFoundException, ForbiddenException
from app.models.facility import FacilityTicket
from app.models.user import User
from app.services.notification_service import create_notification
from app.schemas.facility import (
    FacilityTicketCreate,
    FacilityTicketResponse,
    FacilityTicketStats,
    FacilityTicketStatusUpdate,
)


def _to_resp(t: FacilityTicket) -> FacilityTicketResponse:
    return FacilityTicketResponse(
        id=t.id,
        reporter_id=t.reporter_id,
        reporter_name=t.reporter.full_name if t.reporter else "Student",
        campus_name=t.campus_name,
        facility_area=t.facility_area,
        block_or_building=t.block_or_building,
        room_or_location=t.room_or_location,
        issue_category=t.issue_category,
        title=t.title,
        description=t.description,
        urgency=t.urgency,
        status=t.status,
        assigned_staff=t.assigned_staff,
        resolution_notes=t.resolution_notes,
        created_at=t.created_at,
        resolved_at=t.resolved_at,
    )


class FacilityService:
    def create_ticket(self, db: Session, user: User, payload: FacilityTicketCreate) -> FacilityTicketResponse:
        ticket = FacilityTicket(
            reporter_id=user.id,
            campus_name=user.campus_name,
            facility_area=payload.facility_area,
            block_or_building=payload.block_or_building.strip(),
            room_or_location=payload.room_or_location.strip(),
            issue_category=payload.issue_category,
            title=payload.title.strip(),
            description=payload.description.strip(),
            urgency=payload.urgency,
            status="open",
        )
        db.add(ticket)
        db.commit()
        return self.get_ticket(db, user, ticket.id)

    def list_tickets(
        self,
        db: Session,
        user: User,
        status_filter: Optional[str] = None,
        category: Optional[str] = None,
    ) -> List[FacilityTicketResponse]:
        stmt = select(FacilityTicket).options(joinedload(FacilityTicket.reporter))
        if user.role == "student":
            stmt = stmt.where(FacilityTicket.reporter_id == user.id)

        if status_filter and status_filter.lower() != "all":
            stmt = stmt.where(FacilityTicket.status == status_filter)
        if category and category.lower() != "all":
            stmt = stmt.where(FacilityTicket.issue_category == category)

        stmt = stmt.order_by(FacilityTicket.created_at.desc(), FacilityTicket.id.desc())
        rows = db.scalars(stmt).all()
        if user.role == "campus_staff":
            rows = [t for t in rows if campuses_match(t.campus_name, user.campus_name)]
        return [_to_resp(t) for t in rows]

    def get_ticket(self, db: Session, user: User, ticket_id: int) -> FacilityTicketResponse:
        t = db.scalars(
            select(FacilityTicket).options(joinedload(FacilityTicket.reporter)).where(FacilityTicket.id == ticket_id)
        ).first()
        if not t:
            raise EntityNotFoundException("FacilityTicket", ticket_id)
        if user.role == "student" and t.reporter_id != user.id:
            raise ForbiddenException("You can only view your own facility maintenance tickets.")
        if user.role == "campus_staff" and not campuses_match(t.campus_name, user.campus_name):
            raise ForbiddenException("Ticket belongs to a different campus.")
        return _to_resp(t)

    def update_status(
        self,
        db: Session,
        user: User,
        ticket_id: int,
        payload: FacilityTicketStatusUpdate,
    ) -> FacilityTicketResponse:
        t = db.get(FacilityTicket, ticket_id)
        if not t:
            raise EntityNotFoundException("FacilityTicket", ticket_id)
        if user.role == "campus_staff" and not campuses_match(t.campus_name, user.campus_name):
            raise ForbiddenException("Ticket belongs to a different campus.")

        t.status = payload.status
        if payload.assigned_staff is not None:
            t.assigned_staff = payload.assigned_staff.strip()
        if payload.resolution_notes is not None:
            t.resolution_notes = payload.resolution_notes.strip()
        if payload.status == "resolved":
            t.resolved_at = datetime.now(timezone.utc)
        db.commit()
        create_notification(
            db,
            recipient_id=t.reporter_id,
            actor_id=user.id,
            actor_name=user.full_name,
            notif_type="ticket_update",
            title=f"Ticket #{t.id}: {payload.status.replace('_', ' ').title()}",
            message=f"{t.title} status was updated by {user.full_name}.",
            link="/hostel",
        )
        return self.get_ticket(db, user, ticket_id)

    def get_stats(self, db: Session, user: User) -> FacilityTicketStats:
        tickets = self.list_tickets(db, user)
        return FacilityTicketStats(
            total=len(tickets),
            open=sum(1 for t in tickets if t.status == "open"),
            in_progress=sum(1 for t in tickets if t.status in ("acknowledged", "in_progress")),
            resolved=sum(1 for t in tickets if t.status == "resolved"),
        )


facility_service = FacilityService()

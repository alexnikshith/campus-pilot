from typing import List, Optional
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_active_user, require_role
from app.db.session import get_db
from app.models.user import User
from app.schemas.common import ResponseEnvelope
from app.schemas.facility import (
    FacilityTicketCreate,
    FacilityTicketResponse,
    FacilityTicketStats,
    FacilityTicketStatusUpdate,
)
from app.services.facility_service import facility_service

router = APIRouter(prefix="/hostel", tags=["Hostel & Campus Facility Services"])


@router.get("/tickets/stats", response_model=ResponseEnvelope[FacilityTicketStats])
def get_ticket_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    stats = facility_service.get_stats(db, current_user)
    return ResponseEnvelope(success=True, data=stats, message="Facility ticket stats retrieved")


@router.get("/tickets", response_model=ResponseEnvelope[List[FacilityTicketResponse]])
def list_tickets(
    status_filter: Optional[str] = Query(None, alias="status"),
    category: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    items = facility_service.list_tickets(db, current_user, status_filter=status_filter, category=category)
    return ResponseEnvelope(success=True, data=items, message="Facility tickets retrieved")


@router.post("/tickets", response_model=ResponseEnvelope[FacilityTicketResponse], status_code=status.HTTP_201_CREATED)
def create_ticket(
    payload: FacilityTicketCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    ticket = facility_service.create_ticket(db, current_user, payload)
    return ResponseEnvelope(success=True, data=ticket, message="Maintenance ticket submitted")


@router.get("/tickets/{ticket_id}", response_model=ResponseEnvelope[FacilityTicketResponse])
def get_ticket(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    ticket = facility_service.get_ticket(db, current_user, ticket_id)
    return ResponseEnvelope(success=True, data=ticket, message="Ticket details retrieved")


@router.patch("/tickets/{ticket_id}/status", response_model=ResponseEnvelope[FacilityTicketResponse])
def update_ticket_status(
    ticket_id: int,
    payload: FacilityTicketStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "campus_staff"])),
):
    ticket = facility_service.update_status(db, current_user, ticket_id, payload)
    return ResponseEnvelope(success=True, data=ticket, message=f"Ticket updated to {ticket.status}")

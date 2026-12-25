from typing import List, Optional
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_active_user, require_role
from app.db.session import get_db
from app.models.user import User
from app.schemas.common import ResponseEnvelope
from app.schemas.opportunity import (
    ApplicationTrackRequest,
    ApplicationTrackingResponse,
    OpportunityCreateRequest,
    OpportunityResponse,
)
from app.services.live_jobs_service import (
    ensure_official_portals,
    sync_live_jobs_from_career_feeds,
    verify_active_opportunities,
)
from app.services.opportunity_service import opportunity_service

router = APIRouter(prefix="/opportunities", tags=["Universal Opportunity Hub"])


@router.get("", response_model=ResponseEnvelope[List[OpportunityResponse]])
def list_opportunities(
    category: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    location: Optional[str] = Query(None),
    verified_only: bool = Query(False),
    graduation_year: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    ensure_official_portals(db)
    items = opportunity_service.list_opportunities(
        db,
        current_user,
        category=category,
        search=search,
        location=location,
        verified_only=verified_only,
        graduation_year=graduation_year,
    )
    return ResponseEnvelope(success=True, data=items, message="Opportunities retrieved successfully")


@router.post("/sync-live", response_model=ResponseEnvelope[dict])
async def sync_live_verified_jobs(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    result = await sync_live_jobs_from_career_feeds(db)
    return ResponseEnvelope(
        success=True,
        data=result,
        message=f"Synced {result['added']} new verified open jobs from live career feeds",
    )


@router.post("/verify-active", response_model=ResponseEnvelope[dict])
async def verify_opportunities_active(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    result = await verify_active_opportunities(db)
    return ResponseEnvelope(
        success=True,
        data=result,
        message=(
            f"Verified {result['total_checked']} jobs: "
            f"{result['active']} active, {result['expired_removed']} expired removed"
        ),
    )


@router.get("/saved", response_model=ResponseEnvelope[List[OpportunityResponse]])
def list_saved_opportunities(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    items = opportunity_service.list_saved(db, current_user)
    return ResponseEnvelope(success=True, data=items, message="Saved opportunities retrieved")


@router.get("/applications", response_model=ResponseEnvelope[List[ApplicationTrackingResponse]])
def list_my_applications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    items = opportunity_service.list_applications(db, current_user)
    return ResponseEnvelope(success=True, data=items, message="Application pipeline retrieved")


@router.post("", response_model=ResponseEnvelope[OpportunityResponse], status_code=status.HTTP_201_CREATED)
def create_opportunity(
    payload: OpportunityCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "campus_staff"])),
):
    opp = opportunity_service.create_opportunity(db, current_user, payload)
    return ResponseEnvelope(success=True, data=opp, message="Opportunity published successfully")


@router.get("/{opportunity_id}", response_model=ResponseEnvelope[OpportunityResponse])
def get_opportunity_detail(
    opportunity_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    opp = opportunity_service.get_opportunity(db, current_user, opportunity_id)
    return ResponseEnvelope(success=True, data=opp, message="Opportunity details retrieved")


@router.post("/{opportunity_id}/save", response_model=ResponseEnvelope[dict])
def toggle_save_opportunity(
    opportunity_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    res = opportunity_service.toggle_save(db, current_user, opportunity_id)
    return ResponseEnvelope(
        success=True,
        data=res,
        message="Saved to shortlist" if res["is_saved"] else "Removed from shortlist",
    )


@router.post("/{opportunity_id}/track", response_model=ResponseEnvelope[ApplicationTrackingResponse])
def track_application(
    opportunity_id: int,
    payload: ApplicationTrackRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    res = opportunity_service.track_application(db, current_user, opportunity_id, payload)
    return ResponseEnvelope(success=True, data=res, message=f"Application status updated to {res.status}")

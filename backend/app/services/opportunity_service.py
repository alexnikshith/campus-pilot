from datetime import datetime, timezone
from typing import Dict, List, Optional
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import EntityNotFoundException
from app.models.opportunity import ApplicationTracking, Opportunity, SavedOpportunity
from app.models.user import User
from app.schemas.opportunity import (
    ApplicationTrackRequest,
    ApplicationTrackingResponse,
    OpportunityCreateRequest,
    OpportunityResponse,
)


def _hydrate(
    opp: Opportunity,
    saved_ids: set,
    apps_map: Dict[int, ApplicationTracking],
) -> OpportunityResponse:
    app = apps_map.get(opp.id)
    return OpportunityResponse(
        id=opp.id,
        category=opp.category,
        company_name=opp.company_name,
        job_title=opp.job_title,
        description=opp.description,
        required_skills=opp.required_skills or [],
        eligibility_criteria=opp.eligibility_criteria,
        graduation_years=opp.graduation_years or [],
        minimum_cgpa=opp.minimum_cgpa,
        location=opp.location,
        prize_or_stipend=opp.prize_or_stipend,
        application_url=opp.application_url,
        deadline=opp.deadline,
        source=opp.source,
        verification_status=opp.verification_status,
        is_saved=(opp.id in saved_ids),
        application_status=(app.status if app else None),
        application_notes=(app.notes if app else None),
        created_at=opp.created_at,
        updated_at=opp.updated_at,
    )


class OpportunityService:
    def _user_maps(self, db: Session, user_id: int):
        saved_ids = set(
            db.scalars(select(SavedOpportunity.opportunity_id).where(SavedOpportunity.user_id == user_id)).all()
        )
        apps = db.scalars(select(ApplicationTracking).where(ApplicationTracking.user_id == user_id)).all()
        apps_map = {a.opportunity_id: a for a in apps}
        return saved_ids, apps_map

    def list_opportunities(
        self,
        db: Session,
        user: User,
        category: Optional[str] = None,
        search: Optional[str] = None,
        location: Optional[str] = None,
        verified_only: bool = False,
        graduation_year: Optional[int] = None,
    ) -> List[OpportunityResponse]:
        stmt = select(Opportunity)
        if category and category.lower() != "all":
            stmt = stmt.where(Opportunity.category == category)
        if verified_only:
            stmt = stmt.where(Opportunity.verification_status == "verified")
        else:
            stmt = stmt.where(Opportunity.verification_status != "expired")
        stmt = stmt.order_by(Opportunity.deadline.asc(), Opportunity.id.desc())
        opps = db.scalars(stmt).all()

        now = datetime.now(timezone.utc)
        saved_ids, apps_map = self._user_maps(db, user.id)
        results: List[OpportunityResponse] = []
        for o in opps:
            dl = o.deadline
            if dl is not None:
                if dl.tzinfo is None:
                    dl = dl.replace(tzinfo=timezone.utc)
                if dl < now:
                    continue
            if search:
                q = search.lower()
                if (
                    q not in o.job_title.lower()
                    and q not in o.company_name.lower()
                    and q not in o.description.lower()
                    and not any(q in s.lower() for s in (o.required_skills or []))
                ):
                    continue
            if location and location.lower() not in o.location.lower():
                continue
            if graduation_year and o.graduation_years and graduation_year not in o.graduation_years:
                continue
            results.append(_hydrate(o, saved_ids, apps_map))
        return results

    def get_opportunity(self, db: Session, user: User, opp_id: int) -> OpportunityResponse:
        opp = db.get(Opportunity, opp_id)
        if not opp:
            raise EntityNotFoundException("Opportunity", opp_id)
        saved_ids, apps_map = self._user_maps(db, user.id)
        return _hydrate(opp, saved_ids, apps_map)

    def create_opportunity(self, db: Session, user: User, payload: OpportunityCreateRequest) -> OpportunityResponse:
        opp = Opportunity(
            category=payload.category,
            company_name=payload.company_name,
            job_title=payload.job_title,
            description=payload.description,
            required_skills=payload.required_skills,
            eligibility_criteria=payload.eligibility_criteria,
            graduation_years=payload.graduation_years,
            minimum_cgpa=payload.minimum_cgpa,
            location=payload.location,
            prize_or_stipend=payload.prize_or_stipend,
            application_url=payload.application_url,
            deadline=payload.deadline,
            source=payload.source,
            verification_status="verified" if user.role in ("admin", "campus_staff") else "unverified",
        )
        db.add(opp)
        db.commit()
        db.refresh(opp)
        return _hydrate(opp, set(), {})

    def toggle_save(self, db: Session, user: User, opp_id: int) -> dict:
        opp = db.get(Opportunity, opp_id)
        if not opp:
            raise EntityNotFoundException("Opportunity", opp_id)
        existing = db.scalar(
            select(SavedOpportunity).where(
                SavedOpportunity.user_id == user.id,
                SavedOpportunity.opportunity_id == opp_id,
            )
        )
        if existing:
            db.delete(existing)
            db.commit()
            return {"opportunity_id": opp_id, "is_saved": False}
        db.add(SavedOpportunity(user_id=user.id, opportunity_id=opp_id))
        db.commit()
        return {"opportunity_id": opp_id, "is_saved": True}

    def list_saved(self, db: Session, user: User) -> List[OpportunityResponse]:
        saved_ids, apps_map = self._user_maps(db, user.id)
        if not saved_ids:
            return []
        opps = db.scalars(
            select(Opportunity).where(Opportunity.id.in_(saved_ids)).order_by(Opportunity.deadline.asc())
        ).all()
        return [_hydrate(o, saved_ids, apps_map) for o in opps]

    def track_application(
        self,
        db: Session,
        user: User,
        opp_id: int,
        payload: ApplicationTrackRequest,
    ) -> ApplicationTrackingResponse:
        opp = db.get(Opportunity, opp_id)
        if not opp:
            raise EntityNotFoundException("Opportunity", opp_id)

        app = db.scalar(
            select(ApplicationTracking).where(
                ApplicationTracking.user_id == user.id,
                ApplicationTracking.opportunity_id == opp_id,
            )
        )
        now = datetime.now(timezone.utc)
        if app:
            app.status = payload.status
            if payload.notes is not None:
                app.notes = payload.notes
            if payload.status == "Applied" and not app.applied_date:
                app.applied_date = now
        else:
            app = ApplicationTracking(
                user_id=user.id,
                opportunity_id=opp_id,
                status=payload.status,
                applied_date=now if payload.status == "Applied" else None,
                notes=payload.notes,
            )
            db.add(app)
        db.commit()
        db.refresh(app)
        saved_ids, apps_map = self._user_maps(db, user.id)
        return ApplicationTrackingResponse(
            id=app.id,
            opportunity_id=app.opportunity_id,
            status=app.status,
            applied_date=app.applied_date,
            notes=app.notes,
            updated_at=app.updated_at,
            opportunity=_hydrate(opp, saved_ids, apps_map),
        )

    def list_applications(self, db: Session, user: User) -> List[ApplicationTrackingResponse]:
        apps = db.scalars(
            select(ApplicationTracking)
            .options(joinedload(ApplicationTracking.opportunity))
            .where(ApplicationTracking.user_id == user.id)
            .order_by(ApplicationTracking.updated_at.desc())
        ).all()
        saved_ids, apps_map = self._user_maps(db, user.id)
        return [
            ApplicationTrackingResponse(
                id=a.id,
                opportunity_id=a.opportunity_id,
                status=a.status,
                applied_date=a.applied_date,
                notes=a.notes,
                updated_at=a.updated_at,
                opportunity=_hydrate(a.opportunity, saved_ids, apps_map),
            )
            for a in apps
        ]


opportunity_service = OpportunityService()

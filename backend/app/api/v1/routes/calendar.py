from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, Depends
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_active_user
from app.db.session import engine, get_db
from app.models.community import CampusClub, ClubEvent, ClubEventRSVP
from app.models.opportunity import Opportunity
from app.models.study_plan import StudyPlan, StudyPlanTask
from app.models.user import User
from app.schemas.common import ResponseEnvelope

router = APIRouter(prefix="/calendar", tags=["Unified Events & Calendar"])


def _safe_iso_date(val) -> str:
    if not val:
        return ""
    if hasattr(val, "date"):
        return val.date().isoformat()
    s = str(val).strip()
    if len(s) >= 10:
        return s[:10]
    return s


def _collect_events(db: Session, current_user: User) -> List[dict]:
    events: List[dict] = []

    # 1. Club Events (with RSVP count + user status)
    try:
        ClubEvent.__table__.create(bind=engine, checkfirst=True)
        ClubEventRSVP.__table__.create(bind=engine, checkfirst=True)
        club_rows = {c.id: c.name for c in db.scalars(select(CampusClub)).all()}
        rsvp_rows = db.scalars(select(ClubEventRSVP)).all()
        rsvp_counts: dict = {}
        user_rsvps = set()
        for r in rsvp_rows:
            rsvp_counts[r.event_id] = rsvp_counts.get(r.event_id, 0) + 1
            if r.user_id == current_user.id:
                user_rsvps.add(r.event_id)

        for ev in db.scalars(select(ClubEvent)).all():
            date_str = _safe_iso_date(ev.event_date)
            events.append({
                "id": f"club-{ev.id}",
                "source_id": ev.id,
                "source_type": "club_event",
                "title": ev.title,
                "description": ev.description,
                "date": date_str,
                "raw_date": ev.event_date,
                "location": ev.location,
                "badge": club_rows.get(ev.club_id, "Campus Club"),
                "rsvp_count": rsvp_counts.get(ev.id, 0),
                "has_rsvped": ev.id in user_rsvps,
                "link": "/community",
            })
    except Exception:
        pass

    # 2. Verified Opportunity Deadlines (upcoming only)
    now_iso = datetime.now(timezone.utc).date().isoformat()
    try:
        opps = db.scalars(
            select(Opportunity).where(Opportunity.verification_status == "verified")
        ).all()
        for opp in opps:
            date_str = _safe_iso_date(opp.deadline)
            if date_str and date_str >= now_iso:
                events.append({
                    "id": f"opp-{opp.id}",
                    "source_id": opp.id,
                    "source_type": "opportunity",
                    "title": f"{opp.company_name}: {opp.job_title}",
                    "description": f"Deadline for {opp.category} at {opp.company_name}.",
                    "date": date_str,
                    "raw_date": date_str,
                    "location": opp.location,
                    "badge": opp.category.title(),
                    "link": "/opportunities",
                })
    except Exception:
        pass

    # 3. Active Study Plan Tasks (for this student)
    try:
        active_plan = db.scalars(
            select(StudyPlan).where(
                StudyPlan.user_id == current_user.id,
                StudyPlan.status == "active",
            )
        ).first()
        if active_plan:
            tasks = db.scalars(
                select(StudyPlanTask).where(StudyPlanTask.study_plan_id == active_plan.id)
            ).all()
            for t in tasks:
                date_str = _safe_iso_date(t.scheduled_date)
                events.append({
                    "id": f"task-{t.id}",
                    "source_id": t.id,
                    "source_type": "study_task",
                    "title": t.title,
                    "description": f"{t.subject} • {t.estimated_minutes} mins ({t.status})",
                    "date": date_str,
                    "raw_date": date_str,
                    "location": t.subject,
                    "badge": "Done" if t.status == "completed" else "Study Task",
                    "link": "/study-plan",
                })
    except Exception:
        pass

    events.sort(key=lambda e: e.get("date") or "9999-99-99")
    return events


@router.get("/events", response_model=ResponseEnvelope[List[dict]])
def list_calendar_events(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    data = _collect_events(db, current_user)
    return ResponseEnvelope(success=True, data=data, message="Unified calendar events retrieved")


@router.get("/export.ics")
def export_calendar_ics(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    events = _collect_events(db, current_user)

    def _esc(val: str) -> str:
        return (val or "").replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")

    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Amrita Campus Pilot//Calendar//EN",
        "CALSCALE:GREGORIAN",
        "X-WR-CALNAME:Amrita Campus Pilot",
    ]
    for ev in events:
        d = (ev.get("date") or "").replace("-", "")
        if len(d) != 8 or not d.isdigit():
            continue
        lines.extend([
            "BEGIN:VEVENT",
            f"UID:{ev['id']}@amritacampuspilot.vercel.app",
            f"DTSTART;VALUE=DATE:{d}",
            f"SUMMARY:{_esc(ev['title'])}",
            f"DESCRIPTION:{_esc(ev.get('description', ''))}",
            f"LOCATION:{_esc(ev.get('location', 'Campus'))}",
            "END:VEVENT",
        ])
    lines.append("END:VCALENDAR")
    ics_text = "\r\n".join(lines) + "\r\n"
    return Response(
        content=ics_text,
        media_type="text/calendar; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="amrita-campus-pilot.ics"'},
    )

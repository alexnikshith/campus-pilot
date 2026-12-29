import csv
import io
from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_active_user, require_role
from app.core.demo import ensure_not_demo
from app.core.exceptions import EntityNotFoundException
from app.db.session import engine, get_db
from app.models.campus_event import CampusEvent, CampusEventRSVP
from app.models.community import CampusClub, ClubEvent, ClubEventRSVP
from app.models.opportunity import Opportunity
from app.models.study_plan import StudyPlan, StudyPlanTask
from app.models.user import StudentProfile, User
from app.schemas.common import ResponseEnvelope

router = APIRouter(prefix="/calendar", tags=["Events & Placement Calendar"])

_tables_ready = False


def _ensure_tables() -> None:
    global _tables_ready
    if _tables_ready:
        return
    try:
        CampusEvent.__table__.create(bind=engine, checkfirst=True)
        CampusEventRSVP.__table__.create(bind=engine, checkfirst=True)
        _tables_ready = True
    except Exception:
        pass


class CampusEventCreateRequest(BaseModel):
    event_category: str = Field(pattern="^(tech|cultural|campus)$")
    title: str = Field(min_length=2, max_length=180)
    description: str = Field(min_length=2, max_length=2000)
    event_date: str = Field(min_length=8, max_length=20)
    event_time: Optional[str] = Field(default=None, max_length=40)
    venue: str = Field(default="Main Auditorium", min_length=1, max_length=160)
    organizer: Optional[str] = Field(default=None, max_length=120)
    registration_url: Optional[str] = Field(default=None, max_length=300)


def _normalize_url(raw: Optional[str]) -> Optional[str]:
    url = (raw or "").strip()
    if not url:
        return None
    if not url.lower().startswith(("http://", "https://")):
        url = f"https://{url}"
    return url


def _safe_iso_date(val) -> str:
    if not val:
        return ""
    if hasattr(val, "date"):
        return val.date().isoformat()
    s = str(val).strip()
    if len(s) >= 10:
        return s[:10]
    return s


def _collect_events(
    db: Session,
    current_user: User,
    include_study: bool = False,
    include_deadlines: bool = False,
) -> List[dict]:
    _ensure_tables()
    events: List[dict] = []

    # 1. Official Campus Events (Tech / Cultural / Campus) — Admin & Staff managed
    try:
        rsvp_rows = db.scalars(select(CampusEventRSVP)).all()
        rsvp_counts: dict = {}
        user_rsvps = set()
        for r in rsvp_rows:
            rsvp_counts[r.event_id] = rsvp_counts.get(r.event_id, 0) + 1
            if r.user_id == current_user.id:
                user_rsvps.add(r.event_id)

        rows = db.scalars(
            select(CampusEvent).order_by(CampusEvent.event_date.asc(), CampusEvent.id.desc())
        ).all()
        for ev in rows:
            events.append({
                "id": f"official-{ev.id}",
                "source_id": ev.id,
                "source_type": ev.event_category,  # tech, cultural, campus
                "is_official": True,
                "title": ev.title,
                "description": ev.description,
                "date": _safe_iso_date(ev.event_date),
                "raw_date": ev.event_date,
                "event_time": ev.event_time or "",
                "location": ev.venue,
                "organizer": ev.organizer or "Amrita Campus",
                "registration_url": _normalize_url(ev.registration_url) or "",
                "badge": f"{ev.event_category.title()} Event",
                "rsvp_count": rsvp_counts.get(ev.id, 0),
                "has_rsvped": ev.id in user_rsvps,
                "can_delete": current_user.role in ("admin", "campus_staff"),
                "link": ev.registration_url or "/calendar",
            })
    except Exception:
        pass

    # 2. Club Events (from Campus Community clubs)
    try:
        ClubEvent.__table__.create(bind=engine, checkfirst=True)
        ClubEventRSVP.__table__.create(bind=engine, checkfirst=True)
        club_rows = {c.id: c.name for c in db.scalars(select(CampusClub)).all()}
        rsvp_rows = db.scalars(select(ClubEventRSVP)).all()
        rsvp_counts = {}
        user_rsvps = set()
        for r in rsvp_rows:
            rsvp_counts[r.event_id] = rsvp_counts.get(r.event_id, 0) + 1
            if r.user_id == current_user.id:
                user_rsvps.add(r.event_id)

        for ev in db.scalars(select(ClubEvent)).all():
            events.append({
                "id": f"club-{ev.id}",
                "source_id": ev.id,
                "source_type": "club_event",
                "is_official": False,
                "title": ev.title,
                "description": ev.description,
                "date": _safe_iso_date(ev.event_date),
                "raw_date": ev.event_date,
                "event_time": "",
                "location": ev.location,
                "organizer": club_rows.get(ev.club_id, "Campus Club"),
                "registration_url": "",
                "badge": club_rows.get(ev.club_id, "Campus Club"),
                "rsvp_count": rsvp_counts.get(ev.id, 0),
                "has_rsvped": ev.id in user_rsvps,
                "can_delete": False,
                "link": "/community",
            })
    except Exception:
        pass

    # 3. Optional overlay: Student's personal Study Plan tasks (OFF by default!)
    if include_study:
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
                    events.append({
                        "id": f"task-{t.id}",
                        "source_id": t.id,
                        "source_type": "study_task",
                        "is_official": False,
                        "title": t.title,
                        "description": f"{t.subject} • {t.estimated_minutes} mins ({t.status})",
                        "date": _safe_iso_date(t.scheduled_date),
                        "raw_date": _safe_iso_date(t.scheduled_date),
                        "event_time": f"{t.estimated_minutes} mins",
                        "location": t.subject,
                        "organizer": "My Study Plan",
                        "registration_url": "",
                        "badge": "Done" if t.status == "completed" else "Study Task",
                        "can_delete": False,
                        "link": "/study-plan",
                    })
        except Exception:
            pass

    # 4. Optional overlay: Verified Opportunity Deadlines (OFF by default!)
    if include_deadlines:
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
                        "is_official": False,
                        "title": f"{opp.company_name}: {opp.job_title}",
                        "description": f"Deadline for {opp.category} at {opp.company_name}.",
                        "date": date_str,
                        "raw_date": date_str,
                        "event_time": "Deadline",
                        "location": opp.location,
                        "organizer": opp.company_name,
                        "registration_url": opp.application_url,
                        "badge": opp.category.title(),
                        "can_delete": False,
                        "link": "/opportunities",
                    })
        except Exception:
            pass

    events.sort(key=lambda e: e.get("date") or "9999-99-99")
    return events


@router.get("/events", response_model=ResponseEnvelope[List[dict]])
def list_calendar_events(
    include_study: bool = Query(False),
    include_deadlines: bool = Query(False),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    data = _collect_events(db, current_user, include_study=include_study, include_deadlines=include_deadlines)
    return ResponseEnvelope(success=True, data=data, message="Campus calendar events retrieved")


@router.post("/events", response_model=ResponseEnvelope[dict], status_code=status.HTTP_201_CREATED)
def create_campus_event(
    payload: CampusEventCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "campus_staff"])),
):
    ensure_not_demo(current_user)
    _ensure_tables()
    ev = CampusEvent(
        creator_id=current_user.id,
        campus_name=current_user.campus_name,
        event_category=payload.event_category,
        title=payload.title.strip(),
        description=payload.description.strip(),
        event_date=_safe_iso_date(payload.event_date),
        event_time=(payload.event_time or "").strip() or None,
        venue=payload.venue.strip(),
        organizer=(payload.organizer or current_user.full_name).strip(),
        registration_url=_normalize_url(payload.registration_url),
    )
    db.add(ev)
    db.commit()
    db.refresh(ev)
    return ResponseEnvelope(
        success=True,
        data={
            "id": f"official-{ev.id}",
            "source_id": ev.id,
            "source_type": ev.event_category,
            "title": ev.title,
            "date": ev.event_date,
        },
        message=f"Published {ev.event_category.title()} event: {ev.title}",
    )


@router.post("/events/{event_id}/rsvp", response_model=ResponseEnvelope[dict])
def toggle_campus_event_rsvp(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    _ensure_tables()
    ev = db.get(CampusEvent, event_id)
    if not ev:
        raise EntityNotFoundException("CampusEvent", event_id)

    existing = db.scalar(
        select(CampusEventRSVP).where(
            CampusEventRSVP.event_id == event_id,
            CampusEventRSVP.user_id == current_user.id,
        )
    )
    if existing:
        db.delete(existing)
        is_rsvped = False
    else:
        db.add(CampusEventRSVP(event_id=event_id, user_id=current_user.id))
        is_rsvped = True
    db.commit()

    count = len(db.scalars(select(CampusEventRSVP).where(CampusEventRSVP.event_id == event_id)).all())
    return ResponseEnvelope(
        success=True,
        data={"event_id": event_id, "is_rsvped": is_rsvped, "rsvp_count": count},
        message="RSVP confirmed!" if is_rsvped else "RSVP removed.",
    )


@router.get("/events/{event_id}/attendees", response_model=ResponseEnvelope[List[dict]])
def list_campus_event_attendees(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "campus_staff"])),
):
    ensure_not_demo(current_user)
    _ensure_tables()
    ev = db.get(CampusEvent, event_id)
    if not ev:
        raise EntityNotFoundException("CampusEvent", event_id)

    rsvps = db.scalars(
        select(CampusEventRSVP)
        .where(CampusEventRSVP.event_id == event_id)
        .order_by(CampusEventRSVP.created_at.desc())
    ).all()
    user_ids = [r.user_id for r in rsvps]
    users_map = (
        {u.id: u for u in db.scalars(select(User).where(User.id.in_(user_ids))).all()}
        if user_ids
        else {}
    )
    profiles_map = (
        {p.user_id: p for p in db.scalars(select(StudentProfile).where(StudentProfile.user_id.in_(user_ids))).all()}
        if user_ids
        else {}
    )

    data = []
    for r in rsvps:
        u = users_map.get(r.user_id)
        if not u:
            continue
        p = profiles_map.get(u.id)
        data.append({
            "user_id": u.id,
            "full_name": u.full_name,
            "email": u.email,
            "branch": p.branch if p else "",
            "degree": p.degree if p else "",
            "graduation_year": p.graduation_year if p else None,
            "rsvped_at": r.created_at.isoformat() if r.created_at else "",
        })
    return ResponseEnvelope(success=True, data=data, message="Event attendees retrieved")


@router.get("/events/{event_id}/attendees.csv")
def export_campus_event_attendees_csv(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "campus_staff"])),
):
    ensure_not_demo(current_user)
    _ensure_tables()
    ev = db.get(CampusEvent, event_id)
    if not ev:
        raise EntityNotFoundException("CampusEvent", event_id)

    rsvps = db.scalars(
        select(CampusEventRSVP)
        .where(CampusEventRSVP.event_id == event_id)
        .order_by(CampusEventRSVP.created_at.desc())
    ).all()
    user_ids = [r.user_id for r in rsvps]
    users_map = (
        {u.id: u for u in db.scalars(select(User).where(User.id.in_(user_ids))).all()}
        if user_ids
        else {}
    )
    profiles_map = (
        {p.user_id: p for p in db.scalars(select(StudentProfile).where(StudentProfile.user_id.in_(user_ids))).all()}
        if user_ids
        else {}
    )

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["Name", "Email", "Branch", "Degree", "Graduation Year", "RSVP Time"])
    for r in rsvps:
        u = users_map.get(r.user_id)
        if not u:
            continue
        p = profiles_map.get(u.id)
        writer.writerow([
            u.full_name,
            u.email,
            p.branch if p else "",
            p.degree if p else "",
            p.graduation_year if p and p.graduation_year else "",
            r.created_at.strftime("%Y-%m-%d %H:%M") if r.created_at else "",
        ])

    return Response(
        content=buf.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="event-{event_id}-attendees.csv"'},
    )


@router.delete("/events/{event_id}", response_model=ResponseEnvelope[dict])
def delete_campus_event(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "campus_staff"])),
):
    ensure_not_demo(current_user)
    _ensure_tables()
    ev = db.get(CampusEvent, event_id)
    if not ev:
        raise EntityNotFoundException("CampusEvent", event_id)
    db.delete(ev)
    db.commit()
    return ResponseEnvelope(success=True, data={"deleted_id": event_id}, message="Event deleted")


@router.get("/export.ics")
def export_calendar_ics(
    include_study: bool = Query(False),
    include_deadlines: bool = Query(False),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    events = _collect_events(db, current_user, include_study=include_study, include_deadlines=include_deadlines)

    def _esc(val: str) -> str:
        return (val or "").replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")

    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Amrita Campus Pilot//Calendar//EN",
        "CALSCALE:GREGORIAN",
        "X-WR-CALNAME:Amrita Campus Pilot Events",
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

from typing import List
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_active_user, require_role
from app.core.campus import campuses_match
from app.core.demo import (
    ensure_not_demo,
    get_demo_broadcasts,
    get_demo_marketplace,
    get_demo_stats,
    get_demo_tickets,
    get_demo_users,
    is_demo_user,
)
from app.core.exceptions import BadRequestException, EntityNotFoundException
from app.services.notification_service import create_notification
from app.db.session import get_db
from app.models.assessment import Assessment, AssessmentAttempt, Question
from app.models.community import CampusClub
from app.models.facility import FacilityTicket
from app.models.marketplace import MarketplaceItem
from app.models.mock_interview import MockInterview
from app.models.notification import Notification
from app.models.opportunity import ApplicationTracking, Opportunity, SavedOpportunity
from app.models.resume import Resume
from app.models.study_assistant import LectureNote
from app.models.study_plan import StudyPlan
from app.models.user import User
from app.schemas.admin import (
    AdminBroadcastRequest,
    AdminQuestionCreateRequest,
    AdminStatsResponse,
    AdminTicketStatusRequest,
    DashboardSummaryResponse,
    MarketplaceModerateRequest,
    OpportunityVerifyRequest,
    UserRoleUpdateRequest,
    UserStatusUpdateRequest,
)
from app.schemas.common import ResponseEnvelope

router = APIRouter(prefix="/admin", tags=["Admin & Campus Staff Console"])
dashboard_router = APIRouter(prefix="/dashboard", tags=["Student Dashboard Telemetry"])


@dashboard_router.get("/summary", response_model=ResponseEnvelope[DashboardSummaryResponse])
def get_dashboard_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    completed_attempts = db.scalars(
        select(AssessmentAttempt).where(
            AssessmentAttempt.user_id == current_user.id,
            AssessmentAttempt.status == "completed",
        )
    ).all()
    avg_pct = (
        round(sum(float(a.percentage) for a in completed_attempts) / len(completed_attempts), 1)
        if completed_attempts
        else 0.0
    )

    focus_subject = "Complete your diagnostic test"
    if completed_attempts:
        latest = sorted(completed_attempts, key=lambda x: x.id, reverse=True)[0]
        if latest.subject_breakdown and isinstance(latest.subject_breakdown, dict):
            weakest = min(
                latest.subject_breakdown.items(),
                key=lambda kv: float(kv[1].get("percentage", 100)),
            )
            focus_subject = weakest[0]

    active_plan = db.scalars(
        select(StudyPlan).where(StudyPlan.user_id == current_user.id, StudyPlan.status == "active")
    ).first()
    plan_pct = 0.0
    pending_tasks = 0
    if active_plan and active_plan.total_tasks > 0:
        plan_pct = round((active_plan.completed_tasks / active_plan.total_tasks) * 100.0, 1)
        pending_tasks = max(0, active_plan.total_tasks - active_plan.completed_tasks)

    latest_resume = db.scalars(
        select(Resume).where(Resume.user_id == current_user.id).order_by(Resume.created_at.desc(), Resume.id.desc())
    ).first()
    latest_ats = float(latest_resume.ats_score) if latest_resume and latest_resume.ats_score is not None else 0.0

    summary = DashboardSummaryResponse(
        assessments_completed=len(completed_attempts),
        avg_readiness_pct=avg_pct,
        study_plan_completion_pct=plan_pct,
        study_tasks_pending=pending_tasks,
        latest_ats_score=latest_ats,
        mock_interviews_count=db.scalar(select(func.count(MockInterview.id)).where(MockInterview.user_id == current_user.id)) or 0,
        lecture_notes_count=db.scalar(select(func.count(LectureNote.id)).where(LectureNote.user_id == current_user.id)) or 0,
        saved_opportunities_count=db.scalar(select(func.count(SavedOpportunity.id)).where(SavedOpportunity.user_id == current_user.id)) or 0,
        active_applications_count=db.scalar(select(func.count(ApplicationTracking.id)).where(ApplicationTracking.user_id == current_user.id)) or 0,
        campus_marketplace_count=sum(
            1
            for cname in db.scalars(
                select(MarketplaceItem.campus_name).where(MarketplaceItem.status == "available")
            ).all()
            if current_user.role == "admin" or campuses_match(cname, current_user.campus_name)
        ),
        campus_clubs_count=sum(
            1
            for cname in db.scalars(select(CampusClub.campus_name)).all()
            if current_user.role == "admin" or campuses_match(cname, current_user.campus_name)
        ),
        open_tickets_count=db.scalar(
            select(func.count(FacilityTicket.id)).where(
                FacilityTicket.reporter_id == current_user.id,
                FacilityTicket.status.in_(["open", "acknowledged", "in_progress"]),
            )
        ) or 0,
        focus_subject=focus_subject,
    )
    return ResponseEnvelope(success=True, data=summary, message="Dashboard telemetry retrieved")


@router.get("/stats", response_model=ResponseEnvelope[AdminStatsResponse])
def get_admin_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "campus_staff"])),
):
    if is_demo_user(current_user):
        return ResponseEnvelope(
            success=True,
            data=AdminStatsResponse(**get_demo_stats()),
            message="Demo sandbox metrics retrieved",
        )
    stats = AdminStatsResponse(
        total_users=db.scalar(select(func.count(User.id))) or 0,
        total_students=db.scalar(select(func.count(User.id)).where(User.role == "student")) or 0,
        total_questions=db.scalar(select(func.count(Question.id))) or 0,
        total_assessments=db.scalar(select(func.count(Assessment.id))) or 0,
        completed_attempts=db.scalar(select(func.count(AssessmentAttempt.id)).where(AssessmentAttempt.status == "completed")) or 0,
        total_study_plans=db.scalar(select(func.count(StudyPlan.id))) or 0,
        total_resumes=db.scalar(select(func.count(Resume.id))) or 0,
        total_mock_interviews=db.scalar(select(func.count(MockInterview.id))) or 0,
        total_lecture_notes=db.scalar(select(func.count(LectureNote.id))) or 0,
        total_opportunities=db.scalar(select(func.count(Opportunity.id))) or 0,
        verified_opportunities=db.scalar(select(func.count(Opportunity.id)).where(Opportunity.verification_status == "verified")) or 0,
        active_marketplace_items=db.scalar(select(func.count(MarketplaceItem.id)).where(MarketplaceItem.status == "available")) or 0,
        total_clubs=db.scalar(select(func.count(CampusClub.id))) or 0,
        open_facility_tickets=db.scalar(select(func.count(FacilityTicket.id)).where(FacilityTicket.status.in_(["open", "acknowledged", "in_progress"]))) or 0,
        total_facility_tickets=db.scalar(select(func.count(FacilityTicket.id))) or 0,
    )
    return ResponseEnvelope(success=True, data=stats, message="Platform metrics retrieved")


@router.get("/users", response_model=ResponseEnvelope[List[dict]])
def list_campus_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "campus_staff"])),
):
    if is_demo_user(current_user):
        return ResponseEnvelope(
            success=True,
            data=get_demo_users(),
            message="Demo sandbox users retrieved (real user details hidden)",
        )
    stmt = select(User).order_by(User.created_at.desc())
    if current_user.role == "campus_staff":
        stmt = stmt.where(User.campus_name == current_user.campus_name)
    users = db.scalars(stmt).all()
    data = [
        {
            "id": u.id,
            "full_name": u.full_name,
            "email": u.email,
            "role": u.role,
            "campus_name": u.campus_name,
            "is_active": u.is_active,
            "created_at": u.created_at.isoformat(),
        }
        for u in users
    ]
    return ResponseEnvelope(success=True, data=data, message="Campus users retrieved")


@router.patch("/users/{user_id}/role", response_model=ResponseEnvelope[dict])
def update_user_role(
    user_id: int,
    payload: UserRoleUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin"])),
):
    ensure_not_demo(current_user)
    target_user = db.get(User, user_id)
    if not target_user:
        raise EntityNotFoundException("User", user_id)

    if target_user.id == current_user.id and payload.role != "admin":
        raise BadRequestException(
            "You cannot remove your own admin access. Ask another administrator to update your role."
        )

    if target_user.role == "admin" and payload.role != "admin":
        active_admin_count = (
            db.scalar(
                select(func.count(User.id)).where(User.role == "admin", User.is_active == True)  # noqa: E712
            )
            or 0
        )
        if active_admin_count <= 1:
            raise BadRequestException(
                "Cannot remove admin role from the last active administrator."
            )

    target_user.role = payload.role
    db.commit()
    db.refresh(target_user)

    create_notification(
        db,
        recipient_id=target_user.id,
        actor_id=current_user.id,
        actor_name=current_user.full_name,
        notif_type="role_change",
        title="Account Role Updated",
        message=f"{current_user.full_name} changed your role to {target_user.role}.",
        link="/admin" if target_user.role in ("admin", "campus_staff") else "/dashboard",
    )

    return ResponseEnvelope(
        success=True,
        data={
            "id": target_user.id,
            "full_name": target_user.full_name,
            "email": target_user.email,
            "role": target_user.role,
            "campus_name": target_user.campus_name,
            "is_active": target_user.is_active,
            "created_at": target_user.created_at.isoformat(),
        },
        message=f"{target_user.full_name} is now {target_user.role}.",
    )


@router.post("/questions", response_model=ResponseEnvelope[dict], status_code=status.HTTP_201_CREATED)
def add_question_to_bank(
    payload: AdminQuestionCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "campus_staff"])),
):
    ensure_not_demo(current_user)
    q = Question(
        subject=payload.subject,
        topic=payload.topic,
        difficulty=payload.difficulty,
        question_text=payload.question_text,
        question_type="mcq",
        options=payload.options,
        correct_option=payload.correct_option,
        explanation=payload.explanation,
        marks=payload.marks,
        is_active=True,
    )
    db.add(q)
    db.commit()
    db.refresh(q)
    return ResponseEnvelope(
        success=True,
        data={"id": q.id, "subject": q.subject, "topic": q.topic, "difficulty": q.difficulty},
        message="Question added to assessment bank",
    )


@router.put("/opportunities/{opportunity_id}/verify", response_model=ResponseEnvelope[dict])
def verify_opportunity(
    opportunity_id: int,
    payload: OpportunityVerifyRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "campus_staff"])),
):
    ensure_not_demo(current_user)
    opp = db.get(Opportunity, opportunity_id)
    if not opp:
        raise EntityNotFoundException("Opportunity", opportunity_id)
    opp.verification_status = payload.verification_status
    db.commit()
    return ResponseEnvelope(
        success=True,
        data={"id": opp.id, "verification_status": opp.verification_status},
        message=f"Opportunity marked as {opp.verification_status}",
    )


@router.get("/marketplace", response_model=ResponseEnvelope[List[dict]])
def list_all_marketplace_for_moderation(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "campus_staff"])),
):
    if is_demo_user(current_user):
        return ResponseEnvelope(
            success=True,
            data=get_demo_marketplace(),
            message="Demo sandbox marketplace queue retrieved",
        )
    stmt = select(MarketplaceItem).order_by(MarketplaceItem.created_at.desc())
    if current_user.role == "campus_staff":
        stmt = stmt.where(MarketplaceItem.campus_name == current_user.campus_name)
    items = db.scalars(stmt).all()
    return ResponseEnvelope(
        success=True,
        data=[
            {
                "id": i.id,
                "title": i.title,
                "campus_name": i.campus_name,
                "category": i.category,
                "price": float(i.price),
                "status": i.status,
                "seller_id": i.seller_id,
            }
            for i in items
        ],
        message="Marketplace moderation queue retrieved",
    )


@router.patch("/marketplace/{item_id}/moderate", response_model=ResponseEnvelope[dict])
def moderate_marketplace_item(
    item_id: int,
    payload: MarketplaceModerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "campus_staff"])),
):
    ensure_not_demo(current_user)
    item = db.get(MarketplaceItem, item_id)
    if not item:
        raise EntityNotFoundException("MarketplaceItem", item_id)
    item.status = payload.status
    db.commit()
    return ResponseEnvelope(
        success=True,
        data={"id": item.id, "status": item.status},
        message=f"Listing status updated to {item.status}",
    )


@router.patch("/users/{user_id}/status", response_model=ResponseEnvelope[dict])
def update_user_status(
    user_id: int,
    payload: UserStatusUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin"])),
):
    ensure_not_demo(current_user)
    target_user = db.get(User, user_id)
    if not target_user:
        raise EntityNotFoundException("User", user_id)
    if target_user.id == current_user.id and not payload.is_active:
        raise BadRequestException("You cannot suspend your own administrator account.")
    if target_user.role == "admin" and not payload.is_active:
        active_admin_count = (
            db.scalar(
                select(func.count(User.id)).where(User.role == "admin", User.is_active == True)  # noqa: E712
            )
            or 0
        )
        if active_admin_count <= 1:
            raise BadRequestException("Cannot suspend the last active administrator.")

    target_user.is_active = payload.is_active
    db.commit()
    db.refresh(target_user)
    return ResponseEnvelope(
        success=True,
        data={"id": target_user.id, "is_active": target_user.is_active},
        message=f"{target_user.full_name} account {'reactivated' if payload.is_active else 'suspended'}.",
    )


@router.delete("/users/{user_id}", response_model=ResponseEnvelope[dict])
def delete_user_account(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin"])),
):
    ensure_not_demo(current_user)
    target_user = db.get(User, user_id)
    if not target_user:
        raise EntityNotFoundException("User", user_id)
    if target_user.id == current_user.id:
        raise BadRequestException("You cannot delete your own administrator account.")
    if target_user.role == "admin":
        active_admin_count = (
            db.scalar(
                select(func.count(User.id)).where(User.role == "admin", User.is_active == True)  # noqa: E712
            )
            or 0
        )
        if active_admin_count <= 1:
            raise BadRequestException("Cannot delete the last active administrator.")

    name = target_user.full_name
    db.delete(target_user)
    db.commit()
    return ResponseEnvelope(
        success=True,
        data={"deleted_id": user_id},
        message=f"Deleted user account: {name}.",
    )


@router.post("/broadcast", response_model=ResponseEnvelope[dict], status_code=status.HTTP_201_CREATED)
def broadcast_announcement(
    payload: AdminBroadcastRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin"])),
):
    ensure_not_demo(current_user)
    stmt = select(User).where(User.is_active == True)  # noqa: E712
    if payload.audience == "student":
        stmt = stmt.where(User.role == "student")
    elif payload.audience == "staff_admin":
        stmt = stmt.where(User.role.in_(["admin", "campus_staff"]))
    recipients = db.scalars(stmt).all()

    sent = 0
    for rec in recipients:
        create_notification(
            db,
            recipient_id=rec.id,
            actor_id=current_user.id,
            actor_name=current_user.full_name,
            notif_type="announcement",
            title=payload.title.strip(),
            message=payload.message.strip(),
            link=payload.link or "/dashboard",
        )
        sent += 1

    return ResponseEnvelope(
        success=True,
        data={"sent_count": sent, "audience": payload.audience},
        message=f"Broadcast sent to {sent} account(s).",
    )


@router.get("/broadcasts", response_model=ResponseEnvelope[List[dict]])
def list_previous_broadcasts(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin"])),
):
    if is_demo_user(current_user):
        return ResponseEnvelope(
            success=True,
            data=get_demo_broadcasts(),
            message="Demo sandbox broadcasts retrieved",
        )
    rows = db.scalars(
        select(Notification)
        .where(Notification.type == "announcement")
        .order_by(Notification.created_at.desc(), Notification.id.desc())
    ).all()

    grouped: dict = {}
    for n in rows:
        bucket = n.created_at.strftime("%Y-%m-%d %H:%M") if n.created_at else ""
        key = (n.title, n.message, n.actor_name, n.link, bucket)
        entry = grouped.get(key)
        if not entry:
            grouped[key] = {
                "title": n.title,
                "message": n.message,
                "actor_name": n.actor_name,
                "link": n.link,
                "recipient_count": 1,
                "read_count": 1 if n.is_read else 0,
                "created_at": n.created_at.isoformat() if n.created_at else "",
            }
        else:
            entry["recipient_count"] += 1
            if n.is_read:
                entry["read_count"] += 1

    return ResponseEnvelope(
        success=True,
        data=list(grouped.values()),
        message="Previous broadcasts retrieved",
    )


@router.delete("/broadcasts", response_model=ResponseEnvelope[dict])
def delete_broadcast(
    title: str = Query(..., min_length=1),
    message: str = Query(..., min_length=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin"])),
):
    ensure_not_demo(current_user)
    result = db.execute(
        delete(Notification).where(
            Notification.type == "announcement",
            Notification.title == title,
            Notification.message == message,
        )
    )
    db.commit()
    return ResponseEnvelope(
        success=True,
        data={"deleted_count": result.rowcount or 0},
        message="Broadcast removed from all accounts.",
    )


@router.get("/tickets", response_model=ResponseEnvelope[List[dict]])
def list_all_facility_tickets(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "campus_staff"])),
):
    if is_demo_user(current_user):
        return ResponseEnvelope(
            success=True,
            data=get_demo_tickets(),
            message="Demo sandbox facility tickets retrieved",
        )
    stmt = select(FacilityTicket).order_by(FacilityTicket.created_at.desc())
    tickets = db.scalars(stmt).all()
    data = [
        {
            "id": t.id,
            "title": t.title,
            "facility_area": t.facility_area,
            "category": t.issue_category,
            "block_or_building": t.block_or_building,
            "room_number": t.room_or_location,
            "urgency": t.urgency,
            "status": t.status,
            "reporter_id": t.reporter_id,
            "created_at": t.created_at.isoformat(),
        }
        for t in tickets
    ]
    return ResponseEnvelope(success=True, data=data, message="Facility tickets retrieved")


@router.patch("/tickets/{ticket_id}/status", response_model=ResponseEnvelope[dict])
def update_facility_ticket_status(
    ticket_id: int,
    payload: AdminTicketStatusRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "campus_staff"])),
):
    ensure_not_demo(current_user)
    ticket = db.get(FacilityTicket, ticket_id)
    if not ticket:
        raise EntityNotFoundException("FacilityTicket", ticket_id)
    ticket.status = payload.status
    db.commit()

    create_notification(
        db,
        recipient_id=ticket.reporter_id,
        actor_id=current_user.id,
        actor_name=current_user.full_name,
        notif_type="ticket_update",
        title="Facility Ticket Updated",
        message=f"Your ticket '{ticket.title}' is now marked {payload.status.replace('_', ' ')}.",
        link="/hostel",
    )
    return ResponseEnvelope(
        success=True,
        data={"id": ticket.id, "status": ticket.status},
        message=f"Ticket marked as {ticket.status}.",
    )


@router.delete("/opportunities/{opportunity_id}", response_model=ResponseEnvelope[dict])
def delete_opportunity_admin(
    opportunity_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin"])),
):
    ensure_not_demo(current_user)
    opp = db.get(Opportunity, opportunity_id)
    if not opp:
        raise EntityNotFoundException("Opportunity", opportunity_id)
    db.delete(opp)
    db.commit()
    return ResponseEnvelope(
        success=True,
        data={"deleted_id": opportunity_id},
        message="Opportunity deleted permanently.",
    )


@router.delete("/marketplace/{item_id}", response_model=ResponseEnvelope[dict])
def delete_marketplace_item_admin(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin"])),
):
    ensure_not_demo(current_user)
    item = db.get(MarketplaceItem, item_id)
    if not item:
        raise EntityNotFoundException("MarketplaceItem", item_id)
    db.delete(item)
    db.commit()
    return ResponseEnvelope(
        success=True,
        data={"deleted_id": item_id},
        message="Marketplace listing deleted permanently.",
    )

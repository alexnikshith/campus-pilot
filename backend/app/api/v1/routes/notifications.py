from fastapi import APIRouter, Depends, Query
from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app.api.deps import get_current_active_user
from app.db.session import get_db
from app.models.notification import Notification
from app.models.user import User
from app.schemas.common import ResponseEnvelope
from app.services.notification_service import ensure_notifications_table, list_user_notifications

router = APIRouter(prefix="/notifications", tags=["Live Notifications"])


def _serialize(n: Notification) -> dict:
    return {
        "id": n.id,
        "user_id": n.user_id,
        "actor_name": n.actor_name,
        "type": n.type,
        "title": n.title,
        "message": n.message,
        "link": n.link,
        "is_read": n.is_read,
        "created_at": n.created_at.isoformat(),
    }


@router.get("", response_model=ResponseEnvelope[dict])
def get_notifications(
    limit: int = Query(40, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    rows, unread = list_user_notifications(db, current_user.id, limit=limit)
    return ResponseEnvelope(
        success=True,
        data={
            "notifications": [_serialize(r) for r in rows],
            "unread_count": unread,
        },
        message="Notifications retrieved",
    )


@router.post("/{notification_id}/read", response_model=ResponseEnvelope[dict])
def mark_notification_read(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    ensure_notifications_table(db)
    n = db.scalar(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.user_id == current_user.id,
        )
    )
    if n:
        n.is_read = True
        db.commit()
    return ResponseEnvelope(success=True, data={"id": notification_id, "is_read": True}, message="Marked as read")


@router.post("/read-all", response_model=ResponseEnvelope[dict])
def mark_all_notifications_read(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    ensure_notifications_table(db)
    db.execute(
        update(Notification)
        .where(Notification.user_id == current_user.id, Notification.is_read == False)  # noqa: E712
        .values(is_read=True)
    )
    db.commit()
    return ResponseEnvelope(success=True, data={"marked_all": True}, message="All notifications marked read")


@router.delete("", response_model=ResponseEnvelope[dict])
def clear_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    ensure_notifications_table(db)
    db.execute(delete(Notification).where(Notification.user_id == current_user.id))
    db.commit()
    return ResponseEnvelope(success=True, data={"cleared": True}, message="Notifications cleared")

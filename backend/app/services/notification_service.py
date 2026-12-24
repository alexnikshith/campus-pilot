from typing import Iterable, List, Optional
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.session import engine
from app.models.notification import Notification

_notifications_table_ready = False


def ensure_notifications_table(db: Session) -> None:
    global _notifications_table_ready
    if _notifications_table_ready:
        return
    try:
        Notification.__table__.create(bind=engine, checkfirst=True)
        _notifications_table_ready = True
    except Exception:
        try:
            Notification.__table__.create(bind=db.get_bind(), checkfirst=True)
            _notifications_table_ready = True
        except Exception:
            pass


def create_notification(
    db: Session,
    *,
    recipient_id: Optional[int],
    actor_id: Optional[int],
    actor_name: str,
    notif_type: str,
    title: str,
    message: str,
    link: str = "/community",
) -> None:
    if not recipient_id or recipient_id == actor_id:
        return
    try:
        ensure_notifications_table(db)
        db.add(
            Notification(
                user_id=recipient_id,
                actor_name=actor_name[:120],
                type=notif_type[:40],
                title=title[:180],
                message=message[:500],
                link=link[:160],
                is_read=False,
            )
        )
        db.commit()
    except Exception:
        db.rollback()


def notify_many(
    db: Session,
    *,
    recipient_ids: Iterable[int],
    actor_id: Optional[int],
    actor_name: str,
    notif_type: str,
    title: str,
    message: str,
    link: str = "/community",
) -> None:
    unique_ids = {uid for uid in recipient_ids if uid and uid != actor_id}
    if not unique_ids:
        return
    try:
        ensure_notifications_table(db)
        for uid in unique_ids:
            db.add(
                Notification(
                    user_id=uid,
                    actor_name=actor_name[:120],
                    type=notif_type[:40],
                    title=title[:180],
                    message=message[:500],
                    link=link[:160],
                    is_read=False,
                )
            )
        db.commit()
    except Exception:
        db.rollback()


def list_user_notifications(db: Session, user_id: int, limit: int = 40) -> tuple[List[Notification], int]:
    ensure_notifications_table(db)
    rows = db.scalars(
        select(Notification)
        .where(Notification.user_id == user_id)
        .order_by(Notification.created_at.desc(), Notification.id.desc())
        .limit(limit)
    ).all()
    unread = (
        db.scalar(
            select(func.count(Notification.id)).where(
                Notification.user_id == user_id,
                Notification.is_read == False,  # noqa: E712
            )
        )
        or 0
    )
    return rows, unread

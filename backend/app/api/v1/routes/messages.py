from typing import List, Optional
from fastapi import APIRouter, Depends, status
from pydantic import BaseModel, Field
from sqlalchemy import and_, delete, or_, select, update
from sqlalchemy.orm import Session

from app.api.deps import get_current_active_user
from app.core.demo import is_demo_user
from app.core.exceptions import BadRequestException, EntityNotFoundException, ForbiddenException
from app.db.session import engine, get_db
from app.models.message import DirectMessage
from app.models.user import User
from app.schemas.common import ResponseEnvelope
from app.services.notification_service import create_notification

router = APIRouter(prefix="/messages", tags=["Direct Peer Messaging"])

_table_ready = False


def _ensure_table() -> None:
    global _table_ready
    if _table_ready:
        return
    try:
        DirectMessage.__table__.create(bind=engine, checkfirst=True)
        _table_ready = True
    except Exception:
        pass


class SendDirectMessageRequest(BaseModel):
    recipient_id: int
    body: str = Field(min_length=1, max_length=2000)
    subject_context: Optional[str] = Field(default=None, max_length=140)


class EditDirectMessageRequest(BaseModel):
    body: str = Field(min_length=1, max_length=2000)


@router.get("/conversations", response_model=ResponseEnvelope[List[dict]])
def list_conversations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    _ensure_table()
    if is_demo_user(current_user):
        return ResponseEnvelope(
            success=True,
            data=[],
            message="Direct messages are hidden in Demo Preview Mode",
        )

    rows = db.scalars(
        select(DirectMessage)
        .where(
            or_(
                DirectMessage.sender_id == current_user.id,
                DirectMessage.recipient_id == current_user.id,
            )
        )
        .order_by(DirectMessage.created_at.desc(), DirectMessage.id.desc())
    ).all()

    partner_ids = set()
    for m in rows:
        partner_ids.add(m.recipient_id if m.sender_id == current_user.id else m.sender_id)

    partners = (
        {u.id: u for u in db.scalars(select(User).where(User.id.in_(partner_ids))).all()}
        if partner_ids
        else {}
    )

    conv_map: dict = {}
    for m in rows:
        pid = m.recipient_id if m.sender_id == current_user.id else m.sender_id
        partner = partners.get(pid)
        if not partner:
            continue
        if pid not in conv_map:
            conv_map[pid] = {
                "partner_id": pid,
                "partner_name": partner.full_name,
                "partner_role": partner.role,
                "last_message": m.body,
                "last_context": m.subject_context,
                "last_at": m.created_at.isoformat() if m.created_at else "",
                "unread_count": 0,
            }
        if m.recipient_id == current_user.id and not m.is_read:
            conv_map[pid]["unread_count"] += 1

    return ResponseEnvelope(success=True, data=list(conv_map.values()), message="Conversations retrieved")


@router.get("/contacts", response_model=ResponseEnvelope[List[dict]])
def list_contacts(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    if is_demo_user(current_user):
        return ResponseEnvelope(success=True, data=[], message="Contacts hidden in demo mode")
    users = db.scalars(
        select(User)
        .where(User.id != current_user.id, User.is_active == True)  # noqa: E712
        .order_by(User.full_name.asc())
    ).all()
    data = [
        {"id": u.id, "full_name": u.full_name, "role": u.role, "campus_name": u.campus_name}
        for u in users
        if not u.email.lower().endswith("@campuspilot.demo")
    ]
    return ResponseEnvelope(success=True, data=data, message="Contacts retrieved")


@router.get("/thread/{partner_id}", response_model=ResponseEnvelope[List[dict]])
def get_thread(
    partner_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    _ensure_table()
    if is_demo_user(current_user):
        return ResponseEnvelope(success=True, data=[], message="Messages hidden in demo mode")

    rows = db.scalars(
        select(DirectMessage)
        .where(
            or_(
                and_(DirectMessage.sender_id == current_user.id, DirectMessage.recipient_id == partner_id),
                and_(DirectMessage.sender_id == partner_id, DirectMessage.recipient_id == current_user.id),
            )
        )
        .order_by(DirectMessage.created_at.asc(), DirectMessage.id.asc())
    ).all()

    # Mark incoming messages as read
    db.execute(
        update(DirectMessage)
        .where(
            DirectMessage.sender_id == partner_id,
            DirectMessage.recipient_id == current_user.id,
            DirectMessage.is_read == False,  # noqa: E712
        )
        .values(is_read=True)
    )
    db.commit()

    data = [
        {
            "id": m.id,
            "sender_id": m.sender_id,
            "recipient_id": m.recipient_id,
            "subject_context": m.subject_context,
            "body": m.body,
            "is_read": m.is_read,
            "is_mine": m.sender_id == current_user.id,
            "created_at": m.created_at.isoformat() if m.created_at else "",
        }
        for m in rows
    ]
    return ResponseEnvelope(success=True, data=data, message="Thread retrieved")


@router.post("/send", response_model=ResponseEnvelope[dict], status_code=status.HTTP_201_CREATED)
def send_direct_message(
    payload: SendDirectMessageRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    _ensure_table()
    if is_demo_user(current_user):
        raise BadRequestException("Direct messaging is disabled in Demo Preview Mode.")
    if payload.recipient_id == current_user.id:
        raise BadRequestException("You cannot send a message to yourself.")
    recipient = db.get(User, payload.recipient_id)
    if not recipient or not recipient.is_active:
        raise EntityNotFoundException("User", payload.recipient_id)

    msg = DirectMessage(
        sender_id=current_user.id,
        recipient_id=recipient.id,
        subject_context=payload.subject_context.strip() if payload.subject_context else None,
        body=payload.body.strip(),
        is_read=False,
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)

    create_notification(
        db,
        recipient_id=recipient.id,
        actor_id=current_user.id,
        actor_name=current_user.full_name,
        notif_type="direct_message",
        title=f"New message from {current_user.full_name}",
        message=msg.body[:120],
        link=f"/messages?partner={current_user.id}",
    )

    return ResponseEnvelope(
        success=True,
        data={
            "id": msg.id,
            "sender_id": msg.sender_id,
            "recipient_id": msg.recipient_id,
            "subject_context": msg.subject_context,
            "body": msg.body,
            "is_read": msg.is_read,
            "is_mine": True,
            "created_at": msg.created_at.isoformat() if msg.created_at else "",
        },
        message="Message sent",
    )


@router.patch("/{message_id}", response_model=ResponseEnvelope[dict])
def edit_direct_message(
    message_id: int,
    payload: EditDirectMessageRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    _ensure_table()
    if is_demo_user(current_user):
        raise ForbiddenException("Editing messages is disabled in Demo Preview Mode.")
    msg = db.get(DirectMessage, message_id)
    if not msg:
        raise EntityNotFoundException("DirectMessage", message_id)
    if msg.sender_id != current_user.id:
        raise ForbiddenException("You can only edit your own messages.")

    msg.body = payload.body.strip()
    db.commit()
    db.refresh(msg)
    return ResponseEnvelope(
        success=True,
        data={
            "id": msg.id,
            "sender_id": msg.sender_id,
            "recipient_id": msg.recipient_id,
            "subject_context": msg.subject_context,
            "body": msg.body,
            "is_read": msg.is_read,
            "is_mine": True,
            "created_at": msg.created_at.isoformat() if msg.created_at else "",
        },
        message="Message updated",
    )


@router.delete("/{message_id}", response_model=ResponseEnvelope[dict])
def delete_direct_message(
    message_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    _ensure_table()
    if is_demo_user(current_user):
        raise ForbiddenException("Deleting messages is disabled in Demo Preview Mode.")
    msg = db.get(DirectMessage, message_id)
    if not msg:
        raise EntityNotFoundException("DirectMessage", message_id)
    if msg.sender_id != current_user.id and current_user.role != "admin":
        raise ForbiddenException("You can only delete your own messages.")
    db.delete(msg)
    db.commit()
    return ResponseEnvelope(success=True, data={"deleted_id": message_id}, message="Message deleted")


@router.delete("/thread/{partner_id}", response_model=ResponseEnvelope[dict])
def delete_conversation_thread(
    partner_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    _ensure_table()
    if is_demo_user(current_user):
        raise ForbiddenException("Deleting chats is disabled in Demo Preview Mode.")
    result = db.execute(
        delete(DirectMessage).where(
            or_(
                and_(DirectMessage.sender_id == current_user.id, DirectMessage.recipient_id == partner_id),
                and_(DirectMessage.sender_id == partner_id, DirectMessage.recipient_id == current_user.id),
            )
        )
    )
    db.commit()
    return ResponseEnvelope(
        success=True,
        data={"deleted_count": result.rowcount or 0},
        message="Conversation deleted",
    )

from typing import List, Optional
from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_active_user
from app.core.campus import campuses_match
from app.core.exceptions import EntityNotFoundException, ForbiddenException
from app.db.session import engine, get_db
from app.models.lost_found import LostFoundItem
from app.models.user import User
from app.schemas.common import ResponseEnvelope

router = APIRouter(prefix="/lost-found", tags=["Lost & Found + Notice Board"])

_table_ready = False


def _ensure_table() -> None:
    global _table_ready
    if _table_ready:
        return
    try:
        LostFoundItem.__table__.create(bind=engine, checkfirst=True)
        _table_ready = True
    except Exception:
        pass


class LostFoundCreateRequest(BaseModel):
    item_type: str = Field(pattern="^(lost|found|notice)$")
    category: str = Field(default="other", max_length=50)
    title: str = Field(min_length=2, max_length=160)
    description: str = Field(min_length=2, max_length=2000)
    location: str = Field(default="Campus", min_length=1, max_length=140)
    contact_info: Optional[str] = Field(default=None, max_length=160)


class LostFoundStatusRequest(BaseModel):
    status: str = Field(pattern="^(open|claimed|resolved)$")


def _serialize(item: LostFoundItem, current_user: User) -> dict:
    return {
        "id": item.id,
        "reporter_id": item.reporter_id,
        "reporter_name": item.reporter_name,
        "campus_name": item.campus_name,
        "item_type": item.item_type,
        "category": item.category,
        "title": item.title,
        "description": item.description,
        "location": item.location,
        "contact_info": item.contact_info,
        "status": item.status,
        "can_manage": item.reporter_id == current_user.id or current_user.role in ("admin", "campus_staff"),
        "created_at": item.created_at.isoformat() if item.created_at else "",
    }


@router.get("", response_model=ResponseEnvelope[List[dict]])
def list_items(
    item_type: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    _ensure_table()
    stmt = select(LostFoundItem).order_by(LostFoundItem.created_at.desc(), LostFoundItem.id.desc())
    if item_type and item_type != "all":
        stmt = stmt.where(LostFoundItem.item_type == item_type)
    if status_filter and status_filter != "all":
        stmt = stmt.where(LostFoundItem.status == status_filter)
    rows = db.scalars(stmt).all()

    q = (search or "").strip().lower()
    data = []
    for row in rows:
        if current_user.role != "admin" and not campuses_match(row.campus_name, current_user.campus_name):
            continue
        if q and q not in f"{row.title} {row.description} {row.location} {row.category}".lower():
            continue
        data.append(_serialize(row, current_user))
    return ResponseEnvelope(success=True, data=data, message="Lost & found items retrieved")


@router.post("", response_model=ResponseEnvelope[dict], status_code=status.HTTP_201_CREATED)
def create_item(
    payload: LostFoundCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    _ensure_table()
    item = LostFoundItem(
        reporter_id=current_user.id,
        reporter_name=current_user.full_name,
        campus_name=current_user.campus_name,
        item_type=payload.item_type,
        category=payload.category,
        title=payload.title.strip(),
        description=payload.description.strip(),
        location=payload.location.strip(),
        contact_info=(payload.contact_info or current_user.email).strip(),
        status="open",
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return ResponseEnvelope(success=True, data=_serialize(item, current_user), message="Post published successfully")


@router.patch("/{item_id}/status", response_model=ResponseEnvelope[dict])
def update_item_status(
    item_id: int,
    payload: LostFoundStatusRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    _ensure_table()
    item = db.get(LostFoundItem, item_id)
    if not item:
        raise EntityNotFoundException("LostFoundItem", item_id)
    if item.reporter_id != current_user.id and current_user.role not in ("admin", "campus_staff"):
        raise ForbiddenException("Only the reporter or campus staff can update this item.")
    item.status = payload.status
    db.commit()
    db.refresh(item)
    return ResponseEnvelope(success=True, data=_serialize(item, current_user), message=f"Marked as {payload.status}")


@router.delete("/{item_id}", response_model=ResponseEnvelope[dict])
def delete_item(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    _ensure_table()
    item = db.get(LostFoundItem, item_id)
    if not item:
        raise EntityNotFoundException("LostFoundItem", item_id)
    if item.reporter_id != current_user.id and current_user.role != "admin":
        raise ForbiddenException("Only the author or an admin can delete this post.")
    db.delete(item)
    db.commit()
    return ResponseEnvelope(success=True, data={"deleted_id": item_id}, message="Post deleted")

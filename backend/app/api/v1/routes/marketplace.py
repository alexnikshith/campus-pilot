from decimal import Decimal
from typing import List, Optional
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_active_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.common import ResponseEnvelope
from app.schemas.marketplace import (
    MarketplaceItemCreate,
    MarketplaceItemResponse,
    MarketplaceStatusUpdate,
)
from app.services.marketplace_service import marketplace_service

router = APIRouter(prefix="/marketplace", tags=["Campus P2P Marketplace"])


@router.get("/items", response_model=ResponseEnvelope[List[MarketplaceItemResponse]])
def list_marketplace_items(
    category: Optional[str] = Query(None),
    condition: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    max_price: Optional[Decimal] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    scope: str = Query("campus", pattern="^(campus|all)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    items = marketplace_service.list_items(
        db,
        current_user,
        category=category,
        condition=condition,
        search=search,
        max_price=max_price,
        status_filter=status_filter,
        scope=scope,
    )
    return ResponseEnvelope(success=True, data=items, message="Campus marketplace listings retrieved")


@router.get("/my-items", response_model=ResponseEnvelope[List[MarketplaceItemResponse]])
def list_my_listings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    items = marketplace_service.list_my_items(db, current_user)
    return ResponseEnvelope(success=True, data=items, message="Your listings retrieved")


@router.post("/items", response_model=ResponseEnvelope[MarketplaceItemResponse], status_code=status.HTTP_201_CREATED)
def create_marketplace_item(
    payload: MarketplaceItemCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    item = marketplace_service.create_item(db, current_user, payload)
    return ResponseEnvelope(success=True, data=item, message="Listing published to campus marketplace")


@router.get("/items/{item_id}", response_model=ResponseEnvelope[MarketplaceItemResponse])
def get_marketplace_item(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    item = marketplace_service.get_item(db, current_user, item_id)
    return ResponseEnvelope(success=True, data=item, message="Listing details retrieved")


@router.patch("/items/{item_id}/status", response_model=ResponseEnvelope[MarketplaceItemResponse])
def update_marketplace_status(
    item_id: int,
    payload: MarketplaceStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    item = marketplace_service.update_status(db, current_user, item_id, payload.status)
    return ResponseEnvelope(success=True, data=item, message=f"Listing status updated to {item.status}")


@router.delete("/items/{item_id}", response_model=ResponseEnvelope[dict])
def delete_marketplace_item(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    marketplace_service.delete_item(db, current_user, item_id)
    return ResponseEnvelope(success=True, data={"deleted_id": item_id}, message="Listing removed")

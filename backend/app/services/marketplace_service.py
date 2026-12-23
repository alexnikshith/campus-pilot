from decimal import Decimal
from typing import List, Optional
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.campus import campuses_match
from app.core.exceptions import EntityNotFoundException, ForbiddenException
from app.models.marketplace import MarketplaceItem
from app.models.user import User
from app.schemas.marketplace import MarketplaceItemCreate, MarketplaceItemResponse


def _to_response(item: MarketplaceItem, current_user: User) -> MarketplaceItemResponse:
    return MarketplaceItemResponse(
        id=item.id,
        seller_id=item.seller_id,
        seller_name=item.seller.full_name if item.seller else "Campus Student",
        campus_name=item.campus_name,
        title=item.title,
        category=item.category,
        description=item.description,
        price=item.price,
        condition=item.condition,
        contact_method=item.contact_method,
        contact_details=item.contact_details,
        images_json=item.images_json or [],
        status=item.status,
        is_owner=(item.seller_id == current_user.id),
        created_at=item.created_at,
        updated_at=item.updated_at,
    )


class MarketplaceService:
    def list_items(
        self,
        db: Session,
        user: User,
        category: Optional[str] = None,
        condition: Optional[str] = None,
        search: Optional[str] = None,
        max_price: Optional[Decimal] = None,
        status_filter: Optional[str] = None,
        scope: str = "campus",
    ) -> List[MarketplaceItemResponse]:
        stmt = select(MarketplaceItem).options(joinedload(MarketplaceItem.seller))
        if category and category.lower() != "all":
            stmt = stmt.where(MarketplaceItem.category == category)
        if condition and condition.lower() != "all":
            stmt = stmt.where(MarketplaceItem.condition == condition)
        if status_filter and status_filter.lower() != "all":
            stmt = stmt.where(MarketplaceItem.status == status_filter)
        else:
            stmt = stmt.where(MarketplaceItem.status != "deactivated")
        if max_price is not None:
            stmt = stmt.where(MarketplaceItem.price <= max_price)
        stmt = stmt.order_by(MarketplaceItem.created_at.desc(), MarketplaceItem.id.desc())

        items = db.scalars(stmt).all()
        # Smart campus scoping by default; admins or explicit scope='all' see all campuses
        if user.role != "admin" and scope != "all":
            items = [i for i in items if campuses_match(i.campus_name, user.campus_name)]
        if search:
            q = search.lower()
            items = [
                i for i in items
                if q in i.title.lower()
                or q in i.description.lower()
                or q in i.campus_name.lower()
                or (i.seller and q in i.seller.full_name.lower())
            ]
        return [_to_response(i, user) for i in items]

    def list_my_items(self, db: Session, user: User) -> List[MarketplaceItemResponse]:
        items = db.scalars(
            select(MarketplaceItem)
            .options(joinedload(MarketplaceItem.seller))
            .where(MarketplaceItem.seller_id == user.id)
            .order_by(MarketplaceItem.created_at.desc(), MarketplaceItem.id.desc())
        ).all()
        return [_to_response(i, user) for i in items]

    def get_item(self, db: Session, user: User, item_id: int) -> MarketplaceItemResponse:
        item = db.scalars(
            select(MarketplaceItem)
            .options(joinedload(MarketplaceItem.seller))
            .where(MarketplaceItem.id == item_id)
        ).first()
        if not item:
            raise EntityNotFoundException("MarketplaceItem", item_id)
        if user.role != "admin" and not campuses_match(item.campus_name, user.campus_name):
            raise ForbiddenException("This listing belongs to a different campus.")
        return _to_response(item, user)

    def create_item(self, db: Session, user: User, payload: MarketplaceItemCreate) -> MarketplaceItemResponse:
        item = MarketplaceItem(
            seller_id=user.id,
            campus_name=user.campus_name,
            title=payload.title.strip(),
            category=payload.category,
            description=payload.description.strip(),
            price=payload.price,
            condition=payload.condition,
            contact_method=payload.contact_method,
            contact_details=payload.contact_details.strip(),
            images_json=payload.images_json,
            status="available",
        )
        db.add(item)
        db.commit()
        return self.get_item(db, user, item.id)

    def update_status(self, db: Session, user: User, item_id: int, new_status: str) -> MarketplaceItemResponse:
        item = db.get(MarketplaceItem, item_id)
        if not item:
            raise EntityNotFoundException("MarketplaceItem", item_id)
        if item.seller_id != user.id and user.role not in ("admin", "campus_staff"):
            raise ForbiddenException("Only the seller can update this listing's status.")
        item.status = new_status
        db.commit()
        return self.get_item(db, user, item.id)

    def delete_item(self, db: Session, user: User, item_id: int) -> None:
        item = db.get(MarketplaceItem, item_id)
        if not item:
            raise EntityNotFoundException("MarketplaceItem", item_id)
        if item.seller_id != user.id and user.role != "admin":
            raise ForbiddenException("Only the seller can delete this listing.")
        db.delete(item)
        db.commit()


marketplace_service = MarketplaceService()

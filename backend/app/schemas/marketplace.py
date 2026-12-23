from datetime import datetime
from decimal import Decimal
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field


class MarketplaceItemCreate(BaseModel):
    title: str = Field(min_length=3, max_length=180)
    category: str = Field(pattern="^(books|calculators_lab|furniture|tutoring|electronics|services)$")
    description: str = Field(min_length=10, max_length=3000)
    price: Decimal = Field(ge=0, le=500000)
    condition: str = Field(default="used_good", pattern="^(brand_new|like_new|used_good|used_fair)$")
    contact_method: str = Field(default="campus_email", pattern="^(campus_email|phone|hostel_room)$")
    contact_details: str = Field(min_length=3, max_length=255)
    images_json: List[str] = Field(default_factory=list)


class MarketplaceStatusUpdate(BaseModel):
    status: str = Field(pattern="^(available|reserved|sold)$")


class MarketplaceItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    seller_id: int
    seller_name: str = "Campus Student"
    campus_name: str
    title: str
    category: str
    description: str
    price: Decimal
    condition: str
    contact_method: str
    contact_details: str
    images_json: List[str] = Field(default_factory=list)
    status: str
    is_owner: bool = False
    created_at: datetime
    updated_at: datetime

"""FPO Cooperative Bulk Input Pooling schemas."""
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.core.provenance import Provenance

PoolInputType = Literal["seed", "fertilizer", "bio_input", "drip_kit"]


class InputPoolCreate(BaseModel):
    district: str = Field(min_length=2, max_length=80)
    input_type: PoolInputType
    item_name: str = Field(min_length=2, max_length=140)
    unit_label: str = Field(default="50kg Bag", max_length=40)
    target_quantity_units: float = Field(gt=0, le=100000)
    retail_price_per_unit_inr: float = Field(gt=0, le=1000000)
    pooled_target_price_inr: float = Field(gt=0, le=1000000)


class InputPoolJoin(BaseModel):
    units_pledged: float = Field(gt=0, le=50000)


class InputPoolOut(BaseModel):
    id: int
    creator_user_id: int
    fpo_or_organizer_name: str
    district: str
    input_type: str
    item_name: str
    unit_label: str
    target_quantity_units: float
    committed_units: float
    retail_price_per_unit_inr: float
    pooled_target_price_inr: float
    estimated_savings_pct: float
    status: str
    provenance: Provenance
    created_at: datetime


def serialize_pool(pool) -> InputPoolOut:
    savings = 0.0
    if pool.retail_price_per_unit_inr > 0:
        savings = round(
            max(0.0, (pool.retail_price_per_unit_inr - pool.pooled_target_price_inr) / pool.retail_price_per_unit_inr * 100.0),
            1,
        )
    return InputPoolOut(
        id=pool.id,
        creator_user_id=pool.creator_user_id,
        fpo_or_organizer_name=pool.fpo_or_organizer_name,
        district=pool.district,
        input_type=pool.input_type,
        item_name=pool.item_name,
        unit_label=pool.unit_label,
        target_quantity_units=pool.target_quantity_units,
        committed_units=pool.committed_units,
        retail_price_per_unit_inr=pool.retail_price_per_unit_inr,
        pooled_target_price_inr=pool.pooled_target_price_inr,
        estimated_savings_pct=savings,
        status=pool.status,
        provenance=Provenance(pool.provenance),
        created_at=pool.created_at,
    )

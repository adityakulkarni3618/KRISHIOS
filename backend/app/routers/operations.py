from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.auth import get_current_user, require_role
from app.core.provenance import Provenance
from app.db import get_db
from app.models import InputPoolContribution, InputPoolRequest, User, UserRole
from app.modules.operations.groundwater import (
    GroundWaterStatus,
    get_groundwater_data,
)
from app.modules.operations.input_pooling import (
    InputPoolCreate,
    InputPoolJoin,
    InputPoolOut,
    serialize_pool,
)
from app.modules.operations.input_verification import (
    AuthorizedDealer,
    SeedVerificationRequest,
    SeedVerificationResult,
    list_authorized_dealers,
    verify_seed_lot,
)
from app.modules.operations.labor_hub import (
    LaborHubResult,
    get_labor_hub_data,
)

router = APIRouter(prefix="/operations", tags=["farm-operations-labor-water"])


@router.get("/labor-hub", response_model=LaborHubResult)
def get_labor_hub(district: str = Query("Nashik")):
    return get_labor_hub_data(district)


@router.post("/verify-seed", response_model=SeedVerificationResult)
def verify_seed_authenticity(payload: SeedVerificationRequest):
    return verify_seed_lot(payload)


@router.get("/authorized-dealers", response_model=List[AuthorizedDealer])
def get_dealers(district: str = Query("Nashik")):
    return list_authorized_dealers(district)


@router.get("/groundwater", response_model=GroundWaterStatus)
def get_groundwater_info(district: str = Query("Nashik")):
    return get_groundwater_data(district)


@router.get("/input-pools", response_model=List[InputPoolOut])
def list_input_pools(
    district: Optional[str] = Query(None),
    input_type: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    q = db.query(InputPoolRequest)
    if district:
        q = q.filter(InputPoolRequest.district.ilike(f"%{district.strip()}%"))
    if input_type:
        q = q.filter(InputPoolRequest.input_type == input_type.strip().lower())
    return [serialize_pool(p) for p in q.order_by(InputPoolRequest.created_at.desc()).all()]


@router.post("/input-pools", response_model=InputPoolOut, status_code=status.HTTP_201_CREATED)
def create_input_pool(
    body: InputPoolCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.FPO.value, UserRole.FARMER.value, UserRole.PROVIDER.value)),
):
    pool = InputPoolRequest(
        creator_user_id=current_user.id,
        fpo_or_organizer_name=current_user.full_name or current_user.username,
        provenance=Provenance.USER_PROVIDED.value,
        **body.model_dump(),
    )
    db.add(pool)
    db.commit()
    db.refresh(pool)
    return serialize_pool(pool)


@router.post("/input-pools/{pool_id}/join", response_model=InputPoolOut)
def join_input_pool(
    pool_id: int,
    body: InputPoolJoin,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    pool = db.get(InputPoolRequest, pool_id)
    if not pool:
        raise HTTPException(status_code=404, detail="Input pool not found")
    if pool.status != "open":
        raise HTTPException(status_code=400, detail="Input pool is no longer open for joining")

    contrib = InputPoolContribution(
        pool_id=pool.id,
        farmer_user_id=current_user.id,
        farmer_name=current_user.full_name or current_user.username,
        units_pledged=body.units_pledged,
    )
    pool.committed_units = round(float(pool.committed_units) + float(body.units_pledged), 2)
    if pool.committed_units >= pool.target_quantity_units:
        pool.status = "locked"
    db.add(contrib)
    db.commit()
    db.refresh(pool)
    return serialize_pool(pool)

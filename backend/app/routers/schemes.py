from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.auth import get_optional_current_user
from app.db import get_db
from app.models import Farm, User, UserRole
from app.modules.schemes.catalog import (
    GovernmentScheme,
    SchemeMatchInput,
    SchemeMatchResponse,
    evaluate_scheme_eligibility,
    schemes_service,
)

router = APIRouter(prefix="/schemes", tags=["government-schemes"])


@router.get("", response_model=list[GovernmentScheme])
def list_government_schemes(
    category: str | None = Query(default=None, description="Category filter (e.g. Direct Income, Water & Irrigation)"),
    search: str | None = Query(default=None, description="Search term in scheme title or description"),
):
    return schemes_service.list_schemes(category=category, search=search)


@router.get("/categories")
def list_categories():
    return {"categories": schemes_service.get_categories()}


@router.post("/match", response_model=SchemeMatchResponse)
def match_government_schemes(
    body: SchemeMatchInput,
    farm_id: int | None = Query(default=None, description="Optional Farm ID to prefill district, area, and irrigation"),
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_current_user),
):
    profile = body
    if farm_id is not None:
        if current_user is None:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required when referencing farm_id")
        farm = db.get(Farm, farm_id)
        if not farm:
            raise HTTPException(status_code=404, detail="Farm not found")
        if (
            farm.user_id is not None
            and farm.user_id != current_user.id
            and current_user.role not in [UserRole.ADMIN.value, UserRole.EXPERT.value]
        ):
            raise HTTPException(status_code=403, detail="Forbidden: cannot access another user's farm")
        profile = body.model_copy(
            update={
                "district": farm.district,
                "area_hectares": farm.area_hectares,
                "irrigation_source": farm.irrigation_source,
            }
        )
    return evaluate_scheme_eligibility(profile)


@router.get("/{scheme_id}", response_model=GovernmentScheme)
def get_government_scheme(scheme_id: str):
    scheme = schemes_service.get_scheme(scheme_id)
    if not scheme:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Scheme '{scheme_id}' not found in catalog",
        )
    return scheme

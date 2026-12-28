from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.core.provenance import Provenance
from app.db import get_db
from app.models import CropCycle, CropExpense, Farm, User, UserRole
from app.modules.expenses.ledger import (
    CropCycleCreate,
    CropCycleDetail,
    CropCycleHarvestUpdate,
    CropCycleSummary,
    CropExpenseCreate,
    CropExpenseOut,
    summarize_crop_cycle,
)

router = APIRouter(prefix="/expenses", tags=["crop-expense-ledger"])


def _check_cycle_access(cycle: CropCycle, user: User):
    if user.role in [UserRole.ADMIN.value, UserRole.EXPERT.value]:
        return
    if cycle.user_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: you do not have permission to access this crop cycle",
        )


@router.post("/cycles", response_model=CropCycleSummary, status_code=status.HTTP_201_CREATED)
def create_crop_cycle(
    body: CropCycleCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if body.farm_id is not None:
        farm = db.get(Farm, body.farm_id)
        if not farm:
            raise HTTPException(status_code=404, detail="Farm not found")
        if (
            farm.user_id is not None
            and farm.user_id != current_user.id
            and current_user.role not in [UserRole.ADMIN.value, UserRole.EXPERT.value]
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Forbidden: cannot create crop cycle on another user's farm",
            )

    cycle = CropCycle(user_id=current_user.id, **body.model_dump())
    db.add(cycle)
    db.commit()
    db.refresh(cycle)
    return summarize_crop_cycle(cycle, [])


@router.get("/cycles", response_model=list[CropCycleSummary])
def list_crop_cycles(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(CropCycle)
    if current_user.role not in [UserRole.ADMIN.value, UserRole.EXPERT.value]:
        query = query.filter(CropCycle.user_id == current_user.id)
    cycles = query.order_by(CropCycle.created_at.desc()).all()
    return [summarize_crop_cycle(c, c.expenses) for c in cycles]


@router.get("/cycles/{cycle_id}", response_model=CropCycleDetail)
def get_crop_cycle(
    cycle_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cycle = db.get(CropCycle, cycle_id)
    if not cycle:
        raise HTTPException(status_code=404, detail="Crop cycle not found")
    _check_cycle_access(cycle, current_user)
    summary = summarize_crop_cycle(cycle, cycle.expenses)
    sorted_expenses = sorted(cycle.expenses, key=lambda e: (e.expense_date, e.id), reverse=True)
    return CropCycleDetail(**summary.model_dump(), expenses=[CropExpenseOut.model_validate(e) for e in sorted_expenses])


@router.patch("/cycles/{cycle_id}", response_model=CropCycleSummary)
def update_crop_cycle_harvest(
    cycle_id: int,
    body: CropCycleHarvestUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cycle = db.get(CropCycle, cycle_id)
    if not cycle:
        raise HTTPException(status_code=404, detail="Crop cycle not found")
    _check_cycle_access(cycle, current_user)

    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(cycle, k, v)
    db.commit()
    db.refresh(cycle)
    return summarize_crop_cycle(cycle, cycle.expenses)


@router.post("/cycles/{cycle_id}/entries", response_model=CropExpenseOut, status_code=status.HTTP_201_CREATED)
def add_crop_expense(
    cycle_id: int,
    body: CropExpenseCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cycle = db.get(CropCycle, cycle_id)
    if not cycle:
        raise HTTPException(status_code=404, detail="Crop cycle not found")
    _check_cycle_access(cycle, current_user)

    entry = CropExpense(
        cycle_id=cycle.id,
        provenance=Provenance.USER_PROVIDED.value,
        **body.model_dump(),
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


@router.delete("/entries/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_crop_expense(
    entry_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    entry = db.get(CropExpense, entry_id)
    if not entry:
        raise HTTPException(status_code=404, detail="Expense entry not found")
    cycle = db.get(CropCycle, entry.cycle_id)
    if cycle:
        _check_cycle_access(cycle, current_user)
    db.delete(entry)
    db.commit()
    return None

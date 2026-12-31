from fastapi import APIRouter, Depends
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.db import get_db
from app.models import (
    CropCycle,
    Farm,
    MarketplaceOrder,
    ProduceListing,
    SoilTest,
    User,
    WeatherAlertSubscription,
)
from app.modules.analytics.summary import FarmAnalyticsOverview, compute_farm_analytics

router = APIRouter(prefix="/analytics", tags=["farm-analytics"])


@router.get("/overview", response_model=FarmAnalyticsOverview)
def get_farm_analytics_overview(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    farms = db.query(Farm).filter(Farm.user_id == current_user.id).all()
    farm_ids = [f.id for f in farms]
    soil_tests = db.query(SoilTest).filter(SoilTest.farm_id.in_(farm_ids)).all() if farm_ids else []
    cycles = db.query(CropCycle).filter(CropCycle.user_id == current_user.id).all()
    orders = (
        db.query(MarketplaceOrder)
        .filter(
            or_(
                MarketplaceOrder.seller_user_id == current_user.id,
                MarketplaceOrder.buyer_user_id == current_user.id,
            )
        )
        .all()
    )
    lots = db.query(ProduceListing).filter(ProduceListing.seller_user_id == current_user.id).all()
    alert_count = (
        db.query(WeatherAlertSubscription)
        .filter(
            WeatherAlertSubscription.user_id == current_user.id,
            WeatherAlertSubscription.is_active.is_(True),
        )
        .count()
    )
    return compute_farm_analytics(
        farms=farms,
        soil_tests=soil_tests,
        cycles=cycles,
        orders=orders,
        lots=lots,
        alert_subs_count=alert_count,
        user_id=current_user.id,
    )

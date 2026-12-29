from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.db import get_db
from app.models import Farm, User, UserRole, WeatherAlertSubscription
from app.modules.weather.adapter import WeatherAdvisoryResponse, weather_service
from app.modules.weather.alerts import (
    AlertSubscriptionCreate,
    AlertSubscriptionOut,
    WeatherAlertsResponse,
    evaluate_weather_alerts,
)

router = APIRouter(prefix="/weather", tags=["weather"])


@router.get("/advisory", response_model=WeatherAdvisoryResponse)
def get_weather_advisory(
    latitude: float | None = Query(default=None, ge=-90.0, le=90.0),
    longitude: float | None = Query(default=None, ge=-180.0, le=180.0),
    district: str | None = Query(default=None, description="Maharashtra district name, e.g., Pune, Nashik"),
):
    return weather_service.get_weather_advisory(latitude=latitude, longitude=longitude, district=district)


@router.get("/alerts", response_model=WeatherAlertsResponse)
def get_weather_alerts(
    district: str = Query(default="Nashik", description="Maharashtra district name"),
    crop: str = Query(default="General", description="Crop name for tailored guidance"),
):
    weather = weather_service.get_weather_advisory(district=district)
    return evaluate_weather_alerts(weather=weather, district=district, crop_name=crop)


@router.post("/alert-subscriptions", response_model=AlertSubscriptionOut, status_code=status.HTTP_201_CREATED)
def create_alert_subscription(
    body: AlertSubscriptionCreate,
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
            raise HTTPException(status_code=403, detail="Forbidden: cannot subscribe alerts for another user's farm")

    sub = WeatherAlertSubscription(user_id=current_user.id, **body.model_dump())
    db.add(sub)
    db.commit()
    db.refresh(sub)

    weather = weather_service.get_weather_advisory(district=sub.district)
    live = evaluate_weather_alerts(
        weather=weather,
        district=sub.district,
        crop_name=sub.crop_name,
        rain_threshold_mm=sub.rain_threshold_mm,
        heat_threshold_c=sub.heat_threshold_c,
        wind_threshold_kmh=sub.wind_threshold_kmh,
        humidity_fungal_pct=sub.humidity_fungal_pct,
    )
    out = AlertSubscriptionOut.model_validate(sub)
    out.live_alerts = live
    return out


@router.get("/alert-subscriptions", response_model=list[AlertSubscriptionOut])
def list_alert_subscriptions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    subs = (
        db.query(WeatherAlertSubscription)
        .filter(WeatherAlertSubscription.user_id == current_user.id, WeatherAlertSubscription.is_active.is_(True))
        .order_by(WeatherAlertSubscription.created_at.desc())
        .all()
    )
    results: list[AlertSubscriptionOut] = []
    for sub in subs:
        weather = weather_service.get_weather_advisory(district=sub.district)
        live = evaluate_weather_alerts(
            weather=weather,
            district=sub.district,
            crop_name=sub.crop_name,
            rain_threshold_mm=sub.rain_threshold_mm,
            heat_threshold_c=sub.heat_threshold_c,
            wind_threshold_kmh=sub.wind_threshold_kmh,
            humidity_fungal_pct=sub.humidity_fungal_pct,
        )
        out = AlertSubscriptionOut.model_validate(sub)
        out.live_alerts = live
        results.append(out)
    return results


@router.delete("/alert-subscriptions/{sub_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_alert_subscription(
    sub_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    sub = db.get(WeatherAlertSubscription, sub_id)
    if not sub:
        raise HTTPException(status_code=404, detail="Alert subscription not found")
    if sub.user_id != current_user.id and current_user.role != UserRole.ADMIN.value:
        raise HTTPException(status_code=403, detail="Forbidden")
    db.delete(sub)
    db.commit()
    return None

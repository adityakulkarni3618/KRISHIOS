"""Unified farmer notification inbox aggregator."""
from datetime import datetime, timezone
from typing import Literal

from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.provenance import Provenance
from app.models import (
    IoTDevice,
    IoTReading,
    MarketplaceInquiry,
    MarketplaceOrder,
    ProduceListing,
    User,
    WeatherAlertSubscription,
)
from app.modules.iot.telemetry import IoTReadingOut, evaluate_iot_thresholds
from app.modules.weather.adapter import weather_service
from app.modules.weather.alerts import evaluate_weather_alerts


class UnifiedAlertItem(BaseModel):
    id: str
    category: Literal["weather", "iot", "marketplace"]
    severity: Literal["CRITICAL", "WARNING", "WATCH", "INFO"]
    title: str
    title_mr: str
    title_hi: str
    message: str
    message_mr: str
    message_hi: str
    target_tab: Literal["weather", "farms", "kisan_bazaar"]
    provenance: Provenance
    source_label: str
    timestamp: str


class NotificationInboxResponse(BaseModel):
    district: str
    total_count: int
    critical_count: int
    warning_count: int
    items: list[UnifiedAlertItem]
    generated_at: str


_SEVERITY_ORDER = {"CRITICAL": 0, "WARNING": 1, "WATCH": 2, "INFO": 3}


def build_notification_inbox(
    db: Session,
    district: str = "Pune",
    current_user: User | None = None,
) -> NotificationInboxResponse:
    items: list[UnifiedAlertItem] = []
    now_iso = datetime.now(timezone.utc).isoformat()

    # 1. Weather alerts (use user's subscribed district/thresholds if present, else active district)
    sub = None
    if current_user is not None:
        sub = (
            db.query(WeatherAlertSubscription)
            .filter(
                WeatherAlertSubscription.user_id == current_user.id,
                WeatherAlertSubscription.is_active.is_(True),
            )
            .order_by(WeatherAlertSubscription.id.desc())
            .first()
        )

    target_district = sub.district if sub else district
    crop_name = sub.crop_name if sub else "General"
    weather_resp = weather_service.get_weather_advisory(district=target_district)
    alerts_resp = evaluate_weather_alerts(
        weather=weather_resp,
        district=target_district,
        crop_name=crop_name,
        rain_threshold_mm=sub.rain_threshold_mm if sub else 10.0,
        heat_threshold_c=sub.heat_threshold_c if sub else 38.0,
        wind_threshold_kmh=sub.wind_threshold_kmh if sub else 15.0,
        humidity_fungal_pct=sub.humidity_fungal_pct if sub else 80.0,
    )

    for idx, wa in enumerate(alerts_resp.alerts):
        if wa.severity == "SAFE" and len(alerts_resp.alerts) == 1:
            continue
        sev: Literal["CRITICAL", "WARNING", "WATCH", "INFO"] = (
            "INFO" if wa.severity == "SAFE" else wa.severity
        )
        items.append(
            UnifiedAlertItem(
                id=f"weather-{wa.alert_code}-{idx}",
                category="weather",
                severity=sev,
                title=f"{target_district}: {wa.title}",
                title_mr=f"{target_district}: {wa.title_mr}",
                title_hi=f"{target_district}: {wa.title_hi}",
                message=wa.action,
                message_mr=wa.action_mr,
                message_hi=wa.action_hi,
                target_tab="weather",
                provenance=alerts_resp.provenance,
                source_label=alerts_resp.source,
                timestamp=alerts_resp.fetched_at or now_iso,
            )
        )

    # 2. Authenticated IoT soil moisture / EC / pump alerts
    if current_user is not None:
        devices = (
            db.query(IoTDevice)
            .filter(IoTDevice.user_id == current_user.id, IoTDevice.is_active.is_(True))
            .all()
        )
        for dev in devices:
            latest = (
                db.query(IoTReading)
                .filter(IoTReading.device_id == dev.id)
                .order_by(IoTReading.recorded_at.desc(), IoTReading.id.desc())
                .first()
            )
            latest_out = IoTReadingOut.model_validate(latest) if latest else None
            for idx, ia in enumerate(evaluate_iot_thresholds(latest_out)):
                if ia.severity == "SAFE" or ia.code == "NO_TELEMETRY_YET":
                    continue
                items.append(
                    UnifiedAlertItem(
                        id=f"iot-{dev.id}-{ia.code}-{idx}",
                        category="iot",
                        severity=ia.severity,
                        title=f"IoT {dev.name} ({dev.device_uid})",
                        title_mr=f"IoT {dev.name} ({dev.device_uid})",
                        title_hi=f"IoT {dev.name} ({dev.device_uid})",
                        message=ia.message,
                        message_mr=ia.message_mr,
                        message_hi=ia.message_hi,
                        target_tab="farms",
                        provenance=Provenance.USER_PROVIDED,
                        source_label=f"IoT node {dev.device_uid}",
                        timestamp=(latest.recorded_at.isoformat() if latest and latest.recorded_at else now_iso),
                    )
                )

        # 3. Direct Kisan Bazaar pending buyer inquiries & active orders
        user_listing_ids = [
            row[0]
            for row in db.query(ProduceListing.id)
            .filter(ProduceListing.seller_user_id == current_user.id)
            .all()
        ]
        if user_listing_ids:
            pending_inquiries = (
                db.query(MarketplaceInquiry)
                .filter(
                    MarketplaceInquiry.listing_id.in_(user_listing_ids),
                    MarketplaceInquiry.status == "pending",
                )
                .order_by(MarketplaceInquiry.created_at.desc())
                .limit(5)
                .all()
            )
            for inq in pending_inquiries:
                items.append(
                    UnifiedAlertItem(
                        id=f"bazaar-inq-{inq.id}",
                        category="marketplace",
                        severity="WATCH",
                        title=f"New Buyer Inquiry from {inq.sender_name}",
                        title_mr=f"{inq.sender_name} कडून नवीन खरेदी चौकशी",
                        title_hi=f"{inq.sender_name} से नई खरीद पूछताछ",
                        message=inq.message or f"Inquiry on listing #{inq.listing_id} ({inq.quantity_quintals or '-'} qtl)",
                        message_mr=inq.message or f"लॉट #{inq.listing_id} साठी चौकशी प्राप्त झाली आहे.",
                        message_hi=inq.message or f"लॉट #{inq.listing_id} के लिए पूछताछ प्राप्त हुई है।",
                        target_tab="kisan_bazaar",
                        provenance=Provenance.USER_PROVIDED,
                        source_label="Kisan Bazaar DB",
                        timestamp=inq.created_at.isoformat() if inq.created_at else now_iso,
                    )
                )

        active_orders = (
            db.query(MarketplaceOrder)
            .filter(
                (MarketplaceOrder.seller_user_id == current_user.id)
                | (MarketplaceOrder.buyer_user_id == current_user.id),
                MarketplaceOrder.tracking_status != "delivered",
                MarketplaceOrder.tracking_status != "cancelled",
            )
            .order_by(MarketplaceOrder.updated_at.desc())
            .limit(5)
            .all()
        )
        for ord_item in active_orders:
            items.append(
                UnifiedAlertItem(
                    id=f"bazaar-ord-{ord_item.id}",
                    category="marketplace",
                    severity="INFO",
                    title=f"Order {ord_item.order_number}: {ord_item.tracking_status.replace('_', ' ').title()}",
                    title_mr=f"ऑर्डर {ord_item.order_number}: {ord_item.tracking_status}",
                    title_hi=f"ऑर्डर {ord_item.order_number}: {ord_item.tracking_status}",
                    message=f"{ord_item.commodity} ({ord_item.quantity_quintals} qtl) · Invoice {ord_item.invoice_number}",
                    message_mr=f"{ord_item.commodity} ({ord_item.quantity_quintals} क्विंटल) · पावती {ord_item.invoice_number}",
                    message_hi=f"{ord_item.commodity} ({ord_item.quantity_quintals} क्विंटल) · चालान {ord_item.invoice_number}",
                    target_tab="kisan_bazaar",
                    provenance=Provenance.USER_PROVIDED,
                    source_label="Kisan Bazaar Orders",
                    timestamp=ord_item.updated_at.isoformat() if ord_item.updated_at else now_iso,
                )
            )

    items.sort(key=lambda item: _SEVERITY_ORDER.get(item.severity, 9))
    critical_count = sum(1 for item in items if item.severity == "CRITICAL")
    warning_count = sum(1 for item in items if item.severity in {"WARNING", "WATCH"})

    return NotificationInboxResponse(
        district=target_district,
        total_count=len(items),
        critical_count=critical_count,
        warning_count=warning_count,
        items=items,
        generated_at=now_iso,
    )

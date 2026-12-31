from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.auth import get_current_user, get_optional_current_user
from app.core.provenance import Provenance
from app.db import get_db
from app.models import Farm, IoTDevice, IoTReading, User, UserRole
from app.modules.iot.telemetry import (
    IoTDeviceCreate,
    IoTDeviceOut,
    IoTDeviceProvisionedOut,
    IoTDeviceReadingsResponse,
    IoTReadingCreate,
    IoTReadingOut,
    evaluate_iot_thresholds,
    generate_device_api_key,
    hash_device_key,
)

router = APIRouter(prefix="/iot", tags=["iot-hardware-telemetry"])


def _check_device_access(device: IoTDevice, user: User):
    if user.role in [UserRole.ADMIN.value, UserRole.EXPERT.value]:
        return
    if device.user_id != user.id:
        raise HTTPException(status_code=403, detail="Forbidden: you do not own this IoT device")


def _serialize_device(db: Session, device: IoTDevice) -> IoTDeviceOut:
    latest = (
        db.query(IoTReading)
        .filter(IoTReading.device_id == device.id)
        .order_by(IoTReading.recorded_at.desc(), IoTReading.id.desc())
        .first()
    )
    latest_out = IoTReadingOut.model_validate(latest) if latest else None
    return IoTDeviceOut(
        id=device.id,
        user_id=device.user_id,
        farm_id=device.farm_id,
        device_uid=device.device_uid,
        name=device.name,
        sensor_type=device.sensor_type,
        district=device.district,
        is_active=device.is_active,
        created_at=device.created_at,
        latest_reading=latest_out,
        alerts=evaluate_iot_thresholds(latest_out),
    )


@router.post("/devices", response_model=IoTDeviceProvisionedOut, status_code=status.HTTP_201_CREATED)
def register_iot_device(
    body: IoTDeviceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if db.query(IoTDevice).filter(IoTDevice.device_uid == body.device_uid).first():
        raise HTTPException(status_code=400, detail="Device UID already registered")

    if body.farm_id is not None:
        farm = db.get(Farm, body.farm_id)
        if not farm:
            raise HTTPException(status_code=404, detail="Farm not found")
        if (
            farm.user_id is not None
            and farm.user_id != current_user.id
            and current_user.role not in [UserRole.ADMIN.value, UserRole.EXPERT.value]
        ):
            raise HTTPException(status_code=403, detail="Forbidden: cannot attach device to another user's farm")

    raw_key = generate_device_api_key()
    device = IoTDevice(
        user_id=current_user.id,
        api_key_hash=hash_device_key(raw_key),
        **body.model_dump(),
    )
    db.add(device)
    db.commit()
    db.refresh(device)

    out = _serialize_device(db, device)
    return IoTDeviceProvisionedOut(**out.model_dump(), device_api_key=raw_key)


@router.get("/devices", response_model=list[IoTDeviceOut])
def list_iot_devices(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(IoTDevice)
    if current_user.role not in [UserRole.ADMIN.value, UserRole.EXPERT.value]:
        q = q.filter(IoTDevice.user_id == current_user.id)
    devices = q.order_by(IoTDevice.created_at.desc()).all()
    return [_serialize_device(db, d) for d in devices]


@router.post("/readings", response_model=IoTReadingOut, status_code=status.HTTP_201_CREATED)
def ingest_iot_reading(
    body: IoTReadingCreate,
    x_device_key: str | None = Header(default=None, alias="X-Device-Key"),
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_current_user),
):
    device = db.query(IoTDevice).filter(IoTDevice.device_uid == body.device_uid).first()
    if not device:
        raise HTTPException(status_code=404, detail="Registered IoT device not found")
    if not device.is_active:
        raise HTTPException(status_code=403, detail="IoT device is deactivated")

    authorized = False
    if x_device_key and hash_device_key(x_device_key) == device.api_key_hash:
        authorized = True
    elif current_user is not None and (
        device.user_id == current_user.id or current_user.role == UserRole.ADMIN.value
    ):
        authorized = True

    if not authorized:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Valid X-Device-Key header or owner Bearer token required",
        )

    reading = IoTReading(
        device_id=device.id,
        soil_moisture_pct=body.soil_moisture_pct,
        soil_temp_c=body.soil_temp_c,
        ec_ds_m=body.ec_ds_m,
        tank_level_pct=body.tank_level_pct,
        pump_running=body.pump_running,
        battery_pct=body.battery_pct,
        provenance=Provenance.USER_PROVIDED.value,
    )
    db.add(reading)
    db.commit()
    db.refresh(reading)
    return reading


@router.get("/devices/{device_id}/readings", response_model=IoTDeviceReadingsResponse)
def get_device_readings(
    device_id: int,
    limit: int = Query(default=20, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    device = db.get(IoTDevice, device_id)
    if not device:
        raise HTTPException(status_code=404, detail="IoT device not found")
    _check_device_access(device, current_user)

    readings = (
        db.query(IoTReading)
        .filter(IoTReading.device_id == device_id)
        .order_by(IoTReading.recorded_at.desc(), IoTReading.id.desc())
        .limit(limit)
        .all()
    )
    reading_outs = [IoTReadingOut.model_validate(r) for r in readings]
    dev_out = _serialize_device(db, device)
    return IoTDeviceReadingsResponse(
        device=dev_out,
        readings=reading_outs,
        alerts=dev_out.alerts,
    )

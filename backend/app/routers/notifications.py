from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.auth import get_optional_current_user
from app.db import get_db
from app.models import User
from app.modules.notifications.inbox import NotificationInboxResponse, build_notification_inbox

router = APIRouter(prefix="/notifications", tags=["notifications-inbox"])


@router.get("/inbox", response_model=NotificationInboxResponse)
def get_notification_inbox(
    district: str = Query(default="Pune", description="District for live weather alert fallback"),
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_current_user),
):
    return build_notification_inbox(db=db, district=district, current_user=current_user)

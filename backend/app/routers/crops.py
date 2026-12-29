from datetime import date
from typing import List

from fastapi import APIRouter, Query

from app.modules.crops.calendar import CropCalendarResponse, build_crop_calendar
from app.modules.crops.recommendation import (
    CropRecommendationItem,
    CropRecommendationRequest,
    recommend_crops,
)

router = APIRouter(prefix="/crops", tags=["crop-recommendation"])


@router.post("/recommend", response_model=List[CropRecommendationItem])
def get_crop_recommendations(payload: CropRecommendationRequest):
    return recommend_crops(payload)


@router.get("/calendar", response_model=CropCalendarResponse)
def get_crop_lifecycle_calendar(
    crop: str = Query(default="Soybean", description="Soybean, Cotton, or Onion"),
    sowing_date: date = Query(default_factory=date.today),
):
    return build_crop_calendar(crop=crop, sowing_date=sowing_date)

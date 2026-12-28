from fastapi import APIRouter

from app.modules.yield_engine.predictor import (
    YieldPredictionRequest,
    YieldPredictionResult,
    predict_crop_yield,
)

router = APIRouter(prefix="/yield", tags=["yield-prediction"])


@router.post("/estimate", response_model=YieldPredictionResult)
def estimate_crop_yield(body: YieldPredictionRequest):
    return predict_crop_yield(body)

from typing import List, Optional

from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile, status
from pydantic import BaseModel

from app.modules.disease.doctor import DiseaseDiagnosis, disease_doctor_service
from app.modules.disease.vision import (
    ImageDiagnosisResponse,
    PesticideSafetyEntry,
    analyze_leaf_image,
    decode_base64_image,
    list_pesticide_safety_guide,
)

router = APIRouter(prefix="/disease", tags=["crop-disease-doctor"])


class DiagnoseRequest(BaseModel):
    crop: Optional[str] = None
    symptom_description: Optional[str] = None
    image_base64: Optional[str] = None
    leaf_image_url: Optional[str] = None


@router.get("/catalog", response_model=List[DiseaseDiagnosis])
def get_disease_catalog():
    return disease_doctor_service.list_all()


@router.get("/pesticides", response_model=List[PesticideSafetyEntry])
def get_pesticide_safety_catalog(
    crop: Optional[str] = Query(default=None, description="Filter by crop, e.g. Cotton, Soybean, Onion"),
    query: Optional[str] = Query(default=None, description="Search active ingredient, bio-control, or pest"),
):
    return list_pesticide_safety_guide(crop=crop, query=query)


@router.post("/diagnose-image", response_model=ImageDiagnosisResponse)
async def diagnose_crop_from_image(
    file: UploadFile = File(...),
    crop: Optional[str] = Form(default=None),
    symptom_description: Optional[str] = Form(default=None),
):
    raw = await file.read()
    if not raw or len(raw) > 8 * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Image file must be non-empty and under 8 MB.",
        )
    try:
        return analyze_leaf_image(raw, crop=crop, symptom_description=symptom_description)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/diagnose-image-json", response_model=ImageDiagnosisResponse)
def diagnose_crop_from_base64(payload: DiagnoseRequest):
    if not payload.image_base64:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="image_base64 is required for image analysis.",
        )
    try:
        raw = decode_base64_image(payload.image_base64)
        return analyze_leaf_image(raw, crop=payload.crop, symptom_description=payload.symptom_description)
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Invalid image payload: {exc}") from exc


@router.get("/{disease_id}", response_model=DiseaseDiagnosis)
def get_disease_detail(disease_id: str):
    diagnosis = disease_doctor_service.get_by_id(disease_id)
    if not diagnosis:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Disease '{disease_id}' not found in catalog",
        )
    return diagnosis


@router.post("/diagnose", response_model=DiseaseDiagnosis)
def diagnose_crop_issue(payload: DiagnoseRequest):
    if payload.image_base64:
        try:
            raw = decode_base64_image(payload.image_base64)
            res = analyze_leaf_image(raw, crop=payload.crop, symptom_description=payload.symptom_description)
            return res.primary_match
        except Exception as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Invalid image payload: {exc}") from exc
    return disease_doctor_service.diagnose_by_crop_and_query(
        crop=payload.crop,
        query=payload.symptom_description,
    )

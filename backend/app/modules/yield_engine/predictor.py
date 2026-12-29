"""Agro-climatic yield estimation and harvest readiness engine (H_yield).

Uses deterministic ICAR/MPKV Maharashtra benchmark yield potentials adjusted by
soil pH, organic carbon %, irrigation method, and moisture stress.
"""
from typing import Literal

from pydantic import BaseModel, Field

from app.core.provenance import Provenance


class YieldPredictionRequest(BaseModel):
    crop: str = Field(default="Soybean", min_length=2, max_length=80)
    area_hectares: float = Field(default=1.0, gt=0, le=10000)
    irrigation_type: Literal["drip", "canal", "borewell", "rainfed"] = "rainfed"
    soil_ph: float = Field(default=7.2, ge=3.5, le=10.5)
    organic_carbon_pct: float = Field(default=0.6, ge=0.05, le=5.0)
    seasonal_rainfall_adequacy: Literal["deficit", "normal", "excess"] = "normal"


class YieldPredictionResult(BaseModel):
    crop: str
    area_hectares: float
    benchmark_potential_qtl_per_ha: float
    estimated_yield_qtl_per_ha: float
    estimated_total_quintals: float
    yield_range_low_qtl: float
    yield_range_high_qtl: float
    limiting_factors: list[str]
    harvest_readiness_checklist: list[str]
    harvest_readiness_checklist_mr: list[str]
    harvest_readiness_checklist_hi: list[str]
    provenance: Provenance = Provenance.ESTIMATED
    source_citation: str
    disclaimer: str


# Maharashtra ICAR / MPKV Rahuri reference yield potentials (quintals per hectare)
CROP_YIELD_BENCHMARKS: dict[str, dict] = {
    "soybean": {
        "name": "Soybean",
        "potential_qtl_ha": 24.0,
        "optimal_ph": (6.2, 7.6),
        "checklist_en": [
            "95% pods turned golden-brown and dry",
            "Seed moisture near 14%-15% before threshing",
            "Dry threshed grain to <= 10% moisture before storage",
        ],
        "checklist_mr": [
            "९५% शेंगा पिवळसर-तपकिरी व वाळलेल्या असाव्यात",
            "मळणीपूर्वी दाण्यातील ओलावा १४%-१५% दरम्यान असावा",
            "साठवणीपूर्वी सोयाबीन १०% पेक्षा कमी ओलाव्यापर्यंत वाळवा",
        ],
        "checklist_hi": [
            "95% फलियां सुनहरी-भूरी और सूखी हों",
            "थ्रेसिंग से पहले दाने की नमी 14%-15% हो",
            "भंडारण से पहले नमी 10% से कम रखें",
        ],
    },
    "cotton": {
        "name": "Cotton",
        "potential_qtl_ha": 22.0,
        "optimal_ph": (6.5, 8.2),
        "checklist_en": [
            "Pick only fully burst dry bolls after morning dew evaporates",
            "Keep first/last pickings separate to preserve staple grade",
            "Store kapas in clean dry cotton bags, avoid plastic sacks",
        ],
        "checklist_mr": [
            "सकाळचे दव सुकल्यानंतर पूर्ण उमललेली कोरडी बोंडे वेचा",
            "दर्जा टिकवण्यासाठी पहिली व शेवटची वेचणी वेगळी ठेवा",
            "कापूस प्लास्टिक पोत्यांऐवजी सुती कापडात साठवा",
        ],
        "checklist_hi": [
            "सुबह की ओस सूखने के बाद पूरी तरह खुले सूखे टिंडे चुनें",
            "गुणवत्ता बनाए रखने के लिए पहली और अंतिम चुनाई अलग रखें",
            "कपास को प्लास्टिक की बजाय साफ सूती बोरों में रखें",
        ],
    },
    "onion": {
        "name": "Onion",
        "potential_qtl_ha": 260.0,
        "optimal_ph": (6.0, 7.5),
        "checklist_en": [
            "Stop irrigation 15 days before lifting bulbs",
            "Harvest when 50%-70% tops fall over naturally (neck fall)",
            "Shade-cure bulbs with tops intact for 5-7 days before grading",
        ],
        "checklist_mr": [
            "कांदा काढणीपूर्वी १५ दिवस पाणी बंद करा",
            "५०%-७०% पात नैसर्गिकरीत्या वाकल्यावर (मान मोडल्यावर) काढणी करा",
            "प्रतवारीपूर्वी ५-७ दिवस कांदे सावलीत सुकवून (क्युअरिंग) घ्या",
        ],
        "checklist_hi": [
            "कंद निकालने से 15 दिन पहले सिंचाई बंद करें",
            "50%-70% पत्तियाँ प्राकृतिक रूप से झुकने पर खुदाई करें",
            "ग्रेडिंग से पहले 5-7 दिन छाया में सुखाएं",
        ],
    },
    "tomato": {
        "name": "Tomato",
        "potential_qtl_ha": 320.0,
        "optimal_ph": (6.0, 7.2),
        "checklist_en": [
            "Pick at breaker/pink stage for distant mandi transport",
            "Respect chemical spray Pre-Harvest Interval (7-14 days)",
            "Pack in ventilated plastic crates with cushioning",
        ],
        "checklist_mr": [
            "लांबच्या बाजारपेठेसाठी फळे अर्धवट लाल/गुलाबी रंगावर असताना तोडा",
            "रासायनिक फवारणीनंतरचा प्रतीक्षा कालावधी (PHI) पाळा",
            "हवेशीर प्लास्टिक क्रेट्समध्ये प्रतवारी करून भरणा करा",
        ],
        "checklist_hi": [
            "दूर की मंडी के लिए हल्के गुलाबी रंग पर तुड़ाई करें",
            "रासायनिक छिड़काव की प्रतीक्षा अवधि (PHI) का पालन करें",
            "हवादार प्लास्टिक क्रेट में पैक करें",
        ],
    },
    "wheat": {
        "name": "Wheat",
        "potential_qtl_ha": 38.0,
        "optimal_ph": (6.2, 7.8),
        "checklist_en": [
            "Harvest when grain is hard-dough and straw turns golden",
            "Grain moisture should be ~12%-14% at combine harvesting",
            "Sun-dry to <= 12% moisture for safe warehousing",
        ],
        "checklist_mr": [
            "दाणे कडक व काड सोनेरी झाल्यावर कापणी करा",
            "हार्वेस्टर कापणीच्या वेळी दाण्यातील ओलावा १२%-१४% असावा",
            "सुरक्षित साठवणीसाठी १२% पेक्षा कमी ओलाव्यापर्यंत वाळवा",
        ],
        "checklist_hi": [
            "दाना सख्त और भूसा सुनहरा होने पर कटाई करें",
            "कंबाइन कटाई के समय नमी 12%-14% होनी चाहिए",
            "सुरक्षित भंडारण के लिए नमी 12% से कम रखें",
        ],
    },
    "gram": {
        "name": "Gram (Chana)",
        "potential_qtl_ha": 18.0,
        "optimal_ph": (6.0, 7.8),
        "checklist_en": [
            "Harvest when 90% leaves drop and pods turn straw-yellow",
            "Thresh during midday dry hours to minimize broken splits",
            "Store with neem-leaf barrier against bruchid beetle",
        ],
        "checklist_mr": [
            "९०% पाने गळून घाटे पिवळसर झाल्यावर कापणी करा",
            "डाळ फुटणे टाळण्यासाठी दुपारच्या कोरड्या वेळेत मळणी करा",
            "भुंगे किडीपासून बचावासाठी वाळलेल्या कडुलिंबाच्या पाल्यासह साठवा",
        ],
        "checklist_hi": [
            "90% पत्तियाँ झड़ने और फलियां पीली होने पर कटाई करें",
            "दाने टूटने से बचाने के लिए दोपहर के सूखे समय में थ्रेसिंग करें",
            "भंडारण में कीट बचाव के लिए सूखी नीम की पत्तियाँ रखें",
        ],
    },
}


def predict_crop_yield(req: YieldPredictionRequest) -> YieldPredictionResult:
    c_low = req.crop.strip().lower()
    key = "soybean"
    for k in CROP_YIELD_BENCHMARKS:
        if k in c_low:
            key = k
            break
    spec = CROP_YIELD_BENCHMARKS[key]

    potential = float(spec["potential_qtl_ha"])
    factor = 1.0
    limiting: list[str] = []

    if req.irrigation_type == "drip":
        factor *= 1.08
    elif req.irrigation_type == "rainfed":
        factor *= 0.82
        limiting.append("Rainfed cultivation reduces yield potential vs assured drip/canal irrigation (-18%).")

    ph_min, ph_max = spec["optimal_ph"]
    if req.soil_ph < ph_min or req.soil_ph > ph_max:
        factor *= 0.88
        limiting.append(f"Soil pH ({req.soil_ph}) is outside optimal range ({ph_min}-{ph_max}); apply lime/gypsum.")

    if req.organic_carbon_pct < 0.5:
        factor *= 0.90
        limiting.append(f"Low soil organic carbon ({req.organic_carbon_pct}%); incorporate FYM/compost.")

    if req.seasonal_rainfall_adequacy == "deficit":
        factor *= 0.80 if req.irrigation_type == "rainfed" else 0.93
        limiting.append("Rainfall deficit increases critical-stage moisture stress risk.")
    elif req.seasonal_rainfall_adequacy == "excess":
        factor *= 0.85
        limiting.append("Excess rainfall raises waterlogging and fungal blight risk.")

    if not limiting:
        limiting.append("No major abiotic limiting factors detected in input parameters.")

    est_qtl_ha = round(potential * factor, 2)
    total_qtl = round(est_qtl_ha * req.area_hectares, 2)
    low_qtl = round(total_qtl * 0.88, 2)
    high_qtl = round(total_qtl * 1.12, 2)

    return YieldPredictionResult(
        crop=spec["name"],
        area_hectares=req.area_hectares,
        benchmark_potential_qtl_per_ha=potential,
        estimated_yield_qtl_per_ha=est_qtl_ha,
        estimated_total_quintals=total_qtl,
        yield_range_low_qtl=low_qtl,
        yield_range_high_qtl=high_qtl,
        limiting_factors=limiting,
        harvest_readiness_checklist=spec["checklist_en"],
        harvest_readiness_checklist_mr=spec["checklist_mr"],
        harvest_readiness_checklist_hi=spec["checklist_hi"],
        source_citation="ICAR & MPKV Rahuri Maharashtra Agronomic Yield Benchmarks",
        disclaimer="Deterministic agronomic estimate (not an ML remote-sensing forecast). Field pests and weather shocks affect actual harvest.",
    )

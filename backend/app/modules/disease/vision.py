"""Image-based leaf visual feature extraction and transparent disease candidate ranking.

IMPORTANT (AGENTS.md Rule #3):
When no external Vision ML endpoint is configured via `VISION_API_KEY` + `VISION_API_URL`,
this module runs a deterministic colorimetric/lesion heuristic on actual decoded RGB pixels
and explicitly declares `analysis_method="deterministic_colorimetric_heuristic"` with
`provenance=Provenance.ESTIMATED`. It never claims to be a clinical lab diagnosis.
"""
from __future__ import annotations

import base64
import json
import struct
import zlib
from typing import List, Optional

import httpx
import numpy as np
from pydantic import BaseModel, Field

from app.core.config import settings
from app.core.provenance import Provenance
from app.modules.disease.doctor import DISEASE_DATABASE, DiseaseDiagnosis


class ImageVisualMetrics(BaseModel):
    width: int
    height: int
    healthy_green_pct: float
    chlorosis_yellow_pct: float
    necrotic_brown_pct: float
    purple_dark_spot_pct: float
    red_rust_pct: float
    mean_r: float
    mean_g: float
    mean_b: float


class DiseaseCandidateScore(BaseModel):
    disease_id: str
    crop: str
    disease_name: str
    disease_name_mr: str
    disease_name_hi: str
    pathogen_type: str
    match_score_pct: float = Field(ge=0, le=100)
    matched_signals: List[str]


class ImageDiagnosisResponse(BaseModel):
    primary_match: DiseaseDiagnosis
    top_candidates: List[DiseaseCandidateScore]
    visual_metrics: ImageVisualMetrics
    analysis_method: str
    provenance: Provenance = Provenance.ESTIMATED
    requires_kvk_confirmation: bool = True
    disclaimer: str
    disclaimer_mr: str
    disclaimer_hi: str


class PesticideSafetyEntry(BaseModel):
    disease_id: str
    crop: str
    crop_mr: str
    crop_hi: str
    target_ailment: str
    target_ailment_mr: str
    control_type: str  # "Organic / Bio-control" | "Chemical Control"
    active_ingredient: str
    name_mr: str
    name_hi: str
    dosage_per_15l_pump: str
    application_timing: str
    pre_harvest_interval_days: int
    ppe_guidance: str
    source_citation: str
    last_verified: str = "2026-10-20"
    provenance: Provenance = Provenance.CURATED_REFERENCE


def _decode_png_pure_python(raw: bytes) -> np.ndarray | None:
    """Minimal stdlib PNG decoder (8-bit RGB or RGBA, non-interlaced) as fallback."""
    if not raw.startswith(b"\x89PNG\r\n\x1a\n"):
        return None
    pos = 8
    width = height = bit_depth = color_type = 0
    idat_chunks: list[bytes] = []
    while pos + 8 <= len(raw):
        length = struct.unpack(">I", raw[pos : pos + 4])[0]
        ctype = raw[pos + 4 : pos + 8]
        data = raw[pos + 8 : pos + 8 + length]
        pos += 12 + length
        if ctype == b"IHDR":
            width, height, bit_depth, color_type = struct.unpack(">IIBB", data[:10])
        elif ctype == b"IDAT":
            idat_chunks.append(data)
        elif ctype == b"IEND":
            break
    if bit_depth != 8 or color_type not in (2, 6) or width <= 0 or height <= 0:
        return None
    bpp = 3 if color_type == 2 else 4
    decompressed = zlib.decompress(b"".join(idat_chunks))
    stride = width * bpp
    expected_len = height * (1 + stride)
    if len(decompressed) < expected_len:
        return None

    rows = np.zeros((height, stride), dtype=np.uint8)
    idx = 0
    for y in range(height):
        filt = decompressed[idx]
        idx += 1
        scan = np.frombuffer(decompressed[idx : idx + stride], dtype=np.uint8).astype(np.int32)
        idx += stride
        prev = rows[y - 1].astype(np.int32) if y > 0 else np.zeros(stride, dtype=np.int32)
        cur = np.zeros(stride, dtype=np.int32)
        if filt == 0:
            cur = scan
        elif filt == 1:
            for i in range(stride):
                left = cur[i - bpp] if i >= bpp else 0
                cur[i] = (scan[i] + left) & 0xFF
        elif filt == 2:
            cur = (scan + prev) & 0xFF
        elif filt == 3:
            for i in range(stride):
                left = cur[i - bpp] if i >= bpp else 0
                cur[i] = (scan[i] + ((left + prev[i]) // 2)) & 0xFF
        elif filt == 4:
            for i in range(stride):
                a = cur[i - bpp] if i >= bpp else 0
                b = prev[i]
                c = prev[i - bpp] if i >= bpp else 0
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                pr = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
                cur[i] = (scan[i] + pr) & 0xFF
        rows[y] = cur.astype(np.uint8)

    arr = rows.reshape((height, width, bpp))
    return arr[:, :, :3]


def decode_image_to_rgb_array(image_bytes: bytes) -> np.ndarray:
    """Decode PNG/JPEG/BMP/WebP image bytes into an (H, W, 3) uint8 RGB numpy array."""
    if not image_bytes:
        raise ValueError("Empty image payload")

    # 1. Try Pillow if installed
    try:
        from io import BytesIO
        from PIL import Image

        with Image.open(BytesIO(image_bytes)) as img:
            rgb = img.convert("RGB")
            rgb.thumbnail((256, 256))
            return np.asarray(rgb, dtype=np.uint8)
    except ImportError:
        pass
    except Exception:
        pass

    # 2. Try PyMuPDF (fitz) if installed
    try:
        import pymupdf

        pix = pymupdf.Pixmap(image_bytes)
        if pix.n >= 4:
            pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
        elif pix.n < 3:
            pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
        arr = np.frombuffer(pix.samples, dtype=np.uint8).reshape((pix.height, pix.width, pix.n))
        rgb = arr[:, :, :3]
        # Downsample if very large
        step_y = max(1, rgb.shape[0] // 256)
        step_x = max(1, rgb.shape[1] // 256)
        return rgb[::step_y, ::step_x]
    except ImportError:
        pass
    except Exception:
        pass

    # 3. Pure-Python PNG fallback
    png_arr = _decode_png_pure_python(image_bytes)
    if png_arr is not None:
        return png_arr

    raise ValueError("Unsupported or corrupted image format. Upload a valid PNG or JPEG leaf photo.")


def extract_visual_metrics(rgb: np.ndarray) -> ImageVisualMetrics:
    """Extract deterministic leaf color/lesion ratios from an RGB image."""
    h, w, _ = rgb.shape
    arr = rgb.astype(np.float32)
    r = arr[:, :, 0]
    g = arr[:, :, 1]
    b = arr[:, :, 2]

    total = float(h * w) if h * w > 0 else 1.0

    # Excess Green Index (ExG = 2G - R - B): healthy green foliage
    healthy_green = (g > r + 15.0) & (g > b + 15.0) & (g > 60.0)
    # Yellowing / Chlorosis: high R & G, much lower B
    chlorosis_yellow = (r > 150.0) & (g > 135.0) & (b < 110.0) & (np.abs(r - g) < 55.0)
    # Necrotic brown / blight lesions: R moderately > G > B, dark-to-medium luminance
    necrotic_brown = (r > 65.0) & (r < 175.0) & (r > g + 10.0) & (g > b) & (b < 90.0) & (~chlorosis_yellow)
    # Purple / dark blotch lesions (e.g., Alternaria porri): R & B elevated relative to G, darker tone
    purple_dark = (r > g + 10.0) & (b > g + 5.0) & (r < 170.0) & (b < 170.0)
    # Reddish rust / red rot tones: strong red dominance over green & blue
    red_rust = (r > 140.0) & (r > g * 1.45) & (r > b * 1.6)

    return ImageVisualMetrics(
        width=int(w),
        height=int(h),
        healthy_green_pct=round(float(np.sum(healthy_green)) / total * 100.0, 2),
        chlorosis_yellow_pct=round(float(np.sum(chlorosis_yellow)) / total * 100.0, 2),
        necrotic_brown_pct=round(float(np.sum(necrotic_brown)) / total * 100.0, 2),
        purple_dark_spot_pct=round(float(np.sum(purple_dark)) / total * 100.0, 2),
        red_rust_pct=round(float(np.sum(red_rust)) / total * 100.0, 2),
        mean_r=round(float(np.mean(r)), 1),
        mean_g=round(float(np.mean(g)), 1),
        mean_b=round(float(np.mean(b)), 1),
    )


def decode_base64_image(image_base64: str) -> bytes:
    payload = image_base64.strip()
    if "," in payload and payload.startswith("data:"):
        payload = payload.split(",", 1)[1]
    return base64.b64decode(payload, validate=True)


def _try_external_vision_api(
    image_bytes: bytes,
    crop: Optional[str],
    symptom_description: Optional[str],
    metrics: ImageVisualMetrics,
) -> ImageDiagnosisResponse | None:
    """Call configured external multimodal/vision API (if VISION_API_KEY + VISION_API_URL are set)."""
    api_key = (settings.vision_api_key or "").strip()
    api_url = (settings.vision_api_url or "").strip()
    if not api_key or not api_url:
        return None

    catalog_ids = [d.id for d in DISEASE_DATABASE]
    b64 = base64.b64encode(image_bytes).decode("ascii")
    prompt = (
        f"Classify the crop leaf condition into one of {catalog_ids}. "
        f"Crop hint: {crop or 'unknown'}. Symptom hint: {symptom_description or 'none'}. "
        'Reply strictly in JSON: {"disease_id": "<id>", "confidence_pct": <0-100>, "reason": "<short reason>"}'
    )
    payload = {
        "model": settings.vision_model or "vision-classifier",
        "messages": [
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {"type": "image_url", "image_url": {"url": f"data:image/png;base64,{b64}"}},
                ],
            }
        ],
        "temperature": 0.1,
    }
    try:
        with httpx.Client(timeout=6.0) as client:
            resp = client.post(
                api_url,
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json=payload,
            )
            resp.raise_for_status()
            body = resp.json()
        raw_text = (
            body.get("choices", [{}])[0].get("message", {}).get("content")
            or body.get("disease_id")
            or ""
        )
        parsed = json.loads(raw_text) if isinstance(raw_text, str) and raw_text.strip().startswith("{") else body
        pred_id = str(parsed.get("disease_id", "")).strip()
        conf = float(parsed.get("confidence_pct", 75.0))
        reason = str(parsed.get("reason", "External vision classifier match"))
        by_id = {d.id: d for d in DISEASE_DATABASE}
        if pred_id not in by_id:
            return None
        primary = by_id[pred_id]
        others = [d for d in DISEASE_DATABASE if d.id != pred_id][:2]
        candidates = [
            DiseaseCandidateScore(
                disease_id=primary.id,
                crop=primary.crop,
                disease_name=primary.disease_name,
                disease_name_mr=primary.disease_name_mr,
                disease_name_hi=primary.disease_name_hi,
                pathogen_type=primary.pathogen_type,
                match_score_pct=min(99.0, max(1.0, round(conf, 1))),
                matched_signals=[f"External Vision API: {reason}"],
            )
        ] + [
            DiseaseCandidateScore(
                disease_id=d.id,
                crop=d.crop,
                disease_name=d.disease_name,
                disease_name_mr=d.disease_name_mr,
                disease_name_hi=d.disease_name_hi,
                pathogen_type=d.pathogen_type,
                match_score_pct=15.0,
                matched_signals=["Secondary ICAR/MPKV catalog reference"],
            )
            for d in others
        ]
        return ImageDiagnosisResponse(
            primary_match=primary,
            top_candidates=candidates,
            visual_metrics=metrics,
            analysis_method="external_vision_api",
            provenance=Provenance.ESTIMATED,
            requires_kvk_confirmation=True,
            disclaimer=(
                f"External vision model screening ({round(conf, 1)}% score). "
                "Not a laboratory diagnosis. Confirm with your local KVK or crop expert before spraying."
            ),
            disclaimer_mr=(
                f"बाह्य व्हिजन मॉडेल विश्लेषण ({round(conf, 1)}%). "
                "हा प्रयोगशाळेतील अंतिम रोगनिदान नाही. फवारणीपूर्वी KVK तज्ज्ञांचा सल्ला घ्या."
            ),
            disclaimer_hi=(
                f"बाहरी विज़न मॉडल विश्लेषण ({round(conf, 1)}%)। "
                "यह प्रयोगशाला निदान नहीं है। छिड़काव से पहले KVK विशेषज्ञ से पुष्टि करें।"
            ),
        )
    except Exception:
        return None


def analyze_leaf_image(
    image_bytes: bytes,
    crop: Optional[str] = None,
    symptom_description: Optional[str] = None,
) -> ImageDiagnosisResponse:
    """Analyze a leaf photo using optional Vision API or deterministic colorimetric lesion features."""
    rgb = decode_image_to_rgb_array(image_bytes)
    metrics = extract_visual_metrics(rgb)

    ext_res = _try_external_vision_api(image_bytes, crop, symptom_description, metrics)
    if ext_res is not None:
        return ext_res

    crop_q = (crop or "").strip().lower()
    text_q = (symptom_description or "").strip().lower()

    # Deterministic per-disease visual signature weights
    visual_profiles: dict[str, tuple[str, float]] = {
        "soybean-yellow-mosaic": (
            "yellow chlorotic patches",
            min(45.0, metrics.chlorosis_yellow_pct * 1.4),
        ),
        "tomato-early-blight": (
            "necrotic brown lesions & halo",
            min(45.0, metrics.necrotic_brown_pct * 1.3 + metrics.chlorosis_yellow_pct * 0.35),
        ),
        "onion-purple-blotch": (
            "purple/dark sunken blotch tones",
            min(45.0, metrics.purple_dark_spot_pct * 1.6 + metrics.necrotic_brown_pct * 0.3),
        ),
        "sugarcane-red-rot": (
            "reddish-rust / dried margin discoloration",
            min(45.0, metrics.red_rust_pct * 1.5 + metrics.chlorosis_yellow_pct * 0.4),
        ),
        "cotton-pink-bollworm": (
            "dark/damaged boll & lint discoloration",
            min(45.0, metrics.necrotic_brown_pct * 1.1 + metrics.red_rust_pct * 0.5),
        ),
    }

    scored: list[tuple[float, DiseaseDiagnosis, list[str]]] = []
    for d in DISEASE_DATABASE:
        score = 15.0  # Baseline catalog prior
        signals: list[str] = []

        if crop_q and (
            crop_q in d.crop.lower() or crop_q in d.crop_mr.lower() or crop_q in d.crop_hi.lower()
        ):
            score += 35.0
            signals.append(f"Selected crop matches {d.crop}")

        if text_q:
            symptom_blob = " ".join(d.symptoms + d.symptoms_mr + [d.disease_name, d.disease_name_mr]).lower()
            words = [w for w in text_q.replace(",", " ").split() if len(w) >= 3]
            matched_words = [w for w in words if w in symptom_blob]
            if matched_words:
                score += min(25.0, len(matched_words) * 8.0)
                signals.append(f"Symptom text matched: {', '.join(matched_words[:3])}")

        label, vis_pts = visual_profiles.get(d.id, ("visual lesion pattern", 5.0))
        score += vis_pts
        if vis_pts >= 5.0:
            signals.append(f"Visual pixel analysis detected {label} ({round(vis_pts, 1)} pts)")

        if not signals:
            signals.append("General ICAR/MPKV crop pathology reference match")

        scored.append((min(95.0, round(score, 1)), d, signals))

    scored.sort(key=lambda item: item[0], reverse=True)
    best_score, best_diag, _ = scored[0]

    candidates = [
        DiseaseCandidateScore(
            disease_id=d.id,
            crop=d.crop,
            disease_name=d.disease_name,
            disease_name_mr=d.disease_name_mr,
            disease_name_hi=d.disease_name_hi,
            pathogen_type=d.pathogen_type,
            match_score_pct=sc,
            matched_signals=sigs,
        )
        for sc, d, sigs in scored[:3]
    ]

    return ImageDiagnosisResponse(
        primary_match=best_diag,
        top_candidates=candidates,
        visual_metrics=metrics,
        analysis_method="deterministic_colorimetric_heuristic",
        provenance=Provenance.ESTIMATED,
        requires_kvk_confirmation=True,
        disclaimer=(
            f"Automated colorimetric leaf screening (top candidate score: {best_score}%). "
            "Not a laboratory or deep-learning clinical diagnosis. Confirm with your local KVK or crop expert before spraying."
        ),
        disclaimer_mr=(
            f"पानाच्या रंगाचे संगणकीय विश्लेषण (संभाव्य जुळणी: {best_score}%). "
            "हा प्रयोगशाळेतील अंतिम रोगनिदान नाही. फवारणीपूर्वी जवळच्या कृषी विज्ञान केंद्र (KVK) तज्ज्ञांचा सल्ला घ्या."
        ),
        disclaimer_hi=(
            f"पत्ती के रंग का स्वचालित विश्लेषण (संभावित मिलान: {best_score}%)। "
            "यह प्रयोगशाला निदान नहीं है। छिड़काव से पहले स्थानीय KVK विशेषज्ञ से पुष्टि करें।"
        ),
    )


def list_pesticide_safety_guide(
    crop: Optional[str] = None,
    query: Optional[str] = None,
) -> List[PesticideSafetyEntry]:
    """Return ICAR/MPKV-cited organic & chemical pesticide dosage and PHI safety entries."""
    entries: List[PesticideSafetyEntry] = []
    for d in DISEASE_DATABASE:
        for opt in (d.organic_remedy, d.chemical_remedy):
            is_org = "organic" in opt.category.lower() or "bio" in opt.category.lower() or "seed" in opt.category.lower()
            entries.append(
                PesticideSafetyEntry(
                    disease_id=d.id,
                    crop=d.crop,
                    crop_mr=d.crop_mr,
                    crop_hi=d.crop_hi,
                    target_ailment=d.disease_name,
                    target_ailment_mr=d.disease_name_mr,
                    control_type="Organic / Bio-control" if is_org else "Chemical Control",
                    active_ingredient=opt.name,
                    name_mr=opt.name_mr,
                    name_hi=opt.name_hi,
                    dosage_per_15l_pump=opt.dosage_per_15l_pump,
                    application_timing=opt.application_timing,
                    pre_harvest_interval_days=opt.safety_waiting_period_days,
                    ppe_guidance=(
                        "Wear gloves and wash hands after spraying."
                        if is_org
                        else "Mandatory PPE: gloves, mask, goggles; spray only when wind <= 15 km/h; respect PHI before harvest."
                    ),
                    source_citation=d.source_citation,
                )
            )

    if crop:
        c_low = crop.strip().lower()
        entries = [
            e
            for e in entries
            if c_low in e.crop.lower() or c_low in e.crop_mr.lower() or c_low in e.crop_hi.lower()
        ]
    if query:
        q_low = query.strip().lower()
        entries = [
            e
            for e in entries
            if q_low in e.active_ingredient.lower()
            or q_low in e.target_ailment.lower()
            or q_low in e.control_type.lower()
            or q_low in e.name_mr.lower()
        ]
    return entries

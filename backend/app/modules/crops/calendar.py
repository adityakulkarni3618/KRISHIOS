"""Stage-wise crop lifecycle calendar generator (ICAR / MPKV schedules)."""
from datetime import date, timedelta

from pydantic import BaseModel

from app.core.provenance import Provenance


class CropCalendarStage(BaseModel):
    days_after_sowing: int
    scheduled_date: str
    stage_name: str
    stage_name_mr: str
    stage_name_hi: str
    action_summary: str
    action_summary_mr: str
    action_summary_hi: str
    priority: str  # "CRITICAL" | "STANDARD"


class CropCalendarResponse(BaseModel):
    crop: str
    sowing_date: str
    expected_harvest_date: str
    duration_days: int
    stages: list[CropCalendarStage]
    provenance: Provenance = Provenance.ESTIMATED
    source_citation: str


CROP_SCHEDULES: dict[str, tuple[int, list[tuple[int, str, str, str, str, str, str, str]]]] = {
    "soybean": (
        105,
        [
            (0, "Sowing & Seed Treatment", "पेरणी व बीजप्रक्रिया", "बुवाई और बीज उपचार", "Treat seed with Rhizobium + PSB + Trichoderma before sowing.", "पेरणीपूर्वी रायझोबियम + पीएसबी + ट्रायकोडर्मा बीजप्रक्रिया करा.", "बुवाई से पहले राइजोबियम और ट्राइकोडर्मा से बीज उपचार करें।", "CRITICAL"),
            (20, "First Interculture & Weeding", "पहिली कोळपणी व खुरपणी", "पहली निराई-गुड़ाई", "Keep field weed-free during 20-35 DAS critical window.", "२०-३५ दिवसांत तण नियंत्रण करा.", "20-35 दिनों के बीच खेत को खरपतवार मुक्त रखें।", "CRITICAL"),
            (35, "Whitefly / Yellow Mosaic Scouting", "पिवळा मोझॅक व पांढरी माशी तपासणी", "पीला मोजेक निगरानी", "Install 8-10 yellow sticky traps/acre; rogue infected plants.", "एकरी ८-१० पिवळे चिकट सापळे लावा.", "प्रति एकड़ 8-10 पीले चिपचिपे जाल लगाएं।", "STANDARD"),
            (55, "Flowering & Pod-Initiation Irrigation", "फुलोरा व शेंगा धरण्याची अवस्था", "फूल और फली अवस्था", "Give protective irrigation if monsoon dry spell exceeds 12 days.", "पावसाचा खंड पडल्यास संरक्षित सिंचन द्या.", "सूखे की स्थिति में संरक्षित सिंचाई दें।", "CRITICAL"),
            (95, "Physiological Maturity Check", "काढणी पूर्व तपासणी", "कटाई पूर्व जांच", "Check 95% golden-brown pods and prepare tarpaulin/threshing floor.", "९५% शेंगा वाळल्याची खात्री करून मळणीची तयारी करा.", "95% फलियां पकने पर कटाई की तैयारी करें।", "STANDARD"),
        ],
    ),
    "cotton": (
        160,
        [
            (0, "Basal NPK & Sowing", "पेरणी व मूलभूत खत मात्रा", "बुवाई और आधार खाद", "Apply basal P & K + 20% N; maintain recommended spacing.", "पेरणीसोबत स्फुरद, पालाश व २०% नत्र द्या.", "बुवाई के साथ आधार खाद डालें।", "CRITICAL"),
            (30, "1st Top Dressing & Sucking Pest Watch", "पहिली खत मात्रा व रसशोषक कीड तपासणी", "पहली टॉप ड्रेसिंग", "Top-dress 40% N; scout aphids, jassids, and thrips.", "४०% नत्र खत द्या व मावा-तुडतुडे तपासा.", "40% नाइट्रोजन दें और रस चूसने वाले कीट जांचें।", "STANDARD"),
            (45, "Pheromone Traps for Pink Bollworm", "गुलाबी बोंडअळीसाठी कामगंध सापळे", "गुलाबी सुंडी फेरोमोन जाल", "Install 5 pheromone traps/acre; destroy rosetted flowers.", "एकरी ५ कामगंध सापळे लावा व रोसेट फुले नष्ट करा.", "प्रति एकड़ 5 फेरोमोन जाल लगाएं।", "CRITICAL"),
            (75, "Peak Boll Development & 2nd Split", "बोंड वाढीचा काळ व दुसरी खत मात्रा", "टिंडा विकास अवस्था", "Apply final 40% N + foliar 19:19:19 if canopy vigor is low.", "शेवटची ४०% नत्र मात्रा द्या.", "शेष 40% नाइट्रोजन की खुराक दें।", "STANDARD"),
            (135, "First Dry Boll Picking", "पहिली कापूस वेचणी", "पहली कपास चुनाई", "Pick clean dry bolls after morning dew dries.", "दव सुकल्यानंतर कोरड्या बोंडांची वेचणी करा.", "ओस सूखने के बाद सूखे टिंडों की चुनाई करें।", "CRITICAL"),
        ],
    ),
    "onion": (
        120,
        [
            (0, "Transplanting & Root Dip", "रोपांची पुनर्लागवड व मुळे प्रक्रिया", "रोपाई और जड़ उपचार", "Dip seedling roots in Trichoderma/Carbendazim before transplanting.", "पुनर्लागवडीपूर्वी रोपांची मुळे प्रक्रिया करा.", "रोपाई से पहले पौधों की जड़ों का उपचार करें।", "CRITICAL"),
            (30, "Vegetative Split Urea + Blotch Watch", "वाढीची खत मात्रा व करपा तपासणी", "वानस्पतिक खाद और धब्बा निगरानी", "Apply 30 DAS nitrogen split; spray preventive bio-control with sticker.", "३० दिवसांनी नत्र मात्रा द्या व प्रतिबंधक फवारणीत स्टिकर वापरा.", "30 दिन पर नाइट्रोजन दें और छिड़काव में स्टिकर मिलाएं।", "STANDARD"),
            (60, "Bulb Initiation & Potash Support", "कांदा कंद पोसण्याची अवस्था", "कंद विकास अवस्था", "Ensure uniform drip moisture; avoid excess late nitrogen.", "एकसमान ओलावा राखा; उशिरा जास्त नत्र देऊ नका.", "समान नमी बनाए रखें; देर से अधिक यूरिया न दें।", "CRITICAL"),
            (105, "Irrigation Cutoff (Pre-Harvest)", "काढणीपूर्वी पाणी बंद करणे", "कटाई से पहले सिंचाई बंद", "Stop irrigation 15 days before lifting to improve storage shelf-life.", "साठवण क्षमता टिकवण्यासाठी काढणीपूर्वी १५ दिवस पाणी बंद करा.", "भंडारण क्षमता के लिए 15 दिन पहले सिंचाई बंद करें।", "CRITICAL"),
            (120, "Neck Fall Lifting & Shade Curing", "पात वाकल्यावर काढणी व क्युअरिंग", "कंद खुदाई और सुखाना", "Lift bulbs and shade-cure for 5-7 days before storage/sale.", "काढणीनंतर ५-७ दिवस सावलीत सुकवून प्रतवारी करा.", "खुदाई के बाद 5-7 दिन छाया में सुखाएं।", "STANDARD"),
        ],
    ),
}


def build_crop_calendar(crop: str, sowing_date: date) -> CropCalendarResponse:
    c_low = crop.strip().lower()
    key = "soybean"
    for k in CROP_SCHEDULES:
        if k in c_low:
            key = k
            break
    duration, raw_stages = CROP_SCHEDULES[key]
    stages = [
        CropCalendarStage(
            days_after_sowing=das,
            scheduled_date=(sowing_date + timedelta(days=das)).isoformat(),
            stage_name=en_n,
            stage_name_mr=mr_n,
            stage_name_hi=hi_n,
            action_summary=en_a,
            action_summary_mr=mr_a,
            action_summary_hi=hi_a,
            priority=prio,
        )
        for das, en_n, mr_n, hi_n, en_a, mr_a, hi_a, prio in raw_stages
    ]
    return CropCalendarResponse(
        crop=key.title(),
        sowing_date=sowing_date.isoformat(),
        expected_harvest_date=(sowing_date + timedelta(days=duration)).isoformat(),
        duration_days=duration,
        stages=stages,
        source_citation="MPKV Rahuri & ICAR Crop Calendar Package of Practices",
    )

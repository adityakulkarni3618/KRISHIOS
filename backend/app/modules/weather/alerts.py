"""Structured weather-based farming alert generator and subscription schemas."""
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.core.provenance import Provenance
from app.modules.weather.adapter import WeatherAdvisoryResponse


class FarmingWeatherAlert(BaseModel):
    alert_code: str
    severity: Literal["CRITICAL", "WARNING", "WATCH", "SAFE"]
    title: str
    title_mr: str
    title_hi: str
    action: str
    action_mr: str
    action_hi: str
    metric_observed: str


class WeatherAlertsResponse(BaseModel):
    district: str
    crop_name: str
    alerts: list[FarmingWeatherAlert]
    source: str
    fetched_at: str
    provenance: Provenance
    is_available: bool = True
    error_message: str | None = None


class AlertSubscriptionCreate(BaseModel):
    farm_id: int | None = None
    district: str = Field(min_length=2, max_length=80)
    crop_name: str = Field(default="General", max_length=80)
    rain_threshold_mm: float = Field(default=10.0, ge=0, le=500)
    heat_threshold_c: float = Field(default=38.0, ge=25, le=55)
    wind_threshold_kmh: float = Field(default=15.0, ge=5, le=120)
    humidity_fungal_pct: float = Field(default=80.0, ge=40, le=100)


class AlertSubscriptionOut(BaseModel):
    id: int
    user_id: int
    farm_id: int | None = None
    district: str
    crop_name: str
    rain_threshold_mm: float
    heat_threshold_c: float
    wind_threshold_kmh: float
    humidity_fungal_pct: float
    is_active: bool
    created_at: datetime
    live_alerts: WeatherAlertsResponse | None = None
    model_config = {"from_attributes": True}


def evaluate_weather_alerts(
    weather: WeatherAdvisoryResponse,
    district: str,
    crop_name: str = "General",
    rain_threshold_mm: float = 10.0,
    heat_threshold_c: float = 38.0,
    wind_threshold_kmh: float = 15.0,
    humidity_fungal_pct: float = 80.0,
) -> WeatherAlertsResponse:
    """Convert live Open-Meteo telemetry into severity-tagged multilingual farming alerts."""
    if not weather.is_available or weather.provenance == Provenance.UNAVAILABLE:
        return WeatherAlertsResponse(
            district=district,
            crop_name=crop_name,
            alerts=[],
            source=weather.source,
            fetched_at=weather.fetched_at,
            provenance=Provenance.UNAVAILABLE,
            is_available=False,
            error_message=weather.error_message or "Weather upstream unavailable",
        )

    alerts: list[FarmingWeatherAlert] = []
    temp = weather.temperature
    rh = weather.relative_humidity
    wind = weather.wind_speed
    precip = weather.precipitation or 0.0
    max_48h_rain = max((d.precipitation_sum for d in weather.daily_forecast[:2]), default=0.0)

    if wind is not None and wind > wind_threshold_kmh:
        alerts.append(
            FarmingWeatherAlert(
                alert_code="HIGH_WIND_SPRAY_HOLD",
                severity="WARNING",
                title="High Wind: Suspend Foliar Spraying",
                title_mr="जोरदार वारा: फवारणी पुढे ढकला",
                title_hi="तेज हवा: छिड़काव स्थगित करें",
                action=f"Wind is {wind} km/h (>{wind_threshold_kmh} km/h). Avoid pesticide/herbicide spraying to prevent drift loss on {crop_name}.",
                action_mr=f"वाऱ्याचा वेग {wind} किमी/तास आहे. {crop_name} वर फवारणी करणे टाळा जेणेकरून औषध वाया जाणार नाही.",
                action_hi=f"हवा की गति {wind} किमी/घंटा है। {crop_name} पर छिड़काव टालें।",
                metric_observed=f"{wind} km/h",
            )
        )

    if precip >= rain_threshold_mm or max_48h_rain >= rain_threshold_mm:
        is_crit = max(precip, max_48h_rain) >= rain_threshold_mm * 2.5
        alerts.append(
            FarmingWeatherAlert(
                alert_code="HEAVY_RAIN_DRAINAGE",
                severity="CRITICAL" if is_crit else "WARNING",
                title="Heavy Rain & Drainage Alert",
                title_mr="मुसळधार पाऊस व निचरा सतर्कता",
                title_hi="भारी बारिश और जल निकासी चेतावनी",
                action=f"Expected 48h rainfall up to {max(precip, max_48h_rain):.1f} mm. Clear field drainage channels and postpone fertilizer top-dressing.",
                action_mr=f"पुढील ४८ तासांत {max(precip, max_48h_rain):.1f} मिमी पावसाची शक्यता आहे. शेतातील पाण्याचा निचरा मोकळा ठेवा व खत देणे पुढे ढकला.",
                action_hi=f"अगले 48 घंटों में {max(precip, max_48h_rain):.1f} मिमी बारिश संभव है। जल निकासी साफ रखें और खाद डालना टालें।",
                metric_observed=f"{max(precip, max_48h_rain):.1f} mm",
            )
        )

    if temp is not None and temp >= heat_threshold_c:
        alerts.append(
            FarmingWeatherAlert(
                alert_code="HEAT_STRESS_IRRIGATION",
                severity="CRITICAL" if temp >= heat_threshold_c + 3.0 else "WARNING",
                title="Heatwave / Crop Moisture Stress",
                title_mr="उष्णतेची लाट व ओलावा ताण इशारा",
                title_hi="लू और नमी तनाव चेतावनी",
                action=f"Temperature is {temp:.1f}°C. Schedule light drip irrigation early morning or after 5 PM; avoid midday spraying.",
                action_mr=f"तापमान {temp:.1f}°C आहे. सकाळी लवकर किंवा संध्याकाळी ५ नंतर हलके सिंचन करा; दुपारी फवारणी टाळा.",
                action_hi=f"तापमान {temp:.1f}°C है। सुबह जल्दी या शाम 5 बजे के बाद हल्की सिंचाई करें।",
                metric_observed=f"{temp:.1f}°C",
            )
        )
    elif temp is not None and temp <= 10.0:
        alerts.append(
            FarmingWeatherAlert(
                alert_code="COLD_STRESS_PROTECT",
                severity="WARNING",
                title="Low Temperature / Cold Stress Alert",
                title_mr="थंडीचा ताण इशारा (<१०°C)",
                title_hi="शीत लहर चेतावनी (<10°C)",
                action=f"Temperature dropped to {temp:.1f}°C. Give light evening irrigation or smoke/mulch sensitive {crop_name} plots.",
                action_mr=f"तापमान {temp:.1f}°C पर्यंत घसरले आहे. संवेदनशील {crop_name} पिकासाठी सायंकाळी हलके पाणी द्या.",
                action_hi=f"तापमान {temp:.1f}°C तक गिर गया है। संवेदनशील {crop_name} फसल में शाम को हल्की सिंचाई करें।",
                metric_observed=f"{temp:.1f}°C",
            )
        )

    if rh is not None and rh >= humidity_fungal_pct and temp is not None and 18.0 <= temp <= 32.0:
        alerts.append(
            FarmingWeatherAlert(
                alert_code="FUNGAL_BLIGHT_WATCH",
                severity="WATCH",
                title="Humid Fungal / Blight Scouting Watch",
                title_mr="उच्च आर्द्रता: बुरशीजन्य रोगाची शक्यता",
                title_hi="उच्च आर्द्रता: फफूंद रोग निगरानी",
                action=f"Humidity is {rh:.0f}% at {temp:.1f}°C—favorable for blight, purple blotch, and mildew. Scout lower leaves of {crop_name}.",
                action_mr=f"आर्द्रता {rh:.0f}% व तापमान {temp:.1f}°C असल्याने करपा व भुरी रोगाचा धोका आहे. {crop_name} च्या पानांची तपासणी करा.",
                action_hi=f"आर्द्रता {rh:.0f}% और तापमान {temp:.1f}°C है। {crop_name} की निचली पत्तियों की जांच करें।",
                metric_observed=f"{rh:.0f}% RH",
            )
        )

    if not alerts:
        alerts.append(
            FarmingWeatherAlert(
                alert_code="FAVORABLE_WINDOW",
                severity="SAFE",
                title="Favorable Field Operations Window",
                title_mr="शेतीकामांसाठी व फवारणीसाठी अनुकूल हवामान",
                title_hi="खेती और छिड़काव के लिए अनुकूल मौसम",
                action=f"Current conditions in {district} are within safe thresholds for {crop_name} field work and scheduled spraying.",
                action_mr=f"{district} मध्ये हवामान अनुकूल आहे. {crop_name} साठी नियोजित शेतीकामे व फवारणी करता येईल.",
                action_hi=f"{district} में मौसम अनुकूल है। {crop_name} के लिए नियमित कृषि कार्य कर सकते हैं।",
                metric_observed=f"{temp:.1f}°C / {wind} km/h" if temp is not None and wind is not None else "Normal",
            )
        )

    return WeatherAlertsResponse(
        district=district,
        crop_name=crop_name,
        alerts=alerts,
        source=weather.source,
        fetched_at=weather.fetched_at,
        provenance=weather.provenance,
        is_available=True,
    )

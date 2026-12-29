"""Cold storage, ripening chambers, and district soil/water testing labs directory."""
from typing import Optional

from pydantic import BaseModel

from app.core.provenance import Provenance


class ColdStorageFacility(BaseModel):
    id: str
    name: str
    district: str
    facility_type: str  # "Cold Storage" | "Banana/Fruit Ripening" | "Onion Chawl"
    capacity_mt: int
    commodities_supported: list[str]
    tariff_inr_per_qtl_month: float
    contact_phone: str
    last_verified: str = "2026-12-25"
    provenance: Provenance = Provenance.CURATED_REFERENCE
    source_citation: str


class SoilWaterLabItem(BaseModel):
    id: str
    lab_name: str
    district: str
    services: list[str]
    govt_subsidized: bool
    contact_phone: str
    last_verified: str = "2026-12-25"
    provenance: Provenance = Provenance.CURATED_REFERENCE
    source_citation: str


COLD_STORAGES: list[ColdStorageFacility] = [
    ColdStorageFacility(
        id="cs-nsk-01",
        name="Lasalgaon Agro Cold & Onion Chawl Cluster",
        district="Nashik",
        facility_type="Cold Storage & Curing",
        capacity_mt=4500,
        commodities_supported=["Onion", "Grapes", "Pomegranate", "Tomato"],
        tariff_inr_per_qtl_month=110.0,
        contact_phone="02550-266120",
        source_citation="NCCD / Maharashtra State Horticulture Reference Directory",
    ),
    ColdStorageFacility(
        id="cs-pun-01",
        name="Baramati Multi-Chamber Cold & Ripening Hub",
        district="Pune",
        facility_type="Cold Storage & Ripening",
        capacity_mt=3200,
        commodities_supported=["Tomato", "Banana", "Pomegranate", "Vegetables"],
        tariff_inr_per_qtl_month=135.0,
        contact_phone="02112-243210",
        source_citation="NCCD / Maharashtra State Horticulture Reference Directory",
    ),
    ColdStorageFacility(
        id="cs-nag-01",
        name="Kalmeshwar Citrus Cold Chain Facility",
        district="Nagpur",
        facility_type="Citrus Cold Storage",
        capacity_mt=5000,
        commodities_supported=["Nagpur Orange", "Chillies", "Turmeric"],
        tariff_inr_per_qtl_month=120.0,
        contact_phone="07118-271450",
        source_citation="NCCD / Maharashtra State Horticulture Reference Directory",
    ),
]

SOIL_WATER_LABS: list[SoilWaterLabItem] = [
    SoilWaterLabItem(
        id="lab-nsk-01",
        lab_name="KVK & District Soil Testing Laboratory, Nashik",
        district="Nashik",
        services=["12-Parameter Soil Health Card", "Irrigation Water EC & SAR"],
        govt_subsidized=True,
        contact_phone="0253-2311045",
        source_citation="Department of Agriculture Maharashtra & soilhealth.dac.gov.in",
    ),
    SoilWaterLabItem(
        id="lab-pun-01",
        lab_name="MPKV / District Soil & Water Testing Lab, Pune",
        district="Pune",
        services=["NPK + Micronutrients (Zn, Fe, B)", "Water Salinity Test"],
        govt_subsidized=True,
        contact_phone="020-25537024",
        source_citation="Department of Agriculture Maharashtra & soilhealth.dac.gov.in",
    ),
    SoilWaterLabItem(
        id="lab-lat-01",
        lab_name="District Soil Survey & Testing Lab, Latur",
        district="Latur",
        services=["Soil pH, OC, NPK", "Borewell Water Suitability"],
        govt_subsidized=True,
        contact_phone="02382-242190",
        source_citation="Department of Agriculture Maharashtra & soilhealth.dac.gov.in",
    ),
]


def list_cold_storages(district: Optional[str] = None) -> list[ColdStorageFacility]:
    if not district:
        return COLD_STORAGES
    matched = [c for c in COLD_STORAGES if district.strip().lower() in c.district.lower()]
    return matched if matched else COLD_STORAGES


def list_soil_water_labs(district: Optional[str] = None) -> list[SoilWaterLabItem]:
    if not district:
        return SOIL_WATER_LABS
    matched = [l for l in SOIL_WATER_LABS if district.strip().lower() in l.district.lower()]
    return matched if matched else SOIL_WATER_LABS

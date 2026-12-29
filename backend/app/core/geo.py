"""Shared Maharashtra district coordinates and distance utilities."""
import math

MAHARASHTRA_DISTRICT_COORDS: dict[str, tuple[float, float]] = {
    "pune": (18.5204, 73.8567),
    "nashik": (19.9975, 73.7898),
    "nagpur": (21.1458, 79.0882),
    "chhatrapati sambhajinagar": (19.8762, 75.3433),
    "aurangabad": (19.8762, 75.3433),
    "solapur": (17.6599, 75.9064),
    "kolhapur": (16.7050, 74.2433),
    "amravati": (20.9374, 77.7796),
    "jalgaon": (21.0077, 75.5626),
    "ahmednagar": (19.0952, 74.7496),
    "satara": (17.6805, 73.9997),
    "nanded": (19.1383, 77.3210),
    "sangli": (16.8524, 74.5815),
    "latur": (18.4088, 76.5604),
    "parbhani": (19.2644, 76.7767),
    "osmanabad": (18.1856, 76.0419),
    "dharashiv": (18.1856, 76.0419),
    "akola": (20.7002, 77.0082),
    "yavatmal": (20.3888, 78.1204),
    "washim": (20.1095, 77.1350),
    "wardha": (20.7453, 78.6022),
    "chandrapur": (19.9615, 79.2961),
    "gadchiroli": (20.1849, 79.9948),
    "gondia": (21.4602, 80.1961),
    "bhandara": (21.1714, 79.6548),
    "beed": (18.9891, 75.7601),
    "jalna": (19.8347, 75.8816),
    "hingoli": (19.7173, 77.1486),
    "dhule": (20.9042, 74.7749),
    "nandurbar": (21.3694, 74.2403),
    "buldhana": (20.5312, 76.1848),
    "ratnagiri": (16.9902, 73.3120),
    "sindhudurg": (16.1264, 73.7042),
    "raigad": (18.5158, 73.1822),
    "thane": (19.2183, 72.9781),
    "palghar": (19.6967, 72.7699),
}


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Compute great-circle distance in kilometers between two lat/lon pairs."""
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return r * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def estimate_road_distance_km(origin_district: str, dest_district: str) -> float | None:
    """Estimate road distance between two Maharashtra districts (Haversine * 1.25)."""
    o = MAHARASHTRA_DISTRICT_COORDS.get(origin_district.strip().lower())
    d = MAHARASHTRA_DISTRICT_COORDS.get(dest_district.strip().lower())
    if not o or not d:
        return None
    if origin_district.strip().lower() == dest_district.strip().lower():
        return 18.0  # Typical intra-district APMC trip estimate
    return round(haversine_km(o[0], o[1], d[0], d[1]) * 1.25, 1)

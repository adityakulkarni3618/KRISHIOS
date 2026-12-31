"""Tests for Image-Based Crop Disease Visual Screening & Pesticide Safety Guide (Slice D)."""
import base64
import struct
import zlib


def _make_solid_png(width: int, height: int, rgb: tuple[int, int, int]) -> bytes:
    """Create a valid 8-bit RGB PNG in memory using only stdlib zlib/struct."""
    r, g, b = rgb
    raw_rows = b"".join(b"\x00" + bytes([r, g, b]) * width for _ in range(height))
    compressed = zlib.compress(raw_rows)

    def chunk(ctype: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(ctype + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + ctype + data + struct.pack(">I", crc)

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", compressed)
        + chunk(b"IEND", b"")
    )


def test_diagnose_image_multipart_yellow_leaf(client):
    yellow_png = _make_solid_png(24, 24, (220, 205, 45))
    r = client.post(
        "/disease/diagnose-image",
        files={"file": ("leaf.png", yellow_png, "image/png")},
        data={"crop": "Soybean", "symptom_description": "yellow mosaic patches"},
    )
    assert r.status_code == 200
    data = r.json()
    assert data["analysis_method"] == "deterministic_colorimetric_heuristic"
    assert data["provenance"] == "ESTIMATED"
    assert data["requires_kvk_confirmation"] is True
    assert data["visual_metrics"]["width"] == 24
    assert data["visual_metrics"]["chlorosis_yellow_pct"] > 90.0
    assert data["primary_match"]["id"] == "soybean-yellow-mosaic"
    assert len(data["top_candidates"]) == 3


def test_diagnose_image_json_purple_blotch(client):
    purple_png = _make_solid_png(16, 16, (125, 65, 130))
    b64 = base64.b64encode(purple_png).decode("ascii")
    r = client.post(
        "/disease/diagnose-image-json",
        json={"crop": "Onion", "image_base64": f"data:image/png;base64,{b64}"},
    )
    assert r.status_code == 200
    data = r.json()
    assert data["visual_metrics"]["purple_dark_spot_pct"] > 90.0
    assert data["primary_match"]["id"] == "onion-purple-blotch"


def test_legacy_diagnose_uses_image_base64_when_supplied(client):
    purple_png = _make_solid_png(16, 16, (125, 65, 130))
    b64 = base64.b64encode(purple_png).decode("ascii")
    r = client.post("/disease/diagnose", json={"image_base64": b64})
    assert r.status_code == 200
    assert r.json()["id"] == "onion-purple-blotch"


def test_pesticide_safety_guide_endpoint(client):
    r = client.get("/disease/pesticides?crop=Tomato")
    assert r.status_code == 200
    items = r.json()
    assert len(items) == 2  # organic + chemical
    assert all(i["provenance"] == "CURATED_REFERENCE" for i in items)
    assert any(i["pre_harvest_interval_days"] > 0 for i in items)


def test_external_vision_api_hook_and_fallback(client, monkeypatch):
    from app.core.config import settings
    import httpx

    png = _make_solid_png(16, 16, (40, 140, 40))

    class _FakeResp:
        def raise_for_status(self):
            return None

        def json(self):
            return {
                "choices": [
                    {
                        "message": {
                            "content": '{"disease_id": "tomato-early-blight", "confidence_pct": 88.5, "reason": "Concentric target lesions"}'
                        }
                    }
                ]
            }

    class _FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def post(self, *args, **kwargs):
            return _FakeResp()

    monkeypatch.setattr(settings, "vision_api_key", "test-key")
    monkeypatch.setattr(settings, "vision_api_url", "https://vision.example.local/v1/chat/completions")
    monkeypatch.setattr(httpx, "Client", _FakeClient)

    r = client.post(
        "/disease/diagnose-image",
        files={"file": ("leaf.png", png, "image/png")},
        data={"crop": "Tomato"},
    )
    assert r.status_code == 200
    data = r.json()
    assert data["analysis_method"] == "external_vision_api"
    assert data["primary_match"]["id"] == "tomato-early-blight"
    assert data["top_candidates"][0]["match_score_pct"] == 88.5

    # Fallback on upstream error
    class _BrokenClient(_FakeClient):
        def post(self, *args, **kwargs):
            raise httpx.ConnectError("upstream down")

    monkeypatch.setattr(httpx, "Client", _BrokenClient)
    r2 = client.post(
        "/disease/diagnose-image",
        files={"file": ("leaf.png", png, "image/png")},
        data={"crop": "Tomato"},
    )
    assert r2.status_code == 200
    assert r2.json()["analysis_method"] == "deterministic_colorimetric_heuristic"

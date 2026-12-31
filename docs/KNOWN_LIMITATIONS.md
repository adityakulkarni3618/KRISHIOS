# Known Limitations & Honest Boundaries

1. **Authentication Token Storage:** Frontend stores the Bearer JWT session in `localStorage` (`krishios_auth`) for offline-first usability; HTTP-only cookie rotation and password reset emails remain scoped for future hardening.
2. **External Data Dependencies:** Live weather uses Open-Meteo; Agmarknet APMC live rates and optional Cloud Vision LLM calls activate only when `DATA_GOV_IN_API_KEY` or `VISION_API_KEY` / `VISION_API_URL` are configured, falling back to curated reference rates and deterministic colorimetric pixel heuristics otherwise.
3. **Rule-Based Problem Mapping & Agronomic Formulas:** `mapping/engine.py` uses transparent keyword classification and human-review flags (`needs_human_review = True`); crop recommendation, fertilizer RDF split schedules, and yield estimates use deterministic ICAR/MPKV formulas rather than trained satellite/deep-learning models.
4. **Simulated Scenario Endpoints:** `DEMO_MODE`-gated market forecast trend (`I2`), illustrative canopy NDVI curve (`M`), 7D buyer demand momentum, and omnichannel SMS/IVR gateway (`U3`) are labeled `SIMULATED` and are not production financial/telecom feeds.
5. **Coarse Geospatial & Seed Checks:** Farm latitude/longitude validation uses a coarse India bounding box (`lat 6.0..38.0`, `lon 68.0..98.0`), and seed lot checks validate syntax format rather than physical lab germination.
6. **Hardware Telemetry Auth:** IoT devices authenticate via per-device `X-Device-Key` HTTP webhooks (`/iot/readings`) rather than a long-lived MQTT broker daemon.

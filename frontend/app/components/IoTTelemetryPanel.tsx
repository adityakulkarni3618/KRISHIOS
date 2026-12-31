"use client";

import React, { useEffect, useState } from "react";
import { AuthSession } from "./AuthSessionBar";

interface IoTAlert {
  code: string;
  severity: "CRITICAL" | "WARNING" | "WATCH" | "SAFE";
  message: string;
  message_mr: string;
  message_hi: string;
}

interface IoTReading {
  id: number;
  soil_moisture_pct: number | null;
  soil_temp_c: number | null;
  ec_ds_m: number | null;
  tank_level_pct: number | null;
  pump_running: boolean | null;
  battery_pct: number | null;
  recorded_at: string;
}

interface IoTDevice {
  id: number;
  device_uid: string;
  name: string;
  sensor_type: string;
  district: string;
  latest_reading: IoTReading | null;
  alerts: IoTAlert[];
}

interface Props {
  apiUrl: string;
  lang: string;
  district: string;
  session: AuthSession | null;
}

export default function IoTTelemetryPanel({ apiUrl, lang, district, session }: Props) {
  const tr = (en: string, mr: string, hi: string) => (lang === "mr" ? mr : lang === "hi" ? hi : en);
  const [devices, setDevices] = useState<IoTDevice[]>([]);
  const [deviceUid, setDeviceUid] = useState("NSK-SOIL-NODE-01");
  const [deviceName, setDeviceName] = useState("Main Drip Zone Sensor");
  const [sensorType, setSensorType] = useState("soil_moisture");
  const [moistureInput, setMoistureInput] = useState("22");
  const [ecInput, setEcInput] = useState("1.4");
  const [newApiKey, setNewApiKey] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const loadDevices = async () => {
    if (!session) {
      setDevices([]);
      return;
    }
    try {
      const res = await fetch(`${apiUrl}/iot/devices`, {
        headers: { Authorization: `Bearer ${session.token}` },
      });
      if (res.ok) setDevices(await res.json());
    } catch {}
  };

  useEffect(() => {
    loadDevices();
  }, [apiUrl, session?.token]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setMsg(null);
    const res = await fetch(`${apiUrl}/iot/devices`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
      body: JSON.stringify({
        device_uid: deviceUid,
        name: deviceName,
        sensor_type: sensorType,
        district,
      }),
    });
    if (res.ok) {
      const created = await res.json();
      setNewApiKey(created.device_api_key);
      setMsg(tr("IoT sensor registered. Save your device API key below.", "IoT सेन्सर नोंदवले गेले. खालील API की जतन करा.", "IoT सेंसर पंजीकृत हुआ। नीचे दी गई API कुंजी सहेजें।"));
      await loadDevices();
    } else {
      const err = await res.json().catch(() => ({}));
      setMsg(`⚠️ ${err.detail || "Registration failed"}`);
    }
  };

  const handlePostReading = async (uid: string) => {
    if (!session) return;
    const res = await fetch(`${apiUrl}/iot/readings`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
      body: JSON.stringify({
        device_uid: uid,
        soil_moisture_pct: parseFloat(moistureInput) || 25,
        ec_ds_m: parseFloat(ecInput) || 1.2,
        tank_level_pct: 60,
        pump_running: (parseFloat(moistureInput) || 25) < 25,
        battery_pct: 88,
      }),
    });
    if (res.ok) {
      setMsg(tr("Sensor reading recorded & evaluated.", "सेन्सर डेटा नोंदवला गेला.", "सेंसर रीडिंग दर्ज हुई।"));
      await loadDevices();
    }
  };

  return (
    <div style={{ marginTop: 24, paddingTop: 20, borderTop: "1px solid var(--border-card)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
        <div>
          <h4 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: "var(--accent-lime)" }}>
            {tr("IoT Field Sensor & Drip Pump Telemetry", "IoT माती ओलावा सेन्सर व पंप नियंत्रण", "IoT खेत सेंसर एवं ड्रिप पंप टेलीमेट्री")}
          </h4>
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
            {tr("Connect ESP32/LoRa soil moisture & tank sensors via X-Device-Key webhook.", "ESP32/LoRa माती ओलावा व टाकी सेन्सर जोडा.", "X-Device-Key वेबहुक द्वारा मिट्टी नमी और टैंक सेंसर जोड़ें।")}
          </div>
        </div>
        <span className="prov-badge live">USER PROVIDED TELEMETRY</span>
      </div>

      {!session ? (
        <div style={{ padding: 14, borderRadius: 10, border: "1px dashed var(--border-card)", fontSize: 12, color: "var(--text-secondary)" }}>
          {tr("Sign in above to register a field sensor node and inspect moisture/pump alerts.", "सेन्सर नोड जोडण्यासाठी वर लॉगिन करा.", "सेंसर नोड पंजीकृत करने के लिए ऊपर साइन इन करें।")}
        </div>
      ) : (
        <>
          <form onSubmit={handleRegister} className="responsive-2col-grid" style={{ gap: 10, marginBottom: 14, alignItems: "end" }}>
            <div><label className="input-label">Device UID</label><input className="modern-input" value={deviceUid} onChange={(e) => setDeviceUid(e.target.value)} required /></div>
            <div><label className="input-label">Node Name</label><input className="modern-input" value={deviceName} onChange={(e) => setDeviceName(e.target.value)} required /></div>
            <div>
              <label className="input-label">Sensor Type</label>
              <select className="modern-select" value={sensorType} onChange={(e) => setSensorType(e.target.value)}>
                <option value="soil_moisture">Soil Moisture</option>
                <option value="pump_controller">Pump Controller</option>
                <option value="water_tank">Water Tank</option>
                <option value="weather_station">Weather Station</option>
              </select>
            </div>
            <button type="submit" className="btn-lime-pill" style={{ padding: "9px 14px" }}>+ Register Sensor</button>
          </form>

          {msg && <div style={{ fontSize: 12, color: "var(--accent-lime)", marginBottom: 8 }}>{msg}</div>}
          {newApiKey && (
            <div style={{ padding: 10, borderRadius: 8, background: "rgba(34,197,94,0.12)", border: "1px solid #4ade80", fontSize: 12, marginBottom: 12, wordBreak: "break-all" }}>
              <strong>X-Device-Key:</strong> <code>{newApiKey}</code>
            </div>
          )}

          {devices.length > 0 && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))", gap: 12 }}>
              {devices.map((d) => (
                <div key={d.id} style={{ padding: 14, borderRadius: 10, background: "var(--bg-card-subtle)", border: "1px solid var(--border-card)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--accent-lime)", fontWeight: 700 }}>
                    <span>{d.device_uid}</span>
                    <span>{d.sensor_type.toUpperCase()}</span>
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 800, marginTop: 4 }}>{d.name}</div>
                  {d.latest_reading ? (
                    <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 6 }}>
                      Moisture: <strong>{d.latest_reading.soil_moisture_pct ?? "—"}%</strong> · EC: <strong>{d.latest_reading.ec_ds_m ?? "—"} dS/m</strong> · Pump: <strong>{d.latest_reading.pump_running ? "ON" : "OFF"}</strong>
                    </div>
                  ) : (
                    <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 6 }}>No reading posted yet.</div>
                  )}
                  <div style={{ marginTop: 8 }}>
                    {d.alerts.map((a, idx) => (
                      <div key={idx} style={{ fontSize: 11, color: a.severity === "CRITICAL" ? "#fca5a5" : a.severity === "WARNING" ? "#fde68a" : "#86efac" }}>
                        [{a.severity}] {lang === "mr" ? a.message_mr : lang === "hi" ? a.message_hi : a.message}
                      </div>
                    ))}
                  </div>
                  <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
                    <input type="number" step="1" className="modern-input" style={{ width: 90, minHeight: 34 }} value={moistureInput} onChange={(e) => setMoistureInput(e.target.value)} title="Moisture %" />
                    <input type="number" step="0.1" className="modern-input" style={{ width: 80, minHeight: 34 }} value={ecInput} onChange={(e) => setEcInput(e.target.value)} title="EC dS/m" />
                    <button type="button" onClick={() => handlePostReading(d.device_uid)} className="btn-lime-pill" style={{ padding: "5px 10px", fontSize: 11 }}>
                      Send Reading
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

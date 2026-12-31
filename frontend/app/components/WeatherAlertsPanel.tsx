"use client";

import React, { useEffect, useState } from "react";
import { AuthSession } from "./AuthSessionBar";

interface FarmingWeatherAlert {
  alert_code: string;
  severity: "CRITICAL" | "WARNING" | "WATCH" | "SAFE";
  title: string;
  title_mr: string;
  title_hi: string;
  action: string;
  action_mr: string;
  action_hi: string;
  metric_observed: string;
}

interface WeatherAlertsResponse {
  district: string;
  crop_name: string;
  alerts: FarmingWeatherAlert[];
  provenance: string;
  is_available: boolean;
}

interface AlertSub {
  id: number;
  district: string;
  crop_name: string;
  rain_threshold_mm: number;
  heat_threshold_c: number;
  wind_threshold_kmh: number;
  live_alerts?: WeatherAlertsResponse | null;
}

interface WeatherAlertsPanelProps {
  apiUrl: string;
  lang: string;
  district: string;
  session: AuthSession | null;
}

export default function WeatherAlertsPanel({ apiUrl, lang, district, session }: WeatherAlertsPanelProps) {
  const [crop, setCrop] = useState("Onion");
  const [alertsData, setAlertsData] = useState<WeatherAlertsResponse | null>(null);
  const [subs, setSubs] = useState<AlertSub[]>([]);
  const [subMsg, setSubMsg] = useState<string | null>(null);

  const tr = (en: string, mr: string, hi: string) => (lang === "mr" ? mr : lang === "hi" ? hi : en);

  const loadAlerts = async () => {
    try {
      const res = await fetch(`${apiUrl}/weather/alerts?district=${encodeURIComponent(district)}&crop=${encodeURIComponent(crop)}`);
      if (res.ok) setAlertsData(await res.json());
    } catch (e) {
      console.error("Weather alerts error:", e);
    }
  };

  const loadSubs = async () => {
    if (!session) {
      setSubs([]);
      return;
    }
    const res = await fetch(`${apiUrl}/weather/alert-subscriptions`, {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    if (res.ok) setSubs(await res.json());
  };

  useEffect(() => {
    loadAlerts();
  }, [apiUrl, district, crop]);

  useEffect(() => {
    loadSubs();
  }, [apiUrl, session?.token]);

  const handleSubscribe = async () => {
    if (!session) {
      setSubMsg(tr("Sign in above to save a farm weather alert rule.", "अलर्ट नियम जतन करण्यासाठी वर लॉगिन करा.", "अलर्ट सहेजने के लिए ऊपर साइन इन करें।"));
      return;
    }
    const res = await fetch(`${apiUrl}/weather/alert-subscriptions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
      body: JSON.stringify({ district, crop_name: crop }),
    });
    if (res.ok) {
      setSubMsg(tr("Alert rule saved for your farm!", "तुमच्या पिकासाठी हवामान अलर्ट जतन केला!", "आपकी फसल के लिए मौसम अलर्ट सहेजा गया!"));
      await loadSubs();
    }
  };

  const severityStyles: Record<string, { border: string; bg: string; color: string }> = {
    CRITICAL: { border: "#ef4444", bg: "rgba(239,68,68,0.12)", color: "#fca5a5" },
    WARNING: { border: "#f59e0b", bg: "rgba(245,158,11,0.12)", color: "#fde68a" },
    WATCH: { border: "#3b82f6", bg: "rgba(59,130,246,0.12)", color: "#93c5fd" },
    SAFE: { border: "#22c55e", bg: "rgba(34,197,94,0.10)", color: "#86efac" },
  };

  return (
    <div style={{ marginTop: 20, background: "var(--bg-card-subtle)", border: "1px solid var(--border-card)", borderRadius: "var(--radius-md)", padding: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
        <div>
          <h4 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: "var(--accent-lime)" }}>
            🚨 {tr(`Crop-Specific Weather Alerts (${district})`, `पीकनिहाय हवामान सतर्कता (${district})`, `फसल मौसम चेतावनी (${district})`)}
          </h4>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <select className="modern-select" style={{ width: 150 }} value={crop} onChange={(e) => setCrop(e.target.value)}>
            <option value="Onion">Onion (कांदा)</option>
            <option value="Cotton">Cotton (कापूस)</option>
            <option value="Soybean">Soybean (सोयाबीन)</option>
            <option value="Tomato">Tomato (टोमॅटो)</option>
            <option value="Grapes">Grapes (द्राक्षे)</option>
          </select>
          <button type="button" className="btn-lime-pill" style={{ padding: "7px 14px", fontSize: 12 }} onClick={handleSubscribe}>
            🔔 {tr("Save Alert Rule", "अलर्ट जतन करा", "अलर्ट सहेजें")}
          </button>
        </div>
      </div>

      {subMsg && <div style={{ fontSize: 12, color: "var(--accent-lime)", marginBottom: 10 }}>{subMsg}</div>}

      {alertsData && alertsData.is_available ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))", gap: 12 }}>
          {alertsData.alerts.map((al) => {
            const st = severityStyles[al.severity] || severityStyles.WATCH;
            return (
              <div key={al.alert_code} style={{ border: `1.5px solid ${st.border}`, background: st.bg, borderRadius: 10, padding: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 800, color: st.color, marginBottom: 6 }}>
                  <span>{al.severity}</span>
                  <span>{al.metric_observed}</span>
                </div>
                <div style={{ fontSize: 14, fontWeight: 800, color: "var(--text-primary)", marginBottom: 4 }}>
                  {lang === "mr" ? al.title_mr : lang === "hi" ? al.title_hi : al.title}
                </div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.5 }}>
                  {lang === "mr" ? al.action_mr : lang === "hi" ? al.action_hi : al.action}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div style={{ fontSize: 12, color: "#fca5a5" }}>
          ⚠️ {tr("Live weather alerts currently unavailable.", "थेट हवामान सतर्कता सध्या उपलब्ध नाही.", "लाइव मौसम अलर्ट अभी उपलब्ध नहीं है।")}
        </div>
      )}

      {subs.length > 0 && (
        <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid rgba(255,255,255,0.08)", fontSize: 12, color: "var(--text-secondary)" }}>
          <strong>{tr("Saved Alert Subscriptions:", "जतन केलेले अलर्ट नियम:", "सहेजे गए अलर्ट:")}</strong>{" "}
          {subs.map((s) => `${s.district} (${s.crop_name})`).join(" · ")}
        </div>
      )}
    </div>
  );
}

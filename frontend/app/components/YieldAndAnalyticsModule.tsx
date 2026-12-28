"use client";

import React, { useEffect, useState } from "react";
import { AuthSession } from "./AuthSessionBar";

interface YieldResult {
  crop: string;
  area_hectares: number;
  benchmark_potential_qtl_per_ha: number;
  estimated_yield_qtl_per_ha: number;
  estimated_total_quintals: number;
  yield_range_low_qtl: number;
  yield_range_high_qtl: number;
  limiting_factors: string[];
  harvest_readiness_checklist: string[];
  harvest_readiness_checklist_mr: string[];
  harvest_readiness_checklist_hi: string[];
  provenance: string;
  source_citation: string;
}

interface CalendarStage {
  days_after_sowing: number;
  scheduled_date: string;
  stage_name: string;
  stage_name_mr: string;
  stage_name_hi: string;
  action_summary: string;
  action_summary_mr: string;
  action_summary_hi: string;
  priority: string;
}

interface CalendarResponse {
  crop: string;
  sowing_date: string;
  expected_harvest_date: string;
  duration_days: number;
  stages: CalendarStage[];
}

interface AnalyticsOverview {
  farms_count: number;
  total_area_hectares: number;
  soil_tests_count: number;
  average_soil_ph: number | null;
  active_alert_subscriptions: number;
  crop_cycles_count: number;
  total_season_expenses_inr: number;
  total_season_revenue_inr: number;
  net_farm_profit_inr: number;
  top_expense_category: string | null;
  marketplace_orders_count: number;
  marketplace_sales_revenue_inr: number;
  estimated_middleman_fees_saved_inr: number;
  disclaimer: string;
}

interface Props {
  apiUrl: string;
  lang: string;
  mode: "yield" | "analytics" | "calendar";
  session: AuthSession | null;
}

export default function YieldAndAnalyticsModule({ apiUrl, lang, mode, session }: Props) {
  const tr = (en: string, mr: string, hi: string) => (lang === "mr" ? mr : lang === "hi" ? hi : en);

  // Yield state
  const [crop, setCrop] = useState("Soybean");
  const [area, setArea] = useState(2.0);
  const [irrigation, setIrrigation] = useState("drip");
  const [ph, setPh] = useState(7.1);
  const [oc, setOc] = useState(0.65);
  const [rain, setRain] = useState("normal");
  const [yieldRes, setYieldRes] = useState<YieldResult | null>(null);

  // Calendar state
  const [calCrop, setCalCrop] = useState("Soybean");
  const [sowDate, setSowDate] = useState("2026-06-20");
  const [calRes, setCalRes] = useState<CalendarResponse | null>(null);

  // Analytics state
  const [anaRes, setAnaRes] = useState<AnalyticsOverview | null>(null);

  const runYield = async (e?: React.FormEvent) => {
    e?.preventDefault();
    try {
      const res = await fetch(`${apiUrl}/yield/estimate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          crop,
          area_hectares: area,
          irrigation_type: irrigation,
          soil_ph: ph,
          organic_carbon_pct: oc,
          seasonal_rainfall_adequacy: rain,
        }),
      });
      if (res.ok) setYieldRes(await res.json());
    } catch {}
  };

  const loadCalendar = async () => {
    try {
      const res = await fetch(`${apiUrl}/crops/calendar?crop=${encodeURIComponent(calCrop)}&sowing_date=${encodeURIComponent(sowDate)}`);
      if (res.ok) setCalRes(await res.json());
    } catch {}
  };

  const loadAnalytics = async () => {
    if (!session) {
      setAnaRes(null);
      return;
    }
    try {
      const res = await fetch(`${apiUrl}/analytics/overview`, {
        headers: { Authorization: `Bearer ${session.token}` },
      });
      if (res.ok) setAnaRes(await res.json());
    } catch {}
  };

  useEffect(() => {
    if (mode === "yield") runYield();
    if (mode === "calendar") loadCalendar();
    if (mode === "analytics") loadAnalytics();
  }, [mode, session?.token, calCrop, sowDate]);

  if (mode === "yield") {
    return (
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 10 }}>
          <div>
            <h4 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: "var(--accent-lime)" }}>
              {tr("Crop Yield & Harvest Readiness Estimator", "पीक उत्पादन व काढणी पूर्वतयारी अंदाज", "फसल उपज एवं कटाई तैयारी अनुमान")}
            </h4>
            <p style={{ margin: "4px 0 0 0", fontSize: 13, color: "var(--text-secondary)" }}>
              {tr("Deterministic ICAR/MPKV benchmark adjusted for soil pH, organic carbon, and irrigation.", "मातीचा सामू, सेंद्रिय कर्ब व सिंचनावर आधारित अंदाजे उत्पादन.", "मिट्टी के pH, जैविक कार्बन और सिंचाई पर आधारित उपज अनुमान।")}
            </p>
          </div>
          <span className="prov-badge estimated">ESTIMATED</span>
        </div>

        <form onSubmit={runYield} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, marginBottom: 18, alignItems: "end" }}>
          <div>
            <label className="input-label">Crop</label>
            <select className="modern-select" value={crop} onChange={(e) => setCrop(e.target.value)}>
              <option value="Soybean">Soybean</option>
              <option value="Cotton">Cotton</option>
              <option value="Onion">Onion</option>
              <option value="Tomato">Tomato</option>
              <option value="Wheat">Wheat</option>
              <option value="Gram">Gram (Chana)</option>
            </select>
          </div>
          <div><label className="input-label">Area (ha)</label><input type="number" step="0.5" className="modern-input" value={area} onChange={(e) => setArea(parseFloat(e.target.value) || 1)} /></div>
          <div>
            <label className="input-label">Irrigation</label>
            <select className="modern-select" value={irrigation} onChange={(e) => setIrrigation(e.target.value)}>
              <option value="drip">Drip</option>
              <option value="canal">Canal</option>
              <option value="borewell">Borewell</option>
              <option value="rainfed">Rainfed</option>
            </select>
          </div>
          <div><label className="input-label">Soil pH</label><input type="number" step="0.1" className="modern-input" value={ph} onChange={(e) => setPh(parseFloat(e.target.value) || 7)} /></div>
          <div><label className="input-label">Org. Carbon %</label><input type="number" step="0.05" className="modern-input" value={oc} onChange={(e) => setOc(parseFloat(e.target.value) || 0.5)} /></div>
          <div>
            <label className="input-label">Rainfall</label>
            <select className="modern-select" value={rain} onChange={(e) => setRain(e.target.value)}>
              <option value="normal">Normal</option>
              <option value="deficit">Deficit</option>
              <option value="excess">Excess</option>
            </select>
          </div>
          <button type="submit" className="btn-lime-pill" style={{ padding: "10px 16px" }}>{tr("Estimate", "अंदाज काढा", "अनुमान लगाएं")}</button>
        </form>

        {yieldRes && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))", gap: 16 }}>
            <div style={{ background: "var(--bg-card-subtle)", padding: 18, borderRadius: 12, border: "1px solid var(--border-card)" }}>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{tr("Estimated Harvest Output", "अंदाजे एकूण उत्पादन", "अनुमानित कुल उपज")}</div>
              <div style={{ fontSize: 30, fontWeight: 800, color: "var(--accent-lime)", margin: "4px 0" }}>{yieldRes.estimated_total_quintals} qtl</div>
              <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                {yieldRes.estimated_yield_qtl_per_ha} qtl/ha (Range: {yieldRes.yield_range_low_qtl}–{yieldRes.yield_range_high_qtl} qtl)
              </div>
              <ul style={{ marginTop: 10, paddingLeft: 18, fontSize: 12, color: "var(--text-secondary)" }}>
                {yieldRes.limiting_factors.map((f, i) => <li key={i}>{f}</li>)}
              </ul>
            </div>
            <div style={{ background: "var(--bg-card-subtle)", padding: 18, borderRadius: 12, border: "1px solid var(--border-card)" }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: "var(--accent-lime)", marginBottom: 8 }}>{tr("Harvest Readiness Checklist", "काढणी तपासणी यादी", "कटाई तैयारी सूची")}</div>
              <ul style={{ paddingLeft: 18, fontSize: 13, color: "var(--text-primary)", lineHeight: 1.7 }}>
                {(lang === "mr" ? yieldRes.harvest_readiness_checklist_mr : lang === "hi" ? yieldRes.harvest_readiness_checklist_hi : yieldRes.harvest_readiness_checklist).map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (mode === "calendar") {
    return (
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 16 }}>
          <div>
            <h4 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: "var(--accent-lime)" }}>
              {tr("Crop Lifecycle Task Calendar", "पीक अवस्था निहाय वेळापत्रक", "फसल जीवनचक्र कार्य कैलेंडर")}
            </h4>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <select className="modern-select" style={{ width: 140 }} value={calCrop} onChange={(e) => setCalCrop(e.target.value)}>
              <option value="Soybean">Soybean</option>
              <option value="Cotton">Cotton</option>
              <option value="Onion">Onion</option>
            </select>
            <input type="date" className="modern-input" style={{ width: 160 }} value={sowDate} onChange={(e) => setSowDate(e.target.value)} />
          </div>
        </div>
        {calRes && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
              Expected Harvest Window: <strong>{calRes.expected_harvest_date}</strong> ({calRes.duration_days} days)
            </div>
            {calRes.stages.map((st) => (
              <div key={st.days_after_sowing} style={{ padding: 14, borderRadius: 10, background: "var(--bg-card-subtle)", border: st.priority === "CRITICAL" ? "1px solid var(--border-lime)" : "1px solid var(--border-card)", display: "flex", justifyContent: "space-between", gap: 14, flexWrap: "wrap" }}>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: "var(--accent-lime)" }}>DAY {st.days_after_sowing} · {st.scheduled_date} · {st.priority}</div>
                  <div style={{ fontSize: 15, fontWeight: 700, marginTop: 2 }}>{lang === "mr" ? st.stage_name_mr : lang === "hi" ? st.stage_name_hi : st.stage_name}</div>
                  <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 2 }}>{lang === "mr" ? st.action_summary_mr : lang === "hi" ? st.action_summary_hi : st.action_summary}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // mode === "analytics"
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 10 }}>
        <div>
          <h4 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: "var(--accent-lime)" }}>
            {tr("Farm Analytics & Season Benchmarking", "शेत कामगिरी व हंगामी विश्लेषण", "खेत विश्लेषण और मौसमी बेंचमार्किंग")}
          </h4>
        </div>
        <span className="prov-badge estimated">USER DATA + ESTIMATED</span>
      </div>

      {!session ? (
        <div style={{ padding: 20, borderRadius: 10, border: "1px dashed var(--border-card)", fontSize: 13, color: "var(--text-secondary)" }}>
          {tr("Sign in above to view your cross-module farm, expense, soil, and marketplace analytics.", "तुमच्या शेताचे संपूर्ण विश्लेषण पाहण्यासाठी वर लॉगिन करा.", "अपना खेत विश्लेषण देखने के लिए ऊपर साइन इन करें।")}
        </div>
      ) : anaRes ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14 }}>
          <div style={{ background: "var(--bg-card-subtle)", padding: 16, borderRadius: 10, border: "1px solid var(--border-card)" }}>
            <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Farms / Area</div>
            <div style={{ fontSize: 22, fontWeight: 800 }}>{anaRes.farms_count} ({anaRes.total_area_hectares} ha)</div>
          </div>
          <div style={{ background: "var(--bg-card-subtle)", padding: 16, borderRadius: 10, border: "1px solid var(--border-card)" }}>
            <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Season Expenses</div>
            <div style={{ fontSize: 22, fontWeight: 800 }}>₹{anaRes.total_season_expenses_inr.toLocaleString()}</div>
            <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>Top: {anaRes.top_expense_category || "None"}</div>
          </div>
          <div style={{ background: "var(--bg-card-subtle)", padding: 16, borderRadius: 10, border: "1px solid var(--border-card)" }}>
            <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Net Season Profit</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: anaRes.net_farm_profit_inr >= 0 ? "#4ade80" : "#f87171" }}>₹{anaRes.net_farm_profit_inr.toLocaleString()}</div>
          </div>
          <div style={{ background: "var(--bg-card-subtle)", padding: 16, borderRadius: 10, border: "1px solid var(--border-card)" }}>
            <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Direct Bazaar Sales</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: "var(--accent-lime)" }}>₹{anaRes.marketplace_sales_revenue_inr.toLocaleString()}</div>
            <div style={{ fontSize: 11, color: "#4ade80" }}>Saved ~₹{anaRes.estimated_middleman_fees_saved_inr.toLocaleString()} fees</div>
          </div>
          <div style={{ gridColumn: "1 / -1", fontSize: 11, color: "var(--text-muted)" }}>{anaRes.disclaimer}</div>
        </div>
      ) : (
        <div style={{ fontSize: 13, color: "var(--text-muted)" }}>Loading analytics...</div>
      )}
    </div>
  );
}

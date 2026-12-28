"use client";

import React, { useEffect, useState } from "react";

interface MandiComparisonItem {
  rank: number;
  id: string;
  commodity: string;
  district: string;
  market: string;
  variety: string;
  min_price: number;
  modal_price: number;
  max_price: number;
  price_date: string;
  distance_km: number | null;
  estimated_transport_cost_per_qtl: number;
  net_price_per_qtl: number;
  net_total_realization_inr: number;
  price_provenance: string;
  source: string;
}

interface MandiComparisonResponse {
  commodity: string;
  origin_district: string;
  quantity_quintals: number;
  transport_rate_per_qtl_per_100km: number;
  total_markets_compared: number;
  best_market: string | null;
  best_net_price_per_qtl: number | null;
  comparisons: MandiComparisonItem[];
  price_provenance: string;
  comparison_provenance: string;
  methodology: string;
  source: string;
}

interface MandiComparePanelProps {
  apiUrl: string;
  lang: string;
  defaultDistrict: string;
}

export default function MandiComparePanel({ apiUrl, lang, defaultDistrict }: MandiComparePanelProps) {
  const [commodity, setCommodity] = useState("Onion");
  const [originDistrict, setOriginDistrict] = useState(defaultDistrict || "Nashik");
  const [quantity, setQuantity] = useState(20);
  const [transportRate, setTransportRate] = useState(120);
  const [data, setData] = useState<MandiComparisonResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const tr = (en: string, mr: string, hi: string) => (lang === "mr" ? mr : lang === "hi" ? hi : en);

  useEffect(() => {
    setOriginDistrict(defaultDistrict);
  }, [defaultDistrict]);

  const runCompare = async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `${apiUrl}/market/compare?commodity=${encodeURIComponent(commodity)}&origin_district=${encodeURIComponent(originDistrict)}&quantity_quintals=${quantity}&transport_rate_per_100km=${transportRate}`
      );
      if (res.ok) {
        setData(await res.json());
      }
    } catch (e) {
      console.error("Mandi compare error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runCompare();
  }, [commodity, originDistrict]);

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12, marginBottom: 16 }}>
        <div>
          <label className="input-label">{tr("Commodity", "पीक", "फसल")}</label>
          <select className="modern-select" value={commodity} onChange={(e) => setCommodity(e.target.value)}>
            <option value="Onion">Onion (कांदा)</option>
            <option value="Soybean">Soybean (सोयाबीन)</option>
            <option value="Cotton">Cotton (कापूस)</option>
            <option value="Tomato">Tomato (टोमॅटो)</option>
            <option value="Wheat">Wheat (गहू)</option>
            <option value="Gram">Gram / Chana (हरभरा)</option>
            <option value="Jaggery">Jaggery (गूळ)</option>
          </select>
        </div>
        <div>
          <label className="input-label">{tr("Your District", "तुमचा जिल्हा", "आपका जिला")}</label>
          <input className="modern-input" value={originDistrict} onChange={(e) => setOriginDistrict(e.target.value)} />
        </div>
        <div>
          <label className="input-label">{tr("Quantity (Quintals)", "माल प्रमाण (क्विंटल)", "मात्रा (क्विंटल)")}</label>
          <input type="number" min={1} className="modern-input" value={quantity} onChange={(e) => setQuantity(parseFloat(e.target.value) || 1)} />
        </div>
        <div>
          <label className="input-label">{tr("Transport ₹/qtl/100km", "वाहतूक खर्च ₹/१००किमी", "परिवहन ₹/100किमी")}</label>
          <div style={{ display: "flex", gap: 6 }}>
            <input type="number" min={0} className="modern-input" value={transportRate} onChange={(e) => setTransportRate(parseFloat(e.target.value) || 0)} />
            <button type="button" className="btn-lime-pill" onClick={runCompare} style={{ padding: "8px 14px", whiteSpace: "nowrap" }}>
              {loading ? "..." : tr("Rank", "तुलना", "तुलना")}
            </button>
          </div>
        </div>
      </div>

      {data && data.best_market && (
        <div style={{ background: "rgba(34, 197, 94, 0.1)", border: "1.5px solid #22c55e", borderRadius: 10, padding: "12px 16px", marginBottom: 16, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div>
            <div style={{ fontSize: 12, color: "#86efac", fontWeight: 700 }}>
              🏆 {tr("Best Net Realization Market", "वाहतूक खर्च वजा जाता सर्वोत्तम बाजार", "परिवहन के बाद सर्वश्रेष्ठ मंडी")}
            </div>
            <div style={{ fontSize: 18, fontWeight: 800, color: "var(--accent-lime)" }}>
              {data.best_market} — ₹{data.best_net_price_per_qtl}/qtl {tr("net", "निव्वळ", "शुद्ध")}
            </div>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <span className="prov-badge curated">{data.price_provenance}</span>
            <span className="prov-badge estimated">{data.comparison_provenance}</span>
          </div>
        </div>
      )}

      {data && data.comparisons.length > 0 ? (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ background: "var(--bg-card-subtle)", textAlign: "left", color: "var(--accent-lime)" }}>
                <th style={{ padding: "10px 12px" }}>#</th>
                <th style={{ padding: "10px 12px" }}>{tr("Market (District)", "बाजार समिती", "मंडी")}</th>
                <th style={{ padding: "10px 12px" }}>{tr("Modal Rate", "सरासरी दर", "मॉडल भाव")}</th>
                <th style={{ padding: "10px 12px" }}>{tr("Est. Distance", "अंदाजे अंतर", "दूरी")}</th>
                <th style={{ padding: "10px 12px" }}>{tr("Transport/qtl", "वाहतूक/क्विंटल", "परिवहन")}</th>
                <th style={{ padding: "10px 12px" }}>{tr("Net Rate/qtl", "निव्वळ दर", "शुद्ध दर")}</th>
                <th style={{ padding: "10px 12px" }}>{tr(`Net Total (${data.quantity_quintals} qtl)`, "एकूण निव्वळ", "कुल शुद्ध")}</th>
              </tr>
            </thead>
            <tbody>
              {data.comparisons.map((row) => (
                <tr key={row.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.06)", background: row.rank === 1 ? "rgba(212,249,54,0.05)" : "transparent" }}>
                  <td style={{ padding: "10px 12px", fontWeight: 800 }}>#{row.rank}</td>
                  <td style={{ padding: "10px 12px", fontWeight: 700 }}>{row.market} <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>({row.district})</span></td>
                  <td style={{ padding: "10px 12px" }}>₹{row.modal_price}</td>
                  <td style={{ padding: "10px 12px", color: "var(--text-secondary)" }}>{row.distance_km != null ? `${row.distance_km} km` : "N/A"}</td>
                  <td style={{ padding: "10px 12px", color: "#fca5a5" }}>-₹{row.estimated_transport_cost_per_qtl}</td>
                  <td style={{ padding: "10px 12px", fontWeight: 800, color: "var(--accent-lime)" }}>₹{row.net_price_per_qtl}</td>
                  <td style={{ padding: "10px 12px", fontWeight: 800, color: "#4ade80" }}>₹{row.net_total_realization_inr.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 8 }}>{data.methodology}</div>
        </div>
      ) : (
        <div style={{ fontSize: 13, color: "var(--text-muted)", padding: 16 }}>
          {tr("No APMC markets matched that commodity.", "या पिकासाठी बाजार दर उपलब्ध नाहीत.", "इस फसल के लिए मंडी डेटा उपलब्ध नहीं है।")}
        </div>
      )}
    </div>
  );
}

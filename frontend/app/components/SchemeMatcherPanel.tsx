"use client";

import React, { useState } from "react";

interface MatchedSchemeItem {
  scheme: {
    id: string;
    name: string;
    name_mr: string;
    name_hi: string;
    category: string;
    benefit_summary: string;
    benefit_summary_mr: string;
    benefit_summary_hi: string;
    official_portal_url: string;
    required_documents: string[];
  };
  eligibility_status: "LIKELY_ELIGIBLE" | "CHECK_VILLAGE_LIST" | "NOT_ELIGIBLE";
  score: number;
  matched_reasons: string[];
  missing_criteria: string[];
}

interface SchemeMatchResponse {
  eligible_count: number;
  total_evaluated: number;
  results: MatchedSchemeItem[];
  matching_provenance: string;
  disclaimer: string;
}

interface SchemeMatcherPanelProps {
  apiUrl: string;
  lang: string;
  defaultDistrict: string;
}

export default function SchemeMatcherPanel({ apiUrl, lang, defaultDistrict }: SchemeMatcherPanelProps) {
  const [district, setDistrict] = useState(defaultDistrict || "Nashik");
  const [areaHa, setAreaHa] = useState(1.5);
  const [crop, setCrop] = useState("Soybean");
  const [hasLandRecord, setHasLandRecord] = useState(true);
  const [isTenant, setIsTenant] = useState(false);
  const [needsPondDrip, setNeedsPondDrip] = useState(true);
  const [result, setResult] = useState<SchemeMatchResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const tr = (en: string, mr: string, hi: string) => (lang === "mr" ? mr : lang === "hi" ? hi : en);

  const handleMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}/schemes/match`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          district,
          area_hectares: areaHa,
          crop,
          has_land_record_7_12: hasLandRecord,
          is_tenant_farmer: isTenant,
          needs_farm_pond_or_drip: needsPondDrip,
        }),
      });
      if (res.ok) {
        setResult(await res.json());
      }
    } catch (err) {
      console.error("Scheme match failed:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ background: "var(--bg-card-subtle)", border: "1px solid var(--border-card)", borderRadius: "var(--radius-lg)", padding: 20, marginBottom: 24 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
        <div>
          <h4 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: "var(--accent-lime)" }}>
            🎯 {tr("Personalized Scheme Eligibility Discovery", "वैयक्तिक सरकारी योजना पात्रता तपासणी", "व्यक्तिगत सरकारी योजना पात्रता जांच")}
          </h4>
          <p style={{ margin: "4px 0 0 0", fontSize: 12, color: "var(--text-secondary)" }}>
            {tr("Match your district, land size, and crop against Maharashtra & Central schemes.", "तुमचा जिल्हा, जमीन क्षेत्र व पिकानुसार पात्र शासकीय योजना शोधा.", "अपने जिले, भूमि क्षेत्र और फसल के आधार पर पात्र योजनाएं खोजें।")}
          </p>
        </div>
        <span className="prov-badge estimated">ESTIMATED MATCH</span>
      </div>

      <form onSubmit={handleMatch} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, alignItems: "end" }}>
        <div>
          <label className="input-label">{tr("District", "जिल्हा", "जिला")}</label>
          <input className="modern-input" value={district} onChange={(e) => setDistrict(e.target.value)} required />
        </div>
        <div>
          <label className="input-label">{tr("Land Area (ha)", "जमीन क्षेत्र (हे.)", "भूमि क्षेत्र (हे.)")}</label>
          <input type="number" step="0.1" min="0.1" className="modern-input" value={areaHa} onChange={(e) => setAreaHa(parseFloat(e.target.value) || 0.5)} required />
        </div>
        <div>
          <label className="input-label">{tr("Primary Crop", "मुख्य पीक", "मुख्य फसल")}</label>
          <input className="modern-input" value={crop} onChange={(e) => setCrop(e.target.value)} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12 }}>
          <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input type="checkbox" checked={hasLandRecord} onChange={(e) => setHasLandRecord(e.target.checked)} />
            {tr("7/12 Land Extract", "७/१२ उतारा आहे", "7/12 भूमि अभिलेख")}
          </label>
          <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input type="checkbox" checked={isTenant} onChange={(e) => setIsTenant(e.target.checked)} />
            {tr("Tenant / Sharecropper", "खंडकरी / भाडेपट्टी", "बटाईदार किसान")}
          </label>
          <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input type="checkbox" checked={needsPondDrip} onChange={(e) => setNeedsPondDrip(e.target.checked)} />
            {tr("Need Irrigation / Pond", "सिंचन / शेततळे गरज", "सिंचाई / तालाब आवश्यकता")}
          </label>
        </div>
        <div>
          <button type="submit" className="btn-lime-pill" disabled={loading} style={{ width: "100%", padding: "10px 14px" }}>
            {loading ? "..." : tr("Check Eligibility", "पात्रता तपासा", "पात्रता जांचें")}
          </button>
        </div>
      </form>

      {result && (
        <div style={{ marginTop: 18 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#4ade80", marginBottom: 10 }}>
            ✓ {result.eligible_count} / {result.total_evaluated} {tr("schemes matched for your profile", "योजना तुमच्या प्रोफाइलशी जुळतात", "योजनाएं आपकी प्रोफाइल से मेल खाती हैं")}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))", gap: 12 }}>
            {result.results.map((item) => {
              const badgeColor =
                item.eligibility_status === "LIKELY_ELIGIBLE"
                  ? "#4ade80"
                  : item.eligibility_status === "CHECK_VILLAGE_LIST"
                  ? "#facc15"
                  : "#f87171";
              return (
                <div key={item.scheme.id} style={{ padding: 14, borderRadius: 10, border: `1px solid ${badgeColor}55`, background: "rgba(0,0,0,0.2)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6, gap: 6 }}>
                    <span style={{ fontSize: 11, fontWeight: 800, color: badgeColor }}>{item.eligibility_status.replaceAll("_", " ")}</span>
                    <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{item.scheme.category}</span>
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: "var(--text-primary)", marginBottom: 6 }}>
                    {lang === "mr" ? item.scheme.name_mr : lang === "hi" ? item.scheme.name_hi : item.scheme.name}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 8 }}>
                    {lang === "mr" ? item.scheme.benefit_summary_mr : lang === "hi" ? item.scheme.benefit_summary_hi : item.scheme.benefit_summary}
                  </div>
                  {item.matched_reasons.map((r, i) => (
                    <div key={i} style={{ fontSize: 11, color: "#86efac" }}>✓ {r}</div>
                  ))}
                  {item.missing_criteria.map((m, i) => (
                    <div key={i} style={{ fontSize: 11, color: "#fca5a5" }}>✕ {m}</div>
                  ))}
                  <a href={item.scheme.official_portal_url} target="_blank" rel="noreferrer" style={{ display: "inline-block", marginTop: 8, fontSize: 11, color: "var(--accent-lime)", fontWeight: 700 }}>
                    🌐 {tr("Official Portal", "अधिकृत पोर्टल", "आधिकारिक पोर्टल")} →
                  </a>
                </div>
              );
            })}
          </div>
          <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 10 }}>{result.disclaimer}</div>
        </div>
      )}
    </div>
  );
}

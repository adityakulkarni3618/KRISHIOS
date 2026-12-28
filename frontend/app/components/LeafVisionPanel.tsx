"use client";

import React, { useEffect, useState } from "react";

interface ImageVisualMetrics {
  width: number;
  height: number;
  healthy_green_pct: number;
  chlorosis_yellow_pct: number;
  necrotic_brown_pct: number;
  purple_dark_spot_pct: number;
  red_rust_pct: number;
}

interface CandidateScore {
  disease_id: string;
  crop: string;
  disease_name: string;
  disease_name_mr: string;
  disease_name_hi: string;
  pathogen_type: string;
  match_score_pct: number;
  matched_signals: string[];
}

interface ImageDiagnosisResponse {
  primary_match: any;
  top_candidates: CandidateScore[];
  visual_metrics: ImageVisualMetrics;
  analysis_method: string;
  provenance: string;
  disclaimer: string;
  disclaimer_mr: string;
  disclaimer_hi: string;
}

interface PesticideSafetyEntry {
  disease_id: string;
  crop: string;
  target_ailment: string;
  control_type: string;
  active_ingredient: string;
  name_mr: string;
  name_hi: string;
  dosage_per_15l_pump: string;
  application_timing: string;
  pre_harvest_interval_days: number;
  ppe_guidance: string;
  source_citation: string;
}

interface LeafVisionPanelProps {
  apiUrl: string;
  lang: string;
  crop: string;
  symptomQuery: string;
  onPrimaryMatch: (diag: any) => void;
}

export default function LeafVisionPanel({ apiUrl, lang, crop, symptomQuery, onPrimaryMatch }: LeafVisionPanelProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<ImageDiagnosisResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pesticides, setPesticides] = useState<PesticideSafetyEntry[]>([]);
  const [pestQuery, setPestQuery] = useState("");
  const [showPesticides, setShowPesticides] = useState(false);

  const tr = (en: string, mr: string, hi: string) => (lang === "mr" ? mr : lang === "hi" ? hi : en);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreviewUrl(URL.createObjectURL(file));
    setAnalyzing(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      if (crop) form.append("crop", crop);
      if (symptomQuery) form.append("symptom_description", symptomQuery);
      const res = await fetch(`${apiUrl}/disease/diagnose-image`, {
        method: "POST",
        body: form,
      });
      if (res.ok) {
        const data: ImageDiagnosisResponse = await res.json();
        setResult(data);
        if (data.primary_match) onPrimaryMatch(data.primary_match);
      } else {
        const err = await res.json().catch(() => ({}));
        setError(err.detail || `Image analysis failed (${res.status})`);
      }
    } catch (err: any) {
      setError(err.message || "Network error");
    } finally {
      setAnalyzing(false);
    }
  };

  useEffect(() => {
    if (!showPesticides) return;
    const loadPesticides = async () => {
      try {
        const res = await fetch(`${apiUrl}/disease/pesticides?query=${encodeURIComponent(pestQuery)}`);
        if (res.ok) setPesticides(await res.json());
      } catch {}
    };
    loadPesticides();
  }, [showPesticides, pestQuery, apiUrl]);

  return (
    <div style={{ marginTop: 18, paddingTop: 16, borderTop: "1px solid rgba(255,255,255,0.08)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
        <div>
          <h5 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: "var(--accent-lime)" }}>
            📸 {tr("Upload Leaf Photo for Colorimetric Screening", "पानाचा फोटो अपलोड करून रोग तपासणी करा", "पत्ती की फोटो अपलोड करके रोग जांचें")}
          </h5>
          <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>
            {tr("Extracts greenness, yellowing & lesion ratios on real uploaded pixels (confirm with KVK).", "अपलोड केलेल्या फोटोमधील पिवळेपणा व डागांचे प्रमाण मोजून संभाव्य रोग दाखवते.", "अपलोड की गई फोटो में पीलेपन और धब्बों का विश्लेषण करता है।")}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowPesticides(!showPesticides)}
          style={{ background: "rgba(34,197,94,0.16)", border: "1px solid #4ade80", color: "#86efac", borderRadius: 20, padding: "6px 14px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
        >
          🧪 {showPesticides ? tr("Hide Pesticide Safety Guide", "कीटकनाशक माहिती लपवा", "दवा जानकारी छिपाएं") : tr("Pesticide & PHI Safety Guide", "कीटकनाशक व सुरक्षितता माहिती", "कीटनाशक एवं सुरक्षा गाइड")}
        </button>
      </div>

      <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap", marginBottom: 14 }}>
        <label className="btn-lime-pill" style={{ padding: "8px 16px", fontSize: 12, cursor: "pointer" }}>
          📷 {analyzing ? tr("Analyzing photo...", "फोटो तपासणी सुरू...", "विश्लेषण जारी...") : tr("Choose Leaf Image (PNG / JPG)", "पानाचा फोटो निवडा", "पत्ती का फोटो चुनें")}
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleFileUpload} style={{ display: "none" }} />
        </label>
        {previewUrl && (
          <img src={previewUrl} alt="Uploaded leaf preview" style={{ width: 64, height: 64, borderRadius: 8, objectFit: "cover", border: "1px solid var(--border-lime)" }} />
        )}
      </div>

      {error && <div style={{ color: "#fca5a5", fontSize: 12, marginBottom: 10 }}>⚠️ {error}</div>}

      {result && (
        <div style={{ background: "rgba(0,0,0,0.22)", border: "1px solid var(--border-lime)", borderRadius: 10, padding: 14, marginBottom: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
            <span style={{ fontSize: 11, fontWeight: 800, color: "var(--accent-lime)" }}>
              METHOD: {result.analysis_method.toUpperCase()} ({result.visual_metrics.width}×{result.visual_metrics.height}px)
            </span>
            <span className="prov-badge estimated">{result.provenance}</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 8, marginBottom: 12, fontSize: 12 }}>
            <div>🌿 Green: <strong>{result.visual_metrics.healthy_green_pct}%</strong></div>
            <div>🟡 Chlorosis: <strong>{result.visual_metrics.chlorosis_yellow_pct}%</strong></div>
            <div>🟤 Necrotic: <strong>{result.visual_metrics.necrotic_brown_pct}%</strong></div>
            <div>🟣 Purple Spot: <strong>{result.visual_metrics.purple_dark_spot_pct}%</strong></div>
            <div>🟠 Rust/Red: <strong>{result.visual_metrics.red_rust_pct}%</strong></div>
          </div>
          <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
            {tr("Top-3 Candidate Matches:", "शीर्ष ३ संभाव्य रोग:", "शीर्ष 3 संभावित रोग:")}
          </div>
          {result.top_candidates.map((c) => (
            <div key={c.disease_id} style={{ fontSize: 12, padding: "6px 0", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
              <strong>{lang === "mr" ? c.disease_name_mr : lang === "hi" ? c.disease_name_hi : c.disease_name}</strong> ({c.crop}) —{" "}
              <span style={{ color: "var(--accent-lime)", fontWeight: 800 }}>{c.match_score_pct}%</span>
              <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{c.matched_signals.join(" · ")}</div>
            </div>
          ))}
          <div style={{ fontSize: 11, color: "#fde68a", marginTop: 8 }}>
            ⚠️ {lang === "mr" ? result.disclaimer_mr : lang === "hi" ? result.disclaimer_hi : result.disclaimer}
          </div>
        </div>
      )}

      {showPesticides && (
        <div style={{ background: "rgba(0,0,0,0.22)", border: "1px solid var(--border-card)", borderRadius: 10, padding: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 10, flexWrap: "wrap" }}>
            <strong style={{ fontSize: 13, color: "var(--accent-lime)" }}>
              🛡️ {tr("ICAR / MPKV Pesticide & Bio-Control Safety Catalog", "ICAR / MPKV कीटकनाशक व जैविक नियंत्रण सुरक्षा यादी", "ICAR / MPKV कीटनाशक एवं जैव-नियंत्रण गाइड")}
            </strong>
            <input
              className="modern-input"
              style={{ maxWidth: 240, padding: "6px 10px", fontSize: 12 }}
              placeholder={tr("Search active ingredient or pest...", "औषध किंवा रोग शोधा...", "दवा या रोग खोजें...")}
              value={pestQuery}
              onChange={(e) => setPestQuery(e.target.value)}
            />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 10 }}>
            {pesticides.map((p, idx) => (
              <div key={`${p.disease_id}-${idx}`} style={{ padding: 10, borderRadius: 8, border: "1px solid rgba(255,255,255,0.08)", fontSize: 12 }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: p.pre_harvest_interval_days === 0 ? "#4ade80" : "#fbbf24" }}>
                  {p.control_type} · PHI: {p.pre_harvest_interval_days} days
                </div>
                <div style={{ fontWeight: 700, marginTop: 2 }}>{lang === "mr" ? p.name_mr : lang === "hi" ? p.name_hi : p.active_ingredient}</div>
                <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 2 }}>
                  {p.crop} ({p.target_ailment})
                </div>
                <div style={{ fontSize: 11, color: "var(--accent-lime)", marginTop: 4 }}>15L Pump: {p.dosage_per_15l_pump}</div>
                <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>{p.ppe_guidance}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

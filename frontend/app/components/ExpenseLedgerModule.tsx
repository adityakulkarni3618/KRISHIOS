"use client";

import React, { useEffect, useState } from "react";
import { AuthSession } from "./AuthSessionBar";

interface CropExpense {
  id: number;
  cycle_id: number;
  category: string;
  description: string;
  amount_inr: number;
  expense_date: string;
  provenance: string;
}

interface CropCycleSummary {
  id: number;
  crop_name: string;
  season: string;
  year: number;
  area_hectares: number;
  expected_yield_qtl_per_ha: number;
  expected_price_per_qtl: number;
  actual_yield_qtl: number | null;
  actual_revenue_inr: number | null;
  status: string;
  expense_count: number;
  category_breakdown: Record<string, number>;
  total_expense_inr: number;
  cost_per_hectare_inr: number;
  projected_revenue_inr: number;
  effective_revenue_inr: number;
  net_profit_inr: number;
  roi_percentage: number;
  break_even_price_per_qtl: number;
  expenses?: CropExpense[];
}

interface ExpenseLedgerModuleProps {
  apiUrl: string;
  lang: string;
  session: AuthSession | null;
}

const CATEGORIES = [
  { id: "seed", en: "Seed", mr: "बियाणे", hi: "बीज" },
  { id: "fertilizer", en: "Fertilizer", mr: "खते", hi: "उर्वरक" },
  { id: "pesticide", en: "Pesticide", mr: "कीटकनाशके", hi: "कीटनाशक" },
  { id: "labor", en: "Labor", mr: "मजुरी", hi: "मजदूरी" },
  { id: "machinery", en: "Machinery", mr: "यंत्रसामग्री", hi: "मशीनरी" },
  { id: "irrigation", en: "Irrigation", mr: "सिंचन", hi: "सिंचाई" },
  { id: "other", en: "Other", mr: "इतर", hi: "अन्य" },
];

export default function ExpenseLedgerModule({ apiUrl, lang, session }: ExpenseLedgerModuleProps) {
  const [cycles, setCycles] = useState<CropCycleSummary[]>([]);
  const [selectedCycle, setSelectedCycle] = useState<CropCycleSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Create cycle form
  const [cropName, setCropName] = useState("Soybean");
  const [season, setSeason] = useState("Kharif");
  const [areaHa, setAreaHa] = useState("2.0");
  const [expYield, setExpYield] = useState("20");
  const [expPrice, setExpPrice] = useState("4500");

  // Add expense form
  const [expCat, setExpCat] = useState("seed");
  const [expDesc, setExpDesc] = useState("");
  const [expAmt, setExpAmt] = useState("");
  const [expDate, setExpDate] = useState("2026-10-15");

  // Harvest form
  const [actualRev, setActualRev] = useState("");

  const tr = (en: string, mr: string, hi: string) => (lang === "mr" ? mr : lang === "hi" ? hi : en);

  const authHeaders = () => ({
    "Content-Type": "application/json",
    ...(session ? { Authorization: `Bearer ${session.token}` } : {}),
  });

  const loadCycles = async () => {
    if (!session) {
      setCycles([]);
      setSelectedCycle(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${apiUrl}/expenses/cycles`, { headers: authHeaders() });
      if (res.ok) {
        const list: CropCycleSummary[] = await res.json();
        setCycles(list);
        if (list.length > 0) {
          const targetId = selectedCycle?.id && list.some((c) => c.id === selectedCycle.id) ? selectedCycle.id : list[0].id;
          await loadCycleDetail(targetId);
        } else {
          setSelectedCycle(null);
        }
      } else {
        setError(`Failed to load cycles (${res.status})`);
      }
    } catch (e: any) {
      setError(e.message || "Network error");
    } finally {
      setLoading(false);
    }
  };

  const loadCycleDetail = async (cycleId: number) => {
    if (!session) return;
    const res = await fetch(`${apiUrl}/expenses/cycles/${cycleId}`, { headers: authHeaders() });
    if (res.ok) {
      setSelectedCycle(await res.json());
    }
  };

  useEffect(() => {
    loadCycles();
  }, [session?.token, apiUrl]);

  const handleCreateCycle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setError(null);
    const res = await fetch(`${apiUrl}/expenses/cycles`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        crop_name: cropName,
        season,
        year: 2026,
        area_hectares: parseFloat(areaHa) || 1.0,
        expected_yield_qtl_per_ha: parseFloat(expYield) || 20.0,
        expected_price_per_qtl: parseFloat(expPrice) || 4000.0,
      }),
    });
    if (res.ok) {
      const created: CropCycleSummary = await res.json();
      await loadCycles();
      await loadCycleDetail(created.id);
    } else {
      const err = await res.json().catch(() => ({}));
      setError(err.detail || "Could not create crop cycle");
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !selectedCycle) return;
    setError(null);
    const res = await fetch(`${apiUrl}/expenses/cycles/${selectedCycle.id}/entries`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        category: expCat,
        description: expDesc || expCat,
        amount_inr: parseFloat(expAmt) || 0,
        expense_date: expDate,
      }),
    });
    if (res.ok) {
      setExpDesc("");
      setExpAmt("");
      await loadCycles();
      await loadCycleDetail(selectedCycle.id);
    } else {
      const err = await res.json().catch(() => ({}));
      setError(err.detail || "Could not add expense");
    }
  };

  const handleDeleteExpense = async (entryId: number) => {
    if (!session || !selectedCycle) return;
    const res = await fetch(`${apiUrl}/expenses/entries/${entryId}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    if (res.ok) {
      await loadCycles();
      await loadCycleDetail(selectedCycle.id);
    }
  };

  const handleRecordHarvest = async () => {
    if (!session || !selectedCycle || !actualRev) return;
    const res = await fetch(`${apiUrl}/expenses/cycles/${selectedCycle.id}`, {
      method: "PATCH",
      headers: authHeaders(),
      body: JSON.stringify({
        actual_revenue_inr: parseFloat(actualRev),
        status: "harvested",
      }),
    });
    if (res.ok) {
      setActualRev("");
      await loadCycles();
      await loadCycleDetail(selectedCycle.id);
    }
  };

  return (
    <div style={{ marginTop: 28, paddingTop: 24, borderTop: "1px solid var(--border-card)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 10 }}>
        <div>
          <h4 style={{ fontSize: 18, fontWeight: 800, color: "var(--accent-lime)", margin: 0 }}>
            📒 {tr("Season Crop Expense & P&L Ledger", "हंगामी पीक खर्च व नफा खातेवही", "मौसमी फसल खर्च और लाभ खाता")}
          </h4>
          <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: "4px 0 0 0" }}>
            {tr(
              "Track seed, fertilizer, pesticide, labor & irrigation expenses per crop season with persisted P&L.",
              "प्रत्येक पिकाचा बियाणे, खते, मजुरी व सिंचन खर्च जतन करा आणि अचूक नफा-तोटा पहा.",
              "प्रति फसल बीज, खाद, कीटनाशक, मजदूरी और सिंचाई खर्च सहेजें।"
            )}
          </p>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <span className="prov-badge live">USER PROVIDED</span>
          <span className="prov-badge estimated">ESTIMATED P&L</span>
        </div>
      </div>

      {!session ? (
        <div style={{ background: "var(--bg-card-subtle)", border: "1px dashed var(--border-card)", borderRadius: "var(--radius-md)", padding: 20, fontSize: 13, color: "var(--text-secondary)" }}>
          🔐 {tr("Sign in using the bar above (e.g. Demo Farmer) to create crop seasons and persist expense bills.", "पीक हंगाम तयार करण्यासाठी आणि खर्च जतन करण्यासाठी वरील बटनावरून लॉगिन करा.", "फसल चक्र बनाने और खर्च सहेजने के लिए ऊपर साइन इन करें।")}
        </div>
      ) : (
        <div className="responsive-2col-grid">
          {/* Left: Create Cycle + Cycle Selector */}
          <div style={{ background: "var(--bg-card-subtle)", border: "1px solid var(--border-card)", borderRadius: "var(--radius-md)", padding: 18 }}>
            <h5 style={{ margin: "0 0 12px 0", fontSize: 14, fontWeight: 700, color: "var(--text-primary)" }}>
              + {tr("New Crop Season", "नवीन पीक हंगाम", "नया फसल चक्र")}
            </h5>
            <form onSubmit={handleCreateCycle} className="responsive-2col-grid" style={{ gap: 10 }}>
              <div>
                <label className="input-label">{tr("Crop", "पीक", "फसल")}</label>
                <input className="modern-input" value={cropName} onChange={(e) => setCropName(e.target.value)} required />
              </div>
              <div>
                <label className="input-label">{tr("Season", "हंगाम", "मौसम")}</label>
                <select className="modern-select" value={season} onChange={(e) => setSeason(e.target.value)}>
                  <option value="Kharif">Kharif</option>
                  <option value="Rabi">Rabi</option>
                  <option value="Summer">Summer</option>
                  <option value="Perennial">Perennial</option>
                </select>
              </div>
              <div>
                <label className="input-label">{tr("Area (ha)", "क्षेत्र (हेक्टर)", "क्षेत्र (हे.)")}</label>
                <input type="number" step="0.1" className="modern-input" value={areaHa} onChange={(e) => setAreaHa(e.target.value)} required />
              </div>
              <div>
                <label className="input-label">{tr("Exp. Price (₹/qtl)", "अपेक्षित दर", "अपेक्षित भाव")}</label>
                <input type="number" className="modern-input" value={expPrice} onChange={(e) => setExpPrice(e.target.value)} required />
              </div>
              <div style={{ gridColumn: "1 / -1", display: "flex", gap: 10, alignItems: "end" }}>
                <div style={{ flex: 1 }}>
                  <label className="input-label">{tr("Exp. Yield (qtl/ha)", "अपेक्षित उत्पादन", "अपेक्षित उपज")}</label>
                  <input type="number" step="0.5" className="modern-input" value={expYield} onChange={(e) => setExpYield(e.target.value)} required />
                </div>
                <button type="submit" className="btn-lime-pill" style={{ padding: "9px 16px" }}>
                  {tr("Create Cycle", "हंगाम जोडा", "जोड़ें")}
                </button>
              </div>
            </form>

            <div style={{ marginTop: 18, borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", marginBottom: 8 }}>
                {tr("Your Crop Cycles", "तुमचे पीक हंगाम", "आपके फसल चक्र")} ({cycles.length})
              </div>
              {loading && <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Loading...</div>}
              {cycles.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => loadCycleDetail(c.id)}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    padding: "10px 12px",
                    marginBottom: 8,
                    borderRadius: 8,
                    border: selectedCycle?.id === c.id ? "1.5px solid var(--accent-lime)" : "1px solid var(--border-card)",
                    background: selectedCycle?.id === c.id ? "rgba(212, 249, 54, 0.08)" : "transparent",
                    cursor: "pointer",
                    color: "var(--text-primary)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: 13 }}>
                    <span>{c.crop_name} ({c.season} {c.year})</span>
                    <span style={{ color: c.net_profit_inr >= 0 ? "#4ade80" : "#f87171" }}>
                      ₹{c.total_expense_inr.toLocaleString()} spent
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 2 }}>
                    {c.area_hectares} ha · {c.expense_count} bills · Break-even: ₹{c.break_even_price_per_qtl}/qtl
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Right: Active Cycle Expense Log & P&L */}
          <div style={{ background: "var(--bg-card-subtle)", border: "1px solid var(--border-card)", borderRadius: "var(--radius-md)", padding: 18 }}>
            {error && <div style={{ color: "#fca5a5", fontSize: 12, marginBottom: 10 }}>⚠️ {error}</div>}
            {!selectedCycle ? (
              <div style={{ fontSize: 13, color: "var(--text-muted)" }}>
                {tr("Create or select a crop cycle on the left to log expenses.", "खर्च नोंदवण्यासाठी डावीकडे पीक हंगाम निवडा किंवा तयार करा.", "खर्च दर्ज करने के लिए बाईं ओर फसल चक्र चुनें।")}
              </div>
            ) : (
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
                  <h5 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: "var(--accent-lime)" }}>
                    {selectedCycle.crop_name} · {selectedCycle.season} ({selectedCycle.status.toUpperCase()})
                  </h5>
                  <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                    ROI: <strong>{selectedCycle.roi_percentage}%</strong>
                  </span>
                </div>

                <div className="responsive-3col-grid" style={{ gap: 10, marginBottom: 16 }}>
                  <div style={{ background: "rgba(0,0,0,0.25)", padding: 10, borderRadius: 8 }}>
                    <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{tr("Total Spent", "एकूण खर्च", "कुल खर्च")}</div>
                    <div style={{ fontSize: 17, fontWeight: 800 }}>₹{selectedCycle.total_expense_inr.toLocaleString()}</div>
                  </div>
                  <div style={{ background: "rgba(0,0,0,0.25)", padding: 10, borderRadius: 8 }}>
                    <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{tr("Est./Actual Rev.", "अपेक्षित/प्रत्यक्ष उत्पन्न", "आय")}</div>
                    <div style={{ fontSize: 17, fontWeight: 800, color: "var(--accent-lime)" }}>₹{selectedCycle.effective_revenue_inr.toLocaleString()}</div>
                  </div>
                  <div style={{ background: "rgba(0,0,0,0.25)", padding: 10, borderRadius: 8 }}>
                    <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{tr("Net P&L", "निव्वळ नफा", "शुद्ध लाभ")}</div>
                    <div style={{ fontSize: 17, fontWeight: 800, color: selectedCycle.net_profit_inr >= 0 ? "#4ade80" : "#f87171" }}>
                      ₹{selectedCycle.net_profit_inr.toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* Add Expense Form */}
                <form onSubmit={handleAddExpense} className="responsive-2col-grid" style={{ gap: 8, marginBottom: 14 }}>
                  <select className="modern-select" value={expCat} onChange={(e) => setExpCat(e.target.value)}>
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {tr(c.en, c.mr, c.hi)}
                      </option>
                    ))}
                  </select>
                  <input type="number" step="1" min="1" className="modern-input" placeholder="Amount ₹" value={expAmt} onChange={(e) => setExpAmt(e.target.value)} required />
                  <input className="modern-input" placeholder={tr("Bill note (e.g. 2 bags DAP)", "तपशील", "विवरण")} value={expDesc} onChange={(e) => setExpDesc(e.target.value)} />
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <input type="date" className="modern-input" style={{ flex: 1, minWidth: 130 }} value={expDate} onChange={(e) => setExpDate(e.target.value)} required />
                    <button type="submit" className="btn-lime-pill" style={{ padding: "8px 14px", whiteSpace: "nowrap" }}>+ Add</button>
                  </div>
                </form>

                {/* Harvest quick update */}
                <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
                  <input type="number" className="modern-input" style={{ flex: 1, minWidth: 160 }} placeholder={tr("Actual sale revenue (₹)", "प्रत्यक्ष विक्री रक्कम (₹)", "वास्तविक बिक्री आय (₹)")} value={actualRev} onChange={(e) => setActualRev(e.target.value)} />
                  <button type="button" onClick={handleRecordHarvest} style={{ background: "rgba(34,197,94,0.18)", border: "1px solid #4ade80", color: "#4ade80", borderRadius: 8, padding: "8px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", minHeight: 40 }}>
                    {tr("Record Harvest", "काढणी उत्पन्न नोंदवा", "उपज आय दर्ज करें")}
                  </button>
                </div>

                {/* Expense rows */}
                <div style={{ maxHeight: 200, overflowY: "auto" }}>
                  {(selectedCycle.expenses || []).map((entry) => (
                    <div key={entry.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 0", borderBottom: "1px solid rgba(255,255,255,0.06)", fontSize: 12 }}>
                      <div>
                        <strong style={{ color: "var(--accent-lime)", textTransform: "uppercase" }}>{entry.category}</strong> · {entry.description}
                        <span style={{ color: "var(--text-muted)", marginLeft: 8 }}>{entry.expense_date}</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <strong>₹{entry.amount_inr.toLocaleString()}</strong>
                        <button type="button" onClick={() => handleDeleteExpense(entry.id)} style={{ background: "transparent", border: "none", color: "#f87171", cursor: "pointer", fontSize: 12 }}>✕</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

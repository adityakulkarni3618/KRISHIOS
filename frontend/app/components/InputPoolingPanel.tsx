"use client";

import React, { useEffect, useState } from "react";
import { AuthSession } from "./AuthSessionBar";

interface InputPool {
  id: number;
  fpo_or_organizer_name: string;
  district: string;
  input_type: string;
  item_name: string;
  unit_label: string;
  target_quantity_units: number;
  committed_units: number;
  retail_price_per_unit_inr: number;
  pooled_target_price_inr: number;
  estimated_savings_pct: number;
  status: string;
}

interface ColdStorage {
  id: string;
  name: string;
  district: string;
  facility_type: string;
  capacity_mt: number;
  commodities_supported: string[];
  tariff_inr_per_qtl_month: number;
  contact_phone: string;
}

interface Props {
  apiUrl: string;
  lang: string;
  district: string;
  session: AuthSession | null;
}

export default function InputPoolingPanel({ apiUrl, lang, district, session }: Props) {
  const tr = (en: string, mr: string, hi: string) => (lang === "mr" ? mr : lang === "hi" ? hi : en);
  const [pools, setPools] = useState<InputPool[]>([]);
  const [storages, setStorages] = useState<ColdStorage[]>([]);
  const [itemName, setItemName] = useState("DAP 18:46:0 (IFFCO)");
  const [inputType, setInputType] = useState("fertilizer");
  const [targetUnits, setTargetUnits] = useState("100");
  const [retailPrice, setRetailPrice] = useState("1350");
  const [poolPrice, setPoolPrice] = useState("1215");
  const [msg, setMsg] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const [pRes, cRes] = await Promise.all([
        fetch(`${apiUrl}/operations/input-pools`),
        fetch(`${apiUrl}/postharvest/cold-storages?district=${encodeURIComponent(district)}`),
      ]);
      if (pRes.ok) setPools(await pRes.json());
      if (cRes.ok) setStorages(await cRes.json());
    } catch {}
  };

  useEffect(() => {
    loadData();
  }, [apiUrl, district]);

  const createPool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) {
      setMsg(tr("Sign in above (Farmer/FPO) to start a cooperative buying pool.", "गट खरेदी सुरू करण्यासाठी वर लॉगिन करा.", "समूह खरीद शुरू करने के लिए ऊपर साइन इन करें।"));
      return;
    }
    const res = await fetch(`${apiUrl}/operations/input-pools`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
      body: JSON.stringify({
        district,
        input_type: inputType,
        item_name: itemName,
        unit_label: "50kg Bag",
        target_quantity_units: parseFloat(targetUnits) || 50,
        retail_price_per_unit_inr: parseFloat(retailPrice) || 1350,
        pooled_target_price_inr: parseFloat(poolPrice) || 1215,
      }),
    });
    if (res.ok) {
      setMsg(tr("Cooperative input pool created.", "सामूहिक खरेदी गट तयार झाला.", "सहकारी इनपुट पूल बनाया गया।"));
      await loadData();
    } else {
      const err = await res.json().catch(() => ({}));
      setMsg(err.detail || "Could not create pool");
    }
  };

  const joinPool = async (poolId: number) => {
    if (!session) {
      setMsg(tr("Sign in above to pledge units.", "सामील होण्यासाठी लॉगिन करा.", "शामिल होने के लिए साइन इन करें।"));
      return;
    }
    const res = await fetch(`${apiUrl}/operations/input-pools/${poolId}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
      body: JSON.stringify({ units_pledged: 10 }),
    });
    if (res.ok) {
      setMsg(tr("Pledged 10 units to cooperative pool!", "गट खरेदीमध्ये १० युनिट्स नोंदवले!", "समूह खरीद में 10 इकाइयाँ जोड़ी गईं!"));
      await loadData();
    }
  };

  return (
    <div style={{ marginTop: 22, paddingTop: 20, borderTop: "1px solid var(--border-card)" }}>
      <h4 style={{ margin: "0 0 12px 0", fontSize: 16, fontWeight: 800, color: "var(--accent-lime)" }}>
        {tr("FPO Cooperative Bulk Input Pooling & Cold Storage Directory", "FPO सामूहिक खत/बियाणे खरेदी व शीतगृह यादी", "FPO सहकारी थोक खरीद एवं कोल्ड स्टोरेज सूची")}
      </h4>
      {msg && <div style={{ fontSize: 12, color: "var(--accent-lime)", marginBottom: 10 }}>{msg}</div>}

      <form onSubmit={createPool} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8, marginBottom: 16, alignItems: "end" }}>
        <div>
          <label className="input-label">Type</label>
          <select className="modern-select" value={inputType} onChange={(e) => setInputType(e.target.value)}>
            <option value="fertilizer">Fertilizer</option>
            <option value="seed">Certified Seed</option>
            <option value="bio_input">Bio-Input</option>
            <option value="drip_kit">Drip Kit</option>
          </select>
        </div>
        <div><label className="input-label">Item</label><input className="modern-input" value={itemName} onChange={(e) => setItemName(e.target.value)} required /></div>
        <div><label className="input-label">Target Bags</label><input type="number" className="modern-input" value={targetUnits} onChange={(e) => setTargetUnits(e.target.value)} required /></div>
        <div><label className="input-label">Retail ₹</label><input type="number" className="modern-input" value={retailPrice} onChange={(e) => setRetailPrice(e.target.value)} required /></div>
        <div><label className="input-label">Pool Target ₹</label><input type="number" className="modern-input" value={poolPrice} onChange={(e) => setPoolPrice(e.target.value)} required /></div>
        <button type="submit" className="btn-lime-pill" style={{ padding: "9px 14px" }}>+ Start Pool</button>
      </form>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))", gap: 12, marginBottom: 16 }}>
        {pools.map((p) => (
          <div key={p.id} style={{ padding: 14, borderRadius: 10, background: "var(--bg-card-subtle)", border: "1px solid var(--border-card)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 700, color: "var(--accent-lime)" }}>
              <span>{p.input_type.toUpperCase()} · {p.district}</span>
              <span>Save {p.estimated_savings_pct}%</span>
            </div>
            <div style={{ fontSize: 14, fontWeight: 800, marginTop: 4 }}>{p.item_name}</div>
            <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4 }}>
              Progress: {p.committed_units} / {p.target_quantity_units} {p.unit_label} · ₹{p.pooled_target_price_inr} (Retail ₹{p.retail_price_per_unit_inr})
            </div>
            {p.status === "open" && (
              <button type="button" onClick={() => joinPool(p.id)} className="btn-lime-pill" style={{ marginTop: 8, padding: "5px 12px", fontSize: 11 }}>
                + Pledge 10 {p.unit_label}
              </button>
            )}
          </div>
        ))}
      </div>

      {storages.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
          {storages.map((cs) => (
            <div key={cs.id} style={{ padding: 12, borderRadius: 10, background: "rgba(0,0,0,0.18)", border: "1px solid var(--border-card)", fontSize: 12 }}>
              <div style={{ fontWeight: 700, color: "var(--text-primary)" }}>{cs.name}</div>
              <div style={{ color: "var(--text-secondary)", marginTop: 2 }}>{cs.facility_type} · {cs.capacity_mt} MT · ₹{cs.tariff_inr_per_qtl_month}/qtl/mo</div>
              <div style={{ color: "var(--accent-lime)", marginTop: 2 }}>{cs.commodities_supported.join(", ")} · {cs.contact_phone}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

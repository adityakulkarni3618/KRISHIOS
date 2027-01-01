"use client";

import React, { useState, useEffect } from "react";
import { AuthSession } from "./AuthSessionBar";

interface FarmProduceListing {
  id: string;
  farmer_or_fpo_name: string;
  commodity: string;
  commodity_mr: string;
  variety: string;
  quantity_available: string;
  expected_price_per_unit: string;
  quality_grade: string;
  harvest_date: string;
  village: string;
  taluka: string;
  district: string;
  contact_phone: string;
  whatsapp_enabled: boolean;
  provenance?: string;
}

interface DbProduceLot {
  id: number;
  seller_user_id: number | null;
  seller_name: string;
  seller_role: string;
  commodity: string;
  variety: string;
  quantity_quintals: number;
  expected_price_per_quintal: number;
  quality_grade: string;
  harvest_date: string;
  district: string;
  taluka: string;
  village: string;
  contact_phone: string;
  status: string;
  provenance: string;
}

interface DbBuyerDemand {
  id: number;
  buyer_user_id: number;
  buyer_name: string;
  buyer_type: string;
  organization: string;
  commodity: string;
  quantity_needed_quintals: number;
  max_price_per_quintal: number;
  preferred_district: string;
  delivery_window: string;
  quality_requirements: string;
  contact_phone: string;
  status: string;
  provenance: string;
}

interface DbInquiry {
  id: number;
  listing_id: number | null;
  demand_id: number | null;
  sender_user_id: number;
  sender_name: string;
  sender_role: string;
  offered_price_per_quintal: number | null;
  quantity_quintals: number | null;
  message: string;
  contact_phone: string;
  status: string;
}

interface InquiryMessage {
  id: number;
  inquiry_id: number;
  sender_user_id: number;
  sender_name: string;
  sender_role: string;
  body: string;
  created_at: string;
}

interface MarketplaceOrder {
  id: number;
  order_number: string;
  invoice_number: string;
  seller_user_id: number;
  seller_name: string;
  buyer_user_id: number;
  buyer_name: string;
  buyer_type: string;
  commodity: string;
  variety: string;
  quantity_quintals: number;
  unit_price_per_quintal: number;
  transport_fee_inr: number;
  total_amount_inr: number;
  delivery_district: string;
  delivery_address: string;
  tracking_status: string;
  tracking_notes: string;
  payment_status: string;
}

interface DigitalInvoice {
  invoice_number: string;
  order_number: string;
  issued_at: string;
  seller_name: string;
  buyer_name: string;
  buyer_type: string;
  delivery_district: string;
  delivery_address: string;
  line_items: Array<{
    description: string;
    quantity_quintals: number;
    unit_price_per_quintal: number;
    line_total_inr: number;
  }>;
  subtotal_inr: number;
  transport_fee_inr: number;
  gst_rate_pct: number;
  tax_note: string;
  total_payable_inr: number;
  estimated_middleman_commission_saved_inr: number;
  payment_status: string;
  tracking_status: string;
}

interface SupplyDemandMatchItem {
  listing_id: number;
  demand_id: number;
  commodity: string;
  seller_name: string;
  seller_district: string;
  buyer_name: string;
  buyer_type: string;
  organization: string;
  buyer_district: string;
  distance_km: number | null;
  ask_price_per_qtl: number;
  buyer_max_price_per_qtl: number;
  price_spread_inr: number;
  matchable_quantity_qtl: number;
  match_score_0_to_100: number;
  match_reasons: string[];
}

interface DemandForecast {
  commodity: string;
  district: string;
  active_supply_quintals: number;
  active_demand_quintals: number;
  supply_demand_gap_quintals: number;
  market_signal: string;
  reference_apmc_modal_price_inr: number | null;
  projected_7d_demand_change_pct: number | null;
  forecast_provenance: string | null;
  recommendation: string;
  disclaimer: string;
}

interface ProcessingUnitProfile {
  id: string;
  project_title: string;
  project_title_mr: string;
  target_commodities: string[];
  capacity: string;
  capacity_mr: string;
  total_project_cost_inr: number;
  pmfme_govt_subsidy_35_pct_inr: number;
  bank_term_loan_inr: number;
  farmer_own_margin_money_inr: number;
  estimated_annual_net_profit_inr: number;
  payback_period_years: number;
  key_machinery_required: string[];
  key_machinery_required_mr: string[];
  source_citation: string;
  provenance: string;
}

interface KisanBazaarModuleProps {
  district: string;
  lang: string;
  apiUrl: string;
  session: AuthSession | null;
}

export default function KisanBazaarModule({ district, lang, apiUrl, session }: KisanBazaarModuleProps) {
  const [subTab, setSubTab] = useState<"bazaar" | "demands" | "inquiries" | "orders" | "matching" | "pmfme">("bazaar");
  const [simListings, setSimListings] = useState<FarmProduceListing[]>([]);
  const [dbLots, setDbLots] = useState<DbProduceLot[]>([]);
  const [demands, setDemands] = useState<DbBuyerDemand[]>([]);
  const [inquiries, setInquiries] = useState<DbInquiry[]>([]);
  const [orders, setOrders] = useState<MarketplaceOrder[]>([]);
  const [matches, setMatches] = useState<SupplyDemandMatchItem[]>([]);
  const [forecast, setForecast] = useState<DemandForecast | null>(null);
  const [forecastCommodity, setForecastCommodity] = useState("Onion");
  const [profiles, setProfiles] = useState<ProcessingUnitProfile[]>([]);
  const [apmcBenchmarks, setApmcBenchmarks] = useState<Array<{ commodity: string; market: string; modal_price: number }>>([]);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [showAddLotForm, setShowAddLotForm] = useState(false);
  const [showAddDemandForm, setShowAddDemandForm] = useState(false);

  // Chat & Invoice states
  const [activeChatInquiryId, setActiveChatInquiryId] = useState<number | null>(null);
  const [chatMessages, setChatMessages] = useState<InquiryMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [activeInvoice, setActiveInvoice] = useState<DigitalInvoice | null>(null);

  // Lot Form State
  const [newCommodity, setNewCommodity] = useState("Red Onion");
  const [newVariety, setNewVariety] = useState("Bhima Super");
  const [newQty, setNewQty] = useState("80");
  const [newPrice, setNewPrice] = useState("2350");
  const [newGrade, setNewGrade] = useState("Grade A");
  const [newPhone, setNewPhone] = useState("9823901234");
  const [newVillage, setNewVillage] = useState("Niphad");

  // Buyer Demand Form State
  const [demBuyerType, setDemBuyerType] = useState("hotel");
  const [demOrg, setDemOrg] = useState("Sahyadri Hospitality & Retail");
  const [demCommodity, setDemCommodity] = useState("Red Onion");
  const [demQty, setDemQty] = useState("60");
  const [demMaxPrice, setDemMaxPrice] = useState("2500");
  const [demQuality, setDemQuality] = useState("Grade A, dry cured 50kg mesh bags");
  const [demPhone, setDemPhone] = useState("9823009988");

  // Quick Inquiry State
  const [inquiryTarget, setInquiryTarget] = useState<{ type: "lot" | "demand"; id: number; title: string } | null>(null);
  const [inqPrice, setInqPrice] = useState("");
  const [inqQty, setInqQty] = useState("");
  const [inqMsg, setInqMsg] = useState("");
  const [inqPhone, setInqPhone] = useState("9823001122");

  const tr = (en: string, mr: string, hi: string) => (lang === "mr" ? mr : lang === "hi" ? hi : en);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [simRes, lotsRes, demRes, profRes, matchRes, fcRes, mktRes] = await Promise.all([
        fetch(`${apiUrl}/market-linkage/bazaar-listings?district=${encodeURIComponent(district)}`),
        fetch(`${apiUrl}/market-linkage/lots`),
        fetch(`${apiUrl}/market-linkage/demands`),
        fetch(`${apiUrl}/market-linkage/processing-profiles`),
        fetch(`${apiUrl}/market-linkage/matches`),
        fetch(`${apiUrl}/market-linkage/demand-forecast?commodity=${encodeURIComponent(forecastCommodity)}&district=${encodeURIComponent(district)}`),
        fetch(`${apiUrl}/market/prices`),
      ]);
      if (simRes.ok) setSimListings(await simRes.json());
      if (lotsRes.ok) setDbLots(await lotsRes.json());
      if (demRes.ok) setDemands(await demRes.json());
      if (profRes.ok) setProfiles(await profRes.json());
      if (matchRes.ok) {
        const mdata = await matchRes.json();
        setMatches(mdata.matches || []);
      }
      if (fcRes.ok) setForecast(await fcRes.json());
      if (mktRes.ok) {
        const mk = await mktRes.json();
        setApmcBenchmarks((mk.records || []).slice(0, 4));
      }

      if (session) {
        const [inqRes, ordRes] = await Promise.all([
          fetch(`${apiUrl}/market-linkage/inquiries`, { headers: { Authorization: `Bearer ${session.token}` } }),
          fetch(`${apiUrl}/market-linkage/orders`, { headers: { Authorization: `Bearer ${session.token}` } }),
        ]);
        if (inqRes.ok) setInquiries(await inqRes.json());
        if (ordRes.ok) setOrders(await ordRes.json());
      } else {
        setInquiries([]);
        setOrders([]);
      }
    } catch (e) {
      console.error("Kisan bazaar fetch error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [apiUrl, district, session?.token, forecastCommodity]);

  const handleCreateLot = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    if (!session) {
      setStatusMsg(tr("Please sign in as Farmer or FPO above to publish a database lot.", "माल नोंदवण्यासाठी कृपया वर शेतकरी किंवा FPO म्हणून लॉगिन करा.", "फसल लॉट प्रकाशित करने के लिए कृपया ऊपर किसान या FPO के रूप में साइन इन करें।"));
      return;
    }
    const res = await fetch(`${apiUrl}/market-linkage/lots`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
      body: JSON.stringify({
        commodity: newCommodity,
        variety: newVariety,
        quantity_quintals: parseFloat(newQty) || 10,
        expected_price_per_quintal: parseFloat(newPrice) || 2000,
        quality_grade: newGrade,
        district,
        taluka: newVillage,
        village: newVillage,
        contact_phone: newPhone,
      }),
    });
    if (res.ok) {
      setShowAddLotForm(false);
      setStatusMsg(tr("Produce lot published to marketplace database.", "शेतीमाल बाजारपेठेत यशस्वीरित्या नोंदवला गेला.", "फसल लॉट सफलतापूर्वक प्रकाशित हुआ।"));
      await loadAll();
    } else {
      const err = await res.json().catch(() => ({}));
      setStatusMsg(`⚠️ ${err.detail || "Could not create lot (Farmer/FPO role required)"}`);
    }
  };

  const handleCreateDemand = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    if (!session) {
      setStatusMsg(tr("Please sign in as Buyer or FPO above to post a bulk purchase request.", "मागणी नोंदवण्यासाठी वर खरेदीदार किंवा FPO म्हणून लॉगिन करा.", "खरीद मांग पोस्ट करने के लिए खरीदार या FPO के रूप में साइन इन करें।"));
      return;
    }
    const res = await fetch(`${apiUrl}/market-linkage/demands`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
      body: JSON.stringify({
        buyer_type: demBuyerType,
        organization: demOrg,
        commodity: demCommodity,
        quantity_needed_quintals: parseFloat(demQty) || 50,
        max_price_per_quintal: parseFloat(demMaxPrice) || 4000,
        preferred_district: district,
        quality_requirements: demQuality,
        contact_phone: demPhone,
      }),
    });
    if (res.ok) {
      setShowAddDemandForm(false);
      setStatusMsg(tr("Bulk purchase request published.", "खरेदीदार मागणी नोंदवली गेली.", "खरीदार मांग प्रकाशित हुई।"));
      await loadAll();
    } else {
      const err = await res.json().catch(() => ({}));
      setStatusMsg(`⚠️ ${err.detail || "Could not post demand (Buyer/FPO role required)"}`);
    }
  };

  const handleSendInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !inquiryTarget) return;
    const res = await fetch(`${apiUrl}/market-linkage/inquiries`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
      body: JSON.stringify({
        listing_id: inquiryTarget.type === "lot" ? inquiryTarget.id : null,
        demand_id: inquiryTarget.type === "demand" ? inquiryTarget.id : null,
        offered_price_per_quintal: inqPrice ? parseFloat(inqPrice) : null,
        quantity_quintals: inqQty ? parseFloat(inqQty) : null,
        message: inqMsg,
        contact_phone: inqPhone,
      }),
    });
    if (res.ok) {
      setInquiryTarget(null);
      setInqMsg("");
      setStatusMsg(tr("Offer / inquiry sent!", "तुमचा प्रस्ताव पाठवला गेला!", "आपका प्रस्ताव भेजा गया!"));
      await loadAll();
    } else {
      const err = await res.json().catch(() => ({}));
      setStatusMsg(`⚠️ ${err.detail || "Inquiry failed"}`);
    }
  };

  const handleInquiryStatus = async (id: number, status: "accepted" | "declined") => {
    if (!session) return;
    const res = await fetch(`${apiUrl}/market-linkage/inquiries/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
      body: JSON.stringify({ status }),
    });
    if (res.ok) await loadAll();
  };

  const openChat = async (inquiryId: number) => {
    if (!session) return;
    setActiveChatInquiryId(inquiryId);
    const res = await fetch(`${apiUrl}/market-linkage/inquiries/${inquiryId}/messages`, {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    if (res.ok) setChatMessages(await res.json());
  };

  const sendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !activeChatInquiryId || !chatInput.trim()) return;
    const res = await fetch(`${apiUrl}/market-linkage/inquiries/${activeChatInquiryId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
      body: JSON.stringify({ body: chatInput.trim() }),
    });
    if (res.ok) {
      setChatInput("");
      await openChat(activeChatInquiryId);
    }
  };

  const createOrderFromInquiry = async (inq: DbInquiry) => {
    if (!session) return;
    const res = await fetch(`${apiUrl}/market-linkage/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
      body: JSON.stringify({
        inquiry_id: inq.id,
        delivery_district: district,
        delivery_address: `${district} Direct Buyer Delivery Point`,
        transport_fee_inr: 1200,
      }),
    });
    if (res.ok) {
      const ord = await res.json();
      setStatusMsg(`✅ Order ${ord.order_number} & Invoice ${ord.invoice_number} created!`);
      setSubTab("orders");
      await loadAll();
    } else {
      const err = await res.json().catch(() => ({}));
      setStatusMsg(`⚠️ ${err.detail || "Order creation failed"}`);
    }
  };

  const updateOrderStatus = async (orderId: number, tracking_status: string) => {
    if (!session) return;
    const res = await fetch(`${apiUrl}/market-linkage/orders/${orderId}/tracking`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
      body: JSON.stringify({ tracking_status, tracking_notes: `Status updated to ${tracking_status}` }),
    });
    if (res.ok) await loadAll();
  };

  const openInvoice = async (orderId: number) => {
    if (!session) return;
    const res = await fetch(`${apiUrl}/market-linkage/orders/${orderId}/invoice`, {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    if (res.ok) setActiveInvoice(await res.json());
  };

  return (
    <div className="kisan-bazaar-container">
      {/* Module Banner */}
      <div className="module-banner-header">
        <div className="banner-text">
          <div className="banner-tag">🤝 {tr("DIRECT FARMER-TO-BUYER MARKETPLACE", "थेट शेतकरी-खरेदीदार बाजारपेठ", "सीधा किसान-खरीदार बाज़ार")}</div>
          <h2 className="banner-title">
            {tr("Direct Farm-to-Retail, Hotel & Consumer Exchange", "दलालांविना थेट विक्री, ऑर्डर ट्रॅकिंग व डिजिटल बिल", "बिचौलियों के बिना सीधी बिक्री, ऑर्डर ट्रैकिंग और डिजिटल बिल")}
          </h2>
          <p className="banner-subtitle">
            {tr(
              "Connect farmers & FPOs directly with retailers, hotels, restaurants, and consumers — with supply-demand matching, chat, order tracking & digital invoices.",
              "शेतकरी थेट किरकोळ विक्रेते, हॉटेल्स, रेस्टॉरंट्स आणि ग्राहकांशी जोडले जातात — स्थानिक मागणी-पुरवठा जुळणी, चॅट व डिजिटल पावतीसह.",
              "किसान सीधे खुदरा विक्रेताओं, होटलों, रेस्तरां और उपभोक्ताओं से जुड़ते हैं — चैट, ऑर्डर ट्रैकिंग और डिजिटल चालान के साथ।"
            )}
          </p>
        </div>
        <div className="banner-metrics" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btn-add-produce" onClick={() => setShowAddLotForm(!showAddLotForm)}>
            🌾 {tr("Post Produce Lot", "शेतीमाल नोंदवा", "उपज लॉट जोड़ें")}
          </button>
          <button
            type="button"
            onClick={() => setShowAddDemandForm(!showAddDemandForm)}
            style={{ background: "rgba(245,158,11,0.2)", border: "1.5px solid #fbbf24", color: "#fde68a", borderRadius: 10, padding: "10px 14px", fontWeight: 700, cursor: "pointer" }}
          >
            🛒 {tr("Post Bulk Request", "मोठी खरेदी मागणी", "थोक खरीद मांग")}
          </button>
        </div>
      </div>

      {/* Reference APMC Benchmark Bar */}
      {apmcBenchmarks.length > 0 && (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", padding: "8px 12px", marginBottom: 14, borderRadius: 8, background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.25)", fontSize: 12 }}>
          <strong style={{ color: "#4ade80" }}>📊 {tr("APMC Reference Rates:", "संदर्भ बाजारभाव:", "संदर्भ मंडी भाव:")}</strong>
          {apmcBenchmarks.map((b, i) => (
            <span key={i} style={{ color: "var(--text-secondary)" }}>
              {b.commodity} ({b.market}): <strong style={{ color: "var(--text-primary)" }}>₹{b.modal_price}/qtl</strong>
            </span>
          ))}
        </div>
      )}

      {statusMsg && (
        <div style={{ padding: "10px 14px", borderRadius: 8, background: "rgba(212,249,54,0.08)", border: "1px solid var(--border-lime)", marginBottom: 14, fontSize: 13 }}>
          {statusMsg}
        </div>
      )}

      {/* Subtabs */}
      <div className="subtab-pills" style={{ flexWrap: "wrap" }}>
        <button className={`subtab-pill ${subTab === "bazaar" ? "active" : ""}`} onClick={() => setSubTab("bazaar")}>
          🌾 {tr(`Produce Lots (${dbLots.length + simListings.length})`, `शेतमाल (${dbLots.length + simListings.length})`, `फसल लॉट (${dbLots.length + simListings.length})`)}
        </button>
        <button className={`subtab-pill ${subTab === "demands" ? "active" : ""}`} onClick={() => setSubTab("demands")}>
          🛒 {tr(`Bulk Requests (${demands.length})`, `खरेदी मागणी (${demands.length})`, `थोक मांग (${demands.length})`)}
        </button>
        <button className={`subtab-pill ${subTab === "inquiries" ? "active" : ""}`} onClick={() => setSubTab("inquiries")}>
          💬 {tr(`Negotiations & Chat (${inquiries.length})`, `चर्चा व प्रस्ताव (${inquiries.length})`, `चैट और प्रस्ताव (${inquiries.length})`)}
        </button>
        <button className={`subtab-pill ${subTab === "orders" ? "active" : ""}`} onClick={() => setSubTab("orders")}>
          🚚 {tr(`Orders & Invoices (${orders.length})`, `ऑर्डर व बिल (${orders.length})`, `ऑर्डर व चालान (${orders.length})`)}
        </button>
        <button className={`subtab-pill ${subTab === "matching" ? "active" : ""}`} onClick={() => setSubTab("matching")}>
          🎯 {tr(`Local Match & Forecast (${matches.length})`, `मागणी-पुरवठा जुळणी (${matches.length})`, `मांग-आपूर्ति मिलान (${matches.length})`)}
        </button>
        <button className={`subtab-pill ${subTab === "pmfme" ? "active" : ""}`} onClick={() => setSubTab("pmfme")}>
          🏭 {tr("PMFME 35%", "PMFME ३५%", "PMFME 35%")}
        </button>
      </div>

      {/* ADD PRODUCE LOT FORM */}
      {showAddLotForm && (
        <div className="glass-card add-produce-card">
          <div className="form-head">
            <h4>🌾 {tr("Post Farmer / FPO Produce Lot", "शेतकरी / FPO माल विक्रीसाठी नोंदवा", "किसान / FPO उपज लॉट दर्ज करें")}</h4>
            <button onClick={() => setShowAddLotForm(false)} style={{ background: "none", border: "none", fontSize: 18, color: "var(--text-secondary)", cursor: "pointer" }}>✕</button>
          </div>
          <form onSubmit={handleCreateLot} className="produce-form-grid">
            <div className="form-group"><label>{tr("Commodity", "पीक", "फसल")}</label><input type="text" value={newCommodity} onChange={(e) => setNewCommodity(e.target.value)} required /></div>
            <div className="form-group"><label>{tr("Variety", "वाण", "किस्म")}</label><input type="text" value={newVariety} onChange={(e) => setNewVariety(e.target.value)} required /></div>
            <div className="form-group"><label>{tr("Quantity (Quintals)", "साठा (क्विंटल)", "मात्रा (क्विंटल)")}</label><input type="number" step="0.5" value={newQty} onChange={(e) => setNewQty(e.target.value)} required /></div>
            <div className="form-group"><label>{tr("Expected Price (₹/qtl)", "अपेक्षित दर (₹/क्विंटल)", "अपेक्षित मूल्य (₹/क्विंटल)")}</label><input type="number" step="10" value={newPrice} onChange={(e) => setNewPrice(e.target.value)} required /></div>
            <div className="form-group"><label>{tr("Quality Grade", "प्रत", "गुणवत्ता")}</label><input type="text" value={newGrade} onChange={(e) => setNewGrade(e.target.value)} required /></div>
            <div className="form-group"><label>{tr("Village / Taluka", "गाव / तालुका", "गाँव / तहसील")}</label><input type="text" value={newVillage} onChange={(e) => setNewVillage(e.target.value)} required /></div>
            <div className="form-group"><label>{tr("Phone / WhatsApp", "फोन नंबर", "फोन नंबर")}</label><input type="text" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} required /></div>
            <div className="form-actions" style={{ gridColumn: "1 / -1", marginTop: 8 }}>
              <button type="submit" className="btn-submit-lot">✅ {tr("Publish Lot", "बाजारपेठेत प्रसिद्ध करा", "प्रकाशित करें")}</button>
            </div>
          </form>
        </div>
      )}

      {/* ADD BUYER DEMAND FORM */}
      {showAddDemandForm && (
        <div className="glass-card add-produce-card">
          <div className="form-head">
            <h4>🛒 {tr("Post Bulk Purchase Request (Retailer / Hotel / Restaurant / Consumer)", "खरेदी मागणी नोंदवा", "थोक खरीद मांग पोस्ट करें")}</h4>
            <button onClick={() => setShowAddDemandForm(false)} style={{ background: "none", border: "none", fontSize: 18, color: "var(--text-secondary)", cursor: "pointer" }}>✕</button>
          </div>
          <form onSubmit={handleCreateDemand} className="produce-form-grid">
            <div className="form-group">
              <label>{tr("Buyer Segment", "खरेदीदार प्रकार", "खरीदार प्रकार")}</label>
              <select value={demBuyerType} onChange={(e) => setDemBuyerType(e.target.value)}>
                <option value="retailer">Retailer (किरकोळ विक्रेता)</option>
                <option value="hotel">Hotel (हॉटेल)</option>
                <option value="restaurant">Restaurant (रेस्टॉरंट)</option>
                <option value="consumer">Direct Consumer Group (ग्राहक गट)</option>
                <option value="processor">Food Processor (प्रक्रिया उद्योग)</option>
              </select>
            </div>
            <div className="form-group"><label>{tr("Organization / Name", "संस्था / कंपनी", "संगठन")}</label><input type="text" value={demOrg} onChange={(e) => setDemOrg(e.target.value)} required /></div>
            <div className="form-group"><label>{tr("Commodity Needed", "आवश्यक पीक", "आवश्यक फसल")}</label><input type="text" value={demCommodity} onChange={(e) => setDemCommodity(e.target.value)} required /></div>
            <div className="form-group"><label>{tr("Quantity Needed (qtl)", "आवश्यक प्रमाण (क्विंटल)", "मात्रा (क्विंटल)")}</label><input type="number" step="1" value={demQty} onChange={(e) => setDemQty(e.target.value)} required /></div>
            <div className="form-group"><label>{tr("Max Offer Price (₹/qtl)", "कमाल दर (₹/क्विंटल)", "अधिकतम दर (₹/क्विंटल)")}</label><input type="number" step="10" value={demMaxPrice} onChange={(e) => setDemMaxPrice(e.target.value)} required /></div>
            <div className="form-group"><label>{tr("Quality Specs", "गुणवत्ता अटी", "गुणवत्ता मानक")}</label><input type="text" value={demQuality} onChange={(e) => setDemQuality(e.target.value)} required /></div>
            <div className="form-group"><label>{tr("Contact Phone", "संपर्क फोन", "संपर्क फोन")}</label><input type="text" value={demPhone} onChange={(e) => setDemPhone(e.target.value)} required /></div>
            <div className="form-actions" style={{ gridColumn: "1 / -1", marginTop: 8 }}>
              <button type="submit" className="btn-submit-lot">✅ {tr("Publish Bulk Request", "मागणी प्रसिद्ध करा", "मांग प्रकाशित करें")}</button>
            </div>
          </form>
        </div>
      )}

      {/* QUICK INQUIRY FORM */}
      {inquiryTarget && (
        <div className="glass-card add-produce-card" style={{ border: "1.5px solid var(--accent-lime)" }}>
          <div className="form-head">
            <h4>💬 {tr("Send Offer / Inquiry", "प्रस्ताव पाठवा", "प्रस्ताव भेजें")}: {inquiryTarget.title}</h4>
            <button onClick={() => setInquiryTarget(null)} style={{ background: "none", border: "none", fontSize: 18, color: "var(--text-secondary)", cursor: "pointer" }}>✕</button>
          </div>
          <form onSubmit={handleSendInquiry} className="produce-form-grid">
            <div className="form-group"><label>{tr("Offer Price (₹/qtl)", "दर प्रस्ताव (₹/क्विंटल)", "प्रस्तावित मूल्य (₹/क्विंटल)")}</label><input type="number" step="10" value={inqPrice} onChange={(e) => setInqPrice(e.target.value)} required /></div>
            <div className="form-group"><label>{tr("Quantity (qtl)", "प्रमाण (क्विंटल)", "मात्रा (क्विंटल)")}</label><input type="number" step="1" value={inqQty} onChange={(e) => setInqQty(e.target.value)} required /></div>
            <div className="form-group"><label>{tr("Contact Phone", "फोन नंबर", "फोन नंबर")}</label><input type="text" value={inqPhone} onChange={(e) => setInqPhone(e.target.value)} required /></div>
            <div className="form-group" style={{ gridColumn: "1 / -1" }}><label>{tr("Message", "संदेश", "संदेश")}</label><input type="text" value={inqMsg} onChange={(e) => setInqMsg(e.target.value)} placeholder="Ready for immediate farm-gate pickup..." /></div>
            <div className="form-actions" style={{ gridColumn: "1 / -1" }}><button type="submit" className="btn-submit-lot">🚀 {tr("Send Offer", "प्रस्ताव पाठवा", "प्रस्ताव भेजें")}</button></div>
          </form>
        </div>
      )}

      {loading && <div className="loading-spinner">⌛ {tr("Loading marketplace...", "बाजारपेठ लोड होत आहे...", "लोड हो रहा है...")}</div>}

      {/* SUBTAB 1: PRODUCE LOTS */}
      {!loading && subTab === "bazaar" && (
        <div className="bazaar-listings-grid">
          {dbLots.map((lot) => (
            <div key={`db-${lot.id}`} className="glass-card produce-lot-card" style={{ border: "1px solid var(--border-lime)" }}>
              <div className="lot-card-top">
                <span className="source-chip">📍 {lot.village || lot.district}, {lot.district}</span>
                <span className="prov-badge live">{lot.provenance}</span>
                <span style={{ background: "rgba(34,197,94,0.16)", color: "#4ade80", padding: "2px 8px", borderRadius: 4, fontSize: 11, fontWeight: 700 }}>
                  {lot.seller_role.toUpperCase()} · {lot.status.toUpperCase()}
                </span>
              </div>
              <div className="lot-main-info" style={{ margin: "10px 0" }}>
                <h3 className="lot-crop-name" style={{ fontSize: 18, fontWeight: 800, color: "var(--text-primary)" }}>{lot.commodity}</h3>
                <div className="lot-variety" style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                  {lot.variety} • {lot.quality_grade} • {lot.seller_name}
                </div>
              </div>
              <div className="lot-pricing-strip">
                <div className="price-item"><span className="p-lbl">{tr("Ask Price", "दर", "अपेक्षित भाव")}</span><span className="p-val highlight">₹{lot.expected_price_per_quintal}/qtl</span></div>
                <div className="price-item"><span className="p-lbl">{tr("Quantity", "साठा", "मात्रा")}</span><span className="p-val">{lot.quantity_quintals} qtl</span></div>
              </div>
              <div className="lot-contact-actions">
                <button
                  type="button"
                  className="btn-call-farmer"
                  onClick={() => {
                    if (!session) {
                      setStatusMsg(tr("Sign in above to send an offer on this lot.", "प्रस्ताव पाठवण्यासाठी वर लॉगिन करा.", "प्रस्ताव भेजने के लिए ऊपर साइन इन करें।"));
                      return;
                    }
                    setInqPrice(String(lot.expected_price_per_quintal));
                    setInqQty(String(lot.quantity_quintals));
                    setInquiryTarget({ type: "lot", id: lot.id, title: `${lot.commodity} (${lot.seller_name})` });
                  }}
                >
                  💬 {tr("Make Offer / Chat", "प्रस्ताव / चर्चा", "प्रस्ताव / चैट")}
                </button>
                <a href={`tel:${lot.contact_phone}`} className="btn-wa-farmer">📞 {lot.contact_phone}</a>
              </div>
            </div>
          ))}

          {simListings.map((item) => (
            <div key={item.id} className="glass-card produce-lot-card">
              <div className="lot-card-top">
                <span className="source-chip">📍 {item.village}, {item.taluka}, {item.district}</span>
                <span className="prov-badge simulated">SIMULATED</span>
              </div>
              <div className="lot-main-info" style={{ margin: "10px 0" }}>
                <h3 className="lot-crop-name" style={{ fontSize: 18, fontWeight: 800, color: "var(--text-primary)" }}>{lang === "mr" ? item.commodity_mr : item.commodity}</h3>
                <div className="lot-variety" style={{ fontSize: 13, color: "var(--text-secondary)" }}>{item.variety} • {item.quality_grade}</div>
              </div>
              <div className="lot-pricing-strip">
                <div className="price-item"><span className="p-lbl">{tr("Farm Price", "शेतकरी थेट भाव", "अपेक्षित दर")}</span><span className="p-val highlight">{item.expected_price_per_unit}</span></div>
                <div className="price-item"><span className="p-lbl">{tr("Quantity", "उपलब्ध साठा", "मात्रा")}</span><span className="p-val">{item.quantity_available}</span></div>
              </div>
              <div className="lot-contact-actions">
                <a href={`tel:${item.contact_phone}`} className="btn-call-farmer">📞 {item.farmer_or_fpo_name}</a>
                {item.whatsapp_enabled && (
                  <a href={`https://wa.me/91${item.contact_phone}?text=Namaskar%20${encodeURIComponent(item.farmer_or_fpo_name)},%20interested%20in%20${encodeURIComponent(item.commodity)}%20on%20KRISHIOS`} target="_blank" rel="noreferrer" className="btn-wa-farmer">💬 WhatsApp</a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SUBTAB 2: BULK PURCHASE REQUESTS */}
      {!loading && subTab === "demands" && (
        <div className="bazaar-listings-grid">
          {demands.length === 0 ? (
            <div className="glass-card" style={{ gridColumn: "1 / -1", padding: 24, textAlign: "center", color: "var(--text-secondary)" }}>
              {tr("No active bulk requests yet. Click 'Post Bulk Request' above (as Buyer/FPO) to create one.", "सध्या कोणत्याही खरेदीदार मागण्या नाहीत.", "अभी कोई सक्रिय खरीद मांग नहीं है।")}
            </div>
          ) : (
            demands.map((d) => (
              <div key={d.id} className="glass-card produce-lot-card">
                <div className="lot-card-top">
                  <span className="source-chip">📍 {d.preferred_district}</span>
                  <span className="prov-badge live">{d.buyer_type.toUpperCase()}</span>
                </div>
                <div className="lot-main-info" style={{ margin: "10px 0" }}>
                  <h3 className="lot-crop-name" style={{ fontSize: 18, fontWeight: 800, color: "var(--text-primary)" }}>{tr("Wanted:", "मागणी:", "आवश्यक:")} {d.commodity}</h3>
                  <div className="lot-variety" style={{ fontSize: 13, color: "var(--text-secondary)" }}>{d.organization || d.buyer_name} • {d.quality_requirements}</div>
                </div>
                <div className="lot-pricing-strip">
                  <div className="price-item"><span className="p-lbl">{tr("Max Offer", "कमाल दर", "अधिकतम मूल्य")}</span><span className="p-val highlight">₹{d.max_price_per_quintal}/qtl</span></div>
                  <div className="price-item"><span className="p-lbl">{tr("Needed", "प्रमाण", "मात्रा")}</span><span className="p-val">{d.quantity_needed_quintals} qtl</span></div>
                  <div className="price-item"><span className="p-lbl">{tr("Window", "कालावधी", "समय")}</span><span className="p-val" style={{ fontSize: 11 }}>{d.delivery_window}</span></div>
                </div>
                <div className="lot-contact-actions">
                  <button
                    type="button"
                    className="btn-call-farmer"
                    onClick={() => {
                      if (!session) {
                        setStatusMsg(tr("Sign in above to respond with supply.", "पुरवठा प्रस्ताव पाठवण्यासाठी वर लॉगिन करा.", "आपूर्ति प्रस्ताव भेजने के लिए साइन इन करें।"));
                        return;
                      }
                      setInqPrice(String(d.max_price_per_quintal));
                      setInqQty(String(Math.min(50, d.quantity_needed_quintals)));
                      setInquiryTarget({ type: "demand", id: d.id, title: `${d.commodity} (${d.organization || d.buyer_name})` });
                    }}
                  >
                    🌾 {tr("Offer Supply", "माल पुरवठा प्रस्ताव", "आपूर्ति प्रस्ताव दें")}
                  </button>
                  <a href={`tel:${d.contact_phone}`} className="btn-wa-farmer">📞 {d.contact_phone}</a>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* SUBTAB 3: NEGOTIATIONS & CHAT */}
      {!loading && subTab === "inquiries" && (
        <div className="glass-card" style={{ padding: 20 }}>
          {!session ? (
            <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
              🔐 {tr("Sign in above to view offers, chat with buyers/farmers, and place orders.", "व्यवहार पाहण्यासाठी व चर्चा करण्यासाठी वर लॉगिन करा.", "सौदे देखने और चैट करने के लिए साइन इन करें।")}
            </div>
          ) : inquiries.length === 0 ? (
            <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>{tr("No offers or inquiries yet.", "अद्याप कोणतेही प्रस्ताव नाहीत.", "अभी तक कोई प्रस्ताव नहीं है।")}</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {inquiries.map((inq) => (
                <div key={inq.id} style={{ padding: 14, borderRadius: 10, border: "1px solid var(--border-card)", background: "rgba(0,0,0,0.2)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 800, color: "var(--accent-lime)" }}>
                        {inq.sender_name} ({inq.sender_role.toUpperCase()}) · {inq.listing_id ? `Lot #${inq.listing_id}` : `Request #${inq.demand_id}`}
                      </div>
                      <div style={{ fontSize: 13, color: "var(--text-primary)", marginTop: 4 }}>
                        {inq.offered_price_per_quintal ? `₹${inq.offered_price_per_quintal}/qtl` : ""} {inq.quantity_quintals ? `· ${inq.quantity_quintals} qtl` : ""} · 📞 {inq.contact_phone}
                      </div>
                      {inq.message && <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>{inq.message}</div>}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <span className="prov-badge curated">{inq.status.toUpperCase()}</span>
                      <button type="button" onClick={() => openChat(inq.id)} style={{ background: "rgba(59,130,246,0.18)", border: "1px solid #60a5fa", color: "#93c5fd", borderRadius: 20, padding: "6px 12px", fontSize: 12, cursor: "pointer" }}>
                        💬 {tr("Chat", "चर्चा", "चैट")}
                      </button>
                      {inq.status === "pending" && inq.sender_user_id !== session.userId && (
                        <>
                          <button type="button" onClick={() => handleInquiryStatus(inq.id, "accepted")} className="btn-lime-pill" style={{ padding: "6px 12px", fontSize: 12 }}>✓ {tr("Accept", "स्वीकारा", "स्वीकार करें")}</button>
                          <button type="button" onClick={() => handleInquiryStatus(inq.id, "declined")} style={{ background: "rgba(239,68,68,0.18)", border: "1px solid #ef4444", color: "#fca5a5", borderRadius: 20, padding: "6px 12px", fontSize: 12, cursor: "pointer" }}>✕ {tr("Decline", "नाकारा", "अस्वीकार")}</button>
                        </>
                      )}
                      {inq.status === "accepted" && (
                        <button type="button" onClick={() => createOrderFromInquiry(inq)} className="btn-lime-pill" style={{ padding: "6px 12px", fontSize: 12 }}>
                          🧾 {tr("Create Order & Invoice", "ऑर्डर व बिल बनवा", "ऑर्डर व चालान बनाएं")}
                        </button>
                      )}
                    </div>
                  </div>

                  {activeChatInquiryId === inq.id && (
                    <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid rgba(255,255,255,0.08)" }}>
                      <div style={{ maxHeight: 160, overflowY: "auto", marginBottom: 8 }}>
                        {chatMessages.length === 0 ? (
                          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{tr("No messages yet. Start negotiating below.", "अद्याप संदेश नाहीत.", "अभी तक कोई संदेश नहीं है।")}</div>
                        ) : (
                          chatMessages.map((m) => (
                            <div key={m.id} style={{ fontSize: 12, marginBottom: 6 }}>
                              <strong style={{ color: "var(--accent-lime)" }}>{m.sender_name}:</strong> {m.body}
                            </div>
                          ))
                        )}
                      </div>
                      <form onSubmit={sendChatMessage} style={{ display: "flex", gap: 8 }}>
                        <input className="modern-input" value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder={tr("Write message about grade, bags, or pickup...", "प्रत, पॅकिंग किंवा डिलिव्हरीबद्दल संदेश लिहा...", "संदेश लिखें...")} />
                        <button type="submit" className="btn-lime-pill" style={{ padding: "6px 14px", fontSize: 12 }}>{tr("Send", "पाठवा", "भेजें")}</button>
                      </form>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 4: ORDERS & DIGITAL INVOICES */}
      {!loading && subTab === "orders" && (
        <div className="glass-card" style={{ padding: 20 }}>
          {!session ? (
            <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>🔐 {tr("Sign in above to track orders and view digital invoices.", "ऑर्डर ट्रॅकिंग व डिजिटल बिलासाठी लॉगिन करा.", "ऑर्डर और चालान देखने के लिए साइन इन करें।")}</div>
          ) : orders.length === 0 ? (
            <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>{tr("No orders yet. Accept an offer in Negotiations and click 'Create Order & Invoice'.", "अद्याप कोणतेही ऑर्डर नाहीत.", "अभी तक कोई ऑर्डर नहीं है।")}</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {orders.map((ord) => (
                <div key={ord.id} style={{ padding: 14, borderRadius: 10, border: "1px solid var(--border-card)", background: "rgba(0,0,0,0.22)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 8 }}>
                    <div>
                      <strong style={{ color: "var(--accent-lime)" }}>{ord.order_number}</strong> · {ord.commodity} ({ord.quantity_quintals} qtl @ ₹{ord.unit_price_per_quintal})
                      <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                        Seller: {ord.seller_name} → Buyer: {ord.buyer_name} ({ord.buyer_type}) · Total: <strong>₹{ord.total_amount_inr.toLocaleString()}</strong>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                      <span className="prov-badge live">{ord.tracking_status.toUpperCase()}</span>
                      <button type="button" onClick={() => openInvoice(ord.id)} className="btn-lime-pill" style={{ padding: "6px 12px", fontSize: 12 }}>
                        🧾 {ord.invoice_number}
                      </button>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", fontSize: 11 }}>
                    {["confirmed", "packed", "dispatched", "in_transit", "delivered"].map((step) => (
                      <button
                        key={step}
                        type="button"
                        onClick={() => updateOrderStatus(ord.id, step)}
                        style={{
                          padding: "4px 10px",
                          borderRadius: 6,
                          border: ord.tracking_status === step ? "1px solid var(--accent-lime)" : "1px solid rgba(255,255,255,0.12)",
                          background: ord.tracking_status === step ? "rgba(212,249,54,0.15)" : "transparent",
                          color: ord.tracking_status === step ? "var(--accent-lime)" : "var(--text-muted)",
                          cursor: "pointer",
                        }}
                      >
                        {step.replace("_", " ").toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeInvoice && (
            <div className="printable-sheet" style={{ marginTop: 18, padding: 18, borderRadius: 12, border: "2px solid var(--accent-lime)", background: "rgba(8,22,12,0.9)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                <h4 style={{ margin: 0, color: "var(--accent-lime)" }}>🧾 DIGITAL INVOICE · {activeInvoice.invoice_number}</h4>
                <div className="no-print" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="btn-lime-pill"
                    style={{ padding: "4px 12px", fontSize: 11 }}
                  >
                    🖨️ {tr("Print / PDF", "प्रिंट / PDF", "प्रिंट / PDF")}
                  </button>
                  <button type="button" onClick={() => setActiveInvoice(null)} style={{ background: "none", border: "none", color: "#fff", cursor: "pointer", fontSize: 16 }}>✕</button>
                </div>
              </div>
              <div style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 10 }}>
                Order: <strong>{activeInvoice.order_number}</strong> · Seller: <strong>{activeInvoice.seller_name}</strong> · Buyer: <strong>{activeInvoice.buyer_name}</strong> ({activeInvoice.buyer_type}) · Delivery: {activeInvoice.delivery_address}
              </div>
              {activeInvoice.line_items.map((li, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "6px 0", borderTop: "1px solid rgba(255,255,255,0.08)" }}>
                  <span>{li.description} ({li.quantity_quintals} qtl × ₹{li.unit_price_per_quintal})</span>
                  <strong>₹{li.line_total_inr.toLocaleString()}</strong>
                </div>
              ))}
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, paddingTop: 6, color: "var(--text-secondary)" }}>
                <span>Transport Fee</span><span>₹{activeInvoice.transport_fee_inr.toLocaleString()}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15, fontWeight: 800, paddingTop: 8, color: "var(--accent-lime)" }}>
                <span>Total Payable (GST {activeInvoice.gst_rate_pct}%)</span><span>₹{activeInvoice.total_payable_inr.toLocaleString()}</span>
              </div>
              <div style={{ fontSize: 11, color: "#4ade80", marginTop: 6 }}>
                💰 Estimated Intermediary Commission Saved (~6%): ₹{activeInvoice.estimated_middleman_commission_saved_inr.toLocaleString()} · {activeInvoice.tax_note}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 5: LOCAL SUPPLY-DEMAND MATCHING & FORECAST */}
      {!loading && subTab === "matching" && (
        <div className="glass-card" style={{ padding: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 16 }}>
            <h4 style={{ margin: 0, color: "var(--accent-lime)" }}>🎯 {tr(`Local Supply-Demand Match & Forecast (${district})`, `स्थानिक मागणी-पुरवठा जुळणी व अंदाज (${district})`, `स्थानीय मांग-आपूर्ति मिलान व पूर्वानुमान (${district})`)}</h4>
            <select className="modern-select" style={{ width: 160 }} value={forecastCommodity} onChange={(e) => setForecastCommodity(e.target.value)}>
              <option value="Onion">Onion</option>
              <option value="Soybean">Soybean</option>
              <option value="Cotton">Cotton</option>
              <option value="Tomato">Tomato</option>
            </select>
          </div>

          {forecast && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12, marginBottom: 18, padding: 14, borderRadius: 10, background: "rgba(0,0,0,0.22)", border: "1px solid var(--border-card)" }}>
              <div><div style={{ fontSize: 11, color: "var(--text-muted)" }}>Active Supply</div><div style={{ fontSize: 18, fontWeight: 800 }}>{forecast.active_supply_quintals} qtl</div></div>
              <div><div style={{ fontSize: 11, color: "var(--text-muted)" }}>Open Buyer Demand</div><div style={{ fontSize: 18, fontWeight: 800, color: "var(--accent-lime)" }}>{forecast.active_demand_quintals} qtl</div></div>
              <div><div style={{ fontSize: 11, color: "var(--text-muted)" }}>Market Signal</div><div style={{ fontSize: 14, fontWeight: 800, color: "#4ade80" }}>{forecast.market_signal.replaceAll("_", " ")}</div></div>
              <div><div style={{ fontSize: 11, color: "var(--text-muted)" }}>7D Trend ({forecast.forecast_provenance || "OFF"})</div><div style={{ fontSize: 18, fontWeight: 800 }}>{forecast.projected_7d_demand_change_pct != null ? `${forecast.projected_7d_demand_change_pct > 0 ? "+" : ""}${forecast.projected_7d_demand_change_pct}%` : "N/A"}</div></div>
              <div style={{ gridColumn: "1 / -1", fontSize: 12, color: "var(--text-secondary)" }}>{forecast.recommendation}</div>
            </div>
          )}

          {matches.length === 0 ? (
            <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>{tr("Post at least one Produce Lot and one Bulk Request for the same crop to see local matches.", "जुळणी पाहण्यासाठी एकाच पिकाचा माल व खरेदी मागणी नोंदवा.", "मिलान देखने के लिए एक ही फसल का लॉट और मांग पोस्ट करें।")}</div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(270px, 1fr))", gap: 12 }}>
              {matches.map((m) => (
                <div key={`${m.listing_id}-${m.demand_id}`} style={{ padding: 14, borderRadius: 10, border: "1px solid var(--border-lime)", background: "rgba(212,249,54,0.05)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 800, color: "var(--accent-lime)" }}>
                    <span>{m.commodity}</span>
                    <span>Match: {m.match_score_0_to_100}%</span>
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 700, marginTop: 6 }}>{m.seller_name} ({m.seller_district}) → {m.organization || m.buyer_name} ({m.buyer_type})</div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4 }}>
                    Ask: ₹{m.ask_price_per_qtl} · Max Bid: ₹{m.buyer_max_price_per_qtl} · Overlap: {m.matchable_quantity_qtl} qtl {m.distance_km != null ? `· ~${m.distance_km} km` : ""}
                  </div>
                  <div style={{ fontSize: 11, color: "#86efac", marginTop: 4 }}>{m.match_reasons.join(" · ")}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 6: PMFME FOOD PROCESSING */}
      {!loading && subTab === "pmfme" && (
        <div className="pmfme-grid">
          {profiles.map((prof) => (
            <div key={prof.id} className="glass-card pmfme-card">
              <div className="card-top-header">
                <span className="source-chip">🏛️ {prof.provenance} • {prof.source_citation}</span>
                <span className="subsidy-chip" style={{ background: "rgba(34, 197, 94, 0.2)", color: "#4ade80", padding: "3px 8px", borderRadius: 4, fontWeight: 800, fontSize: 12 }}>💰 ३५% शासकीय अनुदान</span>
              </div>
              <h3 className="unit-title" style={{ fontSize: 18, fontWeight: 800, color: "var(--text-primary)", margin: "4px 0" }}>{lang === "mr" ? prof.project_title_mr : prof.project_title}</h3>
              <p className="unit-raw" style={{ fontSize: 13, color: "var(--text-secondary)" }}>🌾 {tr("Raw Input", "कच्चा माल", "कच्चा माल")}: <strong>{prof.target_commodities.join(", ")}</strong></p>
              <div style={{ fontSize: 12, color: "var(--accent-lime)", marginBottom: 12 }}>⚡ {tr("Capacity", "प्रकल्प क्षमता", "क्षमता")}: {lang === "mr" ? prof.capacity_mr : prof.capacity}</div>
              <div className="financial-breakdown-box">
                <div className="f-row"><span>{tr("Total Project Cost", "एकूण प्रकल्प भांडवल", "कुल परियोजना लागत")}:</span><strong>₹{(prof.total_project_cost_inr / 100000).toFixed(2)} लाख</strong></div>
                <div className="f-row highlight-subsidy"><span>{tr("PMFME Subsidy (35%)", "शासकीय अनुदान (३५%)", "PMFME सब्सिडी (35%)")}:</span><strong>- ₹{(prof.pmfme_govt_subsidy_35_pct_inr / 100000).toFixed(2)} लाख</strong></div>
                <div className="f-row"><span>{tr("Own Margin (10%)", "शेतकरी स्वतःचे भांडवल (१०%)", "स्वयं मार्जिन (10%)")}:</span><strong>₹{(prof.farmer_own_margin_money_inr / 100000).toFixed(2)} लाख</strong></div>
                <div className="f-row"><span>{tr("Bank Term Loan", "बँक मुदत कर्ज", "बैंक ऋण")}:</span><strong>₹{(prof.bank_term_loan_inr / 100000).toFixed(2)} लाख</strong></div>
              </div>
              <div className="profit-metric-box">
                <div className="profit-lbl">{tr("Estimated Annual Net Profit", "अंदाजे निव्वळ वार्षिक नफा", "अनुमानित वार्षिक शुद्ध लाभ")}</div>
                <div className="profit-val">₹{(prof.estimated_annual_net_profit_inr / 100000).toFixed(2)} लाख <small>/वर्ष</small></div>
                <div className="payback-sub">⏳ {tr(`Payback period: ${prof.payback_period_years} years`, `भांडवल परतफेड कालावधी: ${prof.payback_period_years} वर्षे`, `पेबैक अवधि: ${prof.payback_period_years} वर्ष`)}</div>
              </div>
              <div className="machinery-section" style={{ margin: "14px 0" }}>
                <div className="mach-head" style={{ fontSize: 12, fontWeight: 700, color: "var(--text-secondary)" }}>⚙️ {tr("Key Equipment", "समाविष्ट प्रमुख यंत्रसामग्री", "प्रमुख मशीनरी")}:</div>
                <ul className="mach-list" style={{ paddingLeft: 18, fontSize: 12, marginTop: 4, color: "var(--text-primary)" }}>
                  {(lang === "mr" ? prof.key_machinery_required_mr : prof.key_machinery_required).map((m, idx) => <li key={idx}>{m}</li>)}
                </ul>
              </div>
              <div className="pmfme-action">
                <a href="https://pmfme.mofpi.gov.in" target="_blank" rel="noreferrer" className="btn-pmfme-apply">🌐 {tr("Apply on PMFME Portal", "PMFME अधिकृत पोर्टलवर अर्ज करा", "PMFME पोर्टल पर आवेदन करें")}</a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

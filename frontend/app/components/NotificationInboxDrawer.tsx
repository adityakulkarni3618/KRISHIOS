"use client";

import React, { useEffect, useState } from "react";
import { AuthSession } from "./AuthSessionBar";

interface AlertItem {
  id: string;
  category: "weather" | "iot" | "marketplace";
  severity: "CRITICAL" | "WARNING" | "WATCH" | "INFO";
  title: string;
  title_mr: string;
  title_hi: string;
  message: string;
  message_mr: string;
  message_hi: string;
  target_tab: "weather" | "farms" | "kisan_bazaar";
  provenance: string;
  source_label: string;
  timestamp: string;
}

interface InboxData {
  district: string;
  total_count: number;
  critical_count: number;
  warning_count: number;
  items: AlertItem[];
}

interface Props {
  apiUrl: string;
  lang: string;
  district: string;
  session: AuthSession | null;
  onNavigateTab: (tab: string) => void;
}

export default function NotificationInboxDrawer({ apiUrl, lang, district, session, onNavigateTab }: Props) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<InboxData | null>(null);
  const [loading, setLoading] = useState(false);

  const tr = (en: string, mr: string, hi: string) => (lang === "mr" ? mr : lang === "hi" ? hi : en);

  const fetchInbox = async () => {
    setLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (session?.token) {
        headers.Authorization = `Bearer ${session.token}`;
      }
      const res = await fetch(`${apiUrl}/notifications/inbox?district=${encodeURIComponent(district)}`, {
        headers,
      });
      if (res.ok) {
        setData(await res.json());
      }
    } catch {
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInbox();
  }, [apiUrl, district, session?.token]);

  const badgeCount = data?.total_count ?? 0;
  const criticalCount = data?.critical_count ?? 0;

  return (
    <div className="no-print" style={{ marginBottom: 14 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <button
          type="button"
          onClick={() => {
            const next = !open;
            setOpen(next);
            if (next) fetchInbox();
          }}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "8px 14px",
            borderRadius: 999,
            border: criticalCount > 0 ? "1px solid #ef4444" : "1px solid var(--border-card)",
            background: criticalCount > 0 ? "rgba(239, 68, 68, 0.14)" : "var(--bg-card-subtle)",
            color: "var(--text-primary)",
            fontSize: 12.5,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          <span>🔔 {tr("Alert Inbox", "सूचना केंद्र", "सूचना केंद्र")}</span>
          <span
            style={{
              background: criticalCount > 0 ? "#ef4444" : "var(--accent-lime)",
              color: criticalCount > 0 ? "#fff" : "#08160c",
              borderRadius: 999,
              padding: "1px 8px",
              fontSize: 11,
              fontWeight: 800,
            }}
          >
            {badgeCount}
          </span>
          <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>
            {open ? "▲" : "▼"}
          </span>
        </button>

        {open && (
          <button
            type="button"
            onClick={fetchInbox}
            style={{
              background: "transparent",
              border: "1px solid var(--border-card)",
              color: "var(--text-secondary)",
              padding: "5px 10px",
              borderRadius: 8,
              fontSize: 11,
              cursor: "pointer",
            }}
          >
            {loading ? "..." : tr("Refresh", "रिफ्रेश करा", "रीफ्रेश")}
          </button>
        )}
      </div>

      {open && (
        <div
          style={{
            marginTop: 10,
            padding: 14,
            borderRadius: "var(--radius-md)",
            background: "var(--bg-card-subtle)",
            border: "1px solid var(--border-card)",
            display: "grid",
            gap: 10,
          }}
        >
          {!data || data.items.length === 0 ? (
            <div style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
              {tr(
                "No urgent weather, IoT sensor, or bazaar alerts right now.",
                "सध्या कोणतीही तातडीची हवामान, IoT किंवा बाजार सूचना नाही.",
                "अभी कोई अत्यावश्यक मौसम, IoT या बाज़ार सूचना नहीं है।"
              )}
            </div>
          ) : (
            data.items.map((item) => {
              const title = lang === "mr" ? item.title_mr : lang === "hi" ? item.title_hi : item.title;
              const message = lang === "mr" ? item.message_mr : lang === "hi" ? item.message_hi : item.message;
              const sevColor =
                item.severity === "CRITICAL"
                  ? "#fca5a5"
                  : item.severity === "WARNING" || item.severity === "WATCH"
                  ? "#fde68a"
                  : "#86efac";
              return (
                <div
                  key={item.id}
                  style={{
                    padding: 12,
                    borderRadius: 10,
                    background: "rgba(0,0,0,0.18)",
                    border: "1px solid var(--border-card)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    flexWrap: "wrap",
                    gap: 10,
                  }}
                >
                  <div style={{ flex: "1 1 240px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginBottom: 4 }}>
                      <span style={{ fontSize: 10.5, fontWeight: 800, color: sevColor }}>[{item.severity}]</span>
                      <span style={{ fontSize: 10.5, color: "var(--accent-lime)", fontWeight: 700 }}>
                        {item.category.toUpperCase()}
                      </span>
                      <span style={{ fontSize: 10, color: "var(--text-muted)" }}>
                        {item.provenance} · {item.source_label}
                      </span>
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)" }}>{title}</div>
                    <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>{message}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateTab(item.target_tab);
                      setOpen(false);
                    }}
                    className="btn-lime-pill"
                    style={{ padding: "5px 12px", fontSize: 11 }}
                  >
                    {tr("Open", "उघडा", "खोलें")} →
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

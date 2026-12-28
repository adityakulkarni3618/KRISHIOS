"use client";

import React, { useState } from "react";

export interface AuthSession {
  token: string;
  role: string;
  username: string;
  userId: number;
}

interface AuthSessionBarProps {
  apiUrl: string;
  lang: string;
  session: AuthSession | null;
  onSessionChange: (session: AuthSession | null) => void;
}

export default function AuthSessionBar({ apiUrl, lang, session, onSessionChange }: AuthSessionBarProps) {
  const [mode, setMode] = useState<"closed" | "login" | "register">("closed");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<"farmer" | "fpo" | "buyer">("farmer");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const label = (en: string, mr: string, hi: string) => (lang === "mr" ? mr : lang === "hi" ? hi : en);

  const saveSession = (data: any) => {
    const next: AuthSession = {
      token: data.access_token,
      role: data.role,
      username: data.username,
      userId: data.user_id,
    };
    try {
      localStorage.setItem("krishios_auth", JSON.stringify(next));
    } catch {}
    onSessionChange(next);
    setMode("closed");
    setError(null);
  };

  const handleQuickRoleDemo = async (targetRole: "farmer" | "fpo" | "buyer") => {
    setLoading(true);
    setError(null);
    const uname = `demo_${targetRole}_ui`;
    const pwd = "krishi123";
    try {
      let res = await fetch(`${apiUrl}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: uname, password: pwd }),
      });
      if (!res.ok) {
        res = await fetch(`${apiUrl}/auth/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: uname,
            email: `${uname}@agrinexus.local`,
            password: pwd,
            full_name:
              targetRole === "farmer"
                ? "Ramesh Patil (Demo Farmer)"
                : targetRole === "fpo"
                ? "Sahyadri FPO (Demo Org)"
                : "AgroFresh Buyer Corp",
            role: targetRole,
          }),
        });
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setError(err.detail || "Demo sign-in failed");
        return;
      }
      saveSession(await res.json());
    } catch (e: any) {
      setError(e.message || "Backend unreachable");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const endpoint = mode === "register" ? "/auth/register" : "/auth/login";
      const payload =
        mode === "register"
          ? { username, email, password, full_name: fullName || username, role }
          : { username, password };
      const res = await fetch(`${apiUrl}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setError(err.detail || `Error ${res.status}`);
        return;
      }
      saveSession(await res.json());
    } catch (e: any) {
      setError(e.message || "Network error");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    try {
      localStorage.removeItem("krishios_auth");
    } catch {}
    onSessionChange(null);
  };

  return (
    <div
      style={{
        background: "var(--bg-card-subtle)",
        border: "1px solid var(--border-card)",
        borderRadius: "var(--radius-md)",
        padding: "12px 16px",
        marginBottom: 18,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        {session ? (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span className="prov-badge live">{session.role.toUpperCase()}</span>
              <span style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)" }}>
                {label("Signed in as", "लॉगिन:", "लॉग इन:")} <strong>{session.username}</strong>
              </span>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => handleQuickRoleDemo("farmer")}
                disabled={loading}
                style={{ background: "transparent", border: "1px solid var(--border-card)", color: "var(--text-secondary)", padding: "5px 10px", borderRadius: 6, fontSize: 11, cursor: "pointer" }}
              >
                🌾 {label("Switch Farmer", "शेतकरी", "किसान")}
              </button>
              <button
                type="button"
                onClick={() => handleQuickRoleDemo("fpo")}
                disabled={loading}
                style={{ background: "transparent", border: "1px solid var(--border-card)", color: "var(--text-secondary)", padding: "5px 10px", borderRadius: 6, fontSize: 11, cursor: "pointer" }}
              >
                🏛️ {label("Switch FPO", "FPO संस्था", "FPO संस्था")}
              </button>
              <button
                type="button"
                onClick={() => handleQuickRoleDemo("buyer")}
                disabled={loading}
                style={{ background: "transparent", border: "1px solid var(--border-card)", color: "var(--text-secondary)", padding: "5px 10px", borderRadius: 6, fontSize: 11, cursor: "pointer" }}
              >
                🛒 {label("Switch Buyer", "खरेदीदार", "खरीदार")}
              </button>
              <button
                type="button"
                onClick={handleLogout}
                style={{ background: "rgba(239, 68, 68, 0.15)", border: "1px solid #ef4444", color: "#fca5a5", padding: "5px 10px", borderRadius: 6, fontSize: 11, fontWeight: 700, cursor: "pointer" }}
              >
                {label("Sign Out", "बाहेर पडा", "लॉग आउट")}
              </button>
            </div>
          </>
        ) : (
          <>
            <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
              🔐 {label("Sign in as Farmer, FPO, or Buyer to save expenses, post lots/RFQs & send offers:", "खर्च नोंदणी, माल विक्री किंवा खरेदीसाठी लॉगिन करा:", "खर्च, फसल बिक्री या खरीद अनुरोध सहेजने के लिए साइन इन करें:")}
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="btn-lime-pill" style={{ padding: "5px 12px", fontSize: 12 }} onClick={() => handleQuickRoleDemo("farmer")} disabled={loading}>
                🌾 {label("Demo Farmer", "डेमो शेतकरी", "डेमो किसान")}
              </button>
              <button type="button" style={{ background: "rgba(59,130,246,0.18)", border: "1px solid #60a5fa", color: "#93c5fd", padding: "5px 12px", borderRadius: 20, fontSize: 12, fontWeight: 700, cursor: "pointer" }} onClick={() => handleQuickRoleDemo("fpo")} disabled={loading}>
                🏛️ {label("Demo FPO", "डेमो FPO", "डेमो FPO")}
              </button>
              <button type="button" style={{ background: "rgba(245,158,11,0.18)", border: "1px solid #fbbf24", color: "#fde68a", padding: "5px 12px", borderRadius: 20, fontSize: 12, fontWeight: 700, cursor: "pointer" }} onClick={() => handleQuickRoleDemo("buyer")} disabled={loading}>
                🛒 {label("Demo Buyer", "डेमो खरेदीदार", "डेमो खरीदार")}
              </button>
              <button type="button" style={{ background: "transparent", border: "1px solid var(--border-card)", color: "var(--text-primary)", padding: "5px 12px", borderRadius: 20, fontSize: 12, cursor: "pointer" }} onClick={() => setMode(mode === "login" ? "closed" : "login")}>
                {label("Login / Register", "लॉगिन / नोंदणी", "लॉगिन / पंजीकरण")}
              </button>
            </div>
          </>
        )}
      </div>

      {error && (
        <div style={{ marginTop: 8, fontSize: 12, color: "#fca5a5" }}>⚠️ {error}</div>
      )}

      {mode !== "closed" && (
        <form onSubmit={handleSubmit} style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid rgba(255,255,255,0.08)", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10, alignItems: "end" }}>
          <div>
            <label className="input-label">Username</label>
            <input className="modern-input" required value={username} onChange={(e) => setUsername(e.target.value)} placeholder="ramesh_patil" />
          </div>
          {mode === "register" && (
            <>
              <div>
                <label className="input-label">Email</label>
                <input type="email" className="modern-input" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="farmer@example.com" />
              </div>
              <div>
                <label className="input-label">Full Name</label>
                <input className="modern-input" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Ramesh Patil" />
              </div>
              <div>
                <label className="input-label">Role</label>
                <select className="modern-select" value={role} onChange={(e) => setRole(e.target.value as any)}>
                  <option value="farmer">Farmer (शेतकरी)</option>
                  <option value="fpo">Agri Organization / FPO</option>
                  <option value="buyer">Buyer / Processor (खरेदीदार)</option>
                </select>
              </div>
            </>
          )}
          <div>
            <label className="input-label">Password</label>
            <input type="password" className="modern-input" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••" />
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="submit" className="btn-lime-pill" disabled={loading} style={{ padding: "8px 16px" }}>
              {loading ? "..." : mode === "register" ? "Register" : "Login"}
            </button>
            <button type="button" onClick={() => setMode(mode === "login" ? "register" : "login")} style={{ background: "transparent", border: "1px solid var(--border-card)", color: "var(--text-secondary)", borderRadius: 8, padding: "8px 10px", fontSize: 12, cursor: "pointer" }}>
              {mode === "login" ? "New account?" : "Have account?"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

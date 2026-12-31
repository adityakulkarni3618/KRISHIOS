"use client";

import React, { useState } from "react";

interface HairlineFieldArtProps {
  district: string;
  lang: string;
}

/**
 * Dependency-free interactive isometric SVG schematic (Hairline style)
 * depicting plot contours, drip lines, weather vector, and direct mandi linkage.
 */
export default function HairlineFieldArt({ district, lang }: HairlineFieldArtProps) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [activeLayer, setActiveLayer] = useState<"drip" | "soil" | "market">("drip");

  const tr = (en: string, mr: string, hi: string) => (lang === "mr" ? mr : lang === "hi" ? hi : en);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 14;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 10;
    setOffset({ x: nx, y: ny });
  };

  return (
    <div
      onMouseMove={handleMove}
      onMouseLeave={() => setOffset({ x: 0, y: 0 })}
      style={{
        background: "var(--surface-panel, #0f2214)",
        border: "1px solid var(--stroke-subtle, rgba(255,255,255,0.09))",
        borderRadius: 16,
        padding: 18,
        marginBottom: 24,
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 250px), 1fr))",
        gap: 18,
        alignItems: "center",
      }}
    >
      <div>
        <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", color: "var(--accent-primary, #d4f936)", textTransform: "uppercase" }}>
          {tr("FIELD TOPOLOGY SCHEMATIC", "शेत रचना व सिंचन नकाशा", "खेत सिंचाई एवं बाजार मानचित्र")} · {district.toUpperCase()}
        </div>
        <h3 style={{ fontSize: 20, fontWeight: 800, color: "var(--ink-primary, #fff)", margin: "6px 0 8px 0" }}>
          {tr("Soil to Direct Buyer, Connected", "मातीपासून थेट खरेदीदारापर्यंत जोडलेली शेती", "मिट्टी से सीधे खरीदार तक जुड़ी खेती")}
        </h3>
        <p style={{ fontSize: 13, color: "var(--ink-secondary, #9db5a3)", lineHeight: 1.55, marginBottom: 14 }}>
          {tr(
            "Inspect plot water flow, soil health layers, and direct FPO-to-buyer dispatch lines interactively.",
            "ठिबक सिंचन, मृदा आरोग्य आणि थेट बाजारपेठ वाहतूक मार्ग परस्परसंवादी रेषाचित्रात पहा.",
            "ड्रिप सिंचाई, मृदा स्वास्थ्य और सीधी मंडी आपूर्ति रेखाएँ देखें।"
          )}
        </p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {(["drip", "soil", "market"] as const).map((layer) => (
            <button
              key={layer}
              type="button"
              onClick={() => setActiveLayer(layer)}
              style={{
                padding: "6px 12px",
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
                border: activeLayer === layer ? "1px solid var(--accent-primary, #d4f936)" : "1px solid var(--stroke-subtle, rgba(255,255,255,0.12))",
                background: activeLayer === layer ? "rgba(212, 249, 54, 0.14)" : "transparent",
                color: activeLayer === layer ? "var(--accent-primary, #d4f936)" : "var(--ink-secondary, #9db5a3)",
              }}
            >
              {layer === "drip" ? tr("Drip Lines", "ठिबक सिंचन", "ड्रिप सिंचाई") : layer === "soil" ? tr("Soil Strata", "माती स्तर", "मृदा परत") : tr("Buyer Route", "खरेदीदार मार्ग", "खरीदार मार्ग")}
            </button>
          ))}
        </div>
      </div>

      <div style={{ position: "relative", overflow: "hidden", borderRadius: 12, background: "rgba(0,0,0,0.22)", border: "1px solid rgba(255,255,255,0.06)", padding: 10 }}>
        <svg viewBox="0 0 420 210" width="100%" height="190" role="img" aria-label="Interactive Isometric Farm Schematic">
          {/* Subtle grid */}
          <g stroke="rgba(157, 181, 163, 0.14)" strokeWidth="0.75">
            <line x1="20" y1="105" x2="210" y2="25" />
            <line x1="65" y1="130" x2="255" y2="50" />
            <line x1="110" y1="155" x2="300" y2="75" />
            <line x1="155" y1="180" x2="345" y2="100" />
            <line x1="210" y1="25" x2="395" y2="105" />
            <line x1="145" y1="53" x2="330" y2="133" />
            <line x1="80" y1="80" x2="265" y2="160" />
          </g>

          {/* Isometric Plot Base */}
          <g transform={`translate(${offset.x * 0.4}, ${offset.y * 0.4})`}>
            <polygon
              points="210,32 372,102 210,172 48,102"
              fill={activeLayer === "soil" ? "rgba(212, 249, 54, 0.08)" : "rgba(34, 197, 94, 0.06)"}
              stroke="#4ade80"
              strokeWidth="1.35"
            />
            <polygon
              points="48,102 210,172 210,188 48,118"
              fill="rgba(15, 34, 20, 0.7)"
              stroke="rgba(157, 181, 163, 0.45)"
              strokeWidth="1"
            />
            <polygon
              points="210,172 372,102 372,118 210,188"
              fill="rgba(8, 22, 12, 0.7)"
              stroke="rgba(157, 181, 163, 0.35)"
              strokeWidth="1"
            />
          </g>

          {/* Drip Lateral Lines / Crop Furrows */}
          <g transform={`translate(${offset.x * 0.75}, ${offset.y * 0.75})`} stroke={activeLayer === "drip" ? "#d4f936" : "rgba(157, 181, 163, 0.55)"} strokeWidth={activeLayer === "drip" ? "1.6" : "1"} strokeDasharray={activeLayer === "drip" ? "5 3" : "none"}>
            <line x1="115" y1="74" x2="268" y2="140" />
            <line x1="145" y1="61" x2="298" y2="127" />
            <line x1="175" y1="48" x2="328" y2="114" />
            <circle cx="115" cy="74" r="3" fill="#d4f936" />
            <circle cx="145" cy="61" r="3" fill="#d4f936" />
            <circle cx="175" cy="48" r="3" fill="#d4f936" />
          </g>

          {/* Farm Pond + Logistics Node */}
          <g transform={`translate(${offset.x}, ${offset.y})`}>
            <polygon points="75,98 112,82 142,96 105,112" fill="rgba(56, 189, 248, 0.22)" stroke="#38bdf8" strokeWidth="1.25" />
            {/* Direct Buyer Dispatch Vector */}
            <path
              d="M 275 135 Q 332 95 385 68"
              fill="none"
              stroke={activeLayer === "market" ? "#d4f936" : "#38bdf8"}
              strokeWidth={activeLayer === "market" ? "2" : "1.25"}
              strokeDasharray="4 4"
            />
            <circle cx="385" cy="68" r="5" fill="#d4f936" />
            <text x="342" y="56" fill="#d4f936" fontSize="10" fontWeight="700">BUYER HUB</text>
            <text x="64" y="126" fill="#7dd3fc" fontSize="9" fontWeight="700">SHET-TALE</text>
          </g>
        </svg>
      </div>
    </div>
  );
}

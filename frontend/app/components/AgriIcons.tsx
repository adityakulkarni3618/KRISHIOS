"use client";

import React from "react";

interface IconProps {
  size?: number;
  className?: string;
}

const baseProps = (size: number) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
});

export function IconSprout({ size = 16, className }: IconProps) {
  return (
    <svg {...baseProps(size)} className={className}>
      <path d="M7 20h10" />
      <path d="M12 20V9" />
      <path d="M12 9c0-4 3.5-6 7-5-1 3.5-3.5 5-7 5Z" />
      <path d="M12 13c0-3.5-3-5.5-6.5-4.5.8 3 3 4.5 6.5 4.5Z" />
    </svg>
  );
}

export function IconLeafScan({ size = 16, className }: IconProps) {
  return (
    <svg {...baseProps(size)} className={className}>
      <path d="M4 8V6a2 2 0 0 1 2-2h2" />
      <path d="M16 4h2a2 2 0 0 1 2 2v2" />
      <path d="M4 16v2a2 2 0 0 0 2 2h2" />
      <path d="M16 20h2a2 2 0 0 0 2-2v-2" />
      <path d="M8 15c0-4.5 3.5-7 8-7-1 4.5-3.5 7-8 7Z" />
      <path d="M8 15l4-4" />
    </svg>
  );
}

export function IconMarketScale({ size = 16, className }: IconProps) {
  return (
    <svg {...baseProps(size)} className={className}>
      <path d="M3 3v18h18" />
      <path d="M7 15l4-4 3 3 5-6" />
      <path d="M16 8h3v3" />
    </svg>
  );
}

export function IconDroplet({ size = 16, className }: IconProps) {
  return (
    <svg {...baseProps(size)} className={className}>
      <path d="M12 3.5 6.8 10.2a6.5 6.5 0 1 0 10.4 0L12 3.5Z" />
      <path d="M9.5 14.5a2.8 2.8 0 0 0 2.5 2.5" />
    </svg>
  );
}

export function IconLandmark({ size = 16, className }: IconProps) {
  return (
    <svg {...baseProps(size)} className={className}>
      <path d="M3 20h18" />
      <path d="M5 17v-7" />
      <path d="M9.5 17v-7" />
      <path d="M14.5 17v-7" />
      <path d="M19 17v-7" />
      <path d="M3 10l9-6 9 6H3Z" />
    </svg>
  );
}

export function IconWeatherSun({ size = 16, className }: IconProps) {
  return (
    <svg {...baseProps(size)} className={className}>
      <circle cx="10" cy="10" r="4" />
      <path d="M10 3v1.5" />
      <path d="M10 15.5V17" />
      <path d="M3 10h1.5" />
      <path d="M15.5 10H17" />
      <path d="M7 18.5h10a3 3 0 0 0 0-6 4 4 0 0 0-7.5-1" />
    </svg>
  );
}

export function IconWalletLedger({ size = 16, className }: IconProps) {
  return (
    <svg {...baseProps(size)} className={className}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 10h18" />
      <path d="M7 15h4" />
      <path d="M15 15h2" />
    </svg>
  );
}

export function IconHandshake({ size = 16, className }: IconProps) {
  return (
    <svg {...baseProps(size)} className={className}>
      <path d="M16 11l3-3 2 2-5 5-4-4-4 4-5-5 2-2 3 3" />
      <path d="M8 15l2 2a2 2 0 0 0 2.8 0L16 14" />
    </svg>
  );
}

export function IconYieldChart({ size = 16, className }: IconProps) {
  return (
    <svg {...baseProps(size)} className={className}>
      <path d="M4 19V5" />
      <path d="M4 19h16" />
      <rect x="7" y="12" width="3" height="7" rx="0.5" />
      <rect x="12" y="9" width="3" height="10" rx="0.5" />
      <rect x="17" y="6" width="3" height="13" rx="0.5" />
    </svg>
  );
}

export function IconPhone({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size)} className={className}>
      <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />
    </svg>
  );
}

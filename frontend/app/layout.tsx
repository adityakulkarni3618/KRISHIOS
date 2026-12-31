import "./globals.css";
import "./styles/responsive.css";
import React from "react";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "KRISHIOS — Unified Agriculture Ecosystem",
  description:
    "Evidence-driven agriculture decision desk for Maharashtra farmers. Real-time weather advisories, APMC mandi rates, farm economics calculator, ICAR soil guidance, and government schemes.",
  manifest: "/manifest.json",
  icons: {
    icon: "/icon.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#08160c",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="mr">
      <body>{children}</body>
    </html>
  );
}

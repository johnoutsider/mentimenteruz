import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import { title } from "@/slides/config";
import "./globals.css";

// Shriftlar loyiha ichida — sayt internetsiz ham bir xil ko'rinadi.
const jakarta = localFont({
  src: "./fonts/plus-jakarta-sans.woff2",
  weight: "400 800",
  style: "normal",
  display: "swap",
  variable: "--font-jakarta",
});

const icons = localFont({
  src: "./fonts/icons.woff2",
  display: "block",
  variable: "--font-icons",
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title,
  description: "ENAEE Bosh Assambleyasi, Istanbul, 26–27 noyabr 2026: safar maqsadi va NQAAE a'zolik arizasi",
  icons: { icon: "data:," },
};

export const viewport: Viewport = {
  themeColor: "#0a1c33",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="uz" className={`${jakarta.variable} ${icons.variable}`}>
      <body>{children}</body>
    </html>
  );
}

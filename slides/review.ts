// Takliflar: xodimlar telefonidan "agentlik nomidan ko'rsatiladigan" slaydlarni tanlab, taklif yozadi.
// Taklif serverda savol-javob (interactions.json dagi "takliflar") sifatida saqlanadi; matn boshida slayd kaliti turadi: "[gg6] matn".
// Kalit slayd raqamiga bog'liq emas — slaydlar tartibi o'zgarsa ham taklif o'z slaydida qoladi.
import { slides } from "./index";

export const REVIEW_ID = "takliflar";

export type ReviewItem = { index: number; key: string; label: string };

/** Taklif yozish mumkin bo'lgan slaydlar (slides/index.ts da `review` kaliti berilganlar). */
export function reviewList(): ReviewItem[] {
  return slides.flatMap((s, index) => (s.review ? [{ index, key: s.review, label: s.label }] : []));
}

const TAG = /^\[([a-z0-9]+)\]\s*/;

/** "[gg6] matn" → { key: "gg6", text: "matn" }. Kalitsiz matn — umumiy taklif. */
export function splitTag(raw: string): { key: string | null; text: string } {
  const m = TAG.exec(raw);
  return m ? { key: m[1], text: raw.slice(m[0].length) } : { key: null, text: raw };
}

export const withTag = (key: string, text: string) => `[${key}] ${text.trim()}`;

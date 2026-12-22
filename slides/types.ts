import type { ComponentType } from "react";

/** Qadamda bitta blokning chiqishi yoki ketishi. */
export type BuildEvent = { id: string; dir: "in" | "out"; effect: string };

/** Slaydning bir qadami: shu paytda yashirin bloklar va shu qadamda harakatlanadiganlari. */
export type Step = { hidden: string[]; events: BuildEvent[]; auto: boolean };

export type SlideDef = {
  Component: ComponentType;
  label: string;
  notes: string;
  bg: string;
  transition: string;
  steps: Step[];
  /** Interaktiv slayd: shu slayd ochilganda telefonlarda shu savol chiqadi (interactions.json dagi id). */
  interaction?: string;
  /** Xodimlar telefondan taklif yozishi mumkin bo'lgan slayd: o'zgarmas kalit (takliflar shu kalit bilan saqlanadi). */
  review?: string;
};

export type DeckConfig = {
  width: number;
  height: number;
  buildMs: number;
  effects: Record<string, { transform: string; easing: string }>;
  fadeMs: number;
  transEase: string;
};

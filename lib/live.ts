"use client";

import * as signalR from "@microsoft/signalr";
import { useEffect, useSyncExternalStore } from "react";

/* ---------- Turlar (backend/Enaee.Live bilan bir xil) ---------- */

export type InteractionType = "poll" | "scale" | "wordcloud" | "qa";

export type InteractionDef = {
  id: string;
  type: InteractionType;
  question: string;
  options?: string[];
  labels?: string[];
  maxWords?: number;
  maxQuestions?: number;
};

export type PollResult = { counts: number[]; total: number };
export type ScaleResult = { counts: number[]; total: number; average: number };
export type CloudResult = { words: { text: string; count: number }[]; participants: number };
export type QaItem = { id: number; text: string; votes: number; answered: boolean; createdAt: string };
export type QaResult = { questions: QaItem[] };
export type AnyResult = PollResult | ScaleResult | CloudResult | QaResult;

export type Mine = { value?: number | null; words?: string[] | null; upvoted?: number[] | null; asked?: number };

type Snapshot = {
  activeId: string | null;
  closed: string[];
  participants: number;
  results: Record<string, AnyResult>;
  mine: Record<string, Mine>;
  presenter: boolean;
  slide: [number, number] | null;
  edits: Record<string, string>;
  photos: Record<string, number>;
};

export type SlidePos = { index: number; step: number };

export type LiveState = {
  status: "connecting" | "online" | "offline";
  defs: InteractionDef[];
  joinUrl: string;
  activeId: string | null;
  closed: ReadonlySet<string>;
  participants: number;
  results: Record<string, AnyResult>;
  mine: Record<string, Mine>;
  /** Ushbu oyna ma'ruzachi sifatida ulanganmi (to'g'ri kalit bilan). */
  presenter: boolean;
  /** Ma'ruzachi ekranidagi slayd va qadam (null — ma'ruzachi hali ulanmagan). */
  slide: SlidePos | null;
  /** Tahrirlangan matn bloklari: "slayd:blok" → HTML. */
  edits: Record<string, string>;
  /** Yuklangan suratlar: joy nomi → versiya (manzil: /api/photo/<joy>?v=<versiya>). */
  photos: Record<string, number>;
  /** Shu oyna tahrirlash rejimidami (faqat ma'ruzachi; boshqalarga yuborilmaydi). */
  editing: boolean;
};

export type Role = "audience" | "presenter";

const PID_KEY = "enaee-live-pid";
const PRESENTER_KEY = "enaee-live-key";

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** UUID v4. crypto.randomUUID http:// (xavfsiz bo'lmagan) manzilda telefonlarda yo'q, shuning uchun qo'lda. */
function uuid(): string {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function participantId(): string {
  const s = storage();
  let id = s?.getItem(PID_KEY);
  if (!id || !/^[0-9a-f-]{36}$/.test(id)) {
    id = uuid();
    s?.setItem(PID_KEY, id);
  }
  return id;
}

/** ?key=... bilan ochilsa kalitni eslab qoladi va manzildan olib tashlaydi. */
export function takePresenterKey(): string | null {
  const s = storage();
  const url = new URL(window.location.href);
  const fromUrl = url.searchParams.get("key");
  if (fromUrl) {
    s?.setItem(PRESENTER_KEY, fromUrl);
    url.searchParams.delete("key");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }
  return fromUrl ?? s?.getItem(PRESENTER_KEY) ?? null;
}

/** Telefondagi slayd oynasi (/?embed=1): kalit bo'lsa ham faqat ko'radi, hech narsani boshqarmaydi. */
export function isEmbed(): boolean {
  return typeof window !== "undefined" && new URLSearchParams(window.location.search).has("embed");
}

export function forgetPresenterKey() {
  storage()?.removeItem(PRESENTER_KEY);
}

export function errorText(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  // SignalR: "An unexpected error occurred invoking 'X' on the server. HubException: <matn>"
  const i = m.indexOf("HubException: ");
  if (i >= 0) return m.slice(i + 14);
  return "Aloqa uzildi. Birozdan keyin qayta urinib ko'ring.";
}

/* ---------- Ombor ---------- */

const initial: LiveState = {
  status: "connecting",
  defs: [],
  joinUrl: "",
  activeId: null,
  closed: new Set(),
  participants: 0,
  results: {},
  mine: {},
  presenter: false,
  slide: null,
  edits: {},
  photos: {},
  editing: false,
};

class LiveStore {
  state: LiveState = initial;
  private listeners = new Set<() => void>();
  private reactionListeners = new Set<(emoji: string) => void>();
  private conn: signalR.HubConnection | null = null;
  private role: Role = "audience";
  private retry = 0;

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  get = () => this.state;

  onReaction(fn: (emoji: string) => void) {
    this.reactionListeners.add(fn);
    return () => {
      this.reactionListeners.delete(fn);
    };
  }

  private set(patch: Partial<LiveState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  def(id: string | null | undefined) {
    return id ? this.state.defs.find((d) => d.id === id) : undefined;
  }

  start(role: Role) {
    if (this.conn) return;
    this.role = role;
    fetch("/api/config")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((c: { joinUrl: string; interactions: InteractionDef[] }) => this.set({ defs: c.interactions, joinUrl: c.joinUrl }))
      .catch(() => {});

    const conn = new signalR.HubConnectionBuilder()
      .withUrl("/hubs/live")
      .withAutomaticReconnect([0, 1000, 2000, 4000, 8000, 15000])
      .configureLogging(signalR.LogLevel.Warning)
      .build();
    conn.on("results", (id: string, data: AnyResult) => this.set({ results: { ...this.state.results, [id]: data } }));
    conn.on("participants", (n: number) => this.set({ participants: n }));
    conn.on("active", (id: string | null) => this.set({ activeId: id }));
    conn.on("slide", (index: number, step: number) => {
      if (!this.state.presenter) this.set({ slide: { index, step } });
    });
    conn.on("edit", (key: string, html: string | null) => {
      const edits = { ...this.state.edits };
      if (html) edits[key] = html;
      else delete edits[key];
      this.set({ edits });
    });
    conn.on("editsCleared", () => this.set({ edits: {} }));
    conn.on("photo", (slot: string, version: number) => {
      const photos = { ...this.state.photos };
      if (version) photos[slot] = version;
      else delete photos[slot];
      this.set({ photos });
    });
    conn.on("open", (id: string, open: boolean) => {
      const closed = new Set(this.state.closed);
      if (open) closed.delete(id);
      else closed.add(id);
      this.set({ closed });
    });
    conn.on("reset", (id: string) => {
      const mine = { ...this.state.mine };
      delete mine[id];
      this.set({ mine });
    });
    conn.on("reaction", (emoji: string) => this.reactionListeners.forEach((f) => f(emoji)));
    conn.onreconnecting(() => this.set({ status: "connecting" }));
    // Qayta ulangach holatni yangidan olamiz; olib bo'lmasa — ulanishni yopib, qaytadan urinamiz.
    conn.onreconnected(() => void this.hello().catch(() => void conn.stop()));
    conn.onclose(() => {
      this.set({ status: "offline" });
      this.schedule();
    });
    this.conn = conn;
    void this.connect();
  }

  private schedule() {
    const delay = Math.min(15000, 2000 * 2 ** this.retry++);
    window.setTimeout(() => void this.connect(), delay);
  }

  private async connect() {
    const conn = this.conn;
    if (!conn || conn.state !== signalR.HubConnectionState.Disconnected) return;
    this.set({ status: "connecting" });
    try {
      await conn.start();
      this.retry = 0;
      await this.hello();
    } catch {
      this.set({ status: "offline" });
      this.schedule();
    }
  }

  private async hello() {
    const conn = this.conn;
    if (!conn) return;
    let snap: Snapshot;
    if (this.role === "presenter") {
      const key = isEmbed() ? null : takePresenterKey();
      // Kalitsiz ochilgan taqdimot oynasi — oddiy ishtirokchi: ekranga ergashadi va savollarga javob bera oladi.
      // Telefon sahifasi ichidagi kichik oyna (embed) faqat kuzatadi, aks holda bir kishi ikki marta sanalardi.
      const viewer = () => (isEmbed() ? conn.invoke<Snapshot>("Watch") : conn.invoke<Snapshot>("Hello", participantId()));
      try {
        snap = key ? await conn.invoke<Snapshot>("HelloPresenter", key) : await viewer();
      } catch (e) {
        // Kalitni faqat server "noto'g'ri" desa unutamiz (vaqtinchalik xatoda emas).
        if (errorText(e).includes("kaliti noto'g'ri")) forgetPresenterKey();
        else throw e;
        snap = await viewer();
      }
    } else {
      snap = await conn.invoke<Snapshot>("Hello", participantId());
    }
    this.set({
      status: "online",
      activeId: snap.activeId,
      closed: new Set(snap.closed),
      participants: snap.participants,
      results: snap.results,
      mine: snap.mine,
      presenter: snap.presenter,
      slide: !snap.presenter && snap.slide ? { index: snap.slide[0], step: snap.slide[1] } : null,
      edits: snap.edits ?? {},
      photos: snap.photos ?? {},
      editing: snap.presenter && this.state.editing,
    });
    // Ma'ruzachi qayta ulansa, joriy slaydini yana yuboradi.
    if (snap.presenter && this.lastSlide) {
      const { index, step } = this.lastSlide;
      this.lastSlide = null;
      this.setSlide(index, step);
    }
  }

  private lastSlide: SlidePos | null = null;

  private invoke<T = void>(method: string, ...args: unknown[]): Promise<T> {
    if (!this.conn || this.conn.state !== signalR.HubConnectionState.Connected) {
      return Promise.reject(new Error("offline"));
    }
    return this.conn.invoke<T>(method, ...args);
  }

  private setMine(id: string, patch: Mine) {
    this.set({ mine: { ...this.state.mine, [id]: { ...this.state.mine[id], ...patch } } });
  }

  /* --- tomoshabin --- */
  async vote(id: string, value: number) {
    const before = this.state.mine[id];
    this.setMine(id, { value });
    try {
      await this.invoke("Vote", id, value);
    } catch (e) {
      this.setMine(id, { value: before?.value ?? null });
      throw e;
    }
  }

  async words(id: string, words: string[]) {
    const own = await this.invoke<string[]>("SubmitWords", id, words);
    this.setMine(id, { words: own });
  }

  async ask(id: string, text: string) {
    const asked = await this.invoke<number>("Ask", id, text);
    this.setMine(id, { asked });
  }

  async upvote(id: string, questionId: number) {
    const on = await this.invoke<boolean>("Upvote", questionId);
    const cur = new Set(this.state.mine[id]?.upvoted ?? []);
    if (on) cur.add(questionId);
    else cur.delete(questionId);
    this.setMine(id, { upvoted: [...cur] });
  }

  react(emoji: string) {
    return this.invoke("React", emoji).catch(() => {});
  }

  /* --- ma'ruzachi --- */
  setActive(id: string | null) {
    if (!this.state.presenter || this.state.activeId === id) return;
    this.set({ activeId: id });
    void this.invoke("SetActive", id).catch(() => {});
  }
  /** Kalitni kiritib ma'ruzachi bo'lish. Qaytaradi — muvaffaqiyatlimi. */
  async login(key: string): Promise<boolean> {
    storage()?.setItem(PRESENTER_KEY, key.trim());
    await this.hello();
    return this.state.presenter;
  }
  setEditing(on: boolean) {
    this.set({ editing: on && this.state.presenter });
  }
  async saveEdit(key: string, html: string | null) {
    const edits = { ...this.state.edits };
    if (html) edits[key] = html;
    else delete edits[key];
    this.set({ edits });
    await this.invoke("SaveEdit", key, html);
  }
  async clearEdits() {
    await this.invoke("ClearEdits");
  }
  /** Suratni yuklash (null — olib tashlash). Xato bo'lsa, o'zbekcha matn bilan Error tashlaydi. */
  async setPhoto(slot: string, image: Blob | null) {
    const res = await fetch(`/api/photo/${slot}`, {
      method: image ? "PUT" : "DELETE",
      headers: { "X-Presenter-Key": takePresenterKey() ?? "" },
      body: image ?? undefined,
    });
    if (res.ok) return;
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? (res.status === 401 ? "Ma'ruzachi kaliti kerak." : "Suratni saqlab bo'lmadi."));
  }

  setSlide(index: number, step: number) {
    if (!this.state.presenter) {
      this.lastSlide = { index, step };
      return;
    }
    const last = this.lastSlide;
    if (last && last.index === index && last.step === step) return;
    this.lastSlide = { index, step };
    void this.invoke("SetSlide", index, step).catch(() => {
      this.lastSlide = null;
    });
  }
  setOpen(id: string, open: boolean) {
    return this.invoke("SetOpen", id, open);
  }
  reset(id: string) {
    return this.invoke("Reset", id);
  }
  setAnswered(questionId: number, answered: boolean) {
    return this.invoke("SetAnswered", questionId, answered);
  }
  hide(questionId: number) {
    return this.invoke("Hide", questionId);
  }
}

export const live = new LiveStore();

/** Jonli holatga obuna: ulanishni bir marta boshlaydi va o'zgarishda qayta chizadi. */
export function useLive(role: Role = "presenter"): LiveState {
  useEffect(() => live.start(role), [role]);
  return useSyncExternalStore(live.subscribe, live.get, () => initial);
}

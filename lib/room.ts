"use client";

import * as signalR from "@microsoft/signalr";
import { useEffect, useMemo, useRef, useState } from "react";

/* Muharrirda yaratilgan taqdimotlar: turlar, REST so'rovlari va jonli xona (backend: Rooms/). */

export type Kind = "image" | "text" | "poll" | "quiz" | "scale" | "wordcloud" | "qa" | "open" | "split";

export type SlideData = {
  title?: string | null;
  body?: string | null;
  image?: string | null;
  options?: string[] | null;
  correct?: number | null;
  labels?: string[] | null;
  maxWords?: number | null;
  /** «To'q ko'k» dizayn maydonlari (so'rovnoma, viktorina, taqsimot). */
  theme?: string | null;
  kicker?: string | null;
  banner?: string[] | null;
  icons?: string[] | null;
  /** Matn slaydida: boshqa (anonim) taqdimot kodi — QR va havola chiqadi. */
  join?: string | null;
  /** Rasm slaydida: qismlar navbat bilan chiqadigan animatsiya. */
  anim?: SlideAnim | null;
  /** Rasm slaydida: tashqi topshiriq havolasi; mustaqil ko'rishda QR o'rniga tugma (linkBox — joyi [x, y, w, h] foizda). */
  link?: string | null;
  linkBox?: number[] | null;
  /** Tugma yozuvi; bo'lmasa havola rasm ustidagi ko'rinmas bosiladigan joy bo'ladi. */
  linkLabel?: string | null;
  linkLight?: boolean | null;
};

/** Rasmning bir qismi (o'lchamlar rasmga nisbatan foizda). fx — effekt, at — boshlanish vaqti (soniya), r — doira, c — qism ostidagi fon rangi. */
export type AnimPart = { x: number; y: number; w: number; h: number; fx?: string | null; at?: number | null; r?: boolean | null; c?: string | null };
/** bg — slayd foni rangi; base — rasmning qolgan qismi: sekin ochiladi (standart), "wipe" — chapdan o'ngga, "none" — darhol. */
/** Yo'l bo'ylab to'xtovsiz oqadigan nuqtalar: p — nuqtalar (foizda), q — shakl ("x"/"y" silliq, "o" aylana: markaz va radius). */
export type AnimFlow = { p: number[]; q?: string | null; at?: number | null; d?: number | null; n?: number | null; c?: string | null; s?: number | null; rev?: boolean | null };
/** Kengayib so'nadigan halqa: markaz (foizda) va boshlang'ich radius (kenglik foizida). */
export type AnimRing = { x: number; y: number; r: number; at?: number | null; c?: string | null; d?: number | null };
/** Miltillab turadigan mayda nuqtalar hududi. */
export type AnimSpark = { x: number; y: number; w: number; h: number; n?: number | null; at?: number | null };
export type SlideAnim = {
  bg?: string | null;
  base?: string | null;
  parts?: AnimPart[] | null;
  flows?: AnimFlow[] | null;
  rings?: AnimRing[] | null;
  sparks?: AnimSpark[] | null;
};

/** Sarlavhadagi ajratish belgilarini (*) olib tashlaydi — oddiy ko'rinish va telefon uchun. */
export const plainTitle = (t?: string | null) => (t ?? "").replace(/\*/g, "");

export type RoomSlide = { id: number; kind: Kind; data: SlideData };

export type QaItem = { id: number; text: string; votes: number; answered: boolean; createdAt: string };
export type Result = {
  counts?: number[];
  total?: number;
  average?: number;
  words?: { text: string; count: number }[];
  participants?: number;
  questions?: QaItem[];
  /** Taqsimot: har variantning o'rtacha ulushi (foiz). */
  shares?: number[];
  /** Taqsimot: «Boshqa» ni tanlaganlar yozgan izohlar. */
  others?: { text: string; share: number }[];
};

/** Taqsimotdagi «Boshqa» yo'nalishi (server bilan bir xil qoida). Yo'q bo'lsa -1. */
export const otherIndex = (options: string[] | null | undefined) =>
  (options ?? []).findIndex((o) => /^(bo[sş]h?qa|бошқа|другое|other)([^\p{L}\p{N}_]|$)/iu.test(o.trimStart()));
export type Mine = { value?: number | null; words?: string[] | null; upvoted?: number[] | null; asked?: number; shares?: number[] | null; text?: string | null };

export type Snapshot = {
  deckId: string;
  title: string;
  code: string;
  joinUrl: string;
  slides: RoomSlide[];
  pos: number;
  revealed: Record<string, number>;
  results: Record<string, Result>;
  mine: Record<string, Mine>;
  participants: number;
  presenter: boolean;
  /** Ishtirokchining F.I.Sh. (kiritilmagan bo'lsa null). */
  name?: string | null;
  /** Ekran ko'rinishi: barcha boshqaruvchi va ekranlarda bir xil. */
  hideQr?: boolean;
  hideResults?: boolean;
  /** Anonim so'rovnoma: ism so'ralmaydi, ishtirokchi savollarni o'zi varaqlaydi. */
  anonymous?: boolean;
  /** Boshqaruvchi hozir ulangan: tomoshabinlar unga ergashadi; yo'q bo'lsa — o'zlari varaqlaydi. */
  live?: boolean;
  /** Boshqaruvchi slaydni oxirgi marta almashtirgan vaqt (mijozda) — mustaqil varaqlashdan ergashishga qaytish uchun. */
  posAt?: number;
};

export const KINDS: { kind: Kind; label: string; hint: string }[] = [
  { kind: "text", label: "Matn", hint: "Sarlavha, matn va rasm" },
  { kind: "poll", label: "So'rovnoma", hint: "Variantlardan birini tanlash" },
  { kind: "quiz", label: "Viktorina", hint: "To'g'ri javobi bor savol" },
  { kind: "scale", label: "Baho", hint: "1 dan 5 gacha baholash" },
  { kind: "split", label: "Taqsimot (100%)", hint: "100% ni yo'nalishlarga bo'lish" },
  { kind: "wordcloud", label: "So'zlar buluti", hint: "Qisqa so'zlar yig'iladi" },
  { kind: "qa", label: "Savol-javob", hint: "Savollar va ularga ovoz" },
  { kind: "open", label: "Ochiq javob", hint: "Erkin matnli javoblar" },
];

export const kindLabel = (k: Kind) => (k === "image" ? "Rasm" : (KINDS.find((x) => x.kind === k)?.label ?? k));
export const isInteractive = (k: Kind) => k !== "image" && k !== "text";
export const imageUrl = (id: string) => `/api/deck-image/${id}`;

const PID_KEY = "enaee-live-pid";
const PRESENTER_KEY = "enaee-live-key";

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function participantId(key = PID_KEY): string {
  const s = storage();
  let id = s?.getItem(key);
  if (!id || !/^[0-9a-f-]{36}$/.test(id)) {
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
    id = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
    s?.setItem(key, id);
  }
  return id;
}

export const getKey = () => storage()?.getItem(PRESENTER_KEY) ?? null;
export const setKey = (k: string | null) => (k ? storage()?.setItem(PRESENTER_KEY, k) : storage()?.removeItem(PRESENTER_KEY));

export function errorText(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  const i = m.indexOf("HubException: ");
  if (i >= 0) return m.slice(i + 14);
  if (e instanceof ApiError) return e.message;
  return "Aloqa uzildi. Birozdan keyin qayta urinib ko'ring.";
}

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

/** Ma'ruzachi kaliti bilan REST so'rovi. body — obyekt (JSON) yoki Blob (fayl). */
export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown; blob?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = { "X-Presenter-Key": getKey() ?? "" };
  let body: BodyInit | undefined;
  if (init.body instanceof Blob) body = init.body;
  else if (init.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(init.body);
  }
  let res: Response;
  try {
    res = await fetch(`/api/decks${path}`, { method: init.method ?? "GET", headers, body, cache: "no-store" });
  } catch {
    throw new ApiError("Server bilan aloqa yo'q.", 0);
  }
  if (res.status === 401) throw new ApiError("Kirish muddati tugagan yoki parol o'zgargan. Qayta kiring.", 401);
  if (!res.ok) {
    let msg = res.status === 413 ? "Fayl juda katta." : `Xato (${res.status}).`;
    try {
      const j = (await res.json()) as { error?: string };
      if (j.error) msg = j.error;
    } catch {}
    throw new ApiError(msg, res.status);
  }
  if (init.blob) return (await res.blob()) as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export type RoomStatus = "connecting" | "online" | "offline" | "missing";

export type Room = {
  status: RoomStatus;
  error: string | null;
  snap: Snapshot | null;
  /** Ma'ruzachi sifatida ulanganmi (kalit to'g'ri bo'lsa). */
  presenter: boolean;
  setPos: (pos: number) => void;
  setView: (hideQr: boolean, hideResults: boolean) => void;
  vote: (slideId: number, value: number) => Promise<void>;
  words: (slideId: number, words: string[]) => Promise<void>;
  split: (slideId: number, shares: number[], other: string) => Promise<void>;
  setName: (name: string) => Promise<void>;
  ask: (slideId: number, text: string) => Promise<void>;
  upvote: (questionId: number, slideId: number) => Promise<void>;
  reveal: (slideId: number, on: boolean) => Promise<void>;
  reset: (slideId: number) => Promise<void>;
  /** Butun taqdimotdagi barcha javoblarni o'chiradi (yangidan boshlash). */
  resetAll: () => Promise<void>;
  hide: (questionId: number) => Promise<void>;
};

/** Jonli xonaga ulanadi. wantPresenter: kalit bo'lsa ma'ruzachi sifatida, bo'lmasa tomoshabin sifatida. */
export function useRoom(room: string, wantPresenter: boolean, announce = false, guest = false): Room {
  const [status, setStatus] = useState<RoomStatus>("connecting");
  const [error, setError] = useState<string | null>(null);
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const connRef = useRef<signalR.HubConnection | null>(null);
  const snapRef = useRef<Snapshot | null>(null);
  snapRef.current = snap;

  useEffect(() => {
    if (!room) return;
    let stopped = false;
    const conn = new signalR.HubConnectionBuilder()
      .withUrl("/hubs/room")
      .withAutomaticReconnect([0, 1000, 2000, 4000, 8000, 15000])
      .configureLogging(signalR.LogLevel.Warning)
      .build();
    connRef.current = conn;
    const patch = (f: (s: Snapshot) => Snapshot) => setSnap((s) => (s ? f(s) : s));

    const join = async () => {
      const key = wantPresenter ? getKey() : null;
      let s: Snapshot | null = null;
      if (key) {
        try {
          s = await conn.invoke<Snapshot>("JoinPresenter", room, key);
          // Faqat «Ko'rsatish» sahifasi taqdimotni joriy qiladi (bosh sahifa — yo'q).
          if (announce) conn.invoke("Present").catch(() => {});
        } catch (e) {
          if (!/kaliti/.test(String(e))) throw e;
        }
      }
      s ??= await conn.invoke<Snapshot>("Join", room, participantId());
      // Anonim so'rovnomada ism bilan bog'lanmagan alohida identifikator ishlatiladi.
      if (s.anonymous && !s.presenter) s = await conn.invoke<Snapshot>("UseAnon", participantId(`${PID_KEY}-anon-${s.deckId}`));
      // Mustaqil ko'rish: ism so'ralmaydi (har ulanishda qayta bildiriladi).
      if (guest && !s.presenter && !s.anonymous && !s.name) await conn.invoke("Guest");
      if (stopped) return;
      setSnap(s);
      setStatus("online");
      setError(null);
    };
    const fail = (e: unknown) => {
      if (stopped) return;
      const text = errorText(e);
      if (/topilmadi/.test(text)) setStatus("missing");
      else setStatus("offline");
      setError(text);
    };

    // Boshqa boshqaruvchi (masalan, planshet) slaydni almashtirsa, bu ekran ham o'tadi.
    conn.on("pos", (pos: number) =>
      patch((s) => {
        const p = Math.max(0, Math.min(pos, Math.max(0, s.slides.length - 1)));
        // Yangi slaydda javoblar yopiq boshlanadi.
        return p === s.pos && s.live ? s : { ...s, pos: p, hideResults: p === s.pos ? s.hideResults : true, live: true, posAt: Date.now() };
      }),
    );
    conn.on("view", (hideQr: boolean, hideResults: boolean) => patch((s) => ({ ...s, hideQr, hideResults })));
    conn.on("results", (id: number, data: Result) => patch((s) => ({ ...s, results: { ...s.results, [id]: data } })));
    conn.on("participants", (n: number) => patch((s) => ({ ...s, participants: n })));
    conn.on("reveal", (id: number, correct: number) =>
      patch((s) => {
        const revealed = { ...s.revealed };
        if (correct >= 0) revealed[id] = correct;
        else delete revealed[id];
        return { ...s, revealed };
      }),
    );
    conn.on("reset", (id: number) =>
      patch((s) => {
        const mine = { ...s.mine };
        const revealed = { ...s.revealed };
        delete mine[id];
        delete revealed[id];
        return { ...s, mine, revealed };
      }),
    );
    conn.on("changed", () => {
      conn
        .invoke<Snapshot>("Sync")
        .then((s) => {
          setSnap(s);
        })
        .catch(() => {});
    });
    conn.on("gone", () => {
      setStatus("missing");
      setError("Taqdimot o'chirilgan.");
    });
    conn.onreconnecting(() => setStatus("connecting"));
    conn.onreconnected(() => {
      const mine = snapRef.current?.presenter ? snapRef.current : null;
      const pos = mine ? mine.pos : null;
      join()
        .then(() => {
          // Server qayta ishga tushgan bo'lsa (joy 0 ga qaytgan) — o'z joyimizni tiklaymiz; aks holda umumiy joyga ergashamiz.
          if (pos !== null && pos > 0 && snapRef.current?.pos === 0 && mine) {
            if (mine.hideQr || mine.hideResults) conn.invoke("SetView", !!mine.hideQr, !!mine.hideResults).catch(() => {});
            patch((s) => ({ ...s, pos: Math.min(pos, Math.max(0, s.slides.length - 1)) }));
            conn.invoke("SetPos", pos).catch(() => {});
          }
        })
        .catch(fail);
    });
    conn.onclose(() => !stopped && setStatus("offline"));

    conn.start().then(join).catch(fail);
    return () => {
      stopped = true;
      void conn.stop();
    };
  }, [room, wantPresenter]);

  return useMemo<Room>(() => {
    const call = async (method: string, ...args: unknown[]) => {
      const conn = connRef.current;
      if (!conn || conn.state !== signalR.HubConnectionState.Connected) throw new Error("offline");
      return conn.invoke(method, ...args);
    };
    const setMine = (slideId: number, f: (m: Mine) => Mine) =>
      setSnap((s) => (s ? { ...s, mine: { ...s.mine, [slideId]: f(s.mine[slideId] ?? {}) } } : s));
    return {
      status,
      error,
      snap,
      presenter: !!snap?.presenter,
      setPos: (pos) => {
        const s = snapRef.current;
        if (!s || !s.presenter) return;
        const p = Math.max(0, Math.min(s.slides.length - 1, pos));
        if (p === s.pos) return;
        setSnap({ ...s, pos: p, hideResults: true });
        call("SetPos", p).catch(() => {});
      },
      setView: (hideQr, hideResults) => {
        const s = snapRef.current;
        if (!s || !s.presenter) return;
        setSnap({ ...s, hideQr, hideResults });
        call("SetView", hideQr, hideResults).catch(() => {});
      },
      vote: async (slideId, value) => {
        await call("Vote", slideId, value);
        setMine(slideId, (m) => ({ ...m, value }));
      },
      setName: async (name) => {
        const saved = (await call("SetName", name)) as string;
        try {
          localStorage.setItem("room-fish", saved);
        } catch {}
        setSnap((s) => (s ? { ...s, name: saved } : s));
      },
      split: async (slideId, shares, other) => {
        await call("Split", slideId, shares, other);
        setMine(slideId, (m) => ({ ...m, shares, text: other }));
      },
      words: async (slideId, words) => {
        const own = (await call("Words", slideId, words)) as string[];
        setMine(slideId, (m) => ({ ...m, words: own }));
      },
      ask: async (slideId, text) => {
        const asked = (await call("Ask", slideId, text)) as number;
        setMine(slideId, (m) => ({ ...m, asked }));
      },
      upvote: async (questionId, slideId) => {
        const on = (await call("Upvote", questionId)) as boolean;
        setMine(slideId, (m) => {
          const set = new Set(m.upvoted ?? []);
          if (on) set.add(questionId);
          else set.delete(questionId);
          return { ...m, upvoted: [...set] };
        });
      },
      reveal: async (slideId, on) => void (await call("Reveal", slideId, on)),
      reset: async (slideId) => void (await call("Reset", slideId)),
      resetAll: async () => void (await call("ResetAll")),
      hide: async (questionId) => void (await call("Hide", questionId)),
    };
  }, [status, error, snap]);
}

/** Admin kirishi: login va parol serverda tekshiriladi, muvaffaqiyatli bo'lsa kalit brauzerda saqlanadi. */
export async function login(name: string, password: string): Promise<void> {
  let res: Response;
  try {
    res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ login: name, password }),
    });
  } catch {
    throw new ApiError("Serverga ulanib bo'lmadi.", 0);
  }
  if (!res.ok) throw new ApiError(res.status === 401 ? "Login yoki parol noto'g'ri." : `Xato (${res.status}).`, res.status);
  const j = (await res.json()) as { token: string; login: string };
  setKey(j.token);
  try {
    window.localStorage.setItem("enaee-admin-login", j.login);
  } catch {}
}

export function adminName(): string {
  try {
    return window.localStorage.getItem("enaee-admin-login") ?? "admin";
  } catch {
    return "admin";
  }
}

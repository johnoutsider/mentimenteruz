"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { otherIndex } from "@/lib/room";
import type { Result, RoomSlide } from "@/lib/room";

/* «To'q ko'k» dizayn: so'rovnoma, viktorina va taqsimot slaydlarining taqdimot uslubidagi ko'rinishi.
   Mantiq oddiy ko'rinish bilan bir xil; javoblar yopiq paytda sonlar ko'rsatilmaydi. */

type Join = { url: string; code: string; participants: number; slide?: number };
/** Mustaqil ko'rish: variant kartasining o'zi bosiladi (QR kerak emas). */
export type Pick = {
  mine?: number | null;
  onVote: (i: number) => void;
  /** Taqsimot: foizlar slaydning o'zida kiritiladi. */
  split?: { saved?: number[] | null; savedText?: string | null; onSend: (shares: number[], other: string) => Promise<void> };
};
type Props = {
  slide: RoomSlide;
  /** Ko'rsatiladigan natija (javoblar yopiq bo'lsa undefined). */
  result?: Result;
  /** Haqiqiy natija — javoblar sonini ko'rsatish uchun. */
  live?: Result;
  revealed?: number;
  join?: Join | null;
  pick?: Pick | null;
  hideQr?: boolean;
};

const LETTERS = "ABCDEFGHIJKL";
const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1).replace(".", ","));
const pct = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

/** Matndagi *yulduzchalar* orasidagi qism ajratib ko'rsatiladi. */
function Marked({ text }: { text: string }) {
  return <>{text.split("*").map((p, i) => (i % 2 ? <em key={i}>{p}</em> : p))}</>;
}

function Icon({ name }: { name?: string | null }) {
  if (!name) return null;
  return <i className="rn-icon" style={{ "--i": `url(/room-icons/${name}.svg)` } as CSSProperties} />;
}

/** Variant matnining boshlang'ich kattaligi (cqw): katak qancha katta bo'lsa, matn shuncha yirik. */
function labelSize(cols: number, rows: number) {
  if (rows <= 1) return cols <= 1 ? 3.6 : cols === 2 ? 3.2 : cols === 3 ? 2.7 : cols === 4 ? 2.2 : cols <= 6 ? 1.8 : 1.5;
  if (rows === 2) return cols <= 2 ? 2.6 : cols === 3 ? 2.2 : 1.9;
  return 1.7;
}

/** Matn katagiga sig'masa (uzun variant), hamma variantlar bir xil nisbatda kichraytiriladi. */
function fitLabels(box: HTMLElement, minK: number) {
  const labels = Array.from(box.querySelectorAll<HTMLElement>(".rn-opt-label"));
  box.style.removeProperty("--k");
  if (!labels.length || !labels[0].clientHeight) return;
  box.dataset.m = ""; // o'lchash paytida so'zlar o'rtasidan bo'linmaydi
  const over = () =>
    labels.some((l) => {
      const s = l.firstElementChild as HTMLElement | null;
      return !!s && (s.offsetHeight > l.clientHeight + 1 || s.offsetWidth > l.clientWidth + 1);
    });
  let k = 1;
  while (k > minK && over()) {
    k = Math.max(minK, k - 0.06);
    box.style.setProperty("--k", k.toFixed(2));
  }
  delete box.dataset.m;
}

export function NavyStage({ slide, result, live, revealed, join, hideQr, pick }: Props) {
  const d = slide.data;
  const split = slide.kind === "split";
  const open = !!result;
  const banner = (d.banner ?? []).filter((b) => b.trim());
  const list = (d.options ?? []).map((o, i) => ({ o, i })).filter((x) => x.o.trim());
  const answers = live?.total ?? 0;
  const title = d.title?.trim() || "Savol matni kiritilmagan";

  // Variant kartalari to'ri (so'rovnoma va viktorina): ustunlar, qatorlar va matn kattaligi.
  const n = list.length;
  const cols = banner.length ? Math.max(1, n) : n <= 2 ? Math.max(1, n) : n === 3 ? 3 : n === 4 ? 2 : n <= 6 ? 3 : 4;
  const rows = Math.max(1, Math.ceil(n / cols));
  const fs = labelSize(cols, rows);
  const optsRef = useRef<HTMLDivElement>(null);
  const fitKey = split ? "" : list.map((x) => `${x.o}|${d.icons?.[x.i] ?? ""}`).join("\n");
  useLayoutEffect(() => {
    const box = optsRef.current;
    if (!box) return;
    const fit = () => fitLabels(box, Math.min(1, 1.15 / fs));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    document.fonts?.ready.then(fit).catch(() => {});
    return () => ro.disconnect();
  }, [fitKey, cols, fs]);

  const qr = (caption: string, note: string | null, plain: boolean) =>
    join && !hideQr ? (
      <aside className="rn-qr" data-plain={plain ? "" : undefined}>
        <div className="rn-qr-box">
          <img src={`/api/deck-qr/${join.code}.png${join.slide ? `?s=${join.slide}` : ""}`} alt="QR kod" />
        </div>
        <b>{caption}</b>
        {note ? <small>{note}</small> : null}
        <div className="rn-join">
          <span className="rn-join-url">{join.url.replace(/^https?:\/\//, "").replace(/\/j\/\d+$/, "/join")}</span>
          <span className="rn-join-code"><small>Kod</small>{join.code.replace(/^(\d{3})(\d{3})$/, "$1 $2")}</span>
        </div>
        <span className="rn-qr-meta">{join.participants} iştirokçi · {answers} javob</span>
      </aside>
    ) : null;

  // Mustaqil ko'rishdagi taqsimot: foizlar kartalarning o'zida kiritiladi.
  const sp = split ? pick?.split ?? null : null;
  const all = d.options ?? [];
  const [vals, setVals] = useState<number[]>(() => all.map((_, i) => sp?.saved?.[i] ?? 0));
  const [note, setNote] = useState(sp?.savedText ?? "");
  const [editing, setEditing] = useState(!sp?.saved);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const sum = vals.reduce((a, b) => a + b, 0);
  const left = 100 - sum;
  const oi = otherIndex(all);
  const setVal = (i: number, v: number) => {
    const clean = Math.max(0, Math.min(100, Math.round(Number.isFinite(v) ? v : 0)));
    setVals((old) => all.map((_, j) => (j === i ? clean : old[j] ?? 0)));
    setErr(null);
  };
  const send = async () => {
    if (!sp || left !== 0 || busy) return;
    setBusy(true);
    setErr(null);
    try {
      await sp.onSend(all.map((_, i) => vals[i] ?? 0), oi >= 0 && (vals[oi] ?? 0) > 0 ? note.trim() : "");
      setEditing(false);
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      const k = m.indexOf("HubException: ");
      setErr(k >= 0 ? m.slice(k + 14) : "Yuborilmadi. Aloqani tekşiring.");
    } finally {
      setBusy(false);
    }
  };
  const form = sp ? (
    <aside className="rn-qr rn-form">
      {editing ? (
        <>
          <span className="rn-form-sum" data-state={left === 0 ? "ok" : left < 0 ? "over" : undefined}>{sum}%</span>
          <b>{left === 0 ? "Töliq taqsimlandi ✓" : left > 0 ? `Yana ${left}% qoldi` : `${-left}% ortiqça`}</b>
          <small>Har bir kartaga foiz yozing: jami 100% bölişi kerak</small>
          {oi >= 0 && (vals[oi] ?? 0) > 0 ? (
            <textarea className="rn-form-note" value={note} maxLength={200} rows={2} placeholder="Boşqa nima? Şu yerga yozing" onChange={(e) => setNote(e.target.value)} />
          ) : null}
          {err ? <span className="rn-form-err">{err}</span> : null}
          <button type="button" className="rn-form-btn" disabled={busy || left !== 0} onClick={() => void send()}>{busy ? "Yuborilmoqda…" : "Yuboriş"}</button>
        </>
      ) : (
        <>
          <span className="rn-form-sum" data-state="ok">✓</span>
          <b>Taqsimotingiz qabul qilindi</b>
          <small>Kartalarda barça iştirokçilarning örtaça taqsimoti körsatilgan</small>
          <button type="button" className="rn-form-btn" data-ghost="" onClick={() => setEditing(true)}>Özgartiriş</button>
          <span className="rn-qr-meta">{live?.total ?? 0} javob</span>
        </>
      )}
    </aside>
  ) : null;

  let body: ReactNode;

  if (split) {
    const shares = result?.shares ?? [];
    const shown = open && (result?.total ?? 0) > 0 && !(sp && editing);
    // Javoblar ochilganda eng ko'p ulush olgan yo'nalish birinchi turadi.
    if (shown) list.sort((a, b) => (shares[b.i] ?? 0) - (shares[a.i] ?? 0) || a.i - b.i);
    const others = (result?.others ?? []).filter((t) => t.text.trim());
    const lines = (d.body ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
    const cols = list.length <= 5 ? Math.max(1, list.length) : list.length <= 10 ? 5 : 6;
    body = (
      <>
        <h2 className="rn-title" data-bold="">
          <Marked text={title} />
        </h2>
        <div className="rn-body">
          <div className="rn-left" data-others={others.length ? "" : undefined}>
            {banner.length || lines.length ? (
              <div className="rn-hero">
                {banner[0] ? <span className="rn-hero-big">{banner[0]}</span> : null}
                {lines.length ? (
                  <div className="rn-hero-note">
                    {lines.map((l, k) => (k === 0 ? <b key={k}><Marked text={l} /></b> : <span key={k}><Marked text={l} /></span>))}
                  </div>
                ) : null}
              </div>
            ) : null}
            {list.length ? (
              <div className="rn-cards" style={{ "--cols": cols } as CSSProperties}>
                {list.map(({ o, i }) => {
                  const v = shares[i] ?? 0;
                  return (
                    <div className="rn-card" key={i}>
                      <Icon name={d.icons?.[i]} />
                      <span className="rn-card-label">{o}</span>
                      {sp && editing ? (
                        <label className="rn-pill rn-pill-in" data-on={(vals[i] ?? 0) > 0 ? "" : undefined}>
                          <input type="number" inputMode="numeric" min={0} max={100} placeholder="0" aria-label={`${o}: uluş, foiz`}
                            value={(vals[i] ?? 0) === 0 ? "" : vals[i]} onChange={(e) => setVal(i, e.target.value === "" ? 0 : Number(e.target.value))} />
                          %
                        </label>
                      ) : (
                        <span className="rn-pill" data-on={shown ? "" : undefined}>{shown ? fmt(v) : "…"} %</span>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rn-empty">Yo&apos;nalishlar kiritilmagan</div>
            )}
            {others.length ? (
              <div className="rn-others">
                <b>«Boşqa» deganlar:</b>
                {others.map((t, k) => <span key={k}>{t.text} <em>{t.share}%</em></span>)}
              </div>
            ) : null}
          </div>
          {form ?? qr("QR kodni skanerlang va foizlarni kiriting", "ekranda barça iştirokçilarning örtaça taqsimoti çiqadi", false)}
        </div>
      </>
    );
  } else {
    const counts = result?.counts ?? [];
    const total = result?.total ?? 0;
    const cards = n ? (
      <div className="rn-opts" ref={optsRef} data-rows={rows} style={{ "--cols": cols, "--fs": fs } as CSSProperties}>
        {list.map(({ o, i }, k) => {
          const c = counts[i] ?? 0;
          const right = revealed !== undefined && revealed === i;
          const wrong = revealed !== undefined && revealed !== i;
          return (
            <div className="rn-opt" key={i} data-right={right ? "" : undefined} data-wrong={wrong ? "" : undefined}
              data-pick={pick && revealed === undefined ? "" : undefined} data-mine={pick && pick.mine === i ? "" : undefined}
              role={pick ? "button" : undefined} tabIndex={pick ? 0 : undefined} aria-pressed={pick ? pick.mine === i : undefined}
              onClick={pick && revealed === undefined ? () => pick.onVote(i) : undefined}
              onKeyDown={pick && revealed === undefined ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); pick.onVote(i); } } : undefined}>
              <div className="rn-opt-top">
                <span className="rn-badge">{right ? "✓" : LETTERS[k] ?? k + 1}</span>
                {open ? <span className="rn-pct">{pct(c, total)}%<small>({c})</small></span> : null}
                <Icon name={d.icons?.[i]} />
              </div>
              <div className="rn-opt-label"><span>{o}</span></div>
              {open ? <i className="rn-fill" style={{ width: `${pct(c, total)}%` }} /> : null}
            </div>
          );
        })}
      </div>
    ) : (
      <div className="rn-empty">Variantlar kiritilmagan</div>
    );
    body = banner.length ? (
      <>
        {d.kicker ? <div className="rn-kicker">{d.kicker}</div> : null}
        <div className="rn-banner" data-n={banner.length}>
          {banner.map((b, k) => <div key={k}>{b}</div>)}
        </div>
        <div className="rn-body">
          <div className="rn-left">
            <h2 className="rn-title" data-bold=""><Marked text={title} /></h2>
            {cards}
          </div>
          {qr("QR kod orqali ovoz bering", null, true)}
        </div>
      </>
    ) : (
      <>
        {d.kicker ? <div className="rn-kicker">{d.kicker}</div> : null}
        <h2 className="rn-title"><Marked text={title} /></h2>
        <div className="rn-body">
          <div className="rn-left">{cards}</div>
          {qr("QR kodni skanerlang va ovoz bering", "natija ekranda darhol körinadi", false)}
        </div>
      </>
    );
  }

  return (
    <div className="rs rn" data-kind={slide.kind}>
      <div className="rn-in">{body}</div>
    </div>
  );
}

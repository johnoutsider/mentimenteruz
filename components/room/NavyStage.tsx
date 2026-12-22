"use client";

import type { CSSProperties, ReactNode } from "react";
import type { Result, RoomSlide } from "@/lib/room";

/* «To'q ko'k» dizayn: so'rovnoma, viktorina va taqsimot slaydlarining taqdimot uslubidagi ko'rinishi.
   Mantiq oddiy ko'rinish bilan bir xil; javoblar yopiq paytda sonlar ko'rsatilmaydi. */

type Join = { url: string; code: string; participants: number };
type Props = {
  slide: RoomSlide;
  /** Ko'rsatiladigan natija (javoblar yopiq bo'lsa undefined). */
  result?: Result;
  /** Haqiqiy natija — javoblar sonini ko'rsatish uchun. */
  live?: Result;
  revealed?: number;
  join?: Join | null;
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

export function NavyStage({ slide, result, live, revealed, join, hideQr }: Props) {
  const d = slide.data;
  const split = slide.kind === "split";
  const open = !!result;
  const banner = (d.banner ?? []).filter((b) => b.trim());
  const list = (d.options ?? []).map((o, i) => ({ o, i })).filter((x) => x.o.trim());
  const answers = live?.total ?? 0;
  const title = d.title?.trim() || "Savol matni kiritilmagan";

  const qr = (caption: string, note: string | null, plain: boolean) =>
    join && !hideQr ? (
      <aside className="rn-qr" data-plain={plain ? "" : undefined}>
        <div className="rn-qr-box">
          <img src={`/api/deck-qr/${join.code}.png`} alt="QR kod" />
        </div>
        <b>{caption}</b>
        {note ? <small>{note}</small> : null}
        <span className="rn-qr-meta">
          {join.url.replace(/^https?:\/\//, "").replace(/\/j\/\d+$/, "/join")} · kod {join.code.replace(/^(\d{3})(\d{3})$/, "$1 $2")}
        </span>
        <span className="rn-qr-meta">{join.participants} iştirokçi · {answers} javob</span>
      </aside>
    ) : null;

  let body: ReactNode;

  if (split) {
    const shares = result?.shares ?? [];
    const shown = open && (result?.total ?? 0) > 0;
    // Javoblar ochilganda eng ko'p ulush olgan yo'nalish birinchi turadi.
    if (shown) list.sort((a, b) => (shares[b.i] ?? 0) - (shares[a.i] ?? 0) || a.i - b.i);
    const max = Math.max(1, ...shares);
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
                      <span className="rn-pill" data-on={shown ? "" : undefined}>{shown ? fmt(v) : "…"} %</span>
                      {shown ? <i className="rn-fill" style={{ width: `${(v / max) * 100}%` }} /> : null}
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
          {qr("QR kodni skanerlang va foizlarni kiriting", "ekranda barça iştirokçilarning örtaça taqsimoti çiqadi", false)}
        </div>
      </>
    );
  } else {
    const counts = result?.counts ?? [];
    const total = result?.total ?? 0;
    const n = list.length;
    const cols = banner.length ? Math.max(1, n) : n <= 2 ? Math.max(1, n) : n === 3 ? 3 : n === 4 ? 2 : n <= 6 ? 3 : 4;
    const cards = n ? (
      <div className="rn-opts" style={{ "--cols": cols } as CSSProperties}>
        {list.map(({ o, i }, k) => {
          const c = counts[i] ?? 0;
          const right = revealed !== undefined && revealed === i;
          const wrong = revealed !== undefined && revealed !== i;
          return (
            <div className="rn-opt" key={i} data-right={right ? "" : undefined} data-wrong={wrong ? "" : undefined}>
              <div className="rn-opt-top">
                <span className="rn-badge">{right ? "✓" : LETTERS[k] ?? k + 1}</span>
                {open ? <span className="rn-pct">{pct(c, total)}%<small>({c})</small></span> : null}
                <Icon name={d.icons?.[i]} />
              </div>
              <div className="rn-opt-label">{o}</div>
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

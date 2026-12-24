"use client";

import "@/app/room.css";
import type { ReactNode } from "react";
import { imageUrl, isInteractive, plainTitle } from "@/lib/room";
import type { Result, RoomSlide } from "@/lib/room";
import { AnimImage } from "./AnimImage";
import { NavyStage } from "./NavyStage";
import type { Pick } from "./NavyStage";

const COLORS = ["#0d2d6b", "#3d5fb0", "#1a8a80", "#2d9a4a", "#e28029", "#8a4fb5", "#c0392b", "#5b6678"];

export type StageProps = {
  slide: RoomSlide | null;
  result?: Result;
  /** Viktorinada ochilgan to'g'ri javob raqami (ochilmagan bo'lsa undefined). */
  revealed?: number;
  /** Interaktiv slaydda kirish manzili, kod va QR ko'rsatilsinmi. */
  join?: { url: string; code: string; participants: number; slide?: number } | null;
  /** Ma'ruzachi uchun: savol-javobda javobni yashirish tugmasi. */
  onHide?: (questionId: number) => void;
  /** Javoblar (natijalar) ekranda vaqtincha yashirilsinmi. */
  hideResults?: boolean;
  /** QR kod paneli yashirilsinmi. */
  hideQr?: boolean;
  /** Mustaqil ko'rish: so'rovnoma/viktorinada variantning o'zi bosiladi. */
  pick?: Pick | null;
  /** Harakatsiz ko'rinish (kichik rasmchalar uchun): animatsiya o'ynalmaydi. */
  still?: boolean;
};

function Body({ text }: { text: string }) {
  const out: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) out.push(<ul key={out.length}>{list.map((l, i) => <li key={i}>{l}</li>)}</ul>);
    list = [];
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const m = /^[-•*]\s+(.*)$/.exec(line);
    if (m) list.push(m[1]);
    else {
      flush();
      if (line) out.push(<p key={out.length}>{line}</p>);
    }
  }
  flush();
  return <div className="rs-body">{out}</div>;
}

const pct = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

/** Bitta slayd (16:9). O'lchamlar konteyner eniga nisbatan (cqw) — istalgan kattalikda bir xil ko'rinadi. */
export function SlideStage({ slide, result: live, revealed, join, onHide, hideResults, hideQr, still, pick }: StageProps) {
  // Javoblar yopiq: ko'rinish o'zgarmaydi, faqat sonlar nol turadi; ochilganda haqiqiy natija chiqadi.
  const result = hideResults ? undefined : live;
  if (!slide) {
    return (
      <div className="rs">
        <div className="rs-in rs-empty">Slayd yo&apos;q</div>
      </div>
    );
  }
  const d = slide.data;
  const kind = slide.kind;
  if (d.theme === "navy" && (kind === "poll" || kind === "quiz" || kind === "split")) {
    return <NavyStage key={slide.id} slide={slide} result={result} live={live} revealed={revealed} join={join} hideQr={hideQr} pick={pick} />;
  }
  const title = plainTitle(d.title).trim();

  let content: ReactNode = null;
  let answers = 0;

  if (kind === "image") {
    // Animatsiyali rasm har safar slaydga kirilganda boshidan o'ynaydi (key — slayd raqami).
    content = !d.image ? <div className="rs-empty">Rasm yuklanmagan</div>
      : d.anim?.parts?.length && !still ? <AnimImage key={slide.id} src={imageUrl(d.image)} alt={title} anim={d.anim} />
      : <img className="rs-full" src={imageUrl(d.image)} alt={title} draggable={false} />;
  } else if (kind === "text") {
    content = (
      <div className={`rs-text${d.image || d.join ? " rs-text-img" : ""}`} key={slide.id} data-anim={still || d.join ? undefined : ""}>
        <div>
          {title ? <h2 className="rs-title">{title}</h2> : null}
          {d.body ? <Body text={d.body} /> : null}
        </div>
        {d.image ? <img src={imageUrl(d.image)} alt="" draggable={false} /> : d.join ? (
          <div className="rs-linkqr">
            <img src={`/api/deck-qr/${d.join}.png`} alt="QR kod" draggable={false} />
            <b>Anonim so&apos;rovnoma</b>
            <span>kod {d.join.replace(/^(\d{3})(\d{3})$/, "$1 $2")}</span>
          </div>
        ) : null}
      </div>
    );
  } else if (kind === "poll" || kind === "quiz") {
    const options = (d.options ?? []).filter((o) => o.trim());
    const counts = result?.counts ?? [];
    const total = result?.total ?? 0;
    answers = total;
    const max = Math.max(1, ...counts);
    content = (
      <div className="rs-bars" data-n={options.length > 5 ? "many" : undefined}>
        {(d.options ?? []).map((o, i) => {
          if (!o.trim()) return null;
          const n = counts[i] ?? 0;
          const right = revealed !== undefined && revealed === i;
          const wrong = revealed !== undefined && revealed !== i;
          return (
            <div className="rs-bar" key={i} data-right={right ? "" : undefined} data-wrong={wrong ? "" : undefined}
              data-pick={pick && revealed === undefined ? "" : undefined} data-mine={pick && pick.mine === i ? "" : undefined}
              role={pick ? "button" : undefined} tabIndex={pick ? 0 : undefined}
              onClick={pick && revealed === undefined ? () => pick.onVote(i) : undefined}>
              <div className="rs-bar-label">{right ? "✓ " : ""}{o}</div>
              <div className="rs-bar-track">
                <div className="rs-bar-fill" style={{ width: `${(n / max) * 100}%`, background: right ? "#2d9a4a" : COLORS[i % COLORS.length] }} />
              </div>
              <div className="rs-bar-num">
                <b>{pct(n, total)}%</b> <span>({n})</span>
              </div>
            </div>
          );
        })}
        {options.length === 0 ? <div className="rs-empty">Variantlar kiritilmagan</div> : null}
      </div>
    );
  } else if (kind === "split") {
    const shares = result?.shares ?? [];
    answers = result?.total ?? 0;
    const list = (d.options ?? []).map((o, i) => ({ o, i })).filter((x) => x.o.trim());
    // Javoblar ochilganda eng ko'p ulush olgan yo'nalish birinchi turadi.
    if (answers > 0) list.sort((a, b) => (shares[b.i] ?? 0) - (shares[a.i] ?? 0) || a.i - b.i);
    const others = (result?.others ?? []).filter((t) => t.text.trim());
    const max = Math.max(1, ...shares);
    const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1).replace(".", ","));
    content = list.length ? (
      <>
      <div className="rs-split" data-cols={list.length > 5 ? "2" : "1"} style={{ gridTemplateRows: `repeat(${list.length > 5 ? Math.ceil(list.length / 2) : list.length}, minmax(0, 1fr))` }}>
        {list.map(({ o, i }, n) => {
          const v = shares[i] ?? 0;
          return (
            <div className="rs-split-card" key={i}>
              <span className="rs-split-n">{String(n + 1).padStart(2, "0")}</span>
              <span className="rs-split-label">{o}</span>
              <b className="rs-split-val">{fmt(v)} %</b>
              {answers > 0 ? <i className="rs-split-fill" style={{ width: `${(v / max) * 100}%`, background: COLORS[i % COLORS.length] }} /> : null}
            </div>
          );
        })}
      </div>
      {others.length ? (
        <div className="rs-split-others">
          <b>«Boshqa» deganlar:</b>
          {others.map((t, k) => <span key={k}>{t.text} <em>{t.share}%</em></span>)}
        </div>
      ) : null}
      </>
    ) : (
      <div className="rs-empty">Yo&apos;nalishlar kiritilmagan</div>
    );
  } else if (kind === "scale") {
    const counts = result?.counts ?? [0, 0, 0, 0, 0];
    const total = result?.total ?? 0;
    answers = total;
    const max = Math.max(1, ...counts);
    content = (
      <div className="rs-scale">
        <div className="rs-scale-avg">
          <b>{total ? (result?.average ?? 0).toFixed(1).replace(".", ",") : "–"}</b>
          <span>o&apos;rtacha baho</span>
        </div>
        <div className="rs-scale-cols">
          {counts.map((n, i) => (
            <div className="rs-scale-col" key={i}>
              <span className="rs-scale-n">{n}</span>
              <div className="rs-scale-bar" style={{ height: `${(n / max) * 100}%`, background: COLORS[i % COLORS.length] }} />
              <b>{i + 1}</b>
            </div>
          ))}
        </div>
        <div className="rs-scale-labels">
          <span>{d.labels?.[0]}</span>
          <span>{d.labels?.[1]}</span>
        </div>
      </div>
    );
  } else if (kind === "wordcloud") {
    const words = result?.words ?? [];
    answers = result?.participants ?? 0;
    const max = Math.max(1, ...words.map((w) => w.count));
    content = words.length ? (
      <div className="rs-cloud">
        {words.slice(0, 40).map((w, i) => (
          <span key={w.text} style={{ fontSize: `${1.6 + (w.count / max) * 3.6}cqw`, color: COLORS[i % COLORS.length] }}>
            {w.text}
          </span>
        ))}
      </div>
    ) : (
      <div className="rs-empty">Javoblar shu yerda paydo bo&apos;ladi</div>
    );
  } else {
    const qs = result?.questions ?? [];
    answers = qs.length;
    content = qs.length ? (
      <div className={kind === "open" ? "rs-open" : "rs-qa"}>
        {qs.slice(0, kind === "open" ? 12 : 7).map((q) => (
          <div className="rs-q" key={q.id}>
            {kind === "qa" ? <b className="rs-q-votes">▲ {q.votes}</b> : null}
            <span>{q.text}</span>
            {onHide ? (
              <button type="button" className="rs-q-hide" title="Yashirish" onClick={(e) => { e.stopPropagation(); onHide(q.id); }}>
                ×
              </button>
            ) : null}
          </div>
        ))}
      </div>
    ) : (
      <div className="rs-empty">{kind === "qa" ? "Savollar shu yerda paydo bo'ladi" : "Javoblar shu yerda paydo bo'ladi"}</div>
    );
  }

  const interactive = isInteractive(kind);
  return (
    <div className="rs" data-kind={kind}>
      <div className="rs-in">
        {interactive ? (
          <>
            <h2 className="rs-question">{title || "Savol matni kiritilmagan"}</h2>
            <div className="rs-row">
              <div className="rs-main">
                {content}
              </div>
              {join && !hideQr ? (
                <aside className="rs-qr">
                  <span className="rs-qr-how">Telefoningizdan skanerlang</span>
                  <img src={`/api/deck-qr/${join.code}.png${join.slide ? `?s=${join.slide}` : ""}`} alt="QR kod" />
                  <span className="rs-qr-url">{join.url.replace(/^https?:\/\//, "").replace(/\/j\/\d+$/, "/join")}</span>
                  <b className="rs-qr-code">{join.code.replace(/^(\d{3})(\d{3})$/, "$1 $2")}</b>
                </aside>
              ) : null}
            </div>
            {join ? (
              <div className="rs-join">
                <div className="rs-join-stats">
                  <span><b>{join.participants}</b> ishtirokchi</span>
                  <span><b>{live?.total ?? live?.participants ?? live?.questions?.length ?? 0}</b> javob</span>
                </div>
              </div>
            ) : null}
          </>
        ) : (
          content
        )}
      </div>
    </div>
  );
}

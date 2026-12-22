"use client";

import { live, useLive } from "@/lib/live";
import type { CloudResult, InteractionDef, LiveState, PollResult, QaResult, ScaleResult } from "@/lib/live";

const COLORS = ["#0d2d6b", "#3d5fb0", "#1a8a80", "#2e8b47", "#c8781e", "#8a3db0"];
/** Shkala 1→5: och ko'kdan to'q ko'kka. */
const SCALE = ["#b3c3e3", "#87a0d6", "#5a7cc4", "#2f55a3", "#0d2d6b"];

const shortUrl = (u: string) => u.replace(/^https?:\/\//, "");

/** Interaktiv slayd (1920×1080): savol, jonli natija, qo'shilish uchun QR va hisoblagich. */
export function LiveSlide({ id, kicker }: { id: string; kicker: string }) {
  const s = useLive();
  const def = s.defs.find((d) => d.id === id);
  const closed = s.closed.has(id);
  return (
    <div className="slide live-slide">
      <div className="ls-topbar" />
      <img className="ls-logo" alt="NQAAE logotipi" draggable={false} src="/media/4134b3e80a2d.png" />
      <div className="ls-kicker">{kicker}</div>
      <div className="t ls-question" role="heading" aria-level={2}>
        {def?.question ?? "…"}
      </div>
      <div className="ls-body">{def ? <Body def={def} s={s} /> : null}</div>
      <div className="ls-foot">
        <span className="ls-live" data-status={s.status}>
          {s.status === "online" ? "● JONLI" : s.status === "connecting" ? "○ ulanmoqda" : "○ aloqa yo'q"}
        </span>
        <span>{s.participants} ishtirokchi</span>
        <span>{answers(def, s)} javob</span>
        {closed && <span className="ls-closed">Ovoz berish yopilgan</span>}
      </div>
      <div className="ls-join">
        <div className="ls-join-text">
          <div className="ls-join-label">Telefoningizdan qatnashing</div>
          <div className="ls-join-url">{shortUrl(s.joinUrl)}</div>
        </div>
        <img className="ls-join-qr" alt="Qatnashish uchun QR kod" draggable={false} src="/api/join-qr.png" />
      </div>
    </div>
  );
}

function answers(def: InteractionDef | undefined, s: LiveState): number {
  const r = def && s.results[def.id];
  if (!def || !r) return 0;
  if (def.type === "wordcloud") return (r as CloudResult).words.reduce((a, w) => a + w.count, 0);
  if (def.type === "qa") return (r as QaResult).questions.length;
  return (r as PollResult).total;
}

function Body({ def, s }: { def: InteractionDef; s: LiveState }) {
  const r = s.results[def.id];
  switch (def.type) {
    case "poll":
      return <Bars def={def} r={r as PollResult | undefined} />;
    case "scale":
      return <Scale def={def} r={r as ScaleResult | undefined} />;
    case "wordcloud":
      return <Cloud r={r as CloudResult | undefined} />;
    case "qa":
      return <Qa r={r as QaResult | undefined} presenter={s.presenter} />;
  }
}

function Bars({ def, r }: { def: InteractionDef; r?: PollResult }) {
  const total = r?.total ?? 0;
  const max = Math.max(1, ...(r?.counts ?? [0]));
  return (
    <div className="ls-bars">
      {def.options!.map((o, i) => {
        const n = r?.counts[i] ?? 0;
        const pct = total ? Math.round((n / total) * 100) : 0;
        return (
          <div key={i} className="ls-bar-row">
            <div className="ls-bar-label">{o}</div>
            <div className="ls-bar-track">
              <div className="ls-bar-fill" style={{ width: `${(n / max) * 100}%`, background: COLORS[i % COLORS.length] }} />
            </div>
            <div className="ls-bar-num">
              {pct}% <small>({n})</small>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Scale({ def, r }: { def: InteractionDef; r?: ScaleResult }) {
  const counts = r?.counts ?? [0, 0, 0, 0, 0];
  const max = Math.max(1, ...counts);
  return (
    <div className="ls-scale">
      <div className="ls-scale-cols">
        {counts.map((n, i) => (
          <div key={i} className="ls-scale-col">
            <div className="ls-scale-n">{n}</div>
            <div className="ls-scale-bar" style={{ height: `${(n / max) * 100}%`, background: SCALE[i] }} />
            <div className="ls-scale-v">{i + 1}</div>
          </div>
        ))}
        <div className="ls-scale-ends">
          <span>{def.labels?.[0]}</span>
          <span>{def.labels?.[1]}</span>
        </div>
      </div>
      <div className="ls-scale-avg">
        <div className="ls-scale-avg-num">{r && r.total ? r.average.toFixed(1).replace(".", ",") : "—"}</div>
        <div className="ls-scale-avg-label">o'rtacha baho (5 dan)</div>
      </div>
    </div>
  );
}

/** So'zlar buluti: tez-tez yozilgan so'z kattaroq. Joylashuv barqaror (so'z matnidan xesh). */
function Cloud({ r }: { r?: CloudResult }) {
  const words = r?.words ?? [];
  if (words.length === 0) return <div className="ls-empty">So'zlar shu yerda paydo bo'ladi…</div>;
  const max = words[0].count;
  const hash = (t: string) => [...t].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const ordered = [...words].sort((a, b) => hash(a.text) - hash(b.text));
  // Eng kattasi o'rtada tursin.
  const top = ordered.findIndex((w) => w.text === words[0].text);
  const [big] = ordered.splice(top, 1);
  ordered.splice(Math.floor(ordered.length / 2), 0, big);
  return (
    <div className="ls-cloud">
      {ordered.map((w) => {
        const k = Math.pow(w.count / max, 0.75);
        return (
          <span
            key={w.text}
            className="ls-word"
            style={{ fontSize: `${30 + k * 90}px`, color: COLORS[hash(w.text) % 4], opacity: 0.55 + k * 0.45 }}
          >
            {w.text}
          </span>
        );
      })}
    </div>
  );
}

function Qa({ r, presenter }: { r?: QaResult; presenter: boolean }) {
  const list = (r?.questions ?? []).slice(0, 6);
  if (list.length === 0) return <div className="ls-empty">Savollar shu yerda paydo bo'ladi…</div>;
  return (
    <div className="ls-qa">
      {list.map((q) => (
        <div key={q.id} className="ls-qa-item" data-answered={q.answered ? "" : undefined}>
          <div className="ls-qa-votes">
            ▲<b>{q.votes}</b>
          </div>
          <div className="ls-qa-text">{q.text}</div>
          {presenter && (
            <div className="ls-qa-actions">
              <button type="button" onClick={() => void live.setAnswered(q.id, !q.answered)}>
                {q.answered ? "Qaytarish" : "✓ Javob berildi"}
              </button>
              <button type="button" onClick={() => void live.hide(q.id)}>
                Yashirish
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/** "Qo'shiling" slaydi: katta QR kod va qo'shilganlar soni. */
export function JoinSlide() {
  const s = useLive();
  return (
    <div className="slide live-slide join-slide">
      <div className="ls-topbar" />
      <img className="ls-logo" alt="NQAAE logotipi" draggable={false} src="/media/4134b3e80a2d.png" />
      <div className="js-left">
        <div className="ls-kicker">INTERAKTIV TAQDIMOT</div>
        <div className="t js-title" role="heading" aria-level={2}>
          Telefoningizni oling: savollarga javob bering, natija ekranda darhol ko'rinadi
        </div>
        <ol className="js-steps">
          <li>
            <b>1</b>Kamerani o'ngdagi QR kodga qarating
          </li>
          <li>
            <b>2</b>yoki brauzerda oching: <span className="js-url">{shortUrl(s.joinUrl)}</span>
          </li>
          <li>
            <b>3</b>Savol chiqqanda telefoningizda o'zi paydo bo'ladi
          </li>
        </ol>
        <div className="js-count">
          <span className="js-count-n">{s.participants}</span> kishi qo'shildi
        </div>
      </div>
      <div className="js-qr-card">
        <img className="js-qr" alt="Qatnashish uchun QR kod" draggable={false} src="/api/join-qr.png" />
        <div className="js-qr-hint">Login va ro'yxatdan o'tish shart emas</div>
      </div>
    </div>
  );
}

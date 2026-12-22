"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { errorText, live, useLive } from "@/lib/live";
import type { InteractionDef, LiveState, QaResult } from "@/lib/live";
import { REVIEW_ID, reviewList, splitTag, withTag } from "@/slides/review";

const REACTIONS = ["👍", "❤️", "👏", "😂", "🤔", "🎉"];

/** Tomoshabin telefoni: ma'ruzachi ochgan savolga javob beradi va ekranga reaksiya yuboradi. */
export function Audience() {
  const s = useLive("audience");
  const [toast, setToast] = useState<string | null>(null);
  const def = s.defs.find((d) => d.id === s.activeId);
  /** Takliflar rejimida xodim o'zi tanlagan slayd (null — ma'ruzachi ekraniga ergashadi). */
  const [picked, setPick] = useState<number | null>(null);
  const review = def?.id === REVIEW_ID;
  const pick = review ? picked : null;

  useEffect(() => {
    document.documentElement.classList.add("aud");
    return () => document.documentElement.classList.remove("aud");
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const fail = (e: unknown) => setToast(errorText(e));

  return (
    <div className="aud-page">
      <header className="aud-head">
        <img src="/media/4134b3e80a2d.png" alt="NQAAE" className="aud-logo" />
        <div className="aud-title">ENAEE Bosh Assambleyasi</div>
        <span className="aud-status" data-status={s.status} title={STATUS[s.status]}>
          {STATUS[s.status]}
        </span>
      </header>

      <main className="aud-main">
        {/* Asosiy ekrandagi slayd: ma'ruzachi qayerda bo'lsa, telefonda ham o'sha slayd. */}
        <div className="aud-screen">
          <iframe
            key={pick ?? "follow"}
            src={pick != null ? `/?embed=1&pick=1#${pick + 1}` : "/?embed=1"}
            title={pick != null ? `${pick + 1}-slayd` : "Ekrandagi slayd"}
            tabIndex={-1}
          />
        </div>
        {s.status !== "online" && s.defs.length === 0 ? (
          <Card>
            <p className="aud-muted">Ulanmoqda…</p>
          </Card>
        ) : !def ? (
          <Card>
            <div className="aud-wait" aria-hidden="true">👀</div>
            <h1 className="aud-q">Taqdimotni kuzating</h1>
            <p className="aud-muted">Savol chiqqanda shu yerda o'zi paydo bo'ladi. Sahifani yopmang.</p>
          </Card>
        ) : (
          <Card key={def.id}>
            <h1 className="aud-q">{def.question}</h1>
            {review ? (
              <Suggest def={def} s={s} fail={fail} pick={pick} setPick={setPick} />
            ) : s.closed.has(def.id) ? (
              <p className="aud-note">Ovoz berish yopilgan. Natija ekranda.</p>
            ) : (
              <Answer def={def} s={s} fail={fail} />
            )}
          </Card>
        )}
      </main>

      <footer className="aud-react" aria-label="Ekranga reaksiya yuborish">
        {REACTIONS.map((e) => (
          <button key={e} type="button" className="aud-emoji" onClick={() => void live.react(e)} aria-label={`Reaksiya ${e}`}>
            {e}
          </button>
        ))}
      </footer>

      {toast && (
        <div className="aud-toast" role="alert">
          {toast}
        </div>
      )}
    </div>
  );
}

const STATUS = { online: "Ulangan", connecting: "Ulanmoqda", offline: "Aloqa yo'q" } as const;

function Card({ children }: { children: React.ReactNode }) {
  return <section className="aud-card">{children}</section>;
}

function Answer({ def, s, fail }: { def: InteractionDef; s: LiveState; fail: (e: unknown) => void }) {
  const mine = s.mine[def.id];
  switch (def.type) {
    case "poll":
      return (
        <>
          <div className="aud-options">
            {def.options!.map((o, i) => (
              <button
                key={i}
                type="button"
                className="aud-option"
                aria-pressed={mine?.value === i}
                onClick={() => live.vote(def.id, i).catch(fail)}
              >
                <span className="aud-dot" aria-hidden="true" />
                {o}
              </button>
            ))}
          </div>
          {mine?.value != null && <p className="aud-note">✓ Ovozingiz qabul qilindi. Fikringiz o'zgarsa, boshqasini bosing.</p>}
        </>
      );
    case "scale":
      return (
        <>
          <div className="aud-scale">
            {[1, 2, 3, 4, 5].map((v) => (
              <button
                key={v}
                type="button"
                className="aud-scale-btn"
                aria-pressed={mine?.value === v}
                onClick={() => live.vote(def.id, v).catch(fail)}
              >
                {v}
              </button>
            ))}
          </div>
          <div className="aud-scale-labels">
            <span>1 — {def.labels?.[0]}</span>
            <span>5 — {def.labels?.[1]}</span>
          </div>
          {mine?.value != null && <p className="aud-note">✓ Bahoingiz qabul qilindi: {mine.value}.</p>}
        </>
      );
    case "wordcloud":
      return <Words def={def} mine={mine?.words ?? []} fail={fail} />;
    case "qa":
      return <Questions def={def} s={s} fail={fail} />;
  }
}

function Words({ def, mine, fail }: { def: InteractionDef; mine: string[]; fail: (e: unknown) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const limit = def.maxWords ?? 3;
  const left = limit - mine.length;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      await live.words(def.id, [text]);
      setText("");
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {left > 0 ? (
        <form className="aud-form" onSubmit={submit}>
          <input
            className="aud-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={30}
            placeholder="So'z yoki qisqa ibora"
            autoComplete="off"
            enterKeyHint="send"
            aria-label="So'z"
          />
          <button className="aud-send" type="submit" disabled={busy || !text.trim()}>
            Yuborish
          </button>
        </form>
      ) : (
        <p className="aud-note">✓ Rahmat! So'zlaringiz ekrandagi bulutda.</p>
      )}
      {mine.length > 0 && (
        <div className="aud-chips">
          {mine.map((w) => (
            <span key={w} className="aud-chip">
              {w}
            </span>
          ))}
        </div>
      )}
      {left > 0 && <p className="aud-muted">Yana {left} ta so'z yuborishingiz mumkin.</p>}
    </>
  );
}

/** Takliflar: xodim slaydni o'zi tanlaydi (tepada o'sha slayd ko'rinadi) va shu slayd bo'yicha taklif yozadi. */
function Suggest({
  def,
  s,
  fail,
  pick,
  setPick,
}: {
  def: InteractionDef;
  s: LiveState;
  fail: (e: unknown) => void;
  pick: number | null;
  setPick: (i: number | null) => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const list = reviewList();
  // Tanlanmagan bo'lsa — ma'ruzachi turgan slayd (u ro'yxatda bo'lsa), aks holda birinchisi.
  const here = list.find((x) => x.index === s.slide?.index) ?? list[0];
  const pos = Math.max(0, list.findIndex((x) => x.index === (pick ?? here?.index)));
  const item = list[pos];
  const mine = s.mine[def.id];
  const upvoted = new Set(mine?.upvoted ?? []);
  const all = ((s.results[def.id] as QaResult | undefined)?.questions ?? []).map((q) => ({ ...q, ...splitTag(q.text) }));
  const forSlide = all.filter((q) => q.key === item?.key);
  const closed = s.closed.has(def.id);

  if (!item) return <p className="aud-muted">Taklif yoziladigan slaydlar yo&apos;q.</p>;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 3 || busy) return;
    setBusy(true);
    try {
      await live.ask(def.id, withTag(item.key, text));
      setText("");
      setSent(true);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  const go = (p: number) => {
    setPick(list[p].index);
    setSent(false);
  };

  return (
    <>
      <div className="aud-pick">
        <button type="button" className="aud-pick-arrow" disabled={pos === 0} onClick={() => go(pos - 1)} aria-label="Oldingi slayd">
          ←
        </button>
        <div className="aud-pick-name">
          <b>{item.index + 1}-slayd</b>
          <span>{item.label}</span>
        </div>
        <button type="button" className="aud-pick-arrow" disabled={pos === list.length - 1} onClick={() => go(pos + 1)} aria-label="Keyingi slayd">
          →
        </button>
      </div>
      <div className="aud-pick-all" role="group" aria-label="Slaydni tanlash">
        {list.map((x, p) => {
          const n = all.filter((q) => q.key === x.key).length;
          return (
            <button key={x.key} type="button" className="aud-pick-chip" aria-pressed={p === pos} onClick={() => go(p)} title={x.label}>
              {x.index + 1}
              {n > 0 && <i>{n}</i>}
            </button>
          );
        })}
      </div>
      {pick != null ? (
        <button type="button" className="aud-pick-back" onClick={() => setPick(null)}>
          ↩ Ma&apos;ruzachi ekraniga qaytish
        </button>
      ) : (
        <p className="aud-muted">Tepada ma&apos;ruzachi ekrani. Boshqa slaydni ko&apos;rish uchun raqamini bosing.</p>
      )}

      {closed ? (
        <p className="aud-note">Taklif qabul qilish yopilgan.</p>
      ) : (
        <form className="aud-form aud-form-col aud-suggest" onSubmit={submit}>
          <textarea
            className="aud-input aud-textarea"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setSent(false);
            }}
            maxLength={600}
            rows={4}
            placeholder={`${item.index + 1}-slayd bo'yicha taklifingiz: nimani qo'shish, tuzatish yoki olib tashlash kerak`}
            aria-label={`${item.index + 1}-slayd bo'yicha taklif`}
          />
          <button className="aud-send" type="submit" disabled={busy || text.trim().length < 3}>
            Taklif yuborish
          </button>
        </form>
      )}
      {sent && <p className="aud-note">✓ Taklifingiz qabul qilindi. Yana yozishingiz yoki boshqa slaydni tanlashingiz mumkin.</p>}

      {forSlide.length > 0 && <p className="aud-muted">Shu slayd bo&apos;yicha takliflar ({forSlide.length}). Qo&apos;shilsangiz, ▲ bosing.</p>}
      <ul className="aud-qa">
        {forSlide.map((q) => (
          <li key={q.id} className="aud-qa-item">
            <button
              type="button"
              className="aud-up"
              aria-pressed={upvoted.has(q.id)}
              aria-label={`Qo'llab-quvvatlash, hozir ${q.votes}`}
              onClick={() => live.upvote(def.id, q.id).catch(fail)}
            >
              ▲<span>{q.votes}</span>
            </button>
            <span className="aud-qa-text">{q.text}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Questions({ def, s, fail }: { def: InteractionDef; s: LiveState; fail: (e: unknown) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const mine = s.mine[def.id];
  const upvoted = new Set(mine?.upvoted ?? []);
  const list = (s.results[def.id] as QaResult | undefined)?.questions ?? [];
  const left = (def.maxQuestions ?? 5) - (mine?.asked ?? 0);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 3 || busy) return;
    setBusy(true);
    try {
      await live.ask(def.id, text);
      setText("");
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {left > 0 && (
        <form className="aud-form aud-form-col" onSubmit={submit}>
          <textarea
            className="aud-input aud-textarea"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={280}
            rows={3}
            placeholder="Savolingizni yozing"
            aria-label="Savol"
          />
          <button className="aud-send" type="submit" disabled={busy || text.trim().length < 3}>
            Savol yuborish
          </button>
        </form>
      )}
      {list.length > 0 && <p className="aud-muted">Boshqalarning savollari: muhimiga ▲ bosing.</p>}
      <ul className="aud-qa">
        {list.map((q) => (
          <li key={q.id} className="aud-qa-item" data-answered={q.answered ? "" : undefined}>
            <button
              type="button"
              className="aud-up"
              aria-pressed={upvoted.has(q.id)}
              aria-label={`Ovoz berish, hozir ${q.votes}`}
              onClick={() => live.upvote(def.id, q.id).catch(fail)}
            >
              ▲<span>{q.votes}</span>
            </button>
            <span className="aud-qa-text">
              {q.text}
              {q.answered && <em className="aud-qa-done"> · javob berildi</em>}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * Asosiy taqdimot sahifasidagi (kalitsiz ochilgan) javob paneli: tomoshabin ekranga ergashib turib,
 * shu yerning o'zida savolga javob beradi yoki taklif yozadi. Savol chiqqanda panel o'zi ochiladi.
 */
export function ViewerPanel() {
  const s = useLive();
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [picked, setPick] = useState<number | null>(null);
  const def = s.defs.find((d) => d.id === s.activeId);
  const review = def?.id === REVIEW_ID;

  // Yangi savol faollashganda panel ochiladi.
  useEffect(() => {
    if (s.activeId) setOpen(true);
  }, [s.activeId]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  if (s.presenter || !def) return null;
  const fail = (e: unknown) => setToast(errorText(e));

  return (
    <aside className="vp" data-open={open ? "" : undefined} aria-label="Javob berish">
      <button type="button" className="vp-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>{review ? "✍ Taklif yozish" : "✋ Javob berish"}</span>
        <i aria-hidden="true">{open ? "–" : "+"}</i>
      </button>
      {open && (
        <div className="vp-body">
          <h2 className="aud-q">{def.question}</h2>
          {review ? (
            <Suggest def={def} s={s} fail={fail} pick={picked} setPick={setPick} />
          ) : s.closed.has(def.id) ? (
            <p className="aud-note">Ovoz berish yopilgan. Natija ekranda.</p>
          ) : (
            <Answer def={def} s={s} fail={fail} />
          )}
          {toast && (
            <p className="vp-toast" role="alert">
              {toast}
            </p>
          )}
        </div>
      )}
    </aside>
  );
}
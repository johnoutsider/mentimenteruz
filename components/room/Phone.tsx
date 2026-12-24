"use client";

import "@/app/room.css";
import { useEffect, useState } from "react";
import { errorText, isInteractive, otherIndex, plainTitle, useRoom } from "@/lib/room";
import type { Room, RoomSlide } from "@/lib/room";
import { SlideStage } from "./SlideStage";

/**
 * Telefon sahifasi: joriy slayd interaktiv bo'lsa — javob berish, aks holda slaydning o'zi.
 * slideId berilsa (mustaqil ko'rishdagi QR yoki «Javob berish» tugmasi) — boshqaruvchiga ergashmasdan aynan shu savol ochiladi.
 */
export function Phone({ code, slideId }: { code: string; slideId?: number }) {
  const room = useRoom(code, false, false, slideId != null);
  const { snap } = room;

  useEffect(() => {
    if (snap) document.title = snap.title;
  }, [snap?.title]); // eslint-disable-line react-hooks/exhaustive-deps

  // Boshqaruvchi boshqa taqdimotni ko'rsatayotgan bo'lsa, telefon eski taqdimotda qolib ketmaydi.
  const deckId = snap?.deckId;
  const anonymous = !!snap?.anonymous;
  const [step, setStep] = useState(0);
  const [own, setOwn] = useState<number | null>(slideId ?? null);
  const [finished, setFinished] = useState(false);
  useEffect(() => {
    if (!deckId || anonymous || own !== null) return;
    const check = async () => {
      try {
        const r = await fetch("/api/current", { cache: "no-store" });
        if (!r.ok) return;
        const d = (await r.json()) as { id: string | null; live?: boolean };
        if (d.live && d.id && d.id !== deckId && !anonymous) window.location.replace(`/j/${d.id}`);
      } catch {}
    };
    void check();
    const t = window.setInterval(() => void check(), 8000);
    return () => window.clearInterval(t);
  }, [deckId, anonymous, own]);

  if (room.status === "missing") {
    return (
      <div className="rm-page">
        <div className="rp">
          <div className="rm-err">{room.error ?? "Taqdimot topilmadi."}</div>
          <a className="rm-btn" href="/join">Kodni qayta kiritish</a>
        </div>
      </div>
    );
  }
  if (!snap) {
    return (
      <div className="rm-page">
        <div className="rp rm-note">{room.status === "offline" ? (room.error ?? "Aloqa yo'q.") : "Ulanmoqda…"}</div>
      </div>
    );
  }
  if (snap.anonymous) {
    const n = snap.slides.length;
    const i = Math.min(step, n);
    const cur = snap.slides[i] ?? null;
    return (
      <div className="rm-page">
        <div className="rp">
          <div className="rp-head">
            <b>{snap.title}</b>
            <span>{cur ? `${i + 1} / ${n}` : ""}{room.status !== "online" ? " · aloqa tiklanmoqda" : ""}</span>
          </div>
          <div className="rp-anon">Anonim so&apos;rovnoma: ismingiz so&apos;ralmaydi va saqlanmaydi.</div>
          {cur ? <Answer key={cur.id} room={room} slide={cur} /> : (
            <div className="rp-done">
              <h1 className="rp-name-title">Rahmat!</h1>
              <p className="rm-note">Fikrlaringiz qabul qilindi. Ular keyingi ma&apos;ruzalarni yaxshilashga yordam beradi.</p>
            </div>
          )}
          <div className="rm-row rp-steps">
            {i > 0 ? <button className="rm-btn" type="button" onClick={() => setStep(i - 1)}>← Oldingi</button> : null}
            {cur ? <button className="rm-btn rm-btn-main" type="button" onClick={() => setStep(i + 1)}>{i + 1 < n ? "Keyingi →" : "Yakunlash"}</button> : null}
          </div>
        </div>
      </div>
    );
  }
  // Mustaqil ko'rishda (aniq savol ochilganda) F.I.Sh. so'ralmaydi.
  if (!snap.presenter && !snap.name && own === null) {
    return (
      <div className="rm-page">
        <div className="rp">
          <div className="rp-head">
            <b>{snap.title}</b>
            <span>{room.status !== "online" ? "aloqa tiklanmoqda" : ""}</span>
          </div>
          <NameForm room={room} />
        </div>
      </div>
    );
  }
  // Mustaqil ko'rish: tanlangan savol, savollar orasida o'zi o'tadi.
  const questions = snap.slides.filter((s) => isInteractive(s.kind));
  const qi = own === null ? -1 : questions.findIndex((s) => s.id === own);
  if (qi >= 0 && finished) {
    return (
      <div className="rm-page">
        <div className="rp">
          <div className="rp-head"><b>{snap.title}</b><span /></div>
          <div className="rp-done">
            <h1 className="rp-name-title">Rahmat!</h1>
            <p className="rm-note">Javoblaringiz qabul qilindi.</p>
          </div>
          <div className="rp-self">
            <button className="rm-btn" type="button" onClick={() => setFinished(false)}>← Savollarga qaytish</button>
            <a className="rm-btn rm-btn-main" href="/">Taqdimotni ko&apos;rish</a>
          </div>
        </div>
      </div>
    );
  }
  if (qi >= 0) {
    const cur = questions[qi];
    return (
      <div className="rm-page">
        <div className="rp">
          <div className="rp-head">
            <b>{snap.title}</b>
            <span>Savol {qi + 1} / {questions.length}{room.status !== "online" ? " · aloqa tiklanmoqda" : ""}</span>
          </div>
          <Answer key={cur.id} room={room} slide={cur} />
          <div className="rp-self">
            {qi > 0 ? <button className="rm-btn" type="button" onClick={() => setOwn(questions[qi - 1].id)}>← Oldingi savol</button> : null}
            {qi + 1 < questions.length ? <button className="rm-btn" type="button" onClick={() => setOwn(questions[qi + 1].id)}>Keyingi savol →</button> : null}
            <button className="rm-btn rm-btn-main" type="button" onClick={() => setFinished(true)}>Tugatish</button>
          </div>
        </div>
      </div>
    );
  }
  const slide = snap.slides[snap.pos] ?? null;
  return (
    <div className="rm-page">
      <div className="rp">
        <div className="rp-head">
          <b>{snap.title}</b>
          <span>{snap.slides.length ? snap.pos + 1 : 0} / {snap.slides.length}{room.status !== "online" ? " · aloqa tiklanmoqda" : ""}</span>
        </div>
        {slide ? <Answer key={slide.id} room={room} slide={slide} /> : <div className="rm-note">Taqdimot hali boshlanmagan.</div>}
      </div>
    </div>
  );
}

/** Ulanishdagi birinchi qadam: F.I.Sh. kiritilmaguncha taqdimot mazmuni ko'rsatilmaydi. */
function NameForm({ room }: { room: Room }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    try {
      setName(localStorage.getItem("room-fish") ?? "");
    } catch {}
  }, []);
  const ok = name.trim().length >= 3;
  const send = async () => {
    setBusy(true);
    setErr(null);
    try {
      await room.setName(name);
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="rp-name" onSubmit={(e) => { e.preventDefault(); if (ok && !busy) void send(); }}>
      <h1 className="rp-name-title">Xush kelibsiz!</h1>
      <p className="rm-note">Boshlash uchun familiya, ism va sharifingizni yozing.</p>
      {err ? <div className="rm-err">{err}</div> : null}
      <label className="rm-label" htmlFor="rp-fish">F.I.Sh.</label>
      <input id="rp-fish" className="rm-input" value={name} maxLength={100} autoComplete="name" autoFocus
        placeholder="Masalan: Karimov Anvar Baxtiyorovich" onChange={(e) => setName(e.target.value)} />
      <button className="rm-btn rm-btn-main" type="submit" disabled={!ok || busy}>{busy ? "Yuborilmoqda…" : "Davom etish"}</button>
    </form>
  );
}

function Answer({ room, slide }: { room: Room; slide: RoomSlide }) {
  const snap = room.snap!;
  const [err, setErr] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const mine = snap.mine[slide.id] ?? {};
  const result = snap.results[slide.id];
  const d = slide.data;

  const run = async (f: () => Promise<void>) => {
    setBusy(true);
    setErr(null);
    try {
      await f();
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  if (slide.kind === "image" || slide.kind === "text") {
    return (
      <>
        <div className="rp-slide"><SlideStage slide={slide} /></div>
        {d.join ? (
          <a className="rm-btn rm-btn-main rp-link" href={`/j/${d.join}`} target="_blank" rel="noreferrer">Anonim so&apos;rovnomani ochish →</a>
        ) : snap.anonymous ? null : (
          <div className="rp-watch">Savol chiqqanda shu yerda javob berasiz.</div>
        )}
      </>
    );
  }

  const head = (
    <>
      {d.kicker ? <div className="rp-kicker">{d.kicker}{d.banner?.length ? `: ${d.banner.join(" / ")}` : ""}</div> : null}
      <div className="rp-q">{plainTitle(d.title) || "Savol"}</div>
      {err ? <div className="rm-err">{err}</div> : null}
    </>
  );

  if (slide.kind === "poll" || slide.kind === "quiz") {
    const revealed = snap.revealed[slide.id];
    const locked = revealed !== undefined;
    return (
      <>
        {head}
        <div className="rp-opts">
          {(d.options ?? []).map((o, i) =>
            o.trim() ? (
              <button key={i} type="button" className="rp-opt" disabled={busy || locked}
                data-on={mine.value === i && !locked ? "" : undefined}
                data-right={locked && revealed === i ? "" : undefined}
                data-wrong={locked && mine.value === i && revealed !== i ? "" : undefined}
                onClick={() => void run(() => room.vote(slide.id, i))}>
                {o}
              </button>
            ) : null,
          )}
        </div>
        {locked ? (
          <div className="rp-ok">{mine.value == null ? "To'g'ri javob ko'rsatildi." : mine.value === revealed ? "To'g'ri javob berdingiz!" : "Bu safar noto'g'ri."}</div>
        ) : mine.value != null ? (
          <div className="rp-ok">Javobingiz qabul qilindi. Boshqa variantni bosib o&apos;zgartirishingiz mumkin.</div>
        ) : null}
      </>
    );
  }

  if (slide.kind === "scale") {
    return (
      <>
        {head}
        <div className="rp-scale">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" className="rp-opt" disabled={busy} data-on={mine.value === n ? "" : undefined}
              onClick={() => void run(() => room.vote(slide.id, n))}>
              {n}
            </button>
          ))}
        </div>
        <div className="rp-ends"><span>{d.labels?.[0]}</span><span>{d.labels?.[1]}</span></div>
        {mine.value != null ? <div className="rp-ok">Bahoyingiz qabul qilindi.</div> : null}
      </>
    );
  }

  if (slide.kind === "split") {
    return <SplitAnswer room={room} slide={slide} head={head} saved={mine.shares ?? null} savedText={mine.text ?? ""} />;
  }

  if (slide.kind === "wordcloud") {
    const own = mine.words ?? [];
    const limit = d.maxWords ?? 3;
    const left = limit - own.length;
    return (
      <>
        {head}
        {left > 0 ? (
          <form onSubmit={(e) => { e.preventDefault(); const w = text.trim(); if (w) void run(async () => { await room.words(slide.id, [w]); setText(""); }); }}>
            <input className="rm-input" value={text} maxLength={30} placeholder="Bitta so'z yoki qisqa ibora" onChange={(e) => setText(e.target.value)} />
            <div className="rm-row" style={{ marginTop: ".7em" }}>
              <button className="rm-btn rm-btn-main" type="submit" disabled={busy || !text.trim()}>Yuborish</button>
              <span className="rm-note">Yana {left} ta so&apos;z yuborishingiz mumkin.</span>
            </div>
          </form>
        ) : (
          <div className="rp-ok">Barcha so&apos;zlaringiz qabul qilindi.</div>
        )}
        <div className="rp-chips">{own.map((w) => <span key={w}>{w}</span>)}</div>
      </>
    );
  }

  // Savol-javob va ochiq javob
  const qa = slide.kind === "qa";
  const limit = qa ? 5 : 3;
  const asked = mine.asked ?? 0;
  const upvoted = new Set(mine.upvoted ?? []);
  return (
    <>
      {head}
      {asked < limit ? (
        <form onSubmit={(e) => { e.preventDefault(); const t = text.trim(); if (t) void run(async () => { await room.ask(slide.id, t); setText(""); }); }}>
          <textarea className="rm-area" value={text} maxLength={600} placeholder={qa ? "Savolingizni yozing" : "Javobingizni yozing"} onChange={(e) => setText(e.target.value)} />
          <div className="rm-row" style={{ marginTop: ".7em" }}>
            <button className="rm-btn rm-btn-main" type="submit" disabled={busy || text.trim().length < 2}>Yuborish</button>
            {asked > 0 ? <span className="rp-ok" style={{ margin: 0 }}>Yuborildi ({asked} / {limit}).</span> : null}
          </div>
        </form>
      ) : (
        <div className="rp-ok">Barcha {limit} ta {qa ? "savolingiz" : "javobingiz"} qabul qilindi.</div>
      )}
      {qa ? (
        <div className="rp-list">
          {(result?.questions ?? []).map((q) => (
            <div className="rp-item" key={q.id}>
              <span>{q.text}</span>
              <button type="button" className="rp-up" data-on={upvoted.has(q.id) ? "" : undefined} disabled={busy}
                onClick={() => void run(() => room.upvote(q.id, slide.id))}>
                ▲ {q.votes}
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </>
  );
}

/** Taqsimot: 100% ni yo'nalishlarga bo'lish. Jami aniq 100 bo'lgandagina yuboriladi. */
function SplitAnswer({ room, slide, head, saved, savedText }: { room: Room; slide: RoomSlide; head: React.ReactNode; saved: number[] | null; savedText: string }) {
  const options = slide.data.options ?? [];
  const oi = otherIndex(options);
  const [note, setNote] = useState(savedText);
  const [vals, setVals] = useState<number[]>(() => options.map((_, i) => saved?.[i] ?? 0));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState(!!saved);
  // Muharrirda yo'nalishlar soni o'zgarsa, kiritilgan qiymatlar moslashtiriladi.
  useEffect(() => {
    setVals((v) => (v.length === options.length ? v : options.map((_, i) => v[i] ?? 0)));
  }, [options.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const sum = vals.reduce((a, b) => a + b, 0);
  const left = 100 - sum;
  const set = (i: number, v: number) => {
    const clean = Math.max(0, Math.min(100, Math.round(Number.isFinite(v) ? v : 0)));
    setVals((old) => old.map((x, j) => (j === i ? clean : x)));
    setSent(false);
    setErr(null);
  };
  const send = async () => {
    setBusy(true);
    setErr(null);
    try {
      await room.split(slide.id, vals, oi >= 0 ? note.trim() : "");
      setSent(true);
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {head}
      {err ? <div className="rm-err">{err}</div> : null}
      <div className="rp-split-sum" data-state={left === 0 ? "ok" : left < 0 ? "over" : undefined}>
        <span>Jami: <b>{sum}%</b></span>
        <span>{left === 0 ? "To'liq taqsimlandi ✓" : left > 0 ? `Yana ${left}% qoldi` : `${-left}% ortiqcha`}</span>
      </div>
      <div className="rp-split">
        {options.map((o, i) =>
          o.trim() ? (
            <div className="rp-split-row" key={i} data-on={vals[i] > 0 ? "" : undefined}>
              <span className="rp-split-label">{o}</span>
              <div className="rp-split-ctl">
                <button type="button" aria-label="5% kamaytirish" disabled={busy || vals[i] <= 0} onClick={() => set(i, vals[i] - 5)}>−</button>
                <label>
                  <input type="number" inputMode="numeric" min={0} max={100} value={vals[i] === 0 ? "" : vals[i]} placeholder="0"
                    onChange={(e) => set(i, e.target.value === "" ? 0 : Number(e.target.value))} aria-label={`${o} ulushi, foiz`} />
                  <i>%</i>
                </label>
                <button type="button" aria-label="5% qo'shish" disabled={busy || left <= 0} onClick={() => set(i, vals[i] + Math.min(5, left))}>+</button>
              </div>
              {i === oi ? (
                <textarea className="rm-input rp-split-note" value={note} maxLength={200} rows={2} placeholder="Boshqa nima? Shu yerga bemalol yozing"
                  onChange={(e) => { setNote(e.target.value); setSent(false); }} aria-label="Boshqa: nimaga ajratasiz" />
              ) : null}
            </div>
          ) : null,
        )}
      </div>
      <div className="rm-row" style={{ marginTop: "1em" }}>
        <button className="rm-btn rm-btn-main" type="button" disabled={busy || left !== 0 || sent} onClick={() => void send()}>
          {sent ? "Yuborildi ✓" : "Yuborish"}
        </button>
        {left > 0 && sum > 0 ? (
          <span className="rm-note">Ajratilmagan yo&apos;nalishlar 0% hisoblanadi, lekin jami 100% bo&apos;lishi kerak.</span>
        ) : null}
      </div>
      {sent ? <div className="rp-ok">Taqsimotingiz qabul qilindi. Qiymatlarni o&apos;zgartirib, qayta yuborishingiz mumkin.</div> : null}
    </>
  );
}

/** Kodni qo'lda kiritish sahifasi. */
export function JoinForm() {
  const [code, setCode] = useState("");
  return (
    <div className="rm-page">
      <div className="rp" style={{ paddingTop: "2.5em" }}>
        <form className="rm-card" onSubmit={(e) => { e.preventDefault(); const c = code.replace(/\D/g, ""); if (c.length === 6) window.location.href = `/j/${c}`; }}>
          <h2 style={{ margin: "0 0 6px", color: "#0d2d6b" }}>Taqdimotga qo&apos;shilish</h2>
          <div className="rm-note">Ekranda ko&apos;rsatilgan 6 xonali kodni kiriting.</div>
          <label className="rm-label" htmlFor="rp-code">Kod</label>
          <input id="rp-code" className="rm-input rm-code" style={{ fontSize: "1.6em", textAlign: "center" }} inputMode="numeric" autoComplete="off" maxLength={7}
            value={code} onChange={(e) => setCode(e.target.value)} autoFocus />
          <div style={{ marginTop: "1em" }}>
            <button className="rm-btn rm-btn-main" type="submit" disabled={code.replace(/\D/g, "").length !== 6}>Qo&apos;shilish</button>
          </div>
        </form>
      </div>
    </div>
  );
}

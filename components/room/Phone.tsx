"use client";

import "@/app/room.css";
import { useEffect, useState } from "react";
import { errorText, useRoom } from "@/lib/room";
import type { Room, RoomSlide } from "@/lib/room";
import { SlideStage } from "./SlideStage";

/** Telefon sahifasi: joriy slayd interaktiv bo'lsa — javob berish, aks holda slaydning o'zi. */
export function Phone({ code }: { code: string }) {
  const room = useRoom(code, false);
  const { snap } = room;

  useEffect(() => {
    if (snap) document.title = snap.title;
  }, [snap?.title]); // eslint-disable-line react-hooks/exhaustive-deps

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
        <div className="rp-watch">Savol chiqqanda shu yerda javob berasiz.</div>
      </>
    );
  }

  const head = (
    <>
      <div className="rp-q">{d.title || "Savol"}</div>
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

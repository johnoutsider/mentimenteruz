"use client";

import "@/app/room.css";
import { useEffect, useRef, useState } from "react";
import { errorText, imageUrl, isInteractive, useRoom } from "@/lib/room";
import type { Room } from "@/lib/room";
import { SlideStage } from "./SlideStage";

/**
 * Katta ekran: kalit bilan ochilsa ma'ruzachi (slaydni boshqaradi). Kalitsiz — tomoshabin:
 * boshqaruvchi ulangan bo'lsa unga ergashadi, aks holda (yoki o'zi strelkani bossa) slaydlarni mustaqil varaqlaydi.
 */
export function Show({ id, announce = false }: { id: string; announce?: boolean }) {
  const room = useRoom(id, true, announce);
  const { snap, presenter } = room;
  const [note, setNote] = useState<string | null>(null);
  // Ko'rinish sozlamalari serverda: planshet va proyektor ekrani bir xil ko'rsatadi.
  const saveView = (qr: boolean, res: boolean) => room.setView(qr, res);

  // Mustaqil ko'rish: tomoshabinning o'z joyi (null — boshqaruvchiga ergashadi) va javoblarni o'zi ochishi.
  const [free, setFree] = useState<number | null>(null);
  const [ownHide, setOwnHide] = useState(true);
  // Mustaqil ko'rish yakuni: oxirgi slayddagi «Tugatish» tugmasi yakuniy ekranni ochadi.
  const [done, setDone] = useState(false);
  const deckId = snap?.deckId;
  const live = !!snap?.live;
  useEffect(() => {
    // Boshqaruvchi yo'q paytda taqdimot birinchi slayddan, tomoshabinning o'z qo'lida boshlanadi.
    if (deckId && !presenter && !live) setFree((f) => f ?? 0);
  }, [deckId, presenter, live]);
  useEffect(() => {
    // Boshqaruvchi slaydni almashtirdi — hamma ekranlar yana unga ergashadi.
    if (snap?.posAt) {
      setFree(null);
      setDone(false);
    }
  }, [snap?.posAt]);
  const self = !presenter && free !== null;

  const slides = snap?.slides ?? [];
  const pos = Math.max(0, Math.min(self ? free! : (snap?.pos ?? 0), Math.max(0, slides.length - 1)));
  const slide = slides[pos] ?? null;
  const hideQr = self ? false : !!snap?.hideQr;
  const hideResults = self ? ownHide : !!snap?.hideResults;
  const go = (p: number) => {
    if (presenter) return room.setPos(p);
    const n = Math.max(0, Math.min(slides.length - 1, p));
    setDone(false);
    if (n === pos && self) return;
    setFree(n);
    setOwnHide(true);
  };
  const toggleResults = () => (presenter ? room.setView(hideQr, !hideResults) : self ? setOwnHide((v) => !v) : undefined);
  // Telefon/planshetda surish: chapga — keyingi, o'ngga — oldingi (faqat tomoshabinda; boshqaruvchida tasodifiy o'tish bo'lmasin).
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touch.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const a = touch.current;
    touch.current = null;
    if (!a || presenter) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - a.x;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(t.clientY - a.y)) go(pos + (dx < 0 ? 1 : -1));
  };

  useEffect(() => {
    if (snap) document.title = snap.title;
  }, [snap?.title]); // eslint-disable-line react-hooks/exhaustive-deps

  // Strelkalar: ma'ruzachida hamma ekranlar o'tadi, tomoshabinda — faqat o'zining ekrani.
  useEffect(() => {
    if (!snap || (self && !snap.name)) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest?.("input,textarea,select")) return;
      const k = e.key;
      // Kliker tugmalari fokus tugmada tursa ham ishlaydi; faqat Probel/Enter tugmaning o'ziga qoladi.
      if ((k === " " || k === "Enter") && el?.closest?.("button,a")) return;
      // Faqat strelkalar (va klikerning PageDown/PageUp tugmalari) slaydni almashtiradi; Probel — yo'q.
      if (e.repeat) return;
      if (k === "ArrowRight" || k === "ArrowDown" || k === "PageDown") {
        e.preventDefault();
        go(pos + 1);
      } else if (k === "ArrowLeft" || k === "ArrowUp" || k === "PageUp") {
        e.preventDefault();
        go(pos - 1);
      } else if (k === "Home") go(0);
      else if (k === "End") go(slides.length - 1);
      else if (k === "f" || k === "F") void toggleFull();
      // Klikerdagi «qora ekran» tugmasi (B yoki nuqta): javoblarni ochadi/yopadi.
      else if ((k === "b" || k === "B" || k === ".") && slide && isInteractive(slide.kind)) {
        e.preventDefault();
        toggleResults();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [presenter, pos, slides.length, room, slide, hideQr, hideResults, self, !!snap]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = (p: Promise<void>) => p.catch(() => setNote("Amal bajarilmadi. Aloqani tekshiring."));

  if (room.status === "missing") {
    return (
      <div className="rm-show">
        <div className="rm-show-msg">{room.error ?? "Taqdimot topilmadi."}<br /><a href="/admin">Taqdimotlar ro&apos;yxati</a></div>
      </div>
    );
  }
  if (!snap) {
    return (
      <div className="rm-show">
        <div className="rm-show-msg">{room.status === "offline" ? (room.error ?? "Aloqa yo'q.") : "Ulanmoqda…"}</div>
      </div>
    );
  }

  const next = slides[pos + 1];
  // Mustaqil ko'rishda so'rovnoma/viktorina variantlari ekranning o'zida bosiladi; javobdan keyin natija ochiladi.
  const canPick = !!slide && (slide.kind === "poll" || slide.kind === "quiz" || (slide.kind === "split" && slide.data.theme === "navy"));
  const pick = self && slide && canPick
    ? {
        mine: snap.mine[slide.id]?.value,
        onVote: (i: number) => void room.vote(slide.id, i).then(() => { setOwnHide(false); setNote(null); }).catch((e) => setNote(errorText(e))),
        split: slide.kind === "split"
          ? {
              saved: snap.mine[slide.id]?.shares,
              savedText: snap.mine[slide.id]?.text,
              onSend: (shares: number[], other: string) => room.split(slide.id, shares, other).then(() => setOwnHide(false)),
            }
          : undefined,
      }
    : null;
  // Yakuniy ekrandagi so'rovnoma tugmasi: matn slaydidagi kod yoki rasm slaydidagi /j/kod havolasi.
  const surveyCode = slides.find((s) => s.data.join)?.data.join ?? slides.find((s) => s.data.link?.startsWith("/j/"))?.data.link?.slice(3) ?? null;
  const revealed = slide ? snap.revealed[slide.id] : undefined;
  // Butun taqdimotdagi javoblar soni — «yangidan boshlash» tugmasining tasdig'ida ko'rsatiladi.
  const hasQuestions = slides.some((s) => isInteractive(s.kind));
  const answersTotal = slides.reduce((sum, s) => {
    const r = snap.results[s.id];
    return sum + (r ? (r.total ?? r.participants ?? 0) + (r.questions?.length ?? 0) : 0);
  }, 0);
  const clearAll = () => {
    const ok = window.confirm(
      `Taqdimotdagi BARCHA javoblar o'chirilsinmi?${answersTotal > 0 ? ` Hozir ${answersTotal} ta javob bor.` : ""}\n\nBu amalni qaytarib bo'lmaydi. Slaydlar o'zgarmaydi.`,
    );
    if (ok) void act(room.resetAll().then(() => setNote("Barcha javoblar tozalandi")));
  };
  return (
    <div
      className="rm-show"
      data-presenter={presenter ? "" : undefined}
      data-ctl=""
      data-self={self ? "" : undefined}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {/* Slayd faqat strelkalar bilan almashadi (paneldagi tugmalar, klaviatura/kliker): ekranga bosish yoki tegish o'tkazmaydi. */}
      {/* Mustaqil ko'rish boshida: faqat ism va familiya so'raladi, keyin taqdimot boshlanadi. */}
      {self && !snap.name ? <StartScreen room={room} /> : null}
      {self && done ? (
        <div className="rm-end">
          <div className="rm-end-box">
            <div className="rm-end-mark"><Ico d="M5 12.5l4.5 4.5L19 7.5" /></div>
            <h1>Taqdimot tugadi</h1>
            <p>E&apos;tiboringiz uchun rahmat!</p>
            <div className="rm-end-acts">
              {surveyCode ? <a className="rm-btn rm-btn-main" href={`/j/${surveyCode}`} target="_blank" rel="noreferrer">So&apos;rovnomani to&apos;ldirish</a> : null}
              <button className="rm-btn" type="button" onClick={() => go(0)}>Boshidan ko&apos;rish</button>
            </div>
          </div>
        </div>
      ) : null}
      <div className="rm-show-stage">
        <SlideStage
          slide={slide}
          result={slide ? snap.results[slide.id] : undefined}
          revealed={revealed}
          join={slide && isInteractive(slide.kind) && !pick ? { url: snap.joinUrl, code: snap.code, participants: snap.participants, slide: self ? slide.id : undefined } : null}
          pick={pick}
          onHide={presenter ? (qid) => void act(room.hide(qid)) : undefined}
          hideQr={hideQr}
          hideResults={hideResults}
        />
        {/* Mustaqil ko'rish: rasmdagi QR o'rnini tashqi topshiriq tugmasi yopadi. */}
        {slide?.data.link && !slide.data.linkLabel && slide.data.linkBox?.length === 4 ? (
          <a className="rm-linkspot" href={slide.data.link} target="_blank" rel="noreferrer" aria-label={slide.data.link.replace(/^https:\/\//, "")} title={slide.data.link.replace(/^https:\/\//, "")}
            style={{ left: `${slide.data.linkBox[0]}%`, top: `${slide.data.linkBox[1]}%`, width: `${slide.data.linkBox[2]}%`, height: `${slide.data.linkBox[3]}%` }} />
        ) : null}
        {self && slide?.data.link && slide.data.linkLabel && slide.data.linkBox?.length === 4 ? (
          <div className="rm-linkbox" data-light={slide.data.linkLight ? "" : undefined} style={{ left: `${slide.data.linkBox[0]}%`, top: `${slide.data.linkBox[1]}%`, width: `${slide.data.linkBox[2]}%`, height: `${slide.data.linkBox[3]}%` }}>
            <a href={slide.data.link} target="_blank" rel="noreferrer">{slide.data.linkLabel} →</a>
            <span>yangi oynada oçiladi</span>
          </div>
        ) : null}
      </div>
      {/* Keyingi slayd rasmi oldindan yuklanadi. */}
      {next?.data.image ? <link rel="preload" as="image" href={imageUrl(next.data.image)} /> : null}

      <div className="rm-show-bar">
        {/* Chap: ma'lumot. O'rta: strelkalar (joyi hech qachon o'zgarmaydi). O'ng: amallar (ikonkalar). */}
        <div className="rm-bar-info">
          {presenter ? <span>{snap.participants} ishtirokchi · kod {snap.code}</span> : self ? <span>{!pick ? "Slaydlarni o'zingiz varaqlaysiz" : pick.split ? "Foizlarni kartalarga yozib yuboring" : pick.mine == null ? "Variantni bosib javob bering" : "Javobingiz qabul qilindi"}</span> : <span>Ma&apos;ruzachiga ergashmoqda</span>}
          {room.status !== "online" ? <span>· aloqa tiklanmoqda…</span> : null}
          {note ? <span onClick={() => setNote(null)}>· {note}</span> : null}
        </div>
        <div className="rm-bar-nav">
          <button className="rm-ico rm-ico-nav" type="button" title="Oldingi slayd" aria-label="Oldingi slayd" onClick={() => go(pos - 1)} disabled={pos === 0}>
            <Ico d="M15 5l-7 7 7 7" />
          </button>
          <span className="rm-bar-count">{slides.length ? pos + 1 : 0} / {slides.length}</span>
          {self && pos >= slides.length - 1 && slides.length > 0 ? (
            <button className="rm-ico rm-ico-wide rm-ico-end" type="button" title="Ko'rishni tugatish" onClick={() => setDone(true)} disabled={done}>
              <Ico d="M5 12.5l4.5 4.5L19 7.5" /> Tugatish
            </button>
          ) : (
            <button className="rm-ico rm-ico-nav" type="button" title="Keyingi slayd" aria-label="Keyingi slayd" onClick={() => go(pos + 1)} disabled={pos >= slides.length - 1}>
              <Ico d="M9 5l7 7-7 7" />
            </button>
          )}
        </div>
        <div className="rm-bar-acts">
          {/* Mustaqil ko'rish: javob berish (telefonda shu qurilmaning o'zida ochiladi) va natijani ko'rish. */}
          {self && slide && isInteractive(slide.kind) ? (
            <>
              {pick ? null : <a className="rm-ico rm-ico-wide rm-ico-go" href={`/j/${snap.code}?s=${slide.id}`} target="_blank" rel="noreferrer" title="Shu savolga javob berish">
                <Ico d="M4 20h4L19 9l-4-4L4 16v4z M13.5 6.5l4 4" /> Javob berish
              </a>}
              <button className="rm-ico" type="button" data-off={hideResults ? "" : undefined}
                title={hideResults ? "Natijalarni ko'rsatish" : "Natijalarni yashirish"} aria-label={hideResults ? "Natijalarni ko'rsatish" : "Natijalarni yashirish"}
                onClick={toggleResults}>
                <Ico d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z M12 9a3 3 0 100 6 3 3 0 000-6z" off={hideResults} />
              </button>
              <i className="rm-bar-sep" />
            </>
          ) : null}
          {self && slide?.data.link && slide.data.linkLabel ? (
            <>
              <a className="rm-ico rm-ico-wide rm-ico-go" href={slide.data.link} target="_blank" rel="noreferrer" title="Yangi oynada ochiladi">
                <Ico d="M9 5l7 7-7 7" /> {slide.data.linkLabel}
              </a>
              <i className="rm-bar-sep" />
            </>
          ) : null}
          {self && slide?.data.join ? (
            <>
              <a className="rm-ico rm-ico-wide rm-ico-go" href={`/j/${slide.data.join}`} target="_blank" rel="noreferrer" title="Anonim so'rovnomani ochish">
                <Ico d="M4 20h4L19 9l-4-4L4 16v4z M13.5 6.5l4 4" /> So&apos;rovnomani ochish
              </a>
              <i className="rm-bar-sep" />
            </>
          ) : null}
          {presenter && slide && isInteractive(slide.kind) ? (
            <>
              <button className="rm-ico" type="button" data-off={hideResults ? "" : undefined}
                title={hideResults ? "Javoblar yopiq — ochish (B)" : "Javoblar ochiq — yopish (B)"} aria-label={hideResults ? "Javoblarni ochish" : "Javoblarni yopish"}
                onClick={() => saveView(hideQr, !hideResults)}>
                <Ico d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z M12 9a3 3 0 100 6 3 3 0 000-6z" off={hideResults} />
              </button>
              <button className="rm-ico" type="button" data-off={hideQr ? "" : undefined}
                title={hideQr ? "QR kod yopiq — ko'rsatish" : "QR kodni yashirish"} aria-label={hideQr ? "QR kodni ko'rsatish" : "QR kodni yashirish"}
                onClick={() => saveView(!hideQr, hideResults)}>
                <Ico d="M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h3v3h-3z M18 18h3v3h-3z" off={hideQr} />
              </button>
              {slide.kind === "quiz" ? (
                <button className="rm-ico" type="button" data-on={revealed !== undefined ? "" : undefined}
                  title={revealed === undefined ? "To'g'ri javobni ko'rsatish" : "To'g'ri javobni yashirish"} aria-label="To'g'ri javob"
                  onClick={() => void act(room.reveal(slide.id, revealed === undefined))}>
                  <Ico d="M12 3a9 9 0 100 18 9 9 0 000-18z M7.5 12.5l3 3 6-6.5" />
                </button>
              ) : null}
              <button className="rm-ico rm-ico-danger" type="button" title="Shu slayd javoblarini tozalash" aria-label="Javoblarni tozalash"
                onClick={() => window.confirm("Shu slaydga berilgan barcha javoblar o'chirilsinmi?") && void act(room.reset(slide.id))}>
                <Ico d="M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v6 M14 11v6" />
              </button>
              <i className="rm-bar-sep" />
            </>
          ) : null}
          {/* Taqdimot boshida (1-slayd): oldingi javoblarning hammasini o'chirib, yangidan boshlash. */}
          {presenter && pos === 0 && hasQuestions ? (
            <>
              <button className="rm-ico rm-ico-danger" type="button" title="Barcha javoblarni tozalab, yangidan boshlash" aria-label="Barcha javoblarni tozalash"
                onClick={clearAll}>
                <Ico d="M4 4v6h6 M4.9 15a8 8 0 1 0 1.9-8.3L4 10 M9.5 12h5" />
              </button>
              <i className="rm-bar-sep" />
            </>
          ) : null}
          <button className="rm-ico" type="button" title="To'liq ekran (F)" aria-label="To'liq ekran" onClick={() => void toggleFull()}>
            <Ico d="M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5" />
          </button>
          {presenter ? (
            <a className="rm-ico" href={`/admin/${snap.deckId}`} title="Tahrirlash" aria-label="Tahrirlash">
              <Ico d="M4 20h4L19 9l-4-4L4 16v4z M13.5 6.5l4 4" />
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** Boshlang'ich ekran: ism va familiya kiritilgach taqdimot ochiladi (javoblar shu ism bilan saqlanadi). */
function StartScreen({ room }: { room: Room }) {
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
    <div className="rm-end">
      <form className="rm-end-box" onSubmit={(e) => { e.preventDefault(); if (ok && !busy) void send(); }}>
        <h1>Xush kelibsiz!</h1>
        <p>Boshlash uchun ism va familiyangizni yozing</p>
        {err ? <div className="rm-end-err">{err}</div> : null}
        <input className="rm-end-input" value={name} maxLength={100} autoComplete="name" autoFocus aria-label="Ism va familiya"
          placeholder="Ism va familiya" onChange={(e) => setName(e.target.value)} />
        <div className="rm-end-acts">
          <button className="rm-btn rm-btn-main" type="submit" disabled={!ok || busy}>{busy ? "Yuborilmoqda…" : "Taqdimotni boshlash"}</button>
        </div>
      </form>
    </div>
  );
}

/** Chiziqli ikonka; off — ustidan chizilgan (yopiq/o'chirilgan holat). */
function Ico({ d, off }: { d: string; off?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
      {off ? <path d="M3 3l18 18" strokeWidth="2.6" /> : null}
    </svg>
  );
}

async function toggleFull() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {}
}

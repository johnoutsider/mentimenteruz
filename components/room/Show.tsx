"use client";

import "@/app/room.css";
import { useEffect, useState } from "react";
import { imageUrl, isInteractive, useRoom } from "@/lib/room";
import { SlideStage } from "./SlideStage";

/** Katta ekran: kalit bilan ochilsa ma'ruzachi (slaydni boshqaradi), kalitsiz — ma'ruzachiga ergashadi. */
export function Show({ id, announce = false }: { id: string; announce?: boolean }) {
  const room = useRoom(id, true, announce);
  const { snap, presenter } = room;
  const [note, setNote] = useState<string | null>(null);
  // Ko'rinish sozlamalari serverda: planshet va proyektor ekrani bir xil ko'rsatadi.
  const hideQr = !!snap?.hideQr;
  const hideResults = !!snap?.hideResults;
  const saveView = (qr: boolean, res: boolean) => room.setView(qr, res);

  const pos = snap?.pos ?? 0;
  const slides = snap?.slides ?? [];
  const slide = slides[pos] ?? null;

  useEffect(() => {
    if (snap) document.title = snap.title;
  }, [snap?.title]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ma'ruzachi ulanganda joriy slaydni serverga bildiradi (tomoshabinlar shu slaydga keladi).
  useEffect(() => {
    if (!presenter) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest?.("input,textarea,select")) return;
      const k = e.key;
      // Kliker tugmalari fokus tugmada tursa ham ishlaydi; faqat Probel/Enter tugmaning o'ziga qoladi.
      if ((k === " " || k === "Enter") && el?.closest?.("button,a")) return;
      if (k === "ArrowRight" || k === "ArrowDown" || k === "PageDown" || (k === " " && !e.shiftKey)) {
        e.preventDefault();
        room.setPos(pos + 1);
      } else if (k === "ArrowLeft" || k === "ArrowUp" || k === "PageUp" || (k === " " && e.shiftKey)) {
        e.preventDefault();
        room.setPos(pos - 1);
      } else if (k === "Home") room.setPos(0);
      else if (k === "End") room.setPos(slides.length - 1);
      else if (k === "f" || k === "F") void toggleFull();
      // Klikerdagi «qora ekran» tugmasi (B yoki nuqta): javoblarni ochadi/yopadi.
      else if ((k === "b" || k === "B" || k === ".") && slide && isInteractive(slide.kind)) {
        e.preventDefault();
        room.setView(hideQr, !hideResults);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [presenter, pos, slides.length, room, slide, hideQr, hideResults]);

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
      onClick={(e) => {
        if (!presenter || (e.target as Element).closest("a,button")) return;
        room.setPos(pos + 1);
      }}
      onContextMenu={(e) => {
        if (!presenter || (e.target as Element).closest("a,button")) return;
        e.preventDefault();
        room.setPos(pos - 1);
      }}
    >
      <div className="rm-show-stage">
        <SlideStage
          slide={slide}
          result={slide ? snap.results[slide.id] : undefined}
          revealed={revealed}
          join={slide && isInteractive(slide.kind) ? { url: snap.joinUrl, code: snap.code, participants: snap.participants } : null}
          onHide={presenter ? (qid) => void act(room.hide(qid)) : undefined}
          hideQr={hideQr}
          hideResults={hideResults}
        />
      </div>
      {/* Keyingi slayd rasmi oldindan yuklanadi. */}
      {next?.data.image ? <link rel="preload" as="image" href={imageUrl(next.data.image)} /> : null}

      <div className="rm-show-bar">
        {/* Chap: ma'lumot. O'rta: strelkalar (joyi hech qachon o'zgarmaydi). O'ng: amallar (ikonkalar). */}
        <div className="rm-bar-info">
          {presenter ? <span>{snap.participants} ishtirokchi · kod {snap.code}</span> : <span>Ma&apos;ruzachiga ergashmoqda</span>}
          {room.status !== "online" ? <span>· aloqa tiklanmoqda…</span> : null}
          {note ? <span onClick={() => setNote(null)}>· {note}</span> : null}
        </div>
        <div className="rm-bar-nav">
          {presenter ? (
            <button className="rm-ico rm-ico-nav" type="button" title="Oldingi slayd" aria-label="Oldingi slayd" onClick={() => room.setPos(pos - 1)} disabled={pos === 0}>
              <Ico d="M15 5l-7 7 7 7" />
            </button>
          ) : null}
          <span className="rm-bar-count">{slides.length ? pos + 1 : 0} / {slides.length}</span>
          {presenter ? (
            <button className="rm-ico rm-ico-nav" type="button" title="Keyingi slayd" aria-label="Keyingi slayd" onClick={() => room.setPos(pos + 1)} disabled={pos >= slides.length - 1}>
              <Ico d="M9 5l7 7-7 7" />
            </button>
          ) : null}
        </div>
        <div className="rm-bar-acts">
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

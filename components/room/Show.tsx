"use client";

import "@/app/room.css";
import { useEffect, useState } from "react";
import { imageUrl, isInteractive, useRoom } from "@/lib/room";
import { SlideStage } from "./SlideStage";

/** Katta ekran: kalit bilan ochilsa ma'ruzachi (slaydni boshqaradi), kalitsiz — ma'ruzachiga ergashadi. */
export function Show({ id }: { id: string }) {
  const room = useRoom(id, true);
  const { snap, presenter } = room;
  const [note, setNote] = useState<string | null>(null);
  // Ekrandagi ko'rinish sozlamalari (shu brauzerda, taqdimot bo'yicha eslab qolinadi).
  const [hideQr, setHideQr] = useState(false);
  const [hideResults, setHideResults] = useState(false);
  useEffect(() => {
    try {
      const v = JSON.parse(window.localStorage.getItem(`room-view-${id}`) ?? "{}") as { qr?: boolean; res?: boolean };
      setHideQr(!!v.qr);
      setHideResults(!!v.res);
    } catch {}
  }, [id]);
  const saveView = (qr: boolean, res: boolean) => {
    setHideQr(qr);
    setHideResults(res);
    try {
      window.localStorage.setItem(`room-view-${id}`, JSON.stringify({ qr, res }));
    } catch {}
  };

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
      if ((e.target as HTMLElement | null)?.closest?.("input,textarea,button,a")) return;
      const k = e.key;
      if (k === "ArrowRight" || k === "ArrowDown" || k === "PageDown" || (k === " " && !e.shiftKey)) {
        e.preventDefault();
        room.setPos(pos + 1);
      } else if (k === "ArrowLeft" || k === "ArrowUp" || k === "PageUp" || (k === " " && e.shiftKey)) {
        e.preventDefault();
        room.setPos(pos - 1);
      } else if (k === "Home") room.setPos(0);
      else if (k === "End") room.setPos(slides.length - 1);
      else if (k === "f" || k === "F") void toggleFull();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [presenter, pos, slides.length, room]);

  const act = (p: Promise<void>) => p.catch(() => setNote("Amal bajarilmadi. Aloqani tekshiring."));

  if (room.status === "missing") {
    return (
      <div className="rm-show">
        <div className="rm-show-msg">{room.error ?? "Taqdimot topilmadi."}<br /><a href="/d">Taqdimotlar ro&apos;yxati</a></div>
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
  return (
    <div
      className="rm-show"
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
        {presenter ? (
          <>
            <button className="rm-btn rm-btn-sm" type="button" onClick={() => room.setPos(pos - 1)} disabled={pos === 0}>← Oldingi</button>
            <span>{slides.length ? pos + 1 : 0} / {slides.length}</span>
            <button className="rm-btn rm-btn-sm" type="button" onClick={() => room.setPos(pos + 1)} disabled={pos >= slides.length - 1}>Keyingi →</button>
            {slide && isInteractive(slide.kind) ? (
              <>
                <button className="rm-btn rm-btn-sm" type="button" data-off={hideResults ? "" : undefined} onClick={() => saveView(hideQr, !hideResults)}>
                  {hideResults ? "👁 Javoblarni ko'rsatish" : "🙈 Javoblarni yashirish"}
                </button>
                <button className="rm-btn rm-btn-sm" type="button" data-off={hideQr ? "" : undefined} onClick={() => saveView(!hideQr, hideResults)}>
                  {hideQr ? "▣ QR kodni ko'rsatish" : "▢ QR kodni yashirish"}
                </button>
              </>
            ) : null}
            {slide?.kind === "quiz" ? (
              <button className="rm-btn rm-btn-sm" type="button" onClick={() => void act(room.reveal(slide.id, revealed === undefined))}>
                {revealed === undefined ? "To'g'ri javobni ko'rsatish" : "To'g'ri javobni yashirish"}
              </button>
            ) : null}
            {slide && isInteractive(slide.kind) ? (
              <button className="rm-btn rm-btn-sm rm-btn-danger" type="button"
                onClick={() => window.confirm("Shu slaydga berilgan barcha javoblar o'chirilsinmi?") && void act(room.reset(slide.id))}>
                Javoblarni tozalash
              </button>
            ) : null}
            <button className="rm-btn rm-btn-sm" type="button" onClick={() => void toggleFull()}>To&apos;liq ekran (F)</button>
            <a className="rm-btn rm-btn-sm" href={`/d/${snap.deckId}`}>Tahrirlash</a>
            <span>· {snap.participants} ishtirokchi · kod {snap.code}</span>
          </>
        ) : (
          <>
            <span>Ma&apos;ruzachi ekraniga ergashmoqda · {slides.length ? pos + 1 : 0} / {slides.length}</span>
            {slide && isInteractive(slide.kind) ? (
              <>
                <button className="rm-btn rm-btn-sm" type="button" data-off={hideResults ? "" : undefined} onClick={() => saveView(hideQr, !hideResults)}>
                  {hideResults ? "👁 Javoblarni ko'rsatish" : "🙈 Javoblarni yashirish"}
                </button>
                <button className="rm-btn rm-btn-sm" type="button" data-off={hideQr ? "" : undefined} onClick={() => saveView(!hideQr, hideResults)}>
                  {hideQr ? "▣ QR kodni ko'rsatish" : "▢ QR kodni yashirish"}
                </button>
              </>
            ) : null}
            <button className="rm-btn rm-btn-sm" type="button" onClick={() => void toggleFull()}>To&apos;liq ekran</button>
          </>
        )}
        {room.status !== "online" ? <span>· Aloqa tiklanmoqda…</span> : null}
        {note ? <span onClick={() => setNote(null)}>· {note}</span> : null}
      </div>
    </div>
  );
}

async function toggleFull() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {}
}

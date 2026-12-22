"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useLive } from "@/lib/live";

export type InfoContent = { title: string; lead: string; items: [string, string?][]; note?: string };

/**
 * Bosiladigan raqam: bosilganda slayd o'rtasida qisqa izohli oyna ochiladi (1 — nima, 2 — nima...).
 * Oyna slayd ichida chiziladi (slayd bilan birga masshtablanadi). Yopish: istalgan joyni bosish yoki Esc.
 * Tahrirlash rejimida ochilmaydi — raqamni matn sifatida o'zgartirish mumkin bo'lib qoladi.
 */
export function InfoPop({ info, children }: { info: InfoContent; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [host, setHost] = useState<Element | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const editing = useLive().editing;

  useEffect(() => {
    setHost(ref.current?.closest(".slide") ?? null);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      // Oyna ochiq paytda har qanday tugma avval oynani yopadi (slayd almashib ketmasin).
      e.stopImmediatePropagation();
      e.preventDefault();
      setOpen(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);

  return (
    <div
      ref={ref}
      className="info-btn"
      role="button"
      tabIndex={editing ? -1 : 0}
      aria-haspopup="dialog"
      title={editing ? undefined : "Bosing: batafsil"}
      onClick={(e) => {
        if (editing) return;
        e.stopPropagation();
        setOpen(true);
      }}
      onKeyDown={(e) => {
        if (editing || (e.key !== "Enter" && e.key !== " ")) return;
        e.stopPropagation();
        e.preventDefault();
        setOpen(true);
      }}
    >
      {children}
      {open && host
        ? createPortal(
            <div
              className="info-overlay"
              role="dialog"
              aria-modal="true"
              aria-label={info.title}
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
              }}
              onContextMenu={(e) => {
                e.stopPropagation();
                e.preventDefault();
                setOpen(false);
              }}
            >
              <div className="info-card">
                <div className="info-title">{info.title}</div>
                <div className="info-lead">{info.lead}</div>
                <ol className="info-list" data-cols={info.items.length > 5 ? 2 : 1}>
                  {info.items.map(([name, hint], i) => (
                    <li key={i}>
                      <b>{i + 1}</b>
                      <span>
                        <strong>{name}</strong>
                        {hint ? <em>{hint}</em> : null}
                      </span>
                    </li>
                  ))}
                </ol>
                {info.note ? <div className="info-note">{info.note}</div> : null}
                <div className="info-close">Yopish uchun istalgan joyni bosing</div>
              </div>
            </div>,
            host,
          )
        : null}
    </div>
  );
}

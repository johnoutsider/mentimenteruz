"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { slides } from "@/slides";
import { live, takePresenterKey, useLive } from "@/lib/live";

const KEYS: [string, string][] = [
  ["→  ↓  Bo'sh joy", "keyingi qadam yoki slayd"],
  ["←  ↑", "orqaga"],
  [`1–${Math.min(9, slides.length)}`, "slaydga o'tish"],
  ["Home / End", "birinchi / oxirgi slayd"],
  ["F", "to'liq ekran"],
  ["M", "slaydlar ro'yxati"],
  ["N", "ma'ruzachi matni"],
  ["Esc", "oynalarni yopish"],
];

/** Taqdimot / Tahrirlash rejimi. Tahrirlash uchun ma'ruzachi kaliti kerak (bir marta so'raladi). */
function ModeSwitch() {
  const s = useLive("presenter");
  const [busy, setBusy] = useState(false);
  const toEdit = async () => {
    if (s.editing || busy) return;
    if (!s.presenter) {
      const key = window.prompt("Tahrirlash uchun ma'ruzachi kalitini kiriting (.env faylidagi PRESENTER_KEY):");
      if (!key) return;
      setBusy(true);
      try {
        if (!(await live.login(key))) {
          window.alert("Kalit noto'g'ri.");
          return;
        }
      } catch {
        window.alert("Server bilan aloqa yo'q.");
        return;
      } finally {
        setBusy(false);
      }
    }
    live.setEditing(true);
  };
  return (
    <span className="pf-mode" role="group" aria-label="Rejim">
      <button type="button" className="pf-mode-btn" aria-pressed={!s.editing} onClick={() => live.setEditing(false)}>
        Taqdimot
      </button>
      <button
        type="button"
        className="pf-mode-btn"
        aria-pressed={s.editing}
        disabled={s.status !== "online"}
        title="Slayddagi matnni bosib o'zgartiring; o'zgarish barcha ekranlarda darhol ko'rinadi"
        onClick={() => void toEdit()}
      >
        Tahrirlash
      </button>
    </span>
  );
}

/** Jonli holat va interaktiv slaydni boshqarish (faqat ma'ruzachi kaliti bilan ochilganda). */
function LiveControls({ interaction, following }: { interaction?: string; following: boolean }) {
  const s = useLive("presenter");
  if (!s.presenter) {
    return (
      <span className="pf-live" data-status={s.status}>
        {s.status !== "online" ? "Jonli aloqa yo'q" : following ? "● Ma'ruzachi bilan birga" : "Ma'ruzachi hali ulanmagan"}
      </span>
    );
  }
  if (s.editing) {
    return (
      <>
        <span className="pf-hint">Matnni bosib o&apos;zgartiring — saqlash avtomatik</span>
        <button
          type="button"
          className="pf-btn"
          title="Barcha tahrirlarni o'chirib, slaydlarni asl matnga qaytarish"
          onClick={() => {
            if (window.confirm("Barcha slaydlardagi o'zgarishlar o'chirilib, asl matn qaytarilsinmi?")) void live.clearEdits();
          }}
        >
          Asl holiga qaytarish
        </button>
      </>
    );
  }
  const closed = interaction ? s.closed.has(interaction) : false;
  return (
    <>
      <span className="pf-live" data-status={s.status} title="Ulangan tomoshabinlar">
        {s.status === "online" ? "●" : "○"} {s.participants}
      </span>
      {interaction && (
        <>
          <button
            type="button"
            className="pf-btn"
            title={closed ? "Telefonlardan javob qabul qilishni qayta ochish" : "Javob qabul qilishni to'xtatish"}
            onClick={() => void live.setOpen(interaction, closed)}
          >
            {closed ? "Ochish" : "Yopish"}
          </button>
          <button
            type="button"
            className="pf-btn"
            title="Shu savoldagi barcha javoblarni o'chirish"
            onClick={() => {
              if (window.confirm("Shu savoldagi barcha javoblar o'chirilsinmi? Qaytarib bo'lmaydi.")) void live.reset(interaction);
            }}
          >
            Tozalash
          </button>
        </>
      )}
      <a
        className="pf-btn"
        href={`/api/export.csv?key=${encodeURIComponent(takePresenterKey() ?? "")}`}
        title="Barcha javoblarni Excel (CSV) faylga yuklab olish"
      >
        CSV
      </a>
    </>
  );
}

export function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.();
}

/** Chap pastdagi panel, slaydlar ro'yxati, ma'ruzachi matni va tugmalar yordami. */
export function Toolbar({
  index,
  onGoto,
  onMove,
  following,
}: {
  index: number;
  onGoto: (i: number) => void;
  onMove: (dir: 1 | -1) => void;
  following: boolean;
}) {
  const [panel, setPanel] = useState<"list" | "help" | null>(null);
  const [notes, setNotes] = useState(false);
  const [awake, setAwake] = useState(true);
  const idle = useRef(0);
  const overBar = useRef(false);
  const panelRef = useRef(panel);
  panelRef.current = panel;

  const wake = useCallback(() => {
    setAwake(true);
    window.clearTimeout(idle.current);
    idle.current = window.setTimeout(() => {
      if (panelRef.current === null && !overBar.current) setAwake(false);
    }, 2600);
  }, []);

  const toggle = useCallback(
    (p: "list" | "help") => {
      setPanel((cur) => (cur === p ? null : p));
      wake();
    },
    [wake],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.isContentEditable || t?.closest?.("input,textarea")) return;
      const k = e.key;
      if (k === "n" || k === "N") setNotes((v) => !v);
      else if (k === "m" || k === "M") toggle("list");
      else if (k === "?") toggle("help");
      else if (k === "Escape") {
        setPanel(null);
        setNotes(false);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousemove", wake, { passive: true });
    window.addEventListener("touchstart", wake, { passive: true });
    wake();
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousemove", wake);
      window.removeEventListener("touchstart", wake);
      window.clearTimeout(idle.current);
    };
  }, [toggle, wake]);

  const slide = slides[index];
  const { editing } = useLive("presenter");

  return (
    <div className="pf" data-awake={awake || panel !== null || editing ? "" : undefined}>
      {panel === "list" && (
        <div className="pf-panel pf-list">
          <div className="pf-title">Slaydlar</div>
          {slides.map((s, i) => (
            <button
              key={i}
              type="button"
              className="pf-item"
              aria-current={i === index ? "true" : undefined}
              onClick={() => {
                onGoto(i);
                setPanel(null);
              }}
            >
              <span className="pf-num">{i + 1}</span>
              <span className="pf-label">{s.label}</span>
            </button>
          ))}
        </div>
      )}

      {panel === "help" && (
        <div className="pf-panel pf-help">
          <div className="pf-title">Tugmalar</div>
          {KEYS.map(([key, what]) => (
            <div key={key} className="pf-row">
              <kbd className="pf-key">{key}</kbd>
              <span>{what}</span>
            </div>
          ))}
          <div className="pf-credit">
            Muqova surati: Juraj Patekar,{" "}
            <a href="https://commons.wikimedia.org/wiki/File:Istanbul_panorama_(16293921746).jpg" target="_blank" rel="noreferrer">
              Wikimedia Commons
            </a>
            ,{" "}
            <a href="https://creativecommons.org/licenses/by/2.0/" target="_blank" rel="noreferrer">
              CC BY 2.0
            </a>
            ; rangi o'zgartirilgan
          </div>
        </div>
      )}

      {notes && (
        <div className="pf-panel pf-notes">
          <div className="pf-title">
            {index + 1}. {slide.label}
          </div>
          <div className="pf-notes-body" key={index}>
            {slide.notes || "Bu slayd uchun matn yozilmagan."}
          </div>
        </div>
      )}

      <div
        className="pf-bar"
        onMouseEnter={() => {
          overBar.current = true;
        }}
        onMouseLeave={() => {
          overBar.current = false;
          wake();
        }}
      >
        <button type="button" className="pf-btn" title="To'liq ekran (F)" onClick={toggleFullscreen}>
          To&apos;liq ekran
        </button>
        <button
          type="button"
          className="pf-btn pf-arrow"
          title="Orqaga (←)"
          aria-label="Orqaga"
          disabled={index === 0 || following}
          onClick={() => onMove(-1)}
        >
          ←
        </button>
        <span className="pf-count">
          {index + 1}
        </span>
        <button
          type="button"
          className="pf-btn pf-arrow"
          title="Oldinga (→)"
          aria-label="Oldinga"
          disabled={index === slides.length - 1 || following}
          onClick={() => onMove(1)}
        >
          →
        </button>
        <ModeSwitch />
        <LiveControls interaction={slide.interaction} following={following} />
      </div>
    </div>
  );
}

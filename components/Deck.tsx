"use client";

import { memo, useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { deck, slides } from "@/slides";
import { BuildContext } from "./Frame";
import type { BuildState } from "./Frame";
import { Toolbar, toggleFullscreen } from "./Toolbar";
import { Reactions } from "./live/Reactions";
import { isEmbed, live, useLive } from "@/lib/live";
import { ViewerPanel } from "@/components/live/Audience";
import { applyEdits, blocks, originalOf, sanitize } from "@/lib/edits";

type Pos = { index: number; step: number };

type State = Pos & {
  /** Hozir so'nib ketayotgan oldingi slayd. */
  leaving: Pos | null;
  /** Keyingi avtomatik qadam qanday kutiladi: slaydga kirgach, qadamdan keyin yoki umuman yo'q. */
  chain: "enter" | "step" | "none";
  /** Joriy qadam bloklari harakat bilan chiqsinmi. */
  animate: boolean;
  seq: number;
};

type Action =
  | { type: "next"; reduced: boolean }
  | { type: "prev"; reduced: boolean }
  | { type: "goto"; index: number }
  | { type: "auto"; index: number; step: number; reduced: boolean }
  | { type: "sync"; index: number; step: number; reduced: boolean }
  | { type: "settle" };

const lastStep = (i: number) => slides[i].steps.length - 1;
const clamp = (i: number) => Math.max(0, Math.min(slides.length - 1, i));
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function reducer(s: State, a: Action): State {
  const seq = s.seq + 1;
  switch (a.type) {
    case "next":
      if (s.step < lastStep(s.index)) {
        return { ...s, step: s.step + 1, leaving: null, chain: "step", animate: !a.reduced, seq };
      }
      if (s.index >= slides.length - 1) return s;
      return {
        index: s.index + 1, step: 0, chain: "enter", animate: false, seq,
        leaving: a.reduced ? null : { index: s.index, step: s.step },
      };
    case "prev":
      if (s.step > 0) return { ...s, step: s.step - 1, leaving: null, chain: "none", animate: false, seq };
      if (s.index <= 0) return s;
      return {
        index: s.index - 1, step: lastStep(s.index - 1), chain: "enter", animate: false, seq,
        leaving: a.reduced ? null : { index: s.index, step: s.step },
      };
    case "goto": {
      const index = clamp(a.index);
      if (index === s.index && s.step === 0) return s;
      return { index, step: 0, leaving: null, chain: "enter", animate: false, seq };
    }
    case "auto":
      if (s.index !== a.index || s.step !== a.step || s.step >= lastStep(s.index)) return s;
      return { ...s, step: s.step + 1, leaving: null, chain: "step", animate: !a.reduced, seq };
    case "sync": {
      // Tomoshabin ekrani ma'ruzachi ekraniga ergashadi (avtomatik qadamlar ham ma'ruzachidan keladi).
      const index = clamp(a.index);
      const step = Math.max(0, Math.min(lastStep(index), a.step));
      if (index === s.index && step === s.step) return s;
      if (index === s.index) {
        return { ...s, step, leaving: null, chain: "none", animate: !a.reduced && step === s.step + 1, seq };
      }
      return {
        index, step, chain: "none", animate: false, seq,
        leaving: a.reduced ? null : { index: s.index, step: s.step },
      };
    }
    case "settle":
      return s.leaving ? { ...s, leaving: null } : s;
  }
}

type SlideViewProps = {
  i: number; step: number; animate: boolean; seq: number; off: boolean; leaving: boolean;
  register: (i: number, el: HTMLElement | null) => void;
};

const SlideView = memo(function SlideView({ i, step, animate, seq, off, leaving, register }: SlideViewProps) {
  const def = slides[i];
  const build = useMemo<BuildState>(
    () => ({
      hidden: new Set(def.steps[step]?.hidden ?? []),
      events: animate ? (def.steps[step]?.events ?? []) : [],
      seq,
    }),
    [def, step, animate, seq],
  );
  const Slide = def.Component;
  return (
    <section
      ref={(el) => register(i, el)}
      className="deck-slide"
      id={String(i + 1)}
      aria-roledescription="slayd"
      aria-label={`${i + 1} / ${slides.length}: ${def.label}`}
      aria-hidden={off || undefined}
      inert={off}
      data-off={off ? "" : undefined}
      data-leaving={leaving ? "" : undefined}
    >
      <div className="deck-fit">
        <div className="deck-scaler">
          <BuildContext.Provider value={build}>
            <Slide />
          </BuildContext.Provider>
        </div>
      </div>
    </section>
  );
});

export function Deck() {
  const [state, dispatch] = useReducer(reducer, {
    index: 0, step: 0, leaving: null, chain: "enter", animate: false, seq: 0,
  });
  /** null — o'lcham hali o'lchanmagan; true — sahna (bittadan slayd); false — tik ekranda varaqlash. */
  const [stage, setStage] = useState<boolean | null>(null);
  const [pager, setPager] = useState(false);
  const sections = useRef<(HTMLElement | null)[]>([]);
  const stageRef = useRef(stage);
  stageRef.current = stage;
  const indexRef = useRef(state.index);
  indexRef.current = state.index;
  const liveState = useLive("presenter");

  const [embed, setEmbed] = useState(false);
  /** Telefondagi "o'zim tanlagan slayd" oynasi (/?embed=1&pick=1#N): ma'ruzachiga ergashmaydi. */
  const [free, setFree] = useState(false);
  useEffect(() => {
    setEmbed(isEmbed());
    setFree(new URLSearchParams(window.location.search).has("pick"));
  }, []);
  const presenter = liveState.presenter && liveState.status === "online";
  const editing = liveState.editing;
  /** Kalitsiz ochilgan ekran ma'ruzachiga ergashadi (ma'ruzachi ulangan bo'lsa). */
  const following = !free && !liveState.presenter && liveState.slide !== null;
  const followingRef = useRef(following);
  followingRef.current = following;

  // Ma'ruzachi interaktiv slaydga o'tsa, telefonlarda shu savol chiqadi; oddiy slaydda — "taqdimotni kuzating".
  useEffect(() => {
    if (presenter) live.setActive(slides[state.index].interaction ?? null);
  }, [state.index, presenter]);

  // Ma'ruzachining slaydi va qadami barcha ekranlarga yuboriladi.
  useEffect(() => {
    if (presenter) live.setSlide(state.index, state.step);
  }, [state.index, state.step, presenter]);

  // Tomoshabin ekrani: ma'ruzachi qayerda bo'lsa, shu yerga o'tadi.
  useEffect(() => {
    const p = liveState.slide;
    if (free || liveState.presenter || !p) return;
    if (stageRef.current === false) sections.current[clamp(p.index)]?.scrollIntoView({ behavior: "smooth" });
    dispatch({ type: "sync", index: p.index, step: p.step, reduced: reducedMotion() });
  }, [liveState.slide, liveState.presenter, free]);

  // Tahrirlangan matnlar barcha ekranlarda qo'yiladi.
  useEffect(() => {
    applyEdits(sections.current, liveState.edits, editing ? document.activeElement : null);
  }, [liveState.edits, editing]);

  // Tahrirlash rejimi: matn bloklari to'g'ridan-to'g'ri tahrirlanadi, chiqib ketganda saqlanadi.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("deck-editing", editing);
    if (!editing) return;
    const cleanups: (() => void)[] = [];
    sections.current.forEach((section, i) => {
      if (!section) return;
      blocks(section).forEach((el, n) => {
        const key = `${i}:${n}`;
        originalOf(el);
        el.contentEditable = "true";
        el.spellcheck = false;
        const onBlur = () => {
          const html = sanitize(el.innerHTML);
          const current = live.get().edits[key] ?? originalOf(el);
          if (html === sanitize(current)) return;
          void live.saveEdit(key, html === sanitize(originalOf(el)) ? null : html).catch(() => {});
        };
        const onPaste = (e: ClipboardEvent) => {
          e.preventDefault();
          document.execCommand("insertText", false, e.clipboardData?.getData("text/plain") ?? "");
        };
        const onKey = (e: KeyboardEvent) => {
          if (e.key === "Escape") el.blur();
        };
        el.addEventListener("blur", onBlur);
        el.addEventListener("paste", onPaste);
        el.addEventListener("keydown", onKey);
        cleanups.push(() => {
          el.removeEventListener("blur", onBlur);
          el.removeEventListener("paste", onPaste);
          el.removeEventListener("keydown", onKey);
          el.removeAttribute("contenteditable");
        });
      });
    });
    return () => {
      (document.activeElement as HTMLElement | null)?.blur?.();
      cleanups.forEach((f) => f());
      root.classList.remove("deck-editing");
    };
  }, [editing]);

  const register = useCallback((i: number, el: HTMLElement | null) => {
    sections.current[i] = el;
  }, []);

  /** Varaqlash rejimida ekranga eng yaqin slayd. */
  const nearest = useCallback(() => {
    const top = document.documentElement.scrollTop;
    let best = 0;
    sections.current.forEach((el, i) => {
      const cur = sections.current[best];
      if (el && cur && Math.abs(el.offsetTop - top) < Math.abs(cur.offsetTop - top)) best = i;
    });
    return best;
  }, []);

  const goto = useCallback((i: number) => {
    if (followingRef.current) return;
    if (stageRef.current === false) sections.current[clamp(i)]?.scrollIntoView();
    else dispatch({ type: "goto", index: i });
  }, []);

  const move = useCallback(
    (dir: 1 | -1) => {
      if (followingRef.current) return;
      if (stageRef.current === false) goto(nearest() + dir);
      else dispatch({ type: dir > 0 ? "next" : "prev", reduced: reducedMotion() });
    },
    [goto, nearest],
  );

  // O'lcham: slayd 1920×1080 bo'lib chiziladi va ekranga sig'adigan qilib kichraytiriladi.
  useEffect(() => {
    const root = document.documentElement;
    const portrait = window.matchMedia("(max-aspect-ratio: 1/1)");
    const measure = () => {
      const s = Math.min(root.clientWidth / deck.width, root.clientHeight / deck.height);
      root.style.setProperty("--deck-s", String(s > 0 ? s : 1));
      setStage(!portrait.matches);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("deck-stage", stage === true);
    root.classList.toggle("deck-ready", stage !== null);
    if (stage === false) sections.current[indexRef.current]?.scrollIntoView();
    if (stage === true) root.scrollTop = 0;
  }, [stage]);

  // Manzildagi #3 — slayd raqami.
  useEffect(() => {
    const fromHash = () => {
      const m = /^#(\d+)$/.exec(window.location.hash);
      if (m && Number(m[1]) - 1 !== indexRef.current) goto(Number(m[1]) - 1);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [goto]);

  const firstIndex = useRef(true);
  useEffect(() => {
    if (firstIndex.current) {
      firstIndex.current = false;
    } else {
      try {
        window.history.replaceState(null, "", `#${state.index + 1}`);
      } catch {}
    }
    setPager(true);
    const t = window.setTimeout(() => setPager(false), 1600);
    return () => window.clearTimeout(t);
  }, [state.index]);

  // Avtomatik qadamlar: bloklar birin-ketin o'zi chiqadi.
  useEffect(() => {
    if (stage !== true || state.chain === "none") return;
    const next = slides[state.index].steps[state.step + 1];
    if (!next || !next.auto) return;
    const { index, step } = state;
    const t = window.setTimeout(
      () => dispatch({ type: "auto", index, step, reduced: reducedMotion() }),
      state.chain === "step" ? deck.buildMs + 140 : 600,
    );
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.seq, stage]);

  // Oldingi slayd so'nib bo'lgach uni olib tashlaymiz.
  useEffect(() => {
    if (!state.leaving) return;
    const t = window.setTimeout(() => dispatch({ type: "settle" }), deck.fadeMs + 40);
    return () => window.clearTimeout(t);
  }, [state.leaving]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.isContentEditable || t?.closest?.("input,textarea")) return;
      const k = e.key;
      if ((k === " " && e.shiftKey) || k === "ArrowLeft" || k === "ArrowUp" || k === "PageUp") {
        e.preventDefault();
        move(-1);
      } else if (k === "ArrowRight" || k === "ArrowDown" || k === "PageDown" || k === " ") {
        e.preventDefault();
        move(1);
      } else if (k === "Home") {
        e.preventDefault();
        goto(0);
      } else if (k === "End") {
        e.preventDefault();
        goto(slides.length - 1);
      } else if (/^[1-9]$/.test(k) && Number(k) <= slides.length) {
        goto(Number(k) - 1);
      } else if (k === "f" || k === "F") {
        toggleFullscreen();
      }
    };

    let acc = 0;
    let locked = false;
    let idle = 0;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || stageRef.current !== true || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if ((e.target as Element | null)?.closest?.(".pf")) return;
      e.preventDefault();
      window.clearTimeout(idle);
      idle = window.setTimeout(() => {
        locked = false;
        acc = 0;
      }, 250);
      if (locked) return;
      acc += e.deltaMode ? Math.sign(e.deltaY) * 60 : e.deltaY;
      if (Math.abs(acc) >= 60) {
        locked = true;
        move(acc > 0 ? 1 : -1);
        acc = 0;
      }
    };

    let scrollTimer = 0;
    const onScroll = () => {
      if (stageRef.current !== false) return;
      window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(() => dispatch({ type: "goto", index: nearest() }), 120);
    };

    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(idle);
      window.clearTimeout(scrollTimer);
    };
  }, [goto, move, nearest]);

  const touch = useRef({ x: 0, y: 0, t: 0 });

  return (
    <>
      <main
        className="deck"
        onClick={(e) => {
          if (stage !== true || e.button !== 0 || editing) return;
          if ((e.target as Element).closest("a,button,input,textarea,select")) return;
          const sel = window.getSelection();
          if (sel && String(sel) !== "") return;
          // Sichqonchaning chap tugmasi ekranning qayerida bosilmasin — doim oldinga.
          move(1);
        }}
        onContextMenu={(e) => {
          // O'ng tugma — orqaga (brauzer menyusi chiqmaydi).
          if (stage !== true || editing) return;
          if ((e.target as Element).closest("a,button,input,textarea,select")) return;
          e.preventDefault();
          move(-1);
        }}
        onTouchStart={(e) => {
          const p = e.touches[0];
          touch.current = e.touches.length === 1 ? { x: p.clientX, y: p.clientY, t: Date.now() } : { x: 0, y: 0, t: 0 };
        }}
        onTouchEnd={(e) => {
          if (stage !== true || e.changedTouches.length !== 1 || editing) return;
          const dx = e.changedTouches[0].clientX - touch.current.x;
          const dy = e.changedTouches[0].clientY - touch.current.y;
          if (Date.now() - touch.current.t > 700 || Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
          move(dx < 0 ? 1 : -1);
        }}
      >
        {slides.map((_, i) => {
          const current = i === state.index;
          const leaving = state.leaving?.index === i && !current;
          return (
            <SlideView
              key={i}
              i={i}
              step={current ? state.step : leaving && state.leaving ? state.leaving.step : lastStep(i)}
              animate={current && state.animate}
              seq={current ? state.seq : 0}
              off={stage === true && !current && !leaving}
              leaving={stage === true && leaving}
              register={register}
            />
          );
        })}
      </main>
      <div className="deck-pager" aria-hidden="true" data-on={pager ? "" : undefined}>
        {state.index + 1}
      </div>
      {!embed && <Reactions />}
      {!embed && !liveState.presenter && <ViewerPanel />}
      {!embed && <Toolbar index={state.index} onGoto={goto} onMove={move} following={following} />}
    </>
  );
}

"use client";

import { createContext, useContext, useLayoutEffect, useRef } from "react";
import type { CSSProperties, ReactNode } from "react";
import { deck } from "@/slides/config";
import type { BuildEvent } from "@/slides/types";

export type BuildState = {
  /** Hozir yashirin turgan bloklar. */
  hidden: ReadonlySet<string>;
  /** Shu qadamda harakat bilan chiqadigan bloklar (harakat kerak bo'lmasa — bo'sh). */
  events: readonly BuildEvent[];
  /** Har o'tishda o'zgaradi — animatsiyani qayta ishga tushirish uchun. */
  seq: number;
};

export const BuildContext = createContext<BuildState>({ hidden: new Set(), events: [], seq: 0 });

/** Slayddagi bitta blok. Qadamiga qarab yashirinadi yoki harakat bilan chiqadi. */
export function Frame({ id, style, children }: { id: string; style?: CSSProperties; children?: ReactNode }) {
  const { hidden, events, seq } = useContext(BuildContext);
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    const event = events.find((e) => e.id === id && e.dir === "in");
    const effect = event ? deck.effects[event.effect] : undefined;
    if (!el || !effect || typeof el.animate !== "function") return;
    const anim = el.animate(
      [
        { transform: effect.transform || "none", opacity: 0 },
        { transform: "none", opacity: 1 },
      ],
      { duration: deck.buildMs, easing: effect.easing },
    );
    return () => anim.cancel();
  }, [seq, events, id]);

  return (
    <div ref={ref} data-frame={id} data-build-hidden={hidden.has(id) ? "" : undefined} style={style}>
      {children}
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { live } from "@/lib/live";

type Flying = { id: number; emoji: string; x: number; drift: number; size: number };

/** Tomoshabinlar yuborgan emoji ekranning o'ng pastidan yuqoriga uchib chiqadi. */
export function Reactions() {
  const [items, setItems] = useState<Flying[]>([]);
  const seq = useRef(0);

  useEffect(
    () =>
      live.onReaction((emoji) => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const id = ++seq.current;
        const item = { id, emoji, x: 72 + Math.random() * 24, drift: (Math.random() - 0.5) * 120, size: 40 + Math.random() * 28 };
        setItems((cur) => [...cur.slice(-40), item]);
        window.setTimeout(() => setItems((cur) => cur.filter((f) => f.id !== id)), 3200);
      }),
    [],
  );

  return (
    <div className="reactions" aria-hidden="true">
      {items.map((f) => (
        <span
          key={f.id}
          className="reaction"
          style={{ left: `${f.x}vw`, fontSize: `${f.size}px`, ["--drift" as string]: `${f.drift}px` }}
        >
          {f.emoji}
        </span>
      ))}
    </div>
  );
}

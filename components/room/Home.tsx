"use client";

import "@/app/room.css";
import { useEffect, useState } from "react";
import { Show } from "./Show";

/** Bosh sahifa: hozir ko'rsatilayotgan taqdimot. Taqdimot yo'q bo'lsa — boshqaruv sahifasiga o'tadi. */
export function Home() {
  const [id, setId] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stopped = false;
    const load = async (first: boolean) => {
      try {
        const r = await fetch("/api/current", { cache: "no-store" });
        if (!r.ok) throw new Error(String(r.status));
        const d = (await r.json()) as { id: string | null };
        if (stopped) return;
        setFailed(false);
        if (d.id) setId(d.id);
        else if (first) window.location.replace("/admin");
      } catch {
        if (!stopped && first) setFailed(true);
      }
    };
    void load(true);
    // Boshqa taqdimot boshlansa, ekran o'ziga o'tadi.
    const t = window.setInterval(() => void load(false), 10000);
    return () => {
      stopped = true;
      window.clearInterval(t);
    };
  }, []);

  if (id) return <Show key={id} id={id} solo />;
  return (
    <div className="rm-show">
      <div className="rm-show-msg">{failed ? "Aloqa yo'q. Sahifani yangilang." : "Yuklanmoqda…"}</div>
    </div>
  );
}
"use client";

import { Fragment, useEffect, useState } from "react";
import type { CSSProperties } from "react";
import type { SlideAnim } from "@/lib/room";

const BG = "#0f1b41";

/**
 * Rasm slaydi qismlarga bo'lib, navbat bilan chiqariladi.
 * Ostida to'liq rasm turadi; har bir qismning o'rni fon rangi bilan yopiladi va ustiga
 * rasmning o'sha bo'lagi o'z effekti bilan chiqadi — oxirida ko'rinish asl rasm bilan bir xil.
 */
export function AnimImage({ src, alt, anim }: { src: string; alt: string; anim: SlideAnim }) {
  // Rasm yuklanmaguncha animatsiya boshlanmaydi (aks holda qismlar bo'sh chiqib qoladi).
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    let live = true;
    const im = new Image();
    const done = () => live && setSize({ w: im.naturalWidth, h: im.naturalHeight });
    im.onload = done;
    im.onerror = done;
    im.src = src;
    if (im.complete && im.naturalWidth) done();
    return () => {
      live = false;
    };
  }, [src]);

  const bg = anim.bg ?? BG;
  if (!size) return <div className="rs-anim" style={{ background: bg }} />;
  if (!size.w || !size.h) return <img className="rs-full" src={src} alt={alt} draggable={false} />;

  // Slayd 16:9; rasm boshqa nisbatda bo'lsa, ichiga to'liq sig'adigan qilib joylanadi.
  const width = Math.min(100, (56.25 * size.w) / size.h);
  return (
    <div className="rs-anim" style={{ background: bg }}>
      <div className="rs-anim-box" data-base={anim.base ?? undefined} style={{ width: `${width}cqw`, aspectRatio: `${size.w} / ${size.h}` }}>
        <img className="rs-anim-base" src={src} alt={alt} draggable={false} />
        {(anim.parts ?? []).map((p, i) => {
          const box: CSSProperties = { left: `${p.x}%`, top: `${p.y}%`, width: `${p.w}%`, height: `${p.h}%` };
          const piece: CSSProperties = {
            ...box,
            backgroundImage: `url("${src}")`,
            backgroundSize: `${10000 / p.w}% ${10000 / p.h}%`,
            backgroundPosition: `${p.w < 100 ? (p.x / (100 - p.w)) * 100 : 0}% ${p.h < 100 ? (p.y / (100 - p.h)) * 100 : 0}%`,
            animationDelay: `${p.at ?? 0}s`,
          };
          const round = p.r ? "" : undefined;
          return (
            <Fragment key={i}>
              {/* Ta'kid (pulse) qismi yashirilmaydi — u joyida turib bir marta «uradi». */}
              {p.fx === "pulse" ? null : <i className="rs-anim-cover" data-r={round} style={{ ...box, background: p.c ?? bg }} />}
              <i className="rs-anim-part" data-fx={p.fx ?? "fade"} data-r={round} style={piece} />
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}

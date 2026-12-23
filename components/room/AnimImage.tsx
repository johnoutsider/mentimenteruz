"use client";

import { Fragment, useEffect, useState } from "react";
import type { CSSProperties } from "react";
import type { AnimFlow, SlideAnim } from "@/lib/room";

const BG = "#0f1b41";
const DOT = "#c8fbff";

/** Nuqta yuradigan yo'l (SVG path). Birliklar: kenglik 1000, balandlik vh. */
function flowPath(f: AnimFlow, vh: number): string | null {
  const X = (v: number) => Math.round(v * 100) / 10;
  const Y = (v: number) => Math.round(v * vh) / 100;
  const p = f.p ?? [];
  if (f.q === "o") {
    if (p.length !== 3) return null;
    const cx = X(p[0]);
    const cy = Y(p[1]);
    const r = X(p[2]);
    const sweep = f.rev ? 0 : 1;
    const top = Math.round((cy - r) * 10) / 10;
    const bottom = Math.round((cy + r) * 10) / 10;
    return `M${cx} ${top}A${r} ${r} 0 1 ${sweep} ${cx} ${bottom}A${r} ${r} 0 1 ${sweep} ${cx} ${top}`;
  }
  if (p.length < 4 || p.length % 2) return null;
  let d = `M${X(p[0])} ${Y(p[1])}`;
  for (let i = 2; i < p.length; i += 2) {
    const x0 = X(p[i - 2]);
    const y0 = Y(p[i - 1]);
    const x1 = X(p[i]);
    const y1 = Y(p[i + 1]);
    if (f.q === "x") {
      const m = (x0 + x1) / 2;
      d += `C${m} ${y0} ${m} ${y1} ${x1} ${y1}`;
    } else if (f.q === "y") {
      const m = (y0 + y1) / 2;
      d += `C${x0} ${m} ${x1} ${m} ${x1} ${y1}`;
    } else d += `L${x1} ${y1}`;
  }
  return d;
}

/** Bir xil urug'dan har doim bir xil son: miltillovchi nuqtalar har safar o'z joyida chiqadi. */
const rnd = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * Rasm slaydi qismlarga bo'lib, navbat bilan chiqariladi.
 * Ostida to'liq rasm turadi; har bir qismning o'rni fon rangi bilan yopiladi va ustiga
 * rasmning o'sha bo'lagi o'z effekti bilan chiqadi — oxirida ko'rinish asl rasm bilan bir xil.
 * Ustidan jonli qatlam: yo'l bo'ylab oqadigan nuqtalar, kengayadigan halqalar va miltillovchi nuqtalar.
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
  const vh = (1000 * size.h) / size.w;
  const flows = anim.flows ?? [];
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
        {(anim.sparks ?? []).flatMap((z, zi) =>
          Array.from({ length: z.n ?? 8 }, (_, k) => {
            const s = zi * 53 + k * 7 + 1;
            const style: CSSProperties = {
              left: `${(z.x + rnd(s) * z.w).toFixed(2)}%`,
              top: `${(z.y + rnd(s + 0.37) * z.h).toFixed(2)}%`,
              animationDelay: `${((z.at ?? 0) + rnd(s + 0.71) * 3).toFixed(2)}s`,
              animationDuration: `${(2.8 + rnd(s + 0.13) * 2.6).toFixed(2)}s`,
            };
            return <i key={`s${zi}-${k}`} className="rs-anim-spark" data-big={rnd(s + 0.59) < 0.22 ? "" : undefined} style={style} />;
          }),
        )}
        {(anim.rings ?? []).map((r, i) => (
          <i
            key={`r${i}`}
            className="rs-anim-ring"
            style={{ left: `${r.x}%`, top: `${r.y}%`, width: `${r.r * 2}%`, borderColor: r.c ?? undefined, animationDelay: `${r.at ?? 0}s`, animationDuration: `${r.d ?? 3.2}s` }}
          />
        ))}
        {flows.length ? (
          <svg className="rs-anim-fx" viewBox={`0 0 1000 ${vh}`} preserveAspectRatio="none" aria-hidden="true">
            {flows.flatMap((f, i) => {
              const d = flowPath(f, vh);
              if (!d) return [];
              const n = f.n ?? 1;
              const dur = f.d ?? 3.2;
              const at = f.at ?? 0;
              const r = (f.s ?? 0.42) * 5;
              const orbit = f.q === "o";
              return Array.from({ length: n }, (_, k) => {
                // Aylanada nuqtalar bir vaqtda, teng oraliqda yuradi; yo'lda esa birin-ketin jo'naydi va oxirida so'nadi.
                const begin = orbit ? at - (k * dur) / n : at + (k * dur) / n;
                return (
                  <g key={`${i}-${k}`} opacity="0" fill={f.c ?? DOT}>
                    <circle r={r * 2.7} opacity="0.2" />
                    <circle r={r} />
                    <animateMotion dur={`${dur}s`} begin={`${begin.toFixed(2)}s`} repeatCount="indefinite" path={d} />
                    {orbit ? (
                      <animate attributeName="opacity" from="0" to="1" dur="0.8s" begin={`${at}s`} fill="freeze" />
                    ) : (
                      <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.14;0.84;1" dur={`${dur}s`} begin={`${begin.toFixed(2)}s`} repeatCount="indefinite" />
                    )}
                  </g>
                );
              });
            })}
          </svg>
        ) : null}
      </div>
    </div>
  );
}

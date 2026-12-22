// "NQAAE at a glance" (NQAAE_Going_Global_2026 1903.pptx) slaydlari: fon — rasm, har bir matn bloki — alohida tahrirlanadigan element.
// Matn va joylashuv slides/ggData.ts da (PPTX dan avtomatik olingan).
import type { CSSProperties } from "react";
import { GG, type GgItem, type GgRun } from "./ggData";

/** PowerPoint shrift nomi → veb shrift va qalinlik. */
function face(r: GgRun): CSSProperties {
  const f = r.f ?? "Geologica";
  const family = f.startsWith("Onest") ? "Onest" : "Geologica";
  const named = /ExtraLight/.test(f) ? 200 : /Thin/.test(f) ? 100 : /Light/.test(f) ? 300 : /Medium/.test(f) ? 500 : 400;
  return {
    fontFamily: `"${family}", var(--font-jakarta), sans-serif`,
    fontWeight: r.b ? 700 : named,
    fontStyle: r.i ? "italic" : undefined,
    fontSize: r.s,
    color: r.c,
    opacity: r.a,
    letterSpacing: r.sp ? `${r.sp}px` : undefined,
    textTransform: r.u ? "uppercase" : undefined,
  };
}

const same = (a: GgRun, b: GgRun) => a.s === b.s && a.b === b.b && a.i === b.i && a.c === b.c && a.f === b.f && a.a === b.a && a.sp === b.sp && a.u === b.u;

function Block({ it }: { it: GgItem }) {
  const first = it.p.find((p) => p.r.some((r) => r.s))?.r.find((r) => r.s) ?? { t: "" };
  const al = it.p[0]?.al ?? "l";
  const ls = it.p.find((p) => p.ls)?.ls;
  // Satr ko'chmaydigan blok: PowerPoint'dagi kabi nuqtaga nisbatan tekislanadi (chap, o'rta yoki o'ng).
  const tx = it.wr ? 0 : al === "ctr" ? -50 : al === "r" ? -100 : 0;
  const ty = it.an === "ctr" ? -50 : it.an === "b" ? -100 : 0;
  const style: CSSProperties = {
    position: "absolute",
    left: it.wr ? it.x : al === "ctr" ? it.x + it.w / 2 : al === "r" ? it.x + it.w : it.x,
    top: it.an === "ctr" ? it.y + it.h / 2 : it.an === "b" ? it.y + it.h : it.y,
    width: it.wr ? it.w : undefined,
    transform: tx || ty ? `translate(${tx}%, ${ty}%)` : undefined,
    whiteSpace: it.wr ? "pre-wrap" : "pre",
    textAlign: al === "ctr" ? "center" : al === "r" ? "right" : "left",
    lineHeight: ls ? ls * 1.25 : "normal",
    ...face(first),
  };
  return (
    <div className="t" style={style}>
      {it.p.map((p, pi) => (
        <span key={pi}>
          {pi > 0 ? "\n" : null}
          {p.r.map((r, ri) => (same(r, first) || r.t === "\n" ? r.t : <span key={ri} style={face(r)}>{r.t}</span>))}
        </span>
      ))}
    </div>
  );
}

function Gg({ n }: { n: number }) {
  return (
    <div className="slide gg">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="gg-bg" src={`/media/gg/bg-${n}.jpg`} alt="" draggable={false} />
      {GG[n].map((it, i) => (
        <Block key={i} it={it} />
      ))}
    </div>
  );
}

export const Gg1 = () => <Gg n={1} />;
export const Gg2 = () => <Gg n={2} />;
export const Gg3 = () => <Gg n={3} />;
export const Gg4 = () => <Gg n={4} />;
export const Gg5 = () => <Gg n={5} />;
export const Gg6 = () => <Gg n={6} />;
export const Gg7 = () => <Gg n={7} />;
export const Gg9 = () => <Gg n={9} />;
export const Gg10 = () => <Gg n={10} />;

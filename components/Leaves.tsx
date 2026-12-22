"use client";

import { useEffect, useRef } from "react";

const W = 1920;
const H = 1080;
const COLORS = ["#d9541e", "#f08a1c", "#f2b632", "#b53a1a", "#e8a13a", "#c8451a"];
const TAU = Math.PI * 2;

/** Suv yuzasi: barglar shu oraliqqa qo'nadi (yuqoriroq = uzoqroq, kichikroq). */
export type Water = {
  top: number;
  bottom: number;
  /** Suv ko'rinmaydigan joylar (iskala, kema): [x, y, w, h] — barg bu to'rtburchak ostiga qo'nadi. */
  blocked?: [number, number, number, number][];
};

type Leaf = {
  x: number; y: number; size: number; angle: number; spin: number;
  vx: number; vy: number; sway: number; color: string; flip: number; flipSpeed: number;
  /** Oldingi (kameraga yaqin) barg: katta, tez va xira; suvga qo'nmaydi — kadrdan chiqib ketadi. */
  near: boolean;
  /** Qaysi chuqurlikdagi suvga qo'nadi (faqat uzoq barglar). */
  landY: number;
  /** Suvda suzayotgan vaqt (kadr), -1 — hali havoda. */
  floating: number;
  life: number;
  bob: number;
};
type Ripple = { x: number; y: number; t: number; max: number };
type Glint = { x: number; y: number; w: number; phase: number; speed: number };

function makeLeaf(anywhere: boolean, near: boolean, water?: Water): Leaf {
  const r = Math.random;
  // Uzoq barg: qayerga qo'nishi oldindan tanlanadi; uzoqroq suvga qo'nadigan barg kichikroq va sekinroq.
  const depth = r();
  const landY = water ? water.top + depth * (water.bottom - water.top) : H + 200;
  const persp = water && !near ? 0.65 + 0.55 * depth : 1;
  const top = anywhere ? r() * (water && !near ? landY : H) : -60 * (near ? 2.4 : 1);
  return {
    x: r() * 2300 - 100,
    y: top,
    size: (near ? 46 + r() * 30 : 16 + r() * 22) * persp,
    angle: r() * TAU,
    spin: (r() - 0.5) * 0.04,
    vy: (0.5 + r() * 0.9) * (near ? 1.8 : persp),
    vx: (-0.25 - r() * 0.5) * (near ? 1.6 : persp),
    sway: r() * TAU,
    color: COLORS[(r() * COLORS.length) | 0],
    flip: r() * TAU,
    flipSpeed: 0.02 + r() * 0.04,
    near,
    landY,
    floating: -1,
    life: 300 + r() * 360, // 5–11 s suvda (60 kadr/s)
    bob: r() * TAU,
  };
}

/** Muqova slaydidagi jonli qatlam: to'kilayotgan kuz barglari (ixtiyoriy: suvga qo'nib suzadi) va suv jilvalari. */
export function Leaves({
  count = 24,
  nearCount = 0,
  glints: showGlints = true,
  water,
}: {
  count?: number;
  nearCount?: number;
  glints?: boolean;
  water?: Water;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const waterKey = JSON.stringify(water ?? null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const wt: Water | undefined = JSON.parse(waterKey) ?? undefined;

    const leaves: Leaf[] = [
      ...Array.from({ length: count }, () => makeLeaf(true, false, wt)),
      ...Array.from({ length: nearCount }, () => makeLeaf(true, true, wt)),
    ];
    const ripples: Ripple[] = [];
    const glints: Glint[] = Array.from({ length: showGlints ? 44 : 0 }, () => ({
      x: Math.random() * W,
      y: 845 + Math.random() * 225,
      w: 10 + Math.random() * 50,
      phase: Math.random() * TAU,
      speed: 0.02 + Math.random() * 0.05,
    }));

    /** Barg shu nuqtada suvga qo'na oladimi (iskala/kema ustida emasmi). */
    function canLand(x: number, y: number) {
      if (!wt) return false;
      if (y < wt.top || y > wt.bottom + 20) return false;
      return !(wt.blocked ?? []).some(([bx, by, bw, bh]) => x >= bx && x <= bx + bw && y >= by && y <= by + bh);
    }

    function drawLeaf(l: Leaf) {
      if (!ctx) return;
      const s = l.size;
      ctx.save();
      ctx.filter = l.near ? "blur(3px)" : "none";
      ctx.translate(l.x, l.y);
      if (l.floating >= 0) {
        // Suvda yotgan barg: yassi (perspektivada qisqargan), suvga bir oz botgan va asta so'nadi.
        const fadeIn = Math.min(1, l.floating / 30);
        const fadeOut = Math.min(1, (l.life - l.floating) / 120);
        ctx.globalAlpha = 0.85 * Math.min(fadeIn + 0.6, 1) * fadeOut;
        ctx.rotate(l.angle);
        ctx.scale(1, 0.32 + Math.sin(l.bob) * 0.04);
        ctx.fillStyle = "rgba(10,20,40,0.35)";
        ctx.beginPath();
        ctx.ellipse(s * 0.5, s * 0.08, s * 0.55, s * 0.32, 0, 0, TAU);
        ctx.fill(); // suvdagi soya
      } else {
        ctx.globalAlpha = 0.9;
        ctx.rotate(l.angle);
        ctx.scale(1, Math.cos(l.flip) * 0.8 + 0.2);
      }
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(s * 0.35, -s * 0.45, s * 0.8, -s * 0.3, s, 0);
      ctx.bezierCurveTo(s * 0.8, s * 0.3, s * 0.35, s * 0.45, 0, 0);
      ctx.fillStyle = l.color;
      ctx.fill();
      ctx.strokeStyle = "rgba(60,25,10,.5)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(s, 0);
      ctx.stroke();
      ctx.restore();
    }

    function drawRipple(rp: Ripple) {
      if (!ctx) return;
      const p = rp.t / 80;
      for (let k = 0; k < 2; k++) {
        const q = p - k * 0.25;
        if (q <= 0 || q >= 1) continue;
        const rx = rp.max * q;
        ctx.strokeStyle = `rgba(255,236,210,${0.45 * (1 - q)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rx, rx * 0.22, 0, 0, TAU);
        ctx.stroke();
      }
    }

    function frame() {
      if (!ctx) return;
      ctx.clearRect(0, 0, W, H);
      for (const g of glints) {
        g.phase += g.speed;
        const alpha = (Math.sin(g.phase) * 0.5 + 0.5) * 0.34 * (g.x > 850 ? 1 : 0.5);
        ctx.fillStyle = `rgba(255,200,130,${alpha})`;
        ctx.fillRect(g.x, g.y, g.w, 2);
      }

      // Avval suvdagi barglar va to'lqinlar (orqa qatlam), keyin havodagilar.
      for (let i = ripples.length - 1; i >= 0; i--) {
        ripples[i].t++;
        if (ripples[i].t > 100) ripples.splice(i, 1);
        else drawRipple(ripples[i]);
      }

      const airborne: Leaf[] = [];
      for (let i = 0; i < leaves.length; i++) {
        const l = leaves[i];
        if (l.floating >= 0) {
          // Oqim bilan sekin chapga suzadi, to'lqinda tebranadi.
          l.floating++;
          l.bob += 0.05;
          l.x += -0.12 - l.size * 0.002 + Math.sin(l.bob * 0.7) * 0.05;
          l.y += Math.sin(l.bob) * 0.08;
          l.angle += l.spin * 0.08;
          if (l.floating > l.life || l.x < -80) leaves[i] = makeLeaf(false, false, wt);
          else drawLeaf(l);
          continue;
        }
        l.sway += 0.02;
        l.x += l.vx + Math.sin(l.sway) * 0.9;
        l.y += l.vy;
        l.angle += l.spin;
        l.flip += l.flipSpeed;
        if (!l.near && wt && l.y >= l.landY && canLand(l.x, l.y)) {
          l.floating = 0;
          ripples.push({ x: l.x + l.size * 0.5, y: l.y, t: 0, max: 18 + l.size * 1.4 });
          drawLeaf(l);
          continue;
        }
        if (l.y > H + 30 + l.size || l.x < -120 - l.size) {
          leaves[i] = makeLeaf(false, l.near, wt);
          continue;
        }
        airborne.push(l);
      }
      for (const l of airborne) drawLeaf(l);
    }

    frame();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    const tick = () => {
      // Slayd ekranda bo'lmasa chizmaymiz.
      if (!canvas.closest("[data-off]")) frame();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [count, nearCount, showGlints, waterKey]);

  return <canvas ref={ref} width={W} height={H} aria-hidden="true" style={{ display: "block", width: "100%", height: "100%" }} />;
}

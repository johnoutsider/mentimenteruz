import { COUNTRIES, LAND, MAP, project } from "@/slides/mapData";

type Pin = {
  /** Davlat nomi (yozuvning birinchi qatori). */
  place: string;
  /** Agentlik va delegat (ikkinchi qator). */
  who: string;
  lon: number;
  lat: number;
  country: string;
  /** Yozuv joyi pin nuqtasiga nisbatan (px) va tekislash. */
  dx: number;
  dy: number;
  align: "left" | "right" | "center";
  kind?: "host" | "us";
};

/** Ovoz beruvchi delegatlar (enaee.eu, 05.2026), Assambleya joyi va NQAAE. */
const PINS: Pin[] = [
  { place: "AQSH", who: "ABET · Jessica Silwick", lon: -76.6, lat: 39.3, country: "us", dx: 16, dy: 12, align: "left" },
  { place: "Fransiya", who: "CTI · Claire Peyratout", lon: 2.35, lat: 48.86, country: "fr", dx: -18, dy: 4, align: "right" },
  { place: "Germaniya", who: "ASIIN · Iring Wasser", lon: 6.78, lat: 51.23, country: "de", dx: -14, dy: -70, align: "right" },
  { place: "Rossiya", who: "AEER · Yuri Pokholkov", lon: 37.62, lat: 55.75, country: "ru", dx: 10, dy: -76, align: "left" },
  { place: "Turkiya · Istanbul", who: "MÜDEK · Yavuz Erçil", lon: 28.98, lat: 41.01, country: "tr", dx: -6, dy: 30, align: "right", kind: "host" },
  { place: "Qozog'iston", who: "CAAAE · A. Abzhapparov", lon: 71.43, lat: 51.13, country: "kz", dx: 22, dy: -46, align: "left" },
  { place: "Qirg'iziston", who: "AAEPO · Baktybek Ismailov", lon: 74.59, lat: 42.87, country: "kg", dx: 20, dy: -22, align: "left" },
  { place: "O'zbekiston", who: "NQAAE · a'zolikka nomzod", lon: 69.24, lat: 41.31, country: "uz", dx: -18, dy: 26, align: "center", kind: "us" },
  { place: "Yaponiya", who: "JABEE · Mitsunori Makino", lon: 139.69, lat: 35.69, country: "jp", dx: 30, dy: 36, align: "right" },
];

const NAVY = "rgb(13, 45, 107)";
const TEAL = "rgb(26, 138, 128)";
const ORANGE = "rgb(200, 120, 30)";
const pinColor = (p: Pin) => (p.kind === "host" ? TEAL : p.kind === "us" ? ORANGE : NAVY);
const landColor = (p: Pin) => (p.kind === "host" ? "rgb(60, 170, 155)" : p.kind === "us" ? "rgb(236, 160, 60)" : "rgb(96, 128, 204)");

/** Jahon xaritasi: kim qayerdan Istanbulga keladi. Yozuvlar oddiy matn bloklari (tahrirlash rejimida o'zgaradi). */
export function AssemblyMap() {
  const host = PINS.find((p) => p.kind === "host")!;
  const [hx, hy] = project(host.lon, host.lat);
  return (
    <div className="amap" style={{ width: MAP.width, height: MAP.height }}>
      <svg viewBox={`0 0 ${MAP.width} ${MAP.height}`} width={MAP.width} height={MAP.height} aria-hidden="true">
        <defs>
          <linearGradient id="amap-sea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="rgb(244, 248, 253)" />
            <stop offset="1" stopColor="rgb(235, 242, 251)" />
          </linearGradient>

        </defs>
        <rect width={MAP.width} height={MAP.height} fill="url(#amap-sea)" />
        <path d={LAND} fill="rgb(214, 221, 232)" stroke="rgb(244, 247, 252)" strokeWidth={0.8} strokeLinejoin="round" />
        <g>
          {PINS.map((p) => (
            <path key={p.country} d={COUNTRIES[p.country]} fill={landColor(p)} stroke="#fff" strokeWidth={1} strokeLinejoin="round" />
          ))}
        </g>

        {/* Hamma Istanbulga yig'iladi: har bir delegatdan mezbon shaharga yoy. */}
        {PINS.filter((p) => p !== host).map((p) => {
          const [x, y] = project(p.lon, p.lat);
          const lift = Math.min(90, Math.hypot(hx - x, hy - y) * 0.22);
          const d = `M${x.toFixed(1)},${y.toFixed(1)} Q${((x + hx) / 2).toFixed(1)},${((y + hy) / 2 - lift).toFixed(1)} ${hx.toFixed(1)},${hy.toFixed(1)}`;
          return p.kind === "us" ? (
            <path key={p.country} d={d} fill="none" stroke={ORANGE} strokeWidth={3} strokeLinecap="round" />
          ) : (
            <path key={p.country} d={d} fill="none" stroke={NAVY} strokeOpacity={0.45} strokeWidth={1.6} strokeDasharray="2 6" strokeLinecap="round" />
          );
        })}

        {PINS.map((p) => {
          const [x, y] = project(p.lon, p.lat);
          const fill = pinColor(p);
          return (
            <g key={p.country}>
              {p.kind === "host" ? <circle className="amap-pulse" cx={x} cy={y} r={11} fill="none" stroke={fill} strokeWidth={3} /> : null}
              {p.kind ? <circle cx={x} cy={y} r={15} fill={fill} opacity={0.22} /> : null}
              <circle cx={x} cy={y} r={p.kind ? 8.5 : 6.5} fill={fill} stroke="#fff" strokeWidth={2.5} />
            </g>
          );
        })}
      </svg>

      {PINS.map((p) => {
        const [x, y] = project(p.lon, p.lat);
        return (
          <div
            key={p.country}
            className="amap-label"
            data-align={p.align}
            data-kind={p.kind}
            style={{ left: Math.round(x + p.dx), top: Math.round(y + p.dy) }}
          >
            <div className="t amap-place">{p.place}</div>
            <div className="t amap-who">{p.who}</div>
          </div>
        );
      })}

      <div className="amap-legend">
        <span className="amap-key" style={{ background: NAVY }} />
        <span className="t">ovoz beradigan a&apos;zo agentlik</span>
        <span className="amap-key" style={{ background: TEAL }} />
        <span className="t">Assambleya o&apos;tadigan joy</span>
        <span className="amap-key" style={{ background: ORANGE }} />
        <span className="t">biz — a&apos;zolikka nomzod</span>
      </div>
    </div>
  );
}

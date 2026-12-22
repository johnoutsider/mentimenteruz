// QO'LDA YOZILGAN: "Qualified Experts Pool" — har bir qism alohida element (matnlar tahrirlash rejimida o'zgaradi).
// Raqamlar agentlik infografikasidan olingan. Logotiplar: public/media/pool/logo-*.png, bayroqlar: flag-*.svg (flag-icons, MIT).
import type { ReactNode } from "react";
import { GLOBE_LAND, gx, gy } from "./globeData";

const NAVY = "#0d2d6b";
const INK = "#1b2433";

/** Oddiy chiziqli ikonkalar (24×24). */
const ICONS: Record<string, ReactNode> = {
  health: <path d="M12 5v14M5 12h14" strokeWidth={3.2} />,
  education: <path d="M4 6c3-1 6-1 8 1 2-2 5-2 8-1v12c-3-1-6-1-8 1-2-2-5-2-8-1zM12 7v12" />,
  engineering: (
    <>
      <circle cx={12} cy={12} r={3.2} />
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M5.6 18.4l2.2-2.2M16.2 7.8l2.2-2.2" strokeWidth={2.6} />
    </>
  ),
  business: <path d="M4 8h16v11H4zM9 8V5h6v3M4 13h16" />,
  languages: <path d="M4 5h9v9H4zM11 11h9v9h-9zM7 8h3M8.5 8v4M14 17l1.5-4 1.5 4" />,
  agriculture: <path d="M12 20v-9M12 13c-4 0-6-2-6-6 4 0 6 2 6 6zM12 11c0-3 2-5 6-5 0 3-2 5-6 5z" />,
  physics: (
    <>
      <ellipse cx={12} cy={12} rx={9} ry={3.6} />
      <ellipse cx={12} cy={12} rx={9} ry={3.6} transform="rotate(60 12 12)" />
      <ellipse cx={12} cy={12} rx={9} ry={3.6} transform="rotate(120 12 12)" />
    </>
  ),
  law: <path d="M12 4v16M7 20h10M5 8h14M5 8l-2 6h4zM19 8l-2 6h4z" />,
  manufacturing: <path d="M3 20V10l6 4v-4l6 4V5h4v15z" />,
  biology: <path d="M5 19c0-8 5-13 14-14 0 9-5 14-14 14zM5 19l8-8" />,
  building: <path d="M5 20V5h9v15M14 10h5v10M3 20h18M8 8h3M8 12h3M8 16h3" />,
  transport: <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7zM7 18.500a1.500 1.500 0 1 0 0-3M17 18.500a1.500 1.500 0 1 0 0-3" />,
  safety: <path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM9 12l2 2 4-4" />,
  ict: <path d="M4 5h16v11H4zM9 20h6M12 16v4" />,
  local: <path d="M12 21s-6-6-6-11a6 6 0 0 1 12 0c0 5-6 11-6 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" />,
  foreign: (
    <>
      <circle cx={12} cy={12} r={8.5} />
      <path d="M3.5 12h17M12 3.5c3 3 3 14 0 17M12 3.5c-3 3-3 14 0 17" />
    </>
  ),
  student: <path d="M2 9l10-5 10 5-10 5zM6 11.5V16c3 2.5 9 2.5 12 0v-4.500" />,
};

function Icon({ name, size, color }: { name: string; size: number; color: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

const STATS = [
  { icon: "local", n: "793", pct: "69%", label: "Local" },
  { icon: "foreign", n: "260", pct: "23%", label: "Foreign" },
  { icon: "manufacturing", n: "70", pct: "6%", label: "Employers" },
  { icon: "student", n: "20", pct: "2%", label: "Students" },
];

const AGENCIES = [
  ["qaa", "QAA"], ["abet", "ABET"], ["mqa", "MQA"],
  ["bga", "Business Graduates Association"], ["amba", "AMBA"], ["fibaa", "FIBAA"],
];
const UNIVERSITIES = [
  ["oxford", "University of Oxford"], ["penn", "University of Pennsylvania"], ["kings", "King's College London"],
  ["columbia", "Columbia University"], ["tum", "Technical University of Munich"], ["ucl", "UCL"],
];

/** Muhandislik va turdosh sohalar: [ikonka, nom, mahalliy, xorijiy]. Manba: ekspertlar bazasi (11.2026). */
const FIELDS: [string, string, number, number][] = [
  ["engineering", "Engineering", 70, 22],
  ["manufacturing", "Manufacturing and Processing", 37, 6],
  ["building", "Architecture and Construction", 18, 4],
  ["transport", "Transport Services", 10, 0],
  ["biology", "Environment", 4, 2],
  ["safety", "Occupational Safety in Industry", 2, 0],

];
const BAR_MAX = 200;
const BAR_TOP = 92;

const FACTS = [
  { n: "172", l: "experts in engineering\nand related fields" },
  { n: "15%", l: "of the whole\nexpert pool" },
];

type Flag = { code: string; name: string; n: number; x: number; y: number; size: number; lon: number; lat: number; below?: boolean };
/** Xorijiy ekspertlar davlatlar bo'yicha (barcha sohalar). x, y — bayroq markazi; lon, lat — globusdagi nuqta. */
const FLAGS: Flag[] = [
  { code: "us", name: "USA", n: 8, x: 819, y: 446, size: 40, lon: -77, lat: 39 },
  { code: "az", name: "Azerbaijan", n: 6, x: 953, y: 446, size: 40, lon: 49.9, lat: 40.4 },
  { code: "ie", name: "Ireland", n: 3, x: 1086, y: 446, size: 40, lon: -8, lat: 53.3 },
  { code: "de", name: "Germany", n: 37, x: 1221, y: 430, size: 66, lon: 10.5, lat: 51 },
  { code: "ge", name: "Georgia", n: 12, x: 1355, y: 446, size: 44, lon: 44.8, lat: 41.7 },
  { code: "ru", name: "Russia", n: 7, x: 1490, y: 446, size: 40, lon: 37.6, lat: 55.75 },
  { code: "cn", name: "China", n: 5, x: 1624, y: 446, size: 40, lon: 104, lat: 35 },
  { code: "my", name: "Malaysia", n: 8, x: 1758, y: 446, size: 40, lon: 102, lat: 4 },
  { code: "it", name: "Italy", n: 6, x: 886, y: 552, size: 40, lon: 12.5, lat: 42.5 },
  { code: "si", name: "Slovenia", n: 9, x: 1020, y: 552, size: 40, lon: 14.8, lat: 46 },
  { code: "gb", name: "UK", n: 42, x: 1154, y: 536, size: 66, lon: -1.5, lat: 52.5 },
  { code: "ro", name: "Romania", n: 6, x: 1288, y: 552, size: 40, lon: 25, lat: 46 },
  { code: "tr", name: "Türkiye", n: 6, x: 1422, y: 552, size: 40, lon: 33, lat: 39 },
  { code: "kz", name: "Kazakhstan", n: 7, x: 1557, y: 552, size: 40, lon: 67, lat: 48 },
  { code: "kr", name: "S. Korea", n: 8, x: 1691, y: 552, size: 40, lon: 127.5, lat: 36.5 },
  { code: "id", name: "Indonesia", n: 4, x: 1826, y: 552, size: 40, lon: 110, lat: -5 },
  { code: "qa", name: "Qatar", n: 3, x: 1424, y: 880, size: 34, lon: 51.2, lat: 25.3, below: true },
  { code: "in", name: "India", n: 17, x: 1548, y: 912, size: 52, lon: 78.9, lat: 22, below: true },
];
/** Bayroqdan globusdagi nuqtagacha siniq chiziq. */
function leader(f: Flag) {
  const dx = gx(f.lon);
  const dy = gy(f.lat);
  if (f.below) return `M${f.x},${f.y - f.size / 2 - 4} V${dy + 18} H${dx} V${dy}`;
  return `M${f.x},${f.y + f.size / 2 + 26} V${dy} H${dx}`;
}

function LogoGrid({ items, left }: { items: string[][]; left: number }) {
  return (
    <div className="pool-logos" style={{ left }}>
      {items.map(([file, alt]) => (
        <div key={file} className="pool-logo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/media/pool/logo-${file}.png`} alt={alt} draggable={false} />
        </div>
      ))}
    </div>
  );
}

export default function SlideExperts() {
  return (
    <div className="slide pool">
      {/* Globus: fon qatlami */}
      <svg className="pool-globe" viewBox="0 0 1920 1080" width={1920} height={1080} aria-hidden="true">
        <defs>
          <linearGradient id="pool-sea" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0.2" stopColor="#ffffff" />
            <stop offset="0.45" stopColor="#b9cdf3" />
            <stop offset="0.75" stopColor="#6b93e2" />
            <stop offset="1" stopColor="#5a84dc" />
          </linearGradient>
          <clipPath id="pool-clip">
            <circle cx={1380} cy={1800} r={1180} />
          </clipPath>
        </defs>
        <circle cx={1380} cy={1800} r={1180} fill="url(#pool-sea)" />
        <path d={GLOBE_LAND} clipPath="url(#pool-clip)" fill="#ffffff" fillOpacity={0.42} stroke="#ffffff" strokeOpacity={0.5} strokeWidth={0.6} />
        {FLAGS.map((f) => (
          <path key={f.code} d={leader(f)} fill="none" stroke={NAVY} strokeOpacity={0.65} strokeWidth={1.3} strokeDasharray="3 4" strokeLinejoin="round" />
        ))}
        {FLAGS.map((f) => (
          <circle key={f.code} cx={gx(f.lon)} cy={gy(f.lat)} r={4.5} fill={NAVY} stroke="#fff" strokeWidth={1.6} />
        ))}
      </svg>

      <div className="t pool-title">Qualified Experts Pool</div>

      {/* Umumiy sonlar */}
      <div className="pool-card">
        <div className="pool-total">
          <div className="t pool-total-n">1 143</div>
          <div className="t pool-total-l">experts</div>
          <svg viewBox="0 0 48 40" width={52} height={44} fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
            {[8, 24, 40].map((x) => (
              <g key={x}>
                <circle cx={x} cy={7} r={4} />
                <path d={`M${x - 6},22v-5a6,6 0 0 1 12,0v5`} />
                <circle cx={x} cy={25} r={0.1} />
              </g>
            ))}
            {[16, 32].map((x) => (
              <g key={x}>
                <circle cx={x} cy={24} r={4} />
                <path d={`M${x - 6},39v-5a6,6 0 0 1 12,0v5`} />
              </g>
            ))}
          </svg>
        </div>
        <div className="pool-stats">
          {STATS.map((s) => (
            <div key={s.label} className="pool-stat">
              <div className="pool-stat-ico">
                <Icon name={s.icon} size={30} color="#2f57b3" />
              </div>
              <div>
                <div className="pool-stat-row">
                  <span className="t pool-stat-n">{s.n}</span>
                  <span className="t pool-pct">{s.pct}</span>
                </div>
                <div className="t pool-stat-l">{s.label}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Xorijiy agentliklar */}
      <div className="pool-head" style={{ left: 972 }}>
        <span className="t pool-head-n">122</span>
        <span className="t pool-head-l">{"experts from foreign\naccreditation agencies"}</span>
      </div>
      <LogoGrid items={AGENCIES} left={974} />

      {/* Yetakchi universitetlar */}
      <div className="pool-head" style={{ left: 1458 }}>
        <span className="t pool-head-n">90</span>
        <span className="t pool-head-l">{"experts from\nleading universities"}</span>
        <span className="pool-the">
          <span className="t pool-the-a">THE</span>
          <span className="t pool-the-b">TOP-1000</span>
        </span>
      </div>
      <LogoGrid items={UNIVERSITIES} left={1458} />

      {/* Muhandislik va turdosh sohalar */}
      <div className="t pool-sub">Engineering and Related Fields</div>
      <div className="pool-axis" />
      {FIELDS.map(([icon, label, loc, fgn], i) => (
        <div key={label} className="pool-row" data-adjacent={icon === "physics" || undefined} style={{ top: 467 + i * 53.4 }}>
          <span className="pool-row-ico">
            <Icon name={icon} size={20} color="#fff" />
          </span>
          <span className="t pool-row-l">{label}</span>
          <span className="pool-bar" style={{ width: Math.max(3, Math.round(((loc + fgn) / BAR_TOP) * BAR_MAX)) }} />
         <span className="t pool-row-n">{loc + fgn}</span>
       </div>
      ))}
      <div className="pool-facts">
        {FACTS.map((f) => (
          <div key={f.n} className="pool-fact">
            <div className="t pool-fact-n">{f.n}</div>
            <div className="t pool-fact-l">{f.l}</div>
          </div>
        ))}
      </div>
      <div className="t pool-note">Engineering and related fields: 172 experts. An expert with two fields is counted in each. Source: NQAAE expert database, 11.2026.</div>
      <div className="t pool-cap">Foreign experts by country</div>
      {/* Davlatlar */}
      {FLAGS.map((f) => (
        <div key={f.code} className="pool-flag" style={{ left: f.x, top: f.y }}>
          <div className="pool-flag-img" style={{ width: f.size, height: f.size }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/media/pool/flag-${f.code}.svg`} alt="" draggable={false} />
            <span className="t pool-flag-n" style={f.size > 50 ? { width: 26, height: 26, fontSize: 13 } : undefined}>{f.n}</span>
          </div>
          <div className="t pool-flag-l" style={{ top: f.size / 2 + 8, color: f.below ? "#0a2152" : INK }}>{f.name}</div>
        </div>
      ))}
    </div>
  );
}

// Asosi tools/html2next.py da yaratilgan, keyin QO'LDA qayta tuzilgan: MÜDEK chapda, o'ngda xarita va rahbariyat portretlari.
// Konverter qayta ishga tushirilsa, bu o'zgarishlar yo'qoladi.
// @ts-nocheck
import { Frame } from "@/components/Frame";
import { AssemblyMap } from "@/components/AssemblyMap";
import { Avatar } from "@/components/Avatar";

const s1 = { width: "1920px", height: "1080px", position: "relative", background: "rgb(245, 247, 251)", overflow: "clip", contain: "paint" };
const s2 = { position: "absolute", left: "0px", width: "1920px", top: "0px", height: "12px", boxSizing: "border-box" };
const s3 = { display: "flex", flexDirection: "column", alignItems: "stretch", gap: "0px", width: "100%", height: "100%", backgroundImage: "linear-gradient(90deg, rgb(13, 45, 107) 0%, rgb(61, 95, 176) 55%, rgb(26, 138, 128) 100%)" };
const s4 = { position: "absolute", right: "96px", width: "212px", top: "72px", height: "74px", boxSizing: "border-box" };
const s5 = { width: "100%", height: "100%", display: "block", objectFit: "cover", borderRadius: "14px" };
const s6 = { position: "absolute", left: "96px", width: "1728px", bottom: "94px", height: "2px", boxSizing: "border-box" };
const s7 = { display: "flex", flexDirection: "column", alignItems: "stretch", gap: "0px", width: "100%", height: "100%", backgroundColor: "rgb(225, 232, 242)" };
const s8 = { position: "absolute", inset: "0px", boxSizing: "border-box" };
const s9 = { display: "flex", flexDirection: "column", alignItems: "stretch", gap: "32px", width: "100%", height: "100%", padding: "80px 96px 120px", boxSizing: "border-box" };
const s10 = { fontSize: "56px", fontWeight: "800", lineHeight: "1.1", color: "rgb(13, 45, 107)", textWrapStyle: "pretty", minWidth: "0px", minHeight: "0px" };

// O'ng karta: Assambleya tarkibi (xarita + rahbariyat). Chap karta: MÜDEK.
const assemblyBox = { position: "absolute", left: "764px", width: "1060px", top: "174px", height: "786px", boxSizing: "border-box" };
const mudekBox = { position: "absolute", left: "96px", width: "640px", top: "174px", height: "786px", boxSizing: "border-box" };

const card = { display: "flex", flexDirection: "column", alignItems: "stretch", gap: "14px", width: "100%", height: "100%", backgroundColor: "rgb(255, 255, 255)", padding: "28px 40px", borderWidth: "1px", borderStyle: "solid", borderColor: "rgb(225, 232, 242)", borderRadius: "28px", boxShadow: "rgba(13, 45, 107, 0.07) 0px 10px 30px 0px", boxSizing: "border-box" };
const s13 = { display: "flex", flexDirection: "row", alignItems: "center", gap: "16px", minWidth: "0px", minHeight: "0px", paddingBottom: "16px", borderWidth: "0px 0px 1px", borderStyle: "solid", borderColor: "rgb(225, 232, 242)", boxSizing: "border-box" };
const s14 = { display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: "0px", minWidth: "52px", minHeight: "52px", maxWidth: "52px", maxHeight: "52px", height: "52px", backgroundColor: "rgb(13, 45, 107)", borderRadius: "14px" };
const s15 = { width: "28px", height: "28px", minWidth: "0px", minHeight: "0px", display: "block" };
const s16 = { fontSize: "30px", fontWeight: "700", lineHeight: "1.2", color: "rgb(13, 45, 107)", textWrapStyle: "pretty", minWidth: "0px", minHeight: "0px" };

// Sarlavha qatoridagi uchta raqam.
const stats = { display: "flex", flexDirection: "row", alignItems: "center", gap: "28px", marginLeft: "auto" };
const stat = { display: "flex", flexDirection: "row", alignItems: "baseline", gap: "10px" };
const statNum = { fontSize: "40px", fontWeight: "700", lineHeight: "1.1" };
const statLabel = { fontSize: "21px", fontWeight: "400", lineHeight: "1.2", color: "rgb(91, 102, 120)", whiteSpace: "nowrap" };

const caption = { fontSize: "22px", fontWeight: "700", lineHeight: "1.3", color: "rgb(13, 45, 107)" };
const people = { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px", paddingTop: "16px", borderWidth: "1px 0px 0px", borderStyle: "solid", borderColor: "rgb(225, 232, 242)", marginTop: "auto" };
const person = { display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", textAlign: "center", minWidth: "0px" };
const personName = { fontSize: "22px", fontWeight: "700", lineHeight: "1.25", color: "rgb(27, 36, 51)", textWrapStyle: "balance" };
const personRole = { fontSize: "20px", fontWeight: "400", lineHeight: "1.25", color: "rgb(91, 102, 120)" };

const s34 = { fontSize: "24px", fontWeight: "400", lineHeight: "1.4", color: "rgb(27, 36, 51)", textWrapStyle: "pretty", minWidth: "0px", minHeight: "0px", flexGrow: "1", flexBasis: "0%" };
const mudekCard = { ...card, gap: "16px", padding: "28px 36px" };
const s38 = { display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: "0px", minWidth: "52px", minHeight: "52px", maxWidth: "52px", maxHeight: "52px", height: "52px", backgroundColor: "rgb(26, 138, 128)", borderRadius: "14px" };
const s39 = { fontSize: "24px", fontWeight: "400", lineHeight: "1.35", color: "rgb(91, 102, 120)", textWrapStyle: "pretty", minWidth: "0px", minHeight: "0px" };
const s40 = { display: "flex", flexDirection: "row", alignItems: "baseline", gap: "20px", minWidth: "0px", minHeight: "0px" };
const s41 = { fontSize: "32px", fontWeight: "700", lineHeight: "1.4", color: "rgb(61, 95, 176)", textWrapStyle: "pretty", minWidth: "100px", minHeight: "0px", maxWidth: "100px" };
const s42 = { fontSize: "32px", fontWeight: "700", lineHeight: "1.4", color: "rgb(26, 138, 128)", textWrapStyle: "pretty", minWidth: "100px", minHeight: "0px", maxWidth: "100px" };
const s43 = { fontSize: "24px", fontWeight: "400", lineHeight: "1.35", color: "rgb(27, 36, 51)", textWrapStyle: "pretty", minWidth: "0px", minHeight: "0px", backgroundColor: "rgb(240, 244, 250)", padding: "16px 20px", borderRadius: "16px", boxSizing: "border-box", marginTop: "auto" };
const s45 = { position: "absolute", right: "96px", width: "120px", bottom: "48px", boxSizing: "border-box" };
const s46 = { fontSize: "24px", fontWeight: "700", lineHeight: "1.4", color: "rgb(13, 45, 107)", textWrapStyle: "pretty", textAlign: "right" };
const s47 = { position: "absolute", left: "96px", width: "1560px", bottom: "48px", boxSizing: "border-box" };
const s48 = { fontSize: "24px", fontWeight: "400", lineHeight: "1.4", color: "rgb(122, 133, 151)", textWrapStyle: "pretty" };

const OFFICERS = [
  { slot: "enaee-quadrado", initials: "JQ", name: "José Carlos Quadrado", role: "ENAEE prezidenti" },
  { slot: "enaee-burkitbayev", initials: "BM", name: "Burkitbayev Mukhambetkali", role: "Vitse-prezident" },
  { slot: "enaee-chapapria", initials: "VC", name: "Vicent Esteban Chapapria", role: "Vitse-prezident" },
  { slot: "enaee-vaneycken", initials: "AE", name: "Ann Van Eycken", role: "Bosh kotib" },
].map((p) => ({ ...p, photo: `/media/${p.slot}.jpg` }));

const TIMELINE = [
  ["2002", "Muhandislik dekanlari kengashi tuzgan", s41],
  ["2007", "Uyushma maqomi va YÖK tan olishi", s41],
  ["2009", "EUR-ACE vakolati, bakalavriat", s42],
  ["2011", "Vashington kelishuvi imzochisi", s42],
  ["2024", "EUR-ACE vakolati, magistratura", s42],
];

export default function Slide3() {
  return (
    <div className="slide" style={s1}>
      <Frame id="e0-168dfkz" style={s2}>
        <div style={s3} />
      </Frame>
      <Frame id="e1-168dfkz" style={s4}>
        <img alt={"NQAAE logotipi"} draggable={false} src={"/media/4134b3e80a2d.png"} style={s5} />
      </Frame>
      <Frame id="e2-168dfkz" style={s6}>
        <div style={s7} />
      </Frame>
      <Frame id="e3-168dfkz" style={s8}>
        <div style={s9}>
          <div className="t" role={"heading"} aria-level={"2"} style={s10}>
            {"Kimlar yig'iladi va MÜDEK tajribasi"}
          </div>
        </div>
      </Frame>

      {/* Chapda: MÜDEK tajribasi */}
      <Frame id="e5-168dfkz" style={mudekBox}>
        <div style={mudekCard}>
          <div style={s13}>
            <div style={s38}>
              <svg viewBox={"0 0 100 100"} preserveAspectRatio={"xMidYMid meet"} style={s15}>
                <text className="ico" x={"50"} y={"54"} textAnchor={"middle"} dominantBaseline={"central"} fontSize={"90"} textRendering={"geometricPrecision"} fill={"#ffffff"}>
                  {""}
                </text>
              </svg>
            </div>
            <div className="t" role={"heading"} aria-level={"3"} style={s16}>
              {"MÜDEK: Turkiya tajribasi"}
            </div>
          </div>
          <div className="t" style={s39}>
            {"Muhandislik dasturlarini akkreditatsiya qiladigan nodavlat uyushma, qarorgohi Istanbulda"}
          </div>
          {TIMELINE.map(([year, text, yearStyle]) => (
            <div key={year} style={s40}>
              <div className="t" style={yearStyle}>
                {year}
              </div>
              <div className="t" style={s34}>
                {text}
              </div>
            </div>
          ))}
          <div className="t" style={s43}>
            {"2024-yilda 120 ta dasturni baholagan. Baholovchilar ko'ngilli asosda ishlaydi."}
          </div>
        </div>
      </Frame>

      {/* O'ngda: Assambleya tarkibi — xarita va rahbariyat */}
      <Frame id="e4-168dfkz" style={assemblyBox}>
        <div style={card}>
          <div style={s13}>
            <div style={s14}>
              <svg viewBox={"0 0 100 100"} preserveAspectRatio={"xMidYMid meet"} style={s15}>
                <text className="ico" x={"50"} y={"54"} textAnchor={"middle"} dominantBaseline={"central"} fontSize={"90"} textRendering={"geometricPrecision"} fill={"#ffffff"}>
                  {""}
                </text>
              </svg>
            </div>
            <div className="t" role={"heading"} aria-level={"3"} style={s16}>
              {"Assambleya tarkibi"}
            </div>
            <div style={stats}>
              <div style={stat}>
                <div className="t" style={{ ...statNum, color: "rgb(13, 45, 107)" }}>
                  {"38"}
                </div>
                <div className="t" style={statLabel}>
                  {"a'zo tashkilot"}
                </div>
              </div>
              <div style={stat}>
                <div className="t" style={{ ...statNum, color: "rgb(26, 138, 128)" }}>
                  {"29"}
                </div>
                <div className="t" style={statLabel}>
                  {"ovoz beradi"}
                </div>
              </div>
              <div style={stat}>
                <div className="t" style={{ ...statNum, color: "rgb(138, 148, 166)" }}>
                  {"9"}
                </div>
                <div className="t" style={statLabel}>
                  {"ovozsiz"}
                </div>
              </div>
            </div>
          </div>
          <div className="t" style={caption}>
            {"Kim qayerdan keladi: arizamizga ovoz beradigan 29 delegatdan sakkiztasi (05.2026)"}
          </div>
          <AssemblyMap />
          <div style={people}>
            {OFFICERS.map((p) => (
              <div key={p.slot} style={person}>
                <Avatar slot={p.slot} initials={p.initials} name={p.name} photo={p.photo} size={112} />
                <div>
                  <div className="t" style={personName}>
                    {p.name}
                  </div>
                  <div className="t" style={personRole}>
                    {p.role}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Frame>

      <Frame id="e6-168dfkz" style={s45}>
        <div className="t" style={s46}>
          {"3 / 5"}
        </div>
      </Frame>
      <Frame id="e7-168dfkz" style={s47}>
        <div className="t" style={s48}>
          {"Manba: enaee.eu, tuzilma (01.2026 va 05.2026 holati); mudek.org.tr; Turkiya universitetlari sahifalari. Xarita: Natural Earth"}
        </div>
      </Frame>
    </div>
  );
}

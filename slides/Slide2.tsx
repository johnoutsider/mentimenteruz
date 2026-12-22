// Asosi tools/html2next.py da yaratilgan, keyin QO'LDA o'zgartirilgan (oqim animatsiyasi, InfoPop) — konverterni qayta ishga tushirmang.
// @ts-nocheck
import { Frame } from "@/components/Frame";
import { InfoPop, type InfoContent } from "@/components/InfoPop";

// QO'LDA QO'SHILGAN: EAFSG kartasidagi raqamlar bosilganda ochiladigan izohlar (manba: enaee.eu, EAFSG).
const INFO_8: InfoContent = {
  title: "8 ta natija sohasi",
  lead: "Bitiruvchi nimani bilishi va qila olishi kerak",
  items: [
    ["Bilim va tushunish", "matematika, tabiiy fanlar, soha asoslari"],
    ["Muhandislik tahlili", "masalani aniqlash, yechim usulini tanlash"],
    ["Muhandislik loyihalash", "talabga mos mahsulot yoki jarayon"],
    ["Tadqiqot", "adabiyot, tajriba, ma'lumot tahlili"],
    ["Muhandislik amaliyoti", "uskuna, materiallar, standartlar"],
    ["Mustaqil xulosa chiqarish", "xavfsizlik, iqtisod, jamiyatga ta'sir"],
    ["Kommunikatsiya", "jamoada ishlash"],
    ["Umrbod ta'lim", "mustaqil o'qib, malakani yangilash"],
  ],
  note: "Standart fanlar ro'yxatini emas, o'qish yakunidagi natijani tekshiradi.",
};
const INFO_5: InfoContent = {
  title: "5 ta boshqaruv yo'nalishi",
  lead: "Universitet dasturni qanday yuritadi",
  items: [
    ["Dastur maqsadlari", "ish beruvchilar ehtiyojiga mos"],
    ["O'qitish jarayoni", "o'quv reja, dars berish, baholash"],
    ["Resurslar", "o'qituvchilar, laboratoriyalar, mablag'"],
    ["Talabalar yo'li", "qabul, kursdan kursga o'tish, bitirish"],
    ["Ichki sifat kafolati"],
  ],
  note: "Bizning baholash sohalarimiz shu beshtasi bilan katta qismda ustma-ust tushadi.",
};
const INFO_180: InfoContent = {
  title: "180 ECTS",
  lead: "Dasturning eng kichik hajmi",
  items: [
    ["Bakalavriat", "kamida 180 kredit"],
    ["Magistratura", "kamida 90 kredit"],
    ["Bir o'quv yili", "odatda 60 ECTS"],
    ["Bizda", "4 yillik bakalavriat — 240 kredit"],
  ],
  note: "Hajm bo'yicha bizda muammo yo'q.",
};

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
const s11 = { position: "absolute", left: "96px", width: "1728px", bottom: "120px", boxSizing: "border-box" };
const s12 = { display: "flex", flexDirection: "column", alignItems: "stretch", gap: "24px", width: "100%", height: "100%", backgroundColor: "rgb(255, 255, 255)", padding: "32px 40px", borderWidth: "1px", borderStyle: "solid", borderColor: "rgb(225, 232, 242)", borderRadius: "28px", boxShadow: "rgba(13, 45, 107, 0.07) 0px 10px 30px 0px", boxSizing: "border-box" };
const s13 = { display: "flex", flexDirection: "row", alignItems: "center", gap: "16px", minWidth: "0px", minHeight: "0px", paddingBottom: "16px", borderWidth: "0px 0px 1px", borderStyle: "solid", borderColor: "rgb(225, 232, 242)", boxSizing: "border-box" };
const s14 = { display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: "0px", minWidth: "52px", minHeight: "52px", maxWidth: "52px", maxHeight: "52px", height: "52px", backgroundColor: "rgb(13, 45, 107)", borderRadius: "14px" };
const s15 = { width: "28px", height: "28px", minWidth: "0px", minHeight: "0px", display: "block" };
const s16 = { fontSize: "30px", fontWeight: "700", lineHeight: "1.2", color: "rgb(13, 45, 107)", textWrapStyle: "pretty", minWidth: "0px", minHeight: "0px" };
const s17 = { display: "flex", flexDirection: "row", alignItems: "stretch", gap: "24px", minWidth: "0px", minHeight: "0px" };
const s18 = { display: "flex", flexDirection: "column", alignItems: "stretch", gap: "12px", minWidth: "0px", minHeight: "0px", flexGrow: "1", flexBasis: "0%" };
const s19 = { display: "flex", flexDirection: "row", alignItems: "center", gap: "12px", minWidth: "0px", minHeight: "0px" };
const s20 = { display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: "0px", minWidth: "72px", minHeight: "72px", maxWidth: "72px", maxHeight: "72px", height: "72px", backgroundColor: "rgb(13, 45, 107)", borderRadius: "36px" };
const s21 = { fontSize: "26px", fontWeight: "700", lineHeight: "1.4", color: "rgb(255, 255, 255)", textWrapStyle: "pretty", minWidth: "0px", minHeight: "0px" };
const s22 = { display: "flex", flexDirection: "column", alignItems: "stretch", gap: "0px", minWidth: "0px", minHeight: "3px", flexGrow: "1", flexBasis: "0%", maxHeight: "3px", height: "3px", backgroundColor: "rgb(201, 214, 234)" };
const s23 = { fontSize: "28px", fontWeight: "700", lineHeight: "1.4", color: "rgb(27, 36, 51)", textWrapStyle: "pretty", minWidth: "0px", minHeight: "0px" };
const s24 = { fontSize: "24px", fontWeight: "400", lineHeight: "1.35", color: "rgb(91, 102, 120)", textWrapStyle: "pretty", minWidth: "0px", minHeight: "0px" };
const s25 = { display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: "0px", minWidth: "72px", minHeight: "72px", maxWidth: "72px", maxHeight: "72px", height: "72px", backgroundColor: "rgb(61, 95, 176)", borderRadius: "36px" };
const s26 = { display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: "0px", minWidth: "72px", minHeight: "72px", maxWidth: "72px", maxHeight: "72px", height: "72px", backgroundColor: "rgb(26, 138, 128)", borderRadius: "36px" };
const s27 = { display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: "0px", minWidth: "72px", minHeight: "72px", maxWidth: "72px", maxHeight: "72px", height: "72px", backgroundColor: "rgb(46, 139, 71)", borderRadius: "36px" };
const s28 = { position: "absolute", left: "96px", width: "557px", top: "174px", height: "392px", boxSizing: "border-box" };
const s29 = { display: "flex", flexDirection: "column", alignItems: "stretch", gap: "20px", width: "100%", height: "100%", backgroundColor: "rgb(255, 255, 255)", padding: "32px 40px", borderWidth: "1px", borderStyle: "solid", borderColor: "rgb(225, 232, 242)", borderRadius: "28px", boxShadow: "rgba(13, 45, 107, 0.07) 0px 10px 30px 0px", boxSizing: "border-box" };
const s30 = { display: "flex", flexDirection: "row", alignItems: "center", gap: "20px", minWidth: "0px", minHeight: "0px" };
const s31 = { fontSize: "44px", fontWeight: "600", lineHeight: "1.4", color: "rgb(26, 138, 128)", textWrapStyle: "pretty", minWidth: "150px", minHeight: "0px", maxWidth: "150px" };
const s32 = { position: "absolute", left: "682px", width: "556px", top: "174px", height: "392px", boxSizing: "border-box" };
const s33 = { fontSize: "24px", fontWeight: "400", lineHeight: "1.35", color: "rgb(27, 36, 51)", textWrapStyle: "pretty", minWidth: "0px", minHeight: "0px" };
const s34 = { color: "rgb(13, 45, 107)", WebkitTextFillColor: "currentcolor" };
const s35 = { position: "absolute", left: "1267px", width: "557px", top: "174px", height: "392px", boxSizing: "border-box" };
const s36 = { fontSize: "44px", fontWeight: "600", lineHeight: "1.4", color: "rgb(61, 95, 176)", textWrapStyle: "pretty", minWidth: "150px", minHeight: "0px", maxWidth: "150px" };
const s37 = { position: "absolute", right: "96px", width: "120px", bottom: "48px", boxSizing: "border-box" };
const s38 = { fontSize: "24px", fontWeight: "700", lineHeight: "1.4", color: "rgb(13, 45, 107)", textWrapStyle: "pretty", textAlign: "right" };
const s39 = { position: "absolute", left: "96px", width: "1560px", bottom: "48px", boxSizing: "border-box" };
const s40 = { fontSize: "24px", fontWeight: "400", lineHeight: "1.4", color: "rgb(122, 133, 151)", textWrapStyle: "pretty" };

export default function Slide2() {
  return (
    <div className="slide" style={s1}>
      <Frame id="e0-1m1wqu3" style={s2}>
        <div style={s3} />
      </Frame>
      <Frame id="e1-1m1wqu3" style={s4}>
        <img alt={"NQAAE logotipi"} draggable={false} src={"/media/4134b3e80a2d.png"} style={s5} />
      </Frame>
      <Frame id="e2-1m1wqu3" style={s6}>
        <div style={s7} />
      </Frame>
      <Frame id="e3-1m1wqu3" style={s8}>
        <div style={s9}>
          <div className="t" role={"heading"} aria-level={"2"} style={s10}>
            {"ENAEE va EUR-ACE tizimi"}
          </div>
        </div>
      </Frame>
      <Frame id="e4-1m1wqu3" style={s11}>
        <div style={s12}>
          <div style={s13}>
            <div style={s14}>
              <svg viewBox={"0 0 100 100"} preserveAspectRatio={"xMidYMid meet"} style={s15}>
                <text className="ico" x={"50"} y={"54"} textAnchor={"middle"} dominantBaseline={"central"} fontSize={"90"} textRendering={"geometricPrecision"} fill={"#ffffff"}>
                  {"\uf107"}
                </text>
              </svg>
            </div>
            <div className="t" role={"heading"} aria-level={"3"} style={s16}>
              {"Belgi dasturga qanday yetib boradi"}
            </div>
          </div>
          <div style={s17}>
            <div style={s18}>
              <div style={s19}>
                <div style={s20}>
                  <div className="t" style={s21}>
                    {"01"}
                  </div>
                </div>
                <div className="flow-line flow-l1" style={s22} />
              </div>
              <div className="t" style={s23}>
                {"ENAEE"}
              </div>
              <div className="t" style={s24}>
                {"Agentlikni baholaydi, dasturni o'zi ko'rmaydi"}
              </div>
            </div>
            <div style={s18}>
              <div style={s19}>
                <div className="flow-node flow-n2" style={s25}>
                  <div className="t" style={s21}>
                    {"02"}
                  </div>
                </div>
                <div className="flow-line flow-l2" style={s22} />
              </div>
              <div className="t" style={s23}>
                {"Milliy agentlik"}
              </div>
              <div className="t" style={s24}>
                {"Dasturni EAFSG bo'yicha akkreditatsiya qiladi"}
              </div>
            </div>
            <div style={s18}>
              <div style={s19}>
                <div className="flow-node flow-n3" style={s26}>
                  <div className="t" style={s21}>
                    {"03"}
                  </div>
                </div>
                <div className="flow-line flow-l3" style={s22} />
              </div>
              <div className="t" style={s23}>
                {"Ekspertlar tashrifi"}
              </div>
              <div className="t" style={s24}>
                {"Kamida 3 ekspert, biri muhandis; kamida 2 kun"}
              </div>
            </div>
            <div style={s18}>
              <div style={s19}>
                <div className="flow-node flow-n4" style={s27}>
                  <div className="t" style={s21}>
                    {"04"}
                  </div>
                </div>
              </div>
              <div className="t" style={s23}>
                {"EUR-ACE® belgisi"}
              </div>
              <div className="t" style={s24}>
                {"Akkreditatsiya bilan birga, 6 yilgacha"}
              </div>
            </div>
          </div>
        </div>
      </Frame>
      <Frame id="e5-1m1wqu3" style={s28}>
        <div style={s29}>
          <div style={s13}>
            <div style={s14}>
              <svg viewBox={"0 0 100 100"} preserveAspectRatio={"xMidYMid meet"} style={s15}>
                <text className="ico" x={"50"} y={"54"} textAnchor={"middle"} dominantBaseline={"central"} fontSize={"90"} textRendering={"geometricPrecision"} fill={"#ffffff"}>
                  {"\uf15c"}
                </text>
              </svg>
            </div>
            <div className="t" role={"heading"} aria-level={"3"} style={s16}>
              {"ENAEE haqida"}
            </div>
          </div>
          <div style={s30}>
            <div className="t" style={s31}>
              {"2006"}
            </div>
            <div className="t" style={s24}>
              {"8-fevralda tuzilgan, qarorgohi Bryusselda"}
            </div>
          </div>
          <div style={s30}>
            <div className="t" style={s31}>
              {"29+9"}
            </div>
            <div className="t" style={s24}>
              {"to'liq va assotsiativ a'zo (05.2026)"}
            </div>
          </div>
          <div style={s30}>
            <div className="t" style={s31}>
              {"14"}
            </div>
            <div className="t" style={s24}>
              {"Yevropa assotsiatsiyasi asos solgan"}
            </div>
          </div>
        </div>
      </Frame>
      <Frame id="e6-1m1wqu3" style={s32}>
        <div style={s29}>
          <div style={s13}>
            <div style={s14}>
              <svg viewBox={"0 0 100 100"} preserveAspectRatio={"xMidYMid meet"} style={s15}>
                <text className="ico" x={"50"} y={"54"} textAnchor={"middle"} dominantBaseline={"central"} fontSize={"90"} textRendering={"geometricPrecision"} fill={"#ffffff"}>
                  {"\uf124"}
                </text>
              </svg>
            </div>
            <div className="t" role={"heading"} aria-level={"3"} style={s16}>
              {"Belgi kimga nima beradi"}
            </div>
          </div>
          <div className="t" style={s33}>
            <span style={s34}>
              <b>
                {"Bitiruvchiga:"}
              </b>
            </span>
            {" diplom Yevropada tan olinadi"}
          </div>
          <div className="t" style={s33}>
            <span style={s34}>
              <b>
                {"Universitetga:"}
              </b>
            </span>
            {" sifat xalqaro tasdiqlanadi"}
          </div>
          <div className="t" style={s33}>
            <span style={s34}>
              <b>
                {"Ish beruvchiga:"}
              </b>
            </span>
            {" ko'nikmalar kafolatlangan"}
          </div>
        </div>
      </Frame>
      <Frame id="e7-1m1wqu3" style={s35}>
        <div style={s29}>
          <div style={s13}>
            <div style={s14}>
              <svg viewBox={"0 0 100 100"} preserveAspectRatio={"xMidYMid meet"} style={s15}>
                <text className="ico" x={"50"} y={"54"} textAnchor={"middle"} dominantBaseline={"central"} fontSize={"90"} textRendering={"geometricPrecision"} fill={"#ffffff"}>
                  {"\uf199"}
                </text>
              </svg>
            </div>
            <div className="t" role={"heading"} aria-level={"3"} style={s16}>
              {"EAFSG talablari"}
            </div>
          </div>
          <div style={s30}>
            <InfoPop info={INFO_8}>
              <div className="t" style={s36}>
                {"8"}
              </div>
            </InfoPop>
            <div className="t" style={s24}>
              {"natija sohasi: bilimdan umrbod ta'limgacha"}
            </div>
          </div>
          <div style={s30}>
            <InfoPop info={INFO_5}>
              <div className="t" style={s36}>
                {"5"}
              </div>
            </InfoPop>
            <div className="t" style={s24}>
              {"dasturni boshqarish yo'nalishi"}
            </div>
          </div>
          <div style={s30}>
            <InfoPop info={INFO_180}>
              <div className="t" style={s36}>
                {"180"}
              </div>
            </InfoPop>
            <div className="t" style={s24}>
              {"ECTS, bakalavr uchun minimum"}
            </div>
          </div>
        </div>
      </Frame>
      <Frame id="e8-1m1wqu3" style={s37}>
        <div className="t" style={s38}>
          {"2 / 5"}
        </div>
      </Frame>
      <Frame id="e9-1m1wqu3" style={s39}>
        <div className="t" style={s40}>
          {"Manba: enaee.eu; EUR-ACE Framework Standards and Guidelines (EAFSG)"}
        </div>
      </Frame>
    </div>
  );
}

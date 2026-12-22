// QO'LDA QAYTA ISHLANGAN muqova: chizilgan manzara o'rniga haqiqiy fotosurat.
// Diqqat: tools/html2next.py qayta ishga tushirilsa bu fayl asl (chizilgan) ko'rinishga qaytadi.
// @ts-nocheck
import { Frame } from "@/components/Frame";
import { Leaves } from "@/components/Leaves";
const full = { position: "absolute", left: "0px", width: "1920px", top: "0px", height: "1080px", boxSizing: "border-box" };

const s1 = { width: "1920px", height: "1080px", position: "relative", background: "rgb(10, 28, 51)" };
// Muqovada overflow ochiq: surat va qatlamlar slayd chegarasidan chiqib, keng ekranning chetlarini ham to'ldiradi
// (ekran chetidan .deck-slide kesadi).
const s4 = { position: "absolute", left: "120px", width: "840px", top: "318px", boxSizing: "border-box" };
const s5 = { fontSize: "26px", fontWeight: "600", lineHeight: "1.4", color: "rgb(246, 207, 134)", textWrapStyle: "pretty", letterSpacing: "3px" };
const s6 = { position: "absolute", left: "116px", width: "840px", top: "362px", boxSizing: "border-box" };
const s7 = { fontSize: "84px", fontWeight: "800", lineHeight: "1.08", color: "rgb(255, 255, 255)", textWrapStyle: "pretty", letterSpacing: "-1px", textShadow: "rgba(8, 16, 36, 0.55) 0px 4px 24px" };
const s8 = { position: "absolute", left: "120px", width: "800px", top: "596px", boxSizing: "border-box" };
const s9 = { fontSize: "30px", fontWeight: "400", lineHeight: "1.3", color: "rgb(255, 255, 255)", textWrapStyle: "pretty", paddingLeft: "20px", borderWidth: "0px 0px 0px 6px", borderStyle: "solid", borderColor: "rgb(246, 207, 134)", textShadow: "rgba(8, 16, 36, 0.6) 0px 2px 12px", boxSizing: "border-box" };
const s10 = { position: "absolute", left: "120px", width: "760px", top: "968px", boxSizing: "border-box" };
const s11 = { fontSize: "26px", fontWeight: "600", lineHeight: "1.4", color: "rgb(255, 255, 255)", textWrapStyle: "pretty", textShadow: "rgba(8, 16, 36, 0.7) 0px 2px 12px" };

export default function Slide1() {
  return (
    <div className="slide" style={s1}>
      {/* Fotosurat: Galata minorasidan Istanbul panoramasi — Oltin Shox, Galata ko'prigi, paroxodlar,
          ufqda tarixiy yarimorol masjidlari. Ustiga oltin shom rangi beriladi (globals.css). */}
      <Frame id="e0-1ftwghs" style={full}>
        <img
          className="cover-photo"
          alt={"Istanbul panoramasi: Oltin Shox, Galata ko'prigi va ufqda Ayasofya, Sultonahmet va Sulaymoniya masjidlari"}
          draggable={false}
          src={"/media/istanbul-oltin-shox-panorama.jpg"}
        />
      </Frame>
      {/* Kuzgi nur, matn uchun qoraytirish, to'kilayotgan barglar va logotip. Surat muallifi "?" oynasida (Toolbar.tsx). */}
      <Frame id="e1-1ftwghs" style={full}>
        <div className="cover-autumn" />
        <div className="cover-shade" />
        <div className="cover-leaves">
          {/* Oltin Shox suvi slaydda y ≈ 580–760; o'ngdagi Galata ko'prigi ustiga barg qo'nmaydi. */}
          <Leaves
            count={30}
            nearCount={4}
            glints={false}
            water={{ top: 590, bottom: 760, blocked: [[1520, 600, 400, 170], [0, 560, 760, 220]] }}
          />
        </div>
        <img className="cover-logo" alt={"NQAAE logotipi"} draggable={false} src={"/media/4134b3e80a2d.png"} />
      </Frame>
      <Frame id="e2-1ftwghs" style={s4}>
        <div className="t" style={s5}>
          {"ISTANBUL · 26–27 NOYABR 2026"}
        </div>
      </Frame>
      <Frame id="e3-1ftwghs" style={s6}>
        <div className="t" role={"heading"} aria-level={"1"} style={s7}>
          {"ENAEE BOSH\nASSAMBLEYASI"}
        </div>
      </Frame>
      <Frame id="e4-1ftwghs" style={s8}>
        <div className="t" style={s9}>
          {"Safar maqsadi va NQAAE'ning a'zolik arizasi"}
        </div>
      </Frame>
      <Frame id="e5-1ftwghs" style={s10}>
        <div className="t" style={s11}>
          {"Jahongir Xasanov"}
        </div>
      </Frame>
    </div>
  );
}

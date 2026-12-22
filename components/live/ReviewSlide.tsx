"use client";

import { live, useLive } from "@/lib/live";
import type { QaResult } from "@/lib/live";
import { REVIEW_ID, reviewList, splitTag } from "@/slides/review";

const shortUrl = (u: string) => u.replace(/^https?:\/\//, "");

/** Izoh slaydi: keyingi slaydlar agentlik nomidan ko'rsatiladi; xodimlar telefondan slayd tanlab taklif yozadi. */
export function ReviewSlide() {
  const s = useLive();
  const list = reviewList();
  const all = ((s.results[REVIEW_ID] as QaResult | undefined)?.questions ?? []).map((q) => ({ ...q, ...splitTag(q.text) }));
  const count = (key: string) => all.filter((q) => q.key === key).length;
  const recent = [...all].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3);
  const numberOf = (key: string | null) => {
    const it = list.find((x) => x.key === key);
    return it ? `${it.index + 1}-slayd` : "Umumiy";
  };
  return (
    <div className="slide live-slide rv-slide">
      <div className="ls-topbar" />
      <img className="ls-logo" alt="NQAAE logotipi" draggable={false} src="/media/4134b3e80a2d.png" />
      <div className="ls-kicker">KEYINGI QISM · TAKLIFLAR</div>
      <div className="t rv-title" role="heading" aria-level={2}>
        Keyingi slaydlar Istanbulda agentlik nomidan ko&apos;rsatiladi
      </div>

      <div className="rv-left">
        <div className="t rv-note">
          Bu ENAEE Bosh Assambleyasi uchun tayyorlangan inglizcha taqdimot. Har bir slaydni ko&apos;rib chiqing va taklifingizni yozing: nimani qo&apos;shish, tuzatish yoki olib tashlash kerak.
        </div>
        <ol className="rv-steps">
          <li>
            <b>1</b>
            <span className="t">Iltimos, telefoningizda QR kod orqali kiring</span>
          </li>
          <li>
            <b>2</b>
            <span className="t">Marhamat, slaydlarni o&apos;zingiz varaqlab ko&apos;ring: ma&apos;ruzachini kutish shart emas</span>
          </li>
          <li>
            <b>3</b>
            <span className="t">Har bir slayd bo&apos;yicha taklifingizni yozib yuborsangiz, minnatdor bo&apos;lamiz</span>
          </li>
        </ol>
        <div className="rv-recent">
          <div className="rv-h">So&apos;nggi takliflar</div>
          {recent.length === 0 ? (
            <div className="rv-empty">Takliflar shu yerda paydo bo&apos;ladi…</div>
          ) : (
            recent.map((q) => (
              <div key={q.id} className="rv-item">
                <span className="rv-item-no">{numberOf(q.key)}</span>
                <span className="rv-item-text">{q.text}</span>
                {s.presenter && (
                  <button type="button" className="rv-hide" onClick={() => void live.hide(q.id)}>
                    Yashirish
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="rv-right">
        <div className="rv-h">Slaydlar va takliflar soni</div>
        {list.map((it) => {
          const n = count(it.key);
          return (
            <div key={it.key} className="rv-row">
              <span className="rv-row-no">{it.index + 1}</span>
              <span className="rv-row-label">{it.label}</span>
              <span className="rv-row-n" data-zero={n === 0 ? "" : undefined}>
                {n}
              </span>
            </div>
          );
        })}
      </div>

      <div className="ls-foot">
        <span className="ls-live" data-status={s.status}>
          {s.status === "online" ? "● JONLI" : s.status === "connecting" ? "○ ulanmoqda" : "○ aloqa yo'q"}
        </span>
        <span>{s.participants} ishtirokchi</span>
        <span>{all.length} taklif</span>
        {s.closed.has(REVIEW_ID) && <span className="ls-closed">Taklif qabul qilish yopilgan</span>}
      </div>
      <div className="ls-join">
        <div className="ls-join-text">
          <div className="ls-join-label">Telefoningizdan qatnashing</div>
          <div className="ls-join-url">{shortUrl(s.joinUrl)}</div>
        </div>
        <img className="ls-join-qr" alt="Qatnashish uchun QR kod" draggable={false} src="/api/join-qr.png" />
      </div>
    </div>
  );
}

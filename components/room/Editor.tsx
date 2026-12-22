"use client";

import "@/app/room.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, KINDS, api, errorText, getKey, imageUrl, isInteractive, kindLabel } from "@/lib/room";
import type { Kind, RoomSlide, SlideData } from "@/lib/room";
import { filesToImages } from "@/lib/roomUpload";
import { KeyGate } from "./Dashboard";
import { SlideStage } from "./SlideStage";

type DeckFull = { id: string; title: string; code: string; joinUrl: string; anonymous?: boolean; slides: RoomSlide[] };

const blank = (kind: Kind): SlideData => {
  switch (kind) {
    case "poll":
      return { title: "", options: ["", ""] };
    case "quiz":
      return { title: "", options: ["", "", ""], correct: 0 };
    case "scale":
      return { title: "", labels: ["Past", "Yuqori"] };
    case "split":
      return { title: "", options: ["", "", "", ""] };
    case "wordcloud":
      return { title: "", maxWords: 3 };
    default:
      return { title: "" };
  }
};

export function Editor({ id }: { id: string }) {
  const [deck, setDeck] = useState<DeckFull | null>(null);
  const [sel, setSel] = useState(0);
  const [needKey, setNeedKey] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [saved, setSaved] = useState(true);
  const [menu, setMenu] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  // «Qayta ko'rish» bosilganda ko'rinish qayta chiziladi va animatsiya boshidan o'ynaydi.
  const [replay, setReplay] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLInputElement>(null);
  const timers = useRef(new Map<number, number>());
  const titleTimer = useRef(0);

  const load = useCallback(async () => {
    if (!getKey()) return setNeedKey(true);
    try {
      setDeck(await api<DeckFull>(`/${id}`));
      setNeedKey(false);
      setError(null);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) { setNeedKey(true); return setError(null); }
      setError(e instanceof ApiError && e.status === 404 ? "Bunday taqdimot yo'q." : errorText(e));
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const fail = (e: unknown) => setError(e instanceof Error && !(e instanceof ApiError) && e.message ? e.message : errorText(e));
  const slide = deck?.slides[sel] ?? null;

  /** Slayd mazmunini o'zgartiradi va biroz kutib serverga saqlaydi. */
  const change = (patch: Partial<SlideData>) => {
    if (!deck || !slide) return;
    const next: RoomSlide = { ...slide, data: { ...slide.data, ...patch } };
    setDeck({ ...deck, slides: deck.slides.map((s) => (s.id === slide.id ? next : s)) });
    setSaved(false);
    window.clearTimeout(timers.current.get(slide.id));
    timers.current.set(
      slide.id,
      window.setTimeout(() => {
        timers.current.delete(slide.id);
        api(`/${id}/slides/${next.id}`, { method: "PUT", body: { data: next.data } })
          .then(() => timers.current.size === 0 && setSaved(true))
          .catch(fail);
      }, 500),
    );
  };

  const rename = (title: string) => {
    if (!deck) return;
    setDeck({ ...deck, title });
    setSaved(false);
    window.clearTimeout(titleTimer.current);
    titleTimer.current = window.setTimeout(() => {
      api(`/${id}`, { method: "PUT", body: { title } }).then(() => setSaved(true)).catch(fail);
    }, 500);
  };

  const insertAt = () => (deck && deck.slides.length ? sel + 1 : 0);

  const add = async (kind: Kind) => {
    if (!deck) return;
    try {
      const pos = insertAt();
      const added = await api<RoomSlide[]>(`/${id}/slides`, { method: "POST", body: { slides: [{ kind, data: blank(kind), pos }] } });
      const slides = [...deck.slides];
      slides.splice(pos, 0, ...added);
      setDeck({ ...deck, slides });
      setSel(pos);
    } catch (e) {
      fail(e);
    }
  };

  const upload = async (files: File[]) => {
    if (!deck || files.length === 0) return;
    setError(null);
    try {
      const ids = await filesToImages(id, files, setProgress);
      if (ids.length === 0) return;
      setProgress("Slaydlar qo'shilmoqda…");
      const pos = insertAt();
      const added = await api<RoomSlide[]>(`/${id}/slides`, {
        method: "POST",
        body: { slides: ids.map((image, i) => ({ kind: "image", data: { image }, pos: i === 0 ? pos : undefined })) },
      });
      const slides = [...deck.slides];
      slides.splice(pos, 0, ...added);
      setDeck({ ...deck, slides });
      setSel(pos);
    } catch (e) {
      fail(e);
    } finally {
      setProgress(null);
    }
  };

  const setImage = async (file: File) => {
    try {
      setProgress("Rasm yuklanmoqda…");
      const [image] = await filesToImages(id, [file], setProgress);
      // Yangi rasmda eski animatsiya qismlari mos kelmaydi.
      if (image) change({ image, anim: null });
    } catch (e) {
      fail(e);
    } finally {
      setProgress(null);
    }
  };

  const remove = async (s: RoomSlide) => {
    if (!deck) return;
    const n = deck.slides.indexOf(s) + 1;
    if (!window.confirm(isInteractive(s.kind) ? `${n}-slayd unga berilgan javoblar bilan birga o'chirilsinmi?` : `${n}-slayd o'chirilsinmi?`)) return;
    try {
      await api(`/${id}/slides/${s.id}`, { method: "DELETE" });
      const slides = deck.slides.filter((x) => x.id !== s.id);
      setDeck({ ...deck, slides });
      setSel((i) => Math.max(0, Math.min(i, slides.length - 1)));
    } catch (e) {
      fail(e);
    }
  };

  /** Slaydni ro'yxatda boshqa o'ringa ko'chiradi (tugma yoki sudrash bilan). */
  const moveTo = async (index: number, to: number) => {
    if (!deck) return;
    if (to < 0 || to >= deck.slides.length || to === index) return;
    const slides = [...deck.slides];
    const [item] = slides.splice(index, 1);
    slides.splice(to, 0, item);
    const selectedId = deck.slides[sel]?.id;
    setDeck({ ...deck, slides });
    setSel(Math.max(0, slides.findIndex((s) => s.id === selectedId)));
    try {
      await api(`/${id}/order`, { method: "PUT", body: slides.map((s) => s.id) });
    } catch (e) {
      fail(e);
    }
  };

  if (needKey) {
    return (
      <div className="rm-page">
        <div className="rm-top"><a href="/admin">← Taqdimotlar</a></div>
        <KeyGate error={error} onDone={() => void load()} />
      </div>
    );
  }
  if (!deck) {
    return (
      <div className="rm-page">
        <div className="rm-top"><a href="/admin">← Taqdimotlar</a></div>
        <div className="rm-wrap">{error ? <div className="rm-err">{error}</div> : <div className="rm-note">Yuklanmoqda…</div>}</div>
      </div>
    );
  }

  const d = slide?.data ?? {};
  const options = d.options ?? [];
  return (
    <div className="rm-page">
      <div className="rm-top">
        <a href="/admin">← Taqdimotlar</a>
        <input className="rm-input" style={{ maxWidth: 420, fontWeight: 700 }} value={deck.title} maxLength={200} onChange={(e) => rename(e.target.value)} aria-label="Taqdimot nomi" />
        <span className="rm-note" style={{ color: "#cfe0ff" }}>{saved ? "Saqlangan" : "Saqlanmoqda…"}</span>
        <label className="rm-anon" title="F.I.Sh. so'ralmaydi; har kim havola orqali savollarni o'zi o'tadi">
          <input type="checkbox" checked={!!deck.anonymous} onChange={(e) => {
            const anonymous = e.target.checked;
            setDeck({ ...deck, anonymous });
            api(`/${id}`, { method: "PUT", body: { anonymous } }).catch(fail);
          }} /> Anonim so&apos;rovnoma
        </label>
        <span className="rm-grow" />
        <span>Kod: <span className="rm-code">{deck.code}</span></span>
        <a className="rm-btn rm-btn-sm" href={`/api/decks/${id}/export.csv?key=${encodeURIComponent(getKey() ?? "")}`}>Natijalar (Excel)</a>
        <a className="rm-btn rm-btn-sm rm-btn-main" href={`/p/${id}`} target="_blank" rel="noreferrer">Ko&apos;rsatish</a>
      </div>

      <div className="rm-editor">
        <div className="rm-side">
          <div className="rm-side-head">
            <button className="rm-btn rm-btn-main" type="button" style={{ width: "100%" }} onClick={() => setMenu((m) => !m)} aria-expanded={menu}>
              + Slayd qo&apos;shish
            </button>
            {menu ? (
              <>
                <div className="rm-menu-back" onClick={() => setMenu(false)} />
                <div className="rm-menu" role="menu">
                  <button type="button" role="menuitem" onClick={() => { setMenu(false); fileRef.current?.click(); }}>
                    <b>⬆ Fayldan</b><span>PowerPoint, PDF yoki rasm</span>
                  </button>
                  {KINDS.map((k) => (
                    <button type="button" role="menuitem" key={k.kind} onClick={() => { setMenu(false); void add(k.kind); }}>
                      <b>{k.label}</b><span>{k.hint}</span>
                    </button>
                  ))}
                </div>
              </>
            ) : null}
            <div className="rm-note" style={{ marginTop: 6 }}>
              {deck.slides.length} ta slayd{deck.slides.length > 1 ? " · sudrab joyini almashtiring" : ""}
            </div>
          </div>
        <div className="rm-list">
          {deck.slides.map((s, i) => (
            <div
              className="rm-thumb"
              key={s.id}
              data-on={i === sel ? "" : undefined}
              data-drag={drag === i ? "" : undefined}
              data-over={over === i && drag !== null && drag !== i ? (drag < i ? "after" : "before") : undefined}
              onClick={() => setSel(i)}
              draggable
              onDragStart={(e) => { setDrag(i); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(i)); }}
              onDragOver={(e) => { if (drag === null) return; e.preventDefault(); e.dataTransfer.dropEffect = "move"; if (over !== i) setOver(i); }}
              onDrop={(e) => { e.preventDefault(); const from = drag; setDrag(null); setOver(null); if (from !== null) void moveTo(from, i); }}
              onDragEnd={() => { setDrag(null); setOver(null); }}
            >
              <div className="rm-thumb-n">{i + 1}</div>
              <div>
                <div className="rm-thumb-box"><SlideStage slide={s} still /></div>
                <div className="rm-thumb-kind">
                  <span>{kindLabel(s.kind)}</span>
                  <span className="rm-thumb-tools" onClick={(e) => e.stopPropagation()}>
                    <button type="button" title="Yuqoriga" onClick={() => void moveTo(i, i - 1)} disabled={i === 0}>▲</button>
                    <button type="button" title="Pastga" onClick={() => void moveTo(i, i + 1)} disabled={i === deck.slides.length - 1}>▼</button>
                    <button type="button" className="rm-del" title="Slaydni o'chirish" onClick={() => void remove(s)}>🗑</button>
                  </span>
                </div>
              </div>
            </div>
          ))}
          {deck.slides.length === 0 ? <div className="rm-note">Slaydlar shu yerda turadi.</div> : null}
        </div>
        </div>

        <div>
          <div className="rm-add">
            <button className="rm-btn rm-btn-main" type="button" onClick={() => fileRef.current?.click()}>⬆ Fayl yuklash (PDF, PPTX, rasm)</button>
            {KINDS.map((k) => (
              <button className="rm-btn" type="button" key={k.kind} title={k.hint} onClick={() => void add(k.kind)}>+ {k.label}</button>
            ))}
            <input ref={fileRef} type="file" hidden multiple accept=".pdf,.pptx,image/*"
              onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; void upload(f); }} />
            <input ref={imgRef} type="file" hidden accept="image/*"
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void setImage(f); }} />
          </div>
          {error ? <div className="rm-err" onClick={() => setError(null)}>{error}</div> : null}

          {slide ? (
            <>
              <div className="rm-preview">
                <SlideStage key={replay} slide={slide} join={isInteractive(slide.kind) ? { url: deck.joinUrl, code: deck.code, participants: 0 } : null} />
              </div>
              <div className="rm-form">
                {slide.kind === "image" ? (
                  <div className="rm-note" style={{ marginTop: 12 }}>
                    Bu slayd yuklangan rasm. Boshqa rasm qo&apos;yish uchun: <button className="rm-btn rm-btn-sm" type="button" onClick={() => imgRef.current?.click()}>Rasmni almashtirish</button>
                    {d.anim?.parts?.length ? (
                      <div style={{ marginTop: 10 }}>
                        Animatsiya bor: qismlar navbat bilan chiqadi.{" "}
                        <button className="rm-btn rm-btn-sm" type="button" onClick={() => setReplay((n) => n + 1)}>▶ Qayta ko&apos;rish</button>{" "}
                        <button className="rm-btn rm-btn-sm" type="button" onClick={() => { if (window.confirm("Bu slayd animatsiyasi olib tashlansinmi?")) change({ anim: null }); }}>Animatsiyani olib tashlash</button>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <>
                    <label className="rm-label" htmlFor="rm-title">{isInteractive(slide.kind) ? "Savol" : "Sarlavha"}</label>
                    <input id="rm-title" className="rm-input" value={d.title ?? ""} maxLength={300} onChange={(e) => change({ title: e.target.value })} />
                  </>
                )}

                {slide.kind === "poll" || slide.kind === "quiz" || slide.kind === "split" ? (
                  <>
                    <label className="rm-label" htmlFor="rm-theme">Dizayn</label>
                    <select id="rm-theme" className="rm-input" style={{ maxWidth: 340 }} value={d.theme ?? ""} onChange={(e) => change({ theme: e.target.value || null })}>
                      <option value="">Oddiy (och fon, ustunlar)</option>
                      <option value="navy">To&apos;q ko&apos;k (kartochkalar)</option>
                    </select>
                    {d.theme === "navy" ? (
                      <>
                        <div className="rm-note">Savoldagi *yulduzchalar* orasidagi so&apos;zlar rang bilan ajratiladi.</div>
                        {slide.kind !== "split" ? (
                          <>
                            <label className="rm-label" htmlFor="rm-kicker">Yuqoridagi kichik yozuv</label>
                            <input id="rm-kicker" className="rm-input" value={d.kicker ?? ""} maxLength={120} onChange={(e) => change({ kicker: e.target.value })} />
                          </>
                        ) : null}
                        <label className="rm-label">{slide.kind === "split" ? "Katta yozuv (masalan: 5 mln)" : "Katta yozuvlar (ixtiyoriy, masalan: RANKING va RATING)"}</label>
                        <div className="rm-row">
                          <input className="rm-input" style={{ flex: 1, minWidth: 140 }} value={d.banner?.[0] ?? ""} maxLength={40} aria-label="1-katta yozuv"
                            onChange={(e) => change({ banner: slide.kind === "split" ? [e.target.value] : [e.target.value, d.banner?.[1] ?? ""] })} />
                          {slide.kind !== "split" ? (
                            <input className="rm-input" style={{ flex: 1, minWidth: 140 }} value={d.banner?.[1] ?? ""} maxLength={40} aria-label="2-katta yozuv"
                              onChange={(e) => change({ banner: [d.banner?.[0] ?? "", e.target.value] })} />
                          ) : null}
                        </div>
                        {slide.kind === "split" ? (
                          <>
                            <label className="rm-label" htmlFor="rm-hero">Katta yozuv yonidagi izoh (birinchi satr qalin chiqadi)</label>
                            <textarea id="rm-hero" className="rm-area" style={{ minHeight: 84 }} value={d.body ?? ""} maxLength={400} onChange={(e) => change({ body: e.target.value })} />
                          </>
                        ) : null}
                      </>
                    ) : null}
                  </>
                ) : null}

                {slide.kind === "text" ? (
                  <>
                    <label className="rm-label" htmlFor="rm-body">Matn</label>
                    <textarea id="rm-body" className="rm-area" value={d.body ?? ""} maxLength={4000} onChange={(e) => change({ body: e.target.value })} />
                    <div className="rm-note">Ro&apos;yxat uchun satrni «- » bilan boshlang.</div>
                    <label className="rm-label" htmlFor="rm-join">Boshqa (anonim) so&apos;rovnoma kodi — slaydda QR va telefonda havola chiqadi</label>
                    <input id="rm-join" className="rm-input rm-code" style={{ maxWidth: 200 }} inputMode="numeric" maxLength={6} placeholder="masalan 123456" value={d.join ?? ""}
                      onChange={(e) => change({ join: e.target.value.replace(/\D/g, "") })} />
                    <div className="rm-row" style={{ marginTop: 12 }}>
                      <button className="rm-btn rm-btn-sm" type="button" onClick={() => imgRef.current?.click()}>{d.image ? "Rasmni almashtirish" : "Rasm qo'shish"}</button>
                      {d.image ? (
                        <>
                          <img src={imageUrl(d.image)} alt="" style={{ height: 44, borderRadius: 6 }} />
                          <button className="rm-btn rm-btn-sm rm-btn-danger" type="button" onClick={() => change({ image: null })}>Rasmni olib tashlash</button>
                        </>
                      ) : null}
                    </div>
                  </>
                ) : null}

                {slide.kind === "poll" || slide.kind === "quiz" || slide.kind === "split" ? (
                  <>
                    <label className="rm-label">{slide.kind === "quiz" ? "Variantlar (to'g'ri javobni belgilang)" : slide.kind === "split" ? "Yo'nalishlar (ishtirokchi 100% ni shular orasida bo'ladi)" : "Variantlar"}</label>
                    {options.map((o, i) => (
                      <div className="rm-opt" key={i}>
                        {slide.kind === "quiz" ? (
                          <input type="radio" name="rm-correct" checked={d.correct === i} onChange={() => change({ correct: i })} title="To'g'ri javob" />
                        ) : null}
                        <input className="rm-input" value={o} maxLength={200} placeholder={slide.kind === "split" ? `${i + 1}-yo'nalish` : `${i + 1}-variant`}
                          onChange={(e) => change({ options: options.map((x, j) => (j === i ? e.target.value : x)) })} />
                        <button className="rm-btn rm-btn-sm" type="button" title="Variantni o'chirish" disabled={options.length <= 2}
                          onClick={() => change({
                            options: options.filter((_, j) => j !== i),
                            icons: d.icons ? d.icons.filter((_, j) => j !== i) : d.icons,
                            correct: d.correct == null ? d.correct : d.correct === i ? 0 : d.correct > i ? d.correct - 1 : d.correct,
                          })}>✕</button>
                      </div>
                    ))}
                    <button className="rm-btn rm-btn-sm" type="button" disabled={options.length >= (slide.kind === "split" ? 12 : 8)} onClick={() => change({ options: [...options, ""] })}>{slide.kind === "split" ? "+ Yo'nalish" : "+ Variant"}</button>
                    <div className="rm-note" style={{ marginTop: 8 }}>Javoblar kela boshlagach variantlar tartibini o&apos;zgartirmang: ovozlar variant raqamiga bog&apos;langan.</div>
                  </>
                ) : null}

                {slide.kind === "scale" ? (
                  <div className="rm-row">
                    <div style={{ flex: 1, minWidth: 180 }}>
                      <label className="rm-label" htmlFor="rm-l0">1 nimani anglatadi</label>
                      <input id="rm-l0" className="rm-input" value={d.labels?.[0] ?? ""} maxLength={60} onChange={(e) => change({ labels: [e.target.value, d.labels?.[1] ?? ""] })} />
                    </div>
                    <div style={{ flex: 1, minWidth: 180 }}>
                      <label className="rm-label" htmlFor="rm-l1">5 nimani anglatadi</label>
                      <input id="rm-l1" className="rm-input" value={d.labels?.[1] ?? ""} maxLength={60} onChange={(e) => change({ labels: [d.labels?.[0] ?? "", e.target.value] })} />
                    </div>
                  </div>
                ) : null}

                {slide.kind === "wordcloud" ? (
                  <>
                    <label className="rm-label" htmlFor="rm-mw">Har bir ishtirokchi nechta so&apos;z yubora oladi</label>
                    <select id="rm-mw" className="rm-input" style={{ maxWidth: 120 }} value={d.maxWords ?? 3} onChange={(e) => change({ maxWords: Number(e.target.value) })}>
                      {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </>
                ) : null}

                {slide.kind === "qa" ? <div className="rm-note" style={{ marginTop: 10 }}>Ishtirokchilar savol yozadi va bir-birining savoliga ovoz beradi. Ko&apos;p ovoz olgan savol tepada turadi.</div> : null}
                {slide.kind === "open" ? <div className="rm-note" style={{ marginTop: 10 }}>Ishtirokchilar erkin matn yozadi (har biri 3 tagacha). Javoblar ekranda kartochka bo&apos;lib chiqadi.</div> : null}
              </div>
            </>
          ) : (
            <div className="rm-card rm-note">Birinchi slaydni qo&apos;shing: tayyor taqdimotni fayl qilib yuklang yoki yuqoridagi tugmalardan slayd turini tanlang.</div>
          )}
        </div>
      </div>
      {progress ? <div className="rm-progress">{progress}</div> : null}
    </div>
  );
}

"use client";

import "@/app/room.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, adminName, api, errorText, getKey, login, setKey } from "@/lib/room";
import { filesToImages } from "@/lib/roomUpload";

type DeckRow = { id: string; title: string; code: string; updatedAt: string; slides: number };

/** Admin kirish oynasi: login va parol serverda tekshiriladi. */
export function KeyGate({ onDone, error }: { onDone: () => void; error?: string | null }) {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const shown = err ?? error;
  return (
    <div className="rm-wrap" style={{ maxWidth: 420 }}>
      <form
        className="rm-card"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim() || !password) return setErr("Login va parolni kiriting.");
          setBusy(true);
          setErr(null);
          try {
            await login(name.trim(), password);
            onDone();
          } catch (x) {
            setErr(errorText(x));
          } finally {
            setBusy(false);
          }
        }}
      >
        <h2 style={{ margin: "0 0 6px", color: "#0d2d6b" }}>Boshqaruvga kirish</h2>
        <div className="rm-note">Taqdimotlarni yaratish va o&apos;tkazish uchun tizimga kiring.</div>
        {shown ? <div className="rm-err">{shown}</div> : null}
        <label className="rm-label" htmlFor="rm-login">Login</label>
        <input id="rm-login" className="rm-input" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        <label className="rm-label" htmlFor="rm-pass">Parol</label>
        <input id="rm-pass" className="rm-input" name="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <div style={{ marginTop: 14 }}>
          <button className="rm-btn rm-btn-main" type="submit" disabled={busy}>{busy ? "Tekshirilmoqda…" : "Kirish"}</button>
        </div>
      </form>
    </div>
  );
}
export function Dashboard() {
  const [decks, setDecks] = useState<DeckRow[] | null>(null);
  const [needKey, setNeedKey] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    if (!getKey()) {
      setNeedKey(true);
      return;
    }
    try {
      setDecks(await api<DeckRow[]>(""));
      setNeedKey(false);
      setError(null);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        setNeedKey(true);
        setKey(null);
        setError("Qayta kiring: parol o'zgargan yoki juda ko'p xato urinish bo'lgan.");
      } else setError(errorText(e));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setBusy(true);
    try {
      const d = await api<{ id: string }>("", { method: "POST", body: { title: "Yangi taqdimot" } });
      window.location.href = `/admin/${d.id}`;
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  /** Fayldan (PowerPoint, PDF, rasm) yangi taqdimot yaratadi va muharrirni ochadi. */
  const upload = async (files: File[]) => {
    if (files.length === 0) return;
    setBusy(true);
    setError(null);
    let id: string | null = null;
    try {
      const title = files[0].name.replace(/\.[^.]+$/, "").slice(0, 200) || "Yangi taqdimot";
      setProgress("Taqdimot yaratilmoqda…");
      id = (await api<{ id: string }>("", { method: "POST", body: { title } })).id;
      const ids = await filesToImages(id, files, setProgress);
      if (ids.length === 0) throw new Error("Fayldan slayd olinmadi.");
      setProgress("Slaydlar qo'shilmoqda…");
      await api(`/${id}/slides`, { method: "POST", body: { slides: ids.map((image) => ({ kind: "image", data: { image } })) } });
      window.location.href = `/admin/${id}`;
    } catch (e) {
      // Yarim yuklangan bo'sh taqdimot qolib ketmasin.
      if (id) await api(`/${id}`, { method: "DELETE" }).catch(() => {});
      setError(e instanceof Error && !(e instanceof ApiError) && e.message ? e.message : errorText(e));
      setProgress(null);
      setBusy(false);
      void load();
    }
  };

  const remove = async (d: DeckRow) => {
    if (!window.confirm(`"${d.title}" taqdimoti barcha slaydlari va javoblari bilan o'chirilsinmi? Qaytarib bo'lmaydi.`)) return;
    try {
      await api(`/${d.id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <div className="rm-page">
      <div className="rm-top">
        <h1>Taqdimotlar</h1>
        <span className="rm-grow" />
        {!needKey ? <span>👤 {adminName()}</span> : null}
        {!needKey ? (
          <button className="rm-btn rm-btn-sm" type="button" onClick={() => { setKey(null); setDecks(null); setNeedKey(true); }}>
            Chiqish
          </button>
        ) : null}
      </div>
      {needKey ? (
        <KeyGate error={error} onDone={() => void load()} />
      ) : (
        <div className="rm-wrap">
          <div className="rm-row">
            <button className="rm-btn rm-btn-main" type="button" onClick={() => fileRef.current?.click()} disabled={busy}>⬆ PowerPoint yuklash</button>
            <button className="rm-btn" type="button" onClick={create} disabled={busy}>+ Bo&apos;sh taqdimot</button>
            <input ref={fileRef} type="file" hidden multiple accept=".pptx,.pdf,image/*"
              onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; void upload(f); }} />
            <span className="rm-note">PowerPoint (.pptx), PDF yoki rasm yuklang — har sahifa slayd bo&apos;ladi. Keyin orasiga so&apos;rovnoma va savollar qo&apos;shasiz.</span>
          </div>
          {error ? <div className="rm-err">{error}</div> : null}
          {progress ? <div className="rm-progress">{progress}</div> : null}
          <div className="rm-decks">
            {decks === null ? <div className="rm-note">Yuklanmoqda…</div> : null}
            {decks?.length === 0 ? <div className="rm-card rm-note">Hali taqdimot yo&apos;q. PowerPoint faylingizni yuklang yoki bo&apos;sh taqdimot oching.</div> : null}
            {decks?.map((d) => (
              <div className="rm-card rm-deck" key={d.id}>
                <div style={{ flex: 1, minWidth: 220 }}>
                  <a className="rm-deck-title" href={`/admin/${d.id}`}>{d.title}</a>
                  <div className="rm-deck-meta">
                    {d.slides} ta slayd · kod <span className="rm-code">{d.code}</span> · {new Date(d.updatedAt).toLocaleString("uz-UZ", { dateStyle: "short", timeStyle: "short" })}
                  </div>
                </div>
                <a className="rm-btn" href={`/admin/${d.id}`}>Tahrirlash</a>
                <a className="rm-btn rm-btn-main" href={`/p/${d.id}`} target="_blank" rel="noreferrer">Ko&apos;rsatish</a>
                <button className="rm-btn rm-btn-danger" type="button" onClick={() => void remove(d)}>O&apos;chirish</button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

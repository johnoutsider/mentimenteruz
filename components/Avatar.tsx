"use client";

import { useRef, useState } from "react";
import { live, useLive } from "@/lib/live";

const SIZE = 480;

/** Suratni kvadrat qilib kesadi (yuz odatda tepada — tepadan 20% siljitib) va JPEG ga o'giradi. */
async function toSquareJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - side) / 2;
  const sy = (bitmap.height - side) * 0.2;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.min(SIZE, side);
  canvas.getContext("2d")!.drawImage(bitmap, sx, sy, side, side, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Suratni o'qib bo'lmadi."))), "image/jpeg", 0.88),
  );
}

/**
 * Shaxs portreti. Surat yuklanmagan bo'lsa — ism bosh harflari.
 * Tahrirlash rejimida bosilsa, kompyuterdan surat tanlanadi; surat bazaga saqlanadi va barcha ekranlarda ko'rinadi.
 */
export function Avatar({ slot, initials, size = 112, name, photo }: { slot: string; initials: string; size?: number; name: string; photo?: string }) {
  const s = useLive();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const version = s.photos[slot];
  // Bazaga yuklangan surat bo'lmasa — loyihadagi statik surat (photo), u ham bo'lmasa — bosh harflar.
  const src = version ? `/api/photo/${slot}?v=${version}` : photo;
  const editable = s.editing && s.presenter;

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      await live.setPhoto(slot, await toSquareJpeg(file));
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "Suratni saqlab bo'lmadi.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const face = src ? (
    <img className="av-img" src={src} alt={name} draggable={false} />
  ) : (
    <span className="av-initials" style={{ fontSize: Math.round(size * 0.34) }}>
      {initials}
    </span>
  );

  if (!editable) {
    return (
      <span className="av" style={{ width: size, height: size }} data-photo={src ? "" : undefined}>
        {face}
      </span>
    );
  }
  return (
    <span className="av-wrap" style={{ width: size, height: size }}>
      <button
        type="button"
        className="av av-edit"
        style={{ width: size, height: size }}
        data-photo={src ? "" : undefined}
        data-busy={busy ? "" : undefined}
        title={`${name}: surat tanlash`}
        aria-label={`${name}: surat tanlash`}
        onClick={() => input.current?.click()}
      >
        {face}
        <span className="av-hint">{busy ? "…" : src ? "Almashtirish" : "+ Surat"}</span>
      </button>
      {version && !busy ? (
        <button
          type="button"
          className="av-remove"
          title="Suratni olib tashlash"
          aria-label={`${name}: suratni olib tashlash`}
          onClick={() => void live.setPhoto(slot, null).catch(() => {})}
        >
          ×
        </button>
      ) : null}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => void pick(e.target.files?.[0])} />
    </span>
  );
}

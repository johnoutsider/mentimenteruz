"use client";

import { api } from "@/lib/room";

/* Fayllarni slayd rasmlariga aylantirish: rasm → kichraytirish, PDF → har sahifa rasm, PPTX → serverda PDF → sahifalar. */

const WIDTH = 1920;

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Rasmni saqlab bo'lmadi."))), "image/jpeg", 0.88));
}

async function imageToBlob(file: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, WIDTH / bmp.width, 1440 / bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return toBlob(canvas);
}

async function pdfToBlobs(data: ArrayBuffer, onPage: (done: number, total: number) => void): Promise<Blob[]> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const doc = await pdfjs.getDocument({ data }).promise;
  const out: Blob[] = [];
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: WIDTH / base.width });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport }).promise;
      out.push(await toBlob(canvas));
      page.cleanup();
      onPage(n, doc.numPages);
    }
  } finally {
    await doc.destroy();
  }
  return out;
}

/** Fayllarni yuklaydi va har sahifa/rasm uchun rasm identifikatorini qaytaradi (tartib saqlanadi). */
export async function filesToImages(deckId: string, files: File[], progress: (text: string) => void): Promise<string[]> {
  const ids: string[] = [];
  for (const file of files) {
    const name = file.name.toLowerCase();
    let blobs: Blob[];
    if (name.endsWith(".pdf") || file.type === "application/pdf") {
      progress(`${file.name}: sahifalar o'qilmoqda…`);
      blobs = await pdfToBlobs(await file.arrayBuffer(), (d, t) => progress(`${file.name}: ${d} / ${t} sahifa`));
    } else if (name.endsWith(".pptx")) {
      progress(`${file.name}: PowerPoint fayli o'girilmoqda (bir necha daqiqa olishi mumkin)…`);
      const pdf = await api<Blob>("/convert", { method: "POST", body: file, blob: true });
      blobs = await pdfToBlobs(await pdf.arrayBuffer(), (d, t) => progress(`${file.name}: ${d} / ${t} slayd`));
    } else if (file.type.startsWith("image/")) {
      blobs = [await imageToBlob(file)];
    } else {
      throw new Error(`${file.name}: bu turdagi fayl qo'llanmaydi. PDF, PPTX yoki rasm yuklang.`);
    }
    for (let i = 0; i < blobs.length; i++) {
      progress(`${file.name}: ${i + 1} / ${blobs.length} yuklanmoqda`);
      const r = await api<{ id: string }>(`/${deckId}/images`, { method: "POST", body: blobs[i] });
      ids.push(r.id);
    }
  }
  return ids;
}

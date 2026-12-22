"use client";

/**
 * Tahrirlash rejimi: slayddagi matn bloklari (.t) brauzerda to'g'ridan-to'g'ri o'zgartiriladi.
 * Blok kaliti — "slayd raqami:shu slayddagi tartibi" (0 dan). Asl matn birinchi o'zgartirishda eslab qolinadi.
 * Saqlangan HTML har bir ekranda qo'yishdan oldin tozalanadi: faqat oddiy belgilash teglari va style qoladi.
 */

const ALLOWED = new Set(["SPAN", "B", "STRONG", "I", "EM", "U", "BR", "SUB", "SUP"]);
const original = new WeakMap<Element, string>();

export function sanitize(html: string): string {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  const root = doc.body.firstElementChild!;
  const walk = (el: Element) => {
    for (const child of [...el.children]) {
      walk(child);
      if (!ALLOWED.has(child.tagName)) {
        // Ruxsat etilmagan teg: matni qoladi, tegning o'zi olib tashlanadi (div/p → yangi qator).
        const block = child.tagName === "DIV" || child.tagName === "P";
        const frag = doc.createDocumentFragment();
        if (block && child.previousSibling) frag.append(doc.createElement("br"));
        if (child.tagName !== "SCRIPT" && child.tagName !== "STYLE") frag.append(...child.childNodes);
        child.replaceWith(frag);
        continue;
      }
      for (const a of [...child.attributes]) if (a.name !== "style") child.removeAttribute(a.name);
      const style = child.getAttribute("style");
      if (style && /url\s*\(|expression|@import/i.test(style)) child.removeAttribute("style");
    }
  };
  walk(root);
  return root.innerHTML;
}

/** Slayddagi tahrirlanadigan matn bloklari (jonli savol matni bundan mustasno — u serverdan keladi). */
export function blocks(section: Element): HTMLElement[] {
  return [...section.querySelectorAll<HTMLElement>(".t:not(.ls-question)")];
}

export function originalOf(el: Element): string {
  if (!original.has(el)) original.set(el, el.innerHTML);
  return original.get(el)!;
}

/** Tahrirlarni DOM ga qo'yadi: bor bo'lsa — saqlangan matn, yo'q bo'lsa — asl matn. */
export function applyEdits(sections: (HTMLElement | null)[], edits: Record<string, string>, skip?: Element | null) {
  sections.forEach((section, i) => {
    if (!section) return;
    blocks(section).forEach((el, n) => {
      if (el === skip) return;
      const html = edits[`${i}:${n}`];
      if (html == null && !original.has(el)) return;
      const want = html != null ? sanitize(html) : originalOf(el);
      originalOf(el);
      if (el.innerHTML !== want) el.innerHTML = want;
    });
  });
}

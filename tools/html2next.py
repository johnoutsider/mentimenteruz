"""Manba taqdimotni (bitta HTML fayl) Next.js komponentlariga o'giradi.

    python -I tools/html2next.py

manba/enaee-deck.html  ->  slides/Slide1.tsx ... SlideN.tsx   (har slayd — React komponent)
                           slides/index.ts                    (sarlavha, ma'ruza matni, qadamlar)
                           public/media/*                     (rasmlar)
                           app/fonts/*.woff2                  (shriftlar)

Faqat standart Python kutubxonasi ishlatiladi.
"""
import base64
import hashlib
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "manba" / "enaee-deck.html"
SLIDES = ROOT / "slides"
MEDIA = ROOT / "public" / "media"
FONTS = ROOT / "app" / "fonts"

HEADER = "// AVTOMATIK YARATILGAN: tools/html2next.py. Manba yangilansa qayta yaratiladi.\n"

VOID = {"img", "br", "hr", "meta", "link", "input"}
IMG_EXT = {"image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif"}
FONT_FILES = {"mc-anthropicons": "icons.woff2", "Plus Jakarta Sans": "plus-jakarta-sans.woff2"}

# Muharrir uchun xizmat atributlari — saytda kerak emas.
DROP_ATTRS = {
    "data-node-path", "data-text-path", "data-img-path", "data-icon-path",
    "data-canvas-width", "data-canvas-height", "font-family",
}
ATTR_NAMES = {
    "class": "className", "viewbox": "viewBox", "preserveaspectratio": "preserveAspectRatio",
    "text-anchor": "textAnchor", "dominant-baseline": "dominantBaseline",
    "font-size": "fontSize", "text-rendering": "textRendering",
}
# Har bir matn elementida takrorlanadigan uslublar — globals.css dagi .t sinfiga ko'chirilgan.
TEXT_DEFAULTS = {
    "margin": "0px", "white-space": "pre-wrap", "overflow-wrap": "break-word", "overflow-y": "visible",
}
JAKARTA_STACK = '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif'


class Node:
    def __init__(self, tag, attrs):
        self.tag = tag
        self.attrs = dict(attrs)
        self.children = []


class TreeBuilder(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("root", [])
        self.stack = [self.root]

    def handle_starttag(self, tag, attrs):
        node = Node(tag, [(k, v if v is not None else "") for k, v in attrs])
        self.stack[-1].children.append(node)
        if tag not in VOID:
            self.stack.append(node)

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i].tag == tag:
                del self.stack[i:]
                return

    def handle_data(self, data):
        self.stack[-1].children.append(data)


def find_all(node, pred):
    out = []
    for c in node.children:
        if isinstance(c, Node):
            if pred(c):
                out.append(c)
            out.extend(find_all(c, pred))
    return out


def js_str(s):
    """JS satr literali; maxsus (ikonka shrifti) belgilar \\uXXXX ko'rinishida."""
    out = json.dumps(s, ensure_ascii=False)
    return re.sub(r"[-  ]", lambda m: "\\u%04x" % ord(m.group(0)), out)


def camel(prop):
    if prop.startswith("--"):
        return prop
    if prop.startswith("-"):
        prop = prop[1:]
        parts = prop.split("-")
        return "".join(p.capitalize() for p in parts)
    parts = prop.split("-")
    return parts[0] + "".join(p.capitalize() for p in parts[1:])


def parse_style(text):
    style = {}
    for decl in text.split(";"):
        if ":" in decl:
            k, v = decl.split(":", 1)
            style[k.strip()] = v.strip()
    return style


class SlideWriter:
    def __init__(self, embeds, save_image):
        self.embeds = embeds
        self.save_image = save_image
        self.styles = {}  # JS obyekt matni -> o'zgaruvchi nomi
        self.uses_leaves = False

    def style_ref(self, style):
        if not style:
            return None
        body = ", ".join(
            (camel(k) if re.fullmatch(r"[A-Za-z]+", camel(k)) else js_str(camel(k))) + ": " + js_str(v)
            for k, v in style.items()
        )
        key = "{ " + body + " }"
        if key not in self.styles:
            self.styles[key] = "s%d" % (len(self.styles) + 1)
        return self.styles[key]

    def element(self, node, depth, lines):
        pad = "  " * depth
        tag = node.tag
        attrs = dict(node.attrs)
        style = parse_style(attrs.pop("style", ""))
        classes = attrs.pop("class", "").split()
        frame_id = attrs.pop("data-frame-id", None)
        is_text = "data-text-path" in attrs

        if tag == "font":  # eskirgan teg -> span
            tag = "span"
            color = attrs.pop("color", None)
            if color and "color" not in style:
                style["color"] = color
        if tag == "text" and attrs.get("font-family") == "mc-anthropicons":
            classes.append("ico")
        if is_text and all(style.get(k) == v for k, v in TEXT_DEFAULTS.items()) \
                and style.get("font-family") == JAKARTA_STACK:
            for k in list(TEXT_DEFAULTS) + ["font-family"]:
                del style[k]
            classes.append("t")
        if tag == "img" and attrs.get("src", "").startswith("data:"):
            attrs["src"] = self.save_image(attrs["src"])

        props = []
        if frame_id is not None:
            tag = "Frame"
            props.append("id=" + js_str(frame_id))
        if classes:
            props.append("className=" + js_str(" ".join(classes)))
        for k, v in attrs.items():
            if k in DROP_ATTRS:
                continue
            if k == "draggable":
                props.append("draggable={%s}" % ("true" if v == "true" else "false"))
            else:
                props.append("%s={%s}" % (ATTR_NAMES.get(k, k), js_str(v)))
        ref = self.style_ref(style)
        if ref:
            props.append("style={%s}" % ref)
        head = "<" + tag + ("" if not props else " " + " ".join(props))

        if frame_id is not None and frame_id in self.embeds:
            # Asl faylda bu yerda alohida oynadagi (iframe) canvas animatsiyasi bor edi.
            self.uses_leaves = True
            lines.append(pad + head + ">")
            lines.append(pad + "  <Leaves />")
            lines.append(pad + "</Frame>")
            return
        if node.tag in VOID or not node.children:
            lines.append(pad + head + " />")
            return
        lines.append(pad + head + ">")
        for child in node.children:
            if isinstance(child, Node):
                self.element(child, depth + 1, lines)
            else:
                lines.append(pad + "  {" + js_str(child) + "}")
        lines.append(pad + "</" + tag + ">")


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    html = SRC.read_text(encoding="utf-8")

    for folder, pattern in ((SLIDES, "Slide*.tsx"), (MEDIA, "*"), (FONTS, "*.woff2")):
        folder.mkdir(parents=True, exist_ok=True)
        for old in folder.glob(pattern):
            # public/media da faqat o'zimiz chiqargan (xesh nomli) fayllar o'chiriladi —
            # qo'lda qo'shilgan rasmlar (masalan, muqova fotosurati) saqlanadi.
            if folder == MEDIA and not re.fullmatch(r"[0-9a-f]{12}\.\w+", old.name):
                continue
            old.unlink()

    # --- shriftlar ---
    fonts = {}
    for m in re.finditer(
        r"@font-face\s*\{[^}]*?font-family:\s*['\"]?([^;'\"]+)['\"]?;[^}]*?"
        r"url\(\"data:font/woff2;base64,([A-Za-z0-9+/=]+)\"\)", html):
        family = m.group(1).strip()
        if family in FONT_FILES and family not in fonts:
            data = base64.b64decode(m.group(2))
            (FONTS / FONT_FILES[family]).write_bytes(data)
            fonts[family] = len(data)
    if set(fonts) != set(FONT_FILES):
        print("XATO: kutilgan shriftlar topilmadi:", sorted(fonts), file=sys.stderr)
        return 1

    # --- rasmlar ---
    images = {}

    def save_image(uri):
        m = re.fullmatch(r"data:([a-z]+/[a-z0-9+.-]+);base64,([A-Za-z0-9+/=]+)", uri)
        if m is None or m.group(1) not in IMG_EXT:
            raise ValueError("kutilmagan rasm turi: " + uri[:60])
        data = base64.b64decode(m.group(2))
        name = hashlib.sha1(data).hexdigest()[:12] + "." + IMG_EXT[m.group(1)]
        if name not in images:
            (MEDIA / name).write_bytes(data)
            images[name] = len(data)
        return "/media/" + name

    # --- harakat tavsifi ---
    m = re.search(r'<script type="application/json" id="deck-motion">(.*?)</script>', html, re.S)
    motion = json.loads(m.group(1))
    title = re.search(r"<title>(.*?)</title>", html, re.S).group(1).strip()

    builder = TreeBuilder()
    builder.feed(html[html.index("<main"):html.index("</main>") + len("</main>")])
    sections = find_all(builder.root, lambda n: n.tag == "section" and "deck-slide" in n.attrs.get("class", ""))
    if len(sections) != len(motion["slides"]):
        print("XATO: slaydlar soni harakat tavsifiga mos emas", file=sys.stderr)
        return 1

    defs = []
    for i, (section, mo) in enumerate(zip(sections, motion["slides"]), start=1):
        canvas = find_all(section, lambda n: "slide" in n.attrs.get("class", "").split())[0]
        if mo.get("plays"):
            print(f"OGOHLANTIRISH: {i}-slayddagi 'plays' animatsiyalari o'girilmadi", file=sys.stderr)
        steps = []
        for st in mo["steps"]:
            ids = st["hidden"] + [e["id"] for e in st["events"]]
            if any("\x00" in x for x in ids):
                print(f"XATO: {i}-slaydda ichki element bo'yicha qadam bor — qo'llab-quvvatlanmaydi", file=sys.stderr)
                return 1
            steps.append({
                "hidden": st["hidden"],
                "events": [{"id": e["id"], "dir": e["dir"], "effect": e["effect"]} for e in st["events"]],
                "auto": bool(st.get("auto")),
            })

        writer = SlideWriter({e["id"] for e in mo.get("embeds", [])}, save_image)
        body = []
        writer.element(canvas, 2, body)
        out = [HEADER, "// @ts-nocheck\n", 'import { Frame } from "@/components/Frame";\n']
        if writer.uses_leaves:
            out.append('import { Leaves } from "@/components/Leaves";\n')
        out.append("\n")
        for obj, name in writer.styles.items():
            out.append(f"const {name} = {obj};\n")
        out.append(f"\nexport default function Slide{i}() {{\n  return (\n")
        out.append("\n".join(body) + "\n")
        out.append("  );\n}\n")
        (SLIDES / f"Slide{i}.tsx").write_text("".join(out), encoding="utf-8", newline="\n")

        defs.append({
            "label": section.attrs.get("data-label", f"Slayd {i}"),
            "notes": section.attrs.get("data-speaker-notes", ""),
            "bg": mo.get("bg", "#000"),
            "transition": mo.get("transition", "fade"),
            "steps": steps,
        })
        print(f"Slide{i}.tsx: {(SLIDES / f'Slide{i}.tsx').stat().st_size:,} bayt, "
              f"{len(writer.styles)} uslub, {len(steps)} qadam — {defs[-1]['label']}")

    config = {
        "width": motion["w"], "height": motion["h"], "buildMs": motion["buildMs"],
        "effects": motion["effects"], "fadeMs": motion["transMs"].get("fade", 320),
        "transEase": motion["transEase"],
    }
    (SLIDES / "config.ts").write_text(
        HEADER + 'import type { DeckConfig } from "./types";\n\n'
        + "export const title = " + js_str(title) + ";\n\n"
        + "export const deck: DeckConfig = " + json.dumps(config, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8", newline="\n")

    idx = [HEADER, 'import type { SlideDef } from "./types";\n']
    idx += [f'import Slide{i} from "./Slide{i}";\n' for i in range(1, len(defs) + 1)]
    idx.append('\nexport { deck, title } from "./config";\n\n')
    idx.append("export const slides: SlideDef[] = [\n")
    for i, d in enumerate(defs, start=1):
        idx.append("  {\n    Component: Slide%d,\n" % i)
        for k in ("label", "notes", "bg", "transition"):
            idx.append("    %s: %s,\n" % (k, js_str(d[k])))
        idx.append("    steps: " + json.dumps(d["steps"], ensure_ascii=False) + ",\n  },\n")
    idx.append("];\n")
    (SLIDES / "index.ts").write_text("".join(idx), encoding="utf-8", newline="\n")

    for name, size in sorted(images.items()):
        print(f"public/media/{name}  {size:,}")
    for family, size in fonts.items():
        print(f"app/fonts/{FONT_FILES[family]}  {size:,}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

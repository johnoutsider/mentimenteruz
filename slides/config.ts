// AVTOMATIK YARATILGAN: tools/html2next.py. Manba yangilansa qayta yaratiladi.
import type { DeckConfig } from "./types";

export const title = "ENAEE Bosh Assambleyasi: nima uchun boramiz";

export const deck: DeckConfig = {
  "width": 1920,
  "height": 1080,
  "buildMs": 380,
  "effects": {
    "fade": {
      "transform": "",
      "easing": "cubic-bezier(0.2, 0.7, 0.2, 1)"
    },
    "rise": {
      "transform": "translateY(48px)",
      "easing": "cubic-bezier(0.2, 0.7, 0.2, 1)"
    },
    "drop": {
      "transform": "translateY(-48px)",
      "easing": "cubic-bezier(0.2, 0.7, 0.2, 1)"
    },
    "left": {
      "transform": "translateX(-72px)",
      "easing": "cubic-bezier(0.2, 0.7, 0.2, 1)"
    },
    "right": {
      "transform": "translateX(72px)",
      "easing": "cubic-bezier(0.2, 0.7, 0.2, 1)"
    },
    "scale": {
      "transform": "scale(0.8)",
      "easing": "cubic-bezier(0.2, 0.7, 0.2, 1)"
    },
    "pop": {
      "transform": "scale(0.5)",
      "easing": "cubic-bezier(0.34, 1.56, 0.64, 1)"
    },
    "play": {
      "transform": "",
      "easing": "cubic-bezier(0.2, 0.7, 0.2, 1)"
    },
    "count": {
      "transform": "",
      "easing": "cubic-bezier(0.2, 0.7, 0.2, 1)"
    }
  },
  "fadeMs": 320,
  "transEase": "cubic-bezier(0.33, 0.01, 0.2, 1)"
};

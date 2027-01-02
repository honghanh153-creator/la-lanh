import type { PixelMove } from "../pixelMove";

/** Đọc sách (Học): holds an open book, turns pages calmly, nods with a sparkle of insight. 20 frames at 12 fps. */
export const docSach: PixelMove = {
  id: "doc-sach",
  name: "Đọc sách",
  group: "hoc",
  fps: 12,
  frames: [
    { arm: "hold", book: 0, eyes: "open" },
    { arm: "hold", book: 0, eyes: "soft", lean: -1 },
    { arm: "hold", book: 0, eyes: "soft", lean: 0 },
    { arm: "hold", book: 0, eyes: "soft", lean: 1 },
    { arm: "hold", book: 1, eyes: "open", lean: 0 },
    { arm: "hold", book: 1, eyes: "soft", lean: -1 },
    { arm: "hold", book: 1, eyes: "soft", lean: 0 },
    { arm: "hold", book: 1, eyes: "soft", lean: 1 },
    { arm: "hold", book: 0, eyes: "open", sq: 1 },
    { arm: "hold", book: 0, eyes: "wide", mouth: "o", sparkle: true },
    { arm: "hold", book: 0, eyes: "happy", mouth: "smile", sparkle: true },
    { arm: "hold", book: 1, eyes: "happy", mouth: "smile", dy: -1 },
    { arm: "hold", book: 1, eyes: "happy", mouth: "smile" },
    { arm: "hold", book: 0, eyes: "soft", lean: -1 },
    { arm: "hold", book: 0, eyes: "soft", lean: 1 },
    { arm: "hold", book: 1, eyes: "open" },
    { arm: "hold", book: 0, eyes: "happy" },
    { arm: "hold", book: 0, eyes: "open" },
    { eyes: "open" },
    {},
  ],
};

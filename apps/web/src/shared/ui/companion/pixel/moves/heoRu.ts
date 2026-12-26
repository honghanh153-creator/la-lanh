import type { PixelMove } from "../pixelMove";

/** Héo rũ (Ngồi cùng): sprout leaves droop softly as Lá rests low, then lifts gently with a tiny breath. 22 frames at 12 fps. */
export const heoRu: PixelMove = {
  id: "heo-ru",
  name: "Héo rũ",
  group: "ngoi-cung",
  fps: 12,
  frames: [
    { eyes: "soft", mouth: "flat", wilt: true },
    { dy: 1, sq: 1, eyes: "soft", mouth: "flat", wilt: true },
    { dy: 1, sq: 2, eyes: "closed", mouth: "flat", wilt: true },
    { dy: 2, sq: 2, eyes: "closed", mouth: "flat", wilt: true },
    { dy: 2, sq: 2, eyes: "closed", mouth: "flat", wilt: true, lean: -1 },
    { dy: 2, sq: 2, eyes: "closed", mouth: "flat", wilt: true, lean: -1 },
    { dy: 2, sq: 2, eyes: "soft", mouth: "flat", wilt: true },
    { dy: 2, sq: 1, eyes: "soft", mouth: "flat", wilt: true },
    { dy: 2, sq: 2, eyes: "closed", mouth: "flat", wilt: true },
    { dy: 2, sq: 2, eyes: "closed", mouth: "flat", wilt: true, lean: 1 },
    { dy: 2, sq: 2, eyes: "closed", mouth: "flat", wilt: true, lean: 1 },
    { dy: 2, sq: 2, eyes: "soft", mouth: "flat", wilt: true },
    { dy: 1, sq: 2, eyes: "soft", mouth: "flat", wilt: true },
    { dy: 1, sq: 1, eyes: "soft", mouth: "flat", wilt: true, heart: 0 },
    { dy: 1, sq: 1, eyes: "soft", mouth: "flat", wilt: true, heart: 1 },
    { sq: 1, eyes: "soft", mouth: "flat", wilt: true, heart: 2 },
    { sq: 1, eyes: "soft", mouth: "smile", heart: 3 },
    { eyes: "soft", mouth: "smile", heart: 4 },
    { eyes: "soft", mouth: "smile" },
    { sq: 1, eyes: "open" },
    { eyes: "open" },
    {},
  ],
};

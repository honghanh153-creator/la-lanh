import type { PixelMove } from "../pixelMove";

/** Nhảy cẫng (Vui): crouches, jumps high with joyful arms and sparkles, lands softly. 16 frames at 12 fps. */
export const nhayCang: PixelMove = {
  id: "nhay-cang",
  name: "Nhảy cẫng",
  group: "vui",
  fps: 12,
  frames: [
    { sq: 1, eyes: "happy" },
    { sq: 2, eyes: "happy", mouth: "smile" },
    { dy: -2, sq: -1, eyes: "happy", arm: "up", leaf: 1 },
    { dy: -4, sq: -2, eyes: "happy", arm: "up2", mouth: "open", leaf: 1 },
    { dy: -6, sq: -2, eyes: "happy", arm: "up2", mouth: "open", sparkle: true, leaf: -1 },
    { dy: -6, sq: -1, eyes: "happy", arm: "up", mouth: "open", sparkle: true, leaf: 1 },
    { dy: -4, sq: -1, eyes: "happy", arm: "up", leaf: -1 },
    { dy: -1, sq: 0, eyes: "happy", arm: "down", leaf: 0 },
    { sq: 2, eyes: "happy", mouth: "smile" },
    { dy: -3, sq: -1, eyes: "happy", arm: "up", sparkle: true, leaf: 1 },
    { dy: -5, sq: -2, eyes: "happy", arm: "up2", mouth: "open", sparkle: true, leaf: -1 },
    { dy: -4, sq: -1, eyes: "happy", arm: "up", leaf: 1 },
    { dy: -2, eyes: "happy", arm: "up" },
    { sq: 2, eyes: "happy" },
    { sq: 1, eyes: "open" },
    {},
  ],
};

import type { PixelMove } from "../pixelMove";

/** Đỏ mặt (Học): shy warm blush with tiny nervous hops and a friendly smile. 15 frames at 12 fps. */
export const doMat: PixelMove = {
  id: "do-mat",
  name: "Đỏ mặt",
  group: "hoc",
  fps: 12,
  frames: [
    { eyes: "open", blush: true },
    { sq: 1, eyes: "soft", blush: true, lean: -1 },
    { sq: 1, eyes: "closed", blush: true, lean: -1, sweat: true },
    { eyes: "closed", blush: true, lean: 0, sweat: true },
    { sq: 1, eyes: "soft", blush: true, lean: 1 },
    { sq: 1, eyes: "closed", blush: true, lean: 1, leaf: 1 },
    { dy: -1, eyes: "happy", blush: true, leaf: -1, heart: 0 },
    { dy: -1, eyes: "happy", blush: true, leaf: 0, heart: 1 },
    { eyes: "happy", blush: true, heart: 2, sparkle: true },
    { eyes: "happy", blush: true, heart: 3 },
    { sq: 1, eyes: "happy", blush: true, heart: 4 },
    { eyes: "soft", blush: true },
    { eyes: "open", blush: true },
    { eyes: "open" },
    {},
  ],
};

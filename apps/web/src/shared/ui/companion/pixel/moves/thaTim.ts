import type { PixelMove } from "../pixelMove";

/** Thả tim (Vui): gently blushes and sends a floating heart upward. 18 frames at 12 fps. */
export const thaTim: PixelMove = {
  id: "tha-tim",
  name: "Thả tim",
  group: "vui",
  fps: 12,
  frames: [
    { eyes: "soft", blush: true },
    { sq: 1, eyes: "happy", blush: true, arm: "hold" },
    { dy: -1, sq: -1, eyes: "happy", blush: true, arm: "up", heart: 0 },
    { dy: -2, eyes: "happy", blush: true, arm: "up2", heart: 1, sparkle: true },
    { dy: -2, eyes: "happy", blush: true, arm: "up2", heart: 2 },
    { dy: -1, eyes: "happy", blush: true, arm: "up", heart: 3 },
    { sq: 1, eyes: "happy", blush: true, heart: 4, leaf: 1 },
    { eyes: "happy", blush: true, heart: 5, leaf: -1 },
    { eyes: "happy", blush: true, heart: 6, sparkle: true },
    { eyes: "happy", heart: 7 },
    { eyes: "soft", heart: 8 },
    { eyes: "soft", sq: 1, blush: true, heart: 0 },
    { eyes: "happy", blush: true, arm: "up", heart: 2 },
    { eyes: "happy", blush: true, arm: "up2", heart: 4, sparkle: true },
    { eyes: "happy", heart: 6 },
    { eyes: "soft", sq: 1 },
    { eyes: "open" },
    {},
  ],
};

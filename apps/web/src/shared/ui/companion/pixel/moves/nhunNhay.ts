import type { PixelMove } from "../pixelMove";

/** Nhún nhảy (Vui): happy rhythmic side-to-side bounce. 16 frames at 12 fps. */
export const nhunNhay: PixelMove = {
  id: "nhun-nhay",
  name: "Nhún nhảy",
  group: "vui",
  fps: 12,
  frames: [
    { sq: 1, dx: -1, lean: -1, eyes: "happy", leaf: -1 },
    { dy: -2, dx: -2, lean: -1, eyes: "happy", leaf: -1, arm: "up" },
    { sq: 2, dx: -1, lean: 0, eyes: "happy", leaf: 0 },
    { dy: -2, dx: 1, lean: 1, eyes: "happy", leaf: 1, arm: "up2" },
    { sq: 1, dx: 2, lean: 1, eyes: "happy", leaf: 1 },
    { dy: -2, dx: 1, lean: 1, eyes: "happy", leaf: 1, arm: "up" },
    { sq: 2, dx: 0, eyes: "happy", leaf: 0 },
    { dy: -3, dx: -1, lean: -1, eyes: "happy", leaf: -1, arm: "up2", mouth: "open" },
    { sq: 2, dx: -2, lean: -1, eyes: "happy", leaf: -1 },
    { dy: -2, dx: -1, lean: 0, eyes: "happy", leaf: 0, arm: "up" },
    { sq: 1, dx: 1, lean: 1, eyes: "happy", leaf: 1 },
    { dy: -2, dx: 2, lean: 1, eyes: "happy", leaf: 1, arm: "up2", sparkle: true },
    { sq: 1, dx: 1, lean: 1, eyes: "happy", leaf: 0 },
    { sq: 1, dx: 0, eyes: "happy" },
    { eyes: "open" },
    {},
  ],
};

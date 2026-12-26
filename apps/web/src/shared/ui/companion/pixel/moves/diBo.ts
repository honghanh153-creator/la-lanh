import type { PixelMove } from "../pixelMove";

/** Đi bộ (Việc nhỏ): gentle little stroll left, right, and back to center. 20 frames at 12 fps. */
export const diBo: PixelMove = {
  id: "di-bo",
  name: "Đi bộ",
  group: "viec-nho",
  fps: 12,
  frames: [
    { dx: 0, eyes: "open" },
    { dx: -1, dy: -1, lean: -1, eyes: "happy", leaf: -1 },
    { dx: -2, dy: 0, sq: 1, eyes: "happy", leaf: 0 },
    { dx: -3, dy: -1, lean: -1, eyes: "happy", leaf: -1 },
    { dx: -4, dy: 0, sq: 1, eyes: "happy", leaf: 0 },
    { dx: -4, dy: 0, eyes: "open", lean: 0 },
    { dx: -3, dy: -1, lean: 1, eyes: "happy", leaf: 1 },
    { dx: -2, dy: 0, sq: 1, eyes: "happy", leaf: 0 },
    { dx: -1, dy: -1, lean: 1, eyes: "happy", leaf: 1 },
    { dx: 0, dy: 0, sq: 1, eyes: "happy", leaf: 0 },
    { dx: 1, dy: -1, lean: 1, eyes: "happy", leaf: 1 },
    { dx: 2, dy: 0, sq: 1, eyes: "happy", leaf: 0 },
    { dx: 3, dy: -1, lean: 1, eyes: "happy", leaf: 1 },
    { dx: 4, dy: 0, sq: 1, eyes: "happy", leaf: 0 },
    { dx: 4, dy: 0, eyes: "open", lean: 0 },
    { dx: 3, dy: -1, lean: -1, eyes: "happy", leaf: -1 },
    { dx: 2, dy: 0, sq: 1, eyes: "happy" },
    { dx: 1, dy: -1, lean: -1, eyes: "happy" },
    { dx: 0, dy: 0, sq: 1, eyes: "open" },
    {},
  ],
};

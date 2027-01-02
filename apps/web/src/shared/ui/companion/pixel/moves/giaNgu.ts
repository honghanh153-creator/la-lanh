import type { PixelMove } from "../pixelMove";

/** Giả ngủ (Nhây, chỉ khi chạm chơi): pretends to sleep with floating Zs, peeks one eye open, then goes back to pretending. 20 frames at 12 fps. */
export const giaNgu: PixelMove = {
  id: "gia-ngu",
  name: "Giả ngủ",
  group: "nhay",
  fps: 12,
  frames: [
    { eyes: "closed", mouth: "flat", sq: 1 },
    { eyes: "closed", mouth: "o", sq: 1, sleepZ: 0 },
    { eyes: "closed", mouth: "o", sq: 2, sleepZ: 1 },
    { eyes: "closed", mouth: "o", sq: 2, sleepZ: 2 },
    { eyes: "closed", mouth: "flat", sq: 1, sleepZ: 3 },
    { eyes: "closed", mouth: "flat", sq: 1, sleepZ: 4 },
    { eyes: "closed", mouth: "flat", sleepZ: 5 },
    { eyes: "wink", mouth: "smirk", lean: -1 },
    { eyes: "wink", mouth: "smirk", lean: -1, sparkle: true },
    { eyes: "wink", mouth: "smirk", lean: 0 },
    { eyes: "closed", mouth: "o", sq: 1, sleepZ: 0 },
    { eyes: "closed", mouth: "o", sq: 2, sleepZ: 1 },
    { eyes: "closed", mouth: "o", sq: 2, sleepZ: 2 },
    { eyes: "closed", mouth: "flat", sq: 1, sleepZ: 3 },
    { eyes: "closed", mouth: "flat", sleepZ: 4 },
    { eyes: "wink", mouth: "smirk" },
    { eyes: "happy", mouth: "smile", blush: true },
    { sq: 1, eyes: "happy" },
    { eyes: "open" },
    {},
  ],
};

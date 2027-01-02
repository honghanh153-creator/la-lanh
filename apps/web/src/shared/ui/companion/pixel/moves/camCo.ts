import type { PixelMove } from "../pixelMove";

/** Cầm cờ (Vui): waves a cheering yellow flag enthusiastically with tiny hops. 17 frames at 12 fps. */
export const camCo: PixelMove = {
  id: "cam-co",
  name: "Cầm cờ",
  group: "vui",
  fps: 12,
  frames: [
    { sq: 1, arm: "up", flag: 0, eyes: "happy" },
    { dy: -2, arm: "up2", flag: -1, eyes: "happy", mouth: "open" },
    { dy: -3, arm: "up2", flag: 1, eyes: "happy", mouth: "open", sparkle: true },
    { dy: -2, arm: "up", flag: 0, eyes: "happy" },
    { sq: 2, arm: "up", flag: -1, eyes: "happy" },
    { dy: -1, arm: "up2", flag: 1, eyes: "happy", leaf: 1 },
    { dy: -3, arm: "up2", flag: -1, eyes: "happy", mouth: "open", sparkle: true },
    { dy: -3, arm: "up", flag: 1, eyes: "happy", mouth: "open" },
    { dy: -1, arm: "up", flag: 0, eyes: "happy" },
    { sq: 2, arm: "up", flag: -1, eyes: "happy" },
    { dy: -2, arm: "up2", flag: 1, eyes: "happy", leaf: -1 },
    { dy: -3, arm: "up2", flag: 0, eyes: "happy", sparkle: true },
    { dy: -1, arm: "up", flag: -1, eyes: "happy" },
    { sq: 1, arm: "up", flag: 0, eyes: "happy" },
    { arm: "up", flag: 0, eyes: "open" },
    { eyes: "open" },
    {},
  ],
};

import type { PixelMove } from "../pixelMove";

/** Cầm micro run (Học): nervous tiny shake with a mic and sweat drop, then breathes and smiles bravely. 20 frames at 12 fps. */
export const camMicroRun: PixelMove = {
  id: "cam-micro-run",
  name: "Cầm micro run",
  group: "hoc",
  fps: 12,
  frames: [
    { arm: "up", mic: 0, eyes: "open" },
    { arm: "up", mic: -1, eyes: "wide", mouth: "o", sweat: true },
    { arm: "up", mic: 1, eyes: "wide", mouth: "o", sweat: true },
    { arm: "up", mic: -1, eyes: "wide", mouth: "flat", sweat: true, blush: true },
    { arm: "up", mic: 1, eyes: "wide", mouth: "flat", sweat: true, blush: true },
    { arm: "up", mic: -1, eyes: "closed", mouth: "o", sweat: true },
    { arm: "up", mic: 1, eyes: "closed", mouth: "o", sweat: true },
    { arm: "up", mic: 0, eyes: "closed", mouth: "flat", sq: 1 },
    { arm: "up", mic: 0, eyes: "closed", mouth: "flat", sq: 2 },
    { arm: "up", mic: 0, eyes: "soft", mouth: "smile", sq: 1 },
    { arm: "up", mic: 0, eyes: "open", mouth: "smile" },
    { arm: "up2", mic: 0, eyes: "open", mouth: "smile", dy: -1 },
    { arm: "up2", mic: 0, eyes: "happy", mouth: "open", sparkle: true },
    { arm: "up2", mic: 0, eyes: "happy", mouth: "open", sparkle: true, leaf: 1 },
    { arm: "up", mic: 0, eyes: "happy", mouth: "smile", leaf: -1 },
    { arm: "up", mic: 0, eyes: "happy", mouth: "smile" },
    { arm: "up", mic: 0, eyes: "open", blush: true },
    { arm: "down", eyes: "happy" },
    { eyes: "open" },
    {},
  ],
};

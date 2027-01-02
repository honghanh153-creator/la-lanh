import type { PixelMove } from "../pixelMove";

/** Rơm rớm (Ngồi cùng): teary soft eyes, gentle breathing, stays right beside the user with a quiet heart. 22 frames at 12 fps. */
export const romRom: PixelMove = {
  id: "rom-rom",
  name: "Rơm rớm",
  group: "ngoi-cung",
  fps: 12,
  frames: [
    { eyes: "soft", mouth: "flat" },
    { eyes: "tear", mouth: "flat", sq: 1 },
    { eyes: "tear", mouth: "flat", sq: 1, lean: -1 },
    { eyes: "tear", mouth: "flat", lean: -1 },
    { eyes: "tear", mouth: "o", sq: 1 },
    { eyes: "closed", mouth: "flat", sq: 2 },
    { eyes: "closed", mouth: "flat", sq: 1 },
    { eyes: "tear", mouth: "flat" },
    { eyes: "tear", mouth: "flat", sq: 1, lean: 1 },
    { eyes: "tear", mouth: "flat", sq: 1, lean: 1 },
    { eyes: "tear", mouth: "flat", heart: 0 },
    { eyes: "tear", mouth: "flat", heart: 1 },
    { eyes: "soft", mouth: "flat", heart: 2, sq: 1 },
    { eyes: "soft", mouth: "flat", heart: 3, sq: 1 },
    { eyes: "soft", mouth: "smile", heart: 4 },
    { eyes: "closed", mouth: "smile", heart: 5 },
    { eyes: "closed", mouth: "smile", sq: 1 },
    { eyes: "soft", mouth: "smile", sq: 1 },
    { eyes: "soft", mouth: "smile" },
    { eyes: "open", mouth: "smile" },
    { eyes: "open" },
    {},
  ],
};

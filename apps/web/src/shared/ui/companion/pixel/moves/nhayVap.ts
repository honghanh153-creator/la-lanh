import type { PixelMove } from "../pixelMove";

/** Nhảy vấp (Lá tự hỏng việc): celebrates with a big hop, stumbles forward, pops back up laughing at itself. 19 frames at 12 fps. */
export const nhayVap: PixelMove = {
  id: "nhay-vap",
  name: "Nhảy vấp",
  group: "tu-hong-viec",
  fps: 12,
  frames: [
    { sq: 1, eyes: "happy" },
    { dy: -3, sq: -1, eyes: "happy", arm: "up", mouth: "open" },
    { dy: -5, sq: -2, eyes: "happy", arm: "up2", sparkle: true, leaf: 1 },
    { dy: -3, dx: 1, lean: 1, eyes: "happy", arm: "up2" },
    { dy: 0, dx: 2, sq: 1, lean: 2, eyes: "wide", mouth: "o" },
    { dy: 1, dx: 3, sq: 2, lean: 2, eyes: "wide", mouth: "o", sweat: true },
    { dy: 2, dx: 3, sq: 2, lean: 2, eyes: "closed", mouth: "flat", sweat: true },
    { dy: 1, dx: 3, sq: 2, lean: 2, eyes: "closed", mouth: "flat", sweat: true },
    { dy: 0, dx: 2, sq: 1, lean: 1, eyes: "closed", mouth: "flat", blush: true },
    { dy: 0, dx: 1, lean: 1, eyes: "open", mouth: "o" },
    { dy: -1, dx: 0, lean: 0, eyes: "open", mouth: "flat", sweat: true },
    { sq: 1, eyes: "closed", mouth: "smile", blush: true },
    { eyes: "happy", mouth: "smile", blush: true, sweat: true },
    { eyes: "happy", mouth: "smile", arm: "up" },
    { dy: -1, eyes: "happy", mouth: "smile", arm: "up2" },
    { eyes: "happy", mouth: "smile" },
    { sq: 1, eyes: "open" },
    { eyes: "open" },
    {},
  ],
};

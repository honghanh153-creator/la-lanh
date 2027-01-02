import type { PixelMove } from "../pixelMove";

/** Vươn vai (Việc nhỏ): stretches tall upward with happy closed eyes, then exhales softly back to rest. 17 frames at 12 fps. */
export const vuonVai: PixelMove = {
  id: "vuon-vai",
  name: "Vươn vai",
  group: "viec-nho",
  fps: 12,
  frames: [
    { sq: 1, eyes: "soft" },
    { sq: 2, eyes: "closed" },
    { dy: -1, sq: -1, arm: "up", eyes: "closed", mouth: "o" },
    { dy: -2, sq: -2, arm: "up2", eyes: "closed", mouth: "o", leaf: -1 },
    { dy: -3, sq: -2, arm: "up2", eyes: "closed", mouth: "open", leaf: 0 },
    { dy: -3, sq: -2, arm: "up2", eyes: "happy", mouth: "open", leaf: 1, lean: 1 },
    { dy: -3, sq: -2, arm: "up2", eyes: "happy", mouth: "open", leaf: -1, lean: -1 },
    { dy: -3, sq: -2, arm: "up2", eyes: "happy", mouth: "smile", leaf: 0, sparkle: true },
    { dy: -2, sq: -1, arm: "up2", eyes: "happy", mouth: "smile" },
    { dy: -1, sq: -1, arm: "up", eyes: "soft", mouth: "smile" },
    { sq: 1, arm: "down", eyes: "soft", mouth: "smile" },
    { sq: 2, eyes: "closed", mouth: "smile" },
    { sq: 1, eyes: "happy", mouth: "smile" },
    { sq: 1, eyes: "happy" },
    { eyes: "open", leaf: 1 },
    { eyes: "open" },
    {},
  ],
};

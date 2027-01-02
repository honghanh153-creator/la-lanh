import type { PixelMove } from "../pixelMove";

/** Gõ bài (Việc nhỏ): focused little tapping bounce while working steadily on notes. 16 frames at 12 fps. */
export const goBai: PixelMove = {
  id: "go-bai",
  name: "Gõ bài",
  group: "viec-nho",
  fps: 12,
  frames: [
    { arm: "hold", eyes: "open", mouth: "flat" },
    { arm: "hold", dy: 1, sq: 1, eyes: "open", mouth: "flat", lean: 1 },
    { arm: "hold", dy: 0, eyes: "open", mouth: "flat", lean: 1 },
    { arm: "hold", dy: 1, sq: 1, eyes: "open", mouth: "flat", lean: -1 },
    { arm: "hold", dy: 0, eyes: "open", mouth: "flat", lean: -1 },
    { arm: "hold", dy: 1, sq: 1, eyes: "closed", mouth: "flat", lean: 1 },
    { arm: "hold", dy: 0, eyes: "open", mouth: "smile", lean: 0 },
    { arm: "hold", dy: 1, sq: 1, eyes: "open", mouth: "flat", lean: 1 },
    { arm: "hold", dy: 0, eyes: "open", mouth: "flat", lean: 1, sparkle: true },
    { arm: "hold", dy: 1, sq: 1, eyes: "open", mouth: "flat", lean: -1 },
    { arm: "hold", dy: 0, eyes: "happy", mouth: "smile", lean: 0 },
    { arm: "hold", dy: 1, sq: 1, eyes: "happy", mouth: "smile" },
    { arm: "up", eyes: "happy", mouth: "smile", sparkle: true },
    { sq: 1, eyes: "happy" },
    { eyes: "open" },
    {},
  ],
};

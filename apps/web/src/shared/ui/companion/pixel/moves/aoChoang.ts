import type { PixelMove } from "../pixelMove";

/** Áo choàng (Học): wears a little purple cloak and strikes a brave learning pose. 17 frames at 12 fps. */
export const aoChoang: PixelMove = {
  id: "ao-choang",
  name: "Áo choàng",
  group: "hoc",
  fps: 12,
  frames: [
    { cloak: true, eyes: "open" },
    { cloak: true, sq: 1, arm: "hip", eyes: "open" },
    { cloak: true, dy: -2, sq: -1, arm: "hip", eyes: "happy", sparkle: true },
    { cloak: true, dy: -3, sq: -1, arm: "hip", eyes: "happy", leaf: 1, sparkle: true },
    { cloak: true, dy: -2, arm: "hip", eyes: "happy", leaf: 1 },
    { cloak: true, sq: 1, arm: "hip", eyes: "happy", lean: 1 },
    { cloak: true, arm: "up", eyes: "happy", mouth: "open", lean: 1 },
    { cloak: true, dy: -1, arm: "up2", eyes: "happy", mouth: "open", sparkle: true },
    { cloak: true, dy: -2, arm: "up2", eyes: "happy", mouth: "open", sparkle: true, leaf: -1 },
    { cloak: true, dy: -1, arm: "up", eyes: "happy", lean: -1 },
    { cloak: true, sq: 1, arm: "hip", eyes: "wink", lean: -1 },
    { cloak: true, arm: "hip", eyes: "happy", lean: 0 },
    { cloak: true, arm: "hip", eyes: "happy", sparkle: true },
    { cloak: true, arm: "down", eyes: "happy" },
    { cloak: true, eyes: "open" },
    { eyes: "open" },
    {},
  ],
};

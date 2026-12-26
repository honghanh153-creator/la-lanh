import type { PixelMove } from "../pixelMove";

/** Giơ bảng ngược (Lá tự hỏng việc): proudly holds up a sign, notices it is upside down, blushes shyly. 20 frames at 12 fps. */
export const gioBangNguoc: PixelMove = {
  id: "gio-bang-nguoc",
  name: "Giơ bảng ngược",
  group: "tu-hong-viec",
  fps: 12,
  frames: [
    { sq: 1, arm: "up" },
    { dy: -2, arm: "up2", sign: "flipped", eyes: "happy", mouth: "open" },
    { dy: -2, arm: "up2", sign: "flipped", eyes: "happy", sparkle: true },
    { arm: "up2", sign: "flipped", eyes: "happy" },
    { arm: "up2", sign: "flipped", eyes: "open", lean: 1 },
    { arm: "up2", sign: "flipped", eyes: "open", lean: -1 },
    { arm: "up2", sign: "flipped", eyes: "wide", mouth: "o" },
    { arm: "up2", sign: "flipped", eyes: "wide", mouth: "o", sweat: true },
    { sq: 1, arm: "up", sign: "flipped", eyes: "wide", sweat: true },
    { sq: 1, arm: "up", sign: "flipped", eyes: "closed", sweat: true },
    { dy: -1, lean: -1, arm: "hold", sign: "up", eyes: "closed", sweat: true },
    { dy: -1, lean: 1, arm: "up", sign: "up", eyes: "open", blush: true },
    { arm: "up2", sign: "up", eyes: "happy", blush: true },
    { arm: "up2", sign: "up", eyes: "happy", blush: true, sweat: true },
    { arm: "up2", sign: "up", eyes: "happy", blush: true },
    { arm: "up", sign: "up", eyes: "happy" },
    { arm: "up", sign: "up", eyes: "open" },
    { sq: 1, eyes: "closed", blush: true },
    { eyes: "open" },
    {},
  ],
};

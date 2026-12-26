import type { PixelMove } from "../pixelMove";

/** Giơ bảng (Nhây, chỉ khi chạm chơi): raises an upright scoreboard sign with a cheeky nod. 16 frames at 12 fps. */
export const gioBang: PixelMove = {
  id: "gio-bang",
  name: "Giơ bảng",
  group: "nhay",
  fps: 12,
  frames: [
    { arm: "up", eyes: "open" },
    { dy: -1, arm: "up2", sign: "up", eyes: "smirk", mouth: "smirk" },
    { dy: -2, arm: "up2", sign: "up", eyes: "smirk", mouth: "smirk", sparkle: true },
    { dy: -1, arm: "up2", sign: "up", eyes: "smirk", mouth: "smirk" },
    { sq: 1, arm: "up2", sign: "up", eyes: "smirk", mouth: "smirk" },
    { sq: 0, arm: "up2", sign: "up", eyes: "wink", mouth: "smirk", lean: 1 },
    { arm: "up2", sign: "up", eyes: "smirk", mouth: "smirk", lean: 1 },
    { arm: "up2", sign: "up", eyes: "smirk", mouth: "smirk", sparkle: true },
    { sq: 1, arm: "up2", sign: "up", eyes: "happy", mouth: "smile" },
    { sq: 0, arm: "up2", sign: "up", eyes: "happy", mouth: "smile" },
    { arm: "up2", sign: "up", eyes: "smirk", mouth: "smirk", leaf: 1 },
    { arm: "up", sign: "up", eyes: "open", leaf: 0 },
    { arm: "up", sign: "up", eyes: "open" },
    { arm: "down", eyes: "happy" },
    { eyes: "open" },
    {},
  ],
};

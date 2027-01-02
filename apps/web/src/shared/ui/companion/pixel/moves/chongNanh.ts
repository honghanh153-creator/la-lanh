import type { PixelMove } from "../pixelMove";

/** Chống nạnh (Nhây, chỉ khi chạm chơi): puts hands on hips with a bouncy dramatic tilt. 16 frames at 12 fps. */
export const chongNanh: PixelMove = {
  id: "chong-nanh",
  name: "Chống nạnh",
  group: "nhay",
  fps: 12,
  frames: [
    { sq: 1, arm: "hip" },
    { dy: -1, arm: "hip", eyes: "smirk", mouth: "smirk", lean: -1 },
    { sq: 1, arm: "hip", eyes: "smirk", mouth: "smirk", lean: -1, leaf: -1 },
    { sq: 1, arm: "hip", eyes: "smirk", mouth: "flat", lean: -1 },
    { arm: "hip", eyes: "smirk", mouth: "smirk", lean: 0 },
    { dy: -1, arm: "hip", eyes: "smirk", mouth: "smirk", lean: 1 },
    { sq: 1, arm: "hip", eyes: "smirk", mouth: "smirk", lean: 1, leaf: 1 },
    { sq: 1, arm: "hip", eyes: "wink", mouth: "smirk", lean: 1, sparkle: true },
    { sq: 1, arm: "hip", eyes: "smirk", mouth: "smirk", lean: 1 },
    { arm: "hip", eyes: "smirk", mouth: "smirk", lean: 0 },
    { dy: -1, arm: "hip", eyes: "happy", mouth: "smile" },
    { sq: 1, arm: "hip", eyes: "happy", mouth: "smile" },
    { arm: "hip", eyes: "open", mouth: "smile" },
    { arm: "down", eyes: "open" },
    { sq: 1, eyes: "open" },
    {},
  ],
};

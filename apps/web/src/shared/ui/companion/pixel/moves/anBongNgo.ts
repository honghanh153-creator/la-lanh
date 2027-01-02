import type { PixelMove } from "../pixelMove";

/** Ăn bỏng ngô (Nhây, chỉ khi chạm chơi): holds a popcorn bucket and happily munches while watching drama unfold. 19 frames at 12 fps. */
export const anBongNgo: PixelMove = {
  id: "an-bong-ngo",
  name: "Ăn bỏng ngô",
  group: "nhay",
  fps: 12,
  frames: [
    { arm: "hold", popcorn: 0, eyes: "open" },
    { arm: "hold", popcorn: 0, eyes: "wide", mouth: "o" },
    { arm: "hold", popcorn: 1, eyes: "wide", mouth: "chew" },
    { arm: "hold", popcorn: 0, eyes: "wide", mouth: "o", sq: 1 },
    { arm: "hold", popcorn: 0, eyes: "wide", mouth: "chew", sq: 1 },
    { arm: "hold", popcorn: 1, eyes: "happy", mouth: "chew" },
    { arm: "hold", popcorn: 0, eyes: "happy", mouth: "smile" },
    { arm: "hold", popcorn: 2, eyes: "wide", mouth: "o", lean: -1 },
    { arm: "hold", popcorn: 1, eyes: "wide", mouth: "chew", lean: -1 },
    { arm: "hold", popcorn: 0, eyes: "wide", mouth: "o", lean: 0 },
    { arm: "hold", popcorn: 1, eyes: "wide", mouth: "chew", lean: 1 },
    { arm: "hold", popcorn: 0, eyes: "wide", mouth: "o", lean: 1 },
    { arm: "hold", popcorn: 2, eyes: "smirk", mouth: "chew" },
    { arm: "hold", popcorn: 1, eyes: "smirk", mouth: "smirk" },
    { arm: "hold", popcorn: 0, eyes: "happy", mouth: "chew", sq: 1 },
    { arm: "hold", popcorn: 0, eyes: "happy", mouth: "smile" },
    { arm: "hold", popcorn: 0, eyes: "open" },
    { eyes: "open" },
    {},
  ],
};

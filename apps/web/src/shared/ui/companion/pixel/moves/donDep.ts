import type { PixelMove } from "../pixelMove";

/** Dọn dẹp (Việc nhỏ): sweeps tidily back and forth with a small broom. 18 frames at 12 fps. */
export const donDep: PixelMove = {
  id: "don-dep",
  name: "Dọn dẹp",
  group: "viec-nho",
  fps: 12,
  frames: [
    { arm: "hold", broom: 0, eyes: "open" },
    { arm: "hold", broom: -1, dx: -1, lean: -1, eyes: "happy" },
    { arm: "hold", broom: -1, dx: -2, lean: -1, eyes: "happy" },
    { arm: "hold", broom: 0, dx: -1, lean: 0, eyes: "happy" },
    { arm: "hold", broom: 1, dx: 0, lean: 1, eyes: "happy" },
    { arm: "hold", broom: 1, dx: 1, lean: 1, eyes: "happy", sparkle: true },
    { arm: "hold", broom: 0, dx: 0, lean: 0, eyes: "happy" },
    { arm: "hold", broom: -1, dx: -1, lean: -1, eyes: "happy" },
    { arm: "hold", broom: -1, dx: -2, lean: -1, eyes: "open" },
    { arm: "hold", broom: 0, dx: -1, lean: 0, eyes: "open" },
    { arm: "hold", broom: 1, dx: 1, lean: 1, eyes: "happy" },
    { arm: "hold", broom: 1, dx: 2, lean: 1, eyes: "happy", sparkle: true },
    { arm: "hold", broom: 0, dx: 1, lean: 0, eyes: "happy" },
    { arm: "hold", broom: 0, dx: 0, eyes: "happy", sq: 1 },
    { arm: "up", broom: 0, eyes: "happy", sparkle: true },
    { sq: 1, eyes: "happy" },
    { eyes: "open" },
    {},
  ],
};

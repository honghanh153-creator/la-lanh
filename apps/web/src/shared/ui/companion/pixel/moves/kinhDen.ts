import type { PixelMove } from "../pixelMove";

/** Kính đen (Nhây, chỉ khi chạm chơi): slides sunglasses smoothly on and strikes a cool pose. 15 frames at 12 fps. */
export const kinhDen: PixelMove = {
  id: "kinh-den",
  name: "Kính đen",
  group: "nhay",
  fps: 12,
  frames: [
    { arm: "up2", glasses: -5 },
    { arm: "up2", glasses: -3 },
    { arm: "up", glasses: -1 },
    { glasses: 0, mouth: "smirk", arm: "hip" },
    { glasses: 0, mouth: "smirk", arm: "hip", lean: 1, sparkle: true },
    { glasses: 0, mouth: "smirk", arm: "hip", lean: 1, sparkle: true, leaf: 1 },
    { glasses: 0, mouth: "smirk", arm: "hip", lean: 1 },
    { glasses: 0, mouth: "flat", arm: "hip", lean: -1 },
    { glasses: 0, mouth: "smirk", arm: "hip", lean: -1, sparkle: true },
    { glasses: 0, mouth: "smirk", arm: "hip", lean: 0 },
    { glasses: 0, mouth: "smirk", arm: "up", sparkle: true },
    { glasses: -1, mouth: "smile", arm: "up2" },
    { glasses: -3, mouth: "smile", arm: "up2" },
    { eyes: "wink", mouth: "smile" },
    {},
  ],
};

import type { PixelMove } from "../pixelMove";

/** Nhếch mép (Nhây, chỉ khi chạm chơi): playful cheeky smirk lean. 14 frames at 12 fps. */
export const nhechMep: PixelMove = {
  id: "nhech-mep",
  name: "Nhếch mép",
  group: "nhay",
  fps: 12,
  frames: [
    { eyes: "open", mouth: "flat" },
    { lean: 1, eyes: "smirk", mouth: "smirk" },
    { lean: 1, sq: 1, eyes: "smirk", mouth: "smirk", arm: "hip" },
    { lean: 2, sq: 1, eyes: "smirk", mouth: "smirk", arm: "hip", leaf: 1 },
    { lean: 2, sq: 1, eyes: "smirk", mouth: "smirk", arm: "hip", leaf: 1, sparkle: true },
    { lean: 2, sq: 1, eyes: "smirk", mouth: "smirk", arm: "hip" },
    { lean: 1, eyes: "wink", mouth: "smirk", arm: "hip" },
    { lean: 1, eyes: "smirk", mouth: "smirk", arm: "hip", sparkle: true },
    { lean: 1, sq: 1, eyes: "smirk", mouth: "smirk", arm: "hip" },
    { lean: 0, eyes: "smirk", mouth: "smirk", arm: "down" },
    { eyes: "open", mouth: "smile" },
    { sq: 1, eyes: "happy", mouth: "smile" },
    { eyes: "open" },
    {},
  ],
};

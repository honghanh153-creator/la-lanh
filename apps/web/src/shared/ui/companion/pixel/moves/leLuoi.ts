import type { PixelMove } from "../pixelMove";

/** Lè lưỡi (Nhây, chỉ khi chạm chơi): playful tiny tongue blep and wiggle. 14 frames at 12 fps. */
export const leLuoi: PixelMove = {
  id: "le-luoi",
  name: "Lè lưỡi",
  group: "nhay",
  fps: 12,
  frames: [
    { sq: 1, eyes: "happy" },
    { dy: -1, lean: -1, eyes: "wink", mouth: "tongue", leaf: -1 },
    { dy: -2, lean: -1, eyes: "wink", mouth: "tongue", leaf: -1, blush: true },
    { dy: -1, lean: 0, eyes: "happy", mouth: "tongue", leaf: 0, blush: true },
    { dy: -2, lean: 1, eyes: "wink", mouth: "tongue", leaf: 1, blush: true, sparkle: true },
    { dy: -2, lean: 1, eyes: "wink", mouth: "tongue", leaf: 1, blush: true },
    { dy: -1, lean: 0, eyes: "happy", mouth: "tongue", leaf: 0 },
    { sq: 1, lean: -1, eyes: "wink", mouth: "tongue", leaf: -1 },
    { sq: 1, lean: 0, eyes: "happy", mouth: "tongue" },
    { eyes: "happy", mouth: "smile", blush: true },
    { sq: 1, eyes: "happy", mouth: "smile" },
    { eyes: "open", mouth: "smile" },
    { eyes: "open" },
    {},
  ],
};

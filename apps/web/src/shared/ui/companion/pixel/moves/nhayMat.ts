import type { PixelMove } from "../pixelMove";

/** Nháy mắt (Nhây, chỉ khi chạm chơi): cheeky little wink with a sparkle and gentle lean. 13 frames at 12 fps. */
export const nhayMat: PixelMove = {
  id: "nhay-mat",
  name: "Nháy mắt",
  group: "nhay",
  fps: 12,
  frames: [
    { eyes: "open", mouth: "smile" },
    { sq: 1, eyes: "open", lean: 1 },
    { dy: -1, eyes: "wink", mouth: "smirk", lean: 1, sparkle: true },
    { dy: -1, eyes: "wink", mouth: "smirk", lean: 1, sparkle: true, leaf: 1 },
    { eyes: "wink", mouth: "smirk", lean: 1, blush: true },
    { eyes: "wink", mouth: "smirk", lean: 0, blush: true },
    { eyes: "open", mouth: "smile", lean: 0 },
    { dy: -1, eyes: "wink", mouth: "smile", lean: -1, sparkle: true },
    { eyes: "wink", mouth: "smile", lean: -1, leaf: -1 },
    { sq: 1, eyes: "happy", mouth: "smile", blush: true },
    { eyes: "happy", mouth: "smile" },
    { eyes: "open" },
    {},
  ],
};

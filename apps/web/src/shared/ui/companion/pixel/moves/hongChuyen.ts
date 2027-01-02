import type { PixelMove } from "../pixelMove";

/** Hóng chuyện (Nhây, chỉ khi chạm chơi): leans forward eagerly with a warm tea cup listening closely. 18 frames at 12 fps. */
export const hongChuyen: PixelMove = {
  id: "hong-chuyen",
  name: "Hóng chuyện",
  group: "nhay",
  fps: 12,
  frames: [
    { arm: "hold", cup: 0, steam: 0, eyes: "open" },
    { arm: "hold", cup: 1, steam: 1, lean: -1, eyes: "wide", mouth: "o" },
    { arm: "hold", cup: 1, steam: 2, lean: -2, eyes: "wide", mouth: "o", leaf: -1 },
    { arm: "hold", cup: 1, steam: 0, lean: -2, eyes: "wide", mouth: "smirk", leaf: -1 },
    { arm: "hold", cup: 1, steam: 1, lean: -2, eyes: "smirk", mouth: "smirk", dx: -1 },
    { arm: "hold", cup: 1, steam: 2, lean: -1, eyes: "wide", mouth: "o", dx: -1 },
    { arm: "hold", cup: 2, steam: 0, lean: 0, eyes: "wide", mouth: "o" },
    { arm: "hold", cup: 2, steam: 1, lean: 1, eyes: "wide", mouth: "smirk", dx: 1 },
    { arm: "hold", cup: 2, steam: 2, lean: 2, eyes: "smirk", mouth: "smirk", dx: 1, leaf: 1 },
    { arm: "hold", cup: 2, steam: 0, lean: 2, eyes: "smirk", mouth: "smirk", dx: 1 },
    { arm: "hold", cup: 1, steam: 1, lean: 1, eyes: "wide", mouth: "o" },
    { arm: "hold", cup: 1, steam: 2, lean: 0, eyes: "happy", mouth: "smile" },
    { arm: "hold", cup: 2, steam: 0, eyes: "closed", mouth: "o", sq: 1 },
    { arm: "hold", cup: 2, steam: 1, eyes: "closed", mouth: "o", sq: 1 },
    { arm: "hold", cup: 1, steam: 2, eyes: "smirk", mouth: "smirk" },
    { arm: "hold", cup: 0, steam: 0, eyes: "open" },
    { eyes: "open" },
    {},
  ],
};

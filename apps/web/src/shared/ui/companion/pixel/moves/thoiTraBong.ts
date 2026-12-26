import type { PixelMove } from "../pixelMove";

/** Thổi trà bỏng (Lá tự hỏng việc): blows on hot tea, takes an eager sip, tongue gets scalded and fans it. 21 frames at 12 fps. */
export const thoiTraBong: PixelMove = {
  id: "thoi-tra-bong",
  name: "Thổi trà bỏng",
  group: "tu-hong-viec",
  fps: 12,
  frames: [
    { arm: "hold", cup: 0, steam: 0 },
    { arm: "hold", cup: 1, steam: 1, mouth: "o" },
    { arm: "hold", cup: 1, steam: 2, mouth: "o", teaBlow: true },
    { arm: "hold", cup: 1, steam: 0, mouth: "o", teaBlow: true },
    { arm: "hold", cup: 2, steam: 1, eyes: "closed", mouth: "o" },
    { arm: "hold", cup: 3, eyes: "closed", mouth: "o" },
    { arm: "hold", cup: 3, eyes: "wide", mouth: "open", sq: -1 },
    { arm: "hold", cup: 1, eyes: "wide", mouth: "tongue", blush: true, sweat: true, dy: -2 },
    { arm: "up", cup: 0, steam: 2, eyes: "wide", mouth: "tongue", blush: true, sweat: true, dy: -3 },
    { arm: "up2", cup: 0, steam: 0, eyes: "closed", mouth: "tongue", blush: true, sweat: true, dy: -1 },
    { arm: "up", cup: 0, steam: 1, eyes: "closed", mouth: "tongue", blush: true, sweat: true, lean: -1 },
    { arm: "up2", cup: 0, steam: 2, eyes: "closed", mouth: "tongue", blush: true, sweat: true, lean: 1 },
    { arm: "up", cup: 0, steam: 0, eyes: "closed", mouth: "tongue", blush: true, sweat: true, lean: -1 },
    { arm: "up2", cup: 0, steam: 1, eyes: "open", mouth: "o", blush: true, sweat: true },
    { arm: "hold", cup: 0, steam: 2, eyes: "soft", mouth: "flat", blush: true },
    { arm: "hold", cup: 0, steam: 0, eyes: "soft", mouth: "flat", sweat: true },
    { arm: "hold", cup: 0, steam: 1, eyes: "happy", mouth: "smile" },
    { arm: "hold", cup: 0, steam: 2, eyes: "happy" },
    { arm: "hold", cup: 0, eyes: "open" },
    { eyes: "open" },
    {},
  ],
};

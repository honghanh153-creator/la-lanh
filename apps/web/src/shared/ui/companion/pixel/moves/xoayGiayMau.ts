import type { PixelMove } from "../pixelMove";

/** Xoay giấy màu (Vui): twirls left and right tossing colourful confetti bursts. 18 frames at 12 fps. */
export const xoayGiayMau: PixelMove = {
  id: "xoay-giay-mau",
  name: "Xoay giấy màu",
  group: "vui",
  fps: 12,
  frames: [
    { sq: 1, eyes: "happy" },
    { dy: -2, lean: -2, eyes: "happy", arm: "up", confetti: 0 },
    { dy: -4, lean: -1, sq: -1, eyes: "happy", arm: "up2", confetti: 1, mouth: "open" },
    { dy: -5, lean: 0, sq: -1, eyes: "happy", arm: "up2", confetti: 2, sparkle: true, mouth: "open" },
    { dy: -4, lean: 1, sq: -1, eyes: "happy", arm: "up", confetti: 3, mouth: "open" },
    { dy: -2, lean: 2, eyes: "happy", arm: "up", confetti: 0 },
    { sq: 2, lean: 1, eyes: "happy", confetti: 1 },
    { dy: -2, lean: -1, eyes: "happy", arm: "up2", confetti: 2, sparkle: true },
    { dy: -4, lean: -2, sq: -1, eyes: "happy", arm: "up2", confetti: 3, mouth: "open" },
    { dy: -4, lean: 0, eyes: "happy", arm: "up", confetti: 0, sparkle: true },
    { dy: -3, lean: 2, eyes: "happy", arm: "up", confetti: 1 },
    { dy: -1, lean: 1, eyes: "happy", confetti: 2 },
    { sq: 1, eyes: "happy", confetti: 3 },
    { eyes: "happy", confetti: 0 },
    { eyes: "happy", confetti: 1 },
    { eyes: "open", confetti: 2 },
    { eyes: "open" },
    {},
  ],
};

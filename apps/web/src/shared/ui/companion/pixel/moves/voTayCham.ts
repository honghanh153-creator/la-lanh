import type { PixelMove } from "../pixelMove";

/** Vỗ tay chậm (Nhây, chỉ khi chạm chơi): unhurried, deadpan slow claps with tiny sparks. 18 frames at 12 fps. */
export const voTayCham: PixelMove = {
  id: "vo-tay-cham",
  name: "Vỗ tay chậm",
  group: "nhay",
  fps: 12,
  frames: [
    { arm: "hold", eyes: "soft", mouth: "flat" },
    { arm: "hold", eyes: "soft", mouth: "flat" },
    { arm: "clap", eyes: "soft", mouth: "flat", clap: 0, sq: 1 },
    { arm: "clap", eyes: "soft", mouth: "flat", clap: 1 },
    { arm: "hold", eyes: "soft", mouth: "flat" },
    { arm: "hold", eyes: "soft", mouth: "flat" },
    { arm: "clap", eyes: "smirk", mouth: "smirk", clap: 0, sq: 1 },
    { arm: "clap", eyes: "smirk", mouth: "smirk", clap: 1 },
    { arm: "hold", eyes: "smirk", mouth: "smirk" },
    { arm: "hold", eyes: "smirk", mouth: "smirk" },
    { arm: "clap", eyes: "smirk", mouth: "smirk", clap: 0, sq: 1, lean: 1 },
    { arm: "clap", eyes: "smirk", mouth: "smirk", clap: 1, lean: 1 },
    { arm: "hold", eyes: "smirk", mouth: "smirk", lean: 0 },
    { arm: "clap", eyes: "happy", mouth: "smile", clap: 0 },
    { arm: "clap", eyes: "happy", mouth: "smile", clap: 1 },
    { arm: "hold", eyes: "happy", mouth: "smile" },
    { eyes: "open" },
    {},
  ],
};

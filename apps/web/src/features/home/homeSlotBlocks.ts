import type { ComponentType } from "react";

import { LensCards } from "./lensCards/LensCards";

/**
 * Two places on Trang chủ that other lines fill (US-27, #1277). They are empty until a line sets
 * its component below, so with nothing set Trang chủ is exactly what it was. The layout stays here:
 * a line only changes ONE line of `homeSlotBlocks` (this file) and never touches HomePage or homeSlots.tsx.
 *
 *  - pack:   "Gánh hôm nay" (the backpack card), US-29.
 *  - angles: "Mở lá chọn góc" (three cards Nghỉ / Người / Việc), US-30.
 *
 * A block gets only the note date. It owns its own flag, its own privacy notes and its own storage
 * (none, unless its own story says so). If it throws, only that block disappears.
 */
export type HomeSlotProps = { noteDate: string };

export type HomeSlotName = "pack" | "angles";

export const homeSlotBlocks: Record<HomeSlotName, ComponentType<HomeSlotProps> | null> = {
  pack: null,
  // US-30 (#1275): off in code (lensCards/flag.ts), so this renders nothing until a release turns it on.
  angles: LensCards,
};

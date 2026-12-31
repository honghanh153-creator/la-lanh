import type { ComponentType } from "react";

import { BackpackEntryCard } from "../ganh-hom-nay/BackpackEntryCard";
import { GANH_HOM_NAY_ON } from "../ganh-hom-nay/flag";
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
 *
 * `pack` is also drawn while Trang chủ is loading or has no Note (US-29 AC-B02), and then gets no date.
 */
export type HomeSlotProps = { noteDate?: string };

export type HomeSlotName = "pack" | "angles";

export const homeSlotBlocks: Record<HomeSlotName, ComponentType<HomeSlotProps> | null> = {
  // US-29 (#1276): off in code (ganh-hom-nay/flag.ts). Null while off, so no empty wrapper is added (AC-B01).
  pack: GANH_HOM_NAY_ON ? BackpackEntryCard : null,
  // US-30 (#1275): off in code (lensCards/flag.ts), so this renders nothing until a release turns it on.
  angles: LensCards,
};

import type { BackgroundLens } from "../../../shared/api/client";
import type { LensCardId } from "./lensCardsCopy";

/**
 * The three cards map onto angles that already exist in "Đổi góc đọc". The other two angles
 * (communication, energy) stay reachable there. One table, so moving a card to another angle is one line.
 */
export const LENS_CARD_ANGLES: Record<LensCardId, BackgroundLens> = {
  rest: "self_care",
  people: "relationships",
  work: "work",
};

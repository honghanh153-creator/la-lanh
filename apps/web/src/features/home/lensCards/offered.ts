import { LENS_CARDS_ON } from "./flag";
import { LENS_CARDS_COPY, lensCardsCopyReady } from "./lensCardsCopy";

/**
 * True only when the three cards are really on offer: the flag is on AND every sentence is
 * approved. Anything that changes with the cards (US-30 AC-LC-05) asks here, so with the flag off
 * or the copy pending Trang chủ is exactly what it was (AC-LC-02).
 */
export function lensCardsOffered(): boolean {
  return LENS_CARDS_ON && lensCardsCopyReady(LENS_CARDS_COPY);
}

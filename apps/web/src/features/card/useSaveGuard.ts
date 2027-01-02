import { useCallback, useEffect, useRef } from "react";

import { useBackpackLifetime } from "../ganh-hom-nay/useBackpackLifetime";
import { clearShareRasterCache } from "./shareRaster";

/**
 * #1575: a save or share that is still being drawn must not reach the device after the reader has
 * cleared personal data, pressed Che nhanh, hidden or left the page, or changed the picture.
 * Same rule and same listeners as the backpack receipt (US-29 AC-B27 to B29).
 *
 * `startSave()` is called before the PNG is awaited; the function it returns says whether that save
 * is void. A void save hands nothing over and reports no error.
 */
export function useSaveGuard(svg: string | null): () => () => boolean {
  const generation = useRef(0);
  const voidPendingSave = useCallback(() => {
    generation.current += 1;
    clearShareRasterCache();
  }, []);
  useBackpackLifetime(voidPendingSave);
  useEffect(() => voidPendingSave, [voidPendingSave]);
  // A different picture is a different save: the old one must not land.
  useEffect(() => {
    generation.current += 1;
  }, [svg]);

  return useCallback(() => {
    const ticket = generation.current;
    return () => generation.current !== ticket;
  }, []);
}

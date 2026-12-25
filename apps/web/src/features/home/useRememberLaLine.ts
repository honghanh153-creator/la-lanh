import { useEffect, type RefObject } from "react";

import { rememberLaLine, type LaLineEntry, type LaLineWriteOwner } from "../../shared/storage/laLineMemory";

/** The card's own line of Lá: its catalog ids (`la_line`), its Daily and who may write it down. */
export type LaLineShown = LaLineEntry & { issue: string; writer: RefObject<LaLineWriteOwner | null> };

/**
 * W1 (#626): remember a line of Lá on the device once it is really on screen, so the issue's next
 * card says another one. Pass `null` while it is not: a notice holds the bubble, Lá answers a mood,
 * or the line was closed. A line that was never shown is not remembered, so it is still to come.
 */
export function useRememberLaLine(shown: LaLineShown | null): void {
  const { issue, pair, day, appearance, writer } = shown ?? {};
  useEffect(() => {
    if (!issue || !pair || !day || !appearance || !writer) return;
    void rememberLaLine(writer.current, issue, { pair, day, appearance });
  }, [issue, pair, day, appearance, writer]);
}

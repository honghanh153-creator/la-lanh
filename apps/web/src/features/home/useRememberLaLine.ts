import { useEffect } from "react";

import { rememberLaLine, type LaLineEntry, type LaLineWriteOwner } from "../../shared/storage/laLineMemory";

/**
 * The card's own line of Lá: its catalog ids (`la_line`), its Daily, and the owner captured when the
 * request that brought this card started. It is a value, not a ref: a later request must not lend its
 * owner to an earlier answer (Codex P1 on #1396).
 */
export type LaLineShown = LaLineEntry & { issue: string; owner: LaLineWriteOwner | null };

/**
 * W1 (#626): remember a line of Lá on the device once it is really on screen, so the issue's next
 * card says another one. Pass `null` while it is not: a notice holds the bubble, Lá answers a mood,
 * or the line was closed. A line that was never shown is not remembered, so it is still to come.
 */
export function useRememberLaLine(shown: LaLineShown | null): void {
  const { issue, pair, day, appearance, owner } = shown ?? {};
  useEffect(() => {
    if (!issue || !pair || !day || !appearance || !owner) return;
    void rememberLaLine(owner, issue, { pair, day, appearance });
  }, [issue, pair, day, appearance, owner]);
}

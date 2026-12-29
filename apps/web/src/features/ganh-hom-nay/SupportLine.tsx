import { useId, useState } from "react";

import { copy } from "./copy";

/**
 * US-29 AC-B21: on every step, including the reply and the error state. Always visible, never
 * hidden by scrolling or by a step change. The words are the crisis group: the owner approves them.
 */
export function SupportLine() {
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  return (
    <div className="backpack__support" role="note">
      <p>
        {copy("web.backpack.ui.support.line")}{" "}
        <button type="button" className="backpack__support-link" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen((v) => !v)}>
          {copy("web.backpack.ui.support.link")}
        </button>
      </p>
      <p id={bodyId} hidden={!open}>{copy("web.backpack.ui.support.body")}</p>
    </div>
  );
}

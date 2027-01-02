import { useState, type FC } from "react";
import { Link } from "react-router-dom";

import { copy } from "./copy";
import { GANH_HOM_NAY_ON } from "./flag";
import { usePins } from "./usePins";
import "./backpack.css";

export const BACKPACK_PATH = "/ganh-hom-nay";

/** AC-B05: lives in this page's memory only, so opening the app again shows the card as before. */
let foldedThisOpen = false;

/**
 * US-29 AC-B02: the card on Trang chủ. A standalone block that L6's `pack` slot mounts
 * (`homeSlotBlocks.ts`, props `{ noteDate }`, unused here, so the card needs no Note). It keeps nothing on the device: [Để sau] folds the card
 * until the app is opened again, also after leaving Trang chủ and coming back (AC-B05). With the flag
 * off it renders nothing (AC-B01).
 */
export const BackpackEntryCard: FC<{ noteDate?: string }> = () => {
  const [folded, setFolded] = useState(foldedThisOpen);
  const pins = usePins();
  if (!GANH_HOM_NAY_ON || folded) return null;
  return (
    <section className="backpack-card" aria-label={copy("web.backpack.ui.card.title")}>
      <h2>{copy("web.backpack.ui.card.title")}</h2>
      {/* AC-P04: only the count, never a name. Nothing shows while pins are off or empty. */}
      {pins.available && pins.pins.length > 0 ? (
        <p>{copy(pins.pins.length === 1 ? "web.backpack.pin.home_line.one" : "web.backpack.pin.home_line.two")}</p>
      ) : null}
      <div className="backpack__actions">
        <Link className="backpack__primary" to={BACKPACK_PATH}>
          {copy("web.backpack.ui.card.open")}
        </Link>
        <button type="button" className="backpack__quiet" onClick={() => { foldedThisOpen = true; setFolded(true); }}>
          {copy("web.backpack.ui.card.later")}
        </button>
      </div>
    </section>
  );
};

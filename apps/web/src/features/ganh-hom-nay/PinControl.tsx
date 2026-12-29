import { useState, type FC } from "react";

import { localEraseFailedText } from "../profile/historyClearCopy";
import { copy } from "./copy";
import { canPin, MAX_PINS } from "./pin";
import type { ItemCode } from "./items";
import type { PinsState } from "./usePins";

/**
 * US-29 AC-P02, P03, P06: the pin control for the items in the reply. Renders nothing when pins are
 * not available. Pinning asks first: the consent sentence shows before anything is saved, with [Ghim]
 * and [Thôi]. [Bỏ ghim] removes at once; if the store cannot be changed the item stays visible with the
 * erase-failed sentence.
 */
export const PinControl: FC<{ items: readonly ItemCode[]; pins: PinsState }> = ({ items, pins }) => {
  const [asking, setAsking] = useState<ItemCode | null>(null);
  const [note, setNote] = useState<string | null>(null);
  if (!pins.available) return null;

  const pinnable = items.filter((code) => canPin(code));
  const shown = [...new Set([...pins.pins, ...pinnable])];
  if (shown.length === 0) return null;

  const confirm = async (code: ItemCode) => {
    const result = await pins.pin(code);
    setAsking(null);
    // `erased`: the pins were erased while this was waiting. Nothing was saved, and no sentence is
    // owed for something the person chose to erase.
    if (!result.ok && result.reason !== "erased") setNote(result.reason === "full" ? copy("web.backpack.pin.full") : copy("web.backpack.pin.failed"));
    else setNote(null);
  };
  const remove = async (code: ItemCode) => {
    const result = await pins.unpin(code);
    setNote(result.ok || result.reason === "erased" ? null : localEraseFailedText());
  };

  return (
    <div className="backpack__pins">
      {shown.map((code) => {
        const pinned = pins.pins.includes(code);
        const name = copy(`web.backpack.item.${code}.label` as const);
        if (pinned) {
          return (
            <div key={code} className="backpack__pin-row">
              <span>{name}</span>
              <button type="button" onClick={() => void remove(code)}>
                {copy("web.backpack.pin.unpin")}
              </button>
            </div>
          );
        }
        if (asking === code) {
          return (
            <div key={code} className="backpack__pin-row" role="group" aria-label={name}>
              <p>{copy("web.backpack.pin.consent.device")}</p>
              <button type="button" onClick={() => void confirm(code)}>
                {copy("web.backpack.pin.confirm")}
              </button>
              <button type="button" className="backpack__quiet" onClick={() => setAsking(null)}>
                {copy("web.backpack.pin.cancel")}
              </button>
            </div>
          );
        }
        return (
          <div key={code} className="backpack__pin-row">
            <span>{name}</span>
            <button
              type="button"
              onClick={() => (pins.pins.length >= MAX_PINS ? setNote(copy("web.backpack.pin.full")) : setAsking(code))}
            >
              {copy("web.backpack.pin.button")}
            </button>
          </div>
        );
      })}
      {note ? <p role="status">{note}</p> : null}
    </div>
  );
};

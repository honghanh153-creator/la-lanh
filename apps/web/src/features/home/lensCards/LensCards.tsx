import { Moon, PencilSimple, Users } from "@phosphor-icons/react";
import { notifyManager, useQueryClient } from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";

import type { BackgroundLens } from "../../../shared/api/client";
import { useVibe } from "../../../shared/vibe/useVibe";
import { useRememberedSituation } from "../situation/useRememberedSituation";
import "./lens-cards.css";
import { LENS_CARD_ANGLES } from "./lensCardAngles";
import { lensBridge } from "./lensBridge";
import { LENS_CARDS_COPY, type LensCardId, type LensCardsCopy } from "./lensCardsCopy";
import { lensCardsOffered } from "./offered";
import { lensWordsUnchanged } from "./sameWords";

const CARDS: ReadonlyArray<{ id: LensCardId; Icon: typeof Moon }> = [
  { id: "rest", Icon: Moon },
  { id: "people", Icon: Users },
  { id: "work", Icon: PencilSimple },
];

/** Same sentences the picker shows for a slow or failed change of angle (SignalContextPicker, HomePage). */
export const LENS_CARDS_WORKING_TEXT = "Đang đổi góc…";
export const LENS_CARDS_FAILED_TEXT = "Chưa đổi được góc. Note hiện tại vẫn được giữ nguyên; bạn có thể thử lại.";

export function LensCardsView({
  copy = LENS_CARDS_COPY,
  selected,
  pending,
  failed,
  same = false,
  onChoose,
}: {
  copy?: LensCardsCopy;
  selected: string;
  pending: string | null;
  failed: boolean;
  /** The angle on screen reads word for word like the plain note (#1275). */
  same?: boolean;
  onChoose: (angle: BackgroundLens) => void;
}) {
  const known = Object.values(LENS_CARD_ANGLES) as string[];
  const otherAngle = selected !== "auto" && !known.includes(selected);
  return (
    <section aria-labelledby="lens-cards-title" className="lens-cards">
      <h2 id="lens-cards-title">{copy.heading.text}</h2>
      <div className="lens-cards__row" role="group" aria-labelledby="lens-cards-title">
        {CARDS.map(({ id, Icon }) => {
          const angle = LENS_CARD_ANGLES[id];
          return (
            <button
              // Locked, not `disabled`: a disabled button drops the keyboard focus (AC-LC-09).
              aria-disabled={pending !== null || undefined}
              aria-pressed={selected === angle}
              className="lens-cards__card"
              key={id}
              onClick={() => { if (pending === null) onChoose(angle); }}
              style={{ minHeight: "3.5rem", minWidth: "2.75rem" }}
              type="button"
            >
              <Icon aria-hidden="true" />
              <strong>{copy[id].text}</strong>
              {pending === angle ? <small>{LENS_CARDS_WORKING_TEXT}</small> : null}
            </button>
          );
        })}
      </div>
      <p className="lens-cards__note">{copy.note.text}</p>
      {/* Always in the page, so a screen reader hears the sentence when it appears. */}
      <p className="lens-cards__same" role="status">{same ? copy.same.text : null}</p>
      {otherAngle ? <p className="lens-cards__other">{copy.other.text}</p> : null}
      {failed ? <p className="lens-cards__error" role="alert">{LENS_CARDS_FAILED_TEXT}</p> : null}
    </section>
  );
}

function OfferedLensCards() {
  const bridge = useSyncExternalStore(lensBridge.subscribe, lensBridge.getState);
  const client = useQueryClient();
  const { vibe } = useVibe();
  const situation = useRememberedSituation();
  // Follows the cache too: the mood of the day can change what the reader sees without a tap here.
  const same = useSyncExternalStore(
    useCallback((onChange: () => void) => client.getQueryCache().subscribe(notifyManager.batchCalls(onChange)), [client]),
    () => lensWordsUnchanged(client, bridge.selected, vibe, situation),
  );
  return (
    <LensCardsView
      failed={bridge.failed}
      onChoose={(angle) => { lensBridge.request(angle); }}
      pending={bridge.pending}
      same={same && bridge.pending === null && !bridge.failed}
      selected={bridge.selected}
    />
  );
}

const bridgeReady = () => lensBridge.getState().ready;

/** The block that goes into the `angles` slot (a component of `{ noteDate }`).  Renders nothing unless the flag, the approved copy and Trang chủ all agree. */
export function LensCards() {
  const ready = useSyncExternalStore(lensBridge.subscribe, bridgeReady);
  return lensCardsOffered() && ready ? <OfferedLensCards /> : null;
}

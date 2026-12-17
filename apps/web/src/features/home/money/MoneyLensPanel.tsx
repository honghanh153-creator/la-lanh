import { ArrowLeft, Check, Coins } from "@phosphor-icons/react";
import { useEffect, useRef } from "react";

import { MONEY_SITUATION_ORDER } from "./moneyCopy";
import type { MoneyLens } from "./useMoneyLens";

/** Same sentences the picker already shows for a failed or slow change of angle (HomePage, SignalContextPicker). */
export const MONEY_FAILED_TEXT = "Chưa đổi được góc. Note hiện tại vẫn được giữ nguyên; bạn có thể thử lại.";
export const MONEY_WORKING_TEXT = "Đang đổi góc…";

/**
 * The two steps after "Tiền bạc" is chosen: the separate consent, then the four buttons.
 * Choices are buttons only; there is no text field. Every button reuses the picker's option row
 * (min-height 3.5rem, above the 44 px target). Nothing is pre-selected. The heading takes focus
 * when the step changes so a screen reader announces where the reader is.
 */
export function MoneyLensPanel({ money }: { money: MoneyLens }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const { view, copy } = money;
  useEffect(() => {
    if (view !== "list") heading.current?.focus();
  }, [view]);
  if (view === "list") return null;

  const consent = copy.consent;
  const failed = money.failed
    ? <p className="signal-context-sheet__error" role="alert">{MONEY_FAILED_TEXT}</p>
    : null;

  if (view === "consent") {
    if (!consent) return null;
    return <section aria-labelledby="money-lens-consent-title" className="money-lens-panel">
      <h3 id="money-lens-consent-title" ref={heading} tabIndex={-1}>{copy.lensName.text}</h3>
      <p className="signal-context-sheet__intro">{consent.text.text}</p>
      <div aria-labelledby="money-lens-consent-title" className="signal-context-sheet__options" role="group">
        <button className="signal-context-sheet__option" disabled={money.busy} onClick={money.accept} type="button">
          <span><Check aria-hidden="true" /></span>
          <span><strong>{consent.accept.text}</strong>{money.busy ? <small>{MONEY_WORKING_TEXT}</small> : null}</span>
        </button>
        <button className="signal-context-sheet__option" disabled={money.busy} onClick={money.back} type="button">
          <span><ArrowLeft aria-hidden="true" /></span>
          <span><strong>{consent.decline.text}</strong></span>
        </button>
      </div>
      {failed}
    </section>;
  }

  return <section aria-labelledby="money-lens-topics-title" className="money-lens-panel">
    <h3 id="money-lens-topics-title" ref={heading} tabIndex={-1}>{copy.lensName.text}</h3>
    <div aria-labelledby="money-lens-topics-title" className="signal-context-sheet__options" role="group">
      {MONEY_SITUATION_ORDER.map((situation) => <button
        className="signal-context-sheet__option"
        disabled={money.busy}
        key={situation}
        onClick={() => money.choose(situation)}
        type="button"
      >
        <span><Coins aria-hidden="true" /></span>
        <span><strong>{copy.situations[situation].text}</strong>{money.pendingSituation === situation ? <small>{MONEY_WORKING_TEXT}</small> : null}</span>
      </button>)}
      <button className="signal-context-sheet__option" disabled={money.busy} onClick={money.back} type="button">
        <span><ArrowLeft aria-hidden="true" /></span>
        <span><strong>{copy.back.text}</strong></span>
      </button>
    </div>
    {failed}
  </section>;
}

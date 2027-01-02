import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { QuickHideButton } from "../../shared/privacy/QuickHideButton";
import { composeReply, WANTS, WEIGHTS, type Want, type Weight } from "./composeReply";
import { copy, type CopyId } from "./copy";
import { ItemGlyph } from "./ItemGlyph";
import { COMMON_ITEMS, ITEM_CODES, itemIds, MAX_ITEMS, type ItemCode } from "./items";
import { REST_PATH } from "./paths";
import { PinControl } from "./PinControl";
import { ReceiptSection } from "./ReceiptSection";
import { SupportLine } from "./SupportLine";
import { useBackpackLifetime } from "./useBackpackLifetime";
import { usePins } from "./usePins";
import "./backpack.css";

type Step = "items" | "weight" | "want" | "reply";

const HOME_PATH = "/home";

const label = (id: CopyId) => copy(id);

/**
 * US-29 "Gánh hôm nay": three steps of buttons, then Lá's answer. Everything is built in this page's
 * own memory (React state). Nothing is read from or written to storage, the URL, history state or the
 * network, and there is no text field (AC-B22, AC-B25, AC-B26). When the page is hidden, left, restored
 * from the back/forward cache, or Che nhanh / "clear personal data" fires, the pick is dropped (AC-B27 to B29).
 */
export function BackpackPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("items");
  const [items, setItems] = useState<ItemCode[]>([]);
  const [weight, setWeight] = useState<Weight | null>(null);
  const [want, setWant] = useState<Want | null>(null);
  const [variant, setVariant] = useState(0);
  const [showMore, setShowMore] = useState(false);
  const [limitHit, setLimitHit] = useState(false);
  const [listenerOpen, setListenerOpen] = useState(false);
  const [offerPicked, setOfferPicked] = useState<"step" | "light" | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const pins = usePins();
  const preselected = useRef(false);

  const reset = () => {
    setStep("items");
    setItems([]);
    setWeight(null);
    setWant(null);
    setVariant(0);
    setShowMore(false);
    setLimitHit(false);
    setListenerOpen(false);
    setOfferPicked(null);
    setCopied(null);
    // The pick was just dropped (AC-B27). Pinned items are pre-selected only when the page opens, so
    // from here on never again, and a read that began before this reset is dropped and redone.
    preselected.current = true;
    pins.fence();
  };
  useBackpackLifetime(reset);

  // AC-P07: pinned items come pre-selected, once, if the reader has not picked anything yet.
  useEffect(() => {
    if (preselected.current || pins.pins.length === 0) return;
    preselected.current = true;
    setItems((current) => (current.length === 0 ? pins.pins : current));
  }, [pins.pins]);

  // Move focus to the step's heading so a keyboard or screen-reader user lands on the new step.
  // Each step starts at the top, so its title is never under the sticky support line (AC-B21, B34).
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    document.documentElement.scrollTop = 0;
  }, [step]);

  const reply = useMemo(
    () => (step === "reply" && weight && want && items.length ? composeReply({ items, weight, want, variant }) : null),
    [step, weight, want, items, variant],
  );

  const toggle = (code: ItemCode) => {
    setLimitHit(false);
    setItems((current) => {
      if (current.includes(code)) return current.filter((c) => c !== code);
      if (code === "unnamed") return ["unnamed"];
      const without = current.filter((c) => c !== "unnamed");
      if (without.length >= MAX_ITEMS) {
        setLimitHit(true);
        return without;
      }
      return [...without, code];
    });
  };

  const visibleItems = showMore ? ITEM_CODES.filter((c) => c !== "unnamed") : COMMON_ITEMS;
  const withUnnamed = [...visibleItems, "unnamed" as ItemCode];

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
    } catch {
      setCopied(`failed:${key}`);
    }
  };

  return (
    <main className="backpack" aria-labelledby="backpack-title">
      {/* US-28 AC-CN01/CN09: above the support line, so that sticky line never covers the button. */}
      <QuickHideButton />
      <SupportLine />
      <h1 id="backpack-title" ref={heading} tabIndex={-1} className="backpack__title">
        {step === "items" && label("web.backpack.ui.items.title")}
        {step === "weight" && label("web.backpack.ui.weight.title")}
        {step === "want" && label("web.backpack.ui.want.title")}
        {step === "reply" && label("web.backpack.ui.reply.title")}
      </h1>

      {step !== "items" ? (
        <p className="backpack__glyphs" aria-hidden="true">
          {items.map((code) => (
            <ItemGlyph key={code} code={code} />
          ))}
        </p>
      ) : null}

      {step === "items" ? (
        <section className="backpack__panel">
          <div className="backpack__options" role="group" aria-label={label("web.backpack.ui.items.title")}>
            {withUnnamed.map((code) => (
              <button key={code} type="button" aria-pressed={items.includes(code)} onClick={() => toggle(code)}>
                {label(itemIds(code).label)}
              </button>
            ))}
          </div>
          {!showMore ? (
            <button type="button" className="backpack__quiet" onClick={() => setShowMore(true)}>
              {label("web.backpack.ui.items.more")}
            </button>
          ) : null}
          <p className="backpack__hint" role="status">
            {limitHit ? label("web.backpack.ui.items.limit") : ""}
          </p>
          <div className="backpack__actions">
            <button type="button" className="backpack__primary" disabled={items.length === 0} onClick={() => setStep("weight")}>
              {label("web.backpack.ui.next")}
            </button>
            <button type="button" className="backpack__quiet" onClick={() => void navigate(HOME_PATH)}>
              {label("web.backpack.ui.reply.later")}
            </button>
          </div>
        </section>
      ) : null}

      {step === "weight" ? (
        <section className="backpack__panel">
          <div className="backpack__options" role="group" aria-label={label("web.backpack.ui.weight.title")}>
            {WEIGHTS.map((w) => (
              <button
                key={w}
                type="button"
                aria-pressed={weight === w}
                onClick={() => {
                  setWeight(w);
                  setStep("want");
                }}
              >
                {label(`web.backpack.weight.${w}.label` as CopyId)}
              </button>
            ))}
          </div>
          <button type="button" className="backpack__quiet" onClick={() => setStep("items")}>
            {label("web.backpack.ui.back")}
          </button>
        </section>
      ) : null}

      {step === "want" ? (
        <section className="backpack__panel">
          <div className="backpack__options" role="group" aria-label={label("web.backpack.ui.want.title")}>
            {WANTS.map((w) => (
              <button
                key={w}
                type="button"
                aria-pressed={want === w}
                onClick={() => {
                  setWant(w);
                  setVariant(0);
                  setOfferPicked(null);
                  setListenerOpen(false);
                  setStep("reply");
                }}
              >
                {label(`web.backpack.want.${w}.label` as CopyId)}
              </button>
            ))}
          </div>
          <button type="button" className="backpack__quiet" onClick={() => setStep("weight")}>
            {label("web.backpack.ui.back")}
          </button>
        </section>
      ) : null}

      {reply ? (
        <section className="backpack__panel backpack__reply" aria-live="polite">
          {reply.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}

          {reply.offers.length ? (
            <div role="group" aria-label={reply.offerHeading ?? undefined} className="backpack__offers">
              {reply.offerHeading ? <p className="backpack__offer-heading">{reply.offerHeading}</p> : null}
              {reply.offers.map((offer) => (
                <button key={offer.kind} type="button" aria-pressed={offerPicked === offer.kind} onClick={() => setOfferPicked(offer.kind)}>
                  <strong>{offer.label}</strong>
                  <span>{offer.text}</span>
                </button>
              ))}
            </div>
          ) : null}

          {reply.template ? (
            <div className="backpack__template">
              <p className="backpack__offer-heading">{label("web.backpack.ui.sentence_label")}</p>
              <p className="backpack__sentence">{reply.template.text}</p>
              {reply.template.exit ? <p className="backpack__hint">{reply.template.exit}</p> : null}
              <button type="button" onClick={() => void copyText(reply.template!.text, "template")}>
                {copied === "template" ? label("web.backpack.ui.copied") : label("web.backpack.ui.copy")}
              </button>
              {copied === "failed:template" ? <p className="backpack__hint">{label("web.backpack.ui.copy_failed")}</p> : null}
            </div>
          ) : null}

          {reply.listener ? (
            <div className="backpack__template">
              <button type="button" className="backpack__quiet" aria-expanded={listenerOpen} onClick={() => setListenerOpen((v) => !v)}>
                {reply.listener.button}
              </button>
              {listenerOpen ? (
                <>
                  <p className="backpack__sentence">{reply.listener.sentence}</p>
                  <p className="backpack__hint">{reply.listener.nobody}</p>
                  <button type="button" onClick={() => void copyText(reply.listener!.sentence, "listener")}>
                    {copied === "listener" ? label("web.backpack.ui.copied") : label("web.backpack.ui.copy")}
                  </button>
                  {copied === "failed:listener" ? <p className="backpack__hint">{label("web.backpack.ui.copy_failed")}</p> : null}
                </>
              ) : null}
            </div>
          ) : null}

          <div className="backpack__actions">
            <button type="button" onClick={() => void navigate(REST_PATH)}>
              {label("web.backpack.ui.reply.sit")}
            </button>
            {reply.canChange ? (
              <button
                type="button"
                onClick={() => {
                  setVariant((v) => v + 1);
                  setOfferPicked(null);
                }}
              >
                {label("web.backpack.ui.reply.change")}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => {
                setVariant(0);
                setStep("items");
              }}
            >
              {label("web.backpack.ui.reply.not_mine")}
            </button>
            <button type="button" className="backpack__quiet" onClick={() => void navigate(HOME_PATH)}>
              {label("web.backpack.ui.reply.later")}
            </button>
          </div>
          <ReceiptSection key={items.join("+") + weight} items={items} weight={weight!} />
          <PinControl items={items} pins={pins} />
          {/* Neither sentence is true until the pins were read: not while loading, not after a failed read. */}
          {!pins.available || pins.status === "ready" ? (
            <p className="backpack__hint">
              {pins.available && pins.pins.length > 0 ? label("web.backpack.reply.truth_pinned") : reply.truth}
            </p>
          ) : null}
        </section>
      ) : null}
    </main>
  );
}

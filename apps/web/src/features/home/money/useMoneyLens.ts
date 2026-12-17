import { useCallback, useEffect, useRef, useState } from "react";

import {
  acceptMoneyConsent,
  ApiProblem,
  getMoneyConsentStatus,
  getMoneyReading,
  type MoneySituation,
  type ReadingProjection,
} from "../../../shared/api/client";
import { MONEY_LENS_ON } from "./flag";
import { MONEY_COPY, moneyCopyReady, type MoneyCopySet } from "./moneyCopy";

export type MoneyView = "list" | "consent" | "topics";

export type MoneyLens = {
  /** True only when the lens may be offered right now. False means the picker is unchanged. */
  available: boolean;
  view: MoneyView;
  /** The consent or the reading is being sent; the sheet must not close meanwhile. */
  busy: boolean;
  /** The sub-story being sent, for the button that shows progress. In memory only. */
  pendingSituation: MoneySituation | null;
  failed: boolean;
  copy: MoneyCopySet;
  open: () => void;
  back: () => void;
  accept: () => void;
  choose: (situation: MoneySituation) => void;
};

type Probe =
  | { state: "idle" }
  | { state: "ready"; consented: boolean }
  | { state: "unavailable" };

/**
 * #712: the money lens inside "Đổi góc đọc". Everything here is in React state: no storage, URL,
 * query cache or timer-driven retry. Fails closed in three places, each of which hides the lens:
 * the build flag, the approved copy, and the server (the status route answers 404 while its switch
 * is off, and any error or an unknown consent version reads as "not offered").
 *
 * Nothing is sent until the reader presses a button: the status is asked when the sheet opens, the
 * consent is sent only by the accept button, the reading only by one of the four buttons. Declining
 * or going back sends nothing, so the plain note stays as it was.
 */
export function useMoneyLens<Stamp>({
  sheetOpen,
  stamp,
  onReading,
  onWithdrawn,
  enabled = MONEY_LENS_ON,
  copy = MONEY_COPY,
}: {
  sheetOpen: boolean;
  /** Read when a reading is asked for (which session and chart the screen showed), handed back with the answer. */
  stamp: () => Stamp;
  /** Gets the reading the moment it arrives; the owner of the screen decides whether it is still current. */
  onReading: (projection: ReadingProjection, stamp: Stamp) => void;
  /**
   * The server says there is no consent any more (a status answer with consented=false, or a 403 on a
   * reading): the owner of the screen must erase any money reading it shows and drop answers still on
   * their way (US-03 §25 AC-MONEY-03).
   */
  onWithdrawn?: () => void;
  enabled?: boolean;
  copy?: MoneyCopySet;
}): MoneyLens {
  const active = enabled && moneyCopyReady(copy);
  const [probe, setProbe] = useState<Probe>({ state: "idle" });
  const [view, setView] = useState<MoneyView>("list");
  const [pending, setPending] = useState<MoneySituation | "consent" | null>(null);
  const [failed, setFailed] = useState(false);
  const control = useRef<AbortController | null>(null);
  const onReadingRef = useRef(onReading);
  onReadingRef.current = onReading;
  const stampRef = useRef(stamp);
  stampRef.current = stamp;
  const onWithdrawnRef = useRef(onWithdrawn);
  onWithdrawnRef.current = onWithdrawn;
  const version = copy.consent?.version ?? "";

  // Leaving the screen cancels whatever is on its way; its answer is dropped.
  useEffect(() => () => control.current?.abort(), []);

  // Ask once per opening of the sheet. Closing or leaving cancels it and forgets every choice.
  useEffect(() => {
    if (!active || !sheetOpen) {
      control.current?.abort();
      control.current = null;
      setProbe({ state: "idle" });
      setView("list");
      setPending(null);
      setFailed(false);
      return undefined;
    }
    const controller = new AbortController();
    control.current = controller;
    getMoneyConsentStatus(controller.signal).then(
      (status) => {
        if (controller.signal.aborted) return;
        // A version the owner has not approved here can never be accepted: not offered.
        setProbe(status.version === version ? { state: "ready", consented: status.consented } : { state: "unavailable" });
        // Consent gone elsewhere: any money reading still on screen goes with it.
        if (!status.consented) onWithdrawnRef.current?.();
      },
      () => {
        if (!controller.signal.aborted) setProbe({ state: "unavailable" });
      },
    );
    return () => controller.abort();
  }, [active, sheetOpen, version]);

  const open = useCallback(() => {
    if (probe.state !== "ready") return;
    setFailed(false);
    setView(probe.consented ? "topics" : "consent");
  }, [probe]);

  const back = useCallback(() => {
    if (pending !== null) return;
    setFailed(false);
    setView("list");
  }, [pending]);

  const accept = useCallback(() => {
    if (!active || probe.state !== "ready" || view !== "consent" || pending !== null) return;
    const controller = new AbortController();
    control.current = controller;
    setFailed(false);
    setPending("consent");
    acceptMoneyConsent(version, controller.signal).then(
      () => {
        if (controller.signal.aborted) return;
        setProbe({ state: "ready", consented: true });
        setPending(null);
        setView("topics");
      },
      () => {
        if (controller.signal.aborted) return;
        setPending(null);
        setFailed(true);
      },
    );
  }, [active, probe, view, pending, version]);

  const choose = useCallback((situation: MoneySituation) => {
    if (!active || probe.state !== "ready" || !probe.consented || view !== "topics" || pending !== null) return;
    const controller = new AbortController();
    control.current = controller;
    const asked = stampRef.current();
    setFailed(false);
    setPending(situation);
    getMoneyReading(situation, controller.signal).then(
      (projection) => {
        if (controller.signal.aborted) return;
        setPending(null);
        setView("list");
        onReadingRef.current(projection, asked);
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setPending(null);
        // The server no longer holds a consent (withdrawn elsewhere): ask again, never reuse it.
        if (error instanceof ApiProblem && error.status === 403) {
          setProbe({ state: "ready", consented: false });
          setView("consent");
          onWithdrawnRef.current?.();
          return;
        }
        setFailed(true);
      },
    );
  }, [active, probe, view, pending]);

  return {
    available: active && probe.state === "ready",
    view,
    busy: pending !== null,
    pendingSituation: pending !== null && pending !== "consent" ? pending : null,
    failed,
    copy,
    open,
    back,
    accept,
    choose,
  };
}

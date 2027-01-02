import { act } from "@testing-library/react";
import { vi } from "vitest";

import { QUICK_HIDE_EVENT } from "../../shared/privacy/quickHide";
import { PERSONAL_DATA_CLEARED_EVENT } from "../../shared/storage/clearPersonalData";

/** Test support for #1575: a PNG that is still being drawn, what can interrupt it, and what would reach the device. */
export const INTERRUPTIONS: [string, (unmount: () => void) => void][] = [
  ["personal data cleared", () => window.dispatchEvent(new Event(PERSONAL_DATA_CLEARED_EVENT))],
  ["Che nhanh", () => window.dispatchEvent(new CustomEvent(QUICK_HIDE_EVENT))],
  ["page hidden", () => {
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
    Reflect.deleteProperty(document, "visibilityState");
  }],
  ["page left (pagehide)", () => window.dispatchEvent(new Event("pagehide"))],
  ["page removed", (unmount) => unmount()],
];

export function pendingPng() {
  let resolve!: (file: File) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<File>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return {
    promise,
    finish: () => act(async () => {
      resolve(new File(["x"], "the.png", { type: "image/png" }));
      await promise;
    }),
    fail: () => act(async () => {
      reject(new Error("late"));
      await promise.catch(() => undefined);
    }),
  };
}

/** Call after `userEvent.setup()`; call `restore()` when the test ends. */
export function watchDelivery() {
  const createUrl = vi.fn(() => "blob:x");
  const share = vi.fn(() => Promise.resolve());
  URL.createObjectURL = createUrl;
  URL.revokeObjectURL = vi.fn();
  const clicks = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
  Object.defineProperty(navigator, "canShare", { configurable: true, value: () => true });
  Object.defineProperty(navigator, "share", { configurable: true, value: share });
  return {
    createUrl,
    clicks,
    share,
    restore: () => {
      clicks.mockRestore();
      Reflect.deleteProperty(navigator, "canShare");
      Reflect.deleteProperty(navigator, "share");
    },
  };
}

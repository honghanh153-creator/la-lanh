import { useLayoutEffect, useSyncExternalStore, type KeyboardEvent } from "react";

/**
 * Who can show "Che nhanh" right now: the page's row, and any sheet open over the page (#1278).
 * A sheet keeps the focus inside itself, so the page's button cannot be reached while one is open;
 * the sheet then shows the button and the page's row hides its own, so there is always exactly one.
 */
type Hosts = { page: number; sheet: number };

let hosts: Hosts = { page: 0, sheet: 0 };
const listeners = new Set<() => void>();

function change(kind: keyof Hosts, by: number) {
  hosts = { ...hosts, [kind]: hosts[kind] + by };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export const useHideHosts = () => useSyncExternalStore(subscribe, () => hosts);

/** Counts the calling component as a place that shows the button, from before paint to unmount. */
export function useAsHideHost(kind: keyof Hosts) {
  useLayoutEffect(() => {
    change(kind, 1);
    return () => change(kind, -1);
  }, [kind]);
}

/**
 * One Tab step inside a sheet that holds the Che nhanh button (always its first stop). Safari skips buttons on Tab by
 * default, so leaving the step to the browser would pass the button by, or leave the sheet. True when the step was made;
 * false leaves a sheet without the button exactly as it was.
 */
export function stepToHide(event: KeyboardEvent<HTMLElement>, stops: HTMLElement[]): boolean {
  if (!stops[0]?.classList.contains("quick-hide__button")) return false;
  event.preventDefault();
  const from = stops.indexOf(document.activeElement as HTMLElement);
  const to = event.shiftKey ? (from < 0 ? -1 : from - 1) : (from + 1) % stops.length;
  stops.at(to)?.focus();
  return true;
}

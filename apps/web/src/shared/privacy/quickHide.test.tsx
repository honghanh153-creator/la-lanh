import { act, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { QUICK_HIDE_EVENT, requestQuickHide, useQuickHideClearer } from "./quickHide";

function Clearer({ clear }: { clear: () => void }) {
  useQuickHideClearer(clear);
  return null;
}

// US-28 AC-CN08: one shared event, every registered clearer runs once.
describe("quickHide", () => {
  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it("names the event the other lines listen for", () => {
    expect(QUICK_HIDE_EVENT).toBe("la-lanh-quick-hide");
  });

  it("runs every registered clearer once per request, with no data in the event", () => {
    const a = vi.fn();
    const b = vi.fn();
    const seen: Event[] = [];
    const spy = (event: Event) => seen.push(event);
    window.addEventListener(QUICK_HIDE_EVENT, spy);
    render(<><Clearer clear={a} /><Clearer clear={b} /></>);
    act(() => requestQuickHide());
    window.removeEventListener(QUICK_HIDE_EVENT, spy);
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
    expect((seen[0] as CustomEvent).detail).toBeNull();
  });

  it("does not run a clearer after its screen is gone", () => {
    const clear = vi.fn();
    const { unmount } = render(<Clearer clear={clear} />);
    unmount();
    act(() => requestQuickHide());
    expect(clear).not.toHaveBeenCalled();
  });

  it("lets the other clearers run when one throws", () => {
    const after = vi.fn();
    render(<><Clearer clear={() => { throw new Error("boom"); }} /><Clearer clear={after} /></>);
    act(() => requestQuickHide());
    expect(after).toHaveBeenCalledTimes(1);
  });

  it("always calls the newest clearer, so state it closes over is the current state", async () => {
    const seen: string[] = [];
    function Screen() {
      const [typed, setTyped] = useState("");
      useQuickHideClearer(() => seen.push(typed));
      return <input aria-label="ô" onChange={(event) => setTyped(event.target.value)} value={typed} />;
    }
    const { getByLabelText } = render(<Screen />);
    await userEvent.type(getByLabelText("ô"), "chữ thử");
    act(() => requestQuickHide());
    expect(seen).toEqual(["chữ thử"]);
  });

  it("writes no storage and sends no request", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("no network expected"));
    render(<Clearer clear={() => {}} />);
    act(() => requestQuickHide());
    expect({ ...localStorage, ...sessionStorage }).toEqual({});
    expect(document.cookie).toBe("");
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});

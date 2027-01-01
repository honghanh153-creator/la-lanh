import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, Link } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RestPage } from "./RestPage";
import restCss from "./rest-page.css?raw";

// US-27 AC-HG10, HG11, HG12: the rest page is read-and-breathe only, holds a place for an approved
// support line and writes nothing. The flags stay false in the app (compact.test.tsx).
const state = vi.hoisted(() => ({ line: null as string | null }));
vi.mock("./flag", () => ({ HOME_COMPACT_ON: false, homeCompactOn: () => true }));
vi.mock("./copy", async (original) => {
  const actual = await original<typeof import("./copy")>();
  return { HOME_COMPACT_COPY: actual.HOME_COMPACT_COPY, get REST_SUPPORT_LINE() { return state.line; } };
});

const { HOME_COMPACT_COPY: copy, REST_SUPPORT_LINE: REAL_LINE } = await vi.importActual<typeof import("./copy")>("./copy");

function Where() {
  const { pathname, search, hash } = useLocation();
  return <p data-testid="where">{`${pathname}${search}${hash}`}</p>;
}

function renderAt(path: string) {
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/nghi" element={<RestPage />} />
        <Route path="/home" element={<Link to="/nghi">vào</Link>} />
      </Routes>
      <Where />
    </MemoryRouter>,
  );
  return view;
}

const page = () => document.querySelector("main.rest-page")!;

beforeEach(() => { state.line = REAL_LINE; });
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("trang Nghỉ", () => {
  it("shows only the reviewed words and one way back: no task, input, button, counter or other sentence (HG10)", () => {
    renderAt("/nghi");
    // An exact allowlist: any added sentence (an order, a streak, a support line nobody approved) fails here.
    expect(Array.from(page().children).map((el) => el.textContent)).toEqual([copy.restTitle, copy.restLine1, "", copy.restBreath, copy.restBack]);
    expect(page().querySelectorAll("input, textarea, select, button, form, [contenteditable], [role=textbox], [role=timer], [role=progressbar], time, progress, meter")).toHaveLength(0);
    expect(Array.from(page().querySelectorAll("a")).map((a) => a.getAttribute("href"))).toEqual(["/home"]);
    expect(page().textContent).not.toMatch(/\d/);
    expect(page().querySelector(".rest-page__breath")).toHaveAttribute("aria-hidden", "true");
  });

  it("starts no repeating timer (HG10)", () => {
    const interval = vi.spyOn(window, "setInterval");
    const frame = vi.spyOn(window, "requestAnimationFrame");
    renderAt("/nghi");
    expect(interval).not.toHaveBeenCalled();
    expect(frame).not.toHaveBeenCalled();
  });

  it("has no client support sentence yet, so it shows no notice at all (HG11)", () => {
    expect(REAL_LINE).toBeNull();
    renderAt("/nghi");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
    expect(document.querySelector(".crisis-notice")).toBeNull();
  });

  it("shows the support line through CrisisNotice once there is one, word for word (HG11)", () => {
    state.line = "__dong-thu-khong-phai-cau-that__"; // a test token, not a support sentence
    renderAt("/nghi");
    const notice = screen.getByRole("alert");
    expect(notice).toHaveClass("crisis-notice", "rest-page__support");
    expect(notice.textContent).toBe(state.line);
    expect(page().contains(notice)).toBe(true);
  });

  it("writes and sends nothing on the way in, while open and on the way out, and the address is only /nghi (HG12)", () => {
    const effects: string[] = [];
    for (const name of ["setItem", "removeItem", "clear"] as const) vi.spyOn(Storage.prototype, name).mockImplementation(() => { effects.push(`storage.${name}`); });
    vi.stubGlobal("indexedDB", { open: () => effects.push("indexedDB.open"), deleteDatabase: () => effects.push("indexedDB.delete") });
    vi.spyOn(document, "cookie", "set").mockImplementation(() => { effects.push("cookie"); });
    vi.stubGlobal("fetch", () => { effects.push("fetch"); return Promise.reject(new Error("no network expected")); });
    vi.spyOn(XMLHttpRequest.prototype, "open").mockImplementation(() => { effects.push("xhr"); });
    vi.stubGlobal("navigator", Object.create(navigator, { sendBeacon: { value: () => effects.push("beacon") } }));

    renderAt("/home");
    fireEvent.click(screen.getByRole("link", { name: "vào" }));
    expect(screen.getByRole("heading", { level: 1, name: copy.restTitle })).toHaveFocus();
    expect(screen.getByTestId("where").textContent).toBe("/nghi");
    fireEvent.click(screen.getByRole("link", { name: copy.restBack }));
    expect(screen.getByTestId("where").textContent).toBe("/home");
    expect(effects).toEqual([]);
  });

  it("has only static words when motion is off: the circle is not drawn (HG10)", () => {
    const css = restCss.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.rest-page__breath\s*\{\s*display:\s*none;\s*\}\s*\}/);
    expect(css).toMatch(/\.app-shell\[data-motion="paused"\]\s+\.rest-page__breath\s*\{\s*display:\s*none;\s*\}/);
  });
});

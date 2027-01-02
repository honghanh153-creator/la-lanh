import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { createMemoryRouter, Link, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { NeutralPage } from "../../shared/privacy/NeutralPage";
import { NEUTRAL_PATH } from "../../shared/privacy/paths";
import { requestQuickHide } from "../../shared/privacy/quickHide";
import { BackpackPage } from "./BackpackPage";
import { BACKPACK_COPY } from "./copy";
import { setPinBackend } from "./pin";

// US-28 AC-CN09 on the real backpack page with the real button and the real shared event.
// The real switches stay off (flag.test.ts, shared/privacy/flag.test.ts); this file turns them on only here.
const switches = vi.hoisted(() => ({ quickHide: true }));
vi.mock("../../shared/privacy/flag", () => ({ QUICK_HIDE_ON: false, quickHideOn: () => switches.quickHide }));
vi.mock("./flag", () => ({ GANH_HOM_NAY_ON: true, GHIM_BA_LO_ON: true }));

const text = (id: keyof typeof BACKPACK_COPY) => BACKPACK_COPY[id];
const ITEM = "Đồ án, bài tập lớn";
const EXTRA_ITEM = "Phòng trọ, bạn cùng phòng";
const WEIGHT = "Nặng";
const WANT = "Một bước đầu";

let pinned: string[] = [];
let stored: string[][] = [];

beforeEach(() => {
  switches.quickHide = true;
  pinned = [];
  stored = [];
  localStorage.clear();
  sessionStorage.clear();
  setPinBackend(null);
});
afterEach(() => {
  setPinBackend(null);
  vi.restoreAllMocks();
});

function usePinStore(codes: string[]) {
  pinned = [...codes];
  setPinBackend({
    load: () => Promise.resolve([...pinned]),
    save: (next) => { pinned = [...next]; stored.push([...next]); return Promise.resolve(); },
    clear: () => { pinned = []; stored.push([]); return Promise.resolve(); },
  });
}

function open() {
  const router = createMemoryRouter(
    [
      { path: "/truoc", element: <Link to="/ganh-hom-nay">vào</Link> },
      { path: "/ganh-hom-nay", element: <BackpackPage /> },
      { path: NEUTRAL_PATH, element: <NeutralPage /> },
    ],
    { initialEntries: ["/truoc", "/ganh-hom-nay"], initialIndex: 1 },
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

const press = (user: UserEvent, name: string | RegExp) => user.click(screen.getByRole("button", { name }));
const pressedButtons = () => Array.from(document.querySelectorAll('[aria-pressed="true"]')).map((node) => node.textContent);
const title = () => screen.getByRole("heading", { level: 1 }).textContent;

const STEPS = ["items", "weight", "want", "reply"] as const;
type Step = (typeof STEPS)[number];

/** Walks to a step with something chosen on the way: two items (one from [Thêm món]), a weight, a want. */
async function walkTo(user: UserEvent, step: Step) {
  await press(user, ITEM);
  await press(user, text("web.backpack.ui.items.more"));
  await press(user, EXTRA_ITEM);
  if (step === "items") return;
  await press(user, text("web.backpack.ui.next"));
  if (step === "weight") return;
  await press(user, WEIGHT);
  if (step === "want") return;
  await press(user, WANT);
}

describe("Che nhanh on the backpack (US-28 AC-CN09, US-29 AC-B29)", () => {
  it.each(STEPS)("step %s: one button above the support line; one press, neutral page; Back shows an empty pick", async (step) => {
    const user = userEvent.setup();
    const router = open();
    await walkTo(user, step);

    const button = screen.getByRole("button", { name: "Che nhanh" });
    const support = screen.getByRole("note");
    expect(button.compareDocumentPosition(support) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const chosen = document.body.textContent ?? "";
    await user.click(button);

    expect(await screen.findByRole("heading", { level: 1, name: "Đã che màn hình." })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(NEUTRAL_PATH);
    expect(router.state.location.state).toBeNull();
    expect(router.state.historyAction).toBe("REPLACE");
    expect(document.body.textContent).not.toContain(ITEM);
    expect(chosen).not.toBe(document.body.textContent);

    // The backpack entry was replaced: Back lands before it, and opening the backpack again is empty.
    await act(() => router.navigate(-1));
    await user.click(await screen.findByRole("link", { name: "vào" }));
    expect(title()).toBe(text("web.backpack.ui.items.title"));
    expect(pressedButtons()).toEqual([]);
    expect(screen.queryByRole("button", { name: EXTRA_ITEM })).toBeNull();
    expect(screen.getByRole("button", { name: text("web.backpack.ui.next") })).toBeDisabled();
  });

  // The page stays mounted here (the shared event alone, no leaving), so only the registered clearer
  // can empty it: without useQuickHideClearer these go red.
  it.each(STEPS)("step %s: the shared event drops the items and the weight, with the page still open", async (step) => {
    const user = userEvent.setup();
    open();
    await walkTo(user, step);
    act(() => requestQuickHide());

    expect(title()).toBe(text("web.backpack.ui.items.title"));
    expect(pressedButtons()).toEqual([]);
    expect(screen.queryByRole("button", { name: EXTRA_ITEM })).toBeNull();
    expect(screen.getByRole("button", { name: text("web.backpack.ui.next") })).toBeDisabled();

    // Nothing waits further along the flow: no weight and no want is still marked.
    await press(user, "Thi");
    await press(user, text("web.backpack.ui.next"));
    expect(pressedButtons()).toEqual([]);
    await press(user, WEIGHT);
    expect(pressedButtons()).toEqual([]);
  });

  it("drops the choices made on the answer too: offer, listener line, copied mark, receipt, limit hint", async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    open();
    await walkTo(user, "reply");
    const offer = document.querySelector<HTMLButtonElement>(".backpack__offers button");
    const listener = document.querySelector<HTMLButtonElement>(".backpack__reply button[aria-expanded]");
    if (offer) await user.click(offer);
    if (listener) await user.click(listener);
    const copy = screen.queryAllByRole("button", { name: text("web.backpack.ui.copy") })[0];
    if (copy) await user.click(copy);
    await press(user, text("web.backpack.ui.receipt.open"));
    // The walk must really have made choices, or the check below proves nothing.
    expect(offer ?? listener).toBeTruthy();
    expect(document.querySelector(".backpack__receipt")).not.toBeNull();

    act(() => requestQuickHide());
    await walkTo(user, "reply");
    expect(pressedButtons()).toEqual([]);
    expect(document.querySelector('.backpack__reply button[aria-expanded="true"]')).toBeNull();
    expect(document.querySelector(".backpack__receipt")).toBeNull();
    expect(screen.queryByRole("button", { name: text("web.backpack.ui.copied") })).toBeNull();
  });

  it("does not delete or rewrite pins (AC-P03): the store is untouched, the pick on screen is not", async () => {
    usePinStore(["exam"]);
    const user = userEvent.setup();
    const router = open();
    await waitFor(() => expect(screen.getByRole("button", { name: "Thi", pressed: true })).toBeInTheDocument());
    await press(user, "Che nhanh");
    expect(await screen.findByRole("heading", { level: 1, name: "Đã che màn hình." })).toBeInTheDocument();
    expect(pinned).toEqual(["exam"]);
    expect(stored).toEqual([]);
    expect(router.state.location.pathname).toBe(NEUTRAL_PATH);
  });

  it("with the Che nhanh switch off the backpack has no button (AC-CN16)", () => {
    switches.quickHide = false;
    open();
    expect(screen.queryByRole("button", { name: "Che nhanh" })).toBeNull();
  });
});

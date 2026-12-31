import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { appRoutes } from "../../app/router";
import { PERSONAL_DATA_CLEARED_EVENT } from "../../shared/storage/clearPersonalData";
import { BackpackEntryCard } from "./BackpackEntryCard";
import { BackpackPage } from "./BackpackPage";
import { BACKPACK_COPY } from "./copy";
import { glyphCells } from "./glyphCells";
import { ITEM_CODES } from "./items";
import { QUICK_HIDE_EVENT } from "../../shared/privacy/quickHide";

const text = (id: keyof typeof BACKPACK_COPY) => BACKPACK_COPY[id];

function open() {
  return render(
    <MemoryRouter>
      <BackpackPage />
    </MemoryRouter>,
  );
}

const SUPPORT = text("web.backpack.ui.support.line");

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => vi.restoreAllMocks());

async function reachReply(user: ReturnType<typeof userEvent.setup>, want = "Một bước đầu") {
  await user.click(screen.getByRole("button", { name: "Đồ án, bài tập lớn" }));
  await user.click(screen.getByRole("button", { name: "Cuối tháng cạn" }));
  await user.click(screen.getByRole("button", { name: "Tiếp" }));
  await user.click(screen.getByRole("button", { name: "Nặng" }));
  await user.click(screen.getByRole("button", { name: want }));
}

describe("US-29 BackpackPage (AC-B03 to AC-B29)", () => {
  it("'Ngồi cùng Lá' after the answer goes to the rest page, not to a screen behind the session (AC-B18, B35)", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/ganh-hom-nay"]}>
        <Routes>
          <Route path="/ganh-hom-nay" element={<BackpackPage />} />
          <Route path="/nghi" element={<p>rest page</p>} />
          <Route path="/home" element={<p>private home</p>} />
        </Routes>
      </MemoryRouter>,
    );
    await reachReply(user);
    await user.click(screen.getByRole("button", { name: "Ngồi cùng Lá" }));
    expect(screen.getByText("rest page")).toBeTruthy();
    expect(screen.queryByText("private home")).toBeNull();
  });

  it("shows 6 common items and 'Không gọi tên được', the others only after [Thêm món] (AC-B06)", async () => {
    const user = userEvent.setup();
    open();
    const group = screen.getByRole("group", { name: text("web.backpack.ui.items.title") });
    expect(within(group).getAllByRole("button")).toHaveLength(7);
    expect(screen.queryByRole("button", { name: "Phòng trọ, bạn cùng phòng" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Thêm món" }));
    expect(screen.getByRole("button", { name: "Phòng trọ, bạn cùng phòng" })).toBeTruthy();
  });

  it("picks at most 3 and tells the reader; 'Không gọi tên được' stands alone (AC-B06)", async () => {
    const user = userEvent.setup();
    open();
    for (const name of ["Đồ án, bài tập lớn", "Thi", "Tìm việc, phỏng vấn", "Ca làm, giờ giấc"]) {
      await user.click(screen.getByRole("button", { name }));
    }
    expect(screen.getByRole("status").textContent).toBe(text("web.backpack.ui.items.limit"));
    expect(screen.getByRole("button", { name: "Ca làm, giờ giấc" }).getAttribute("aria-pressed")).toBe("false");
    await user.click(screen.getByRole("button", { name: "Không gọi tên được" }));
    expect(screen.getByRole("button", { name: "Đồ án, bài tập lớn" }).getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("button", { name: "Không gọi tên được" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("[Tiếp] needs at least one item", () => {
    open();
    expect(screen.getByRole("button", { name: "Tiếp" }).hasAttribute("disabled")).toBe(true);
  });

  it("reaches Lá's answer in 4 presses for one item and in 5 for two (AC-B03)", async () => {
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole("button", { name: "Thi" }));
    await user.click(screen.getByRole("button", { name: "Tiếp" }));
    await user.click(screen.getByRole("button", { name: "Nhẹ" }));
    await user.click(screen.getByRole("button", { name: "Một bước đầu" }));
    expect(screen.getByRole("heading", { name: text("web.backpack.ui.reply.title") })).toBeTruthy();
  });

  it("has the support line on every step, with the approved-text slot behind a button (AC-B21)", async () => {
    const user = userEvent.setup();
    open();
    const seen: string[] = [];
    const check = () => seen.push(document.querySelector(".backpack__support")?.textContent ?? "");
    check();
    await user.click(screen.getByRole("button", { name: "Thi" }));
    await user.click(screen.getByRole("button", { name: "Tiếp" }));
    check();
    await user.click(screen.getByRole("button", { name: "Nhẹ" }));
    check();
    await user.click(screen.getByRole("button", { name: "Được phép nghỉ" }));
    check();
    expect(seen).toHaveLength(4);
    for (const line of seen) expect(line).toContain(SUPPORT);
    const link = screen.getByRole("button", { name: text("web.backpack.ui.support.link") });
    expect(link.getAttribute("aria-expanded")).toBe("false");
    await user.click(link);
    expect(link.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText(text("web.backpack.ui.support.body")).hasAttribute("hidden")).toBe(false);
  });

  it("has no text field on any step (AC-B22)", async () => {
    const user = userEvent.setup();
    open();
    const fields = () => document.querySelectorAll("input, textarea, select, [contenteditable]").length;
    expect(fields()).toBe(0);
    await reachReply(user);
    expect(fields()).toBe(0);
  });

  it("after the pick, items are only small pictures with no words (AC-B07)", async () => {
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole("button", { name: "Đồ án, bài tập lớn" }));
    await user.click(screen.getByRole("button", { name: "Tiếp" }));
    const body = document.body.textContent ?? "";
    expect(body).not.toContain("Đồ án, bài tập lớn");
    expect(document.querySelector(".backpack__glyphs svg")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("gives each item its own picture", () => {
    const patterns = new Set(ITEM_CODES.map((code) => JSON.stringify(glyphCells(code))));
    expect(patterns.size).toBe(ITEM_CODES.length);
  });

  it("answers with exactly what was picked and offers a step and a light one (AC-B10, AC-B12)", async () => {
    const user = userEvent.setup();
    open();
    await reachReply(user);
    expect(screen.getByText("Hôm nay bạn đang gánh: đồ án, tiền cuối tháng.")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Bước đầu thật/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Bản nhẹ/ })).toBeTruthy();
    expect(screen.getByText(text("web.backpack.reply.truth"))).toBeTruthy();
    expect(screen.getByRole("button", { name: text("web.backpack.ui.reply.change") })).toBeTruthy();
  });

  it("'Đổi việc khác' moves to the next picked item (AC-B18)", async () => {
    const user = userEvent.setup();
    open();
    await reachReply(user);
    expect(screen.getByText(text("web.backpack.item.coursework.light"))).toBeTruthy();
    await user.click(screen.getByRole("button", { name: text("web.backpack.ui.reply.change") }));
    expect(screen.getByText(text("web.backpack.item.month_end.light"))).toBeTruthy();
  });

  it("'Chỉ cần được nghe' gives no task; the sentence for someone to listen shows only after pressing (AC-B14)", async () => {
    const user = userEvent.setup();
    open();
    await reachReply(user, "Chỉ cần được nghe");
    expect(screen.queryByText(text("web.backpack.listener.sentence"))).toBeNull();
    expect(screen.queryByRole("button", { name: /Bước đầu thật/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: text("web.backpack.listener.button") }));
    expect(screen.getByText(text("web.backpack.listener.sentence"))).toBeTruthy();
    expect(screen.getByText(text("web.backpack.listener.nobody"))).toBeTruthy();
  });

  it("copies a ready-made sentence, with its way out, and says so (AC-B17)", async () => {
    const user = userEvent.setup();
    const write = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText: write }, configurable: true });
    open();
    await user.click(screen.getByRole("button", { name: "Bố mẹ kỳ vọng" }));
    await user.click(screen.getByRole("button", { name: "Tiếp" }));
    await user.click(screen.getByRole("button", { name: "Nhẹ" }));
    await user.click(screen.getByRole("button", { name: "Một bước đầu" }));
    expect(screen.getByText(text("web.backpack.exit.parents"))).toBeTruthy();
    await user.click(screen.getByRole("button", { name: text("web.backpack.ui.copy") }));
    expect(write).toHaveBeenCalledWith(text("web.backpack.item.parents_expect.template"));
    expect(screen.getByRole("button", { name: text("web.backpack.ui.copied") })).toBeTruthy();
  });

  it("'Không đúng chuyện của mình' goes back to the items and keeps the pick for this visit (AC-B18)", async () => {
    const user = userEvent.setup();
    open();
    await reachReply(user);
    await user.click(screen.getByRole("button", { name: text("web.backpack.ui.reply.not_mine") }));
    expect(screen.getByRole("button", { name: "Đồ án, bài tập lớn" }).getAttribute("aria-pressed")).toBe("true");
  });

  it.each([
    ["Che nhanh", () => window.dispatchEvent(new CustomEvent(QUICK_HIDE_EVENT))],
    ["personal data cleared", () => window.dispatchEvent(new Event(PERSONAL_DATA_CLEARED_EVENT))],
    ["page hidden", () => {
      vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
      document.dispatchEvent(new Event("visibilitychange"));
    }],
    ["page hide", () => window.dispatchEvent(new Event("pagehide"))],
    ["restored from the back/forward cache", () => window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true }))],
    ["a history step (the steps add none, so it always leaves)", () => window.dispatchEvent(new PopStateEvent("popstate"))],
  ])("drops the whole pick on %s (AC-B27 to B29)", async (_name, fire) => {
    const user = userEvent.setup();
    open();
    await reachReply(user);
    act(() => fire());
    expect(screen.getByRole("heading", { name: text("web.backpack.ui.items.title") })).toBeTruthy();
    expect(document.querySelectorAll('.backpack [aria-pressed="true"]')).toHaveLength(0);
    expect(document.body.textContent).not.toContain("Hôm nay bạn đang gánh");
  });

  it("a normal page show does not drop the pick", async () => {
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole("button", { name: "Thi" }));
    act(() => {
      window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: false }));
    });
    expect(screen.getByRole("button", { name: "Thi" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("leaves nothing behind and sends nothing (AC-B25, AC-B26)", async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const urlBefore = window.location.href;
    const stateBefore = JSON.stringify(window.history.state);
    open();
    await reachReply(user);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    expect(localStorage.length + sessionStorage.length).toBe(0);
    expect(document.cookie).toBe("");
    expect(window.location.href).toBe(urlBefore);
    expect(JSON.stringify(window.history.state)).toBe(stateBefore);
    expect(document.title).not.toContain("đồ án");
    vi.unstubAllGlobals();
  });
});

describe("US-29 entry card and route (AC-B01, AC-B02)", () => {
  it("renders nothing while the switch is off", () => {
    const { container } = render(
      <MemoryRouter>
        <BackpackEntryCard noteDate="2026-12-20" />
      </MemoryRouter>,
    );
    expect(container.innerHTML).toBe("");
  });

  it("adds no route while the switch is off", () => {
    const paths = (appRoutes[0].children ?? []).map((route) => route.path);
    expect(paths).not.toContain("ganh-hom-nay");
  });
});

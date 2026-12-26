import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LENS_CARDS_ON } from "./flag";
import { LENS_CARD_ANGLES } from "./lensCardAngles";
import { LensCards, LensCardsView } from "./LensCards";
import { lensBridge } from "./lensBridge";
import { LENS_CARDS_COPY, lensCardsCopyEntries, lensCardsCopyReady } from "./lensCardsCopy";

type Entry = { id: string; category: string; text: string; status: string; approver?: string; digest?: string };
const registry = JSON.parse(
  readFileSync(join(process.cwd(), "../api/app/domains/content/copy_registry.json"), "utf8"),
) as { entries: Entry[] };
const byId = new Map(registry.entries.map((entry) => [entry.id, entry]));

function registryApproves(id: string, text: string): boolean {
  const entry = byId.get(id);
  return entry?.status === "approved" && Boolean(entry.approver) && entry.digest === createHash("sha256").update(text).digest("hex");
}

afterEach(() => lensBridge.reset());

describe("US-30 lens cards: shipped state is off and fail-closed", () => {
  it("the build flag is off", () => {
    expect(LENS_CARDS_ON).toBe(false);
  });

  it("every sentence is in the registry with this exact text, and says approved only when the registry signed it", () => {
    for (const item of lensCardsCopyEntries(LENS_CARDS_COPY)) {
      const registered = byId.get(item.id);
      expect(registered, `${item.id} is in the registry`).toBeDefined();
      expect(registered?.text, `${item.id} text`).toBe(item.text);
      expect(registered?.category, `${item.id} category`).toBe("reading");
      expect(item.approved, `${item.id} approved`).toBe(registryApproves(item.id, item.text));
    }
  });

  it("the cards are not offered while any sentence is pending", () => {
    expect(lensCardsCopyReady({ ...LENS_CARDS_COPY, note: { ...LENS_CARDS_COPY.note, approved: false } })).toBe(false);
    expect(lensCardsCopyReady(LENS_CARDS_COPY)).toBe(lensCardsCopyEntries(LENS_CARDS_COPY).every((entry) => entry.approved));
  });

  it("the block renders nothing now, even when Trang chủ says it is ready (AC-LC-02)", () => {
    lensBridge.setHandler(vi.fn());
    lensBridge.publish({ selected: "auto", pending: null, failed: false, ready: true });
    const { container } = render(<LensCards />);
    expect(container).toBeEmptyDOMElement();
  });

  it("the three cards map to three distinct existing angles (AC-LC-03)", () => {
    expect(LENS_CARD_ANGLES).toEqual({ rest: "self_care", people: "relationships", work: "work" });
  });
});

describe("LensCardsView (AC-LC-01, 04, 09)", () => {
  const ready = { ...LENS_CARDS_COPY };
  it("shows three labelled buttons and asks for the matching angle", () => {
    const onChoose = vi.fn();
    render(<LensCardsView copy={ready} failed={false} onChoose={onChoose} pending={null} selected="auto" />);
    const buttons = screen.getAllByRole("button");
    expect(buttons.map((button) => button.textContent)).toEqual(["Nghỉ", "Người", "Việc"]);
    fireEvent.click(screen.getByRole("button", { name: "Người" }));
    expect(onChoose).toHaveBeenCalledWith("relationships");
    expect(screen.getByText("Bạn chọn góc, Lá không đoán tương lai.")).toBeInTheDocument();
  });

  it("marks only the card of the angle on screen as pressed", () => {
    render(<LensCardsView copy={ready} failed={false} onChoose={vi.fn()} pending={null} selected="work" />);
    expect(screen.getByRole("button", { name: "Việc" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Nghỉ" })).toHaveAttribute("aria-pressed", "false");
  });

  it("locks the cards while a request is on its way and keeps the pressed card unchanged", () => {
    const onChoose = vi.fn();
    render(<LensCardsView copy={ready} failed={false} onChoose={onChoose} pending="relationships" selected="work" />);
    // Locked but still focusable (AC-LC-09): said to be unavailable, and a tap asks for nothing.
    for (const button of screen.getAllByRole("button")) {
      expect(button).toHaveAttribute("aria-disabled", "true");
      expect(button).toBeEnabled();
      fireEvent.click(button);
    }
    expect(onChoose).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /Người/ })).toHaveTextContent("Đang đổi góc…");
    expect(screen.getByRole("button", { name: /Việc/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("keeps the old note and offers a retry after a failure", () => {
    render(<LensCardsView copy={ready} failed onChoose={vi.fn()} pending={null} selected="work" />);
    expect(screen.getByRole("alert")).toHaveTextContent("vẫn được giữ nguyên");
    for (const button of screen.getAllByRole("button")) expect(button).toBeEnabled();
  });

  it("says another angle is on when communication or energy is chosen elsewhere", () => {
    render(<LensCardsView copy={ready} failed={false} onChoose={vi.fn()} pending={null} selected="energy" />);
    expect(screen.getByText("Đang đọc theo một góc khác.")).toBeInTheDocument();
    for (const button of screen.getAllByRole("button")) expect(button).toHaveAttribute("aria-pressed", "false");
  });

  it("every card is at least 44 px tall and wide", () => {
    render(<LensCardsView copy={ready} failed={false} onChoose={vi.fn()} pending={null} selected="auto" />);
    for (const button of screen.getAllByRole("button")) {
      expect(button.style.minHeight).toBe("3.5rem");
      expect(button.style.minWidth).toBe("2.75rem");
    }
  });
});

describe("lensBridge (AC-LC-03, 07, 08)", () => {
  it("refuses a request until Trang chủ is ready and has a handler", () => {
    expect(lensBridge.request("work")).toBe(false);
    const handler = vi.fn();
    lensBridge.setHandler(handler);
    expect(lensBridge.request("work")).toBe(false);
    lensBridge.publish({ selected: "auto", pending: null, failed: false, ready: true });
    expect(lensBridge.request("work")).toBe(true);
    expect(handler).toHaveBeenCalledExactlyOnceWith("work");
  });

  it("sends nothing while a request is pending, so a fast second tap is dropped", () => {
    const handler = vi.fn();
    lensBridge.setHandler(handler);
    lensBridge.publish({ selected: "auto", pending: "work", failed: false, ready: true });
    expect(lensBridge.request("relationships")).toBe(false);
    expect(handler).not.toHaveBeenCalled();
  });

  it("forgets state and handler on reset (new chart, session or note)", () => {
    const handler = vi.fn();
    lensBridge.setHandler(handler);
    lensBridge.publish({ selected: "work", pending: null, failed: false, ready: true });
    lensBridge.reset();
    expect(lensBridge.getState()).toEqual({ selected: "auto", pending: null, failed: false, ready: false });
    expect(lensBridge.request("work")).toBe(false);
  });

  it("does not wake listeners for an identical state", () => {
    const listener = vi.fn();
    const stop = lensBridge.subscribe(listener);
    const state = { selected: "work" as const, pending: null, failed: false, ready: true };
    act(() => lensBridge.publish(state));
    act(() => lensBridge.publish({ ...state }));
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
  });

  it("keeps no trace in storage, URL or cache (AC-LC-07)", () => {
    const before = [JSON.stringify({ ...localStorage }), JSON.stringify({ ...sessionStorage }), window.location.href];
    lensBridge.setHandler(vi.fn());
    lensBridge.publish({ selected: "relationships", pending: null, failed: false, ready: true });
    lensBridge.request("work");
    expect([JSON.stringify({ ...localStorage }), JSON.stringify({ ...sessionStorage }), window.location.href]).toEqual(before);
  });
});

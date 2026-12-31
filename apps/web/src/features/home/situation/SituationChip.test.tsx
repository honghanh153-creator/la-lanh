import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SITUATION_CHIP_NOTICE } from "../../../shared/config/situationChipNotes";
import { SituationChip } from "./SituationChip";
import { dayNumberOf, SITUATION_CLEAR, SITUATION_LEGEND, SITUATION_STORIES, SITUATIONS } from "./situations";

const day = dayNumberOf("2026-12-06");

// Everything the page could leave behind (#690 surfaces that exist in a browser page).
function trace() {
  return JSON.stringify({
    storage: { ...localStorage, ...sessionStorage },
    cookie: document.cookie,
    url: window.location.href,
    history: window.history.length,
    title: document.title,
    windowName: window.name,
    historyState: window.history.state ?? null,
  });
}

describe("#706 SituationChip", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    window.name = "";
  });

  it("is a named group of toggle buttons a screen reader can read (AC5)", () => {
    render(<SituationChip dayNumber={day} />);
    const region = screen.getByRole("region", { name: SITUATION_LEGEND });
    const group = within(region).getByRole("group", { name: SITUATION_LEGEND });
    const buttons = within(group).getAllByRole("button");
    expect(buttons.map((button) => button.textContent)).toEqual(SITUATIONS.map((option) => option.label));
    for (const button of buttons) expect(button).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByRole("button", { name: SITUATION_CLEAR })).not.toBeInTheDocument();
  });

  it("says beside the options that the choice is remembered on this device, before anything is chosen (#707 AC2)", () => {
    render(<SituationChip dayNumber={day} />);
    const region = screen.getByRole("region", { name: SITUATION_LEGEND });
    const notice = within(region).getByText(SITUATION_CHIP_NOTICE);
    expect(notice.tagName).toBe("P");
    expect(within(region).getByRole("group").compareDocumentPosition(notice)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("works from the keyboard: Tab, Enter and Space choose, the story is announced, Bỏ chọn returns focus (AC5)", async () => {
    const user = userEvent.setup();
    render(<SituationChip dayNumber={day} />);
    await user.tab();
    const first = screen.getByRole("button", { name: SITUATIONS[0].label });
    expect(first).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(first).toHaveAttribute("aria-pressed", "true");
    const story = SITUATION_STORIES[SITUATIONS[0].value][day % 2];
    expect(screen.getByRole("heading", { level: 3, name: story.headline })).toBeInTheDocument();
    expect(screen.getByText(story.action).closest("[aria-live]")).toHaveAttribute("aria-live", "polite");

    await user.tab();
    const second = screen.getByRole("button", { name: SITUATIONS[1].label });
    expect(second).toHaveFocus();
    await user.keyboard(" ");
    expect(second).toHaveAttribute("aria-pressed", "true");
    expect(first).toHaveAttribute("aria-pressed", "false");

    await user.click(screen.getByRole("button", { name: SITUATION_CLEAR }));
    expect(second).toHaveFocus();
    expect(second).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByRole("heading", { level: 3 })).not.toBeInTheDocument();
  });

  it("keeps the choice only in the page: nothing is sent, stored, logged or put in the link (AC1, #690)", async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const logs = (["log", "info", "warn", "error", "debug"] as const).map((level) => vi.spyOn(console, level));
    const before = trace();
    const { unmount } = render(<SituationChip dayNumber={day} />);

    // Inspected after EVERY selection, not only after the choice is cleared (#1171).
    for (const option of SITUATIONS) {
      await user.click(screen.getByRole("button", { name: option.label }));
      expect(trace(), `kept surfaces while "${option.value}" is chosen`).toBe(before);
    }
    await user.click(screen.getByRole("button", { name: SITUATION_CLEAR }));

    expect(fetchSpy).not.toHaveBeenCalled();
    for (const spy of logs) expect(spy).not.toHaveBeenCalled();
    expect(trace()).toBe(before);
    // Nothing of the choice outlives the page: a new mount starts with nothing chosen.
    unmount();
    render(<SituationChip dayNumber={day} />);
    for (const option of SITUATIONS) expect(screen.getByRole("button", { name: option.label })).toHaveAttribute("aria-pressed", "false");
    expect(trace()).toBe(before);
  });

  // Negative control (#1171): the lifecycle "write the chosen slug to window.name on select, reset it
  // on deselect" must turn the per-selection check red. The leak is planted by a test-only listener;
  // the component itself is unchanged.
  it("negative control: a window.name write that is reset on deselect is caught while chosen", async () => {
    const user = userEvent.setup();
    window.name = "";
    const before = trace();
    const leak = (event: Event) => {
      const button = (event.target as HTMLElement).closest("button");
      const option = SITUATIONS.find((item) => item.label === button?.textContent);
      if (option) window.name = option.value;
      else if (button?.textContent === SITUATION_CLEAR) window.name = "";
    };
    document.addEventListener("click", leak);
    try {
      render(<SituationChip dayNumber={day} />);
      await user.click(screen.getByRole("button", { name: SITUATIONS[0].label }));
      expect(trace(), "per-selection check sees the planted write").not.toBe(before);
      expect(trace()).toContain(SITUATIONS[0].value);
      await user.click(screen.getByRole("button", { name: SITUATION_CLEAR }));
      // The old post-clear-only check would have stayed green here.
      expect(trace()).toBe(before);
    } finally {
      document.removeEventListener("click", leak);
    }
  });
});

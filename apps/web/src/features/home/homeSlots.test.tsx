import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { homeSlotBlocks } from "./homeSlotBlocks";
import { HomeAnglesSlot, HomePackSlot } from "./homeSlots";

// US-27 AC-HG15: the two places other lines fill.
describe("homeSlots", () => {
  afterEach(() => {
    homeSlotBlocks.pack = null;
    homeSlotBlocks.angles = null;
    vi.restoreAllMocks();
  });

  it("renders nothing while no line has filled a slot", () => {
    const { container } = render(<><HomePackSlot noteDate="2026-12-20" /><HomeAnglesSlot noteDate="2026-12-20" /></>);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders a filled slot inside its own block and passes only the note date", () => {
    const seen: unknown[] = [];
    homeSlotBlocks.pack = (props) => { seen.push(props); return <p>khối ba lô</p>; };
    const { container } = render(<><HomePackSlot noteDate="2026-12-20" /><HomeAnglesSlot noteDate="2026-12-20" /></>);
    expect(screen.getByText("khối ba lô")).toBeInTheDocument();
    expect(container.querySelectorAll("[data-home-block]")).toHaveLength(1);
    expect(container.querySelector("[data-home-block='pack']")).not.toBeNull();
    expect(container.querySelector("[data-home-slot='angles']")).toBeNull();
    expect(seen).toEqual([{ noteDate: "2026-12-20" }]);
  });

  it("marks the angles slot as a slot inside the note block, not as a block of its own", () => {
    homeSlotBlocks.angles = () => <p>ba lá</p>;
    const { container } = render(<HomeAnglesSlot noteDate="2026-12-20" />);
    expect(container.querySelector("[data-home-slot='angles']")).not.toBeNull();
    expect(container.querySelector("[data-home-block]")).toBeNull();
  });

  it("keeps the other slot when one block throws", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    homeSlotBlocks.pack = () => { throw new Error("boom"); };
    homeSlotBlocks.angles = () => <p>ba lá</p>;
    render(<><HomePackSlot noteDate="2026-12-20" /><HomeAnglesSlot noteDate="2026-12-20" /></>);
    expect(screen.getByText("ba lá")).toBeInTheDocument();
    expect(document.querySelector("[data-home-block='pack']")).toBeNull();
  });

  it("ships with both slots empty", () => {
    expect(homeSlotBlocks).toEqual({ pack: null, angles: null });
  });
});

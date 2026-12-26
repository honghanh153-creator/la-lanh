import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ShortStory } from "./ShortStory";
import { filterStoriesByHeavyTopic, SHORT_STORIES } from "./stories";
import { buildStoryFrameSvg, STORY_FRAME_FILENAME } from "./storySvg";

describe("ShortStory (S4)", () => {
  it("contains 6 complete 3-frame stories (3 branches x 2 characters Vy/Hùng)", () => {
    expect(SHORT_STORIES).toHaveLength(6);
    expect(SHORT_STORIES.filter((s) => s.character === "vy")).toHaveLength(3);
    expect(SHORT_STORIES.filter((s) => s.character === "hung")).toHaveLength(3);
    for (const story of SHORT_STORIES) {
      expect(story.frames).toHaveLength(3);
      expect(story.closingLine.trim().length).toBeGreaterThan(10);
      expect(story.smallStep.trim().length).toBeGreaterThan(10);
    }
  });

  it("enforces content rules: no 'rồi sẽ ổn' and no family-reunion scenes", () => {
    for (const story of SHORT_STORIES) {
      const joined = [
        story.title,
        story.closingLine,
        story.smallStep,
        ...story.frames.map((f) => `${f.title} ${f.caption}`),
      ].join(" ");
      expect(joined).not.toMatch(/rồi sẽ ổn/i);
      expect(joined).not.toMatch(/cả nhà sum họp|đoàn tụ|sum vầy|về nhà ôm bố mẹ/i);
    }
  });

  it("filters out stories matching the user's activeHeavyTopic", () => {
    const filtered = filterStoriesByHeavyTopic(SHORT_STORIES, "hoc-phi");
    expect(filtered.some((s) => s.id === "vy-tim-cho-ho-tro")).toBe(false);
    expect(filtered.some((s) => s.id === "hung-tim-cho-ho-tro")).toBe(true);

    render(<ShortStory activeHeavyTopic="tien" />);
    expect(screen.queryByText("Chia nhỏ rồi đi ngủ")).not.toBeInTheDocument();
  });

  it("switches between Vy and Hùng and toggles local leaf color without storage or network", async () => {
    const user = userEvent.setup();
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");

    render(<ShortStory />);
    expect(screen.getByText(/Vy · Sinh viên năm ba, ở trọ/i)).toBeInTheDocument();

    const leafButton = screen.getByRole("button", { name: "Mình cũng vậy" });
    expect(leafButton).toHaveAttribute("aria-pressed", "false");
    await user.click(leafButton);
    expect(leafButton).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: "Chuyện người đi làm" }));
    expect(screen.getByText(/Hùng · Làm ca ở xưởng/i)).toBeInTheDocument();

    expect(setItemSpy).not.toHaveBeenCalled();
    setItemSpy.mockRestore();
  });

  it("builds a clean SVG frame with pure pixel art and zero user data or URLs", () => {
    const story = SHORT_STORIES[0];
    const svg = buildStoryFrameSvg(story, story.frames[0]);
    expect(STORY_FRAME_FILENAME).toBe("la-lanh-truyen-khung.svg");
    expect(svg).toContain("<svg");
    expect(svg).not.toContain("<image");
    expect(svg.replace('xmlns="http://www.w3.org/2000/svg"', "")).not.toMatch(/https?:\/\//i);
    expect(svg).toContain(story.characterLabel);
  });
});

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getCurrentDailyExperiment, getDailyNote, listSavedNotes, type DailyNote } from "../../shared/api/client";
import { clearCachedDailyNote } from "../../shared/storage/noteCache";
import { NoteDetailPage } from "./NoteDetailPage";
import { NO_WINDOW_REASON } from "./noWindowReasonCopy";

vi.mock("../../shared/api/client", async (original) => {
  const actual = await original<typeof import("../../shared/api/client")>();
  return { ...actual, getCurrentDailyExperiment: vi.fn(), getDailyNote: vi.fn(), listSavedNotes: vi.fn() };
});

// The registry still holds the sentence as `pending`; `approved` here stands in for the day Codex approves it.
const approved = vi.hoisted(() => ({ on: false }));
vi.mock("./noWindowReasonCopy", async (original) => {
  const actual = await original<typeof import("./noWindowReasonCopy")>();
  return {
    ...actual,
    noWindowReasonText: (reason: string | null | undefined) =>
      approved.on && reason === actual.NO_WINDOW_REASON_CODE ? actual.NO_WINDOW_REASON.text : null,
  };
});

const base = {
  id: "00000000-0000-4000-8000-000000000001", note_date: "2026-12-20",
  title: "Tiêu đề trung tính", body: "Nội dung", full_body: "Nội dung đầy đủ",
  context_label: "Hôm nay", content_version: "v1", persona_mode: "vibe",
  persona_label: "Mềm", persona_version: "v1", source_level: "natal_chart",
  astrology_source_version: "2.10.03", fallback_used: true, fallback_reason: "no_window_stable_factor",
  created_at: "2026-12-20T00:00:00Z", awakening: null, sky_chapter: null,
  reading_projection: {
    scope_key: "a".repeat(64), available_update: null,
    aura_transition: { profile_readiness: "aura_ready", transition_id: "b".repeat(64), acknowledged: true, unlock_layers: ["multi_factor"] },
    active: {
      revision_id: "00000000-0000-4000-8000-000000000010", source: "deterministic",
      mode: "full_synthesis", purpose: "daily_note", tradition: "western", precision: "approximate",
      sections: { hook: "Một bài trung tính", thesis: "Một ý chung.", manifestation: "Một cảnh chung.", transit: null, micro_action: "Chọn một việc nhỏ." },
      evidence: { title: "Căn cứ trong lá số", claims: ["Dữ kiện đã duyệt"], framework_disclosure: "Khung diễn giải." },
      disclaimer: "Lá gợi một góc nhìn — quyền quyết định vẫn ở bạn.", created_at: "2026-12-20T00:00:00Z",
    },
  },
} satisfies DailyNote;

const open = async (fallbackReason: DailyNote["fallback_reason"]) => {
  vi.mocked(getDailyNote).mockResolvedValue({ ...base, fallback_reason: fallbackReason });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter><NoteDetailPage /></MemoryRouter></QueryClientProvider>);
  await screen.findByRole("heading", { name: "Một bài trung tính" });
};

describe("NoteDetailPage no-window reason line (#1117 AC2)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearCachedDailyNote();
    approved.on = false;
    vi.mocked(listSavedNotes).mockResolvedValue([]);
    vi.mocked(getCurrentDailyExperiment).mockResolvedValue(null);
  });

  it("shows nothing while the sentence is pending, so the page keeps its current wording", async () => {
    await open("no_window_stable_factor");
    expect(screen.queryByTestId("no-window-reason")).not.toBeInTheDocument();
    expect(screen.queryByText(NO_WINDOW_REASON.text)).not.toBeInTheDocument();
  });

  it("shows the approved sentence for this reason, before the reading, without changing the reading", async () => {
    approved.on = true;
    await open("no_window_stable_factor");
    const line = screen.getByTestId("no-window-reason");
    expect(line).toHaveTextContent(NO_WINDOW_REASON.text);
    expect(screen.getByRole("heading", { name: "Một bài trung tính" })).toBeInTheDocument();
    expect(screen.getByText("Căn cứ trong lá số")).toBeInTheDocument();
    expect(line.compareDocumentPosition(screen.getByRole("heading", { name: "Một bài trung tính" })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(line.querySelector("a, button")).toBeNull();
  });

  it.each(["ambiguous_sun", "incomplete_natal_chart", null] as const)("shows nothing for reason %s even when approved", async (reason) => {
    approved.on = true;
    await open(reason);
    expect(screen.queryByTestId("no-window-reason")).not.toBeInTheDocument();
  });
});

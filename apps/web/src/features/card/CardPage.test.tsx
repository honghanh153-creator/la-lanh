import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createShareArtifact, getContextualReading, getDailyNote, type DailyNote, type ReadingProjection, type ShareArtifact } from "../../shared/api/client";
import { dailyAngleHandoff, dailyNoteIdentity } from "../../shared/astro/dailyAngleHandoff";
import { dailyContextQueryKey } from "../../shared/astro/dailyContext";
import { PERSONAL_DATA_CLEARED_EVENT } from "../../shared/storage/clearPersonalData";
import { CardPage } from "./CardPage";
import { INTERRUPTIONS, pendingPng, watchDelivery } from "./saveGuardTestKit";

const raster = vi.hoisted(() => ({ svgToPngFile: vi.fn() }));

vi.mock("../../shared/api/client", async (original) => ({
  ...await original<typeof import("../../shared/api/client")>(),
  getDailyNote: vi.fn(),
  getContextualReading: vi.fn(),
  createShareArtifact: vi.fn(),
}));
// jsdom cannot fetch bundled fonts or rasterize; render with the system-font fallback.
vi.mock("./shareFonts", () => ({ cachedShareFontCss: () => "", loadShareFontCss: () => Promise.resolve("") }));
vi.mock("./shareRaster", async (original) => ({
  ...await original<typeof import("./shareRaster")>(),
  rasterizeSvg: vi.fn(() => Promise.resolve(new Blob(["png"], { type: "image/png" }))),
  svgToPngFile: raster.svgToPngFile,
}));

const note: DailyNote = {
  id: "00000000-0000-4000-8000-000000000001", note_date: "2026-10-10",
  title: "Một note để chia sẻ", body: "Nội dung", full_body: "Nội dung",
  context_label: "Tự động", content_version: "v1", created_at: "2026-10-10T00:00:00Z",
  fallback_used: false, fallback_reason: null, persona_mode: "vibe", persona_label: "Mộng",
  persona_version: "v1", source_level: "date_only_sun", astrology_source_version: "v1",
};
const artifact: ShareArtifact = {
  id: "00000000-0000-4000-8000-000000000002", daily_note_id: note.id,
  format: "story_9_16", created_at: note.created_at, expires_at: "2026-10-11T00:00:00Z",
  public_path: "/share/synthetic-test-token",
  safe_snapshot: {
    title: note.title, body: "", persona_mode: "vibe", persona_label: "Mộng",
    content_version: "v1", context_label: "Tự động", persona_version: "v1", watermark: "Lá Lành",
  },
};

function renderPage(client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  return render(<QueryClientProvider client={client}>
    <MemoryRouter><CardPage /></MemoryRouter>
  </QueryClientProvider>);
}

describe("CardPage", () => {
  beforeEach(() => dailyAngleHandoff.clear());

  it("offers a retry instead of spinning forever when the current note fails", async () => {
    vi.mocked(getDailyNote).mockRejectedValueOnce(new Error("Note unavailable"));
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("Chưa tải được note để tạo thẻ.");
    expect(screen.getByRole("button", { name: "Thử lại" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Tạo link riêng" })).toBeDisabled();
  });

  it("shows a selectable link when clipboard access fails", async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(new Error("Clipboard denied"));
    vi.mocked(getDailyNote).mockResolvedValue(note);
    vi.mocked(createShareArtifact).mockResolvedValue(artifact);
    renderPage();
    await screen.findByRole("heading", { name: note.title });
    await user.click(screen.getByRole("button", { name: "Tạo link riêng" }));
    await user.click(await screen.findByRole("button", { name: "Chép link" }));
    expect(await screen.findByRole("textbox", { name: "Link chia sẻ" })).toHaveValue(
      new URL(artifact.public_path!, window.location.origin).toString(),
    );
  });

  it("shows a branded skeleton while loading, then an accessible preview image", async () => {
    let resolveNote: (value: DailyNote) => void = () => undefined;
    vi.mocked(getDailyNote).mockReturnValueOnce(new Promise((resolve) => { resolveNote = resolve; }));
    renderPage();
    expect(screen.getByRole("status")).toHaveTextContent("Lá đang vẽ thẻ của bạn…");
    expect(screen.getByRole("button", { name: /Chia sẻ thẻ/ })).toBeDisabled();
    resolveNote(note);
    const image = await screen.findByRole("img", { name: /Một note để chia sẻ/ });
    expect(image.getAttribute("alt")).toContain("Mộng");
    expect(image.getAttribute("alt")).not.toMatch(/Chất|Aura/);
    expect(image.getAttribute("src")).toMatch(/^data:image\/svg\+xml/);
    fireEvent.load(image);
    expect(screen.queryByText("Lá đang vẽ thẻ của bạn…")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: note.title })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Chia sẻ thẻ/ })).toBeEnabled();
    expect(screen.getByRole("button", { name: /Tải ảnh PNG/ })).toBeEnabled();
  });
  it("keeps the angle chosen on Trang chủ in the Roast wording when sharing, and shows the plain reading for it", async () => {
    const user = userEvent.setup();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const roastNote = { ...note, title: "Bản giọng Roast" };
    const plainProjection = {
      active: { revision_id: "rev-plain-work", mode: "reading", sections: { hook: "Góc việc, bản thường", manifestation: "Một việc nhỏ." } },
    } as unknown as ReadingProjection;
    vi.mocked(getDailyNote).mockResolvedValue(note);
    vi.mocked(getContextualReading).mockResolvedValue(plainProjection);
    vi.mocked(createShareArtifact).mockResolvedValue(artifact);
    dailyAngleHandoff.hold(client, { context: "work", note: roastNote, noteIdentity: dailyNoteIdentity(note) as string, vibe: "roast" });
    renderPage(client);
    await screen.findByRole("heading", { name: "Góc việc, bản thường" });
    // The plain reading is asked for, not the Roast one, and nothing goes in the address or the query cache.
    expect(getContextualReading).toHaveBeenCalledWith("work", expect.any(AbortSignal));
    await user.click(screen.getByRole("button", { name: "Tạo link riêng" }));
    await screen.findByLabelText("Link chia sẻ");
    expect(createShareArtifact).toHaveBeenCalledWith(note.id, "story_9_16", "rev-plain-work");
    expect(client.getQueryCache().getAll().some((query) => JSON.stringify(query.queryKey).includes("work"))).toBe(false);
  });

  it("says so and offers a retry when the reading for the held angle cannot be fetched, never sharing another reading", async () => {
    const user = userEvent.setup();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const plainProjection = {
      active: { revision_id: "rev-plain-work", mode: "reading", sections: { hook: "Góc việc, bản thường", manifestation: "Một việc nhỏ." } },
    } as unknown as ReadingProjection;
    vi.mocked(getDailyNote).mockResolvedValue(note);
    vi.mocked(getContextualReading).mockRejectedValueOnce(new Error("503")).mockResolvedValue(plainProjection);
    vi.mocked(createShareArtifact).mockClear();
    vi.mocked(createShareArtifact).mockResolvedValue(artifact);
    dailyAngleHandoff.hold(client, { context: "work", note, noteIdentity: dailyNoteIdentity(note) as string, vibe: "roast" });
    renderPage(client);
    expect(await screen.findByRole("alert")).toHaveTextContent("Chưa tải được note để tạo thẻ.");
    expect(screen.queryByRole("heading", { name: note.title })).toBeNull();
    expect(screen.getByRole("button", { name: "Tạo link riêng" })).toBeDisabled();
    expect(createShareArtifact).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    await screen.findByRole("heading", { name: "Góc việc, bản thường" });
    await user.click(screen.getByRole("button", { name: "Tạo link riêng" }));
    await screen.findByLabelText("Link chia sẻ");
    expect(createShareArtifact).toHaveBeenCalledWith(note.id, "story_9_16", "rev-plain-work");
  });

  it("keeps the held angle while yesterday's note from the cache is still being checked", async () => {
    const user = userEvent.setup();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const yesterday = { ...note, id: "00000000-0000-4000-8000-000000000099", note_date: "2026-10-09", title: "Note hôm qua" };
    client.setQueryData(dailyContextQueryKey("auto"), yesterday, { updatedAt: 0 });
    const plainProjection = {
      active: { revision_id: "rev-plain-work", mode: "reading", sections: { hook: "Góc việc, bản thường", manifestation: "Một việc nhỏ." } },
    } as unknown as ReadingProjection;
    let release: (value: DailyNote) => void = () => undefined;
    vi.mocked(getDailyNote).mockImplementation(() => new Promise<DailyNote>((resolve) => { release = resolve; }));
    vi.mocked(getContextualReading).mockResolvedValue(plainProjection);
    vi.mocked(createShareArtifact).mockClear();
    vi.mocked(createShareArtifact).mockResolvedValue(artifact);
    dailyAngleHandoff.hold(client, { context: "work", note, noteIdentity: dailyNoteIdentity(note) as string, vibe: "roast" });
    renderPage(client);
    // While the old note is being checked the card shows nothing to share yet, and the angle is not forgotten.
    expect(screen.getByRole("button", { name: "Tạo link riêng" })).toBeDisabled();
    expect(screen.queryByText("Note hôm qua")).toBeNull();
    release(note);
    await screen.findByRole("heading", { name: "Góc việc, bản thường" });
    await user.click(screen.getByRole("button", { name: "Tạo link riêng" }));
    await screen.findByLabelText("Link chia sẻ");
    expect(createShareArtifact).toHaveBeenCalledWith(note.id, "story_9_16", "rev-plain-work");
  });
  it("keeps the held angle when the check of yesterday's cached note fails, says so, and shares nothing until the retry works", async () => {
    const user = userEvent.setup();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const yesterday = { ...note, id: "00000000-0000-4000-8000-000000000099", note_date: "2026-10-09", title: "Note hôm qua" };
    client.setQueryData(dailyContextQueryKey("auto"), yesterday, { updatedAt: 0 });
    const plainProjection = {
      active: { revision_id: "rev-plain-work", mode: "reading", sections: { hook: "Góc việc, bản thường", manifestation: "Một việc nhỏ." } },
    } as unknown as ReadingProjection;
    vi.mocked(getDailyNote).mockReset();
    vi.mocked(getDailyNote).mockRejectedValueOnce(new Error("503")).mockResolvedValue(note);
    vi.mocked(getContextualReading).mockResolvedValue(plainProjection);
    vi.mocked(createShareArtifact).mockClear();
    vi.mocked(createShareArtifact).mockResolvedValue(artifact);
    dailyAngleHandoff.hold(client, { context: "work", note, noteIdentity: dailyNoteIdentity(note) as string, vibe: "roast" });
    renderPage(client);
    expect(await screen.findByRole("alert")).toHaveTextContent("Chưa tải được note để tạo thẻ.");
    expect(screen.queryByText("Note hôm qua")).toBeNull();
    expect(screen.getByRole("button", { name: "Tạo link riêng" })).toBeDisabled();
    expect(dailyAngleHandoff.holds()).toBe(true);
    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    await screen.findByRole("heading", { name: "Góc việc, bản thường" });
    await user.click(screen.getByRole("button", { name: "Tạo link riêng" }));
    await screen.findByLabelText("Link chia sẻ");
    expect(createShareArtifact).toHaveBeenCalledWith(note.id, "story_9_16", "rev-plain-work");
  });
});

describe.each(["Chia sẻ thẻ", "Tải ảnh PNG"])("a \"%s\" still being drawn (#1575)", (label) => {
  let delivery: ReturnType<typeof watchDelivery> | undefined;
  afterEach(() => delivery?.restore());

  async function start() {
    const user = userEvent.setup();
    delivery = watchDelivery();
    const pending = pendingPng();
    raster.svgToPngFile.mockReset();
    raster.svgToPngFile.mockReturnValue(pending.promise);
    dailyAngleHandoff.clear();
    vi.mocked(getDailyNote).mockReset();
    vi.mocked(getDailyNote).mockResolvedValue(note);
    const view = renderPage();
    const button = await screen.findByRole("button", { name: new RegExp(label) });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    expect(raster.svgToPngFile).toHaveBeenCalledTimes(1);
    return { user, pending, unmount: view.unmount, ...delivery };
  }
  const nothingDelivered = (d: ReturnType<typeof watchDelivery>) => {
    expect(d.createUrl).not.toHaveBeenCalled();
    expect(d.clicks).not.toHaveBeenCalled();
    expect(d.share).not.toHaveBeenCalled();
    expect(document.querySelector(".success-message")).toBeNull();
  };

  it.each(INTERRUPTIONS)("delivers nothing and says nothing after %s", async (_name, interrupt) => {
    const save = await start();
    act(() => interrupt(save.unmount));
    await save.pending.finish();
    nothingDelivered(save);
  });

  it("shows no error when a void save fails", async () => {
    const save = await start();
    act(() => {
      window.dispatchEvent(new Event(PERSONAL_DATA_CLEARED_EVENT));
    });
    await save.pending.fail();
    nothingDelivered(save);
  });

  it("delivers nothing when the picture changed while it was being drawn", async () => {
    const save = await start();
    await save.user.click(screen.getByRole("button", { name: "Khung vuông" }));
    await save.pending.finish();
    nothingDelivered(save);
  });

  it("still delivers when nothing interrupts", async () => {
    const save = await start();
    await save.pending.finish();
    expect(save.share.mock.calls.length + save.clicks.mock.calls.length).toBe(1);
  });
});

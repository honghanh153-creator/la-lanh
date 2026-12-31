import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Link, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../../shared/api/client";
import { clearCachedDailyNote } from "../../shared/storage/noteCache";
import profileSource from "../profile/ProfilePage.tsx?raw";
import { HOME_COMPACT_COPY } from "./compact/copy";
import { HomePage } from "./HomePage";
import { homeSlotBlocks, type HomeSlotProps } from "./homeSlotBlocks";

// US-27 AC-HG04, AC-HG16, AC-HG17 (#1277, the criteria the first PR left). The real flag is off; this file turns it on.
const flag = vi.hoisted(() => ({ on: true }));
vi.mock("./compact/flag", () => ({ HOME_COMPACT_ON: false, homeCompactOn: () => flag.on }));

vi.mock("../../shared/api/client", async (original) => {
  const actual = await original<typeof import("../../shared/api/client")>();
  const mocked = Object.fromEntries(
    Object.entries(actual).map(([name, value]) => [name, typeof value === "function" && /^[a-z]/.test(name) ? vi.fn() : value]),
  );
  return { ...mocked, ApiProblem: actual.ApiProblem };
});

const noteId = "00000000-0000-4000-8000-000000000001";
const reading = {
  revision_id: "00000000-0000-4000-8000-000000000010", source: "deterministic" as const, mode: "vibe_fallback" as const,
  purpose: "daily_note" as const, tradition: "western" as const, precision: "unknown" as const,
  sections: { hook: "Chậm lại một nhịp.", thesis: "Một lớp đọc nhẹ.", manifestation: "Một khoảng dừng.", transit: null, micro_action: "Chọn một câu cần nói rõ." },
  evidence: { title: "Căn cứ trong lá số", claims: ["Một dữ kiện đã duyệt"], framework_disclosure: "Chiêm tinh là một khung diễn giải." },
  disclaimer: "Lá gợi một góc nhìn.",
  created_at: "2026-09-07T00:00:00Z",
};
const note: api.DailyNote = {
  id: noteId, note_date: "2026-09-07", title: "Legacy title", body: "Legacy body", full_body: "Legacy full body",
  context_label: "Legacy context", content_version: "legacy-v1", persona_mode: "vibe", persona_label: "Mềm", persona_version: "v1",
  source_level: "date_only_sun", astrology_source_version: "2.10.03", fallback_used: false, fallback_reason: null,
  created_at: "2026-09-07T00:00:00Z", awakening: null, sky_chapter: null,
  reading_projection: {
    scope_key: "a".repeat(64), active: reading, available_update: null,
    aura_transition: { profile_readiness: "vibe", transition_id: null, acknowledged: false, unlock_layers: [] },
  },
};

function Where() {
  return <output data-testid="where">{useLocation().pathname}</output>;
}

// A stand-in for a page you land on; the Profile one carries the same link ProfilePage.tsx has (checked below).
const Landing = ({ saved = false }: { saved?: boolean }) => (saved ? <Link to="/saved">Note đã lưu</Link> : <p>trang</p>);

function renderHome(client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/home"]}>
        <Where />
        <Routes>
          <Route path="/home" element={<HomePage />} />
          <Route path="/profile" element={<Landing saved />} />
          <Route path="*" element={<Landing />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function setUp() {
  flag.on = true;
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  clearCachedDailyNote();
  vi.mocked(api.getDailyNote).mockResolvedValue(note);
  vi.mocked(api.getCurrentMood).mockResolvedValue(null);
  vi.mocked(api.getCurrentDailyExperiment).mockResolvedValue(null);
  vi.mocked(api.listSavedNotes).mockResolvedValue([]);
  vi.mocked(api.getBirthSupplement).mockRejectedValue(new Error("not found"));
  vi.mocked(api.getMonthStatus).mockResolvedValue({ available: true, month: "2026-09", presets: [] });
  vi.mocked(api.getResonanceStatus).mockResolvedValue({ consented: false, feedback_count: 0, last_choice: null });
}

type Tap = { scope: "nav" | "page"; name: string | RegExp };
// The table AC-HG04 asks for: where each old way in goes now, and the taps from the first screen. One table, walked in full.
const routeTable: { name: string; to: string; taps: Tap[] }[] = [
  { name: "Tarot", to: "/tarot", taps: [{ scope: "nav", name: HOME_COMPACT_COPY.navTarot }] },
  { name: "Khám phá", to: "/insights", taps: [{ scope: "nav", name: "Khám phá" }] },
  { name: "Hợp gu", to: "/radar", taps: [{ scope: "nav", name: "Hợp gu" }] },
  { name: "Tuần này", to: "/week", taps: [{ scope: "nav", name: HOME_COMPACT_COPY.navWeek }] },
  { name: "Mình", to: "/profile", taps: [{ scope: "page", name: "Trang cá nhân" }] },
  { name: "Hỏi tháng", to: "/hoi-thang", taps: [{ scope: "page", name: HOME_COMPACT_COPY.monthLink }] },
  { name: "Lưu", to: "/saved", taps: [{ scope: "page", name: "Trang cá nhân" }, { scope: "page", name: "Note đã lưu" }] },
];

describe("Trang chủ gọn: đường vào, slot và dữ liệu (flag on)", () => {
  beforeEach(setUp);
  afterEach(() => {
    homeSlotBlocks.pack = null;
    homeSlotBlocks.angles = null;
    vi.restoreAllMocks();
  });

  it("every old way in is at most two taps from the first screen, by one walked table (HG04)", async () => {
    expect(routeTable.map((row) => row.name).sort()).toEqual(["Hợp gu", "Hỏi tháng", "Khám phá", "Lưu", "Mình", "Tarot", "Tuần này"].sort());
    for (const row of routeTable) {
      expect(row.taps.length, `${row.name} is within two taps`).toBeLessThanOrEqual(2);
      const user = userEvent.setup();
      const { unmount } = renderHome();
      await screen.findByRole("heading", { name: reading.sections.hook });
      if (row.name === "Hỏi tháng") await screen.findByRole("link", { name: HOME_COMPACT_COPY.monthLink });
      for (const tap of row.taps) {
        const scope = tap.scope === "nav" ? within(screen.getByRole("navigation", { name: "Điều hướng chính" })) : screen;
        await user.click(await scope.findByRole("link", { name: tap.name }));
      }
      await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent(row.to));
      unmount();
    }
  });

  it("the Profile page still carries the link to the saved notes the table relies on (HG04)", () => {
    expect(profileSource).toContain('to="/saved"');
    expect(profileSource).toContain("Note đã lưu");
  });

  it("a slot gets only the note date and nothing else from the page (HG16)", async () => {
    const pack: HomeSlotProps[] = [];
    const angles: HomeSlotProps[] = [];
    homeSlotBlocks.pack = props => { pack.push(props); return <p>khối ba lô</p>; };
    homeSlotBlocks.angles = props => { angles.push(props); return <p>ba lá</p>; };
    renderHome();
    await screen.findByRole("heading", { name: reading.sections.hook });
    await screen.findByText("ba lá");
    for (const props of [...pack, ...angles]) expect(Object.keys(props)).toEqual(["noteDate"]);
    // `pack` is drawn before the Note arrives (US-29 AC-B02): no date then, the Note's date after.
    expect(pack[0]?.noteDate).toBeUndefined();
    expect(pack.every(props => props.noteDate === undefined || props.noteDate === "2026-09-07")).toBe(true);
    expect(pack.at(-1)?.noteDate).toBe("2026-09-07");
    expect(angles.length).toBeGreaterThanOrEqual(1);
    expect(angles.every(props => props.noteDate === "2026-09-07")).toBe(true);
  });

  it("with the flag on the first screen asks for nothing and stores nothing that the old Home did not (HG17)", async () => {
    const run = async (on: boolean) => {
      setUp();
      flag.on = on;
      const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("no network expected"));
      const { unmount } = renderHome();
      await screen.findByRole("heading", { name: reading.sections.hook });
      const called = Object.entries(api)
        .filter(([, value]) => vi.isMockFunction(value) && vi.mocked(value as () => unknown).mock.calls.length > 0)
        .map(([name]) => name).sort();
      const result = { called, fetched: fetchSpy.mock.calls.length, storage: [...Object.keys(localStorage), ...Object.keys(sessionStorage)].sort(), cookie: document.cookie };
      unmount();
      fetchSpy.mockRestore();
      return result;
    };
    const old = await run(false);
    const compact = await run(true);
    expect(compact.called.filter(name => !old.called.includes(name)), "no request the old Home did not make").toEqual([]);
    expect(compact.fetched).toBeLessThanOrEqual(old.fetched);
    expect(compact.storage.filter(key => !old.storage.includes(key)), "no storage key the old Home did not write").toEqual([]);
    expect(compact.cookie).toBe(old.cookie);
  });
});

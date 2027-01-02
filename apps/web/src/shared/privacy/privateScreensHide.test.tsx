import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type { ReactElement } from "react";
import { createMemoryRouter, Link, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BackpackPage } from "../../features/ganh-hom-nay/BackpackPage";
import { BACKPACK_COPY } from "../../features/ganh-hom-nay/copy";
import { BirthDatePage } from "../../features/birth/BirthDatePage";
import { BirthSupplementPage } from "../../features/birth/BirthSupplementPage";
import { HomePage } from "../../features/home/HomePage";
import { SITUATION_LEGEND, SITUATIONS } from "../../features/home/situation/situations";
import { InsightsPage } from "../../features/insights/InsightsPage";
import { MonthAskPage } from "../../features/month/MonthAskPage";
import { PublicRadarPage } from "../../features/radar/PublicRadarPage";
import { RadarStartPage } from "../../features/radar/RadarStartPage";
import { TarotPage } from "../../features/tarot/TarotPage";
import * as api from "../api/client";
import { SESSION_EPOCH_KEY } from "../session/sessionIdentity";
import { clearCachedDailyNote } from "../storage/noteCache";
import { SITUATION_MEMORY_KEY } from "../storage/situationMemory";
import { NeutralPage } from "./NeutralPage";
import { NEUTRAL_PATH } from "./paths";
import { PRIVATE_SCREENS } from "./privateScreens";

// The real flags are off (flag.test.ts, situations.test.ts); this file turns them on only here.
vi.mock("./flag", () => ({ QUICK_HIDE_ON: false, quickHideOn: () => true }));
vi.mock("../../features/home/situation/flag", () => ({ SITUATION_CHIP_ON: true }));
vi.mock("../api/client", async (original) => {
  const actual = await original<typeof import("../api/client")>();
  // Pure helpers stay real; anything that can reach a server waits until a test answers it.
  const mocked = Object.entries(actual).map(([name, value]): [string, unknown] => [
    name,
    typeof value === "function" && /^[a-z]/.test(name) && !/^(is|crisis|current)|NeedsRefresh$/.test(name)
      ? vi.fn(() => new Promise(() => undefined))
      : value,
  ]);
  return Object.fromEntries(mocked);
});

const CANARY = "canary-7f3a9c";
/** A birth year no fixture and no year label uses, for fields that take digits only. */
const YEAR = "1987";
const SESSION = {
  state: "active", session_epoch: "session-a", onboarding_status: "completed", resumed: true,
  csrf_token: "csrf", expires_at: "2100-01-01T00:00:00Z",
};
const CHIP = SITUATIONS[0];

/** Answers one API call with test data; the page only reads the fields the data has. */
function answer(name: keyof typeof api, value: unknown) {
  vi.mocked(api[name] as (...args: unknown[]) => Promise<unknown>).mockResolvedValue(value);
}

type Case = {
  path: string;
  route: string;
  element: ReactElement;
  prepare: () => void;
  /** Types or chooses something private and returns every text that must be gone afterwards. */
  fill: (user: UserEvent) => Promise<string[]>;
  /** The reopened screen has nothing the reader typed or chose. */
  empty: () => Promise<void>;
};

const dateInput = (name: string) => screen.findByRole("textbox", { name });

const CASES: Record<string, Case> = {
  tarot: {
    path: "/tarot",
    route: "/tarot",
    element: <TarotPage />,
    prepare: () => undefined,
    fill: async (user) => {
      await user.type(await screen.findByRole("textbox", { name: /Câu hỏi của bạn/ }), CANARY);
      return [CANARY];
    },
    empty: async () => expect(await screen.findByRole("textbox", { name: /Câu hỏi của bạn/ })).toHaveValue(""),
  },
  "birth-date": {
    path: "/birth",
    route: "/birth",
    element: <BirthDatePage />,
    prepare: () => undefined,
    fill: async (user) => {
      await user.type(await dateInput("Năm"), YEAR);
      return [YEAR];
    },
    empty: async () => expect(await dateInput("Năm")).toHaveValue(""),
  },
  "birth-date-edit": {
    path: "/birth?edit=1",
    route: "/birth",
    element: <BirthDatePage />,
    prepare: () => {
      answer("getSession", SESSION);
      answer("getBirthProfile", {
        profile_id: "profile-test", snapshot_id: "snapshot-old", birth_date: "1990-01-01",
        calculation_kind: "date_only_sun", calculation: { status: "certain", sign: "capricorn", candidates: [] },
        created_at: "2026-09-14T00:00:00Z", resumed: true, profile_revision: "2026-10-29T08:00:00.123456Z",
      });
    },
    fill: async (user) => {
      const year = within(await screen.findByRole("group", { name: "Ngày sinh mới" })).getByRole("textbox", { name: "Năm" });
      await user.clear(year);
      await user.type(year, YEAR);
      return [YEAR];
    },
    empty: async () => {
      const group = await screen.findByRole("group", { name: "Ngày sinh mới" });
      expect(within(group).getByRole("textbox", { name: "Năm" })).not.toHaveValue(YEAR);
    },
  },
  "birth-time-place": {
    path: "/birth-time",
    route: "/birth-time",
    element: <BirthSupplementPage />,
    prepare: () => {
      answer("getBirthSupplementEdit", { birth_time_mode: "unknown", birth_time_local: null, approx_window: null, place: null });
      answer("searchBirthPlaces", []);
    },
    fill: async (user) => {
      await user.click(await screen.findByRole("button", { name: "Thêm để mở lớp mới" }));
      await user.selectOptions(screen.getByLabelText("Giờ (0–23)"), "08");
      await user.selectOptions(screen.getByLabelText("Phút (0–59)"), "15");
      await user.click(screen.getByRole("button", { name: "Tiếp tục" }));
      await user.type(screen.getByLabelText("Thành phố / tỉnh"), CANARY);
      // The search starts 300 ms after the last key. Let it run first, so the text is also in the query cache to be forgotten.
      await waitFor(() => expect(vi.mocked(api.searchBirthPlaces).mock.calls.at(-1)?.[0]).toBe(CANARY));
      return [CANARY];
    },
    empty: async () => {
      // Back at the first step, before any time or place.
      expect(await screen.findByRole("button", { name: "Thêm để mở lớp mới" })).toBeInTheDocument();
      expect(screen.queryByLabelText("Thành phố / tỉnh")).toBeNull();
    },
  },
  "radar-invite": {
    path: "/radar/invite",
    route: "/radar/invite",
    element: <RadarStartPage />,
    prepare: () => {
      sessionStorage.setItem(api.SESSION_EPOCH_KEY, "session-a");
      sessionStorage.setItem(api.OWNER_SESSION_EPOCH_KEY, "session-a");
      sessionStorage.setItem("la-lanh-owner-session-until-v1", "2100-01-01T00:00:00Z");
      answer("getSession", SESSION);
      answer("claimOwner", { expires_at: "2100-01-01T00:00:00Z", principal_id: "principal-test", resumed: true });
      answer("listRadarInvites", []);
      answer("getBirthSupplement", {
        profile_id: "profile-test", profile_level: 1, time_precision: "unknown", birth_time_mode: "unknown",
        approx_window: null, place_display_name: null, timezone_id: null,
      });
    },
    fill: async (user) => {
      await user.type(await screen.findByLabelText("Tên gọi của người ấy"), CANARY);
      return [CANARY];
    },
    empty: async () => expect(await screen.findByLabelText("Tên gọi của người ấy")).toHaveValue(""),
  },
  "radar-recipient": {
    path: "/radar/i/token",
    route: "/radar/i/:token",
    element: <PublicRadarPage />,
    prepare: () => {
      answer("getPublicRadarInvite", {
        request_id: "request-1", context: "coworker", voice: "straight_warm", expires_at: "2100-01-01T00:00:00Z",
        consent_version: "radar-pair-v1", requires_exact_birth_profile: false, privacy_note: "private",
      });
      answer("getRadarConsentOptions", {
        invite_first: true,
        sentences: { "recipient-heading": "Tiêu đề.", "recipient-body": "Thân bài.", "recipient-consent": "Câu đồng ý.", "recipient-decline": "Câu từ chối." },
        authorized_input_version: "radar-authorized-input-v2",
        date_consent_version: "radar-pair-date-v1",
      });
    },
    fill: async (user) => {
      await user.type(await screen.findByLabelText("Ngày sinh của bạn — năm"), YEAR);
      return [YEAR];
    },
    empty: async () => expect(await screen.findByLabelText("Ngày sinh của bạn — năm")).toHaveValue(""),
  },
  "month-ask": {
    path: "/hoi-thang",
    route: "/hoi-thang",
    element: <MonthAskPage />,
    prepare: () => {
      answer("getMonthStatus", { available: true, month: "2026-11", presets: [] });
      answer("listSavedMonthAnswers", []);
      answer("askMonth", {
        status: "answered",
        answer: {
          month: "2026-11", topic: "work", topic_label: "Công việc", preset: null, question: null, tip: null,
          theme: CANARY, act: "Việc thử.", say: "Câu thử.", basis: { line: "Dựa vào.", detail: "Chi tiết." },
          disclaimer: "Một góc nhìn.", answer_key: "0123456789abcdef0123456789abcdef",
        },
      });
    },
    fill: async (user) => {
      await user.click(await screen.findByRole("button", { name: "Công việc" }));
      await screen.findByText(CANARY);
      return [CANARY];
    },
    empty: async () => {
      expect(await screen.findByRole("button", { name: "Công việc" })).toBeInTheDocument();
      expect(screen.queryByText(CANARY)).toBeNull();
    },
  },
  insights: {
    path: "/insights",
    route: "/insights",
    element: <InsightsPage />,
    prepare: () => {
      answer("getMonthStatus", { available: false, month: "2026-11", presets: [] });
      answer("getInsightOverview", {
        status: "locked", required_fields: ["birth_time", CANARY], reading: null, bodies: [],
        houses_available: false, time_precision: "unknown",
      });
    },
    // Nothing to type here: the private part is the chart answer, held in the query cache.
    fill: async () => {
      await screen.findByRole("link", { name: "Thêm giờ & nơi sinh" });
      return [CANARY];
    },
    empty: async () => {
      expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
    },
  },
  home: {
    path: "/home",
    route: "/home",
    element: <HomePage />,
    prepare: () => {
      const reading = {
        revision_id: "00000000-0000-4000-8000-000000000010", source: "deterministic", mode: "vibe_fallback",
        purpose: "daily_note", tradition: "western", precision: "unknown",
        sections: { hook: CANARY, thesis: "Câu thử.", manifestation: "Câu thử hai.", transit: null, micro_action: "Việc thử." },
        evidence: { title: "Căn cứ", claims: ["Một dữ kiện"], framework_disclosure: "Khung diễn giải." },
        disclaimer: "Một góc nhìn.", created_at: "2026-09-07T00:00:00Z",
      };
      answer("getDailyNote", {
        id: "00000000-0000-4000-8000-000000000001", note_date: "2026-09-07", title: "Tựa", body: "Thân", full_body: "Thân đủ",
        context_label: "Ngữ cảnh", content_version: "legacy-v1", persona_mode: "vibe", persona_label: "Mềm",
        persona_version: "v1", source_level: "date_only_sun", astrology_source_version: "2.10.03", fallback_used: false,
        fallback_reason: null, created_at: "2026-09-07T00:00:00Z", awakening: null, sky_chapter: null,
        reading_projection: {
          scope_key: "a".repeat(64), active: reading, available_update: null,
          aura_transition: { profile_readiness: "vibe", transition_id: null, acknowledged: false, unlock_layers: [] },
        },
      });
      answer("getCurrentMood", null);
      answer("getCurrentDailyExperiment", null);
      answer("listSavedNotes", []);
      answer("getMonthStatus", { available: false, month: "2026-09", presets: [] });
      answer("getResonanceStatus", { consented: false, feedback_count: 0, last_choice: null });
    },
    fill: async (user) => {
      await screen.findByRole("heading", { name: CANARY });
      const chip = await screen.findByRole("region", { name: SITUATION_LEGEND });
      await user.click(within(chip).getByRole("button", { name: CHIP.label }));
      return [CANARY, within(chip).getByRole("heading", { level: 3 }).textContent];
    },
    empty: async () => {
      const chip = await screen.findByRole("region", { name: SITUATION_LEGEND });
      expect(within(chip).queryByRole("heading", { level: 3 })).toBeNull();
    },
  },
  // US-28 AC-CN09: the pick and Lá's answer live in the page's own memory only.
  backpack: {
    path: "/ganh-hom-nay",
    route: "/ganh-hom-nay",
    element: <BackpackPage />,
    prepare: () => undefined,
    fill: async (user) => {
      for (const name of ["Đồ án, bài tập lớn", "Tiếp", "Nặng", "Một bước đầu"]) {
        await user.click(screen.getByRole("button", { name }));
      }
      return [...document.querySelectorAll(".backpack__reply p")].map((line) => line.textContent).filter(Boolean).slice(0, 2);
    },
    empty: async () => {
      expect(await screen.findByRole("heading", { level: 1, name: BACKPACK_COPY["web.backpack.ui.items.title"] })).toBeInTheDocument();
      expect(document.querySelector('[aria-pressed="true"]')).toBeNull();
    },
  },
};

function open({ element, path, route }: Case) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const router = createMemoryRouter(
    [
      { path: "/truoc", element: <Link to={path}>vào</Link> },
      { path: route, element },
      { path: NEUTRAL_PATH, element: <NeutralPage /> },
      { path: "*", element: <p>màn khác</p> },
    ],
    { initialEntries: ["/truoc"] },
  );
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);

  /** Every surface that could still hold the text, field values included. */
  const surfaces = () => ({
    dom: document.documentElement.innerHTML,
    fields: [...document.querySelectorAll("input, textarea, select")].map((field) => (field as HTMLInputElement).value).join("|"),
    title: document.title,
    location: JSON.stringify(router.state.location),
    address: window.location.href,
    history: JSON.stringify(window.history.state),
    queries: JSON.stringify(client.getQueryCache().getAll().map((query) => [query.queryKey, query.state.data])),
    mutations: JSON.stringify(client.getMutationCache().getAll().map((mutation) => mutation.state)),
  });
  return { router, surfaces };
}

const stored = () => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage }, cookie: document.cookie });
const apiCalls = () => Object.entries(api)
  .filter(([, value]) => vi.isMockFunction(value))
  .map(([name, value]) => `${name}:${vi.mocked(value as () => unknown).mock.calls.length}`);

describe("Che nhanh on every real private screen (flag forced on)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    clearCachedDailyNote();
    document.title = "Lá Lành";
    localStorage.setItem("giu-lai", "1");
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("no network expected"));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    sessionStorage.clear();
  });

  it("covers the whole list, so a new screen cannot skip this test", () => {
    expect(Object.keys(CASES).sort()).toEqual(PRIVATE_SCREENS.map((item) => item.id).sort());
  });

  it.each(PRIVATE_SCREENS.map((item) => item.id))(
    "%s: one button; the text is gone everywhere, nothing is written, deleted or sent, and Back or reopening shows it empty (AC-CN01, CN05, CN06, CN07, CN12, CN13)",
    async (id) => {
      const item = CASES[id];
      item.prepare();
      const user = userEvent.setup();
      const { router, surfaces } = open(item);
      await user.click(screen.getByRole("link", { name: "vào" }));
      const secrets = await item.fill(user);
      // The check below only means something if the text was really there.
      for (const secret of secrets) expect(Object.values(surfaces()).join("\n")).toContain(secret);

      const storedBefore = stored();
      const callsBefore = apiCalls();
      await user.click(screen.getByRole("button", { name: "Che nhanh" }));
      expect(await screen.findByRole("heading", { level: 1, name: "Đã che màn hình." })).toBeInTheDocument();
      // Late timers and answers of the closed screen get their chance to misbehave.
      await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

      for (const [where, text] of Object.entries(surfaces())) {
        for (const secret of secrets) expect(text, `${id}: ${where}`).not.toContain(secret);
      }
      expect(stored(), "storage and cookies").toBe(storedBefore);
      expect(apiCalls(), "API calls").toEqual(callsBefore);
      expect(fetch).not.toHaveBeenCalled();

      await act(() => router.navigate(-1));
      // The private entry was replaced, so Back lands on the screen before it.
      await user.click(await screen.findByRole("link", { name: "vào" }));
      await item.empty();
    },
  );

  // The known limit written in US-28: "Mình đang…" is saved data of the device (US-21), which
  // Che nhanh neither writes to nor deletes (AC-CN06, AC-CN12). Owner question LL-CHENHANH-20261226.
  it("home with a session: the situation remembered on the device stays, and shows again when Home is reopened", async () => {
    sessionStorage.setItem(SESSION_EPOCH_KEY, "epoch-a");
    const item = CASES.home;
    item.prepare();
    const user = userEvent.setup();
    const { router, surfaces } = open(item);
    await user.click(screen.getByRole("link", { name: "vào" }));
    const secrets = await item.fill(user);
    await waitFor(() => expect(localStorage.getItem(SITUATION_MEMORY_KEY)).not.toBeNull());
    const storedBefore = stored();

    await user.click(screen.getByRole("button", { name: "Che nhanh" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Đã che màn hình." })).toBeInTheDocument();
    for (const [where, text] of Object.entries(surfaces())) {
      for (const secret of secrets) expect(text, where).not.toContain(secret);
    }
    expect(stored()).toBe(storedBefore);

    await act(() => router.navigate(-1));
    await user.click(await screen.findByRole("link", { name: "vào" }));
    const chip = await screen.findByRole("region", { name: SITUATION_LEGEND });
    expect(within(chip).getByRole("heading", { level: 3 })).toHaveTextContent(secrets[1] ?? "");
  });
});

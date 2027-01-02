import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { PixelLa } from "./PixelLa";
import { MOVE_MAX_BYTES, moveDurationMs, moveProblems, type MoveGroup, type PixelMove } from "./pixelMove";
import { PIXEL_MOVES } from "./moves";

// The CI check for #715 AC2 + week-5 34-move catalog. Runs in `pnpm web:test`.
// For every move: file ≤ 8 KB, one run ≤ 5 s, 12–24 frames, no <image>, still under reduced motion,
// playable from the keyboard (Enter/Space). Red when any move breaks a rule or includes `luom`.

const sources = import.meta.glob<string>("./moves/*.ts", { query: "?raw", import: "default", eager: true });
const moveFiles = Object.entries(sources).filter(([path]) => !path.endsWith("/index.ts"));
const bytesOf = (source: string) => new TextEncoder().encode(source).length;

const EXPECTED_IDS = [
  // Original 4 trial moves
  "chao",
  "ngoi-cung",
  "kinh-roi",
  "uong-tra",
  // vui (+5 = 6)
  "nhay-cang",
  "xoay-giay-mau",
  "nhun-nhay",
  "tha-tim",
  "cam-co",
  // tu-hong-viec (+3 = 4)
  "gio-bang-nguoc",
  "nhay-vap",
  "thoi-tra-bong",
  // nhay (10, no luom)
  "nhech-mep",
  "hong-chuyen",
  "an-bong-ngo",
  "kinh-den",
  "gio-bang",
  "gia-ngu",
  "le-luoi",
  "chong-nanh",
  "vo-tay-cham",
  "nhay-mat",
  // ngoi-cung (+3 = 4)
  "om-goi-may-mua",
  "heo-ru",
  "rom-rom",
  // viec-nho (+5 = 6)
  "don-dep",
  "go-bai",
  "vuon-vai",
  "ngu",
  "di-bo",
  // hoc (4)
  "doc-sach",
  "cam-micro-run",
  "do-mat",
  "ao-choang",
] as const;

const EXPECTED_GROUP_COUNTS: Record<MoveGroup, number> = {
  vui: 6,
  "tu-hong-viec": 4,
  nhay: 10,
  "ngoi-cung": 4,
  "viec-nho": 6,
  hoc: 4,
};

function fileOf(move: PixelMove): string {
  const found = moveFiles.find(([, source]) => source.includes(`id: "${move.id}"`));
  if (!found) throw new Error(`${move.id} has no file in ./moves`);
  return found[1];
}

function setReducedMotion(reduced: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduced && query.includes("prefers-reduced-motion"),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const cases = PIXEL_MOVES.map((move) => [move.id, move] as const);

describe("Lá pixel: all 34 moves meet the week-2 & week-5 budgets (#715 AC2)", () => {
  it("has all 34 moves with exact IDs, unique files, no `luom`, and expected group counts", () => {
    expect(PIXEL_MOVES).toHaveLength(34);
    expect(PIXEL_MOVES.map((move) => move.id)).toEqual([...EXPECTED_IDS]);
    expect(new Set(PIXEL_MOVES.map((move) => move.id)).size).toBe(34);
    expect(PIXEL_MOVES.some((move) => move.id === "luom")).toBe(false);
    expect(moveFiles).toHaveLength(PIXEL_MOVES.length);
    for (const move of PIXEL_MOVES) expect(fileOf(move)).toBeTruthy();

    const counts: Record<MoveGroup, number> = {
      vui: 0,
      "tu-hong-viec": 0,
      nhay: 0,
      "ngoi-cung": 0,
      "viec-nho": 0,
      hoc: 0,
    };
    for (const move of PIXEL_MOVES) counts[move.group] += 1;
    expect(counts).toEqual(EXPECTED_GROUP_COUNTS);
  });

  it.each(cases)("%s: file ≤ 8 KB, one run ≤ 5 s, 12–24 pictures, safe group rules", (_id, move) => {
    const allowPlayNhay = move.group === "nhay";
    expect(moveProblems(move, bytesOf(fileOf(move)), { allowPlayNhay })).toEqual([]);
  });

  it.each(cases)("%s: renders pure code SVG paths with no <image> and has aria-label", (_id, move) => {
    setReducedMotion(false);
    const { container } = render(<PixelLa move={move} label={`Lá ${move.name}`} />);
    const button = screen.getByRole("button", { name: `Lá ${move.name}` });
    expect(button).toHaveAttribute("aria-label", `Lá ${move.name}`);
    expect(container.querySelectorAll("image, img, use, foreignObject")).toHaveLength(0);
    expect(container.querySelectorAll("svg path").length).toBeGreaterThan(3);
  });

  it.each(cases)("%s: stays still under reduced motion, also when pressed", (_id, move) => {
    setReducedMotion(true);
    vi.useFakeTimers();
    render(<PixelLa move={move} label={`Lá ${move.name}`} />);
    const button = screen.getByRole("button", { name: `Lá ${move.name}` });
    const rest = button.innerHTML;
    fireEvent.click(button);
    act(() => { vi.advanceTimersByTime(moveDurationMs(move)); });
    expect(button).toHaveAttribute("data-motion", "still");
    expect(button.innerHTML).toBe(rest);
  });

  it.each(cases)("%s: plays from the keyboard (Enter & Space) and is back at rest within its time", async (_id, move) => {
    setReducedMotion(false);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<PixelLa move={move} label={`Lá ${move.name}`} />);
    const button = screen.getByRole("button", { name: `Lá ${move.name}` });
    button.focus();
    await user.keyboard("{Enter}");
    expect(button).toHaveAttribute("data-motion", "playing");
    const seen = new Set<string>();
    for (let t = 0; t < moveDurationMs(move); t += 1000 / move.fps) {
      seen.add(button.innerHTML);
      act(() => { vi.advanceTimersByTime(1000 / move.fps); });
    }
    act(() => { vi.advanceTimersByTime(50); });
    expect(button).toHaveAttribute("data-frame", "rest");
    // A move that never changes the picture would pass the other checks; require real motion.
    expect(seen.size).toBeGreaterThan(3);

    await user.keyboard(" ");
    expect(button).toHaveAttribute("data-motion", "playing");
    act(() => { vi.advanceTimersByTime(moveDurationMs(move) + 50); });
    expect(button).toHaveAttribute("data-frame", "rest");
  });
});

describe("the budget check goes red when a move breaks it (negative controls)", () => {
  const base: PixelMove = { id: "thu", name: "Thử", group: "vui", fps: 12, frames: Array.from({ length: 12 }, () => ({})) };

  it("a file over 8 KB", () => {
    expect(moveProblems(base, MOVE_MAX_BYTES + 1)).toEqual([`thu: ${MOVE_MAX_BYTES + 1} byte > ${MOVE_MAX_BYTES}`]);
  });

  it("a run over 5 seconds", () => {
    expect(moveProblems({ ...base, fps: 2 }, 100)).toEqual(["thu: 6000 ms > 5000"]);
  });

  it("too few or too many pictures, and the play-only group blocked by default", () => {
    expect(moveProblems({ ...base, frames: base.frames.slice(0, 4) }, 100)).toEqual(["thu: 4 hình, cần 12–24"]);
    expect(moveProblems({ ...base, frames: [...base.frames, ...base.frames, {}] }, 100)).toEqual(["thu: 25 hình, cần 12–24"]);
    expect(moveProblems({ ...base, group: "nhay" }, 100)).toHaveLength(1);
    expect(moveProblems({ ...base, group: "nhay" }, 100, { allowPlayNhay: true })).toEqual([]);
  });

  it("luom is blocked even when allowPlayNhay is true", () => {
    const luom: PixelMove = { ...base, id: "luom", name: "Lườm", group: "nhay" };
    expect(moveProblems(luom, 100, { allowPlayNhay: true })).toEqual([
      'luom: dáng "luom" đã bị bỏ theo luật nhây tuần 5',
    ]);
    expect(moveProblems(luom, 100)).toHaveLength(2);
  });

  it("the real move files are measured and have unique sizes", () => {
    const sizes = PIXEL_MOVES.map((move) => bytesOf(fileOf(move)));
    expect(new Set(sizes).size).toBe(sizes.length);
    expect(Math.min(...sizes)).toBeGreaterThan(200);
  });
});

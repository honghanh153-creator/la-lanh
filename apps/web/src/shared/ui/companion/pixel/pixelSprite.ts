// Lá pixel: Mầm xanh drawn on a 48×48 grid from formulas, no image files (owner 14.11.2026:
// "Lá pixel là Mầm xanh, làm bằng code"). A pose is a handful of numbers; drawPose turns it into
// palette indices and pixelPaths merges equal colours into one <path> each.

export const GRID = 48;

/** Palette taken from the Mầm xanh companion (AuraSproutCompanion) so both read as one character. */
export const PALETTE = [
  "", // 0 transparent
  "#24123f", // 1 ink
  "#3ff23a", // 2 body
  "#13c24a", // 3 body shade
  "#b6ff2a", // 4 body light
  "#f4ffd2", // 5 gloss
  "#f2ffc4", // 6 belly
  "#2fd94a", // 7 stem
  "#1fc94a", // 8 leaf
  "#7dff3a", // 9 leaf light
  "#ffffff", // 10 white
  "#ff9cc6", // 11 cheek
  "#ff5a4a", // 12 red
  "#4b278f", // 13 glass
  "#fff9e9", // 14 cup
  "#e9fbff", // 15 steam
  "#2a1660", // 16 shadow
  "#dfff4f", // 17 sparkle
  "#9fe3ff", // 18 sweat
  "#ffcf40", // 19 gold
  "#8fb4ff", // 20 blue
  "#7b4ce2", // 21 cloak
  "#c49a6c", // 22 wood
] as const;

/** Shadow is drawn see-through, like the round companion's ground shadow. */
export const PALETTE_OPACITY: Partial<Record<number, number>> = { 16: 0.22, 15: 0.85 };

export type Eyes = "open" | "wide" | "closed" | "happy" | "soft" | "smirk" | "wink" | "tear";
export type Mouth = "smile" | "flat" | "o" | "open" | "tongue" | "smirk" | "chew";
export type Arm = "down" | "up" | "up2" | "hold" | "hip" | "clap";

/** One picture of Lá. Every field is optional; {} is the rest pose. */
export type Pose = {
  /** Body offset left (-) or right (+), in pixels. */
  dx?: number;
  /** Body offset up (-) or down (+), in pixels. */
  dy?: number;
  /** Squash (+, wider and shorter) or stretch (-), in pixels, -2..2. */
  sq?: number;
  /** Lean of the top of the body, in pixels, -2..2. */
  lean?: number;
  eyes?: Eyes;
  mouth?: Mouth;
  arm?: Arm;
  /** Tilt of the sprout leaves, -1..1. */
  leaf?: number;
  /** Droop the sprout leaves for sad/wilted poses. */
  wilt?: boolean;
  /** A small heart this many pixels above its start; absent = no heart. */
  heart?: number;
  /** Sunglasses this many pixels below the eyes; absent = no glasses. */
  glasses?: number;
  /** A cup held in front; the value lifts it (pixels up). */
  cup?: number;
  /** Steam above the cup, phase 0..2. */
  steam?: number;
  /** Hot puff above the mouth when blowing hot tea. */
  teaBlow?: boolean;
  /** Confetti burst phase, 0..3. */
  confetti?: number;
  /** Small cheering flag tilt, -1..1. */
  flag?: number;
  /** Small placard held by Lá, upright or flipped upside down. */
  sign?: "up" | "flipped";
  /** Popcorn bucket phase, 0..2. */
  popcorn?: number;
  /** Rain cloud phase above Lá, 0..2. */
  cloud?: number;
  /** Small pillow hugged in front. */
  pillow?: boolean;
  /** Small open book held in front, page phase 0..1. */
  book?: number;
  /** Microphone held at the side with shake offset -1..1. */
  mic?: number;
  /** Small purple cloak draped behind Lá. */
  cloak?: boolean;
  /** Extra rosy cheek flush. */
  blush?: boolean;
  /** Small broom swing offset, -1..1. */
  broom?: number;
  /** Floating sleep Z offset above head. */
  sleepZ?: number;
  /** Small clap spark above hands, 0..1. */
  clap?: number;
  sweat?: boolean;
  sparkle?: boolean;
};

const STAMPS: Record<string, readonly string[]> = {
  leaves: [".98...89.", "8889.9888", ".888.888.", "....7...."],
  leaves_wilt: [".........", "88..7..88", ".88.7.88.", "..8...8.."],
  eye_open: ["1a", "11", "11"],
  eye_wide: ["111", "1a1", "111"],
  eye_closed: ["...", "1.1", ".1."],
  eye_happy: [".1.", "1.1", "..."],
  eye_soft: ["...", "111", "..."],
  eye_smirk: ["111", ".1a", ".11"],
  eye_wink: ["...", "11.", "..1"],
  eye_tear: ["1a.", "11.", ".i."],
  mouth_smile: ["1.1", ".1."],
  mouth_flat: ["111"],
  mouth_o: [".1.", "1.1", ".1."],
  mouth_open: ["111", "1c1", ".1."],
  mouth_tongue: ["111", ".c."],
  mouth_smirk: ["..1", "11."],
  mouth_chew: [".11", "11."],
  heart: ["cc.cc", "ccccc", ".ccc.", "..c.."],
  glasses: ["11111111111111", "1ddddd11ddddd1", "1ddad1..1ddad1", ".1111....1111."],
  cup: ["11111..", "1eee111", "1eee1.1", "1eee111", ".111..."],
  steam0: [".f.", "f..", ".f."],
  steam1: ["..f", ".f.", "f.."],
  steam2: ["f..", ".f.", "..f"],
  sweat: [".i", "ii", "ii"],
  sparkle: [".h.", "hhh", ".h."],
  flag_body: ["mjjjj", "mjccj", "mjjjj", "m....", "m....", "m....", "m...."],
  sign_up: ["111111111", "1eeeeeee1", "1e11e11e1", "1e1e1e1e1", "1eeeeeee1", "111111111", "....m....", "....m...."],
  sign_flipped: ["111111111", "1eeeeeee1", "1e1e1e1e1", "1e11e11e1", "1eeeeeee1", "111111111", "....m....", "....m...."],
  popcorn: [".j.e.j.", "jejjeje", "1c1e1c1", "1c1e1c1", "1c1e1c1", ".11111."],
  cloud0: ["..kkk...", ".kkkkk..", "kkkkkkk.", ".i...i..", "...i...."],
  cloud1: ["..kkk...", ".kkkkk..", "kkkkkkk.", "...i...i", ".i...i.."],
  cloud2: ["..kkk...", ".kkkkk..", "kkkkkkk.", ".i..i..i", "....i..."],
  pillow: [".111111.", "1kkkkkk1", "1keaaek1", "1kkkkkk1", ".111111."],
  book0: ["111111111", "1eeekeee1", "1e11k11e1", "1eeekeee1", "111111111"],
  book1: ["111111111", "1eeekeee1", "1e1ek1ee1", "1e11k11e1", "111111111"],
  mic: [".1j1.", ".111.", "..1..", "..1..", "..1.."],
  broom: ["..m..", "..m..", "..m..", ".mjj.", "jjjjj", "j.j.j"],
  sleepZ: ["111", "..1", ".1.", "111"],
  clap: [".h.h.", "h...h"],
  blush_big: ["ccc", "ccc"],
  tea_blow: ["f.c.f", ".fcf."],
};

/** Stamp characters: digits are palette indices, letters a–m are 10–22. */
function colourOf(ch: string): number {
  if (ch >= "0" && ch <= "9") return Number(ch);
  const code = ch.charCodeAt(0) - 97;
  return code >= 0 && code <= 12 ? 10 + code : 0;
}

function stamp(grid: Uint8Array, name: string, x0: number, y0: number, shear = 0): void {
  const rows = STAMPS[name];
  rows.forEach((row, ry) => {
    const shift = Math.round((shear * (rows.length - 1 - ry)) / 2);
    for (let rx = 0; rx < row.length; rx += 1) {
      const colour = colourOf(row[rx]);
      const x = x0 + rx + shift;
      const y = y0 + ry;
      if (colour && x >= 0 && x < GRID && y >= 0 && y < GRID) grid[y * GRID + x] = colour;
    }
  });
}

/** Mark the pixels just outside the figure with ink, so the silhouette reads at any size. */
function outline(grid: Uint8Array): void {
  const solid = grid.map((colour) => (colour ? 1 : 0));
  for (let y = 0; y < GRID; y += 1) {
    for (let x = 0; x < GRID; x += 1) {
      if (solid[y * GRID + x]) continue;
      const near = (x > 0 && solid[y * GRID + x - 1]) || (x < GRID - 1 && solid[y * GRID + x + 1])
        || (y > 0 && solid[(y - 1) * GRID + x]) || (y < GRID - 1 && solid[(y + 1) * GRID + x]);
      if (near) grid[y * GRID + x] = 1;
    }
  }
}

/** Draw one pose as GRID×GRID palette indices (row-major). */
export function drawPose(pose: Pose = {}): Uint8Array {
  const grid = new Uint8Array(GRID * GRID);
  const sq = Math.max(-2, Math.min(2, pose.sq ?? 0));
  const rx = 13 + sq;
  const ry = 11 - sq;
  const bottom = 42 + (pose.dy ?? 0);
  const cy = bottom - ry;
  const cx = 24 + (pose.dx ?? 0);
  const lean = pose.lean ?? 0;
  const shiftAt = (y: number) => Math.round((lean * (bottom - y)) / (2 * ry));
  const setPixel = (target: Uint8Array, x: number, y: number, colour: number) => {
    if (x >= 0 && x < GRID && y >= 0 && y < GRID) target[y * GRID + x] = colour;
  };

  // Ground shadow stays on the floor while Lá hops, and shrinks as Lá goes up.
  const lift = Math.max(0, -(pose.dy ?? 0));
  const shadowRx = Math.max(6, 12 - lift);
  for (let x = cx - shadowRx; x <= cx + shadowRx; x += 1) {
    setPixel(grid, x, 44, 16);
    if (Math.abs(x - cx) < shadowRx - 2) setPixel(grid, x, 45, 16);
  }
  const shadow = grid.slice();

  const figure = new Uint8Array(GRID * GRID);
  if (pose.cloak) {
    for (let y = cy - 4; y <= bottom + 1; y += 1) {
      const spread = Math.floor(((y - (cy - 4)) / (bottom - cy + 5)) * 5);
      for (let x = cx - rx - spread; x <= cx + rx + spread; x += 1) {
        if (Math.abs(x - cx) >= rx - 2 || y >= cy + 8) setPixel(figure, x, y, 21);
      }
    }
  }
  for (let y = 0; y < GRID; y += 1) {
    for (let x = 0; x < GRID; x += 1) {
      const sx = x - shiftAt(y);
      const nx = (sx + 0.5 - cx) / rx;
      const ny = (y + 0.5 - cy) / ry;
      if (nx * nx + ny * ny > 1) continue;
      let colour = 2;
      if (nx * 0.6 + ny * 0.8 > 0.62) colour = 3;
      else if (nx * 0.6 + ny * 0.8 < -0.72) colour = 4;
      const bx = (sx + 0.5 - cx) / 6;
      const by = (y + 0.5 - (cy + 6)) / 3.2;
      if (bx * bx + by * by <= 1) colour = 6;
      const gx = (sx + 0.5 - (cx - 7)) / 2.2;
      const gy = (y + 0.5 - (cy - 6)) / 1.4;
      if (gx * gx + gy * gy <= 1) colour = 5;
      figure[y * GRID + x] = colour;
    }
  }

  const top = cy - ry;
  const stemX = cx + shiftAt(top);
  for (let y = top - 3; y < top + 1; y += 1) setPixel(figure, stemX, y, 7);
  stamp(figure, pose.wilt ? "leaves_wilt" : "leaves", stemX - 4, top - 7, pose.leaf ?? 0);

  const arm = pose.arm ?? "down";
  const armY = cy + 3;
  const leftX = cx - rx - 1 + shiftAt(armY);
  const rightX = cx + rx + shiftAt(armY);
  const put = (x: number, y: number) => { setPixel(figure, x, y, 2); };
  if (arm === "hold") {
    put(leftX + 3, armY + 2); put(leftX + 4, armY + 2);
    put(rightX - 3, armY + 2); put(rightX - 4, armY + 2);
  } else if (arm === "hip") {
    put(leftX - 1, armY); put(leftX - 1, armY + 1); put(leftX, armY + 2);
    put(rightX + 1, armY); put(rightX + 1, armY + 1); put(rightX, armY + 2);
  } else if (arm === "clap") {
    put(leftX + 5, armY - 1); put(leftX + 6, armY - 2);
    put(rightX - 5, armY - 1); put(rightX - 6, armY - 2);
  } else {
    put(leftX, armY); put(leftX, armY + 1);
    if (arm === "up") { put(rightX + 1, armY - 2); put(rightX + 2, armY - 3); put(rightX + 2, armY - 4); }
    else if (arm === "up2") { put(rightX + 1, armY - 2); put(rightX + 1, armY - 3); put(rightX + 1, armY - 4); }
    else { put(rightX, armY); put(rightX, armY + 1); }
  }

  outline(figure);
  for (let i = 0; i < grid.length; i += 1) grid[i] = figure[i] || shadow[i];

  const faceShift = shiftAt(cy);
  const eyeY = cy - 3;
  const eyes = pose.eyes ?? "open";
  const eyeName = `eye_${eyes}`;
  const eyeWidth = STAMPS[eyeName][0].length;
  stamp(grid, eyeName, cx - 6 + faceShift + (eyeWidth === 2 ? 1 : 0), eyeY);
  stamp(grid, eyeName, cx + 3 + faceShift, eyeY);
  setPixel(grid, cx - 9 + faceShift, cy + 1, 11);
  setPixel(grid, cx - 8 + faceShift, cy + 1, 11);
  setPixel(grid, cx + 8 + faceShift, cy + 1, 11);
  setPixel(grid, cx + 9 + faceShift, cy + 1, 11);
  if (pose.blush) {
    stamp(grid, "blush_big", cx - 10 + faceShift, cy + 1);
    stamp(grid, "blush_big", cx + 7 + faceShift, cy + 1);
  }
  stamp(grid, `mouth_${pose.mouth ?? "smile"}`, cx - 1 + faceShift, cy + 1);

  if (pose.glasses !== undefined) stamp(grid, "glasses", cx - 7 + faceShift, eyeY - 1 + pose.glasses);
  if (pose.heart !== undefined) stamp(grid, "heart", cx + 10, top - 2 - pose.heart);
  if (pose.cup !== undefined) {
    const cupY = cy + 4 - pose.cup;
    stamp(grid, "cup", cx - 3 + faceShift, cupY);
    if (pose.steam !== undefined) stamp(grid, `steam${Math.abs(Math.round(pose.steam)) % 3}`, cx - 2 + faceShift, cupY - 4);
  }
  if (pose.teaBlow) stamp(grid, "tea_blow", cx - 2 + faceShift, cy - 2);
  if (pose.popcorn !== undefined) {
    const pOff = pose.popcorn % 2 === 0 ? 0 : -1;
    stamp(grid, "popcorn", cx - 3 + faceShift, cy + 4 + pOff);
  }
  if (pose.pillow) stamp(grid, "pillow", cx - 4 + faceShift, cy + 3);
  if (pose.book !== undefined) stamp(grid, `book${Math.abs(Math.round(pose.book)) % 2}`, cx - 4 + faceShift, cy + 3);
  if (pose.flag !== undefined) stamp(grid, "flag_body", cx + rx + 1 + faceShift, top + 2, pose.flag);
  if (pose.sign !== undefined) {
    stamp(grid, pose.sign === "flipped" ? "sign_flipped" : "sign_up", cx + rx - 2 + faceShift, top + 1);
  }
  if (pose.mic !== undefined) stamp(grid, "mic", cx + rx - 1 + faceShift + pose.mic, cy - 2);
  if (pose.broom !== undefined) stamp(grid, "broom", cx + rx - 1 + faceShift, cy + 2, pose.broom);
  if (pose.cloud !== undefined) stamp(grid, `cloud${Math.abs(Math.round(pose.cloud)) % 3}`, cx - 4, Math.max(1, top - 11));
  if (pose.sleepZ !== undefined) stamp(grid, "sleepZ", cx + rx - 1 + faceShift, Math.max(2, top - 2 - pose.sleepZ));
  if (pose.clap !== undefined) stamp(grid, "clap", cx - 2 + faceShift, cy - 1 - pose.clap);
  if (pose.confetti !== undefined) {
    const p = Math.abs(Math.round(pose.confetti)) % 4;
    const spots: readonly [number, number, number][] = [
      [8 + p, 6 + p, 12],
      [38 - p, 8 + (p % 2), 19],
      [11, 14 + p, 20],
      [36, 15 + ((p + 1) % 3), 11],
      [16 + p, 5, 17],
      [31 - p, 6 + p, 12],
    ];
    for (const [x, y, c] of spots) setPixel(grid, x, y, c);
  }
  if (pose.sweat) stamp(grid, "sweat", cx + rx - 1 + faceShift, top + 2);
  if (pose.sparkle) {
    stamp(grid, "sparkle", cx - rx - 4, top - 2);
    stamp(grid, "sparkle", cx + rx + 2, top + 4);
  }
  return grid;
}

/** One SVG path per colour: each horizontal run becomes a 1-pixel-tall rectangle. */
export function pixelPaths(grid: Uint8Array): Array<{ colour: number; d: string }> {
  const parts = new Map<number, string[]>();
  for (let y = 0; y < GRID; y += 1) {
    let x = 0;
    while (x < GRID) {
      const colour = grid[y * GRID + x];
      let end = x + 1;
      while (end < GRID && grid[y * GRID + end] === colour) end += 1;
      if (colour) {
        const list = parts.get(colour) ?? [];
        list.push(`M${x} ${y}h${end - x}v1h${x - end}z`);
        parts.set(colour, list);
      }
      x = end;
    }
  }
  return [...parts.entries()].sort((a, b) => a[0] - b[0]).map(([colour, list]) => ({ colour, d: list.join("") }));
}

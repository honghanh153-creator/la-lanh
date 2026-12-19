import { ITEM_CODES, type ItemCode } from "./items";

const SIZE = 5;

// A fixed 5x5 mirrored pattern per item: placeholder pixel art until the real pictures (week 5). It
// is a picture only: no text, hidden from screen readers, so after the pick nobody can read the item
// off the screen (AC-B07).
export function glyphCells(code: ItemCode): boolean[][] {
  const seed = ITEM_CODES.indexOf(code) + 1;
  let state = (seed * 2654435761) >>> 0;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state >>> 24;
  };
  return Array.from({ length: SIZE }, () => {
    const half = [next() & 1, next() & 1, next() & 1].map(Boolean);
    return [half[0], half[1], half[2], half[1], half[0]];
  });
}

export function ItemGlyph({ code }: { code: ItemCode }) {
  const cells = glyphCells(code);
  return (
    <svg className="backpack-glyph" viewBox={`0 0 ${SIZE} ${SIZE}`} width="20" height="20" aria-hidden="true" focusable="false">
      {cells.flatMap((row, y) => row.map((on, x) => (on ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" /> : null)))}
    </svg>
  );
}

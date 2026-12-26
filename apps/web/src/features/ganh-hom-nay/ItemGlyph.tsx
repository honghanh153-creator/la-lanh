import type { ItemCode } from "./items";

import { glyphCells, GLYPH_SIZE } from "./glyphCells";

export function ItemGlyph({ code }: { code: ItemCode }) {
  const cells = glyphCells(code);
  return (
    <svg className="backpack-glyph" viewBox={`0 0 ${GLYPH_SIZE} ${GLYPH_SIZE}`} width="20" height="20" aria-hidden="true" focusable="false">
      {cells.flatMap((row, y) => row.map((on, x) => (on ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" /> : null)))}
    </svg>
  );
}

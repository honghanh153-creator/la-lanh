import { useMemo, useState } from "react";

import { GRID, PALETTE, PALETTE_OPACITY, drawPose, pixelPaths } from "../../shared/ui/companion/pixel/pixelSprite";
import { STICKER_CARD_PATH, getStickerPose, renderStickerSvg } from "./stickerExport";
import { PIXEL_STICKERS, stickersForSlot, type PixelSticker, type StickerSlot } from "./stickers";
import "./mam-xanh.css";

type Props = {
  slot: StickerSlot;
  /** Show all 24 stickers regardless of slot (optional preview mode). */
  showAll?: boolean;
  /** Called with the pure SVG string when the user confirms exporting the previewed sticker. */
  onExport?: (svg: string, sticker: PixelSticker) => void;
};

function StickerSvg({ sticker, className }: { sticker: PixelSticker; className: string }) {
  const parts = useMemo(() => pixelPaths(drawPose(getStickerPose(sticker))), [sticker]);
  return (
    <svg
      className={className}
      viewBox="0 0 240 280"
      role="img"
      aria-label={sticker.text}
    >
      <path d={STICKER_CARD_PATH} fill={sticker.bg} />
      <g transform="translate(36 24) scale(3.5)" shapeRendering="crispEdges" data-grid={GRID}>
        {parts.map(({ colour, d }) => (
          <path key={colour} d={d} fill={PALETTE[colour]} fillOpacity={PALETTE_OPACITY[colour]} />
        ))}
      </g>
      <text
        x="120"
        y="236"
        textAnchor="middle"
        fill={sticker.accent}
        fontFamily="system-ui, sans-serif"
        fontSize={sticker.text.length > 20 ? 13 : 16}
        fontWeight="700"
      >
        {sticker.text}
      </text>
    </svg>
  );
}

/**
 * Ready-to-wire 3-slot sticker picker ("task-done" | "play" | "tap-la").
 * Shows a live preview before export and outputs a pure code-drawn SVG with zero personal data.
 */
export function StickerPicker({ slot, showAll = false, onExport }: Props) {
  const list = useMemo(
    () => (showAll ? PIXEL_STICKERS : stickersForSlot(slot)),
    [showAll, slot],
  );
  const [selectedId, setSelectedId] = useState<string>(list[0]?.id ?? PIXEL_STICKERS[0].id);
  const selected = list.find((item) => item.id === selectedId) ?? list[0] ?? PIXEL_STICKERS[0];

  const handleExport = () => {
    const svg = renderStickerSvg(selected);
    onExport?.(svg, selected);
  };

  return (
    <section className="mx-sticker-picker" aria-label="Chọn sticker Lá" data-slot={slot}>
      <div className="mx-sticker-preview" aria-label="Xem trước sticker">
        <StickerSvg sticker={selected} className="mx-sticker-preview__svg" />
        <div className="mx-sticker-preview__actions">
          <button
            type="button"
            className="mx-sticker-export-btn"
            aria-label={`Lưu sticker ${selected.text}`}
            onClick={handleExport}
          >
            Lưu ảnh sticker
          </button>
        </div>
      </div>

      <div className="mx-sticker-grid" role="group" aria-label="Danh sách sticker">
        {list.map((sticker) => (
          <button
            key={sticker.id}
            type="button"
            className="mx-sticker-item"
            aria-pressed={sticker.id === selected.id}
            aria-label={sticker.text}
            onClick={() => setSelectedId(sticker.id)}
          >
            <StickerSvg sticker={sticker} className="mx-sticker-item__svg" />
            <span>{sticker.text}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

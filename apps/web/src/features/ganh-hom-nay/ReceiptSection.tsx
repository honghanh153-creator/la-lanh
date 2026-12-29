import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { clearShareRasterCache, svgDataUrl, svgToPngFile } from "../card/shareRaster";
import { cachedShareFontCss, loadShareFontCss } from "../card/shareFonts";
import type { Weight } from "./composeReply";
import { copy } from "./copy";
import type { ItemCode } from "./items";
import { useBackpackLifetime } from "./useBackpackLifetime";
import { buildReceiptSvg, EMPTY_RECEIPT, itemLine, RECEIPT_FILE_NAME, RECEIPT_SIZE, receiptAlt, receiptLines, type ReceiptChoice } from "./receipt";

/**
 * US-29 AC-B31: the optional "Hóa đơn hôm nay" picture. Closed until the reader asks. The preview is
 * the general lines; a line about their own situation appears only when they switch it on, and the
 * "đã làm" line only when they press [Mình đã làm]. Built and saved on the device; nothing is sent.
 * The picture cache is emptied when this section goes away, so no picture outlives the visit.
 *
 * A save that is still being drawn when the backpack is cleared (Che nhanh, personal data cleared, the
 * page hidden or left, a session change) or when the picture changes under it (a line switched off)
 * is void: when the PNG finishes nothing is made into a file and nothing is downloaded (AC-B27–B29).
 */
export function ReceiptSection({ items, weight }: { items: readonly ItemCode[]; weight: Weight }) {
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<ReceiptChoice>(EMPTY_RECEIPT);
  const [fontCss, setFontCss] = useState<string | null>(cachedShareFontCss);
  const [failed, setFailed] = useState(false);
  // Every save takes the current number and delivers only if it is still the current one.
  const generation = useRef(0);
  const voidPendingSave = useCallback(() => {
    generation.current += 1;
    clearShareRasterCache();
  }, []);
  useBackpackLifetime(voidPendingSave);

  useEffect(() => {
    if (!open || fontCss !== null) return;
    let live = true;
    void loadShareFontCss().then((css) => live && setFontCss(css), () => live && setFontCss(""));
    return () => {
      live = false;
    };
  }, [open, fontCss]);

  useEffect(() => voidPendingSave, [voidPendingSave]);

  const lines = useMemo(() => receiptLines(items, weight, choice), [items, weight, choice]);
  const svg = useMemo(() => (open && fontCss !== null ? buildReceiptSvg(lines, fontCss) : null), [open, fontCss, lines]);

  const toggleItem = (code: ItemCode) =>
    setChoice((current) => ({
      ...current,
      shownItems: current.shownItems.includes(code) ? current.shownItems.filter((c) => c !== code) : [...current.shownItems, code],
    }));

  // A different picture (a line switched on or off) is a different save: the old one must not land.
  useEffect(() => {
    generation.current += 1;
  }, [svg]);

  const save = async () => {
    if (!svg) return;
    const ticket = generation.current;
    const stale = () => generation.current !== ticket;
    setFailed(false);
    try {
      const file = await svgToPngFile(svg, RECEIPT_SIZE.width, RECEIPT_SIZE.height, RECEIPT_FILE_NAME);
      if (stale()) return;
      const url = URL.createObjectURL(file);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = file.name;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      if (!stale()) setFailed(true);
    }
  };

  if (!open) {
    return (
      <div className="backpack__template">
        <button type="button" className="backpack__quiet" onClick={() => setOpen(true)}>
          {copy("web.backpack.ui.receipt.open")}
        </button>
      </div>
    );
  }

  return (
    <div className="backpack__template backpack__receipt">
      <p className="backpack__offer-heading">{copy("web.backpack.ui.receipt.preview")}</p>
      {svg ? <img className="backpack__receipt-img" src={svgDataUrl(svg)} alt={receiptAlt(lines)} width="270" height="338" /> : null}
      <div role="group" aria-label={copy("web.backpack.ui.receipt.show_line")} className="backpack__options">
        {items.map((code) => (
          <button key={code} type="button" aria-pressed={choice.shownItems.includes(code)} onClick={() => toggleItem(code)}>
            {itemLine(code, weight)}
          </button>
        ))}
        <button type="button" aria-pressed={choice.done} onClick={() => setChoice((current) => ({ ...current, done: !current.done }))}>
          {copy("web.backpack.ui.receipt.done_button")}
        </button>
      </div>
      <p className="backpack__hint">{copy("web.backpack.ui.receipt.warning")}</p>
      <button type="button" className="backpack__primary" disabled={!svg} onClick={() => void save()}>
        {copy("web.backpack.ui.receipt.save")}
      </button>
      {failed ? <p className="backpack__hint" role="status">{copy("web.backpack.ui.receipt.failed")}</p> : null}
    </div>
  );
}

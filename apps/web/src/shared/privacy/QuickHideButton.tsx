import "./quick-hide.css";
import { QUICK_HIDE_COPY } from "./copy";
import { requestQuickHide } from "./quickHide";
import { quickHideOn } from "./quickHideFlag";

/** The one Che nhanh button, put in the same place on every screen with private words (US-28). */
export function QuickHideButton() {
  if (!quickHideOn()) return null;
  return (
    <div className="quick-hide-row">
      <button className="quick-hide-button" onClick={requestQuickHide} type="button">{QUICK_HIDE_COPY.button}</button>
    </div>
  );
}

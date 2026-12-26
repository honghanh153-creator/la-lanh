import "./quick-hide.css";
import { useNavigate } from "react-router-dom";

import { QUICK_HIDE_COPY as copy } from "./copy";
import { quickHideOn } from "./flag";
import { NEUTRAL_PATH } from "./paths";
import { requestQuickHide } from "./quickHide";

/**
 * [Che nhanh] (US-28). One press, no question: every registered clearer empties its screen, then
 * the neutral page replaces this history entry. Nothing is stored, sent, logged or counted.
 * Renders its own right-aligned row, to sit right under a screen's header; renders nothing while
 * the flag is off.
 */
export function QuickHideButton() {
  const navigate = useNavigate();
  if (!quickHideOn()) return null;
  return (
    <div className="quick-hide">
      <button
        className="quick-hide__button"
        onClick={() => {
          requestQuickHide();
          void navigate(NEUTRAL_PATH, { replace: true });
        }}
        type="button"
      >
        {copy["web.quickhide.button"]}
      </button>
    </div>
  );
}

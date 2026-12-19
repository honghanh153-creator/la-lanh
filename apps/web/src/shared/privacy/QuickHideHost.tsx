import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

import { QUICK_HIDE_EVENT } from "./quickHide";
import { quickHideOn } from "./quickHideFlag";

export const QUICK_HIDE_PATH = "/che";
const NEUTRAL_TITLE = "Lá Lành";

/**
 * Mounted once in the app shell. On Che nhanh it leaves the private screen for the neutral page
 * (replacing the history entry, so Back does not return to the words) and drops what the query
 * cache holds in memory. It writes nothing and sends nothing.
 */
export function QuickHideHost() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!quickHideOn()) return;
    const onQuickHide = () => {
      document.title = NEUTRAL_TITLE;
      void navigate(QUICK_HIDE_PATH, { replace: true });
      // After the screen has gone, so no still-mounted screen asks the server again.
      window.setTimeout(() => queryClient.clear(), 0);
    };
    window.addEventListener(QUICK_HIDE_EVENT, onQuickHide);
    return () => window.removeEventListener(QUICK_HIDE_EVENT, onQuickHide);
  }, [navigate, queryClient]);
  return null;
}

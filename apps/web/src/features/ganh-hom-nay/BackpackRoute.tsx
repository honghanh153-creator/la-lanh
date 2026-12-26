import { useEffect, useRef, useState, type ComponentType } from "react";
import { Link } from "react-router-dom";

import { copy } from "./copy";
import { REST_PATH } from "./paths";
import { SupportLine } from "./SupportLine";
import "./backpack.css";

type Load = () => Promise<{ BackpackPage: ComponentType }>;

const loadPage: Load = () => import("./BackpackPage");
const reloadApp = () => window.location.reload();

/**
 * US-29 AC-B35: the flow is its own file. It runs on the device, so there is no loading state for the
 * reader's data; when the file does not arrive, one short sentence and [Thử lại], with the support line
 * (AC-B21) and the way to rest still there. A browser may keep a failed import, so online the retry
 * reloads the app (nothing has been picked yet); offline it only asks for the file again.
 */
export function BackpackRoute({ load = loadPage, reload = reloadApp }: { load?: Load; reload?: () => void }) {
  const [loaded, setLoaded] = useState<{ Page: ComponentType } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let live = true;
    load().then(
      (module) => { if (live) setLoaded({ Page: module.BackpackPage }); },
      () => { if (live) setFailed(true); },
    );
    return () => { live = false; };
  }, [load, attempt]);

  useEffect(() => {
    if (failed) heading.current?.focus();
  }, [failed]);

  const retry = () => {
    if (navigator.onLine) return reload();
    setFailed(false);
    setAttempt((n) => n + 1);
  };

  if (loaded) return <loaded.Page />;
  return (
    <main className="backpack" aria-labelledby={failed ? "backpack-title" : undefined}>
      <SupportLine />
      {failed && (
        <>
          <h1 id="backpack-title" ref={heading} tabIndex={-1} className="backpack__title">{copy("web.backpack.ui.page.title")}</h1>
          <div className="backpack__panel">
            <p role="alert">{copy("web.backpack.ui.error")}</p>
            <div className="backpack__actions">
              <button type="button" className="backpack__primary" onClick={retry}>{copy("web.backpack.ui.retry")}</button>
              <Link to={REST_PATH}>{copy("web.backpack.ui.reply.sit")}</Link>
            </div>
          </div>
        </>
      )}
    </main>
  );
}

import { useEffect, useRef } from "react";
import { Link, Navigate } from "react-router-dom";

import { quickHideOn } from "../../shared/privacy/quickHideFlag";

/** The neutral page Che nhanh leaves you on (US-28 AC-CN10): nothing of yours is on it. */
export function QuickHideNeutralPage() {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  if (!quickHideOn()) return <Navigate replace to="/home" />;
  return (
    <main className="app-page quick-hide-page">
      <h1 ref={heading} tabIndex={-1}>Đã che</h1>
      <p role="status">Chữ đang chọn đã được xóa.</p>
      <Link className="primary-link" to="/home">Mở lại</Link>
    </main>
  );
}

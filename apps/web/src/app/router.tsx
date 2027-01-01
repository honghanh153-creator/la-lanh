import {
  createBrowserRouter,
  isRouteErrorResponse,
  Link,
  type RouteObject,
  useRouteError,
} from "react-router-dom";

import { ExistingUserPage } from "../features/account/ExistingUserPage";
import { BirthDatePage } from "../features/birth/BirthDatePage";
import { BirthSupplementPage } from "../features/birth/BirthSupplementPage";
import { CardPage } from "../features/card/CardPage";
import { BirthCardPage } from "../features/card/BirthCardPage";
import { SharePreviewPage } from "../features/card/SharePreviewPage";
import { ConsentPage } from "../features/consent/ConsentPage";
import { DemoPage } from "../features/consent/DemoPage";
import { CompanionLabPage } from "../features/companion-lab/CompanionLabPage";
import { EntryPage } from "../features/entry/EntryPage";
import { HomePage } from "../features/home/HomePage";
import { NoteDetailPage } from "../features/home/NoteDetailPage";
import { CalculationSettingsPage } from "../features/insights/CalculationSettingsPage";
import { CurrentSkyPage } from "../features/insights/CurrentSkyPage";
import { InsightsPage } from "../features/insights/InsightsPage";
import { ReadingDetailPage } from "../features/insights/ReadingDetailPage";
import { InviteHistoryPage } from "../features/la-chung/InviteHistoryPage";
import { ResponseManagementPage } from "../features/la-chung/ResponseManagementPage";
import { RetiredFeaturePage } from "../features/la-chung/RetiredFeaturePage";
import { ResultPage } from "../features/la-chung/ResultPage";
import { PublicRadarPage } from "../features/radar/PublicRadarPage";
import { RadarCardPage } from "../features/radar/RadarCardPage";
import { RadarContinuePage } from "../features/radar/RadarContinuePage";
import { RadarLandingPage } from "../features/radar/RadarLandingPage";
import { RadarOwnerResultPage } from "../features/radar/RadarOwnerResultPage";
import { RadarPrivateStartPage } from "../features/radar/RadarPrivateStartPage";
import { RadarReceiptPage } from "../features/radar/RadarReceiptPage";
import { RadarReceivedPage, RadarReceivedResultPage } from "../features/radar/RadarReceivedPage";
import { RadarStartPage } from "../features/radar/RadarStartPage";
import { ProfilePage } from "../features/profile/ProfilePage";
import { AuraCutoverPage } from "../features/reveal/AuraCutoverPage";
import { RevealPage } from "../features/reveal/RevealPage";
import { SavedPage } from "../features/saved/SavedPage";
import { WeekNotePage } from "../features/week/WeekNotePage";
import { BackpackRoute } from "../features/ganh-hom-nay/BackpackRoute";
import { BACKPACK_PATH } from "../features/ganh-hom-nay/BackpackEntryCard";
import { GANH_HOM_NAY_ON } from "../features/ganh-hom-nay/flag";
import { WelcomePage } from "../features/welcome/WelcomePage";
import { TarotPage } from "../features/tarot/TarotPage";
import { MonthAskPage } from "../features/month/MonthAskPage";
import { RestPage } from "../features/home/compact/RestPage";
import { ContentStudioPage } from "../features/studio/ContentStudioPage";
import { NeutralPage } from "../shared/privacy/NeutralPage";
import { NEUTRAL_PATH } from "../shared/privacy/paths";
import { AppShell } from "./AppShell";

function RouteErrorPage() {
  const error = useRouteError();
  const title = isRouteErrorResponse(error) && error.status === 404
    ? "Trang này chưa nảy mầm."
    : "Lá Lành đang cần một nhịp nghỉ.";

  return (
    <div className="app-shell ultraviolet-app"><main className="app-page route-error">
      <p className="eyebrow">Có một nốt lặng</p>
      <h1>{title}</h1>
      <p>Quay về điểm bắt đầu và thử lại nhé.</p>
      <Link className="primary-link" to="/">
        Về trang chào
      </Link>
    </main></div>
  );
}

export const appRoutes: RouteObject[] = [
  {
    path: "/",
    element: <AppShell />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        index: true,
        element: <EntryPage />,
      },
      {
        path: "welcome",
        element: <WelcomePage />,
      },
      { path: "consent", element: <WelcomePage /> },
      { path: "privacy", element: <ConsentPage /> },
      { path: "demo", element: <DemoPage /> },
      // QA-only comparison of companion options; reads/writes no personal data.
      { path: "companion-lab", element: <CompanionLabPage /> },
      { path: "birth", element: <BirthDatePage /> },
      { path: "birth-time", element: <BirthSupplementPage /> },
      { path: "reveal", element: <RevealPage /> },
      { path: "aura-cutover", element: <AuraCutoverPage /> },
      { path: "reveal/aura", element: <AuraCutoverPage /> },
      { path: "insights", element: <InsightsPage /> },
      { path: "natal", element: <InsightsPage /> },
      { path: "insights/settings", element: <CalculationSettingsPage /> },
      { path: "insights/current-sky", element: <CurrentSkyPage /> },
      { path: "insights/:claimId", element: <ReadingDetailPage /> },
      { path: "la-chung/history", element: <InviteHistoryPage /> },
      { path: "la-chung/result/:requestId", element: <ResultPage /> },
      { path: "la-chung/manage-response", element: <ResponseManagementPage /> },
      { path: "la-chung/*", element: <RetiredFeaturePage /> },
      { path: "radar", element: <RadarLandingPage /> },
      { path: "radar/start", element: <RadarPrivateStartPage /> },
      { path: "radar/invite", element: <RadarStartPage /> },
      { path: "radar/continue", element: <RadarContinuePage /> },
      { path: "radar/receipt", element: <RadarReceiptPage /> },
      { path: "radar/received", element: <RadarReceivedPage /> },
      { path: "radar/received/:requestId", element: <RadarReceivedResultPage /> },
      { path: "radar/result/:requestId", element: <RadarOwnerResultPage /> },
      { path: "vong-la", element: <RadarLandingPage /> },
      { path: "vong-la/setup", element: <RadarStartPage /> },
      { path: "home", element: <HomePage /> },
      { path: "note/today", element: <NoteDetailPage /> },
      // US-26 (#1115): answers 404 → /home while the server flag is off.
      { path: "week", element: <WeekNotePage /> },
      // US-29 (#1276): the route exists only while the switch is on (AC-B01).
      ...(GANH_HOM_NAY_ON ? [{ path: BACKPACK_PATH.slice(1), element: <BackpackRoute /> }] : []),
      { path: "card", element: <CardPage /> },
      { path: "birth-card", element: <BirthCardPage /> },
      { path: "share/:token", element: <SharePreviewPage /> },
      { path: "saved", element: <SavedPage /> },
      { path: "profile", element: <ProfilePage /> },
      { path: "existing-user", element: <ExistingUserPage key="google-login" /> },
      { path: "auth/callback", element: <ExistingUserPage key="google-callback" /> },
      { path: "tarot", element: <TarotPage /> },
      { path: "hoi-thang", element: <MonthAskPage /> },
      { path: "nghi", element: <RestPage /> },
      { path: "tarot/:sessionId", element: <TarotPage /> },
    ],
  },
  // US-28 (#1278): outside AppShell, so no session check, request or bottom bar. Redirects to
  // /home while QUICK_HIDE_ON is false.
  {
    path: NEUTRAL_PATH,
    element: <div className="app-shell ultraviolet-app"><NeutralPage /></div>,
    errorElement: <RouteErrorPage />,
  },
  {
    path: "/studio",
    element: <ContentStudioPage />,
    errorElement: <RouteErrorPage />,
  },
  {
    path: "/la-chung/i/:token",
    element: <div className="app-shell ultraviolet-app"><RetiredFeaturePage /></div>,
    errorElement: <RouteErrorPage />,
  },
  {
    path: "/radar/i/:token",
    element: <PublicRadarPage />,
    errorElement: <RouteErrorPage />,
  },
  {
    path: "/radar/the/:token",
    element: <RadarCardPage />,
    errorElement: <RouteErrorPage />,
  },
];

export function createAppRouter() {
  return createBrowserRouter(appRoutes);
}

export { HOC_ENABLED } from "./flag";
export {
  HOC_UI_COPY,
  M1_BTN_ACCEPT,
  M1_BTN_GENERAL,
  M1_CONSENT_PROMPT,
  M1_PRIVACY_LINE,
  N1_CHECK_KIN_LINE,
  O1_TAN_CRUSH_GATE,
  P2_HEAVY_SUPPORT,
  WHICH_REPLY_FILENAMES,
} from "./copy";
export {
  checkManipulation,
  MANIPULATION_CATEGORY_LABELS,
  normalizeVietnamese,
  type ManipulationCategory,
  type ManipulationCheckResult,
} from "./manipulationGuard";
export {
  BACKPACK_TOPIC_LABELS,
  COURSE_GROUPS,
  getLessonByBackpackTopic,
  getLessonsByCourse,
  LESSONS,
  PRACTICE_STYLE_OPTIONS,
  RECOMMENDED_BOOKS,
  selectLesson,
  type BackpackTopic,
  type CourseGroup,
  type CourseId,
  type Lesson,
  type LessonDialogue,
  type PracticeStyle,
  type PracticeStyleOption,
  type RecommendedBook,
  type SelectLessonParams,
  type SelectLessonResult,
} from "./lessons";
export { HocScreen, type ConsentChoice, type HocScreenProps, type SelfCheckChoice } from "./HocScreen";
export {
  BackpackHocEntry,
  CheckKinHocLink,
  ExploreHocEntry,
  TodayHocBanner,
  type BackpackHocEntryProps,
  type CheckKinHocLinkProps,
  type ExploreHocEntryProps,
  type TodayHocBannerProps,
} from "./HocEntryAdapters";
export { WhichReplyCard } from "./WhichReplyCard";
export {
  buildWhichReplyBundle,
  buildWhichReplyCard1Svg,
  buildWhichReplyCard2Svg,
  WHICH_REPLY_SCENARIOS,
  type WhichReplyExportBundle,
  type WhichReplyScenario,
} from "./whichReplySvg";

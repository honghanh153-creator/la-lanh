import { useMemo, useState } from "react";

import {
  HOC_UI_COPY,
  M1_BTN_ACCEPT,
  M1_BTN_GENERAL,
  M1_CONSENT_PROMPT,
  M1_PRIVACY_LINE,
  O1_TAN_CRUSH_GATE,
  P2_HEAVY_SUPPORT,
} from "./copy";
import "./hoc.css";
import {
  COURSE_GROUPS,
  type BackpackTopic,
  type CourseId,
  getLessonsByCourse,
  PRACTICE_STYLE_OPTIONS,
  type PracticeStyle,
  RECOMMENDED_BOOKS,
  selectLesson,
} from "./lessons";
import { WhichReplyCard } from "./WhichReplyCard";

export type ConsentChoice = "pending" | "accepted" | "general";
export type SelfCheckChoice = "done" | "shy" | "notYet" | null;

export interface HocScreenProps {
  /** Optional mood score (1–5) passed in memory when user accepted M1. */
  mood?: number | null;
  /** Optional backpack topic passed in memory when user accepted M1. */
  backpackTopic?: BackpackTopic | null;
  /** Optional initial consent state (used for direct screen states). */
  initialConsent?: ConsentChoice;
  /** Optional initial course selection in memory. */
  initialCourseId?: CourseId;
  /** Optional initial lesson order inside initialCourseId. */
  initialLessonOrder?: number;
  /** Optional callback to open "Chỉ cần được nghe" when user is sad after rejection. */
  onOpenListenOnly?: () => void;
}

/**
 * Track A2 — Học cùng Lá screen.
 *
 * Strictly enforces B9 & M1/O1/P2:
 * - Zero localStorage or sessionStorage access (in-memory React state only).
 * - Zero <input> or <textarea> free-text fields (no data collected about crush).
 * - Zero lesson ID or topic written to window.location, query, hash, or logs.
 */
export function HocScreen({
  mood = null,
  backpackTopic = null,
  initialConsent = "pending",
  initialCourseId,
  initialLessonOrder = 1,
  onOpenListenOnly,
}: HocScreenProps) {
  const [consent, setConsent] = useState<ConsentChoice>(initialConsent);
  const [activeCourseId, setActiveCourseId] = useState<CourseId>(() => {
    if (initialCourseId) return initialCourseId;
    return initialConsent === "accepted" && backpackTopic ? "backpack-8" : "tan-crush";
  });
  const [activeLessonOrder, setActiveLessonOrder] = useState<number>(initialLessonOrder);
  const [readBoundaryInSession, setReadBoundaryInSession] = useState<boolean>(false);
  const [trialIndex, setTrialIndex] = useState<number>(0);
  const [trialSkipped, setTrialSkipped] = useState<boolean>(false);
  const [selfCheck, setSelfCheck] = useState<SelfCheckChoice>(null);
  const [selectedStyle, setSelectedStyle] = useState<PracticeStyle>("hoi-vui");
  const [showAstrologyNote, setShowAstrologyNote] = useState<boolean>(false);

  const consented = consent === "accepted";

  const selection = useMemo(
    () =>
      selectLesson({
        consented,
        mood,
        backpackTopic,
        courseId: activeCourseId,
        lessonOrder: activeLessonOrder,
      }),
    [consented, mood, backpackTopic, activeCourseId, activeLessonOrder],
  );

  const courseLessons = useMemo(
    () => getLessonsByCourse(activeCourseId),
    [activeCourseId],
  );

  const activeLesson =
    activeCourseId === "tan-crush" && activeLessonOrder > 1 && !readBoundaryInSession
      ? courseLessons[0]
      : selection.lesson;

  const activeCourseMeta =
    COURSE_GROUPS.find((course) => course.id === activeCourseId) ?? COURSE_GROUPS[0];

  const activeStyleOption =
    PRACTICE_STYLE_OPTIONS.find((item) => item.id === selectedStyle) ??
    PRACTICE_STYLE_OPTIONS[0];

  const currentTrial =
    activeLesson.trials[trialIndex % activeLesson.trials.length] ??
    activeLesson.trials[0];

  function handleSelectCourse(courseId: CourseId): void {
    setActiveCourseId(courseId);
    setActiveLessonOrder(1);
    setTrialIndex(0);
    setTrialSkipped(false);
    setSelfCheck(null);
  }

  function handleSelectLesson(order: number): void {
    if (activeCourseId === "tan-crush" && order > 1 && !readBoundaryInSession) {
      return;
    }
    setActiveLessonOrder(order);
    setTrialIndex(0);
    setTrialSkipped(false);
    setSelfCheck(null);
  }

  function handleAcceptConsent(): void {
    setConsent("accepted");
    if (backpackTopic && !initialCourseId) {
      setActiveCourseId("backpack-8");
      setActiveLessonOrder(1);
    }
  }

  function handleGeneralConsent(): void {
    setConsent("general");
    if (activeCourseId === "backpack-8") {
      setActiveCourseId("tu-tin");
      setActiveLessonOrder(1);
    }
  }

  return (
    <main className="hoc-screen" aria-label={HOC_UI_COPY.screenTitle}>
      <header className="hoc-header">
        <div className="hoc-header-top">
          <span className="hoc-pill hoc-pill-leaf">{HOC_UI_COPY.consentBadge}</span>
          <span className="hoc-muted">{HOC_UI_COPY.sessionProgressLabel}</span>
        </div>
        <h1 className="hoc-title">{HOC_UI_COPY.screenTitle}</h1>
        <p className="hoc-subtitle">{HOC_UI_COPY.screenSubtitle}</p>
      </header>

      {consent === "pending" ? (
        <section className="hoc-card" aria-labelledby="hoc-consent-heading">
          <h2 id="hoc-consent-heading" className="hoc-section-title">
            {HOC_UI_COPY.consentHeading}
          </h2>
          <p className="hoc-lead-text">{M1_CONSENT_PROMPT}</p>
          <div className="hoc-btn-row">
            <button
              type="button"
              className="hoc-btn hoc-btn-primary"
              onClick={handleAcceptConsent}
            >
              {M1_BTN_ACCEPT}
            </button>
            <button
              type="button"
              className="hoc-btn hoc-btn-secondary"
              onClick={handleGeneralConsent}
            >
              {M1_BTN_GENERAL}
            </button>
          </div>
          <p className="hoc-muted">{M1_PRIVACY_LINE}</p>
        </section>
      ) : (
        <>
          <div className="hoc-mode-bar">
            <span>
              {consented
                ? HOC_UI_COPY.personalizedModeBanner
                : HOC_UI_COPY.generalModeBanner}
            </span>
            <button
              type="button"
              className="hoc-btn hoc-btn-ghost hoc-btn-compact"
              onClick={() => setConsent("pending")}
            >
              Đổi lựa chọn
            </button>
          </div>

          <section aria-label="4 nhóm khóa học">
            <div className="hoc-course-tabs" role="tablist" aria-label="Chọn khóa học">
              {COURSE_GROUPS.map((course) => {
                const isSelected = course.id === activeCourseId;
                return (
                  <button
                    key={course.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    className={`hoc-course-tab${isSelected ? " hoc-course-tab-active" : ""}`}
                    onClick={() => handleSelectCourse(course.id)}
                  >
                    <span className="hoc-course-tab-title">{course.title}</span>
                    <span className="hoc-course-tab-meta">{course.badge}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {activeCourseId === "tan-crush" ? (
            <section className="hoc-note-box" aria-label="Cổng độ tuổi và bài ranh giới">
              <strong>{O1_TAN_CRUSH_GATE}</strong>
              {readBoundaryInSession ? (
                <span className="hoc-pill hoc-pill-leaf">{HOC_UI_COPY.markedReadLabel}</span>
              ) : (
                <button
                  type="button"
                  className="hoc-btn hoc-btn-primary hoc-btn-compact"
                  onClick={() => setReadBoundaryInSession(true)}
                >
                  {HOC_UI_COPY.markReadBtn}
                </button>
              )}
            </section>
          ) : null}

          <section className="hoc-card" aria-label={`Danh sách bài ${activeCourseMeta.title}`}>
            <div className="hoc-header">
              <h2 className="hoc-section-title">{activeCourseMeta.title}</h2>
              <p className="hoc-muted">{activeCourseMeta.subtitle}</p>
            </div>
            <ul className="hoc-lesson-list">
              {courseLessons.map((lesson) => {
                const locked =
                  activeCourseId === "tan-crush" &&
                  lesson.order > 1 &&
                  !readBoundaryInSession;
                const isActive = lesson.order === activeLesson.order;
                return (
                  <li key={lesson.order}>
                    <button
                      type="button"
                      disabled={locked}
                      className={`hoc-lesson-item${isActive ? " hoc-lesson-item-active" : ""}`}
                      onClick={() => handleSelectLesson(lesson.order)}
                    >
                      <span className="hoc-lesson-item-main">
                        <span className="hoc-lesson-item-title">
                          {lesson.order}. {lesson.title}
                        </span>
                        {locked ? (
                          <span className="hoc-lesson-item-sub">
                            {HOC_UI_COPY.lockedLabel}
                          </span>
                        ) : null}
                      </span>
                      <span className="hoc-pill" aria-hidden="true">
                        {locked ? "Khóa" : isActive ? "Đang xem" : "Đọc"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <article className="hoc-hero-card" aria-labelledby="hoc-active-lesson-title">
            <span className="hoc-pill hoc-pill-night">
              {activeCourseMeta.title} · Bài {activeLesson.order}/{courseLessons.length}
            </span>
            <h2 id="hoc-active-lesson-title" className="hoc-lesson-title">
              {activeLesson.title}
            </h2>
            <p className="hoc-lead-text">{activeLesson.coreIdea}</p>
            <p className="hoc-muted">{HOC_UI_COPY.noPersistenceNote}</p>
          </article>

          {selection.hideTrial ? (
            <div className="hoc-note-box" role="status">
              {HOC_UI_COPY.lowMoodNote}
            </div>
          ) : null}

          <section className="hoc-card" aria-labelledby="hoc-dialogue-heading">
            <h3 id="hoc-dialogue-heading" className="hoc-section-title">
              {HOC_UI_COPY.dialogueHeading}
            </h3>
            <div className="hoc-dialogue-grid">
              <div className="hoc-dialogue-box hoc-dialogue-avoid">
                <span className="hoc-dialogue-label">{HOC_UI_COPY.avoidLabel}</span>
                <p className="hoc-body-text">{activeLesson.dialogue.avoid}</p>
              </div>
              <div className="hoc-dialogue-box hoc-dialogue-try">
                <span className="hoc-dialogue-label">{HOC_UI_COPY.trySayingLabel}</span>
                <p className="hoc-body-text">{activeLesson.dialogue.trySaying}</p>
              </div>
            </div>
            {activeLesson.noOneToTextNote ? (
              <p className="hoc-muted">{activeLesson.noOneToTextNote}</p>
            ) : null}
          </section>

          <section className="hoc-card" aria-labelledby="hoc-style-heading">
            <h3 id="hoc-style-heading" className="hoc-section-title">
              {HOC_UI_COPY.astrologyHeading}
            </h3>
            <p className="hoc-muted">{HOC_UI_COPY.astrologyHelper}</p>
            <div className="hoc-style-chips" role="group" aria-label="Chọn kiểu thử">
              {PRACTICE_STYLE_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={selectedStyle === option.id}
                  className={`hoc-chip${selectedStyle === option.id ? " hoc-chip-active" : ""}`}
                  onClick={() => setSelectedStyle(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <p className="hoc-body-text">{activeStyleOption.description}</p>
            <button
              type="button"
              className="hoc-btn hoc-btn-secondary hoc-btn-compact"
              aria-expanded={showAstrologyNote}
              onClick={() => setShowAstrologyNote((prev) => !prev)}
            >
              {HOC_UI_COPY.astrologyToggleLabel}
            </button>
            {showAstrologyNote ? (
              <div className="hoc-note-box">
                <span>{activeStyleOption.astrologyReflection}</span>
                <span>{HOC_UI_COPY.astrologyNoteTemplate}</span>
              </div>
            ) : null}
          </section>

          {!selection.hideTrial ? (
            <section className="hoc-card" aria-labelledby="hoc-trial-heading">
              <h3 id="hoc-trial-heading" className="hoc-section-title">
                {HOC_UI_COPY.trialHeading}
              </h3>
              {trialSkipped ? (
                <p className="hoc-body-text">{HOC_UI_COPY.trialSkippedNote}</p>
              ) : (
                <p className="hoc-body-text">{currentTrial}</p>
              )}
              <div className="hoc-btn-row">
                <button
                  type="button"
                  className="hoc-btn hoc-btn-secondary"
                  onClick={() => {
                    setTrialSkipped(false);
                    setTrialIndex((current) => current + 1);
                  }}
                >
                  {HOC_UI_COPY.switchTrialBtn}
                </button>
                <button
                  type="button"
                  className="hoc-btn hoc-btn-ghost"
                  onClick={() => setTrialSkipped(true)}
                >
                  {HOC_UI_COPY.skipTrialBtn}
                </button>
              </div>
            </section>
          ) : null}

          <section className="hoc-card" aria-labelledby="hoc-selfcheck-heading">
            <h3 id="hoc-selfcheck-heading" className="hoc-section-title">
              {HOC_UI_COPY.selfCheckHeading}
            </h3>
            <div className="hoc-btn-row" role="group" aria-label={HOC_UI_COPY.selfCheckHeading}>
              {(["done", "shy", "notYet"] as const).map((choice) => (
                <button
                  key={choice}
                  type="button"
                  aria-pressed={selfCheck === choice}
                  className={`hoc-btn hoc-btn-secondary${
                    selfCheck === choice ? " hoc-selfcheck-active" : ""
                  }`}
                  onClick={() => setSelfCheck(choice)}
                >
                  {HOC_UI_COPY.selfCheckButtons[choice]}
                </button>
              ))}
            </div>
            {selfCheck ? (
              <p className="hoc-muted" role="status">
                {HOC_UI_COPY.selfCheckReply[selfCheck]}
              </p>
            ) : null}
          </section>

          <section className="hoc-source-box" aria-labelledby="hoc-source-heading">
            <div className="hoc-header-top">
              <h3 id="hoc-source-heading" className="hoc-section-title">
                {HOC_UI_COPY.sourceHeading}
              </h3>
              {activeLesson.isPopularBook ? (
                <span className="hoc-pill hoc-pill-note">
                  {HOC_UI_COPY.popularBookBadge}
                </span>
              ) : null}
            </div>
            <p className="hoc-muted">{activeLesson.sourceNote}</p>
          </section>

          {activeLesson.supportsRejectionRedirect ? (
            <section className="hoc-card" aria-label={HOC_UI_COPY.rejectionRedirectLabel}>
              <p className="hoc-body-text">{HOC_UI_COPY.rejectionRedirectLabel}</p>
              <button
                type="button"
                className="hoc-btn hoc-btn-leaf"
                onClick={() => onOpenListenOnly?.()}
              >
                {HOC_UI_COPY.rejectionRedirectBtn}
              </button>
            </section>
          ) : null}

          {activeLesson.heavyTopicFooter ? (
            <aside className="hoc-danger-box" aria-label="Hỗ trợ khi gặp chuyện nặng">
              <p className="hoc-danger-title">Hỗ trợ an toàn</p>
              <p className="hoc-body-text">{P2_HEAVY_SUPPORT}</p>
            </aside>
          ) : null}

          <WhichReplyCard />

          <section className="hoc-card" aria-labelledby="hoc-books-heading">
            <h2 id="hoc-books-heading" className="hoc-section-title">
              {HOC_UI_COPY.booksHeading}
            </h2>
            <ul className="hoc-book-list">
              {RECOMMENDED_BOOKS.map((book) => (
                <li key={book.title} className="hoc-book-item">
                  <strong>{book.title}</strong> — {book.author}.{" "}
                  <span className="hoc-muted">{book.reason}</span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {consent !== "pending" ? (
        <footer className="hoc-muted">{M1_PRIVACY_LINE}</footer>
      ) : null}
    </main>
  );
}

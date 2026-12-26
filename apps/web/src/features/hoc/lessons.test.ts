import { describe, expect, it } from "vitest";

import {
  type BackpackTopic,
  COURSE_GROUPS,
  getLessonsByCourse,
  LESSONS,
  selectLesson,
} from "./lessons";
import { checkManipulation } from "./manipulationGuard";

describe("4 course groups & 28 lessons", () => {
  it("contains exact lesson counts (8 + 7 + 7 + 6 = 28)", () => {
    expect(COURSE_GROUPS).toHaveLength(4);
    expect(getLessonsByCourse("backpack-8")).toHaveLength(8);
    expect(getLessonsByCourse("tan-crush")).toHaveLength(7);
    expect(getLessonsByCourse("tu-tin")).toHaveLength(7);
    expect(getLessonsByCourse("ket-ban")).toHaveLength(6);
    expect(LESSONS).toHaveLength(28);
  });

  it("covers all 8 distinct backpack topics", () => {
    const expected: BackpackTopic[] = [
      "tim-viec",
      "do-an-thi",
      "nha",
      "tien",
      "ca-lam",
      "sep-cho-lam",
      "phong-tro-ket-ban",
      "so-sanh",
    ];
    const actual = getLessonsByCourse("backpack-8").map((l) => l.backpackTopic);
    expect(actual).toEqual(expected);
  });

  it("ensures every lesson has >= 2 optional trials, unique internal ID, and source note", () => {
    const ids = new Set<string>();
    for (const lesson of LESSONS) {
      expect(ids.has(lesson.id)).toBe(false);
      ids.add(lesson.id);
      expect(lesson.trials.length).toBeGreaterThanOrEqual(2);
      expect(lesson.sourceNote.trim().length).toBeGreaterThan(20);
      expect(lesson.coreIdea.trim().length).toBeGreaterThan(10);
      if (lesson.isPopularBook) {
        expect(lesson.sourceNote.toLowerCase()).toContain("không phải nghiên cứu");
      }
    }
  });

  it("passes manipulationGuard with 0 blocked lines across all 28 lessons", () => {
    const violations: string[] = [];

    for (const lesson of LESSONS) {
      const fields: Array<{ label: string; text: string }> = [
        { label: "coreIdea", text: lesson.coreIdea },
        { label: "dialogue.trySaying", text: lesson.dialogue.trySaying },
        ...lesson.trials.map((text, idx) => ({
          label: `trials[${idx}]`,
          text,
        })),
      ];

      for (const field of fields) {
        const res = checkManipulation(field.text);
        if (res.blocked) {
          violations.push(
            `${lesson.id}.${field.label}: [${res.categories.join(",")}] ${field.text}`,
          );
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("keeps O1 gate metadata on Tán crush 2–7 and never promises faster recovery", () => {
    const tanCrush = getLessonsByCourse("tan-crush");
    expect(tanCrush[0].requiresLessonOne).toBeFalsy();
    expect(tanCrush[0].heavyTopicFooter).toBe(true);
    for (const lesson of tanCrush.slice(1)) {
      expect(lesson.requiresLessonOne).toBe(true);
    }
    const lesson7 = tanCrush[6];
    expect(lesson7.heavyTopicFooter).toBe(true);
    expect(lesson7.supportsRejectionRedirect).toBe(true);
    expect(lesson7.coreIdea.toLowerCase()).not.toContain("vượt qua nhanh hơn");
    expect(lesson7.sourceNote.toLowerCase()).toContain("không hứa");
  });

  it("honors consent and low-mood reading-only rules in selectLesson", () => {
    const unconsented = selectLesson({
      consented: false,
      mood: 1,
      backpackTopic: "tien",
    });
    expect(unconsented.personalized).toBe(false);
    expect(unconsented.hideTrial).toBe(false);
    expect(unconsented.lesson.courseId).toBe("tu-tin");
    expect(unconsented.reason).toBe("general");

    const lowMood = selectLesson({
      consented: true,
      mood: 2,
      backpackTopic: "tim-viec",
    });
    expect(lowMood.personalized).toBe(true);
    expect(lowMood.hideTrial).toBe(true);
    expect(lowMood.lesson.backpackTopic).toBe("tim-viec");
    expect(lowMood.reason).toBe("mood-reading-only");

    const steadyMood = selectLesson({
      consented: true,
      mood: 4,
      backpackTopic: "do-an-thi",
    });
    expect(steadyMood.hideTrial).toBe(false);
    expect(steadyMood.lesson.backpackTopic).toBe("do-an-thi");
    expect(steadyMood.reason).toBe("backpack-match");
  });
});

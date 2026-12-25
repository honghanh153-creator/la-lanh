/**
 * #706: the situations a reader may pick, and the student stories each one points to (#704, #705).
 *
 * Every sentence mirrors apps/api/app/domains/content/copy_registry.json; situations.test.ts keeps
 * them equal. The stories are chosen here, on the device, from this fixed list: the choice never
 * reaches the server (AC1, AC3). The editorial groups describe the stories, never the reader.
 */
export type Situation = "job_search" | "study_and_work" | "money_tight" | "family_pressure";

export type SituationStory = {
  bundle: string;
  headline: string;
  scene: string;
  action: string;
};

export const SITUATION_COPY = {
  "web.chip.situation.legend": "Mình đang…",
  "web.chip.situation.job_search": "Đang tìm việc",
  "web.chip.situation.study_and_work": "Vừa học vừa làm",
  "web.chip.situation.money_tight": "Tiền đang eo hẹp",
  "web.chip.situation.family_pressure": "Áp lực từ gia đình",
  "web.chip.situation.clear": "Bỏ chọn",
} as const;

export const SITUATION_LEGEND = SITUATION_COPY["web.chip.situation.legend"];
export const SITUATION_CLEAR = SITUATION_COPY["web.chip.situation.clear"];

export const SITUATIONS: readonly { value: Situation; label: string }[] = [
  { value: "job_search", label: SITUATION_COPY["web.chip.situation.job_search"] },
  { value: "study_and_work", label: SITUATION_COPY["web.chip.situation.study_and_work"] },
  { value: "money_tight", label: SITUATION_COPY["web.chip.situation.money_tight"] },
  { value: "family_pressure", label: SITUATION_COPY["web.chip.situation.family_pressure"] },
];

export const SITUATION_STORIES: Readonly<Record<Situation, readonly SituationStory[]>> = {
  job_search: [
    {
      bundle: "daily.bundle.perfect-before-start.13",
      headline: "Khi gần hạn nộp mà bạn vẫn sửa hồ sơ.",
      scene: "Khi hồ sơ trên máy đã đủ ý, bạn vẫn sửa mãi dù định gửi bạn xem giúp trước hạn nộp.",
      action: "Gửi bản hồ sơ hiện có cho người bạn định nhờ xem giúp.",
    },
    {
      bundle: "daily.bundle.defend-old-choice.13",
      headline: "Khi hồ sơ gửi đi chưa có hồi âm.",
      scene: "Khi hồ sơ gửi vài nơi chưa có hồi âm, bạn vẫn giữ cách viết cũ vì tiếc công sửa.",
      action: "Kiểm tra cách viết hồ sơ, chọn một chỗ sửa lại cho lần nộp tiếp theo.",
    },
  ],
  study_and_work: [
    {
      bundle: "daily.bundle.changed-plan.13",
      headline: "Khi được đề nghị đổi ca trùng giờ học.",
      scene: "Khi được đề nghị đổi ca làm trùng lịch học, bạn chưa biết hai bên sẽ chốt giờ nào.",
      action: "Nói rõ giờ học cần giữ và đề xuất giờ khác để hai bên chốt ca mới.",
    },
    {
      bundle: "daily.bundle.decision-fatigue.13",
      headline: "Khi mệt sau ca, bài còn nhiều phần.",
      scene: "Khi mệt sau ca làm, bạn phân vân chưa chọn được phần bài nào dù chưa cần quyết ngay.",
      action: "Chọn phần bài gần hạn nộp nhất để làm trước, gác lại các phần chưa gấp.",
    },
  ],
  money_tight: [
    {
      bundle: "daily.bundle.comparison-loop.13",
      headline: "Khi người khác có máy mới, bạn thấy máy mình cũ.",
      scene: "Khi người khác trong lớp khoe máy tính mới, bạn thấy máy mình cũ dù nó vẫn đủ cho bài tập.",
      action: "Ghi hai bài tập bạn đã làm xong trên máy của mình tuần này.",
    },
    {
      bundle: "daily.bundle.group-pressure.13",
      headline: "Khi nhóm lớp chốt đặt áo lớp, bạn vẫn chưa hiểu.",
      scene: "Khi mọi người trong nhóm lớp đồng ý đặt áo lớp rất nhanh, bạn chưa hiểu khoản này có bắt buộc không.",
      action: "Hỏi lớp trưởng trong nhóm xem áo lớp có bắt buộc không và hạn chốt là khi nào.",
    },
  ],
  family_pressure: [
    {
      bundle: "daily.bundle.capacity-before-agreement.13",
      headline: "Khi gia đình muốn bạn học thêm, bạn đã nhận lời.",
      scene: "Khi gia đình muốn bạn học thêm mỗi tối, bạn đã nhận lời cho êm dù lịch đã kín.",
      action: "Kiểm tra lịch tuần này xem tối nào đã kín, chưa cần hứa thêm gì với gia đình lúc này.",
    },
    {
      bundle: "daily.bundle.capacity-before-agreement.14",
      headline: "Khi gia đình nhờ kèm em học giữa tuần thi.",
      scene: "Khi gia đình nhờ bạn kèm em học mỗi tối tuần thi, bạn đã gật đầu dù bài mình còn dồn.",
      action: "Ghi vào lịch tối nào bạn còn thời gian kèm em, chưa cần hứa thêm với gia đình.",
    },
  ],
};

/** Pure: the story for a situation on a given day number. Same day, same story; nothing is stored. */
export function storyFor(situation: Situation, dayNumber: number): SituationStory {
  const stories = SITUATION_STORIES[situation];
  const index = ((Math.trunc(dayNumber) % stories.length) + stories.length) % stories.length;
  return stories[index];
}

/** Pure: whole days since 1970-01-01 for a "YYYY-MM-DD" note date; 0 when it cannot be read. */
export function dayNumberOf(isoDate: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return 0;
  return Math.floor(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / 86_400_000);
}

/** The words the server sends for one chip value of today's card (US-21 AC15). */
export type SituationVariant = { hook: string; manifestation: string; micro_action: string };

/** The part of a Daily reading the variants read and replace; the server's reading satisfies it. */
export type VariantReading = {
  sections: SituationVariant & Record<string, unknown>;
  experiment?: unknown;
  situation_variants?: { [key: string]: SituationVariant } | null;
};

/**
 * Pure: the variant of today's card for a chip value, or null (no choice, no pack, nothing for
 * this value, or an incomplete one). The pack is the same for every reader; the choice is read
 * here, on the device, and never sent.
 */
export function variantFor(reading: Pick<VariantReading, "situation_variants"> | null | undefined, situation: Situation | null): SituationVariant | null {
  if (!reading || !situation) return null;
  const found = reading.situation_variants?.[situation];
  if (!found?.hook || !found.manifestation || !found.micro_action) return null;
  return { hook: found.hook, manifestation: found.manifestation, micro_action: found.micro_action };
}

/**
 * Pure: today's card with the variant's headline, scene and action in place of its own. The card's
 * own keepable action no longer matches the words on screen, so it is not offered (`experiment`
 * null); the card is otherwise unchanged. Without a variant, the very same card comes back.
 */
export function withSituationVariant<T extends VariantReading>(reading: T, situation: Situation | null): T {
  const variant = variantFor(reading, situation);
  if (!variant) return reading;
  return {
    ...reading,
    experiment: null,
    sections: { ...reading.sections, hook: variant.hook, manifestation: variant.manifestation, micro_action: variant.micro_action },
  };
}

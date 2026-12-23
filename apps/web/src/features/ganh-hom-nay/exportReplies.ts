import { composeReply, itemSets, WANTS, WEIGHTS } from "./composeReply";
import { GANH_HOM_NAY_ON } from "./flag";
import type { ItemCode } from "./items";

/**
 * US-29 AC-M03: every reply the backpack can give, as plain data, so the simulated readers
 * (qa/personas/personas-1000.json) are scored on the words the app would really show. It runs on
 * the device's own code and sends nothing anywhere. The flag stays off: this export changes nothing
 * for a reader.
 *
 * `segments` is an editorial map from a picked item to the persona `segment` values that plausibly
 * carry it. It decides who is shown a reply; it is not a score and not a claim about a real person.
 */
export const SEGMENTS_BY_ITEM: Readonly<Record<ItemCode, readonly string[]>> = {
  coursework: ["deadline_heavy", "first_year_away"],
  exam: ["exam_season"],
  job_search: ["final_year_job_hunt", "gap_year", "first_job"],
  shift_work: ["shift_work", "shift_work_young"],
  boss_pressure: ["difficult_boss", "first_job"],
  side_job: ["part_time_job"],
  tuition: ["money_tight", "vocational"],
  month_end: ["money_tight", "dorm_boarding"],
  family_money: ["money_tight", "first_job"],
  parents_expect: ["family_pressure", "final_year_job_hunt"],
  stay_or_leave: ["first_year_away", "family_pressure"],
  tense_home: ["family_pressure"],
  unsaid: ["family_pressure", "lgbtq"],
  someone: ["first_year_away", "social_comparison"],
  roommates: ["dorm_boarding"],
  compare: ["social_comparison"],
  tired_body: ["older_adult", "middle_aged", "parent", "shift_work"],
  unnamed: [
    "parent", "older_adult", "part_time_job", "deadline_heavy", "exam_season", "final_year_job_hunt",
    "first_year_away", "difficult_boss", "vocational", "shift_work_young", "money_tight", "first_job",
    "shift_work", "dorm_boarding", "family_pressure", "social_comparison", "gap_year", "low_digital",
    "middle_aged", "online_seller", "lgbtq", "freelance",
  ],
};

export type ExportedReply = {
  combo_id: string;
  inputs: { items: ItemCode[]; weight: string; want: string };
  output_text: string[];
  ids: string[];
  segments: string[];
};

export type ReplyExport = {
  feature: "ganh-hom-nay";
  /** Always false in this build: scoring is on content, assuming the reader opened it. */
  flag_on: boolean;
  source_sha: string;
  registry_hash: string;
  count: number;
  replies: ExportedReply[];
};

/** All sets (list order, first item drives the offers) by weight by want. */
export function buildReplyExport(source: { sha: string; registryHash: string }): ReplyExport {
  const replies: ExportedReply[] = [];
  for (const items of itemSets()) {
    for (const weight of WEIGHTS) {
      for (const want of WANTS) {
        const reply = composeReply({ items, weight, want });
        const text = [...reply.lines];
        if (reply.offerHeading) text.push(reply.offerHeading);
        for (const offer of reply.offers) text.push(`${offer.label}: ${offer.text}`);
        if (reply.template) text.push(reply.template.text);
        if (reply.template?.exit) text.push(reply.template.exit);
        text.push(reply.truth);
        replies.push({
          combo_id: `${items.join("+")}|${weight}|${want}`,
          inputs: { items: [...items], weight, want },
          output_text: text,
          ids: reply.ids,
          segments: [...new Set(items.flatMap((code) => SEGMENTS_BY_ITEM[code]))].sort(),
        });
      }
    }
  }
  return {
    feature: "ganh-hom-nay",
    flag_on: GANH_HOM_NAY_ON,
    source_sha: source.sha,
    registry_hash: source.registryHash,
    count: replies.length,
    replies,
  };
}

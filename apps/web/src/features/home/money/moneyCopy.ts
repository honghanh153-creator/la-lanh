/**
 * #712: every sentence the money lens shows, with the same approval flag pattern as
 * insights/precisionReasonCopy.ts. `approved` here and the registry status change together;
 * moneyCopy.test.ts pins them to apps/api/app/domains/content/copy_registry.json, so a copy batch
 * that approves an entry makes that test fail until the flag is set here.
 *
 * The lens is offered only when EVERY entry below is approved (moneyCopyReady). Until then the
 * picker is unchanged.
 *
 * Gap kept on purpose (#935 AC1, R2): the consent wording, its buttons and its version come from
 * the owner. There is no approved text anywhere yet (the status route returns only an opaque
 * version id), so `consent` is null and the lens cannot be offered. Nobody writes placeholder
 * wording here.
 */
import type { MoneySituation } from "../../../shared/api/client";

export type MoneyCopyEntry = { id: string; text: string; approved: boolean };

/** Owner-supplied consent wording, bound to the immutable version the server will accept. */
export type MoneyConsentCopy = {
  version: string;
  text: MoneyCopyEntry;
  accept: MoneyCopyEntry;
  decline: MoneyCopyEntry;
};

export type MoneyCopySet = {
  lensName: MoneyCopyEntry;
  lensDetail: MoneyCopyEntry;
  back: MoneyCopyEntry;
  situations: Record<MoneySituation, MoneyCopyEntry>;
  consent: MoneyConsentCopy | null;
};

export const MONEY_SITUATION_ORDER: readonly MoneySituation[] = [
  "tuition_or_rent_shortfall",
  "month_end_shortfall",
  "family_remittance",
  "costly_social_invitation",
];

export const MONEY_COPY: MoneyCopySet = {
  // Web sentences, filed in the registry (category reading). Only those the registry marks approved
  // carry `approved: true`; the rest are still `pending`.
  lensName: { id: "web.money.lens.name", text: "Tiền bạc", approved: false },
  lensDetail: { id: "web.money.lens.detail", text: "Chọn một chuyện về tiền mà bạn đang nghĩ tới.", approved: true },
  back: { id: "web.money.back", text: "Quay lại", approved: true },
  // The four labels were filed as `pending` in the registry by #710.
  situations: {
    tuition_or_rent_shortfall: { id: "lens.money.tuition-or-rent-shortfall.label", text: "Chưa đủ học phí hoặc tiền trọ", approved: false },
    month_end_shortfall: { id: "lens.money.month-end-shortfall.label", text: "Cuối tháng còn ít tiền", approved: false },
    family_remittance: { id: "lens.money.family-remittance.label", text: "Gửi tiền về cho gia đình", approved: false },
    costly_social_invitation: { id: "lens.money.costly-social-invitation.label", text: "Được rủ đi chơi tốn tiền", approved: false },
  },
  consent: null,
};

/** Every sentence of a set, consent wording included. */
export function moneyCopyEntries(copy: MoneyCopySet): MoneyCopyEntry[] {
  return [
    copy.lensName,
    copy.lensDetail,
    copy.back,
    ...MONEY_SITUATION_ORDER.map((situation) => copy.situations[situation]),
    ...(copy.consent ? [copy.consent.text, copy.consent.accept, copy.consent.decline] : []),
  ];
}

/** True only when the consent wording exists and every sentence is approved. Otherwise fail closed. */
export function moneyCopyReady(copy: MoneyCopySet): boolean {
  return copy.consent !== null
    && copy.consent.version.length > 0
    && moneyCopyEntries(copy).every((entry) => entry.approved && entry.text.length > 0);
}

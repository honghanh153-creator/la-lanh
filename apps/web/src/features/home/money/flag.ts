/**
 * #712: the Góc Tiền bạc choice in "Đổi góc đọc". OFF in code: with this false nothing of the
 * lens is rendered, no request is sent and the picker is exactly what it was. It is a second lock
 * next to the server's own switches (`money_consent_enabled`, `money_lens_enabled`, both off by
 * default) and the approved copy (moneyCopy.ts). The three must all agree before a reader sees it.
 * Turning it on is a release decision (R12) after the owner approves the consent and label
 * wording (R2, #935 AC1); the feature work itself never changes this file.
 */
export const MONEY_LENS_ON = false;

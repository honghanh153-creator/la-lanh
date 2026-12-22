/**
 * #1276 / US-29 "Gánh hôm nay" (week 4). Built and kept off: with this false nothing of the
 * backpack is rendered, no route exists and no request is sent (AC-B01). Turning it on is a release
 * decision (R12) after the owner approves the crisis, privacy and consent sentences (R2 kind 3).
 * The feature work itself never changes this file; a test keeps it false.
 */
export const GANH_HOM_NAY_ON = false;

/**
 * US-29 part 2, "Ghim chuyện đang lo" (AC-P01). A second lock, separate from the one above. It stays
 * off, and nothing is read or written for it, until the owner has approved the consent sentence and
 * chosen where the pinned items live (R2 kind 4). Unset means "do not store".
 */
export const GHIM_BA_LO_ON = false;

import { HIDE_VOICE_AND_CA_KHIA_ENABLED } from "./flag";

/**
 * When HIDE_VOICE_AND_CA_KHIA_ENABLED is false (default), current UI keeps showing the voice button.
 * Once turned on, the voice selector is hidden because Lá pixel carries the tone.
 */
export function shouldShowVoiceButton(flag = HIDE_VOICE_AND_CA_KHIA_ENABLED): boolean {
  return !flag;
}

/**
 * When HIDE_VOICE_AND_CA_KHIA_ENABLED is false (default), current UI keeps Cà khịa mode available.
 * Once turned on, Cà khịa mode is hidden from new readings.
 */
export function shouldShowCaKhia(flag = HIDE_VOICE_AND_CA_KHIA_ENABLED): boolean {
  return !flag;
}

/**
 * Removes the "Vibe" prefix/word while keeping the personality label intact (e.g. "Vibe Mộng" -> "Mộng").
 * Leaves the label unchanged when HIDE_VOICE_AND_CA_KHIA_ENABLED is false.
 */
export function normalizePersonalityLabel(
  label: string,
  flag = HIDE_VOICE_AND_CA_KHIA_ENABLED,
): string {
  if (!flag) return label;
  const cleaned = label
    .replace(/^\s*vibe\s*[:·\-–—]?\s*/i, "")
    .replace(/\s*\bvibe\b\s*/gi, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
  return cleaned || label.trim();
}

/**
 * Saved legacy notes (including previously generated Cà khịa notes) always remain readable verbatim.
 */
export function getReadableLegacyNote(note: string): string {
  return note;
}

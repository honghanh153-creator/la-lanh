import { HIDE_VOICE_AND_CA_KHIA_ENABLED } from "./flag";
import {
  getReadableLegacyNote,
  normalizePersonalityLabel,
  shouldShowCaKhia,
  shouldShowVoiceButton,
} from "./voiceMigration";

describe("voiceMigration behind HIDE_VOICE_AND_CA_KHIA_ENABLED", () => {
  it("keeps existing behavior while the flag is false", () => {
    expect(HIDE_VOICE_AND_CA_KHIA_ENABLED).toBe(false);
    expect(shouldShowVoiceButton()).toBe(true);
    expect(shouldShowCaKhia()).toBe(true);
    expect(normalizePersonalityLabel("Vibe Mộng")).toBe("Vibe Mộng");
  });

  it("hides voice selector and Cà khịa when the flag is enabled", () => {
    expect(shouldShowVoiceButton(true)).toBe(false);
    expect(shouldShowCaKhia(true)).toBe(false);
  });

  it("removes the 'Vibe' prefix/word while preserving the personality label when enabled", () => {
    expect(normalizePersonalityLabel("Vibe Mộng", true)).toBe("Mộng");
    expect(normalizePersonalityLabel("Vibe · Thẳng & dễ hiểu", true)).toBe("Thẳng & dễ hiểu");
    expect(normalizePersonalityLabel("vibe: Ấm áp", true)).toBe("Ấm áp");
    expect(normalizePersonalityLabel("Mộng", true)).toBe("Mộng");
  });

  it("keeps saved legacy notes readable verbatim without data loss", () => {
    const legacy = "Ghi chú cũ (bản Cà khịa): Hôm nay đừng vội chốt, cứ đọc lại một nhịp nha.";
    expect(getReadableLegacyNote(legacy)).toBe(legacy);
  });
});

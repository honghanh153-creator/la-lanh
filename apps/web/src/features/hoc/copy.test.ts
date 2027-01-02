import { describe, expect, it } from "vitest";

import {
  M1_BTN_ACCEPT,
  M1_BTN_GENERAL,
  M1_CONSENT_PROMPT,
  M1_PRIVACY_LINE,
  N1_CHECK_KIN_LINE,
  O1_TAN_CRUSH_GATE,
  P2_HEAVY_SUPPORT,
  WHICH_REPLY_FILENAMES,
} from "./copy";

describe("Owner-approved verbatim copy (M1 / N1 / O1 / P2)", () => {
  it("matches M1 consent and privacy strings byte-for-byte", () => {
    expect(M1_CONSENT_PROMPT).toBe(
      "Bạn có muốn Lá dùng lá số, tâm trạng hôm nay và chuyện bạn chọn trong ba lô để gợi ý bài học không? Không đồng ý thì bạn vẫn học được bài chung. Lá không lưu tiến độ học. Bạn tắt được việc này trong Mình.",
    );
    expect(M1_BTN_ACCEPT).toBe("Đồng ý");
    expect(M1_BTN_GENERAL).toBe("Học bài chung");
    expect(M1_PRIVACY_LINE).toBe(
      "Học: nếu bạn đồng ý, Lá dùng lá số, tâm trạng hôm nay và chuyện bạn chọn trong ba lô để gợi ý bài. Lá không lưu tiến độ học. Tắt trong Mình thì từ lúc đó Lá chỉ gợi ý bài chung.",
    );
  });

  it("matches O1 Tán crush gate string byte-for-byte", () => {
    expect(O1_TAN_CRUSH_GATE).toBe(
      "Khóa này dành cho người từ 18 tuổi. Bạn đọc bài ranh giới trước rồi mới mở các bài sau.",
    );
  });

  it("matches P2 heavy-topic support footer byte-for-byte", () => {
    expect(P2_HEAVY_SUPPORT).toBe(
      "Mình rất tiếc vì bạn đang phải chịu điều này. Bài học không thể hỗ trợ tình huống này. Nếu bạn có thể làm hại bản thân lúc này, hãy tìm một người bạn tin cậy ở cạnh và nhờ hỗ trợ khẩn cấp.",
    );
  });

  it("keeps N1 Check kín link generic and free of result details", () => {
    expect(N1_CHECK_KIN_LINE).toContain("Tán crush kiểu tử tế");
    expect(N1_CHECK_KIN_LINE.toLowerCase()).not.toContain("kết quả");
    expect(N1_CHECK_KIN_LINE.toLowerCase()).not.toContain("điểm");
    expect(N1_CHECK_KIN_LINE.toLowerCase()).not.toContain("check kín");
  });

  it("uses neutral share-card filenames with no topic disclosure (B9)", () => {
    expect(WHICH_REPLY_FILENAMES.card1).toBe("la-lanh-the-hoc-1.svg");
    expect(WHICH_REPLY_FILENAMES.card2).toBe("la-lanh-the-hoc-2.svg");
    for (const filename of Object.values(WHICH_REPLY_FILENAMES)) {
      expect(filename).not.toMatch(/crush|tu-tin|ket-ban|learn|ba-lo/i);
    }
  });
});

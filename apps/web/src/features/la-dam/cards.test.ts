import { describe, expect, it } from "vitest";

import {
  filterCardsForFence,
  getDefaultBlockedTopics,
  LA_DAM_CARDS,
  LA_DAM_O1_OPENING,
  LA_DAM_TOPICS,
} from "./cards";

const FORBIDDEN_PATTERNS: readonly RegExp[] = [
  // Sexual content
  /\b(tình dục|sex|hôn|sờ|cởi|nhạy cảm|18\+ nóng)\b/i,
  // Physical dare
  /\b(hít đất|nhảy lò cò|uốn dẻo|cõng|bế|đấm|tát|chạy vòng)\b/i,
  // Food or drink
  /\b(uống bia|uống rượu|cạn ly|nhậu|ăn ớt|ăn chanh|ăn một|uống một)\b/i,
  // Money amount or financial pressure
  /\b(tiền|nghìn đồng|triệu đồng|chuyển khoản|bao nhóm|trả tiền|đặt cọc)\b/i,
  // Post to social media
  /\b(đăng mạng|đăng lên|facebook|tiktok|instagram|story|livestream)\b/i,
  // Message or call absent person
  /\b(nhắn tin|gọi điện|gọi cho|gửi tin nhắn cho|block người)\b/i,
  // Single out someone sitting in the room
  /\b(người bên trái|người bên phải|người đối diện|người ngồi cạnh|ai trong nhóm đáng|chỉ vào một người)\b/i,
];

describe("Lá Dám 36 safe cards (S8)", () => {
  it("contains exact verbatim O1 opening line", () => {
    expect(LA_DAM_O1_OPENING).toBe(
      "Cả nhóm đều từ 18 tuổi trở lên chứ? Ai cũng có thể bỏ lượt, không cần giải thích. Đừng quay hay chụp người khác khi họ chưa đồng ý.",
    );
  });

  it("blocks Ngoại hình by default among the 5 fence topics", () => {
    expect(LA_DAM_TOPICS).toHaveLength(5);
    expect(getDefaultBlockedTopics()).toEqual(["appearance"]);
    const appearance = LA_DAM_TOPICS.find((t) => t.id === "appearance");
    expect(appearance?.label).toBe("Ngoại hình");
    expect(appearance?.defaultBlocked).toBe(true);
  });

  it("has exactly 36 cards split 12 / 12 / 12 with unique IDs", () => {
    expect(LA_DAM_CARDS).toHaveLength(36);
    expect(LA_DAM_CARDS.filter((c) => c.deck === "nhe")).toHaveLength(12);
    expect(LA_DAM_CARDS.filter((c) => c.deck === "that-long")).toHaveLength(12);
    expect(LA_DAM_CARDS.filter((c) => c.deck === "hai")).toHaveLength(12);

    const ids = new Set(LA_DAM_CARDS.map((c) => c.id));
    expect(ids.size).toBe(36);
  });

  it("contains zero forbidden themes across all 36 cards", () => {
    for (const card of LA_DAM_CARDS) {
      expect(card.text.trim().length).toBeGreaterThan(10);
      expect(["that", "dam"]).toContain(card.kind);
      for (const pattern of FORBIDDEN_PATTERNS) {
        expect(card.text, `Card ${card.id} matched ${pattern}`).not.toMatch(pattern);
      }
    }
  });

  it("filters cards cleanly by deck and blocked topics", () => {
    const sample = [
      ...LA_DAM_CARDS.slice(0, 2),
      { id: "tag-1", deck: "nhe" as const, kind: "that" as const, text: "Câu gắn chủ đề", topicTag: "money" as const },
    ];
    const filtered = filterCardsForFence(sample, "nhe", new Set(["money"]));
    expect(filtered.map((c) => c.id)).toEqual(["nhe-01", "nhe-02"]);
  });
});

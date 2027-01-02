export type StoryBranch = "co-nguoi-de-nho" | "tu-lam-mot-minh" | "tim-cho-ho-tro";
export type StoryCharacter = "vy" | "hung";
export type StorySceneKey =
  | "desk-phone"
  | "split-notes"
  | "night-rest"
  | "message-friend"
  | "two-replies"
  | "office-door"
  | "next-step-sheet"
  | "factory-break"
  | "locker-note"
  | "shift-swap"
  | "union-desk"
  | "quiet-walk";

export interface StoryFrame {
  readonly index: 1 | 2 | 3;
  readonly title: string;
  readonly caption: string;
  readonly sceneKey: StorySceneKey;
}

export interface ShortStoryItem {
  readonly id: string;
  readonly branch: StoryBranch;
  readonly character: StoryCharacter;
  readonly characterLabel: string;
  readonly title: string;
  readonly heavyTopics: readonly string[];
  readonly frames: readonly [StoryFrame, StoryFrame, StoryFrame];
  readonly closingLine: string;
  readonly smallStep: string;
}

export const STORY_BRANCHES: readonly { readonly id: StoryBranch; readonly label: string }[] = [
  { id: "co-nguoi-de-nho", label: "Có người để nhờ" },
  { id: "tu-lam-mot-minh", label: "Tự làm một mình" },
  { id: "tim-cho-ho-tro", label: "Tìm chỗ hỗ trợ khác" },
] as const;

export const STORY_CHARACTERS: readonly { readonly id: StoryCharacter; readonly label: string }[] = [
  { id: "vy", label: "Chuyện sinh viên" },
  { id: "hung", label: "Chuyện người đi làm" },
] as const;

/**
 * 6 truyện ngắn hư cấu 3 khung (3 nhánh × 2 nhân vật Vy / Hùng).
 * Không câu "rồi sẽ ổn", không cảnh cả nhà sum họp.
 */
export const SHORT_STORIES: readonly ShortStoryItem[] = [
  // Nhánh 1 — Có người để nhờ
  {
    id: "vy-co-nguoi-de-nho",
    branch: "co-nguoi-de-nho",
    character: "vy",
    characterLabel: "Vy · Sinh viên năm ba, ở trọ",
    title: "Nhắn riêng một câu có lối lui",
    heavyTopics: ["hoc-tap", "do-an"],
    frames: [
      {
        index: 1,
        title: "Khung 1 · Trước khi nhắn",
        caption: "Slide nhóm còn trống nửa phần. Vy mở khung chat riêng với một bạn cùng nhóm.",
        sceneKey: "desk-phone",
      },
      {
        index: 2,
        title: "Khung 2 · Hai khả năng",
        caption:
          "Vy nhắn: “Mình hơi quá tải, bạn nhận phần 2 được không? Không được cũng không sao.”",
        sceneKey: "message-friend",
      },
      {
        index: 3,
        title: "Khung 3 · Câu trả lời nào cũng nhẹ hơn",
        caption:
          "Có khi bạn ấy nhận giúp, cũng có khi bạn ấy bận. Vy vẫn giữ nhịp và làm phần nhỏ nhất trước.",
        sceneKey: "two-replies",
      },
    ],
    closingLine: "Nhiều bạn cũng im lặng khi vừa thiếu sức vừa ngại làm phiền người khác.",
    smallStep: "Nếu muốn, thử viết nháp một lời nhờ cụ thể có sẵn câu “không được cũng không sao”.",
  },
  {
    id: "hung-co-nguoi-de-nho",
    branch: "co-nguoi-de-nho",
    character: "hung",
    characterLabel: "Hùng · Làm ca ở xưởng",
    title: "Hỏi đổi ca thẳng thắn",
    heavyTopics: ["cong-viec", "lam-ca"],
    frames: [
      {
        index: 1,
        title: "Khung 1 · Giờ nghỉ ngắn",
        caption: "Người mệt rã sau hai ca tối liền, Hùng đứng cạnh tủ đồ nghĩ xem có nên hỏi đồng nghiệp.",
        sceneKey: "locker-note",
      },
      {
        index: 2,
        title: "Khung 2 · Một tin ngắn",
        caption: "Hùng nhắn hỏi anh cùng tổ: “Thứ Sáu anh đổi ca sáng hộ em được không? Bận thì thôi ạ.”",
        sceneKey: "shift-swap",
      },
      {
        index: 3,
        title: "Khung 3 · Biết rõ để tính tiếp",
        caption:
          "Anh ấy có thể đổi được, hoặc cũng kẹt lịch. Dù sao Hùng cũng không còn phải đoán một mình.",
        sceneKey: "two-replies",
      },
    ],
    closingLine: "Đi làm ca mệt mà vẫn ngại hỏi đổi lịch là chuyện rất nhiều người gặp.",
    smallStep: "Chọn một người cùng ca đáng tin và nghĩ sẵn một mốc giờ cụ thể muốn hỏi.",
  },

  // Nhánh 2 — Tự làm một mình
  {
    id: "vy-tu-lam-mot-minh",
    branch: "tu-lam-mot-minh",
    character: "vy",
    characterLabel: "Vy · Sinh viên năm ba, ở trọ",
    title: "Chia nhỏ rồi đi ngủ",
    heavyTopics: ["tien", "tien-tro", "hoc-tap"],
    frames: [
      {
        index: 1,
        title: "Khung 1 · Nhóm im lặng",
        caption: "Vy nhìn tin nhắn nhóm “ai làm slide?”, không ai trả lời.",
        sceneKey: "desk-phone",
      },
      {
        index: 2,
        title: "Khung 2 · Tắt app ngân hàng",
        caption: "Tiền trọ tháng này tăng nhẹ. Vy mở app ngân hàng xem một thoáng rồi tắt.",
        sceneKey: "split-notes",
      },
      {
        index: 3,
        title: "Khung 3 · Làm phần đầu thôi",
        caption: "Vy chia phần của mình thành ba phần nhỏ, làm xong phần đầu, rồi đi ngủ.",
        sceneKey: "night-rest",
      },
    ],
    closingLine: "Nhiều bạn cũng im lặng khi vừa thiếu tiền vừa thiếu sức.",
    smallStep: "Khoanh tròn đúng một gạch đầu dòng nhỏ nhất để làm trước khi nghỉ.",
  },
  {
    id: "hung-tu-lam-mot-minh",
    branch: "tu-lam-mot-minh",
    character: "hung",
    characterLabel: "Hùng · Làm ca ở xưởng",
    title: "Ghi ba dòng cho đỡ rối",
    heavyTopics: ["tien", "lam-ca", "cong-viec"],
    frames: [
      {
        index: 1,
        title: "Khung 1 · Hết ca khuya",
        caption: "Hùng ngồi góc ghế nghỉ ngoài cổng xưởng, đầu óc còn nặng chuyện chi tiêu cuối tháng.",
        sceneKey: "factory-break",
      },
      {
        index: 2,
        title: "Khung 2 · Tách việc cần làm",
        caption: "Thay vì nghĩ cả tháng một lúc, Hùng ghi ra giấy ba khoản gấp nhất theo thứ tự.",
        sceneKey: "split-notes",
      },
      {
        index: 3,
        title: "Khung 3 · Khép sổ về phòng",
        caption: "Chỉ giải quyết trước một dòng của sáng mai, Hùng đi bộ chậm về phòng trọ.",
        sceneKey: "quiet-walk",
      },
    ],
    closingLine: "Nhiều người đi làm cũng lặng lẽ gồng qua những tuần vừa mỏi vừa bí tiền.",
    smallStep: "Ghi ra giấy một việc duy nhất của ngày mai, để đầu óc bớt phải nhớ cả tuần.",
  },

  // Nhánh 3 — Tìm chỗ hỗ trợ khác
  {
    id: "vy-tim-cho-ho-tro",
    branch: "tim-cho-ho-tro",
    character: "vy",
    characterLabel: "Vy · Sinh viên năm ba, ở trọ",
    title: "Hỏi trước một cửa chính thức",
    heavyTopics: ["hoc-phi", "tien", "hoc-tap"],
    frames: [
      {
        index: 1,
        title: "Khung 1 · Đọc thông báo",
        caption: "Sắp tới hạn đóng học phí, Vy mở trang thông báo của trường tìm mục gia hạn.",
        sceneKey: "next-step-sheet",
      },
      {
        index: 2,
        title: "Khung 2 · Hỏi phòng công tác sinh viên",
        caption: "Vy ghé phòng công tác sinh viên hỏi giấy tờ cần chuẩn bị để xin gia hạn học phí.",
        sceneKey: "office-door",
      },
      {
        index: 3,
        title: "Khung 3 · Chưa chắc nhưng rõ đường",
        caption: "Câu trả lời chưa chốt ngay hôm nay, nhưng Vy đã biết bước tiếp theo cần nộp gì.",
        sceneKey: "next-step-sheet",
      },
    ],
    closingLine: "Nhiều bạn cũng im lặng khi vừa thiếu tiền vừa thiếu sức.",
    smallStep: "Chỉ cần mở đọc mục hướng dẫn gia hạn hoặc hỗ trợ của trường, chưa cần nộp ngay.",
  },
  {
    id: "hung-tim-cho-ho-tro",
    branch: "tim-cho-ho-tro",
    character: "hung",
    characterLabel: "Hùng · Làm ca ở xưởng",
    title: "Hỏi thông tin ở quầy hỗ trợ",
    heavyTopics: ["cong-viec", "lam-ca", "tien"],
    frames: [
      {
        index: 1,
        title: "Khung 1 · Xem lại bảng công",
        caption: "Hùng thấy lịch tăng ca dồn dập nên chụp lại bảng công để đối chiếu cho rõ.",
        sceneKey: "factory-break",
      },
      {
        index: 2,
        title: "Khung 2 · Hỏi nhân sự hoặc công đoàn",
        caption: "Giờ hành chính, Hùng ghé hỏi bộ phận nhân sự hoặc công đoàn về quy định nghỉ bù.",
        sceneKey: "union-desk",
      },
      {
        index: 3,
        title: "Khung 3 · Có tờ giấy trong tay",
        caption: "Chưa giải quyết xong hết ngay lập tức, nhưng Hùng đã nắm rõ mình có quyền hỏi gì.",
        sceneKey: "next-step-sheet",
      },
    ],
    closingLine: "Tự tìm hiểu quyền lợi mà không cần nói hết chuyện riêng là điều hoàn toàn bình thường.",
    smallStep: "Xem lại một thông báo quy định hoặc lưu sẵn số liên hệ của bộ phận hỗ trợ nơi làm.",
  },
] as const;

export function filterStoriesByHeavyTopic(
  stories: readonly ShortStoryItem[],
  activeHeavyTopic?: string,
): readonly ShortStoryItem[] {
  const normalized = activeHeavyTopic?.trim().toLowerCase();
  if (!normalized) {
    return stories;
  }
  return stories.filter(
    (story) => !story.heavyTopics.some((topic) => topic.toLowerCase() === normalized),
  );
}

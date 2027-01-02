export type OpenerSituation = "sinh-vien" | "di-lam";

export interface MoneyStoryEnding {
  readonly id: string;
  readonly label: string;
  readonly summary: string;
  readonly dialogue: string;
}

export interface MoneyStory {
  readonly title: string;
  readonly setup: string;
  readonly gentleNote: string;
  readonly endings: readonly [MoneyStoryEnding, MoneyStoryEnding, MoneyStoryEnding];
}

export interface OpenerTemplate {
  readonly id: string;
  readonly situation: OpenerSituation | "chung";
  readonly category: string;
  readonly text: string;
  readonly isFamilyTopic?: boolean;
}

export const NO_ONE_TO_MESSAGE_LINE =
  "Không có ai để nhắn lúc này cũng là chuyện nhiều người gặp.";

export const FAMILY_SAFETY_EXIT_LINE =
  "Nếu nói chuyện với nhà không an toàn với bạn, bỏ qua mục này.";

/**
 * Chuyện vui chọn kết thúc về tiền (S9): "Cả nhóm rủ đi lẩu".
 * Không kết thúc nào chê bai hoặc gây áp lực cho người muốn giữ tiền.
 */
export const LAU_STORY: MoneyStory = {
  title: "Cả nhóm rủ đi lẩu",
  setup:
    "Cuối tuần nhóm bạn nhắn rủ: “Tối nay ra quán lẩu quen nhé!”. Bạn vẫn thích gặp mọi người, nhưng tháng này đang muốn giữ khoản chi cho gọn.",
  gentleNote: "Giữ tiền là một lựa chọn bình thường, không cần phải thấy áy náy.",
  endings: [
    {
      id: "hen-lan-sau",
      label: "Hẹn lần sau, gửi một lời nhẹ",
      summary: "Bạn báo rõ tuần này mình ở nhà giữ lịch chi, hẹn nhóm hôm khác đi cà phê hoặc trà đá.",
      dialogue:
        "“Tối nay mình ở nhà giữ ví nhé, mọi người ăn ngon nha! Cuối tuần sau rảnh đi trà đá cho mình tham gia với.”",
    },
    {
      id: "goi-mon-vua",
      label: "Vẫn đi chơi nhưng gọi phần vừa sức",
      summary: "Bạn nói trước để cả bàn chia phần gọn gàng, đi để gặp nhau chứ không chạy theo hóa đơn lớn.",
      dialogue:
        "“Mình ra ngồi chơi cùng hội được nè, nay mình ăn nhẹ nên chia riêng món gọi vừa túi nha.”",
    },
    {
      id: "doi-sang-nau-nha",
      label: "Rủ đổi sang nấu đơn giản ở phòng",
      summary: "Mỗi người góp chút đồ ăn sẵn hoặc rau mì đơn giản, vẫn đủ vui mà ai cũng thấy thoải mái.",
      dialogue:
        "“Hay tối nay qua phòng mình nấu nồi lẩu mì đơn giản? Ai tiện mang gì thì mang, đỡ tốn mà ngồi được lâu hơn.”",
    },
  ],
};

export const OPENER_SITUATIONS: readonly { readonly id: OpenerSituation; readonly label: string }[] = [
  { id: "sinh-vien", label: "Sinh viên" },
  { id: "di-lam", label: "Người đi làm" },
] as const;

export const OPENER_TEMPLATES: readonly OpenerTemplate[] = [
  {
    id: "nghe-thoi",
    situation: "chung",
    category: "Nhờ được nghe, chưa cần khuyên",
    text: "Mình muốn kể một chuyện, bạn chỉ cần nghe thôi. Bận thì để hôm khác nhé.",
  },
  {
    id: "tu-choi-giu-tien",
    situation: "chung",
    category: "Từ chối đi chơi vì muốn giữ tiền",
    text: "Cảm ơn bạn đã rủ nha, đợt này mình đang để dành chi tiêu nên chưa đi được. Khi nào rảnh đi dạo hoặc uống nước nhẹ thì gọi mình nhé.",
  },
  {
    id: "nho-viec-cu-the",
    situation: "chung",
    category: "Nhờ một việc cụ thể",
    text: "Mình hơi rối chỗ này, bạn xem hộ mình đúng một phần nhỏ được không? Nếu bạn đang bận thì không sao đâu.",
  },
  {
    id: "hoi-tham-ban",
    situation: "chung",
    category: "Hỏi thăm bạn đang im lặng",
    text: "Mình ghé hỏi thăm thôi, không cần trả lời ngay đâu. Khi nào thấy tiện nhắn lại mình cũng được.",
  },
  {
    id: "sv-lui-lich-nhom",
    situation: "sinh-vien",
    category: "Xin lùi lịch làm nhóm vì quá tải",
    text: "Tuần này mình đang dồn mấy hạn cùng lúc nên sợ làm không kịp phần mình. Mình gửi phần nháp trước tối mai, mọi người xem có ổn không nhé.",
  },
  {
    id: "sv-noi-voi-bo-me",
    situation: "sinh-vien",
    category: "Nói với bố mẹ về áp lực điểm",
    text: "Dạo này việc học hơi nặng nên con cũng mệt. Con nói trước để nhà biết, lúc nào con khỏe hơn con chia sẻ tiếp nhé.",
    isFamilyTopic: true,
  },
  {
    id: "dl-xin-nghi-ca",
    situation: "di-lam",
    category: "Xin nghỉ ca vì mệt",
    text: "Anh/chị ơi, hôm nay sức khỏe em không ổn nên em xin phép nghỉ ca này để hồi lại. Em sẽ báo lại sớm khi khỏe hơn ạ.",
  },
  {
    id: "dl-noi-voi-nha",
    situation: "di-lam",
    category: "Nói với nhà khi áp lực công việc",
    text: "Tháng này ca làm hơi dày nên con cần nghỉ ngơi thêm chút. Con nhắn trước để nhà yên tâm, cuối tuần con gọi lại sau nhé.",
    isFamilyTopic: true,
  },
] as const;

export const SUPPORT_BY_SITUATION: Readonly<
  Record<OpenerSituation, readonly { readonly title: string; readonly detail: string }[]>
> = {
  "sinh-vien": [
    {
      title: "Phòng công tác sinh viên",
      detail: "Hỏi về lịch học, gia hạn học phí hoặc các nguồn hỗ trợ sinh viên của trường (nếu có).",
    },
    {
      title: "Bộ phận tư vấn tâm lý của trường",
      detail: "Kênh trao đổi chính thức không cần quen biết trước (nếu trường bạn có mở).",
    },
    {
      title: "Thông tin hỗ trợ đã được duyệt",
      detail: "Bạn luôn có thể xem danh sách kênh hỗ trợ chính thức trong mục thông tin hỗ trợ của ứng dụng.",
    },
  ],
  "di-lam": [
    {
      title: "Bộ phận nhân sự",
      detail: "Trao đổi riêng về lịch làm, nghỉ ca hoặc quyền lợi theo quy định nơi bạn làm (nếu có).",
    },
    {
      title: "Công đoàn cơ sở",
      detail: "Nơi bạn có thể hỏi thêm về hỗ trợ người lao động và chính sách tại chỗ (nếu có).",
    },
    {
      title: "Thông tin hỗ trợ đã được duyệt",
      detail: "Bạn luôn có thể xem danh sách kênh hỗ trợ chính thức trong mục thông tin hỗ trợ của ứng dụng.",
    },
  ],
};

export function getOpenersForSituation(
  situation: OpenerSituation,
  hideFamilyTemplates: boolean,
): readonly OpenerTemplate[] {
  return OPENER_TEMPLATES.filter((template) => {
    if (template.situation !== "chung" && template.situation !== situation) {
      return false;
    }
    if (hideFamilyTemplates && template.isFamilyTopic) {
      return false;
    }
    return true;
  });
}

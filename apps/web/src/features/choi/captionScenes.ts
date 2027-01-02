export type CaptionSceneId =
  | "cat-laptop-2am"
  | "bus-rain-window"
  | "two-cups-table"
  | "balcony-plant-dawn"
  | "lamp-open-notebook";

export interface CaptionScene {
  readonly id: CaptionSceneId;
  readonly title: string;
  readonly altText: string;
  readonly options: readonly [string, string, string];
}

export const DIFFERENT_CAPTIONS_REVEAL_LINE =
  "Cùng một cảnh, hai bạn thấy hai chuyện. Muốn kể cho nhau vì sao không? Không kể cũng được.";

/**
 * 5 cảnh pixel hư cấu cho trò Phụ đề khác nhau (S6).
 */
export const CAPTION_SCENES: readonly CaptionScene[] = [
  {
    id: "cat-laptop-2am",
    title: "Cảnh 1 · Mèo trước laptop lúc 2 giờ sáng",
    altText: "Hình pixel con mèo ngồi trước màn hình laptop sáng đèn lúc 2 giờ sáng",
    options: [
      "Deadline lúc 8 giờ",
      "Đang chờ người ấy nhắn lại",
      "Chỉ là không ngủ được",
    ],
  },
  {
    id: "bus-rain-window",
    title: "Cảnh 2 · Chuyến xe buýt cuối trời mưa",
    altText: "Hình pixel cửa sổ xe buýt ban đêm có vệt mưa và ánh đèn đường",
    options: [
      "Đang nghĩ tối nay ăn gì",
      "Muốn ngồi im một chút trước khi về",
      "Nhớ một buổi chiều nào đó",
    ],
  },
  {
    id: "two-cups-table",
    title: "Cảnh 3 · Hai chiếc cốc trên bàn gỗ",
    altText: "Hình pixel hai chiếc cốc đặt cạnh nhau trên mặt bàn gỗ nhỏ",
    options: [
      "Người kia vừa kịp rời đi",
      "Sắp có một cuộc hẹn nhẹ",
      "Cả hai đều quên mất giờ",
    ],
  },
  {
    id: "balcony-plant-dawn",
    title: "Cảnh 4 · Chậu cây ban công lúc tờ mờ sáng",
    altText: "Hình pixel chậu cây xanh bên lan can ban công khi trời vừa hửng sáng",
    options: [
      "Một ngày mới bắt đầu chậm thôi",
      "Đợi mãi vẫn chưa thấy nụ mới",
      "Tưới xong rồi vào ngủ tiếp",
    ],
  },
  {
    id: "lamp-open-notebook",
    title: "Cảnh 5 · Đèn bàn bên cuốn sổ mở dở",
    altText: "Hình pixel chiếc đèn bàn chiếu sáng trang sổ mở dở trong phòng tối",
    options: [
      "Viết được ba dòng rồi đứng hình",
      "Đang liệt kê việc mai làm",
      "Vừa gạch bỏ được một nỗi lo",
    ],
  },
] as const;

/**
 * Nghệ thuật pixel thuần SVG (<rect> và <path> — tuyệt đối không dùng <image>).
 */
export function renderCaptionSceneArt(sceneId: CaptionSceneId): string {
  switch (sceneId) {
    case "cat-laptop-2am":
      return [
        `<rect x="0" y="0" width="320" height="180" fill="#140722"/>`,
        `<rect x="26" y="20" width="76" height="62" fill="#0d0318" stroke="#c693ed" stroke-width="4"/>`,
        `<rect x="74" y="30" width="14" height="14" fill="#fff5df"/>`,
        `<rect x="40" y="36" width="6" height="6" fill="#d8fa19"/>`,
        `<rect x="0" y="130" width="320" height="50" fill="#3a2359"/>`,
        `<rect x="170" y="64" width="96" height="66" fill="#2a103b"/>`,
        `<rect x="178" y="72" width="80" height="50" fill="#7be0b8"/>`,
        `<rect x="160" y="130" width="116" height="8" fill="#d2c1d8"/>`,
        // Cat silhouette in pixel blocks
        `<rect x="92" y="88" width="52" height="44" fill="#ffcf9e"/>`,
        `<rect x="98" y="60" width="40" height="32" fill="#ffcf9e"/>`,
        `<rect x="98" y="48" width="12" height="14" fill="#ffcf9e"/>`,
        `<rect x="126" y="48" width="12" height="14" fill="#ffcf9e"/>`,
        `<rect x="108" y="70" width="6" height="6" fill="#180722"/>`,
        `<rect x="124" y="70" width="6" height="6" fill="#180722"/>`,
        `<path d="M92 126 h-20 v-22 h8 v14 h12 z" fill="#ffcf9e"/>`,
        `<rect x="240" y="28" width="52" height="22" fill="#1d0829" stroke="#d8fa19" stroke-width="2"/>`,
        `<text x="266" y="44" text-anchor="middle" fill="#d8fa19" font-family="monospace" font-size="13" font-weight="700">02:00</text>`,
      ].join("");
    case "bus-rain-window":
      return [
        `<rect x="0" y="0" width="320" height="180" fill="#1a1230"/>`,
        `<rect x="24" y="20" width="272" height="114" fill="#0d0820" stroke="#c693ed" stroke-width="6"/>`,
        `<rect x="0" y="134" width="320" height="46" fill="#3a2359"/>`,
        `<rect x="52" y="96" width="18" height="18" fill="#ffb26b"/>`,
        `<rect x="148" y="88" width="24" height="24" fill="#d8fa19"/>`,
        `<rect x="234" y="92" width="16" height="16" fill="#ff705f"/>`,
        `<path d="M62 28 l-8 24 M112 36 l-10 28 M172 28 l-8 26 M218 42 l-10 30 M264 32 l-8 22" stroke="#7be0b8" stroke-width="3"/>`,
        `<rect x="120" y="72" width="28" height="28" fill="#5b4b9c"/>`,
        `<rect x="112" y="100" width="44" height="34" fill="#2f7d5b"/>`,
      ].join("");
    case "two-cups-table":
      return [
        `<rect x="0" y="0" width="320" height="180" fill="#2b143b"/>`,
        `<rect x="0" y="118" width="320" height="62" fill="#6b4b3e"/>`,
        `<rect x="0" y="114" width="320" height="8" fill="#8f6755"/>`,
        // Left cup
        `<rect x="86" y="76" width="44" height="42" fill="#fff5df"/>`,
        `<rect x="130" y="86" width="10" height="20" fill="#fff5df"/>`,
        `<rect x="92" y="82" width="32" height="8" fill="#2f7d5b"/>`,
        `<path d="M100 66 v-12 M114 64 v-16" stroke="#d2c1d8" stroke-width="3"/>`,
        // Right cup
        `<rect x="188" y="76" width="44" height="42" fill="#c693ed"/>`,
        `<rect x="232" y="86" width="10" height="20" fill="#c693ed"/>`,
        `<rect x="194" y="82" width="32" height="8" fill="#d8fa19"/>`,
        `<path d="M202 68 v-10 M216 62 v-14" stroke="#d2c1d8" stroke-width="3"/>`,
      ].join("");
    case "balcony-plant-dawn":
      return [
        `<rect x="0" y="0" width="320" height="180" fill="#2f1e4c"/>`,
        `<rect x="0" y="48" width="320" height="44" fill="#633a6b"/>`,
        `<rect x="0" y="92" width="320" height="36" fill="#ff9f87"/>`,
        `<rect x="196" y="64" width="36" height="36" fill="#d8fa19"/>`,
        `<rect x="0" y="128" width="320" height="52" fill="#180722"/>`,
        `<rect x="0" y="114" width="320" height="10" fill="#d2c1d8"/>`,
        `<rect x="98" y="98" width="48" height="34" fill="#b45d1f"/>`,
        `<rect x="116" y="66" width="10" height="32" fill="#5fd3a4"/>`,
        `<rect x="92" y="70" width="24" height="14" fill="#5fd3a4"/>`,
        `<rect x="126" y="60" width="24" height="14" fill="#2f7d5b"/>`,
        `<rect x="108" y="50" width="24" height="14" fill="#d8fa19"/>`,
      ].join("");
    case "lamp-open-notebook":
    default:
      return [
        `<rect x="0" y="0" width="320" height="180" fill="#170924"/>`,
        `<rect x="0" y="126" width="320" height="54" fill="#3a2359"/>`,
        `<path d="M98 46 l-44 82 h148 l-44 -82 z" fill="#d8fa19" opacity="0.18"/>`,
        `<rect x="86" y="112" width="28" height="14" fill="#c693ed"/>`,
        `<rect x="96" y="56" width="8" height="56" fill="#c693ed"/>`,
        `<rect x="78" y="34" width="48" height="24" fill="#d8fa19"/>`,
        `<rect x="150" y="106" width="110" height="24" fill="#fff5df"/>`,
        `<rect x="202" y="106" width="4" height="24" fill="#c693ed"/>`,
        `<rect x="160" y="112" width="34" height="4" fill="#5b4b9c"/>`,
        `<rect x="160" y="120" width="26" height="4" fill="#5b4b9c"/>`,
        `<rect x="214" y="112" width="36" height="4" fill="#2f7d5b"/>`,
      ].join("");
  }
}

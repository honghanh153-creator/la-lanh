export type StickerSlot = "task-done" | "play" | "tap-la";

export type PixelSticker = {
  id: string;
  /** Safe move ID from vui, nhay (never `luom`), ngoi-cung, or tu-hong-viec. */
  moveId: string;
  /** Representative frame index inside the move. */
  frameIndex: number;
  /** Short safe Vietnamese caption — zero mood, zodiac, date, or personal data. */
  text: string;
  slots: readonly StickerSlot[];
  bg: string;
  accent: string;
};

/**
 * 24 shareable code-drawn Lá pixel stickers for the 3 ready-to-wire slots:
 * "task-done", "play", and "tap-la". Contains zero `luom` moves and zero personal data.
 */
export const PIXEL_STICKERS: readonly PixelSticker[] = [
  // vui (6)
  { id: "st-xong-roi", moveId: "xoay-giay-mau", frameIndex: 3, text: "Xong rồi, ghê chưa", slots: ["task-done", "play", "tap-la"], bg: "#f1ffe9", accent: "#1fc94a" },
  { id: "st-co-len", moveId: "cam-co", frameIndex: 2, text: "Cố lên nha", slots: ["task-done", "play", "tap-la"], bg: "#fff9e5", accent: "#d99b00" },
  { id: "st-chao-ban", moveId: "chao", frameIndex: 4, text: "Chào đằng đó", slots: ["play", "tap-la"], bg: "#f1ffe9", accent: "#13c24a" },
  { id: "st-nhay-cang", moveId: "nhay-cang", frameIndex: 4, text: "Vui quá trời", slots: ["task-done", "play"], bg: "#efffd6", accent: "#1fc94a" },
  { id: "st-tha-tim", moveId: "tha-tim", frameIndex: 3, text: "Gửi một chiếc tim", slots: ["task-done", "tap-la"], bg: "#fff0f6", accent: "#d6337b" },
  { id: "st-nhun-nhay", moveId: "nhun-nhay", frameIndex: 7, text: "Ổn áp lắm luôn", slots: ["task-done", "play"], bg: "#eefdf2", accent: "#13c24a" },
  // tu-hong-viec (4)
  { id: "st-kinh-roi", moveId: "kinh-roi", frameIndex: 10, text: "Kính rơi rồi", slots: ["play", "tap-la"], bg: "#f4f0ff", accent: "#4b278f" },
  { id: "st-bang-nguoc", moveId: "gio-bang-nguoc", frameIndex: 7, text: "Lỡ cầm ngược", slots: ["play", "tap-la"], bg: "#fff6e9", accent: "#b56a12" },
  { id: "st-nhay-vap", moveId: "nhay-vap", frameIndex: 5, text: "Hơi vấp xíu", slots: ["task-done", "play"], bg: "#fff4ed", accent: "#c94c24" },
  { id: "st-tra-bong", moveId: "thoi-tra-bong", frameIndex: 8, text: "Nóng quá trời", slots: ["play", "tap-la"], bg: "#ffefef", accent: "#c93b2f" },
  // nhay (10, strictly no luom)
  { id: "st-u-roi-sao", moveId: "nhech-mep", frameIndex: 4, text: "Ừ rồi sao", slots: ["play", "tap-la"], bg: "#f3f1ff", accent: "#4b278f" },
  { id: "st-dang-hong", moveId: "hong-chuyen", frameIndex: 4, text: "Đang hóng", slots: ["play", "tap-la"], bg: "#e9fbff", accent: "#1c7a99" },
  { id: "st-bong-ngo", moveId: "an-bong-ngo", frameIndex: 2, text: "Có kịch rồi", slots: ["play", "tap-la"], bg: "#fffbe6", accent: "#b58100" },
  { id: "st-kinh-den", moveId: "kinh-den", frameIndex: 4, text: "Ngầu hai giây", slots: ["task-done", "play", "tap-la"], bg: "#efeaff", accent: "#3f2078" },
  { id: "st-muoi-diem", moveId: "gio-bang", frameIndex: 2, text: "Mười điểm luôn", slots: ["task-done", "play"], bg: "#ecffef", accent: "#15993b" },
  { id: "st-dang-sac", moveId: "gia-ngu", frameIndex: 3, text: "Đang sạc, đừng nhắn", slots: ["play", "tap-la"], bg: "#eef4ff", accent: "#355aa8" },
  { id: "st-le-luoi", moveId: "le-luoi", frameIndex: 4, text: "Trêu xíu thôi", slots: ["play", "tap-la"], bg: "#fff2f7", accent: "#c93b7b" },
  { id: "st-chong-nanh", moveId: "chong-nanh", frameIndex: 7, text: "Nghe cho rõ nha", slots: ["play", "tap-la"], bg: "#f8f4ff", accent: "#5a32a8" },
  { id: "st-vo-tay", moveId: "vo-tay-cham", frameIndex: 6, text: "Đỉnh luôn á", slots: ["task-done", "play"], bg: "#f1ffe9", accent: "#1a8f3a" },
  { id: "st-nhay-mat", moveId: "nhay-mat", frameIndex: 3, text: "Hiểu nhau rồi", slots: ["task-done", "play", "tap-la"], bg: "#fff8ec", accent: "#b87414" },
  // ngoi-cung (4)
  { id: "st-nghe-thoi", moveId: "ngoi-cung", frameIndex: 10, text: "Nghe thôi, không cần khuyên", slots: ["tap-la"], bg: "#eef5ff", accent: "#355aa8" },
  { id: "st-hom-nay-heo", moveId: "heo-ru", frameIndex: 6, text: "Hôm nay héo", slots: ["tap-la"], bg: "#f0f2f5", accent: "#4b5563" },
  { id: "st-om-goi", moveId: "om-goi-may-mua", frameIndex: 6, text: "Ngồi yên xíu", slots: ["tap-la"], bg: "#edf4ff", accent: "#2c5282" },
  { id: "st-thuong-nha", moveId: "rom-rom", frameIndex: 10, text: "Thương bạn nhiều", slots: ["tap-la"], bg: "#fdf2f8", accent: "#b83280" },
];

export function stickersForSlot(slot: StickerSlot): readonly PixelSticker[] {
  return PIXEL_STICKERS.filter((sticker) => sticker.slots.includes(slot));
}

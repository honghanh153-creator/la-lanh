/**
 * The two sentences that say Lá remembers the "Mình đang…" choice on this device (#707 AC2). Both are
 * privacy copy still `pending` in apps/api/app/domains/content/copy_registry.json: they show only with
 * the chip (SITUATION_CHIP_ON, off), and a test stops the chip being switched on before the owner
 * approves them. A test keeps each equal to its registry entry.
 */
export const SITUATION_CHIP_NOTICE = "Lá nhớ lựa chọn này trên máy bạn. Bấm Bỏ chọn là xoá.";

export const SITUATION_CHIP_PRIVACY_NOTE =
  "Lá nhớ lựa chọn trong mục Mình đang… ngay trên máy này, để lần sau bạn không phải chọn lại. Lựa chọn đó không gửi đi đâu. Bạn bấm Bỏ chọn là xoá ngay; xoá lịch sử, xoá hồ sơ hay đăng xuất cũng xoá nó.";

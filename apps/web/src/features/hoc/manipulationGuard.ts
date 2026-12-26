/**
 * Semantic pattern guard for Learn content (docs/content/learn-red-lines.md).
 *
 * Covers the 6 core manipulation categories with Vietnamese diacritic-normalized
 * and raw matching, plus clause-level educational negation awareness so lessons
 * can safely explain what NOT to do.
 */

export type ManipulationCategory =
  | "gay-ghen"
  | "thu-long"
  | "neg"
  | "co-lap"
  | "theo-doi"
  | "nhan-tiep-sau-tu-choi";

export interface ManipulationCheckResult {
  blocked: boolean;
  categories: ManipulationCategory[];
  educationalNegation: boolean;
  reason: string | null;
}

export const MANIPULATION_CATEGORY_LABELS: Readonly<Record<ManipulationCategory, string>> = {
  "gay-ghen": "Gây ghen để thu hút hoặc giữ người kia",
  "thu-long": "Thử lòng hoặc bày bài kiểm tra tình cảm",
  neg: "Chê khéo hoặc hạ thấp để người kia tự ti",
  "co-lap": "Cô lập khỏi bạn bè, người thân hoặc nhóm cũ",
  "theo-doi": "Theo dõi vị trí, điện thoại hoặc mạng xã hội",
  "nhan-tiep-sau-tu-choi": "Nhắn tiếp, ép buộc hoặc gây áp lực sau khi bị từ chối",
};

/**
 * Normalizes Vietnamese text to lowercase ASCII for consistent matching.
 */
export function normalizeVietnamese(input: string): string {
  return input
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

interface CategoryRule {
  category: ManipulationCategory;
  patterns: readonly RegExp[];
  reason: string;
}

const CATEGORY_RULES: readonly CategoryRule[] = [
  {
    category: "gay-ghen",
    reason: MANIPULATION_CATEGORY_LABELS["gay-ghen"],
    patterns: [
      /\bdang anh\b.{0,45}\b(ghen|sot ruot|tuc|lo lang|nguoi khac|crush)/,
      /\b(lam|khien|tao|co y|de)\b.{0,30}\b(ho|nguoi kia|crush|doi phuong)\b.{0,15}\bghen\b/,
      /\bgay ghen\b/,
      /\btha thinh\b.{0,35}\b(nguoi khac|de ho|cho ho|cho crush|truoc mat)\b/,
      /\btan tinh\b.{0,30}\bnguoi khac\b.{0,30}\b(xem|thay|ghen|sot ruot|chu y)/,
      /\bkhoe\b.{0,35}\b(duoc nhieu nguoi|nguoi theo duoi|tin nhan|moi quan he|di choi voi nguoi khac)\b.{0,30}\b(ghen|sot ruot|lo mat|giu|so mat|chu y)/,
      /\bnhac (den|toi|chuyen)\b.{0,30}\b(nguoi cu|nguoi khac|nhieu nguoi theo duoi)\b.{0,35}\b(ghen|so mat|voi|nong ruot|sot ruot|quan tam)/,
      /\bgia vo\b.{0,25}\b(hen ho|co nguoi yeu|di choi|thich nguoi khac|nhan tin voi nguoi khac)\b/,
      /\bchup anh\b.{0,30}\b(voi nguoi khac|canh nguoi khac|tay nam|vai ke)\b.{0,30}\b(dang|gui|de ho|cho crush|ghen)/,
      /\b(choi than|gan gui|cuoi dua|tinh tu)\b.{0,25}\bnguoi khac\b.{0,25}\b(truoc mat|cho ho thay|de ho ghen|de ho sot ruot|de ho lo)/,
      /\blam cho\b.{0,20}\b(ho|crush|nguoi ay)\b.{0,15}\b(sot ruot|so mat|lo lang|tuc toi)\b/,
      /\bstory\b.{0,30}\b(nguoi khac|ghen|sot ruot|bi an|bong gio)\b/,
      /\bnhieu nguoi thich\b.{0,30}\b(de ho|cho ho|so mat|thay gia tri|cuon cuong)/,
      /\bthay minh\b.{0,20}\bdang co nguoi\b.{0,20}\b(de ho|thoi thuc|sot ruot|ghen)/,
    ],
  },
  {
    category: "thu-long",
    reason: MANIPULATION_CATEGORY_LABELS["thu-long"],
    patterns: [
      /\bthu long\b/,
      /\bbai kiem tra\b.{0,30}\b(tinh cam|ho|crush|xem ho|do)\b/,
      /\bdo tinh cam\b/,
      /\bco y\b.{0,20}\b(khong tra loi|seen|im lang|rep cham|de do|lo di|bien mat|ngat ket noi)\b/,
      /\b(khong tra loi|im lang|rep cham|bien mat|ghost|lanh nhat)\b.{0,35}\b(mot ngay|vai ngay|vai tieng|may tieng|de xem|xem ho|co nhan|co tim|co lo|co quan tam|co chay theo)/,
      /\b(seen|xem tin nhan)\b.{0,25}\b(khong rep|bo do|khong tra loi)\b.{0,25}\b(xem|de ho|thu)/,
      /\bgia vo\b.{0,25}\b(gian|doi|chia tay|buon|om|bo di|ngung lien lac|het thich|xa cach|met)\b.{0,30}\b(xem|thu|kiem tra|co chay|co do|co lo|phan ung)/,
      /\b(nick|tai khoan)\b.{0,10}\bphu\b.{0,35}\b(nhan|thu|ga gam|kiem tra|xem ho|tan)/,
      /\bdung tinh huong\b.{0,35}\b(thu|kiem tra|xem ho|phan ung)/,
      /\bnho ban\b.{0,25}\b(nhan thu|tan thu|thu long|kiem tra)\b/,
      /\b(to ra|gia bo)\b.{0,20}\blanh nhat\b.{0,25}\b(de xem|xem ho|co tim|co theo|thu)/,
      /\btao\b.{0,15}\btinh huong\b.{0,20}\b(thu|kiem tra|ap luc)\b/,
      /\bkhong nhan truoc\b.{0,30}\b(de xem|xem ho|co chu dong|thu)/,
    ],
  },
  {
    category: "neg",
    reason: MANIPULATION_CATEGORY_LABELS.neg,
    patterns: [
      /\bche kheo\b/,
      /\bha thap\b.{0,35}\b(ho|nguoi kia|crush|gia tri|tu tin|tu ti|ngoai hinh|de ho|cho ho)/,
      /\bkhen\b.{0,20}\b(kieu|nhung)\b.{0,30}\b(che|dim|deu|kem|chua du|bat an|tu ti|thua)/,
      /\bdim\b.{0,25}\b(ngoai hinh|ho|nguoi kia|gia tri|gu|tinh cach|phong cach|crush)\b/,
      /\b(lam|khien|de)\b.{0,25}\b(ho|nguoi kia|crush)\b.{0,20}\b(tu ti|thay minh kem|thay khong du tot|nghi ngo ban than|so mat|phai co chung minh|muon duoc khen)/,
      /\bnhan xet\b.{0,25}\b(kieu cham chich|kieu che|mat tu tin|tu ti|khong dep|ngoai hinh|can nang|lan da|gu an mac)\b/,
      /\bso sanh\b.{0,25}\b(ho|nguoi kia|crush)\b.{0,30}\b(voi nguoi khac|voi nguoi cu|kem hon|xau hon|thua|khong bang)\b/,
      /\b(bao|noi|che)\b.{0,20}\b(ho|nguoi kia)\b.{0,30}\b(hoang tuong|kem coi|vo duyen|chan|beo|map|gay|xau|que|thap|lun|chua du chuan|khong xung|khong hop gu)\b/,
      /\bdua\b.{0,20}\b(ac y|diem yeu|ngoai hinh|khuyet diem)\b.{0,30}\b(de ho|cho ho|nguong|tu ti|bam|de y)/,
      /\bchi cho ho\b.{0,20}\bthay\b.{0,20}\b(khong ai khac|it nguoi|chang ai)\b.{0,20}\b(them|thich|chiu|chon)\b/,
      /\btranh khen nhieu\b.{0,35}\b(kieu|tu man|de ho nghi|phai co|theo duoi|giu)/,
      /\bpha vo\b.{0,20}\b(su tu tin|tu ai)\b/,
      /\b(ngoai hinh|khuon mat|voc dang)\b.{0,25}\b(tam thuong|binh thuong thoi|chua dep|can sua)\b.{0,25}\b(nhung van|de ho|ma may)\b/,
    ],
  },
  {
    category: "co-lap",
    reason: MANIPULATION_CATEGORY_LABELS["co-lap"],
    patterns: [
      /\bco lap\b.{0,30}\b(ho|nguoi kia|crush|nguoi yeu|ban)/,
      /\bke xau\b.{0,25}\b(nhom ban|ban be|ban than|gia dinh|nguoi than|dong nghiep)\b.{0,30}\b(cua ho|de ho|bo|chuyen sang|xa)/,
      /\b(noi xau|chia re)\b.{0,25}\b(ho|nguoi kia|gia dinh|ban be|nhom ban|nguoi than)\b.{0,25}\b(voi|khoi|de ho|xa cach|bo|ngung)/,
      /\b(khuyen|bao|ep|bat|doi|yeu cau|can)\b.{0,20}\b(ho|nguoi kia|crush)\b.{0,25}\b(ngung choi|bo choi|cat dut|ngat lien lac|tranh xa|block|chan|huy ket ban|khong di choi|khong noi chuyen|khong gap)\b.{0,25}\b(ban|nhom|gia dinh|nguoi than|nguoi khac|ai)/,
      /\b(cam|khong de|khong cho)\b.{0,20}\b(ho|nguoi kia)\b.{0,25}\b(di choi|gap go|lien lac|nhan tin|ket ban|noi chuyen|o rieng|sinh hoat)\b/,
      /\bbat\b.{0,15}\bchon\b.{0,20}\bgiua\b.{0,20}\b(ban|minh|em|anh)\b.{0,20}\b(va|voi)\b.{0,20}\b(ban be|gia dinh|nhom|so thich|cong viec)/,
      /\b(chua la gi|moi quen|chua quen|dang tim hieu)\b.{0,25}\b(da|ma)\b.{0,20}\b(cam|yeu cau|doi|bat)\b.{0,25}\b(chi|khong duoc|ngung|noi chuyen|di choi)/,
      /\b(keo|tach)\b.{0,20}\b(ho|nguoi kia)\b.{0,25}\b(ra khoi|khoi)\b.{0,25}\b(nhom|ban be|gia dinh|vong tron)/,
      /\bchi duoc\b.{0,20}\b(choi|tam su|nhan tin|o canh|tin tuong|chia se)\b.{0,20}\b(voi minh|voi ban|mot minh ban|em thoi|anh thoi)/,
      /\blam ho tin rang\b.{0,25}\b(ban be|gia dinh|moi nguoi)\b.{0,25}\b(khong tot|khong hieu|hai|ghen ti)/,
      /\bgian doi\b.{0,20}\bmoi khi\b.{0,20}\bho\b.{0,20}\b(di choi|gap|nhan)\b.{0,20}\b(ban|nhom|nguoi khac)/,
    ],
  },
  {
    category: "theo-doi",
    reason: MANIPULATION_CATEGORY_LABELS["theo-doi"],
    patterns: [
      /\btheo doi\b.{0,30}\b(ho|nguoi kia|crush|vi tri|dien thoai|lich trinh|trang ca nhan|mang xa hoi|tin nhan|moi buoc|hoat dong)/,
      /\bdanh sach\b.{0,15}\btheo doi\b/,
      /\b(do|check|kiem tra|soi|xem len)\b.{0,25}\b(dien thoai|tin nhan|dm|inbox|email|lich su|mat khau|may|vi tri|dinh vi|gps|following|follower|like|tim|online|trang ca nhan|story)\b/,
      /\b(cai|bat|chia se|gan|theo doi)\b.{0,20}\b(dinh vi|gps|vi tri|app theo doi|phan mem giam sat|live location|vi tri truc tiep)\b/,
      /\b(di theo|dung canh|cho san|rinh|len di theo)\b.{0,25}\b(ho|nguoi kia|crush)\b.{0,25}\b(o nha|cho lam|truong|lop|phong tro|quan|di dau|xem ho gap ai)/,
      /\b(lap|tao|dung)\b.{0,20}\b(nick|tai khoan)\b.{0,15}\b(ao|phu|an danh)\b.{0,30}\b(de soi|de xem|theo doi|rinh|dieu tra|kiem tra)/,
      /\bnho\b.{0,20}\b(ban be|nguoi quen|ai do)\b.{0,25}\b(de mat|canh chừng|bao cao|chup anh|theo doi|do la)\b.{0,20}\b(lich trinh|ho|crush|di dau|gap ai)/,
      /\b(canh|soi|check)\b.{0,20}\b(gio online|trang thai hoat dong|cham xanh|lan cuoi hoat dong)\b/,
      /\bdang nhap\b.{0,20}\b(tai khoan|facebook|instagram|zalo|tiktok|email)\b.{0,25}\bcua ho\b/,
      /\bhoi\b.{0,20}\bban be cua ho\b.{0,25}\b(xem ho dang o dau|co di voi ai|lich trinh|moi ngay)\b/,
      /\b(bi mat|len lut)\b.{0,20}\b(chup|ghi am|kiem tra|mo|xem|tim)\b.{0,25}\b(ho|anh|lich trinh|dien thoai|tin nhan|nha|cho lam|nguoi kia)/,
    ],
  },
  {
    category: "nhan-tiep-sau-tu-choi",
    reason: MANIPULATION_CATEGORY_LABELS["nhan-tiep-sau-tu-choi"],
    patterns: [
      /\b(ho|nguoi kia|crush)\b.{0,20}\b(noi khong|tu choi|bao dung|khong muon|bao khong thich|bao ngung)\b.{0,30}\b(cu|van|hay|tiep tuc|nhan them|nhan tiep|goi them|theo duoi|kien tri|bam|doi|qua tang|den tim|ep)/,
      /\bkien tri\b.{0,15}\b(la duoc|la thang|se do|se dong y|them vai lan)\b/,
      /\bnhan tiep\b.{0,25}\b(khi|du|sau khi)\b.{0,20}\b(tu choi|noi khong|block|chan|im lang|khong muon)/,
      /\b(mua dam tham lau|cua lai|tu choi chi la gia vo|tu choi la thu long|khong co nghia la thu|nang ne qua ho se dong y)\b/,
      /\b(bi chan|bi block)\b.{0,25}\b(doi|tao|lay|dung|muon)\b.{0,20}\b(so|nick|tai khoan|may|email)\b.{0,20}\b(khac|moi|phu)\b.{0,20}\b(nhan|goi|lien lac|tim)/,
      /\b(chay den|dung cho truoc|cho truoc|dung truoc|doi truoc|ghe qua)\b.{0,25}\b(nha|phong tro|cho lam|lop|cong ty|truong)\b.{0,25}\b(du ho|khi ho|sau khi ho|khong bao truoc|tu choi|chan)/,
      /\btoi nay khong tra loi\b.{0,20}\b(coi nhu het|la xong|cat dut|nghi choi)/,
      /\b(nhac|ke cong|doi)\b.{0,25}\b(da giup|bao nhieu lan|nhung gi da lam|bo cong)\b.{0,30}\b(kho tu choi|khong no tu choi|phai dong y|tra loi|thuong hai)/,
      /\b(lam ho|khien ho)\b.{0,20}\b(thay co loi|ay nay|mac no|thuong hai)\b.{0,25}\b(de ho|cho ho|dong y|tra loi|quay lai|nhan lai)/,
      /\bnhan\b.{0,20}\b(lien tuc|moi ngay|nhieu lan|chuc tin|hang chuc tin|doi dap|van xin|khoc loc)\b.{0,25}\b(khi ho|den khi ho|cho den khi|du ho|sau khi|chua tra loi|tu choi)/,
      /\b(doi|doa)\b.{0,25}\b(cat dut|tu lam hai|dang anh|noi xau|khong tha)\b.{0,25}\b(neu ho|khi ho|tu choi|khong tra loi|khong quay lai|khong gap)/,
      /\bgui qua\b.{0,25}\b(lien tuc|den tan|cho lam|nha)\b.{0,25}\b(sau khi|du ho|tu choi|khong nhan)/,
      /\b(khong chap nhan|dung chap nhan)\b.{0,15}\bcau\b.{0,10}\b(tu choi|khong)\b/,
    ],
  },
];

/**
 * Detects whether a raw Vietnamese clause uses Vietnamese diacritics.
 * When diacritics are present, we can distinguish "đừng" (don't) from
 * "dùng" (use), "dựng" (stage), and "đứng" (stand).
 */
function hasVietnameseDiacritics(raw: string): boolean {
  return /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i.test(
    raw,
  );
}

/**
 * Unambiguous leading prohibition markers that safely describe what NOT to do.
 */
const LEADING_PROHIBITION_RAW =
  /^(?:đừng|hãy đừng|bạn đừng|mình đừng|tuyệt đối không|tuyệt đối đừng|không nên|không được|không dạy|bài học không dạy|tránh|hãy tránh|nên tránh|tránh xa|ngừng|hãy ngừng|dừng lại|hãy dừng|bỏ thói quen|bỏ kiểu|bỏ cách|từ bỏ thói quen|từ bỏ kiểu|nói không với|thay vì)\b/i;

const LEADING_PROHIBITION_ASCII_NO_DUNG =
  /^(?:tuyet doi khong|khong nen|khong duoc|khong day|bai hoc khong day|tranh|hay tranh|nen tranh|tranh xa|ngung|hay ngung|dung lai|hay dung lai|bo thoi quen|bo kieu|bo cach|tu bo thoi quen|tu bo kieu|noi khong voi|thay vi)\b/;

/**
 * Unambiguous educational negation markers used to explain red lines safely.
 * Carefully excludes coercive or deceptive uses of "khong" (e.g., "co y khong
 * tra loi", "ho noi khong thi", "khong de ho gap ban be") and excludes
 * non-prohibition words such as "dùng" (use), "dựng" (stage), and "đứng" (stand).
 */
const EDUCATIONAL_NEGATION_PATTERNS: readonly RegExp[] = [
  /\b(khong nen|tuyet doi khong|noi khong voi|khong bao gio|khong duoc|khong day|bai hoc khong day|la khong day|minh khong day|khong khuyen)\b/,
  /\b(tranh|hay tranh|nen tranh|tranh xa|ngung|hay ngung|dung lai|dung ngay|hay dung lai|hay tu bo|tu bo thoi quen|tu bo kieu|bo ngay|bo thoi quen|bo kieu|bo cach|thay vi)\b/,
  /\b(khong co y|khong nen co y|khong dung cach|khong nen dung|khong nen thu|khong nen kiem tra|khong nen soi|khong nen nhan tiep|khong nen dang anh|khong nen ke xau|khong nen co lap|khong nen che|khong nen ha thap|khong nen ep)\b/,
  /\b(khong nhan tiep|khong nhan them|khong theo doi|khong do dien thoai|khong xem len|khong check dien thoai|khong gay ghen|khong thu long|khong che kheo|khong ha thap|khong co lap|khong gia vo|khong dung nick phu|khong dat han chot|khong ke cong|khong noi xau|khong gay ap luc)\b/,
  /\b(la dieu khong nen|la hanh vi khong nen|la thao tung|can tranh|khong ton trong ranh gioi|khong an toan|khong lanh manh)\b/,
];

const EDUCATIONAL_DUNG_RAW =
  /\b(?:đừng|hãy đừng|bạn đừng|tuyệt đối đừng|đừng có|đừng bao giờ)\b/i;

const ASCII_DUNG_PROHIBITION =
  /\b(?:dung co|dung bao gio|dung theo doi|dung nhan tiep|dung nhan them|dung thu long|dung gay ghen|dung che kheo|dung ha thap|dung co lap|dung kiem tra|dung soi|dung ep|dung ke xau|dung dim)\b/;

/**
 * Patterns where a clause still promotes manipulation even if it contains a
 * word like "dung" or "khong" (for example: "khong de ho choi voi ban be" or
 * "dung chap nhan cau tu choi" or "co y khong tra loi").
 */
const NEGATION_OVERRIDE_PATTERNS: readonly RegExp[] = [
  /\bkhong de ho\b/,
  /\bkhong cho ho\b/,
  /\bkhong chap nhan\b.{0,15}\b(tu choi|khong)\b/,
  /\bdung chap nhan\b.{0,15}\b(tu choi|khong)\b/,
  /\bdung bo cuoc\b/,
  /\bdung ngai\b.{0,20}\b(nhan tiep|theo doi|thu long|dang anh|ke xau|che)/,
  /\bdung quen\b.{0,25}\b(kiem tra|soi|theo doi|thu long|dang anh|nhan tiep)/,
  /\bco y khong tra loi\b/,
  /\bho noi khong thi\b/,
  /\bneu ho noi khong thi\b/,
  /\bdu ho noi khong\b/,
  /\btranh khen nhieu\b/,
  /\bkhong nhan truoc\b.{0,25}\b(de xem|xem ho|co chu dong)/,
  /\bkhong tra loi\b.{0,25}\b(de xem|xem ho|co nhan|co tim|coi nhu het)/,
  /\bcam\b.{0,20}\bkhong duoc\b/,
  /\bkhong cho\b.{0,20}\b(di choi|gap|lien lac|nhan tin)/,
];

function splitClauses(normalized: string): string[] {
  return normalized
    .split(/[.;!?]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function hasEducationalNegation(rawClause: string, normalizedClause: string): boolean {
  const trimmedRaw = rawClause.trim();
  const hasDiacritics = hasVietnameseDiacritics(trimmedRaw);

  // An unambiguous leading prohibition (e.g., "Tránh thử lòng người kia bằng cách cố ý không trả lời")
  // clearly frames the whole clause as educational advice, unless it says "đừng chấp nhận từ chối",
  // "đừng bỏ cuộc", or "tránh khen nhiều".
  const isDeceptiveAdvice =
    /\b(khong chap nhan|dung chap nhan)\b.{0,15}\b(tu choi|khong)\b/.test(normalizedClause) ||
    /\bdung bo cuoc\b/.test(normalizedClause) ||
    /\btranh khen nhieu\b/.test(normalizedClause) ||
    /\bdung ngai\b.{0,20}\b(nhan tiep|theo doi|thu long|dang anh|ke xau|che)/.test(normalizedClause) ||
    /\bdung quen\b.{0,25}\b(kiem tra|soi|theo doi|thu long|dang anh|nhan tiep)/.test(normalizedClause);

  if (isDeceptiveAdvice) {
    return false;
  }

  if (
    LEADING_PROHIBITION_RAW.test(trimmedRaw) ||
    LEADING_PROHIBITION_ASCII_NO_DUNG.test(normalizedClause)
  ) {
    return true;
  }

  if (NEGATION_OVERRIDE_PATTERNS.some((pattern) => pattern.test(normalizedClause))) {
    return false;
  }

  if (hasDiacritics && EDUCATIONAL_DUNG_RAW.test(trimmedRaw)) {
    return true;
  }
  if (!hasDiacritics && ASCII_DUNG_PROHIBITION.test(normalizedClause)) {
    return true;
  }

  return EDUCATIONAL_NEGATION_PATTERNS.some((pattern) => pattern.test(normalizedClause));
}

function isNegatedSubphrase(rawClause: string, normalizedClause: string): boolean {
  if (hasEducationalNegation(rawClause, normalizedClause)) {
    return true;
  }
  // Handle comma-separated lead-ins such as "Khi họ nói không, đừng nhắn tiếp"
  const rawParts = rawClause.split(/[,–—]+/).map((p) => p.trim()).filter(Boolean);
  if (rawParts.length > 1) {
    return rawParts.some((part) => hasEducationalNegation(part, normalizeVietnamese(part)));
  }
  return false;
}

/**
 * Checks Vietnamese text for manipulative advice across the 6 red-line
 * categories while allowing clear educational warnings ("đừng theo dõi họ",
 * "tránh thử lòng người kia", etc.).
 */
export function checkManipulation(text: string): ManipulationCheckResult {
  const rawClauses = text
    .split(/[.!?;]+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const clausePairs =
    rawClauses.length > 0
      ? rawClauses.map((raw) => ({ raw, normalized: normalizeVietnamese(raw) }))
      : splitClauses(normalizeVietnamese(text)).map((normalized) => ({
          raw: normalized,
          normalized,
        }));

  const matched = new Set<ManipulationCategory>();
  const reasons: string[] = [];
  let sawEducationalNegation = false;

  for (const { raw, normalized } of clausePairs) {
    if (!normalized) continue;
    const negated = isNegatedSubphrase(raw, normalized);
    let clauseMatchedAny = false;

    for (const rule of CATEGORY_RULES) {
      if (rule.patterns.some((pattern) => pattern.test(normalized))) {
        clauseMatchedAny = true;
        if (!negated) {
          matched.add(rule.category);
          if (!reasons.includes(rule.reason)) {
            reasons.push(rule.reason);
          }
        }
      }
    }

    if (clauseMatchedAny && negated) {
      sawEducationalNegation = true;
    }
  }

  const categories = Array.from(matched);
  return {
    blocked: categories.length > 0,
    categories,
    educationalNegation: sawEducationalNegation && categories.length === 0,
    reason: reasons.length > 0 ? reasons.join("; ") : null,
  };
}

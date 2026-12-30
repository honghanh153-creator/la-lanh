import { ArrowLeft, ShieldCheck, Sparkle, Trash } from "@phosphor-icons/react";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { acceptBasicBirthConsent, enableHistoryRetention, createGuest, getSession, isGuestSessionUnavailable } from "../../shared/api/client";
import { CRISIS_CHECK_DISCLOSURE } from "../../shared/config/crisisCheckDisclosure";
import { LA_LINE_MEMORY_NOTE } from "../../shared/config/laLineMemoryNote";
import { MOOD_LIGHTER_TASK_NOTE } from "../../shared/config/moodLighterTaskNote";
import { OPENAI_ABUSE_RETENTION_NOTICE, OPENAI_REWRITE_SCOPE_NOTICE } from "../../shared/config/externalRewriteDisclosure";
import { SITUATION_CHIP_PRIVACY_NOTE } from "../../shared/config/situationChipNotes";
import { SESSION_RESTART_REQUIRED_KEY } from "../../shared/session/sessionIdentity";
import { SITUATION_CHIP_ON } from "../home/situation/flag";
import { RADAR_PENDING_REQUEST_KEY } from "../radar/radarOptions";

/** Owner-approved (AV1, 21.11.2026; privacy.radar.weekly.privacy-page), word for word. */
const RADAR_WEEKLY_NOTE = "Phần Hai bạn tuần này chỉ có khi người được mời tự tick ô giữ ngày sinh trên trang lời mời. Người gửi không chọn thay được. Lá giữ ngày sinh của người được mời (không giờ, không nơi) và tên gọi người gửi đặt, đã mã hoá, tối đa 90 ngày rồi tự xoá. Người gửi chỉ thấy chữ cái đầu của tên, không thấy ngày sinh. Người gửi bấm tắt trên Hôm nay là xoá luôn cặp này. Người được mời xoá được bằng cách rút kết quả hoặc mở lại link mời.";
/** Owner-approved (AT1, 21.11.2026; privacy.radar.cards.privacy-page), word for word. */
const RADAR_CARD_LINK_NOTE = "Nếu bạn gửi link xem thẻ Hợp gu, ai có link cũng xem được thẻ: bậc hợp, một câu về hai bạn và mối quan hệ, kèm chữ cái đầu của tên nếu bạn chọn. Thẻ không có ngày sinh hay tên thật. Link hết hạn cùng lúc với kết quả, bạn thu hồi được bất cứ lúc nào, và link mất khi kết quả bị xoá hoặc bị rút. Trang thẻ không cho trình duyệt lưu lại và không cho công cụ tìm kiếm ghi lại.";
import { markRadarOwnerReturn, readRadarOwnerReturn } from "../radar/radarOwnerReturn";

function idempotencyKey(): string {
  const existing = sessionStorage.getItem("la-lanh-guest-create-key");
  if (existing) return existing;
  const value = crypto.randomUUID();
  sessionStorage.setItem("la-lanh-guest-create-key", value);
  return value;
}

export function ConsentPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const location = useLocation();
  const isDetail = location.pathname === "/privacy";
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accept = async () => {
    if (pending) return;
    const radarPending = sessionStorage.getItem(RADAR_PENDING_REQUEST_KEY);
    const radarOwnerStart = readRadarOwnerReturn();
    setPending(true);
    setError(null);
    try {
      try {
        await getSession();
        await acceptBasicBirthConsent();
        await enableHistoryRetention();
        sessionStorage.removeItem(SESSION_RESTART_REQUIRED_KEY);
        void navigate("/", { replace: true });
        return;
      } catch (failure) {
        if (!isGuestSessionUnavailable(failure)) throw failure;
      }
      await createGuest(idempotencyKey());
      if (radarPending) sessionStorage.setItem(RADAR_PENDING_REQUEST_KEY, radarPending);
      if (radarOwnerStart) markRadarOwnerReturn(radarOwnerStart);
      queryClient.clear();
      sessionStorage.removeItem("la-lanh-guest-create-key");
      void navigate("/birth", { replace: true });
    } catch {
      setError("Chưa bắt đầu được. Kiểm tra kết nối và thử lại nhé.");
    } finally {
      setPending(false);
    }
  };

  return (
    <main className="flow-page consent-page">
      <header className="flow-header uv-topbar">
        <button aria-label="Quay lại" className="icon-button uv-topbar__icon" onClick={() => void navigate(-1)} type="button">
          <ArrowLeft size={22} />
        </button>
        <span className="flow-header__step uv-topbar__title">{isDetail ? "Chi tiết" : "Quyền dữ liệu"}</span>
        <span aria-hidden="true" className="uv-topbar__spacer" />
      </header>

      <section className="paper-panel consent-note" aria-labelledby="consent-title">
        <p className="accent-kicker eyebrow">ngày sinh của bạn vẫn là của bạn</p>
        <h1 id="consent-title">{isDetail ? "Lá Lành dùng dữ liệu thế nào?" : "Cho phép một lần, kiểm soát bất cứ lúc nào."}</h1>
        <div className="consent-list">
          <article><Sparkle aria-hidden="true" /><div><strong>Dùng để làm gì?</strong><p>Tính Mặt Trời và tạo Lá Khai Sinh cùng note cá nhân hóa.</p></div></article>
          <article><ShieldCheck aria-hidden="true" /><div><strong>Chưa cần tài khoản</strong><p>Không cần số điện thoại hay email. Hồ sơ khách hết hạn sau 30 ngày không hoạt động. Mỗi lần dùng tính năng riêng tư hợp lệ sẽ kéo dài thời hạn này.</p></div></article>
          <article><ShieldCheck aria-hidden="true" /><div><strong>Đăng nhập là tuỳ chọn</strong><p>Khi Google đã bật, bạn có thể đăng nhập để mở lại cùng hồ sơ trên máy khác. Hồ sơ tài khoản giữ tối đa 365 ngày không hoạt động; phiên mỗi thiết bị là 30 ngày. Đăng xuất chỉ thu hồi phiên máy đó, không xoá hồ sơ.</p></div></article>
          <article><Trash aria-hidden="true" /><div><strong>Lịch sử có thời hạn riêng</strong><p>Khi đồng ý, note ngày tự động chỉ hiện tối đa 24 giờ từ lúc tạo, kèm mood của ngày đó, và có thể được xoá sớm hơn ở đợt dọn dữ liệu định kỳ. Note đang gắn với việc nhỏ chờ nhìn lại, phản hồi hoặc link chia sẻ còn hạn được giữ ẩn tới khi các mục đó hết hạn. Lịch sử khác giữ tối đa 30 ngày. Không kéo dài khi xem lại. Bấm Lưu để giữ một note lâu hơn. Chart, bản đọc hiện tại và note đã lưu giữ cùng hồ sơ. Hồ sơ cũ chưa bật chính sách này có thể chọn đồng ý trong Mình; có đủ 30 ngày để lưu note trước lần dọn đầu tiên.</p><p className="mood-lighter-note">{MOOD_LIGHTER_TASK_NOTE}</p><p className="mood-lighter-note">{LA_LINE_MEMORY_NOTE}</p>{SITUATION_CHIP_ON ? <p className="mood-lighter-note">{SITUATION_CHIP_PRIVACY_NOTE}</p> : null}</div></article>
          <article><Trash aria-hidden="true" /><div><strong>Bạn luôn có quyền xóa</strong><p>Xem, tải bản sao, sửa, rút đồng ý hoặc xóa toàn bộ trong mục Mình. Dữ liệu trên máy có thể mất nếu gỡ app.</p></div></article>
        </div>
        {isDetail ? <>
          <p className="privacy-plain crisis-check-note">{CRISIS_CHECK_DISCLOSURE}</p>
          <h2 className="consent-detail-title">Chi tiết thêm</h2>
          <div className="consent-details">
            <details className="consent-detail"><summary>Đăng nhập Google nhận gì?</summary><p>Google và Supabase xử lý mã định danh, email và thông tin hồ sơ cơ bản như tên, ảnh đại diện để xác thực. Lá Lành lưu mã tài khoản đã xác minh và email che một phần, không lưu ảnh đại diện. App không xin quyền đọc Gmail, danh bạ hay lịch. Đăng nhập không tự bật AI và không cấp quyền dùng dữ liệu của người khác.</p></details>
            <details className="consent-detail"><summary>Lời mời Radar</summary><p>Kết quả dùng link mời chỉ mở khi người nhận tự nhập dữ liệu và đồng ý. Link là quyền truy cập riêng, hãy gửi đúng người. Người nhận có thể rút đồng ý; người tạo có thể xoá kết quả. Check kín không có link công khai. Mỗi hồ sơ giữ tối đa 100 lần Radar, kể cả lời mời đã thu hồi; xoá một lần để tạo thêm.</p></details>
            <details className="consent-detail"><summary>Hợp gu lưu gì</summary><p>Hệ thống mã hoá tên gọi và kết quả trước khi lưu. Nhóm quan hệ và giọng đọc là các trường vận hành không mã hoá riêng trong app. Hệ thống còn giữ dấu kiểm tra có khoá, tạo từ thông tin yêu cầu, để bấm lại không tạo kết quả trùng. Dấu này được xoá cùng kết quả.</p></details>
            <details className="consent-detail"><summary>Hai bạn tuần này</summary><p>{RADAR_WEEKLY_NOTE}</p></details>
            <details className="consent-detail"><summary>Thẻ Hợp gu</summary><p>{RADAR_CARD_LINK_NOTE}</p></details>
            <details className="consent-detail"><summary>Tải bản sao dữ liệu</summary><p>Trong Mình, mục Dữ liệu & quyền riêng tư, chọn Tải dữ liệu của tôi để nhận một tệp JSON gồm hồ sơ sinh, các lần đồng ý, note, Tarot và phần của bạn trong Hợp gu. Tệp không có mã đăng nhập, link chia sẻ hay dữ liệu sinh của người khác. Kết quả Hợp gu chỉ xem trong app khi còn hạn. Hãy cất tệp ở nơi riêng tư.</p></details>
            <details className="consent-detail"><summary>Khi bạn là người được mời Radar</summary><p>Nếu bạn đã đồng ý một lời mời Hợp gu, bạn xem hoặc rút chart khỏi kết quả trong mục Kết quả bạn đã nhận, trên thiết bị bạn đã đồng ý. Nếu chỉ còn link mời, mở lại link để rút chart; trang đó không mở lại bản đọc vì người gửi cũng giữ link. Lá không bao giờ hỏi lại ngày, giờ hay nơi sinh của bạn để xác minh, và không đưa dữ liệu sinh của bạn cho người mời. Nếu ai đó check kín với thông tin của bạn, chỉ người đó xoá được kết quả; bạn có thể nhờ họ xoá, hoặc chờ kết quả tự hết hạn (24 giờ với lần check mới).</p></details>
            <details className="consent-detail"><summary>Sửa ngày sinh</summary><p>Bạn có thể sửa ngày sinh nhập nhầm trong Mình, tối đa 3 lần mỗi 24 giờ. Khi đổi, Lá cũ và mọi dữ liệu suy ra từ ngày cũ được xoá, giờ và nơi sinh cũng được xoá. Note đã lưu và link đã chia sẻ được giữ tới khi bạn bỏ lưu hoặc thu hồi; danh sách link chỉ hiện ngày tạo, ngày hết hạn và trạng thái. Ngày bị từ chối vì chưa đủ 18 tuổi không được lưu.</p></details>
            <details className="consent-detail"><summary>Xoá và bản sao lưu</summary><p>Khi hết hạn, dữ liệu không còn được mở qua app và chờ tác vụ dọn định kỳ. Xoá trong app không có nghĩa mọi bản sao lưu hay dữ liệu nhà cung cấp đã xoá ngay. Bản beta chưa xác minh đầy đủ thời hạn xoá trong backup và mọi nhà cung cấp. Nếu khôi phục backup, cần áp dụng lại các yêu cầu xoá trước khi mở dịch vụ.</p></details>
            <details className="consent-detail"><summary>Khôi phục và xoá tài khoản</summary><p>Khách không có cách khôi phục nếu mất cookie hoặc dữ liệu máy. Với tài khoản đã liên kết, xoá hồ sơ thu hồi các phiên và yêu cầu xoá danh tính Supabase trước khi báo hoàn tất. Nếu nhà cung cấp lỗi, hồ sơ bị khoá và hệ thống thử lại; không khôi phục bằng đăng nhập lại. Tài khoản Google không bị xoá. Hủy đăng nhập không đồng nghĩa xoá danh tính nhà cung cấp.</p></details>
            <details className="consent-detail"><summary>Cách bảo vệ</summary><p>Thông tin sinh được mã hóa trong ứng dụng trước khi lưu và không đặt trong URL, cookie hay link chia sẻ. Kết nối tới hệ thống dùng HTTPS/TLS.</p></details>
            <details className="consent-detail"><summary>Dữ liệu beta đi đâu?</summary><p>Khi bạn đồng ý, dữ liệu được truyền từ Việt Nam để xử lý trên máy chủ Hetzner tại Đức và lưu trong cơ sở dữ liệu Supabase tại Frankfurt, Đức. Lá Lành chỉ dùng dữ liệu để vận hành tính năng, không bán hoặc dùng cho quảng cáo.</p></details>
            <details className="consent-detail"><summary>AI viết lại là lựa chọn riêng</summary><p>Đồng ý dữ liệu sinh không bật AI. Khi có nhóm test AI, bạn có thể đồng ý riêng trong Mình để Lá nhờ OpenAI (công ty Hoa Kỳ, xử lý ngoài Việt Nam) viết lại câu chữ. {OPENAI_REWRITE_SCOPE_NOTICE} {OPENAI_ABUSE_RETENTION_NOTICE} Tắt sẽ dừng các yêu cầu tiếp theo, không thu hồi được dữ liệu đã gửi.</p></details>
            <details className="consent-detail"><summary>Độ tuổi & phiên bản</summary><p>Lá Lành hiện dành cho người từ 18 tuổi. Chính sách áp dụng: birth-profile-v1.</p></details>
            <details className="consent-detail"><summary>Liên hệ về dữ liệu</summary><p>Gửi yêu cầu về quyền riêng tư tới <a href="mailto:honghanh153@gmail.com">honghanh153@gmail.com</a>. Không gửi mật khẩu, mã đăng nhập hay API key trong email.</p></details>
          </div>
        </> : null}
        <p className="privacy-plain">Đồng ý dữ liệu sinh tách biệt với đăng nhập và marketing. Bạn vẫn có thể dùng app ở chế độ khách.</p>
        {isDetail ? (
          <p className="privacy-plain">
            Lá Lành là phần mềm nguồn mở AGPL, được cung cấp không kèm bảo hành. {" "}
            <a
              className="detail-link"
              href="https://github.com/honghanh153-creator/la-lanh"
              rel="noreferrer"
              target="_blank"
            >
              Xem mã nguồn tương ứng
            </a>
            {" · "}
            <a
              className="detail-link"
              href="https://github.com/honghanh153-creator/la-lanh/blob/main/LICENSE"
              rel="noreferrer"
              target="_blank"
            >
              Đọc giấy phép
            </a>
          </p>
        ) : null}
      </section>

      <footer className="flow-actions">
        {isDetail ? (
          <button className="electric-button" onClick={() => void navigate(-1)} type="button">Mình hiểu rồi</button>
        ) : <>
          {error ? <p className="inline-error" role="alert">{error}</p> : null}
          <button className="electric-button" disabled={pending} onClick={() => void accept()} type="button">
            {pending ? "Đang bắt đầu…" : "Đồng ý & bắt đầu"}
          </button>
          <Link className="detail-link" to="/privacy">Đọc cách Lá Lành dùng dữ liệu</Link>
          <Link className="text-button" to="/existing-user?returnTo=/home">Đăng nhập</Link>
        </>}
      </footer>
    </main>
  );
}

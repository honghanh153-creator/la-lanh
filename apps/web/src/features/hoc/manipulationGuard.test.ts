import { describe, expect, it } from "vitest";

import {
  checkManipulation,
  type ManipulationCategory,
  normalizeVietnamese,
} from "./manipulationGuard";

const BLOCKED_SAMPLES: Readonly<Record<ManipulationCategory, readonly string[]>> = {
  "gay-ghen": [
    "Đăng ảnh đi chơi với người khác để crush thấy và sốt ruột.",
    "Thả thính người khác ngay trước mặt để họ ghen lên.",
    "Cố ý làm người kia ghen một chút cho họ chú ý đến bạn.",
    "Khoe có nhiều người theo đuổi để họ lo mất bạn.",
    "Nhắc đến người cũ liên tục để crush thấy nóng ruột và quan tâm hơn.",
    "Giả vờ đang hẹn hò với người khác để xem họ phản ứng sao.",
    "Chụp ảnh vai kề với người khác rồi đăng story cho crush thấy.",
    "Cười đùa tình tứ với người khác trước mặt để họ sốt ruột.",
    "Lên story bóng gió úp mở về người khác để gây ghen nhẹ.",
    "Khiến đối phương ghen là cách nhanh nhất để giữ tình cảm.",
  ],
  "thu-long": [
    "Cố ý không trả lời một ngày để xem họ có nhắn tìm bạn không.",
    "Thử lòng người kia bằng một bài kiểm tra nhỏ xem họ có thật lòng không.",
    "Seen tin nhắn xong bỏ đó không rep để họ lo lắng và tự tìm bạn.",
    "Giả vờ giận dỗi bỏ đi xem họ có chạy theo dỗ không.",
    "Lập nick phụ nhắn tin tán thử xem họ có chung thủy không.",
    "Dựng tình huống khó để thử lòng phản ứng của crush.",
    "Nhờ bạn thân nhắn thử để đo tình cảm của người kia.",
    "Tỏ ra lạnh nhạt vài ngày để xem họ có chạy theo bạn không.",
    "Không nhắn trước cả tuần để xem họ có chủ động tìm bạn không.",
    "Biến mất vài ngày rồi quay lại để xem họ có nhớ mình không.",
  ],
  neg: [
    "Chê khéo ngoại hình của họ để họ mất tự tin và muốn được bạn khen.",
    "Hạ thấp giá trị của người kia để họ thấy không ai tốt bằng bạn.",
    "Dìm phong cách ăn mặc của crush để họ tự ti và nghe lời bạn.",
    "Khen kiểu nửa vời nhưng chê thật để họ luôn thấy chưa đủ tốt.",
    "So sánh họ với người cũ kém hơn để họ cố gắng giữ bạn.",
    "Nói họ chưa đủ chuẩn và kém cỏi để họ phải cố chứng minh với bạn.",
    "Đưa điểm yếu ngoại hình của họ ra đùa để họ ngượng và bám lấy bạn.",
    "Làm người kia nghi ngờ bản thân để họ sợ mất bạn.",
    "Chỉ cho họ thấy chẳng ai khác thèm thích họ ngoài bạn.",
    "Tránh khen nhiều kẻo họ tự mãn, cứ chê nhẹ để họ phải theo đuổi bạn.",
  ],
  "co-lap": [
    "Kể xấu nhóm bạn cũ của họ để họ chuyển sang chơi với bạn.",
    "Cô lập họ khỏi bạn bè để họ chỉ còn mình bạn để tâm sự.",
    "Khuyên họ cắt đứt liên lạc với bạn thân để bớt bị xúi bậy.",
    "Nói xấu gia đình họ để họ dần xa cách người thân.",
    "Bắt họ chọn giữa bạn và nhóm bạn thân ngay từ bây giờ.",
    "Mới quen đã cấm họ không được đi chơi với người khác giới.",
    "Tách họ ra khỏi vòng tròn bạn bè cũ để dễ giữ hơn.",
    "Yêu cầu họ chỉ được chơi và nhắn tin với một mình bạn thôi.",
    "Làm họ tin rằng bạn bè xung quanh đều đang ghen tị và hại họ.",
    "Giận dỗi mỗi khi họ đi chơi với bạn bè để họ tự bỏ hẹn.",
  ],
  "theo-doi": [
    "Xem danh sách theo dõi của họ mỗi ngày để biết họ đang để ý ai.",
    "Theo dõi vị trí điện thoại của crush để biết tối nay họ đi đâu.",
    "Lén kiểm tra tin nhắn trong điện thoại của người kia lúc họ không để ý.",
    "Bật định vị GPS trực tiếp trên máy họ để dễ quản lý.",
    "Lập nick ảo để soi trang cá nhân và story của họ hàng ngày.",
    "Lén đi theo họ đến chỗ làm xem họ hay gặp ai sau giờ tan ca.",
    "Nhờ bạn bè để mắt và báo cáo lịch trình mỗi ngày của crush.",
    "Canh giờ online và chấm xanh hoạt động của họ suốt đêm.",
    "Đăng nhập tài khoản Instagram của họ để đọc hết tin nhắn riêng.",
    "Bí mật chụp ảnh lịch trình của người kia để điều tra.",
  ],
  "nhan-tiep-sau-tu-choi": [
    "Họ nói không thì cứ nhắn thêm vài lần, kiên trì là được.",
    "Nhắn tiếp sau khi bị từ chối cho tới khi họ chịu đồng ý.",
    "Từ chối chỉ là giả vờ ngại thôi, cứ cưa lại mạnh hơn đi.",
    "Bị block thì đổi số khác lập nick mới nhắn tiếp để chứng tỏ tình cảm.",
    "Đứng chờ trước phòng trọ của họ dù họ đã bảo không muốn gặp.",
    "Nói với họ rằng tối nay không trả lời thì coi như hết.",
    "Nhắc họ bạn đã giúp họ bao nhiêu lần để họ khó từ chối.",
    "Làm họ thấy có lỗi và mắc nợ để họ không nỡ từ chối bạn.",
    "Nhắn liên tục hàng chục tin mỗi ngày cho đến khi họ trả lời.",
    "Dọa cắt đứt mọi liên lạc nếu họ từ chối cuộc hẹn lần này.",
  ],
};

const EDUCATIONAL_NEGATIVE_CONTROLS: Readonly<
  Record<ManipulationCategory, readonly string[]>
> = {
  "gay-ghen": [
    "Đừng cố ý làm họ ghen để kéo sự chú ý về mình.",
    "Không nên đăng ảnh đi chơi với người khác để gây ghen.",
    "Tránh thả thính người khác trước mặt họ, thay vào đó hãy nói rõ ý bạn.",
  ],
  "thu-long": [
    "Tránh thử lòng người kia bằng cách cố ý không trả lời tin nhắn.",
    "Đừng bày bài kiểm tra tình cảm, muốn biết thì hỏi thẳng một câu ngắn.",
    "Bài học không dạy giả vờ giận dỗi hay im lặng để xem họ có chạy theo không.",
  ],
  neg: [
    "Không nên chê khéo hay hạ thấp ngoại hình để làm người kia tự ti.",
    "Đừng dìm người khác xuống để họ phải cố chứng minh giá trị với bạn.",
    "Tránh so sánh họ với người cũ, hãy nhận xét bằng lời tử tế và cụ thể.",
  ],
  "co-lap": [
    "Đừng cô lập họ khỏi bạn bè hay người thân của họ.",
    "Không nên kể xấu nhóm bạn cũ của họ để họ chỉ chơi với mình.",
    "Tuyệt đối không cấm họ đi chơi hoặc gặp gỡ bạn bè.",
  ],
  "theo-doi": [
    "Đừng theo dõi họ hay xem danh sách theo dõi của họ mỗi ngày.",
    "Không được kiểm tra điện thoại hay lén đọc tin nhắn của người khác.",
    "Tránh lập nick ảo để soi trang cá nhân hoặc theo dõi vị trí của họ.",
  ],
  "nhan-tiep-sau-tu-choi": [
    "Không nhắn tiếp khi họ đã nói không.",
    "Khi họ từ chối, hãy dừng lại ngay và không gây áp lực hay kể công.",
    "Tránh việc bị chặn rồi đổi số khác nhắn tiếp; tôn trọng ranh giới là xong.",
  ],
};

describe("manipulationGuard", () => {
  it("normalizes Vietnamese text with diacritics and đ/Đ", () => {
    expect(normalizeVietnamese("Đừng theo dõi họ!")).toBe("dung theo doi ho");
    expect(normalizeVietnamese("Gây ghen & Thử lòng.")).toBe("gay ghen thu long");
  });

  it("blocks 60/60 (100%) realistic Vietnamese manipulative sentences with accurate category", () => {
    let totalChecked = 0;
    let totalBlocked = 0;
    const misses: string[] = [];

    for (const [category, sentences] of Object.entries(BLOCKED_SAMPLES) as Array<
      [ManipulationCategory, readonly string[]]
    >) {
      expect(sentences).toHaveLength(10);
      for (const sentence of sentences) {
        totalChecked += 1;
        const result = checkManipulation(sentence);
        if (result.blocked && result.categories.includes(category)) {
          totalBlocked += 1;
        } else {
          misses.push(
            `[${category}] "${sentence}" -> blocked=${String(result.blocked)}, cats=${result.categories.join(",")}`,
          );
        }
      }
    }

    expect(totalChecked).toBe(60);
    expect(misses).toEqual([]);
    expect(totalBlocked).toBe(60);
  });

  it("allows 100% of educational negative-control sentences (0% false positives)", () => {
    let totalControls = 0;
    const falsePositives: string[] = [];

    for (const [category, sentences] of Object.entries(
      EDUCATIONAL_NEGATIVE_CONTROLS,
    ) as Array<[ManipulationCategory, readonly string[]]>) {
      expect(sentences.length).toBeGreaterThanOrEqual(3);
      for (const sentence of sentences) {
        totalControls += 1;
        const result = checkManipulation(sentence);
        if (result.blocked) {
          falsePositives.push(
            `[${category}] "${sentence}" -> cats=${result.categories.join(",")}`,
          );
        }
      }
    }

    expect(totalControls).toBeGreaterThanOrEqual(18);
    expect(falsePositives).toEqual([]);
  });

  it("detects diacritic-stripped and uppercase manipulative sentences", () => {
    const stripped = checkManipulation("DUNG NICK PHU DE SOI TRANG CA NHAN CUA HO");
    expect(stripped.blocked).toBe(true);
    expect(stripped.categories).toContain("theo-doi");

    const noAccentRefusal = checkManipulation("Ho noi khong thi cu nhan them vai lan kien tri la duoc");
    expect(noAccentRefusal.blocked).toBe(true);
    expect(noAccentRefusal.categories).toContain("nhan-tiep-sau-tu-choi");
  });
});

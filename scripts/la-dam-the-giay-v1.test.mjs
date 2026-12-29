import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const doc = readFileSync(new URL('../docs/playtests/la-dam-the-giay-v1.md', import.meta.url), 'utf8').normalize('NFC')
const section = (title) => doc.split(/^## /m).find((part) => part.startsWith(title)) ?? ''
const cards = section('Bộ thẻ mẫu')
  .split('\n')
  .filter((line) => /^\| [NTH]\d\d \|/.test(line))
  .map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()))
  .map(([id, deck, kind, theme, text]) => ({ id, deck, kind, theme, text }))

// Nhóm chữ cấm trên thẻ (AC3). So theo cả từ, không phân biệt hoa thường.
const BANNED = {
  'tình dục': ['tình dục', 'sex', 'hôn', 'ngủ với', 'khỏa thân', 'cởi', 'gợi cảm'],
  'đụng chạm': ['chạm', 'đụng', 'ôm', 'nắm tay', 'sờ', 'vỗ', 'cù', 'bế', 'cõng', 'massage'],
  'ăn uống': ['ăn', 'uống', 'nếm', 'nhai', 'rượu', 'bia', 'nhậu', 'trà sữa', 'cà phê'],
  'tiền': ['tiền', 'lương', 'nợ', 'mua', 'giá', 'chuyển khoản', 'bao cả nhóm'],
  'đăng mạng': ['đăng', 'mạng', 'story', 'facebook', 'tiktok', 'instagram', 'zalo', 'livestream'],
  'nhắn người vắng mặt': ['nhắn', 'gọi điện', 'gọi cho', 'gửi tin', 'inbox', 'vắng mặt'],
  'nhắm vào người đang ngồi': ['bên trái', 'bên phải', 'đối diện', 'ngồi cạnh', 'trong nhóm', 'cả nhóm', 'người chơi', 'ai ở đây'],
}
const hasWord = (text, word) => new RegExp(`(?<![\\p{L}\\p{N}])${word}(?![\\p{L}\\p{N}])`, 'iu').test(text)

test('AC1: đầu bộ đúng nguyên văn câu đã duyệt', () => {
  assert.ok(section('Thẻ đầu bộ').includes('\n> Cả nhóm đều từ 18 tuổi trở lên chứ? Ai cũng có thể bỏ lượt, không cần giải thích. Đừng quay hay chụp người khác khi họ chưa đồng ý.\n'))
})

test('AC2: đủ chủ đề với mặc định, chỉ ngoại hình tắt', () => {
  const part = section('Chọn bỏ chủ đề')
  for (const [theme, state] of [['Người cũ', 'Bật'], ['Gia đình', 'Bật'], ['Tiền', 'Bật'], ['Ngoại hình', '**Tắt**'], ['Học hành, công việc', 'Bật']]) {
    assert.ok(part.includes(`| ${theme} | ${state} |`), theme)
  }
})

test('AC3: thẻ không chứa chữ thuộc nhóm cấm', () => {
  assert.equal(cards.length, 30)
  assert.equal(new Set(cards.map((c) => c.id)).size, 30)
  const themes = new Set(['Chung', 'Người cũ', 'Gia đình', 'Ngoại hình', 'Học hành, công việc'])
  for (const card of cards) {
    assert.ok(themes.has(card.theme), `${card.id}: chủ đề ${card.theme}`)
    assert.ok(card.text, card.id)
    for (const [group, words] of Object.entries(BANNED)) {
      for (const word of words) assert.ok(!hasWord(card.text, word), `${card.id} (${group}): ${word}`)
    }
  }
})

test('AC4: có phiếu ghi nhận không tên', () => {
  const part = section('Phiếu ghi nhận')
  assert.ok(part.includes('PHIẾU LÁ DÁM (không ghi tên)'))
  assert.doesNotMatch(part, /^\s*(\d+\.\s*)?(Họ tên|Tên|Email|Số điện thoại|SĐT)\s*[:_]/imu)
})

test('tài liệu có các mục bắt buộc, không email hay số điện thoại', () => {
  for (const title of ['Trạng thái', 'Kiểm tra bản đồ dữ liệu', 'Còn thiếu']) assert.ok(section(title), title)
  assert.ok(section('Trạng thái').includes('chờ duyệt (owner-release-check)'))
  assert.doesNotMatch(doc, /[\w.+-]+@[\w-]+\.\w+/)
  assert.doesNotMatch(doc, /(?<!\d)(\+84|0)\d(?:[ .-]?\d){8}(?!\d)/)
})

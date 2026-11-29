// Thư viện Sticker động & GIF (Google Noto Animated Stickers + Giphy), đồng bộ với Web FE

// Danh mục phân loại sticker
export type StickerCategory =
  | 'trending'
  | 'emotions'
  | 'love'
  | 'cute'
  | 'study'
  | 'greetings';

// Cấu trúc dữ liệu cho một sticker hoặc GIF
export interface StickerItem {
  id: string;
  title: string;
  url: string;
  kind: 'STICKER' | 'GIF';
  category: StickerCategory;
  tags: string[];
}

// Danh sách tab danh mục hiển thị trên bộ chọn sticker
export const STICKER_CATEGORIES: Array<{ id: StickerCategory; label: string }> = [
  { id: 'trending', label: 'Thịnh hành' },
  { id: 'emotions', label: 'Cảm xúc' },
  { id: 'love', label: 'Yêu thương' },
  { id: 'cute', label: 'Mèo & Cute' },
  { id: 'study', label: 'Học & Code' },
  { id: 'greetings', label: 'Chào & OK' },
];

// Helper tạo URL GIF động từ mã Unicode của Google Noto Emoji
const noto = (code: string) =>
  `https://fonts.gstatic.com/s/e/notoemoji/latest/${code}/512.gif`;

// Kho dữ liệu toàn bộ sticker và GIF hỗ trợ tìm kiếm theo từ khóa
export const ALL_STICKERS: StickerItem[] = [
  // ── Thịnh hành / Cảm xúc ──
  { id: 'st-joy', title: 'Cười chảy nước mắt', url: noto('1f602'), kind: 'STICKER', category: 'trending', tags: ['haha', 'hihi', 'cười', 'lol', 'vui', 'buồn cười', 'kkk', 'hahaha'] },
  { id: 'st-rofl', title: 'Cười lăn lộn', url: noto('1f923'), kind: 'STICKER', category: 'emotions', tags: ['haha', 'cười', 'rofl', 'lmao', 'hahaha', 'chết cười'] },
  { id: 'st-heart-eyes', title: 'Mê mẩn', url: noto('1f60d'), kind: 'STICKER', category: 'love', tags: ['yêu', 'thích', 'mê', 'đẹp', 'xinh', 'love', 'crush'] },
  { id: 'st-kiss', title: 'Gửi nụ hôn', url: noto('1f618'), kind: 'STICKER', category: 'love', tags: ['yêu', 'hôn', 'kiss', 'thương', 'nhớ', 'love', 'ngủ ngon'] },
  { id: 'st-pleading', title: 'Mắt long lanh', url: noto('1f97a'), kind: 'STICKER', category: 'emotions', tags: ['xin', 'năn nỉ', 'đi mà', 'tội', 'thương', 'please', 'nhớ'] },
  { id: 'st-cry', title: 'Khóc hu hu', url: noto('1f62d'), kind: 'STICKER', category: 'emotions', tags: ['khóc', 'buồn', 'huhu', 'hu hu', 'tủi', 'sad', 'cry', 'rớt môn'] },
  { id: 'st-sad', title: 'Buồn hiu', url: noto('1f614'), kind: 'STICKER', category: 'emotions', tags: ['buồn', 'chán', 'mệt', 'sad', 'thở dài', 'hết pin'] },
  { id: 'st-sleep', title: 'Đi ngủ đây', url: noto('1f634'), kind: 'STICKER', category: 'emotions', tags: ['ngủ', 'ngủ ngon', 'buồn ngủ', 'sớm', 'sleep', 'g9', 'mệt'] },
  { id: 'st-yawn', title: 'Ngáp ngủ', url: noto('1f971'), kind: 'STICKER', category: 'emotions', tags: ['ngáp', 'buồn ngủ', 'ngủ', 'mệt', 'khuya', 'sạc'] },
  { id: 'st-angry', title: 'Giận dỗi', url: noto('1f621'), kind: 'STICKER', category: 'emotions', tags: ['giận', 'tức', 'bực', 'cay', 'angry', 'dỗi', 'thù dai'] },
  { id: 'st-explode', title: 'Nổ não', url: noto('1f92f'), kind: 'STICKER', category: 'study', tags: ['nổ não', 'lú', 'khó', 'bug', 'deadline', 'ảo', 'wow', 'shock'] },
  { id: 'st-thinking', title: 'Suy nghĩ', url: noto('1f914'), kind: 'STICKER', category: 'emotions', tags: ['nghĩ', 'ủa', 'sao', 'hỏi', 'hmm', 'khó hiểu', 'chắc không'] },
  { id: 'st-cool', title: 'Ngầu lòi', url: noto('1f60e'), kind: 'STICKER', category: 'trending', tags: ['ngầu', 'đỉnh', 'pro', 'cool', 'chất', 'ez', 'dễ'] },
  { id: 'st-melting', title: 'Tan chảy', url: noto('1fae0'), kind: 'STICKER', category: 'trending', tags: ['ngại', 'tan chảy', 'nóng', 'mệt', 'toang', 'xỉu', 'chết'] },
  { id: 'st-salute', title: 'Rõ thưa sếp', url: noto('1fae1'), kind: 'STICKER', category: 'greetings', tags: ['ok', 'oke', 'oki', 'rõ', 'tuân lệnh', 'sếp', 'đồng ý', 'duyệt'] },
  { id: 'st-peek', title: 'Lén nhìn', url: noto('1fae3'), kind: 'STICKER', category: 'emotions', tags: ['ngại', 'trộm vía', 'lén', 'xấu hổ', 'ui', 'ối'] },

  // ── Yêu thương ──
  { id: 'st-hug', title: 'Ôm cái nào', url: noto('1f917'), kind: 'STICKER', category: 'love', tags: ['ôm', 'thương', 'hug', 'cảm ơn', 'yêu', 'an ủi'] },
  { id: 'st-hearts', title: 'Thả tim', url: noto('1f970'), kind: 'STICKER', category: 'love', tags: ['tim', 'yêu', 'thương', 'cảm ơn', 'love', 'cute', 'ngọt'] },
  { id: 'st-red-heart', title: 'Trái tim', url: noto('2764_fe0f'), kind: 'STICKER', category: 'love', tags: ['tim', 'yêu', 'love', 'heart', 'thương'] },
  { id: 'st-sparkle-heart', title: 'Tim lấp lánh', url: noto('1f496'), kind: 'STICKER', category: 'love', tags: ['tim', 'yêu', 'lấp lánh', 'xinh', 'tuyệt'] },
  { id: 'st-broken-heart', title: 'Tan vỡ', url: noto('1f494'), kind: 'STICKER', category: 'love', tags: ['buồn', 'đau', 'tan vỡ', 'chia tay', 'rớt', 'fail'] },

  // ── Chào & OK & Chúc mừng ──
  { id: 'st-wave', title: 'Xin chào', url: noto('1f44b'), kind: 'STICKER', category: 'greetings', tags: ['chào', 'hi', 'hello', 'helo', 'ê', 'bye', 'tạm biệt', 'alô'] },
  { id: 'st-thumbs-up', title: 'Quá chuẩn', url: noto('1f44d'), kind: 'STICKER', category: 'greetings', tags: ['ok', 'oke', 'oki', 'like', 'đồng ý', 'chuẩn', 'tốt', 'good', 'duyệt'] },
  { id: 'st-clap', title: 'Vỗ tay', url: noto('1f44f'), kind: 'STICKER', category: 'greetings', tags: ['vỗ tay', 'chúc mừng', 'giỏi', 'hay', 'đỉnh', 'bravo', 'tuyệt'] },
  { id: 'st-pray', title: 'Cảm ơn nhiều', url: noto('1f64f'), kind: 'STICKER', category: 'greetings', tags: ['cảm ơn', 'thanks', 'thank', 'tks', 'ty', 'lạy', 'xin', 'cứu', 'trộm vía'] },
  { id: 'st-party', title: 'Chúc mừng', url: noto('1f389'), kind: 'STICKER', category: 'trending', tags: ['chúc mừng', 'pass', 'qua môn', 'thành công', 'party', 'sinh nhật', 'đậu'] },
  { id: 'st-fire', title: 'Cháy quá', url: noto('1f525'), kind: 'STICKER', category: 'trending', tags: ['cháy', 'đỉnh', 'hot', 'fire', 'ngon', 'quá đỉnh', 'slay'] },
  { id: 'st-100', title: '100 điểm', url: noto('1f4af'), kind: 'STICKER', category: 'greetings', tags: ['100', 'chuẩn', 'chính xác', 'đỉnh', 'ok', '10 điểm'] },
  { id: 'st-muscle', title: 'Cố lên', url: noto('1f4aa'), kind: 'STICKER', category: 'study', tags: ['cố lên', 'chiến', 'thi tốt', 'mạnh mẽ', 'fighting', 'deadline'] },

  // ── Mèo & Cute ──
  { id: 'st-cat-joy', title: 'Mèo cười', url: noto('1f639'), kind: 'STICKER', category: 'cute', tags: ['mèo', 'haha', 'cười', 'cute', 'cat'] },
  { id: 'st-cat-love', title: 'Mèo thả tim', url: noto('1f63b'), kind: 'STICKER', category: 'cute', tags: ['mèo', 'yêu', 'tim', 'cute', 'cat'] },
  { id: 'st-cat-cry', title: 'Mèo khóc', url: noto('1f63f'), kind: 'STICKER', category: 'cute', tags: ['mèo', 'khóc', 'buồn', 'huhu', 'cat'] },
  { id: 'st-ghost', title: 'Hú hồn', url: noto('1f47b'), kind: 'STICKER', category: 'cute', tags: ['ma', 'hú hồn', 'sợ', 'halloween', 'cute', 'boo'] },
  { id: 'st-sparkles', title: 'Lấp lánh', url: noto('2728'), kind: 'STICKER', category: 'cute', tags: ['đẹp', 'xinh', 'lấp lánh', 'tuyệt', 'mới'] },

  // ── Học tập & Code & Giphy GIFs ──
  { id: 'gif-cat-code', title: 'Mèo gõ code', url: 'https://media.giphy.com/media/JIX9t2j0ZTN9S/giphy.gif', kind: 'GIF', category: 'study', tags: ['code', 'lập trình', 'deadline', 'mèo', 'cat', 'đồ án', 'fix', 'bug'] },
  { id: 'gif-typing', title: 'Gõ phím cháy máy', url: 'https://media.giphy.com/media/unQ3IJU2RG7DO/giphy.gif', kind: 'GIF', category: 'study', tags: ['code', 'lập trình', 'dev', 'deadline', 'thi', 'bài tập'] },
  { id: 'gif-bug', title: 'Săn bug', url: 'https://media.giphy.com/media/ule4akeEDWAYE/giphy.gif', kind: 'GIF', category: 'study', tags: ['bug', 'fix', 'lỗi', 'code', 'lập trình'] },
  { id: 'gif-cat-vibe', title: 'Mèo lắc nhạc', url: 'https://media.giphy.com/media/jpbnoe3UIa8TU8LM13/giphy.gif', kind: 'GIF', category: 'cute', tags: ['mèo', 'vibe', 'nhạc', 'vui', 'chill', 'cute'] },
  { id: 'gif-thumbs', title: 'Tuyệt vời', url: 'https://media.giphy.com/media/111ebonMs90YLu/giphy.gif', kind: 'GIF', category: 'greetings', tags: ['ok', 'đồng ý', 'good', 'like', 'tuyệt', 'thịnh hành'] },
  { id: 'gif-party', title: 'Ăn mừng', url: 'https://media.giphy.com/media/artj92V8o75VPL7AeQ/giphy.gif', kind: 'GIF', category: 'trending', tags: ['chúc mừng', 'qua môn', 'pass', 'party', 'thành công'] },
  { id: 'gif-thanks', title: 'Cảm ơn', url: 'https://media.giphy.com/media/osAcIGJnyeRqaJAbrC/giphy.gif', kind: 'GIF', category: 'greetings', tags: ['cảm ơn', 'thanks', 'thank you', 'biết ơn'] },
  { id: 'gif-laugh', title: 'Cười sặc', url: 'https://media.giphy.com/media/10JhviFuU2gWD6/giphy.gif', kind: 'GIF', category: 'emotions', tags: ['haha', 'cười', 'vui', 'funny', 'lol'] },
  { id: 'gif-mindblown', title: 'Quá ảo', url: 'https://media.giphy.com/media/26ufdipQqU2lhNA4g/giphy.gif', kind: 'GIF', category: 'trending', tags: ['ảo', 'wow', 'bất ngờ', 'đỉnh', 'thịnh hành'] },
  { id: 'gif-confused', title: 'Hỏi chấm', url: 'https://media.giphy.com/media/g01ZnwAUvutuK8GIQn/giphy.gif', kind: 'GIF', category: 'emotions', tags: ['khó hiểu', 'ủa', 'lag', 'hỏi chấm', 'gì vậy'] },
];

// Gợi ý sticker/GIF tự động theo nội dung đang nhập bằng cách chấm điểm khớp tiêu đề và tag
export function suggestStickersForText(input: string, maxItems = 8): StickerItem[] {
  const q = input.trim().toLowerCase();
  if (q.length < 2) return [];

  const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
  const scored: Array<{ item: StickerItem; score: number }> = [];

  for (const item of ALL_STICKERS) {
    let score = 0;
    const titleLower = item.title.toLowerCase();

    if (titleLower.includes(q)) score += 6;
    for (const tag of item.tags) {
      if (q.includes(tag)) {
        score += tag.length >= 3 ? 5 : 3;
      } else if (tag.includes(q) && q.length >= 2) {
        score += 4;
      } else {
        for (const tok of tokens) {
          if (tag === tok) score += 4;
          else if (tag.startsWith(tok) && tok.length >= 2) score += 2;
        }
      }
    }

    if (score > 0) {
      scored.push({ item, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, maxItems)
    .map((s) => s.item);
}

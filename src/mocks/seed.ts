// Dữ liệu mẫu lấy từ prototype (7 bài) — chỉ dùng cho MSW/test, KHÔNG phải dữ liệu thật (FE.md §8.2).
import type { AdminLesson, AdminQuizQuestion, GrammarPattern, JlptLevel, Plan, Skill, VocabularyItem } from '@/types/curriculum';

export const uuid = (n: number) => `00000000-0000-4000-8000-${n.toString().padStart(12, '0')}`;

const skillNames = [
  'Ngữ pháp & So sánh',
  'Động từ thể て',
  'Ngữ pháp & Sắc thái',
  'Ngữ pháp & Văn viết',
  'Ngữ pháp & Kaiwa',
  'Ngữ pháp Thương mại',
  'Ngữ pháp Cao cấp',
];
export const seedSkills: Skill[] = skillNames.map((name, i) => ({ id: uuid(9000 + i), name }));
const skill = (name: string): Skill => seedSkills.find((s) => s.name === name)!;

type V = Omit<VocabularyItem, 'id' | 'position'>;
type G = Omit<GrammarPattern, 'id' | 'position'>;
type Q = Omit<AdminQuizQuestion, 'id'>;

interface RawLesson {
  n: number;
  level: JlptLevel;
  accessTier: 'free' | 'pro';
  skill: string;
  title: string;
  durationMinutes: number;
  description: string;
  vocab: V[];
  grammars: G[];
  quiz: Q;
}

const raw: RawLesson[] = [
  {
    n: 1, level: 'N5', accessTier: 'free', skill: 'Ngữ pháp & So sánh',
    title: 'Bài 12: So sánh hơn với ～より ～のほうが', durationMinutes: 25,
    description: 'Cách đặt câu so sánh giữa hai sự vật, địa điểm hoặc phương tiện di chuyển trong tiếng Nhật.',
    vocab: [
      { kanji: '新幹線', furigana: 'しんかんせん', romaji: 'shinkansen', hanViet: 'TÂN CÁN TUYẾN', meaning: 'Tàu siêu tốc Shinkansen', exampleJp: '新幹線はバスより速いです。', exampleVi: 'Tàu siêu tốc nhanh hơn xe buýt.', tip: 'Tân (mới) + Cán (trục chính) + Tuyến (đường ray).' },
      { kanji: '季節', furigana: 'きせつ', romaji: 'kisetsu', hanViet: 'QUÝ TIẾT', meaning: 'Mùa trong năm', exampleJp: '一年で秋が一番好きです。', exampleVi: 'Trong một năm tôi thích mùa thu nhất.', tip: 'Quý (mùa) + Tiết (thời tiết).' },
    ],
    grammars: [
      { pattern: 'A は B より [Tính từ] です', structure: 'Danh từ 1 + は + Danh từ 2 + より + Tính từ + です', meaning: 'A thì [tính chất] hơn B', nuance: 'Trợ từ より đứng ngay sau đối tượng được đem ra làm mốc so sánh.', exampleJp: '東京は大阪より人が多いです。', exampleVi: 'Tokyo thì đông người hơn Osaka.' },
      { pattern: 'A と B と どちらが [Tính từ] ですか', structure: 'Danh từ 1 + と + Danh từ 2 + と + どちらが + Tính từ + ですか', meaning: 'Giữa A và B thì cái nào [tính chất] hơn?', nuance: 'Câu trả lời thường dùng ～のほうが để nhấn mạnh lựa chọn.', exampleJp: 'サッカーと野球とどちらがおもしろいですか。', exampleVi: 'Giữa bóng đá và bóng chày thì môn nào thú vị hơn?' },
    ],
    quiz: { question: '飛行機は船（　　　）ずっと速いです。', hint: 'Máy bay nhanh hơn tàu thủy nhiều.', options: ['ほど', 'より', 'から', 'まで'], correctIndex: 1, explanation: 'Dùng trợ từ より sau 船 (tàu thủy) để diễn đạt ý "nhanh hơn tàu thủy".' },
  },
  {
    n: 2, level: 'N5', accessTier: 'pro', skill: 'Động từ thể て',
    title: 'Bài 14: Xin phép & Cấm đoán ～てもいいです / ～てはいけません', durationMinutes: 30,
    description: 'Cách chia động từ nhóm I, II, III sang thể て và ứng dụng giao tiếp hàng ngày.',
    vocab: [{ kanji: '写真', furigana: 'しゃしん', romaji: 'shashin', hanViet: 'TẢ CHÂN', meaning: 'Bức ảnh', exampleJp: 'ここで写真を撮ってもいいですか。', exampleVi: 'Tôi chụp ảnh ở đây có được không?', tip: 'Tả (chép lại) + Chân (sự thật).' }],
    grammars: [{ pattern: '～てもいいです / ～てはいけません', structure: 'Động từ thể て + もいいです / はいけません', meaning: 'Được phép làm ~ / Không được phép làm ~', nuance: 'Dùng ～てもいいですか để hỏi xin phép lịch sự trong đời sống.', exampleJp: 'この部屋でタバコを吸ってはいけません。', exampleVi: 'Không được hút thuốc lá trong căn phòng này.' }],
    quiz: { question: '図書館で大きな声で話して（　　　）。', hint: 'Không được nói chuyện lớn tiếng ở thư viện.', options: ['もいいです', 'はいけません', 'います', 'ください'], correctIndex: 1, explanation: 'Dùng ～てはいけません để diễn đạt sự cấm đoán.' },
  },
  {
    n: 3, level: 'N4', accessTier: 'free', skill: 'Ngữ pháp & Sắc thái',
    title: 'Bài 29: Diễn đạt hoàn tất hoặc tiếc nuối ～てしまう', durationMinutes: 30,
    description: 'Phân biệt hai sắc thái quan trọng của ～てしまう: lỡ làm gì đó và làm xong dứt điểm.',
    vocab: [{ kanji: '忘れる', furigana: 'わすれる', romaji: 'wasureru', hanViet: 'VONG', meaning: 'Quên mất', exampleJp: 'パスポートを忘れてしまいました。', exampleVi: 'Tôi lỡ quên mất hộ chiếu rồi.', tip: 'Chữ VONG (亡) ở trên chữ TÂM (心): mất khỏi tâm trí là quên.' }],
    grammars: [{ pattern: 'Động từ thể て + しまう', structure: 'Vて + しまう (Văn nói: ～ちゃう / ～じゃう)', meaning: 'Lỡ làm gì đó (tiếc nuối) / Làm xong hoàn toàn', nuance: 'Trong hội thoại thân mật với bạn bè, người Nhật rút gọn thành ～ちゃった.', exampleJp: '電車の中に傘を忘れてしまいました。', exampleVi: 'Tôi lỡ để quên chiếc ô trên tàu điện mất rồi.' }],
    quiz: { question: '宿題を全部やって（　　　）から、遊びに行きます。', hint: 'Làm xong hết bài tập rồi mới đi chơi.', options: ['おいて', 'あって', 'しまって', 'みて'], correctIndex: 2, explanation: '～てしまう mang nghĩa hoàn thành dứt điểm toàn bộ bài tập.' },
  },
  {
    n: 4, level: 'N3', accessTier: 'free', skill: 'Ngữ pháp & Văn viết',
    title: 'Chuyên đề 12: Động từ trang trọng ～を行う', durationMinutes: 35,
    description: 'Cách dùng ～を行う trong thông báo, hội nghị, báo chí thay cho する thông thường.',
    vocab: [
      { kanji: '経験', furigana: 'けいけん', romaji: 'keiken', hanViet: 'KINH NGHIỆM', meaning: 'Kinh nghiệm, từng trải', exampleJp: '日本での留学経験があります。', exampleVi: 'Tôi có kinh nghiệm du học tại Nhật Bản.', tip: 'Trải qua (KINH) và kiểm chứng thực tế (NGHIỆM).' },
      { kanji: '調査', furigana: 'ちょうさ', romaji: 'chousa', hanViet: 'ĐIỀU TRA', meaning: 'Điều tra, khảo sát', exampleJp: 'アンケート調査を行います。', exampleVi: 'Tiến hành khảo sát bằng bảng hỏi.', tip: 'Điệu/Điều (tìm hiểu) + Tra (kiểm tra).' },
    ],
    grammars: [{ pattern: '～を行う (おこなう)', structure: 'Danh từ (sự kiện, hội nghị, điều tra) + を行う', meaning: 'Tiến hành, tổ chức, thực hiện', nuance: 'Trang trọng hơn so với する, thường dùng trong thông báo công ty, hội nghị, trường học.', exampleJp: '来週、新製品の説明会を行います。', exampleVi: 'Tuần sau, chúng tôi sẽ tổ chức buổi giới thiệu sản phẩm mới.' }],
    quiz: { question: '明日の午後、体育館で入学式が（　　　）予定です。', hint: 'Chiều mai lễ nhập học dự định sẽ được tổ chức tại nhà thi đấu.', options: ['行う', '行わせる', '行われる', '行って'], correctIndex: 2, explanation: 'Chủ ngữ là 入学式 (lễ nhập học) nên dùng thể bị động 行われる (được tổ chức).' },
  },
  {
    n: 5, level: 'N3', accessTier: 'pro', skill: 'Ngữ pháp & Kaiwa',
    title: 'Chuyên đề 14: Phân biệt ～おかげで và ～せいで', durationMinutes: 25,
    description: 'Diễn đạt nguyên nhân tích cực (nhờ có) và nguyên nhân tiêu cực (tại vì) tự nhiên như người bản xứ.',
    vocab: [{ kanji: '合格', furigana: 'ごうかく', romaji: 'goukaku', hanViet: 'HỢP CÁCH', meaning: 'Đỗ đạt, trúng tuyển', exampleJp: '先生のおかげでN3に合格しました。', exampleVi: 'Nhờ có thầy giáo mà tôi đã đỗ N3.', tip: 'Đạt chuẩn (HỢP) quy định (CÁCH).' }],
    grammars: [{ pattern: '～おかげで / ～せいで', structure: 'Thể thông thường + おかげで (tích cực) / せいで (tiêu cực)', meaning: 'Nhờ có ~ / Tại vì ~', nuance: 'Không dùng おかげで cho kết quả xấu (trừ khi nói mỉa mai).', exampleJp: '毎日練習したおかげで、日本語が上手になりました。', exampleVi: 'Nhờ luyện tập mỗi ngày mà tiếng Nhật của tôi đã giỏi lên.' }],
    quiz: { question: '事故の（　　　）、電車が30分も遅れてしまった。', hint: 'Tại vì tai nạn nên tàu điện bị trễ tận 30 phút.', options: ['おかげで', 'ために', 'せいで', 'わりに'], correctIndex: 2, explanation: 'Tàu bị trễ là kết quả tiêu cực, không mong muốn nên dùng せいで.' },
  },
  {
    n: 6, level: 'N2', accessTier: 'free', skill: 'Ngữ pháp Thương mại',
    title: 'Chuyên đề 05: Cấu trúc bất kể phạm vi ～を問わず', durationMinutes: 40,
    description: 'Mẫu câu thường xuyên xuất hiện trong thông báo tuyển dụng, quy định công ty và báo chí N2.',
    vocab: [{ kanji: '年齢', furigana: 'ねんれい', romaji: 'nenrei', hanViet: 'NIÊN LINH', meaning: 'Tuổi tác, độ tuổi', exampleJp: '年齢を問わず応募できます。', exampleVi: 'Có thể ứng tuyển bất kể tuổi tác.', tip: 'Niên (năm) + Linh (tuổi).' }],
    grammars: [{ pattern: '～を問わず (をとわず)', structure: 'Danh từ + を問わず', meaning: 'Bất kể ~, không phân biệt ~', nuance: 'Thường đi với các danh từ chỉ phạm vi như 年齢 (tuổi tác), 性別 (giới tính), 国籍 (quốc tịch), 経験 (kinh nghiệm).', exampleJp: 'この公園は昼夜を問わず、誰でも利用できます。', exampleVi: 'Công viên này bất kể ngày đêm, ai cũng có thể sử dụng.' }],
    quiz: { question: '経験の有無（　　　）、やる気のあるスタッフを募集しています。', hint: 'Chúng tôi đang tuyển nhân viên có nhiệt huyết bất kể có kinh nghiệm hay không.', options: ['に沿って', 'を問わず', 'をはじめ', 'にこたえて'], correctIndex: 1, explanation: 'Cụm cố định 経験の有無を問わず (bất kể có kinh nghiệm hay không) rất phổ biến trong tuyển dụng.' },
  },
  {
    n: 7, level: 'N1', accessTier: 'free', skill: 'Ngữ pháp Cao cấp',
    title: 'Chuyên đề 01: Tình huống bất khả kháng ～を余儀なくされる', durationMinutes: 50,
    description: 'Phân tích văn phong báo chí và học thuật cấp độ N1 diễn tả sự buộc phải chấp nhận.',
    vocab: [{ kanji: '余儀ない', furigana: 'よぎない', romaji: 'yoginai', hanViet: 'DƯ NGHI', meaning: 'Bất đắc dĩ, không còn lựa chọn nào khác', exampleJp: '計画の変更を余儀なくされた。', exampleVi: 'Bị buộc phải thay đổi kế hoạch.', tip: 'Không còn cách giải quyết dự phòng nào khác.' }],
    grammars: [{ pattern: '～を余儀なくされる', structure: 'Danh từ + を余儀なくされる', meaning: 'Buộc phải ~ (do hoàn cảnh khách quan bất khả kháng)', nuance: 'Văn phong trang trọng, dùng trong tin tức kinh tế, thiên tai hoặc nghị luận xã hội.', exampleJp: '台風の影響で、イベントの中止を余儀なくされた。', exampleVi: 'Do ảnh hưởng của bão, sự kiện đã buộc phải hủy bỏ.' }],
    quiz: { question: '資金不足により、その計画は縮小（　　　）。', hint: 'Do thiếu vốn, kế hoạch đó buộc phải thu hẹp quy mô.', options: ['を禁じ得なかった', 'に耐えなかった', 'にとどまらなかった', 'を余儀なくされた'], correctIndex: 3, explanation: 'Danh từ 縮小 + を余儀なくされた diễn tả việc buộc phải thu hẹp vì thiếu kinh phí.' },
  },
];

const NOW = '2026-11-20T00:00:00.000Z';

/** Hàm tạo bản sao mới mỗi lần (mutable db trong MSW). */
export function buildSeedLessons(): AdminLesson[] {
  const bySortOrder: Partial<Record<JlptLevel, number>> = {};
  return raw.map((r) => {
    bySortOrder[r.level] = (bySortOrder[r.level] ?? 0) + 1;
    return {
      id: uuid(100 + r.n),
      level: r.level,
      title: r.title,
      description: r.description,
      skill: skill(r.skill),
      durationMinutes: r.durationMinutes,
      accessTier: r.accessTier,
      sortOrder: bySortOrder[r.level]!,
      vocabCount: r.vocab.length,
      grammarCount: r.grammars.length,
      status: 'published',
      version: 0,
      createdAt: NOW,
      updatedAt: NOW,
      vocab: r.vocab.map((v, i) => ({ ...v, id: uuid(1000 + r.n * 100 + i), position: i })),
      grammars: r.grammars.map((g, i) => ({ ...g, id: uuid(2000 + r.n * 100 + i), position: i })),
      quizzes: [{ ...r.quiz, id: uuid(3000 + r.n * 100) }],
    };
  });
}

export const seedPlans: Plan[] = [
  { id: uuid(500), code: 'free', name: 'Học Thử Miễn Phí', description: 'Trải nghiệm các bài mở đầu mỗi cấp.', priceVnd: 0, periodLabel: '/ trọn đời', durationDays: null, features: [{ text: 'Bài học thử mỗi cấp', included: true }, { text: 'Toàn bộ bài Pro', included: false }], purchasable: false },
  { id: uuid(501), code: 'pro-1m', name: 'Hội Viên Pro 1 Tháng', description: 'Mở khóa toàn bộ bài học.', priceVnd: 149000, periodLabel: '/ tháng', durationDays: 30, badge: 'Phổ biến nhất', features: [{ text: 'Toàn bộ bài Pro N5–N1', included: true }, { text: 'Flashcard không giới hạn', included: true }], purchasable: true },
  { id: uuid(502), code: 'pro-1y', name: 'Combo Chinh Phục N1 (1 Năm)', description: 'Tiết kiệm nhất cho lộ trình dài hạn.', priceVnd: 990000, periodLabel: '/ 12 tháng', durationDays: 365, badge: 'Tiết kiệm 45%', features: [{ text: 'Toàn bộ bài Pro N5–N1', included: true }, { text: 'Ưu tiên nội dung mới', included: true }], purchasable: true },
];

/* =========================================================
 * GIÁO TRÌNH HỌC NÓI & GHÉP CÂU (TỪ CƠ BẢN -> PHỨC TẠP)
 * Dựa trên: PECS (Giai đoạn 1–6), VB-MAPP (Mức 1–3),
 *           và Mã màu ngữ pháp Fitzgerald Key (AAC)
 * ---------------------------------------------------------
 * Mọi mẫu câu đều ghép bằng ID tiếng Anh cố định trong WORD_MAP
 * để tái sử dụng 100% ảnh src/img/<id>.png và âm thanh
 * src/sound/<lang>/<id>.mp3!
 * ========================================================= */

const GRAMMAR_LEVELS = [
  {
    level: 1,
    name: "Mức 1: Từ đơn",
    short: "1 từ",
    pattern: "[Từ gọi tên / Yêu cầu]",
    desc: "PECS GĐ 1–2 / VB-MAPP Mức 1: Gọi tên sự vật quen thuộc và nói từ yêu cầu."
  },
  {
    level: 2,
    name: "Mức 2: Cụm 2 từ",
    short: "2 từ",
    pattern: "[Động từ + Danh từ] hoặc [Chủ ngữ + Động từ]",
    desc: "VB-MAPP Mức 2: Kết hợp 2 từ cơ bản để nêu hành động hoặc mong muốn."
  },
  {
    level: 3,
    name: "Mức 3: Câu 3 từ",
    short: "S–V–O",
    pattern: "[Chủ ngữ] + [Động từ] + [Tân ngữ]",
    desc: "PECS GĐ 5: Hoàn thiện câu giao tiếp đầy đủ Chủ – Vị – Bổ."
  },
  {
    level: 4,
    name: "Mức 4: Câu mở rộng",
    short: "Thêm tính từ",
    pattern: "[S] + [V] + [O] + [Màu / Tính từ / Lễ phép]",
    desc: "PECS GĐ 6 / VB-MAPP Mức 3: Miêu tả màu sắc, cảm xúc và nói lễ phép (ạ)."
  },
  {
    level: 5,
    name: "Mức 5: Câu phức",
    short: "Địa điểm / Liên từ",
    pattern: "[Thời gian/Địa điểm] + [Mệnh đề 1] + [và/vì/nên] + [Mệnh đề 2]",
    desc: "Phát triển ngôn ngữ bậc cao: Nói nơi chốn, lý do, kết quả và nối hai ý."
  },
  {
    level: 6,
    name: "Mức 6: Câu tự do",
    short: "Tự do",
    pattern: "Câu tự nhập",
    desc: "Tự gõ nguyên câu tùy ý kèm hình ảnh và giọng đọc riêng."
  }
];

const SENTENCE_LESSONS = [
  // ===== MỨC 1: TỪ ĐƠN (YÊU CẦU & GỌI TÊN) =====
  { id: "l1_1", level: 1, topic: "do-an",     pattern: "Gọi tên",   words: ["milk"],   tip: "Chỉ vào sữa và nói to: sữa" },
  { id: "l1_2", level: 1, topic: "do-an",     pattern: "Gọi tên",   words: ["water"],  tip: "Khi khát nước, bé nói: nước" },
  { id: "l1_3", level: 1, topic: "trai-cay",  pattern: "Gọi tên",   words: ["apple"],  tip: "Quả táo màu đỏ" },
  { id: "l1_4", level: 1, topic: "gia-dinh",  pattern: "Gọi người", words: ["mother"], tip: "Gọi mẹ ơi" },
  { id: "l1_5", level: 1, topic: "dong-vat",  pattern: "Gọi tên",   words: ["cat"],    tip: "Con mèo kêu meo meo" },
  { id: "l1_6", level: 1, topic: "do-choi",   pattern: "Gọi tên",   words: ["doll"],   tip: "Búp bê của bé" },

  // ===== MỨC 2: CỤM 2 TỪ =====
  { id: "l2_1",  level: 2, topic: "do-an",     pattern: "Động từ + Danh từ", words: ["eat", "rice"],          tip: "Khi đến bữa ăn" },
  { id: "l2_2",  level: 2, topic: "do-an",     pattern: "Động từ + Danh từ", words: ["drink", "milk"],        tip: "Khi bé muốn uống sữa" },
  { id: "l2_3",  level: 2, topic: "do-an",     pattern: "Động từ + Danh từ", words: ["want", "water"],        tip: "Yêu cầu nước uống" },
  { id: "l2_4",  level: 2, topic: "gia-dinh",  pattern: "Chủ ngữ + Động từ", words: ["toddler", "sleep"],     tip: "Chỉ em bé đang ngủ" },
  { id: "l2_5",  level: 2, topic: "dong-vat",  pattern: "Chủ ngữ + Động từ", words: ["bird", "fly"],          tip: "Nhìn chim trên trời" },
  { id: "l2_6",  level: 2, topic: "hanh-dong", pattern: "Động từ + Danh từ", words: ["wash", "hand"],         tip: "Trước khi ăn cơm" },
  { id: "l2_7",  level: 2, topic: "do-choi",   pattern: "Động từ + Danh từ", words: ["play", "ball"],         tip: "Rủ ba mẹ chơi cùng" },
  { id: "l2_8",  level: 2, topic: "gia-dinh",  pattern: "Động từ + Người",   words: ["hug", "mother"],        tip: "Thể hiện tình cảm" },
  { id: "l2_9",  level: 2, topic: "cam-xuc",   pattern: "Chủ ngữ + Tính từ", words: ["self", "happy"],        tip: "Nói cảm xúc của bé" },
  { id: "l2_10", level: 2, topic: "trai-cay",  pattern: "Danh từ + Màu sắc", words: ["apple", "color_red"],   tip: "Mô tả màu quả táo" },

  // ===== MỨC 3: CÂU 3 TỪ =====
  { id: "l3_1",  level: 3, topic: "do-an",      pattern: "Chủ ngữ + Động từ + Danh từ", words: ["self", "want", "milk"],        tip: "Con muốn + đồ vật" },
  { id: "l3_2",  level: 3, topic: "do-an",      pattern: "Chủ ngữ + Động từ + Danh từ", words: ["self", "eat", "rice"],         tip: "Nói việc bé đang làm" },
  { id: "l3_3",  level: 3, topic: "do-an",      pattern: "Chủ ngữ + Động từ + Danh từ", words: ["self", "drink", "water"],      tip: "Nói khi uống nước" },
  { id: "l3_4",  level: 3, topic: "trai-cay",   pattern: "Chủ ngữ + Động từ + Danh từ", words: ["self", "like", "strawberry"],  tip: "Bày tỏ sở thích" },
  { id: "l3_5",  level: 3, topic: "gia-dinh",   pattern: "Chủ ngữ + Động từ + Người",   words: ["self", "love", "mother"],      tip: "Câu yêu thương mỗi ngày" },
  { id: "l3_6",  level: 3, topic: "gia-dinh",   pattern: "Chủ ngữ + Động từ + Danh từ", words: ["mother", "cook", "rice"],      tip: "Kể việc của mẹ" },
  { id: "l3_7",  level: 3, topic: "do-choi",    pattern: "Chủ ngữ + Động từ + Danh từ", words: ["toddler", "play", "doll"],     tip: "Kể hoạt động chơi" },
  { id: "l3_8",  level: 3, topic: "do-choi",    pattern: "Chủ ngữ + Động từ + Danh từ", words: ["self", "read", "book"],        tip: "Hoạt động học tập" },
  { id: "l3_9",  level: 3, topic: "dong-vat",   pattern: "Chủ ngữ + Động từ + Danh từ", words: ["cat", "drink", "milk"],        tip: "Quan sát con vật" },
  { id: "l3_10", level: 3, topic: "trang-phuc", pattern: "Chủ ngữ + Động từ + Danh từ", words: ["toddler", "wear", "dress"],    tip: "Tự phục vụ hằng ngày" },

  // ===== MỨC 4: CÂU MỞ RỘNG (MÀU SẮC, TÍNH TỪ, LỊCH SỰ) =====
  { id: "l4_1", level: 4, topic: "trai-cay",   pattern: "Chủ ngữ + Động từ + Danh từ + Màu sắc + Lịch sự", words: ["self", "want", "apple", "color_red", "polite_end"],     tip: "Yêu cầu lịch sự có màu sắc" },
  { id: "l4_2", level: 4, topic: "do-an",      pattern: "Chủ ngữ + Động từ + Danh từ + Tính từ",           words: ["self", "eat", "cake", "delicious"],                     tip: "Nhận xét món ăn ngon" },
  { id: "l4_3", level: 4, topic: "trang-phuc", pattern: "Chủ ngữ + Động từ + Danh từ + Màu sắc + Tính từ", words: ["toddler", "wear", "dress", "color_pink", "pretty"],     tip: "Miêu tả chiếc váy hồng xinh" },
  { id: "l4_4", level: 4, topic: "cam-xuc",    pattern: "Chủ ngữ + Từ nối + Cảm xúc + Lịch sự",            words: ["self", "very", "happy", "polite_end"],                  tip: "Nhấn mạnh cảm xúc vui" },
  { id: "l4_5", level: 4, topic: "do-choi",    pattern: "Chủ ngữ + Động từ + Danh từ + Kích cỡ",           words: ["self", "hug", "teddy_bear", "big"],                     tip: "Mô tả kích thước to/nhỏ" },
  { id: "l4_6", level: 4, topic: "dong-vat",   pattern: "Chủ ngữ + Từ nối + Động từ + Danh từ",            words: ["rabbit", "is_doing", "eat", "vegetable"],               tip: "Dùng từ 'đang' chỉ hiện tại" },
  { id: "l4_7", level: 4, topic: "gia-dinh",   pattern: "Chủ ngữ + Động từ + Danh từ + Từ nối + Người",    words: ["mother", "give", "water", "for", "self", "polite_end"], tip: "Câu nhờ vả lễ phép" },
  { id: "l4_8", level: 4, topic: "mau-sac",    pattern: "Chủ ngữ + Động từ + Danh từ + Màu sắc",           words: ["self", "have", "balloon", "color_purple"],              tip: "Nói về đồ vật bé có" },

  // ===== MỨC 5: CÂU PHỨC (ĐỊA ĐIỂM, THỜI GIAN, LIÊN TỪ) =====
  { id: "l5_1", level: 5, topic: "trai-cay",  pattern: "Nối với 'và'",
    words: ["self", "like", "orange", "and", "apple"],
    tip: "Ghép hai sở thích bằng từ 'và'" },
  { id: "l5_2", level: 5, topic: "dia-diem",  pattern: "Vị trí 'ở trên'",
    words: ["cat", "is_doing", "sleep", "at", "on", "bed"],
    tip: "Trả lời câu hỏi: Con mèo ở đâu?" },
  { id: "l5_3", level: 5, topic: "dia-diem",  pattern: "Thời gian + Địa điểm",
    words: ["today", "self", "walk", "school", "very", "happy"],
    tip: "Kể lại chuyện đi học hôm nay" },
  { id: "l5_4", level: 5, topic: "do-an",     pattern: "Nguyên nhân 'vì... chưa...'",
    words: ["self", "hungry", "because", "not_yet", "eat", "rice"],
    tip: "Giải thích lý do bằng từ 'vì'" },
  { id: "l5_5", level: 5, topic: "cam-xuc",   pattern: "Nguyên nhân – Kết quả 'nên'",
    words: ["self", "thirsty", "so_therefore", "self", "drink", "water"],
    tip: "Câu phức dùng liên từ 'nên'" },
  { id: "l5_6", level: 5, topic: "gia-dinh",  pattern: "Cộng đồng 'ở... với...'",
    words: ["self", "play", "at", "park", "with", "mother"],
    tip: "Kể hoạt động cùng người thân" },
  { id: "l5_7", level: 5, topic: "hanh-dong", pattern: "Hành động nối tiếp",
    words: ["self", "wash", "hand", "clean", "already", "eat", "rice"],
    tip: "Nói trình tự 2 việc liên tiếp" },
  { id: "l5_8", level: 5, topic: "do-choi",   pattern: "Đối lập 'nhưng'",
    words: ["self", "tired", "but", "self", "very", "happy"],
    tip: "Câu phức diễn đạt hai cảm xúc bằng 'nhưng'" }
];

// Cấu trúc mẫu câu theo loại từ cho modal Tạo mẫu câu
const LESSON_TEMPLATES = {
  2: [
    { key: "v_o", label: "Động từ + Danh từ", slots: [
      { label: "Động từ", type: "verb" },
      { label: "Danh từ", type: "object" }
    ]},
    { key: "s_v", label: "Chủ ngữ + Động từ", slots: [
      { label: "Chủ ngữ", type: "subject" },
      { label: "Động từ", type: "verb" }
    ]},
    { key: "v_s", label: "Động từ + Người", slots: [
      { label: "Động từ", type: "verb" },
      { label: "Người / Chủ ngữ", type: "subject" }
    ]},
    { key: "s_a", label: "Chủ ngữ + Tính từ", slots: [
      { label: "Chủ ngữ", type: "subject" },
      { label: "Đặc điểm / Cảm xúc", type: "adj" }
    ]},
    { key: "o_a", label: "Danh từ + Đặc điểm", slots: [
      { label: "Danh từ", type: "object" },
      { label: "Đặc điểm / Cảm xúc", type: "adj" }
    ]}
  ],
  3: [
    { key: "s_v_o", label: "Chủ ngữ + Động từ + Danh từ", slots: [
      { label: "Chủ ngữ", type: "subject" },
      { label: "Động từ", type: "verb" },
      { label: "Danh từ", type: "object" }
    ]},
    { key: "s_v_s", label: "Chủ ngữ + Động từ + Người", slots: [
      { label: "Chủ ngữ", type: "subject" },
      { label: "Động từ", type: "verb" },
      { label: "Người", type: "subject" }
    ]},
    { key: "s_v_p", label: "Chủ ngữ + Động từ + Địa điểm", slots: [
      { label: "Chủ ngữ", type: "subject" },
      { label: "Động từ", type: "verb" },
      { label: "Ở đâu / Khi nào", type: "place" }
    ]},
    { key: "s_soc_a", label: "Chủ ngữ + Từ nối + Tính từ", slots: [
      { label: "Chủ ngữ", type: "subject" },
      { label: "Từ nối / Lịch sự", type: "social" },
      { label: "Đặc điểm / Cảm xúc", type: "adj" }
    ]}
  ],
  4: [
    { key: "s_v_o_a", label: "Chủ ngữ + Động từ + Danh từ + Tính từ", slots: [
      { label: "Chủ ngữ", type: "subject" },
      { label: "Động từ", type: "verb" },
      { label: "Danh từ", type: "object" },
      { label: "Đặc điểm / Cảm xúc", type: "adj" }
    ]},
    { key: "s_v_o_soc", label: "Chủ ngữ + Động từ + Danh từ + Lịch sự", slots: [
      { label: "Chủ ngữ", type: "subject" },
      { label: "Động từ", type: "verb" },
      { label: "Danh từ", type: "object" },
      { label: "Từ nối / Lịch sự", type: "social" }
    ]},
    { key: "s_soc_v_o", label: "Chủ ngữ + Từ nối + Động từ + Danh từ", slots: [
      { label: "Chủ ngữ", type: "subject" },
      { label: "Từ nối / Lịch sự", type: "social" },
      { label: "Động từ", type: "verb" },
      { label: "Danh từ", type: "object" }
    ]},
    { key: "s_v_o_a_soc", label: "Chủ ngữ + Động từ + Danh từ + Tính từ + Lịch sự", slots: [
      { label: "Chủ ngữ", type: "subject" },
      { label: "Động từ", type: "verb" },
      { label: "Danh từ", type: "object" },
      { label: "Đặc điểm / Cảm xúc", type: "adj" },
      { label: "Từ nối / Lịch sự", type: "social" }
    ]}
  ],
  5: [
    { key: "p_s_v_o", label: "Thời gian / Nơi chốn + Chủ ngữ + Động từ + Danh từ", slots: [
      { label: "Ở đâu / Khi nào", type: "place" },
      { label: "Chủ ngữ", type: "subject" },
      { label: "Động từ", type: "verb" },
      { label: "Danh từ", type: "object" }
    ]},
    { key: "s_v_o_soc_o", label: "Chủ ngữ + Động từ + Danh từ + Từ nối + Danh từ", slots: [
      { label: "Chủ ngữ", type: "subject" },
      { label: "Động từ", type: "verb" },
      { label: "Danh từ 1", type: "object" },
      { label: "Từ nối", type: "social" },
      { label: "Danh từ 2", type: "object" }
    ]},
    { key: "s_v_soc_p", label: "Chủ ngữ + Động từ + Từ nối + Địa điểm", slots: [
      { label: "Chủ ngữ", type: "subject" },
      { label: "Động từ", type: "verb" },
      { label: "Từ nối", type: "social" },
      { label: "Ở đâu / Khi nào", type: "place" }
    ]},
    { key: "s_a_soc_s_v", label: "Chủ ngữ + Tính từ + Từ nối + Chủ ngữ + Động từ", slots: [
      { label: "Chủ ngữ 1", type: "subject" },
      { label: "Đặc điểm / Cảm xúc", type: "adj" },
      { label: "Từ nối", type: "social" },
      { label: "Chủ ngữ 2", type: "subject" },
      { label: "Động từ", type: "verb" }
    ]}
  ]
};

// Helper lấy danh sách object từ từ mảng ID
function getWordsByIds(ids) {
  return ids.map(id => WORD_MAP[id]).filter(Boolean);
}

function getSentenceText(ids) {
  const words = getWordsByIds(ids);
  if (!words.length) return "";
  const joined = words.map(item => item.text).join(" ");
  return joined.charAt(0).toUpperCase() + joined.slice(1) + ".";
}

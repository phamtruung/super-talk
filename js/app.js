/* =========================================================
 * LOGIC ỨNG DỤNG CHÍNH — BÉ TẬP NÓI
 * Vào thẳng app, thanh tab bar đầu trang, icon đơn sắc src/icon,
 * chuẩn âm thanh duy nhất từ src/sound/<id>.mp3
 * ========================================================= */

const STORAGE_KEY = "be_tap_noi_progress_v1";

const state = {
  view: "vocab",
  theme: "girl",
  vocabTopic: "all",
  vocabType: "all",
  vocabStarOnly: false,
  builderTopic: "all",
  builderLevel: 3,
  lessonLevel: 2,
  lessonStarOnly: false,
  quizMode: "vocab",
  quizTopic: "all",
  quizLessonLevel: 0,
  quizStarOnly: false,
  stripWords: ["self", "want", "milk"],
  activeFlashWord: null,
  quizStarted: false,
  quizTarget: null,
  quizOptions: [],
  quizDone: new Set(),
  quizLocked: false,
  stars: 0,
  mastered: new Set(),
  masteredLessons: new Set()
};

function getLessonDisplayText(lesson) {
  if (!lesson) return "";
  if (lesson.customText && lesson.customText.trim()) return lesson.customText.trim();
  return getSentenceText(lesson.words || []);
}

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (typeof data.stars === "number") state.stars = data.stars;
    if (Array.isArray(data.mastered)) state.mastered = new Set(data.mastered);
    if (Array.isArray(data.masteredLessons)) state.masteredLessons = new Set(data.masteredLessons);
    if (data.theme === "girl" || data.theme === "boy") state.theme = data.theme;
  } catch (_) {}
}

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      stars: state.stars,
      mastered: Array.from(state.mastered),
      masteredLessons: Array.from(state.masteredLessons),
      theme: state.theme
    }));
  } catch (_) {}
}

function updateStarUI() {
  const el = document.getElementById("starCount");
  if (el) el.textContent = state.stars;
}

function addStar(amount = 1) {
  state.stars += amount;
  updateStarUI();
  saveProgress();
  spawnConfetti();
}

function spawnConfetti() {
  const emojis = state.theme === "boy"
    ? ["⭐", "💙", "✨", "☁️", "🔷"]
    : ["⭐", "🌸", "💜", "✨", "💗"];
  for (let i = 0; i < 12; i++) {
    const el = document.createElement("span");
    el.className = "confetti-piece";
    el.textContent = emojis[Math.floor(Math.random() * emojis.length)];
    el.style.left = `${Math.random() * 94 + 2}%`;
    el.style.animationDelay = `${Math.random() * 0.25}s`;
    el.style.fontSize = `${1.1 + Math.random() * 0.7}rem`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2100);
  }
}

function applyTheme(themeName) {
  state.theme = themeName;
  document.documentElement.setAttribute("data-theme", themeName);
  const label = document.getElementById("themeNameText");
  if (label) {
    label.textContent = themeName === "girl" ? "Bé gái (Hồng tím)" : "Bé trai (Xanh dương)";
  }
  const btnGirl = document.getElementById("btnThemeGirl");
  const btnBoy = document.getElementById("btnThemeBoy");
  if (btnGirl) btnGirl.classList.toggle("active", themeName === "girl");
  if (btnBoy) btnBoy.classList.toggle("active", themeName === "boy");
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute("content", themeName === "girl" ? "#ec4899" : "#2563eb");
  }
  saveProgress();
}

function updateAudioStatusUI() {
  const dot = document.getElementById("audioDot");
  const txt = document.getElementById("audioStatusText");
  if (!dot || !txt) return;
  if (window.audioEngine.unlocked) {
    dot.classList.add("ready");
  }
  txt.textContent = window.audioEngine.getStatusSummary();
}

/* Hiển thị ô màu trơn / số lớn, hoặc ảnh thật từ src/img/<id>.png (fallback emoji) */
function createWordMediaHTML(word) {
  if (word.color) {
    return `<div class="word-color-tile" style="width:100%;height:100%;border-radius:14px;background:${word.color};" aria-label="${word.text}"></div>`;
  }
  if (word.displayText) {
    return `<div class="word-number-tile" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-size:3rem;font-weight:800;line-height:1;color:#111827;">${word.displayText}</div>`;
  }
  return `
    <img src="${word.img}" alt="${word.text}" loading="lazy"
      onerror="this.style.display='none'; this.nextElementSibling.style.display='block';" />
    <span class="word-emoji" style="display:none;">${word.emoji}</span>
  `;
}

function renderGKLegend() {
  /* Đã gom thành ô chọn Loại từ nằm cạnh Chủ đề */
}

/* Custom dropdown chọn loại từ ngữ pháp (có chấm màu Fitzgerald Key) */
function renderTypeBar(containerId, selectId, activeType, onSelect) {
  const el = document.getElementById(containerId);
  if (!el) return;

  const options = [
    { key: "all", label: "Tất cả", css: "gk-all" },
    ...Object.values(GRAMMAR_TYPES)
  ];
  const current = options.find(t => t.key === activeType) || options[0];

  el.innerHTML = `
    <div class="custom-select" data-select-id="${selectId}">
      <button type="button" class="custom-select-trigger" id="${selectId}" aria-haspopup="listbox" aria-expanded="false">
        <span class="gk-dot ${current.css}" aria-hidden="true"></span>
        <span class="custom-select-label">${current.label}</span>
        <span class="custom-select-chevron" aria-hidden="true"></span>
      </button>
      <div class="custom-select-menu" role="listbox">
        ${options.map(t => `
          <button type="button" role="option" aria-selected="${t.key === activeType}" class="custom-select-option ${t.key === activeType ? "selected" : ""}" data-value="${t.key}">
            <span class="gk-dot ${t.css}" aria-hidden="true"></span>
            <span>${t.label}</span>
          </button>
        `).join("")}
      </div>
    </div>
  `;

  const wrap = el.querySelector(".custom-select");
  const trigger = el.querySelector(".custom-select-trigger");

  trigger.addEventListener("click", e => {
    e.stopPropagation();
    const isOpen = wrap.classList.contains("open");
    document.querySelectorAll(".custom-select.open").forEach(node => {
      node.classList.remove("open");
      const btn = node.querySelector(".custom-select-trigger");
      if (btn) btn.setAttribute("aria-expanded", "false");
    });
    if (!isOpen) {
      wrap.classList.add("open");
      trigger.setAttribute("aria-expanded", "true");
    }
  });

  el.querySelectorAll(".custom-select-option").forEach(opt => {
    opt.addEventListener("click", e => {
      e.stopPropagation();
      const val = opt.dataset.value;
      wrap.classList.remove("open");
      trigger.setAttribute("aria-expanded", "false");
      onSelect(val);
    });
  });
}

/* Gom toàn bộ chủ đề thành 1 custom dropdown hiển thị đầy đủ icon SVG trong menu */
function renderTopicBar(containerId, selectId, activeTopicId, onSelect) {
  const el = document.getElementById(containerId);
  const current = TOPICS.find(t => t.id === activeTopicId) || TOPICS[0];

  el.innerHTML = `
    <div class="custom-select" data-select-id="${selectId}">
      <button type="button" class="custom-select-trigger" id="${selectId}" aria-haspopup="listbox" aria-expanded="false">
        <img src="${current.icon}" alt="" class="topic-select-icon" />
        <span class="custom-select-label">${current.name}</span>
        <span class="custom-select-chevron" aria-hidden="true"></span>
      </button>
      <div class="custom-select-menu" role="listbox">
        ${TOPICS.map(t => `
          <button type="button" role="option" aria-selected="${t.id === activeTopicId}" class="custom-select-option ${t.id === activeTopicId ? "selected" : ""}" data-value="${t.id}">
            <img src="${t.icon}" alt="" class="topic-option-icon" />
            <span>${t.name}</span>
          </button>
        `).join("")}
      </div>
    </div>
  `;

  const wrap = el.querySelector(".custom-select");
  const trigger = el.querySelector(".custom-select-trigger");

  trigger.addEventListener("click", e => {
    e.stopPropagation();
    const isOpen = wrap.classList.contains("open");
    document.querySelectorAll(".custom-select.open").forEach(node => {
      node.classList.remove("open");
      const btn = node.querySelector(".custom-select-trigger");
      if (btn) btn.setAttribute("aria-expanded", "false");
    });
    if (!isOpen) {
      wrap.classList.add("open");
      trigger.setAttribute("aria-expanded", "true");
    }
  });

  el.querySelectorAll(".custom-select-option").forEach(opt => {
    opt.addEventListener("click", e => {
      e.stopPropagation();
      const val = opt.dataset.value;
      const picked = TOPICS.find(t => t.id === val) || TOPICS[0];
      const iconImg = trigger.querySelector(".topic-select-icon");
      const labelSpan = trigger.querySelector(".custom-select-label");
      if (iconImg) iconImg.src = picked.icon;
      if (labelSpan) labelSpan.textContent = picked.name;
      wrap.classList.remove("open");
      trigger.setAttribute("aria-expanded", "false");
      onSelect(val);
    });
  });
}

document.addEventListener("click", () => {
  document.querySelectorAll(".custom-select.open").forEach(node => {
    node.classList.remove("open");
    const btn = node.querySelector(".custom-select-trigger");
    if (btn) btn.setAttribute("aria-expanded", "false");
  });
});

document.addEventListener("keydown", e => {
  if (e.key === "Escape") {
    document.querySelectorAll(".custom-select.open").forEach(node => {
      node.classList.remove("open");
      const btn = node.querySelector(".custom-select-trigger");
      if (btn) btn.setAttribute("aria-expanded", "false");
    });
  }
});

function renderLevelBar(containerId, activeLevel, onSelect) {
  const el = document.getElementById(containerId);
  el.innerHTML = GRAMMAR_LEVELS.map(lv => `
    <button type="button" class="chip level-chip ${lv.level === activeLevel ? "active" : ""}" data-level="${lv.level}">
      <span>${lv.level}.</span> ${lv.name.replace(/^Mức \d+:\s*/, "")}
    </button>
  `).join("");
  el.querySelectorAll(".chip").forEach(btn => {
    btn.addEventListener("click", () => onSelect(Number(btn.dataset.level)));
  });
}

/* ===== 1. CHẾ ĐỘ HỌC TỪ VỰNG ===== */
function renderVocabView() {
  renderTopicBar("vocabTopicBar", "vocabTopicSelect", state.vocabTopic, topicId => {
    state.vocabTopic = topicId;
    renderVocabView();
  });

  renderTypeBar("vocabTypeBar", "vocabTypeSelect", state.vocabType, typeKey => {
    state.vocabType = typeKey;
    renderVocabView();
  });

  const starBtn = document.getElementById("btnVocabStarFilter");
  if (starBtn) {
    starBtn.classList.toggle("active", !!state.vocabStarOnly);
    starBtn.setAttribute("aria-pressed", state.vocabStarOnly ? "true" : "false");
  }

  const grid = document.getElementById("vocabGrid");
  const items = WORD_LIST.filter(w => {
    const matchTopic = state.vocabTopic === "all" || w.topic === state.vocabTopic;
    const matchType = state.vocabType === "all" || w.type === state.vocabType;
    const matchStar = !state.vocabStarOnly || state.mastered.has(w.id);
    return matchTopic && matchType && matchStar;
  });
  const badge = document.getElementById("vocabCountBadge");
  if (badge) badge.textContent = `${items.length}`;

  if (!items.length) {
    grid.innerHTML = `<p class="lesson-empty-hint" style="grid-column: 1 / -1;">${state.vocabStarOnly ? "Chưa có từ nào được đánh dấu sao trong mục này." : "Chưa có từ nào trong mục này."}</p>`;
    return;
  }

  grid.innerHTML = items.map(word => {
    const g = GRAMMAR_TYPES[word.type] || GRAMMAR_TYPES.object;
    const isMastered = state.mastered.has(word.id);
    return `
      <button type="button" class="word-card ${g.css} ${isMastered ? "mastered" : ""}" data-id="${word.id}">
        <div class="word-media">${createWordMediaHTML(word)}</div>
        <span class="word-label">${word.text}</span>
        <span class="word-type-tag">${g.label}</span>
      </button>
    `;
  }).join("");

  grid.querySelectorAll(".word-card").forEach(card => {
    card.addEventListener("click", () => {
      const word = WORD_MAP[card.dataset.id];
      if (!word) return;
      card.classList.add("speaking");
      window.audioEngine.speakWord(word, {
        onEnd: () => {
          card.classList.remove("speaking");
          updateAudioStatusUI();
        }
      });
      openFlashModal(word);
    });
  });
}

function openFlashModal(word) {
  state.activeFlashWord = word;
  const modal = document.getElementById("flashModal");
  const box = document.getElementById("flashCardBox");
  const g = GRAMMAR_TYPES[word.type] || GRAMMAR_TYPES.object;

  box.className = `flash-card ${g.css}`;
  document.getElementById("flashMedia").innerHTML = createWordMediaHTML(word);
  document.getElementById("flashWordText").textContent = word.text;
  document.getElementById("flashHintText").textContent = `${g.label} — ${word.hint}`;
  const btnDel = document.getElementById("btnFlashDelete");
  if (btnDel) btnDel.style.display = "inline-flex";
  const btnEdit = document.getElementById("btnFlashEdit");
  if (btnEdit) btnEdit.style.display = "inline-flex";
  modal.classList.remove("hidden");
}

function closeFlashModal() {
  document.getElementById("flashModal").classList.add("hidden");
  state.activeFlashWord = null;
}

/* ===== 2. CHẾ ĐỘ GHÉP CÂU (PECS STRIP) ===== */
function renderStrip() {
  const slots = document.getElementById("stripSlots");
  const preview = document.getElementById("stripPreviewText");
  const words = getWordsByIds(state.stripWords);

  if (!words.length) {
    slots.innerHTML = `<div class="strip-placeholder">Chạm các thẻ từ bên dưới để ghép thành câu nhé</div>`;
    preview.textContent = "";
    return;
  }

  slots.innerHTML = words.map((word, idx) => {
    const g = GRAMMAR_TYPES[word.type] || GRAMMAR_TYPES.object;
    return `
      <button type="button" class="strip-token ${g.css}" data-idx="${idx}" title="Chạm để bỏ từ này">
        <span>${word.text}</span>
        <span class="token-x">×</span>
      </button>
    `;
  }).join("");

  slots.querySelectorAll(".strip-token").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.idx);
      state.stripWords.splice(idx, 1);
      renderStrip();
    });
  });

  preview.textContent = getSentenceText(state.stripWords);
}

function speakCurrentStrip() {
  const words = getWordsByIds(state.stripWords);
  if (!words.length) return;
  const tokens = document.querySelectorAll("#stripSlots .strip-token");

  window.audioEngine.speakSequence(words, {
    onHighlight: idx => {
      tokens.forEach((t, i) => t.classList.toggle("speaking", i === idx));
    },
    onEnd: () => updateAudioStatusUI()
  });
}

function renderBuilderView() {
  if (!document.getElementById("view-builder")) return;
  renderStrip();

  renderLevelBar("builderLevelBar", state.builderLevel, lv => {
    state.builderLevel = lv;
    renderBuilderView();
  });

  renderTopicBar("builderTopicBar", "builderTopicSelect", state.builderTopic, topicId => {
    state.builderTopic = topicId;
    renderBuilderView();
  });

  const grid = document.getElementById("builderWordGrid");
  const items = state.builderTopic === "all"
    ? WORD_LIST
    : WORD_LIST.filter(w => w.topic === state.builderTopic);
  const badge = document.getElementById("builderCountBadge");
  if (badge) badge.textContent = `${items.length}`;

  grid.innerHTML = items.map(word => {
    const g = GRAMMAR_TYPES[word.type] || GRAMMAR_TYPES.object;
    return `
      <button type="button" class="word-card ${g.css}" data-id="${word.id}">
        <div class="word-media">${createWordMediaHTML(word)}</div>
        <span class="word-label">${word.text}</span>
        <span class="word-type-tag">${g.label}</span>
      </button>
    `;
  }).join("");

  grid.querySelectorAll(".word-card").forEach(card => {
    card.addEventListener("click", () => {
      const word = WORD_MAP[card.dataset.id];
      if (!word) return;
      if (state.stripWords.length < 10) {
        state.stripWords.push(word.id);
        renderStrip();
      }
      card.classList.add("speaking");
      window.audioEngine.speakWord(word, {
        onEnd: () => {
          card.classList.remove("speaking");
          updateAudioStatusUI();
        }
      });
    });
  });
}

/* ===== 2. CHẾ ĐỘ GIÁO TRÌNH MẪU CÂU ===== */
function formatGrammarLevelName(name) {
  return (name || "").replace(/^Mức \d+:\s*/, "");
}

function renderLessonLevelSelect(containerId, selectId, activeLevel, onSelect) {
  const el = document.getElementById(containerId);
  if (!el) return;

  // Bỏ lựa chọn "Từ đơn" (level 1) và bỏ tiền tố "Mức X: "
  const options = GRAMMAR_LEVELS.filter(lv => lv.level >= 2);
  const current = options.find(lv => lv.level === activeLevel) || options[0];

  el.innerHTML = `
    <div class="custom-select" data-select-id="${selectId}">
      <button type="button" class="custom-select-trigger" id="${selectId}" aria-haspopup="listbox" aria-expanded="false">
        <span class="custom-select-label">${formatGrammarLevelName(current.name)}</span>
        <span class="custom-select-chevron" aria-hidden="true"></span>
      </button>
      <div class="custom-select-menu" role="listbox">
        ${options.map(lv => `
          <button type="button" role="option" aria-selected="${lv.level === current.level}" class="custom-select-option ${lv.level === current.level ? "selected" : ""}" data-value="${lv.level}">
            <span>${formatGrammarLevelName(lv.name)}</span>
          </button>
        `).join("")}
      </div>
    </div>
  `;

  const wrap = el.querySelector(".custom-select");
  const trigger = el.querySelector(".custom-select-trigger");

  trigger.addEventListener("click", e => {
    e.stopPropagation();
    const isOpen = wrap.classList.contains("open");
    document.querySelectorAll(".custom-select.open").forEach(node => {
      node.classList.remove("open");
      const btn = node.querySelector(".custom-select-trigger");
      if (btn) btn.setAttribute("aria-expanded", "false");
    });
    if (!isOpen) {
      wrap.classList.add("open");
      trigger.setAttribute("aria-expanded", "true");
    }
  });

  el.querySelectorAll(".custom-select-option").forEach(opt => {
    opt.addEventListener("click", e => {
      e.stopPropagation();
      const val = Number(opt.dataset.value);
      wrap.classList.remove("open");
      trigger.setAttribute("aria-expanded", "false");
      onSelect(val);
    });
  });
}

function buildLessonThumbHTML(lesson, words) {
  const displayText = getLessonDisplayText(lesson);
  if (lesson.img) {
    return `<div class="lesson-thumb-box thumb-single"><img src="${lesson.img}" alt="${displayText}" loading="lazy" /></div>`;
  }
  const shown = words.slice(0, 4);
  const gridCls = shown.length <= 1 ? "thumb-single" : (shown.length === 2 ? "thumb-2" : "thumb-grid");
  return `<div class="lesson-thumb-box ${gridCls}">${shown.map(word => `<div class="lesson-thumb-cell">${createWordMediaHTML(word)}</div>`).join("")}</div>`;
}

function openLessonModal(lesson) {
  state.activeLesson = lesson;
  const modal = document.getElementById("lessonModal");
  if (!modal) return;

  const words = getWordsByIds(lesson.words);
  const displayText = getLessonDisplayText(lesson);
  const mediaEl = document.getElementById("lessonModalMedia");
  if (mediaEl) {
    mediaEl.innerHTML = lesson.img
      ? `<div class="lesson-cover"><img src="${lesson.img}" alt="${displayText}" /></div>`
      : (words.length
        ? `<div class="lesson-visual-strip">${words.map(word => `
          <div class="lesson-visual-item" title="${word.text}">
            <div class="lesson-visual-thumb">${createWordMediaHTML(word)}</div>
          </div>
        `).join("")}</div>`
        : "");
  }
  const textEl = document.getElementById("lessonModalText");
  if (textEl) textEl.textContent = displayText;
  const hintEl = document.getElementById("lessonModalHint");
  if (hintEl) {
    const parts = [lesson.pattern, lesson.tip].filter(Boolean);
    hintEl.textContent = parts.join(" — ");
  }
  modal.classList.remove("hidden");
}

function closeLessonModal() {
  const modal = document.getElementById("lessonModal");
  if (modal) modal.classList.add("hidden");
  state.activeLesson = null;
}

function renderLessonsView() {
  if (state.lessonLevel < 2) state.lessonLevel = 2;

  renderLessonLevelSelect("lessonLevelBar", "lessonLevelSelect", state.lessonLevel, lv => {
    state.lessonLevel = lv;
    renderLessonsView();
  });

  const starBtn = document.getElementById("btnLessonStarFilter");
  if (starBtn) {
    starBtn.classList.toggle("active", !!state.lessonStarOnly);
    starBtn.setAttribute("aria-pressed", state.lessonStarOnly ? "true" : "false");
  }

  const list = document.getElementById("lessonList");
  let lessons = SENTENCE_LESSONS.filter(s => s.level === state.lessonLevel);
  if (state.lessonStarOnly) {
    lessons = lessons.filter(s => state.masteredLessons && state.masteredLessons.has(s.id));
  }
  const badge = document.getElementById("lessonCountBadge");
  if (badge) badge.textContent = `${lessons.length}`;

  if (!lessons.length) {
    list.innerHTML = `<p class="lesson-empty-hint">${state.lessonStarOnly ? "Chưa có mẫu câu nào được đánh dấu sao trong mục này." : "Chưa có mẫu câu nào trong mục này."}</p>`;
    return;
  }

  list.innerHTML = lessons.map(lesson => {
    const words = getWordsByIds(lesson.words);
    const sentenceText = getLessonDisplayText(lesson);
    const thumbHTML = buildLessonThumbHTML(lesson, words);
    const isMastered = state.masteredLessons && state.masteredLessons.has(lesson.id);

    return `
      <button type="button" class="lesson-card lesson-card-row ${isMastered ? "mastered" : ""}" data-lesson="${lesson.id}">
        ${thumbHTML}
        <div class="lesson-row-body">
          <div class="lesson-row-meta">
            ${lesson.pattern ? `<span class="lesson-pattern">${lesson.pattern}</span>` : ""}
            ${lesson.tip ? `<span class="lesson-row-tip">${lesson.tip}</span>` : ""}
          </div>
          <p class="lesson-sentence">${sentenceText}</p>
        </div>
      </button>
    `;
  }).join("");

  list.querySelectorAll(".lesson-card-row").forEach(card => {
    card.addEventListener("click", () => {
      const lesson = SENTENCE_LESSONS.find(s => s.id === card.dataset.lesson);
      if (!lesson) return;
      playLesson(lesson.id);
      openLessonModal(lesson);
    });
  });
}

function playLesson(lessonId) {
  const lesson = SENTENCE_LESSONS.find(s => s.id === lessonId);
  if (!lesson) return;
  const card = document.querySelector(`.lesson-card[data-lesson="${lessonId}"]`);
  const tokens = card ? card.querySelectorAll(".strip-token") : [];

  // Ưu tiên phát âm thanh nguyên câu nếu người dùng đã thêm/ghi âm
  if (lesson.sound) {
    window.audioEngine.speakWord({
      id: `lesson_${lesson.id}`,
      text: getLessonDisplayText(lesson),
      sound: lesson.sound
    }, {
      onEnd: () => updateAudioStatusUI()
    });
    return;
  }

  const words = getWordsByIds(lesson.words);
  if (!words.length) {
    const freeText = getLessonDisplayText(lesson);
    if (freeText) {
      window.audioEngine.speakWord({
        id: `lesson_${lesson.id}`,
        text: freeText
      }, {
        onEnd: () => updateAudioStatusUI()
      });
    }
    return;
  }
  window.audioEngine.speakSequence(words, {
    onHighlight: idx => {
      tokens.forEach((t, i) => t.classList.toggle("speaking", i === idx));
    },
    onEnd: () => updateAudioStatusUI()
  });
}

/* ===== 4. TRÒ CHƠI NGHE & CHỌN ===== */
function getQuizPool() {
  if (state.quizMode === "lessons") {
    let pool = !state.quizLessonLevel
      ? SENTENCE_LESSONS.filter(s => s.level >= 2)
      : SENTENCE_LESSONS.filter(s => s.level === state.quizLessonLevel);
    if (state.quizStarOnly) {
      pool = pool.filter(s => state.masteredLessons && state.masteredLessons.has(s.id));
    }
    return pool;
  }
  let pool = state.quizTopic === "all"
    ? WORD_LIST
    : WORD_LIST.filter(w => w.topic === state.quizTopic);
  if (state.quizStarOnly) {
    pool = pool.filter(w => state.mastered.has(w.id));
  }
  return pool;
}

function updateQuizProgressUI() {
  const starBtn = document.getElementById("btnQuizStarFilter");
  if (starBtn) {
    starBtn.classList.toggle("active", !!state.quizStarOnly);
    starBtn.setAttribute("aria-pressed", state.quizStarOnly ? "true" : "false");
  }
  const pool = getQuizPool();
  const total = pool.length;
  const done = pool.filter(item => state.quizDone.has(item.id)).length;
  const progressEl = document.getElementById("quizProgress");
  if (progressEl) progressEl.textContent = `Đã làm: ${done} / ${total}`;
  const badge = document.getElementById("quizCountBadge");
  if (badge) badge.textContent = `${total}`;
}

function speakQuizItem(item) {
  if (!item) return;
  if (state.quizMode === "lessons") {
    playLesson(item.id);
  } else {
    window.audioEngine.speakWord(item);
  }
}

function buildQuizOptionMediaHTML(item) {
  if (state.quizMode === "lessons") {
    const displayText = getLessonDisplayText(item);
    if (item.img) {
      return `<div class="quiz-lesson-media thumb-single"><div class="quiz-lesson-cell"><img src="${item.img}" alt="${displayText}" loading="lazy" /></div></div>`;
    }
    const words = getWordsByIds(item.words || []).slice(0, 4);
    if (!words.length) {
      return `<div class="quiz-lesson-media thumb-single"><div class="quiz-lesson-cell"><span class="word-emoji">💬</span></div></div>`;
    }
    const gridCls = words.length <= 1 ? "thumb-single" : (words.length === 2 ? "thumb-2" : "thumb-grid");
    return `<div class="quiz-lesson-media ${gridCls}">${words.map(w => `<div class="quiz-lesson-cell">${createWordMediaHTML(w)}</div>`).join("")}</div>`;
  }
  return `<div class="word-media">${createWordMediaHTML(item)}</div>`;
}

function renderQuizCustomSelect(containerId, selectId, options, activeVal, onSelect) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const current = options.find(o => String(o.value) === String(activeVal)) || options[0];

  el.innerHTML = `
    <div class="custom-select" data-select-id="${selectId}">
      <button type="button" class="custom-select-trigger" id="${selectId}" aria-haspopup="listbox" aria-expanded="false">
        <span class="custom-select-label">${current.label}</span>
        <span class="custom-select-chevron" aria-hidden="true"></span>
      </button>
      <div class="custom-select-menu" role="listbox">
        ${options.map(o => `
          <button type="button" role="option" aria-selected="${String(o.value) === String(current.value)}" class="custom-select-option ${String(o.value) === String(current.value) ? "selected" : ""}" data-value="${o.value}">
            <span>${o.label}</span>
          </button>
        `).join("")}
      </div>
    </div>
  `;

  const wrap = el.querySelector(".custom-select");
  const trigger = el.querySelector(".custom-select-trigger");

  trigger.addEventListener("click", e => {
    e.stopPropagation();
    const isOpen = wrap.classList.contains("open");
    document.querySelectorAll(".custom-select.open").forEach(node => {
      node.classList.remove("open");
      const btn = node.querySelector(".custom-select-trigger");
      if (btn) btn.setAttribute("aria-expanded", "false");
    });
    if (!isOpen) {
      wrap.classList.add("open");
      trigger.setAttribute("aria-expanded", "true");
    }
  });

  el.querySelectorAll(".custom-select-option").forEach(opt => {
    opt.addEventListener("click", e => {
      e.stopPropagation();
      const val = opt.dataset.value;
      wrap.classList.remove("open");
      trigger.setAttribute("aria-expanded", "false");
      onSelect(val);
    });
  });
}

function nextQuizQuestion() {
  state.quizLocked = false;
  const pool = getQuizPool();
  const grid = document.getElementById("quizGrid");
  const fb = document.getElementById("quizFeedback");

  if (pool.length < 2) {
    state.quizTarget = null;
    state.quizOptions = [];
    if (grid) grid.innerHTML = "";
    if (fb) {
      fb.textContent = state.quizMode === "lessons"
        ? "Cần ít nhất 2 mẫu câu trong mục này để chơi."
        : "Cần ít nhất 2 từ trong chủ đề này để chơi.";
      fb.className = "quiz-feedback try";
    }
    updateQuizProgressUI();
    return;
  }

  let remaining = pool.filter(item => !state.quizDone.has(item.id));
  if (remaining.length === 0) {
    state.quizDone.clear();
    remaining = pool;
  }

  const target = remaining[Math.floor(Math.random() * remaining.length)];
  const distractors = pool.filter(item => item.id !== target.id).sort(() => Math.random() - 0.5);
  const optionCount = Math.min(4, pool.length);
  const options = [target, ...distractors.slice(0, optionCount - 1)].sort(() => Math.random() - 0.5);

  state.quizTarget = target;
  state.quizOptions = options;

  if (fb) {
    fb.textContent = "";
    fb.className = "quiz-feedback";
  }

  updateQuizProgressUI();
  renderQuizGrid();
  speakQuizItem(state.quizTarget);
}

function renderQuizView() {
  const modeOptions = [
    { value: "vocab", label: "Từ vựng" },
    { value: "lessons", label: "Mẫu câu" }
  ];
  renderQuizCustomSelect("quizModeBar", "quizModeSelect", modeOptions, state.quizMode, mode => {
    if (state.quizMode === mode) return;
    state.quizMode = mode;
    state.quizDone.clear();
    state.quizTarget = null;
    renderQuizView();
    if (state.quizStarted) nextQuizQuestion();
  });

  const topicRow = document.getElementById("quizTopicRow");
  const lessonRow = document.getElementById("quizLessonLevelRow");
  if (state.quizMode === "lessons") {
    if (topicRow) topicRow.style.display = "none";
    if (lessonRow) lessonRow.style.display = "flex";
    const levelOptions = [
      { value: 0, label: "Tất cả mẫu câu" },
      ...GRAMMAR_LEVELS.filter(lv => lv.level >= 2).map(lv => ({
        value: lv.level,
        label: formatGrammarLevelName(lv.name)
      }))
    ];
    renderQuizCustomSelect("quizLessonLevelBar", "quizLessonLevelSelect", levelOptions, state.quizLessonLevel, val => {
      const lv = Number(val);
      if (state.quizLessonLevel === lv) return;
      state.quizLessonLevel = lv;
      state.quizDone.clear();
      state.quizTarget = null;
      updateQuizProgressUI();
      if (state.quizStarted) nextQuizQuestion();
    });
  } else {
    if (topicRow) topicRow.style.display = "flex";
    if (lessonRow) lessonRow.style.display = "none";
    renderTopicBar("quizTopicBar", "quizTopicSelect", state.quizTopic, topicId => {
      if (state.quizTopic === topicId) return;
      state.quizTopic = topicId;
      state.quizDone.clear();
      state.quizTarget = null;
      updateQuizProgressUI();
      if (state.quizStarted) nextQuizQuestion();
    });
  }

  updateQuizProgressUI();

  const startPanel = document.getElementById("quizStartPanel");
  const playPanel = document.getElementById("quizPlayPanel");
  const promptEl = document.getElementById("quizPromptText");
  if (promptEl) {
    promptEl.textContent = state.quizMode === "lessons"
      ? "Bé nghe xem là mẫu câu nào nhé?"
      : "Bé nghe xem là hình nào nhé?";
  }

  if (!state.quizStarted) {
    if (startPanel) startPanel.style.display = "block";
    if (playPanel) playPanel.style.display = "none";
    return;
  }

  if (startPanel) startPanel.style.display = "none";
  if (playPanel) playPanel.style.display = "block";

  if (!state.quizTarget) {
    nextQuizQuestion();
  } else {
    renderQuizGrid();
  }
}

function renderQuizGrid() {
  const grid = document.getElementById("quizGrid");
  if (!grid) return;
  grid.innerHTML = state.quizOptions.map(item => {
    const label = state.quizMode === "lessons" ? getLessonDisplayText(item) : item.text;
    return `
      <button type="button" class="quiz-option" data-id="${item.id}">
        ${buildQuizOptionMediaHTML(item)}
        <span class="word-label">${label}</span>
      </button>
    `;
  }).join("");

  grid.querySelectorAll(".quiz-option").forEach(btn => {
    btn.addEventListener("click", () => {
      if (state.quizLocked || !state.quizTarget) return;
      const pickedId = btn.dataset.id;
      const picked = state.quizOptions.find(item => item.id === pickedId);
      const fb = document.getElementById("quizFeedback");
      if (!picked || !fb) return;

      const label = state.quizMode === "lessons" ? getLessonDisplayText(picked) : picked.text;
      if (picked.id === state.quizTarget.id) {
        state.quizLocked = true;
        state.quizDone.add(picked.id);
        updateQuizProgressUI();

        const pool = getQuizPool();
        const doneCount = pool.filter(item => state.quizDone.has(item.id)).length;
        if (doneCount >= pool.length) {
          fb.textContent = `Hoàn thành hết ${doneCount} / ${pool.length} câu! Giỏi quá!`;
          spawnConfetti();
        } else {
          fb.textContent = `Giỏi quá! Đúng là "${label}"`;
        }
        fb.className = "quiz-feedback good";
        window.audioEngine.playChime("good");
        addStar(1);
        setTimeout(() => nextQuizQuestion(), 1400);
      } else {
        fb.textContent = `Chưa phải "${label}", bé thử lại nhé!`;
        fb.className = "quiz-feedback try";
        window.audioEngine.playChime("try");
      }
    });
  });
}

/* ===== 5. THỐNG KÊ / THÔNG TIN ===== */
function renderGuideStats() {
  updateStarUI();
  const wordCount = WORD_LIST.length;
  const lessonCount = SENTENCE_LESSONS.length;
  const masteredWords = WORD_LIST.filter(w => state.mastered.has(w.id)).length;
  const masteredLessons = SENTENCE_LESSONS.filter(s => state.masteredLessons.has(s.id)).length;

  const wordEl = document.getElementById("statWordCount");
  if (wordEl) wordEl.textContent = wordCount;
  const masteredEl = document.getElementById("statMasteredCount");
  if (masteredEl) masteredEl.textContent = masteredWords;
  const lessonEl = document.getElementById("statLessonCount");
  if (lessonEl) lessonEl.textContent = lessonCount;
  const lessonMasteredEl = document.getElementById("statLessonMasteredCount");
  if (lessonMasteredEl) lessonMasteredEl.textContent = masteredLessons;
}

/* ===== ĐIỀU HƯỚNG ===== */
function switchView(viewName) {
  state.view = viewName;
  document.querySelectorAll(".view").forEach(v => {
    v.classList.toggle("active", v.id === `view-${viewName}`);
  });
  document.querySelectorAll(".nav-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.view === viewName);
  });

  if (viewName === "vocab") renderVocabView();
  if (viewName === "builder") renderBuilderView();
  if (viewName === "lessons") renderLessonsView();
  if (viewName === "quiz") renderQuizView();
  if (viewName === "guide") renderGuideStats();

  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* Tự động mở khóa AudioContext ở lần chạm đầu tiên (không cần màn hình Bắt đầu) */
function bindFirstGestureUnlock() {
  const unlockOnce = async () => {
    await window.audioEngine.unlock();
    updateAudioStatusUI();
  };
  document.addEventListener("pointerdown", unlockOnce, { once: true, passive: true });
  document.addEventListener("touchstart", unlockOnce, { once: true, passive: true });
}

/* ===== KHỞI TẠO ===== */
function initApp() {
  loadProgress();
  applyTheme(state.theme);
  updateStarUI();
  renderGKLegend();
  renderVocabView();
  renderGuideStats();
  bindFirstGestureUnlock();

  // Top navigation
  document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });

  // Lesson detail modal buttons
  const btnLessonSpeak = document.getElementById("btnLessonSpeak");
  if (btnLessonSpeak) {
    btnLessonSpeak.addEventListener("click", () => {
      if (state.activeLesson) playLesson(state.activeLesson.id);
    });
  }
  const btnQuizStarFilter = document.getElementById("btnQuizStarFilter");
  if (btnQuizStarFilter) {
    btnQuizStarFilter.addEventListener("click", () => {
      state.quizStarOnly = !state.quizStarOnly;
      state.quizDone.clear();
      state.quizTarget = null;
      updateQuizProgressUI();
      if (state.quizStarted) nextQuizQuestion();
    });
  }
  const btnVocabStarFilter = document.getElementById("btnVocabStarFilter");
  if (btnVocabStarFilter) {
    btnVocabStarFilter.addEventListener("click", () => {
      state.vocabStarOnly = !state.vocabStarOnly;
      renderVocabView();
    });
  }
  const btnLessonStarFilter = document.getElementById("btnLessonStarFilter");
  if (btnLessonStarFilter) {
    btnLessonStarFilter.addEventListener("click", () => {
      state.lessonStarOnly = !state.lessonStarOnly;
      renderLessonsView();
    });
  }
  const btnLessonMaster = document.getElementById("btnLessonMaster");
  if (btnLessonMaster) {
    btnLessonMaster.addEventListener("click", () => {
      const lesson = state.activeLesson;
      if (!lesson) return;
      const isNew = !state.masteredLessons.has(lesson.id);
      state.masteredLessons.add(lesson.id);
      if (isNew) addStar(1);
      else spawnConfetti();
      saveProgress();
      window.audioEngine.playChime("good");
      renderLessonsView();
      renderGuideStats();
      closeLessonModal();
    });
  }
  const btnLessonEdit = document.getElementById("btnLessonEdit");
  if (btnLessonEdit) {
    btnLessonEdit.addEventListener("click", () => {
      const lesson = state.activeLesson;
      if (!lesson || !state.openEditLesson) return;
      closeLessonModal();
      state.openEditLesson(lesson);
    });
  }
  const btnLessonDelete = document.getElementById("btnLessonDelete");
  if (btnLessonDelete) {
    btnLessonDelete.addEventListener("click", async () => {
      const lesson = state.activeLesson;
      if (!lesson) return;
      if (!confirm(`Xóa mẫu câu "${getLessonDisplayText(lesson)}"?`)) return;
      await window.customWordsStore.deleteLesson(lesson.id);
      closeLessonModal();
      renderLessonsView();
      renderGuideStats();
    });
  }
  const btnLessonClose = document.getElementById("btnLessonClose");
  if (btnLessonClose) btnLessonClose.addEventListener("click", closeLessonModal);
  const lessonModal = document.getElementById("lessonModal");
  if (lessonModal) {
    lessonModal.addEventListener("click", e => {
      if (e.target.id === "lessonModal") closeLessonModal();
    });
  }

  // Flashcard modal buttons
  document.getElementById("btnFlashSpeak").addEventListener("click", () => {
    if (state.activeFlashWord) window.audioEngine.speakWord(state.activeFlashWord);
  });
  document.getElementById("btnFlashMaster").addEventListener("click", () => {
    if (!state.activeFlashWord) return;
    if (!state.mastered.has(state.activeFlashWord.id)) {
      state.mastered.add(state.activeFlashWord.id);
      addStar(1);
    } else {
      spawnConfetti();
    }
    window.audioEngine.playChime("good");
    renderVocabView();
    renderGuideStats();
    closeFlashModal();
  });
  document.getElementById("btnFlashClose").addEventListener("click", closeFlashModal);
  document.getElementById("flashModal").addEventListener("click", e => {
    if (e.target.id === "flashModal") closeFlashModal();
  });

  // Đã bỏ tab Ghép câu

  // Quiz actions
  const btnQuizStart = document.getElementById("btnQuizStart");
  if (btnQuizStart) {
    btnQuizStart.addEventListener("click", async () => {
      await window.audioEngine.unlock();
      state.quizStarted = true;
      renderQuizView();
      nextQuizQuestion();
    });
  }
  document.getElementById("btnQuizRepeat").addEventListener("click", () => {
    if (state.quizTarget) speakQuizItem(state.quizTarget);
  });
  document.getElementById("btnQuizNext").addEventListener("click", nextQuizQuestion);

  // Tự động căn lề trên theo chiều cao thực tế của thanh tab bar cố định (không che nội dung trên điện thoại)
  const syncTopNavOffset = () => {
    const shell = document.querySelector(".top-nav-shell");
    const main = document.querySelector(".app-main");
    const strip = document.querySelector(".sentence-strip-box");
    if (!shell || !main) return;
    const h = Math.ceil(shell.getBoundingClientRect().height);
    main.style.paddingTop = `${h + 10}px`;
    if (strip) strip.style.top = `${h + 8}px`;
  };
  syncTopNavOffset();
  window.addEventListener("resize", syncTopNavOffset);

  // Reset progress (nếu có nút trên giao diện)
  const btnResetProgress = document.getElementById("btnResetProgress");
  if (btnResetProgress) {
    btnResetProgress.addEventListener("click", () => {
      if (confirm("Đặt lại toàn bộ số sao và danh sách từ bé đã đọc được?")) {
        state.stars = 0;
        state.mastered.clear();
        state.masteredLessons.clear();
        updateStarUI();
        saveProgress();
        renderVocabView();
        renderLessonsView();
        renderGuideStats();
      }
    });
  }

  // Sửa / xóa áp dụng cho mọi ô từ
  const btnFlashEdit = document.getElementById("btnFlashEdit");
  if (btnFlashEdit) {
    btnFlashEdit.addEventListener("click", () => {
      const word = state.activeFlashWord;
      if (!word || !state.openEditWord) return;
      closeFlashModal();
      state.openEditWord(word);
    });
  }

  const btnFlashDelete = document.getElementById("btnFlashDelete");
  if (btnFlashDelete) {
    btnFlashDelete.addEventListener("click", async () => {
      const word = state.activeFlashWord;
      if (!word) return;
      if (!confirm(`Xóa từ "${word.text}"?`)) return;
      await window.customWordsStore.deleteWord(word.id);
      state.mastered.delete(word.id);
      state.stripWords = state.stripWords.filter(id => id !== word.id);
      saveProgress();
      closeFlashModal();
      renderVocabView();
      renderBuilderView();
      renderGuideStats();
    });
  }

  // 3 nút quản lý dữ liệu trong tab Hướng dẫn: Khôi phục mặc định / Xuất ZIP / Nhập ZIP
  const dataStatus = document.getElementById("dataStatusText");
  const setDataStatus = msg => {
    if (dataStatus) dataStatus.textContent = msg || "";
  };

  const btnDataReset = document.getElementById("btnDataReset");
  if (btnDataReset) {
    btnDataReset.addEventListener("click", async () => {
      if (!confirm("Khôi phục toàn bộ dữ liệu về mặc định (từ gốc & mẫu câu gốc)? Mọi chỉnh sửa, dữ liệu tự tạo và file đã nhập sẽ bị xóa.")) return;
      btnDataReset.disabled = true;
      setDataStatus("Đang khôi phục mặc định...");
      try {
        await window.customWordsStore.resetAll();
        state.mastered.clear();
        state.stripWords = [];
        state.vocabTopic = "all";
        state.vocabType = "all";
        saveProgress();
        renderVocabView();
        renderLessonsView();
        renderGuideStats();
        setDataStatus(`Đã khôi phục mặc định (${WORD_LIST.length} từ, ${SENTENCE_LESSONS.length} mẫu câu).`);
      } catch (err) {
        setDataStatus(`Lỗi: ${err.message || "Không khôi phục được."}`);
      } finally {
        btnDataReset.disabled = false;
      }
    });
  }

  const btnDataClearAll = document.getElementById("btnDataClearAll");
  if (btnDataClearAll) {
    btnDataClearAll.addEventListener("click", async () => {
      if (!confirm("Cảnh báo: Bạn nên xuất file ZIP sao lưu trước khi xóa.\n\nBạn có chắc chắn muốn XÓA TẤT CẢ từ vựng, mẫu câu, hình ảnh và âm thanh để tự tạo mới từ đầu không?")) return;
      btnDataClearAll.disabled = true;
      const clearStatus = document.getElementById("clearAllStatusText");
      if (clearStatus) clearStatus.textContent = "Đang xóa tất cả dữ liệu...";
      try {
        await window.customWordsStore.clearAll();
        state.mastered.clear();
        state.masteredLessons.clear();
        state.quizDone.clear();
        state.quizTarget = null;
        state.stripWords = [];
        state.vocabTopic = "all";
        state.vocabType = "all";
        state.vocabStarOnly = false;
        state.lessonStarOnly = false;
        state.quizStarOnly = false;
        saveProgress();
        renderVocabView();
        renderLessonsView();
        renderGuideStats();
        if (state.view === "quiz") renderQuizView();
        if (clearStatus) clearStatus.textContent = "Đã xóa tất cả. Bạn có thể tự thêm từ vựng và mẫu câu riêng.";
      } catch (err) {
        if (clearStatus) clearStatus.textContent = `Lỗi: ${err.message || "Không xóa được dữ liệu."}`;
      } finally {
        btnDataClearAll.disabled = false;
      }
    });
  }

  const btnDataExport = document.getElementById("btnDataExport");
  if (btnDataExport) {
    btnDataExport.addEventListener("click", async () => {
      btnDataExport.disabled = true;
      try {
        const res = await window.customWordsStore.exportZip(msg => setDataStatus(msg));
        const mb = (res.sizeBytes / (1024 * 1024)).toFixed(2);
        setDataStatus(`Đã xuất ${res.count} từ & ${res.lessonCount || 0} mẫu câu vào ${res.fileName} (${mb} MB).`);
      } catch (err) {
        setDataStatus(`Lỗi xuất dữ liệu: ${err.message || "Không tạo được file ZIP."}`);
      } finally {
        btnDataExport.disabled = false;
      }
    });
  }

  const btnDataImport = document.getElementById("btnDataImport");
  const inputDataImportZip = document.getElementById("inputDataImportZip");
  if (btnDataImport && inputDataImportZip) {
    btnDataImport.addEventListener("click", () => {
      inputDataImportZip.value = "";
      inputDataImportZip.click();
    });
    inputDataImportZip.addEventListener("change", async () => {
      const file = inputDataImportZip.files && inputDataImportZip.files[0];
      if (!file) return;
      if (!confirm(`Nhập dữ liệu từ "${file.name}" và thay thế TOÀN BỘ dữ liệu hiện tại?`)) return;
      btnDataImport.disabled = true;
      try {
        const res = await window.customWordsStore.importZip(file, msg => setDataStatus(msg));
        state.stripWords = [];
        state.vocabTopic = "all";
        state.vocabType = "all";
        renderVocabView();
        renderLessonsView();
        renderGuideStats();
        const wordCount = typeof res === "number" ? res : res.wordCount;
        const lessonCount = typeof res === "object" ? (res.lessonCount || 0) : 0;
        setDataStatus(`Đã nhập thành công ${wordCount} từ & ${lessonCount} mẫu câu từ ${file.name}.`);
      } catch (err) {
        setDataStatus(`Lỗi nhập dữ liệu: ${err.message || "File ZIP không hợp lệ."}`);
      } finally {
        btnDataImport.disabled = false;
      }
    });
  }

  // Nạp dữ liệu đã lưu (từ vựng + mẫu câu, bao gồm ảnh & âm thanh trong IndexedDB)
  if (window.customWordsStore) {
    Promise.all([
      window.customWordsStore.loadAll(),
      window.customWordsStore.loadAllLessons()
    ]).then(() => {
      renderVocabView();
      renderLessonsView();
      renderGuideStats();
    }).catch(() => {});
  }
  bindAddWordModal();
  bindAddLessonModal();
}

/* ===== MODAL THÊM / SỬA TỪ VỰNG (ẢNH + GIỌNG NÓI + CHỦ ĐỀ + LOẠI TỪ) ===== */
function bindAddWordModal() {
  const modal = document.getElementById("addWordModal");
  const titleEl = document.getElementById("addWordTitle");
  const btnOpen = document.getElementById("btnOpenAddWord");
  const btnCloseTop = document.getElementById("btnAddWordCloseTop");
  const btnCancel = document.getElementById("btnCancelAddWord");
  const form = document.getElementById("addWordForm");
  const topicSel = document.getElementById("newWordTopic");
  const typeSel = document.getElementById("newWordType");
  const imgInput = document.getElementById("newWordImgInput");
  const imgPreview = document.getElementById("newWordImgPreview");
  const audioInput = document.getElementById("newWordAudioInput");
  const btnRecord = document.getElementById("btnRecordAudio");
  const recordStatus = document.getElementById("recordStatus");
  const audioPreview = document.getElementById("newWordAudioPreview");
  const errorBox = document.getElementById("addWordError");
  const btnSave = document.getElementById("btnSaveNewWord");

  if (!modal || !btnOpen || !form) return;

  // Đổ danh sách Chủ đề (bỏ "all") & Loại từ
  topicSel.innerHTML = TOPICS
    .filter(t => t.id !== "all")
    .map(t => `<option value="${t.id}">${t.name}</option>`)
    .join("");

  typeSel.innerHTML = Object.values(GRAMMAR_TYPES)
    .map(g => `<option value="${g.key}">${g.label}</option>`)
    .join("");

  let editingWordId = null;
  let pendingImageFile = null;
  let pendingAudioBlob = null;
  let previewAudioUrl = "";
  let mediaRecorder = null;
  let mediaStream = null;
  let recordChunks = [];

  const stopRecordingTracks = () => {
    if (mediaStream) {
      mediaStream.getTracks().forEach(t => t.stop());
      mediaStream = null;
    }
    mediaRecorder = null;
    btnRecord.classList.remove("recording");
    btnRecord.querySelector("span").textContent = "Ghi âm trực tiếp";
  };

  const resetFormState = () => {
    stopRecordingTracks();
    form.reset();
    editingWordId = null;
    pendingImageFile = null;
    pendingAudioBlob = null;
    if (titleEl) titleEl.textContent = "Thêm từ mới";
    btnSave.title = "Lưu từ mới"; btnSave.setAttribute("aria-label", "Lưu từ mới");
    imgPreview.innerHTML = "<span>Chưa có ảnh</span>";
    if (previewAudioUrl) {
      URL.revokeObjectURL(previewAudioUrl);
      previewAudioUrl = "";
    }
    audioPreview.removeAttribute("src");
    audioPreview.classList.add("hidden");
    recordStatus.textContent = "";
    errorBox.textContent = "";
    errorBox.classList.add("hidden");
  };

  const showError = msg => {
    errorBox.textContent = msg;
    errorBox.classList.remove("hidden");
  };

  const closeModal = () => {
    stopRecordingTracks();
    editingWordId = null;
    modal.classList.add("hidden");
  };

  const openEditWord = word => {
    resetFormState();
    editingWordId = word.id;
    if (titleEl) titleEl.textContent = "Sửa từ";
    btnSave.title = "Lưu thay đổi"; btnSave.setAttribute("aria-label", "Lưu thay đổi");
    document.getElementById("newWordText").value = word.text || "";
    document.getElementById("newWordHint").value = word.hint || "";
    topicSel.value = word.topic || "gia-dinh";
    typeSel.value = word.type || "object";
    if (word.img && !word.color && !word.displayText) {
      imgPreview.innerHTML = `<img src="${word.img}" alt="${word.text}" />`;
    } else if (word.color || word.displayText) {
      imgPreview.innerHTML = `<span>${word.displayText || word.text}</span>`;
    }
    if (word.sound) {
      audioPreview.src = word.sound;
    }
    modal.classList.remove("hidden");
    document.getElementById("newWordText").focus();
  };
  state.openEditWord = openEditWord;

  btnOpen.addEventListener("click", () => {
    resetFormState();
    if (state.vocabTopic && state.vocabTopic !== "all") {
      topicSel.value = state.vocabTopic;
    }
    if (state.vocabType && state.vocabType !== "all") {
      typeSel.value = state.vocabType;
    }
    modal.classList.remove("hidden");
    document.getElementById("newWordText").focus();
  });

  btnCloseTop.addEventListener("click", closeModal);
  btnCancel.addEventListener("click", closeModal);
  const btnPreviewWordAudio = document.getElementById("btnPreviewWordAudio");
  if (btnPreviewWordAudio) {
    btnPreviewWordAudio.addEventListener("click", () => {
      if (audioPreview && audioPreview.getAttribute("src")) {
        audioPreview.currentTime = 0;
        audioPreview.play().catch(() => {});
        return;
      }
      if (editingWordId && WORD_MAP[editingWordId]) {
        window.audioEngine.speakWord(WORD_MAP[editingWordId]);
      }
    });
  }
  modal.addEventListener("click", e => {
    if (e.target === modal) closeModal();
  });

  imgInput.addEventListener("change", () => {
    const file = imgInput.files && imgInput.files[0];
    if (!file) return;
    pendingImageFile = file;
    const url = URL.createObjectURL(file);
    imgPreview.innerHTML = `<img src="${url}" alt="Xem trước" />`;
  });

  audioInput.addEventListener("change", () => {
    const file = audioInput.files && audioInput.files[0];
    if (!file) return;
    pendingAudioBlob = file;
    if (previewAudioUrl) URL.revokeObjectURL(previewAudioUrl);
    previewAudioUrl = URL.createObjectURL(file);
    audioPreview.src = previewAudioUrl;
    audioPreview.classList.remove("hidden");
    recordStatus.textContent = `Đã chọn: ${file.name}`;
  });

  btnRecord.addEventListener("click", async () => {
    if (mediaRecorder && mediaRecorder.state === "recording") {
      mediaRecorder.stop();
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showError("Trình duyệt không hỗ trợ ghi âm trực tiếp — hãy dùng nút Chọn file âm thanh.");
      return;
    }

    try {
      errorBox.classList.add("hidden");
      mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordChunks = [];
      mediaRecorder = new MediaRecorder(mediaStream);

      mediaRecorder.ondataavailable = e => {
        if (e.data && e.data.size > 0) recordChunks.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const mime = mediaRecorder?.mimeType || "audio/webm";
        const blob = new Blob(recordChunks, { type: mime });
        pendingAudioBlob = blob;
        if (previewAudioUrl) URL.revokeObjectURL(previewAudioUrl);
        previewAudioUrl = URL.createObjectURL(blob);
        audioPreview.src = previewAudioUrl;
        audioPreview.classList.remove("hidden");
        recordStatus.textContent = "Đã ghi âm xong! Nhấn phát để nghe thử.";
        stopRecordingTracks();
      };

      mediaRecorder.start();
      btnRecord.classList.add("recording");
      btnRecord.querySelector("span").textContent = "Dừng ghi";
      recordStatus.textContent = "Đang ghi âm... hãy đọc từ rõ ràng rồi nhấn Dừng ghi.";
    } catch (err) {
      stopRecordingTracks();
      showError("Không mở được micro. Hãy cấp quyền micro hoặc chọn file âm thanh có sẵn.");
    }
  });

  form.addEventListener("submit", async e => {
    e.preventDefault();
    errorBox.classList.add("hidden");

    const text = document.getElementById("newWordText").value.trim();
    const hint = document.getElementById("newWordHint").value.trim();
    if (!text) {
      showError("Vui lòng nhập tên từ.");
      return;
    }

    const isEditing = editingWordId !== null;
    btnSave.disabled = true;
    btnSave.title = "Đang lưu..."; btnSave.setAttribute("aria-label", "Đang lưu...");
    try {
      if (isEditing) {
        await window.customWordsStore.updateWord(editingWordId, {
          text,
          hint,
          topic: topicSel.value,
          type: typeSel.value,
          imageFile: pendingImageFile,
          audioBlob: pendingAudioBlob
        });
      } else {
        await window.customWordsStore.saveWord({
          text,
          hint,
          topic: topicSel.value,
          type: typeSel.value,
          imageFile: pendingImageFile,
          audioBlob: pendingAudioBlob
        });
      }
      closeModal();
      renderVocabView();
      renderBuilderView();
      renderGuideStats();
    } catch (err) {
      showError(err.message || "Không lưu được từ.");
    } finally {
      btnSave.disabled = false;
      btnSave.title = isEditing ? "Lưu thay đổi" : "Lưu từ mới"; btnSave.setAttribute("aria-label", isEditing ? "Lưu thay đổi" : "Lưu từ mới");
    }
  });
}

document.addEventListener("DOMContentLoaded", initApp);

/* ===== MODAL TẠO / SỬA MẪU CÂU (CHỌN LOẠI TỪ + ẢNH + GIỌNG NÓI NGUYÊN CÂU) ===== */
function bindAddLessonModal() {
  const modal = document.getElementById("addLessonModal");
  const titleEl = document.getElementById("addLessonTitle");
  const btnOpen = document.getElementById("btnOpenAddLesson");
  const btnCloseTop = document.getElementById("btnAddLessonCloseTop");
  const btnCancel = document.getElementById("btnCancelAddLesson");
  const btnSave = document.getElementById("btnSaveNewLesson");
  const form = document.getElementById("addLessonForm");
  const levelText = document.getElementById("addLessonLevelText");
  const patternSel = document.getElementById("lessonPatternSelect");
  const slotContainer = document.getElementById("lessonSlotPickers");
  const tipInput = document.getElementById("newLessonTip");
  const imgInput = document.getElementById("newLessonImgInput");
  const imgPreview = document.getElementById("newLessonImgPreview");
  const audioInput = document.getElementById("newLessonAudioInput");
  const btnRecord = document.getElementById("btnRecordLessonAudio");
  const recordStatus = document.getElementById("lessonRecordStatus");
  const audioPreview = document.getElementById("newLessonAudioPreview");
  const previewEl = document.getElementById("newLessonPreview");
  const btnPreviewAudio = document.getElementById("btnPreviewLessonAudio");
  const errorBox = document.getElementById("addLessonError");

  if (!modal || !btnOpen || !form || typeof LESSON_TEMPLATES === "undefined") return;

  let editingLessonId = null;
  let editingLessonLevel = 2;
  let pendingImageFile = null;
  let pendingAudioBlob = null;
  let previewAudioUrl = "";
  let mediaRecorder = null;
  let mediaStream = null;
  let recordChunks = [];

  const stopRecordingTracks = () => {
    if (mediaStream) {
      mediaStream.getTracks().forEach(t => t.stop());
      mediaStream = null;
    }
    mediaRecorder = null;
    if (btnRecord) {
      btnRecord.classList.remove("recording");
      const span = btnRecord.querySelector("span");
      if (span) span.textContent = "Ghi âm nguyên câu";
    }
  };

  const resetLessonMediaState = () => {
    stopRecordingTracks();
    pendingImageFile = null;
    pendingAudioBlob = null;
    if (imgInput) imgInput.value = "";
    if (audioInput) audioInput.value = "";
    if (imgPreview) imgPreview.innerHTML = "<span>Chưa có ảnh</span>";
    if (previewAudioUrl) {
      URL.revokeObjectURL(previewAudioUrl);
      previewAudioUrl = "";
    }
    if (audioPreview) {
      audioPreview.removeAttribute("src");
      audioPreview.classList.add("hidden");
    }
    if (recordStatus) recordStatus.textContent = "";
    errorBox.textContent = "";
    errorBox.classList.add("hidden");
  };

  const getSelectedWordIds = () => {
    return Array.from(slotContainer.querySelectorAll("select"))
      .map(sel => sel.value)
      .filter(Boolean);
  };

  const updatePreview = () => {
    const ids = getSelectedWordIds();
    previewEl.textContent = ids.length ? getSentenceText(ids) : "";
  };

  const renderSlotPickers = (presetWordIds = null) => {
    const templates = LESSON_TEMPLATES[editingLessonLevel] || LESSON_TEMPLATES[2] || [];
    const tpl = templates.find(t => t.key === patternSel.value) || templates[0];
    if (!tpl) {
      slotContainer.innerHTML = "";
      updatePreview();
      return;
    }

    slotContainer.innerHTML = tpl.slots.map((slot, idx) => {
      const candidates = WORD_LIST
        .filter(w => w.type === slot.type)
        .slice()
        .sort((a, b) => (a.text || "").localeCompare(b.text || "", "vi"));

      // Nếu từ đang sửa không nằm đúng nhóm loại từ mặc định thì vẫn chèn vào để giữ nguyên
      const presetId = presetWordIds && presetWordIds[idx];
      const extraOpt = (presetId && WORD_MAP[presetId] && !candidates.some(w => w.id === presetId))
        ? `<option value="${presetId}">${WORD_MAP[presetId].text}</option>`
        : "";

      const opts = extraOpt + (candidates.length
        ? candidates.map(w => `<option value="${w.id}">${w.text}</option>`).join("")
        : (extraOpt ? "" : `<option value="">(Chưa có từ loại này)</option>`));

      return `
        <div class="form-field">
          <label for="lessonSlot_${idx}">${idx + 1}. ${slot.label}</label>
          <select id="lessonSlot_${idx}" data-slot-idx="${idx}">${opts}</select>
        </div>
      `;
    }).join("");

    slotContainer.querySelectorAll("select").forEach((sel, idx) => {
      if (presetWordIds && presetWordIds[idx]) {
        sel.value = presetWordIds[idx];
      }
      sel.addEventListener("change", updatePreview);
    });
    updatePreview();
  };

  const populatePatternsForLevel = (level, presetPatternLabel = null, presetWordIds = null, presetCustomText = "") => {
    editingLessonLevel = level;
    const lvInfo = GRAMMAR_LEVELS.find(l => l.level === level) || GRAMMAR_LEVELS[1];
    if (levelText && lvInfo) levelText.textContent = formatGrammarLevelName(lvInfo.name);

    const fField = document.getElementById("freeLessonTextField");
    const fInput = document.getElementById("newLessonFreeText");
    const pField = document.getElementById("lessonPatternField");
    const isFree = level === 6;

    if (fField) fField.style.display = isFree ? "flex" : "none";
    if (pField) pField.style.display = isFree ? "none" : "flex";
    if (slotContainer) slotContainer.style.display = isFree ? "none" : "flex";

    if (isFree) {
      if (fInput) fInput.value = presetCustomText || "";
      previewEl.textContent = presetCustomText || "";
      return;
    }

    const templates = LESSON_TEMPLATES[level] || LESSON_TEMPLATES[2] || [];
    patternSel.innerHTML = templates
      .map(t => `<option value="${t.key}">${t.label}</option>`)
      .join("");

    if (presetPatternLabel) {
      const matched = templates.find(t => t.label === presetPatternLabel);
      if (matched) patternSel.value = matched.key;
    }
    renderSlotPickers(presetWordIds);
  };

  const closeModal = () => {
    stopRecordingTracks();
    editingLessonId = null;
    modal.classList.add("hidden");
  };

  const openEditLesson = lesson => {
    resetLessonMediaState();
    editingLessonId = lesson.id;
    if (titleEl) titleEl.textContent = "Sửa mẫu câu";
    if (btnSave) btnSave.title = "Lưu thay đổi"; btnSave.setAttribute("aria-label", "Lưu thay đổi");
    tipInput.value = lesson.tip || "";
    populatePatternsForLevel(lesson.level || state.lessonLevel, lesson.pattern, lesson.words, lesson.customText || "");

    if (lesson.img && imgPreview) {
      imgPreview.innerHTML = `<img src="${lesson.img}" alt="Ảnh mẫu câu" />`;
    }
    if (lesson.sound && audioPreview) {
      audioPreview.src = lesson.sound;
      audioPreview.classList.remove("hidden");
      if (recordStatus) recordStatus.textContent = "Giữ nguyên giọng nói hiện tại nếu không chọn/ghi âm mới.";
    }
    modal.classList.remove("hidden");
  };
  state.openEditLesson = openEditLesson;

  btnOpen.addEventListener("click", () => {
    resetLessonMediaState();
    editingLessonId = null;
    if (titleEl) titleEl.textContent = "Tạo mẫu câu mới";
    if (btnSave) btnSave.title = "Lưu mẫu câu"; btnSave.setAttribute("aria-label", "Lưu mẫu câu");
    tipInput.value = "";
    populatePatternsForLevel(state.lessonLevel, null, null, "");
    modal.classList.remove("hidden");
  });

  btnCloseTop.addEventListener("click", closeModal);
  btnCancel.addEventListener("click", closeModal);
  modal.addEventListener("click", e => {
    if (e.target === modal) closeModal();
  });

  patternSel.addEventListener("change", () => renderSlotPickers());

  if (imgInput) {
    imgInput.addEventListener("change", () => {
      const file = imgInput.files && imgInput.files[0];
      if (!file) return;
      pendingImageFile = file;
      const url = URL.createObjectURL(file);
      imgPreview.innerHTML = `<img src="${url}" alt="Xem trước" />`;
    });
  }

  if (audioInput) {
    audioInput.addEventListener("change", () => {
      const file = audioInput.files && audioInput.files[0];
      if (!file) return;
      pendingAudioBlob = file;
      if (previewAudioUrl) URL.revokeObjectURL(previewAudioUrl);
      previewAudioUrl = URL.createObjectURL(file);
      audioPreview.src = previewAudioUrl;
      audioPreview.classList.remove("hidden");
      recordStatus.textContent = `Đã chọn: ${file.name}`;
    });
  }

  if (btnRecord) {
    btnRecord.addEventListener("click", async () => {
      if (mediaRecorder && mediaRecorder.state === "recording") {
        mediaRecorder.stop();
        return;
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        errorBox.textContent = "Trình duyệt không hỗ trợ ghi âm trực tiếp — hãy chọn file âm thanh.";
        errorBox.classList.remove("hidden");
        return;
      }
      try {
        errorBox.classList.add("hidden");
        mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        recordChunks = [];
        mediaRecorder = new MediaRecorder(mediaStream);
        mediaRecorder.ondataavailable = e => {
          if (e.data && e.data.size > 0) recordChunks.push(e.data);
        };
        mediaRecorder.onstop = () => {
          const mime = mediaRecorder?.mimeType || "audio/webm";
          const blob = new Blob(recordChunks, { type: mime });
          pendingAudioBlob = blob;
          if (previewAudioUrl) URL.revokeObjectURL(previewAudioUrl);
          previewAudioUrl = URL.createObjectURL(blob);
          audioPreview.src = previewAudioUrl;
          audioPreview.classList.remove("hidden");
          recordStatus.textContent = "Đã ghi âm xong! Nhấn phát để nghe thử.";
          stopRecordingTracks();
        };
        mediaRecorder.start();
        btnRecord.classList.add("recording");
        btnRecord.querySelector("span").textContent = "Dừng ghi";
        recordStatus.textContent = "Đang ghi âm nguyên câu... nhấn Dừng ghi khi xong.";
      } catch (_) {
        stopRecordingTracks();
        errorBox.textContent = "Không mở được micro. Hãy cấp quyền micro hoặc chọn file âm thanh.";
        errorBox.classList.remove("hidden");
      }
    });
  }

  btnPreviewAudio.addEventListener("click", () => {
    if (previewAudioUrl || (editingLessonId && audioPreview && audioPreview.src)) {
      audioPreview.currentTime = 0;
      audioPreview.play().catch(() => {});
      return;
    }
    const words = getWordsByIds(getSelectedWordIds());
    if (words.length) window.audioEngine.speakSequence(words);
  });

  const freeLessonField = document.getElementById("freeLessonTextField");
  const freeLessonInput = document.getElementById("newLessonFreeText");
  const patternField = document.getElementById("lessonPatternField");

  if (freeLessonInput) {
    freeLessonInput.addEventListener("input", () => {
      if (editingLessonLevel === 6) {
        previewEl.textContent = freeLessonInput.value.trim();
      }
    });
  }

  form.addEventListener("submit", async e => {
    e.preventDefault();
    errorBox.classList.add("hidden");

    const isFree = editingLessonLevel === 6;
    const isEditing = editingLessonId !== null;
    let payload;

    if (isFree) {
      const freeText = (freeLessonInput ? freeLessonInput.value : "").trim();
      if (!freeText) {
        errorBox.textContent = "Vui lòng nhập nội dung câu tự do.";
        errorBox.classList.remove("hidden");
        return;
      }
      payload = {
        level: 6,
        topic: "gia-dinh",
        pattern: "Câu tự do",
        words: [],
        customText: freeText,
        tip: tipInput.value.trim(),
        imageFile: pendingImageFile,
        audioBlob: pendingAudioBlob
      };
    } else {
      const ids = getSelectedWordIds();
      const templates = LESSON_TEMPLATES[editingLessonLevel] || LESSON_TEMPLATES[2] || [];
      const tpl = templates.find(t => t.key === patternSel.value) || templates[0];
      if (!tpl || ids.length !== tpl.slots.length) {
        errorBox.textContent = "Vui lòng chọn đầy đủ các từ cho mẫu câu.";
        errorBox.classList.remove("hidden");
        return;
      }
      const firstWord = WORD_MAP[ids[0]];
      payload = {
        level: editingLessonLevel,
        topic: firstWord ? firstWord.topic : "gia-dinh",
        pattern: tpl.label,
        words: ids,
        customText: "",
        tip: tipInput.value.trim(),
        imageFile: pendingImageFile,
        audioBlob: pendingAudioBlob
      };
    }

    btnSave.disabled = true;
    btnSave.title = "Đang lưu..."; btnSave.setAttribute("aria-label", "Đang lưu...");
    try {
      if (isEditing) {
        await window.customWordsStore.updateLesson(editingLessonId, payload);
      } else {
        await window.customWordsStore.saveLesson(payload);
      }
      closeModal();
      renderLessonsView();
      renderGuideStats();
    } catch (err) {
      errorBox.textContent = err.message || "Không lưu được mẫu câu.";
      errorBox.classList.remove("hidden");
    } finally {
      btnSave.disabled = false;
      btnSave.title = isEditing ? "Lưu thay đổi" : "Lưu mẫu câu"; btnSave.setAttribute("aria-label", isEditing ? "Lưu thay đổi" : "Lưu mẫu câu");
    }
  });
}

/* =========================================================
 * QUẢN LÝ TOÀN BỘ DỮ LIỆU TỪ VỰNG (THÊM / SỬA / XÓA / KHÔI PHỤC / XUẤT & NHẬP ZIP)
 * - Áp dụng được cho MỌI ô từ (cả từ mặc định lẫn từ tự tạo).
 * - Siêu dữ liệu: localStorage (sieu_noi_data_state_v2)
 * - Ảnh & giọng nói tùy chỉnh/nhập: IndexedDB (sieu_noi_custom_media_v1)
 * ========================================================= */

(function () {
  const STATE_KEY = "sieu_noi_data_state_v2";
  const LEGACY_META_KEY = "sieu_noi_custom_words_v1";
  const DB_NAME = "sieu_noi_custom_media_v1";
  const DB_VERSION = 1;
  const STORE_NAME = "media";

  // Lưu bản gốc mặc định ngay khi script nạp (trước khi có bất kỳ chỉnh sửa nào)
  const ORIGINAL_WORDS = WORD_LIST.map(w => ({ ...w }));
  const ACTIVE_BLOB_URLS = [];

  function revokeAllBlobUrls() {
    while (ACTIVE_BLOB_URLS.length) {
      try { URL.revokeObjectURL(ACTIVE_BLOB_URLS.pop()); } catch (_) {}
    }
  }

  function trackBlobUrl(blob) {
    const url = URL.createObjectURL(blob);
    ACTIVE_BLOB_URLS.push(url);
    return url;
  }

  function openMediaDB() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("Trình duyệt không hỗ trợ IndexedDB"));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbSet(key, value) {
    const db = await openMediaDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(value, key);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    });
  }

  async function idbGet(key) {
    const db = await openMediaDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => { db.close(); resolve(req.result || null); };
      req.onerror = () => { db.close(); reject(req.error); };
    });
  }

  async function idbDelete(key) {
    const db = await openMediaDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    });
  }

  async function idbClearAll() {
    const db = await openMediaDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    });
  }

  function defaultState() {
    return {
      replaced: false,
      importedWords: [],
      overrides: {},
      deletedIds: [],
      customWords: []
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STATE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          replaced: !!parsed.replaced,
          importedWords: Array.isArray(parsed.importedWords) ? parsed.importedWords : [],
          overrides: parsed.overrides && typeof parsed.overrides === "object" ? parsed.overrides : {},
          deletedIds: Array.isArray(parsed.deletedIds) ? parsed.deletedIds : [],
          customWords: Array.isArray(parsed.customWords) ? parsed.customWords : []
        };
      }
      // Di chuyển dữ liệu từ bản v1 nếu người dùng đã tạo từ trước đó
      const legacyRaw = localStorage.getItem(LEGACY_META_KEY);
      if (legacyRaw) {
        const legacyList = JSON.parse(legacyRaw);
        if (Array.isArray(legacyList) && legacyList.length) {
          const migrated = defaultState();
          migrated.customWords = legacyList;
          saveState(migrated);
          return migrated;
        }
      }
    } catch (_) {}
    return defaultState();
  }

  function saveState(st) {
    localStorage.setItem(STATE_KEY, JSON.stringify(st));
  }

  function createSlugId(text) {
    const clean = (text || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");
    const suffix = Date.now().toString(36).slice(-5);
    return `custom_${clean || "word"}_${suffix}`;
  }

  function extFromMime(mime, fallback) {
    if (!mime) return fallback;
    const m = mime.toLowerCase();
    if (m.includes("webp")) return "webp";
    if (m.includes("png")) return "png";
    if (m.includes("jpeg") || m.includes("jpg")) return "jpg";
    if (m.includes("mpeg") || m.includes("mp3")) return "mp3";
    if (m.includes("wav")) return "wav";
    if (m.includes("ogg")) return "ogg";
    if (m.includes("webm")) return "webm";
    if (m.includes("mp4") || m.includes("m4a")) return "m4a";
    return fallback;
  }

  function mimeFromFilename(name) {
    const ext = (name.split(".").pop() || "").toLowerCase();
    const map = {
      webp: "image/webp",
      png: "image/png",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      gif: "image/gif",
      mp3: "audio/mpeg",
      wav: "audio/wav",
      ogg: "audio/ogg",
      webm: "audio/webm",
      m4a: "audio/mp4",
      mp4: "audio/mp4"
    };
    return map[ext] || "application/octet-stream";
  }

  async function compressImage(file, maxSize = 400, quality = 0.82) {
    if (!file) return null;
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });

    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Không đọc được file ảnh"));
      el.src = dataUrl;
    });

    let w = img.naturalWidth || img.width;
    let h = img.naturalHeight || img.height;
    if (w >= h && w > maxSize) {
      h = Math.max(1, Math.round(h * (maxSize / w)));
      w = maxSize;
    } else if (h > w && h > maxSize) {
      w = Math.max(1, Math.round(w * (maxSize / h)));
      h = maxSize;
    }

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    return new Promise(resolve => {
      canvas.toBlob(
        blob => {
          if (blob) {
            resolve(blob);
          } else {
            canvas.toBlob(fallback => resolve(fallback || file), "image/jpeg", quality);
          }
        },
        "image/webp",
        quality
      );
    });
  }

  function rebuildWordGlobals(list) {
    WORD_LIST.length = 0;
    Object.keys(WORD_MAP).forEach(k => delete WORD_MAP[k]);
    list.forEach(item => {
      WORD_LIST.push(item);
      WORD_MAP[item.id] = item;
    });
  }

  async function applyMediaToWord(wordObj, hasImgOverride, hasAudioOverride) {
    try {
      if (hasImgOverride) {
        const imgBlob = await idbGet(`img:${wordObj.id}`);
        if (imgBlob) wordObj.img = trackBlobUrl(imgBlob);
      }
      if (hasAudioOverride) {
        const audioBlob = await idbGet(`audio:${wordObj.id}`);
        if (audioBlob) wordObj.sound = trackBlobUrl(audioBlob);
      }
    } catch (err) {
      console.warn("Không nạp được media:", wordObj.id, err);
    }
  }

  async function loadAll() {
    revokeAllBlobUrls();
    const st = loadState();
    const deletedSet = new Set(st.deletedIds);
    const finalList = [];

    if (st.replaced) {
      for (const meta of st.importedWords) {
        if (deletedSet.has(meta.id)) continue;
        const ov = st.overrides[meta.id] || {};
        const wordObj = {
          id: meta.id,
          text: ov.text ?? meta.text,
          hint: ov.hint ?? meta.hint ?? meta.text,
          type: ov.type ?? meta.type ?? "object",
          topic: ov.topic ?? meta.topic ?? "gia-dinh",
          emoji: ov.emoji ?? meta.emoji ?? "⭐",
          color: (ov.hasImage || ov.color === null) ? null : (ov.color ?? meta.color ?? null),
          displayText: (ov.hasImage || ov.displayText === null) ? null : (ov.displayText ?? meta.displayText ?? null),
          img: "",
          sound: "",
          isCustom: true,
          imgExt: ov.imgExt || meta.imgExt || "webp",
          audioExt: ov.audioExt || meta.audioExt || "mp3"
        };
        await applyMediaToWord(wordObj, !!(ov.hasImage || meta.hasImage), !!(ov.hasAudio || meta.hasAudio));
        finalList.push(wordObj);
      }
    } else {
      for (const orig of ORIGINAL_WORDS) {
        if (deletedSet.has(orig.id)) continue;
        const ov = st.overrides[orig.id] || {};
        const wordObj = {
          ...orig,
          text: ov.text ?? orig.text,
          hint: ov.hint ?? orig.hint,
          type: ov.type ?? orig.type,
          topic: ov.topic ?? orig.topic,
          color: ov.hasImage ? null : orig.color,
          displayText: ov.hasImage ? null : orig.displayText,
          img: orig.img,
          sound: orig.sound,
          isCustom: false,
          imgExt: ov.imgExt || "webp",
          audioExt: ov.audioExt || "mp3"
        };
        await applyMediaToWord(wordObj, !!ov.hasImage, !!ov.hasAudio);
        finalList.push(wordObj);
      }
    }

    for (const meta of st.customWords) {
      if (deletedSet.has(meta.id)) continue;
      const ov = st.overrides[meta.id] || {};
      const wordObj = {
        id: meta.id,
        text: ov.text ?? meta.text,
        hint: ov.hint ?? meta.hint ?? meta.text,
        type: ov.type ?? meta.type ?? "object",
        topic: ov.topic ?? meta.topic ?? "gia-dinh",
        emoji: meta.emoji || "⭐",
        color: null,
        displayText: null,
        img: "",
        sound: "",
        isCustom: true,
        imgExt: ov.imgExt || meta.imgExt || "webp",
        audioExt: ov.audioExt || meta.audioExt || "mp3"
      };
      await applyMediaToWord(wordObj, !!(ov.hasImage || meta.hasImage), !!(ov.hasAudio || meta.hasAudio));
      finalList.push(wordObj);
    }

    rebuildWordGlobals(finalList);
    if (window.audioEngine && window.audioEngine.bufferCache) {
      window.audioEngine.bufferCache.clear();
    }
    return finalList.length;
  }

  async function saveWord({ text, hint, topic, type, imageFile, audioBlob }) {
    const trimmedText = (text || "").trim();
    if (!trimmedText) throw new Error("Vui lòng nhập tên từ.");

    const id = createSlugId(trimmedText);
    let hasImage = false;
    let hasAudio = false;
    let imgExt = "webp";
    let audioExt = "mp3";

    if (imageFile) {
      const compressed = await compressImage(imageFile);
      if (compressed) {
        await idbSet(`img:${id}`, compressed);
        imgExt = extFromMime(compressed.type, "webp");
        hasImage = true;
      }
    }
    if (audioBlob) {
      await idbSet(`audio:${id}`, audioBlob);
      audioExt = extFromMime(audioBlob.type, "mp3");
      hasAudio = true;
    }

    const st = loadState();
    st.customWords.push({
      id,
      text: trimmedText,
      hint: (hint || "").trim() || trimmedText,
      topic: topic || "gia-dinh",
      type: type || "object",
      hasImage,
      hasAudio,
      imgExt,
      audioExt,
      createdAt: Date.now()
    });
    saveState(st);
    await loadAll();
    return WORD_MAP[id];
  }

  async function updateWord(id, { text, hint, topic, type, imageFile, audioBlob }) {
    const trimmedText = (text || "").trim();
    if (!trimmedText) throw new Error("Vui lòng nhập tên từ.");

    const st = loadState();
    const prev = st.overrides[id] || {};
    const next = {
      ...prev,
      text: trimmedText,
      hint: (hint || "").trim() || trimmedText,
      topic: topic || "gia-dinh",
      type: type || "object"
    };

    if (imageFile) {
      const compressed = await compressImage(imageFile);
      if (compressed) {
        await idbSet(`img:${id}`, compressed);
        next.hasImage = true;
        next.imgExt = extFromMime(compressed.type, "webp");
      }
    }
    if (audioBlob) {
      await idbSet(`audio:${id}`, audioBlob);
      next.hasAudio = true;
      next.audioExt = extFromMime(audioBlob.type, "mp3");
    }

    st.overrides[id] = next;
    saveState(st);

    if (window.audioEngine && window.audioEngine.bufferCache) {
      window.audioEngine.bufferCache.delete(id);
    }
    await loadAll();
    return WORD_MAP[id];
  }

  async function deleteWord(id) {
    const st = loadState();
    st.customWords = st.customWords.filter(item => item.id !== id);
    st.importedWords = st.importedWords.filter(item => item.id !== id);
    delete st.overrides[id];
    if (!st.deletedIds.includes(id)) {
      st.deletedIds.push(id);
    }
    saveState(st);

    try {
      await idbDelete(`img:${id}`);
      await idbDelete(`audio:${id}`);
    } catch (_) {}

    if (window.audioEngine && window.audioEngine.bufferCache) {
      window.audioEngine.bufferCache.delete(id);
    }
    await loadAll();
  }

  /* ===== QUẢN LÝ MẪU CÂU (MẶC ĐỊNH + TỰ TẠO + ẢNH + GIỌNG NÓI NGUYÊN CÂU) ===== */
  const LESSONS_STATE_KEY = "sieu_noi_lessons_state_v2";
  const LEGACY_LESSONS_KEY = "sieu_noi_custom_lessons_v1";
  const ORIGINAL_LESSONS = (typeof SENTENCE_LESSONS !== "undefined")
    ? SENTENCE_LESSONS.map(l => ({ ...l, words: Array.isArray(l.words) ? [...l.words] : [] }))
    : [];
  const LESSON_BLOB_URLS = [];

  function revokeLessonBlobUrls() {
    while (LESSON_BLOB_URLS.length) {
      try { URL.revokeObjectURL(LESSON_BLOB_URLS.pop()); } catch (_) {}
    }
  }

  function trackLessonBlobUrl(blob) {
    const url = URL.createObjectURL(blob);
    LESSON_BLOB_URLS.push(url);
    return url;
  }

  function defaultLessonsState() {
    return {
      replaced: false,
      importedLessons: [],
      overrides: {},
      deletedIds: [],
      customLessons: []
    };
  }

  function loadLessonsState() {
    try {
      const raw = localStorage.getItem(LESSONS_STATE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          replaced: !!parsed.replaced,
          importedLessons: Array.isArray(parsed.importedLessons) ? parsed.importedLessons : [],
          overrides: parsed.overrides && typeof parsed.overrides === "object" ? parsed.overrides : {},
          deletedIds: Array.isArray(parsed.deletedIds) ? parsed.deletedIds : [],
          customLessons: Array.isArray(parsed.customLessons) ? parsed.customLessons : []
        };
      }
      // Di chuyển mẫu câu tự tạo từ bản v1 nếu có
      const legacyRaw = localStorage.getItem(LEGACY_LESSONS_KEY);
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw);
        if (Array.isArray(legacy) && legacy.length) {
          const st = defaultLessonsState();
          st.customLessons = legacy.map(item => ({
            id: item.id,
            level: item.level || 2,
            topic: item.topic || "gia-dinh",
            pattern: item.pattern || "Mẫu câu tự tạo",
            words: Array.isArray(item.words) ? item.words : [],
            tip: item.tip || "",
            hasImage: false,
            hasAudio: false,
            imgExt: "webp",
            audioExt: "mp3"
          }));
          saveLessonsState(st);
          return st;
        }
      }
    } catch (_) {}
    return defaultLessonsState();
  }

  function saveLessonsState(st) {
    localStorage.setItem(LESSONS_STATE_KEY, JSON.stringify(st));
  }

  async function applyLessonMedia(lessonObj, hasImg, hasAudio) {
    try {
      if (hasImg) {
        const imgBlob = await idbGet(`lesson_img:${lessonObj.id}`);
        if (imgBlob) lessonObj.img = trackLessonBlobUrl(imgBlob);
      }
      if (hasAudio) {
        const audBlob = await idbGet(`lesson_audio:${lessonObj.id}`);
        if (audBlob) lessonObj.sound = trackLessonBlobUrl(audBlob);
      }
    } catch (err) {
      console.warn("Không nạp được media mẫu câu:", lessonObj.id, err);
    }
  }

  async function loadAllLessons() {
    if (typeof SENTENCE_LESSONS === "undefined") return 0;
    revokeLessonBlobUrls();
    const st = loadLessonsState();
    const deletedSet = new Set(st.deletedIds);
    const finalList = [];

    const sourceList = st.replaced ? st.importedLessons : ORIGINAL_LESSONS;
    for (const base of sourceList) {
      if (deletedSet.has(base.id)) continue;
      const ov = st.overrides[base.id] || {};
      const item = {
        ...base,
        level: ov.level ?? base.level ?? 2,
        topic: ov.topic ?? base.topic ?? "gia-dinh",
        pattern: ov.pattern ?? base.pattern ?? "",
        words: Array.isArray(ov.words) ? [...ov.words] : (Array.isArray(base.words) ? [...base.words] : []),
        customText: ov.customText ?? base.customText ?? "",
        tip: ov.tip ?? base.tip ?? "",
        img: "",
        sound: "",
        isCustom: !!base.isCustom,
        imgExt: ov.imgExt || base.imgExt || "webp",
        audioExt: ov.audioExt || base.audioExt || "mp3"
      };
      await applyLessonMedia(item, !!(ov.hasImage || base.hasImage), !!(ov.hasAudio || base.hasAudio));
      finalList.push(item);
    }

    for (const meta of st.customLessons) {
      if (deletedSet.has(meta.id)) continue;
      const ov = st.overrides[meta.id] || {};
      const item = {
        id: meta.id,
        level: ov.level ?? meta.level ?? 2,
        topic: ov.topic ?? meta.topic ?? "gia-dinh",
        pattern: ov.pattern ?? meta.pattern ?? "Mẫu câu tự tạo",
        words: Array.isArray(ov.words) ? [...ov.words] : (Array.isArray(meta.words) ? [...meta.words] : []),
        customText: ov.customText ?? meta.customText ?? "",
        tip: ov.tip ?? meta.tip ?? "",
        img: "",
        sound: "",
        isCustom: true,
        imgExt: ov.imgExt || meta.imgExt || "webp",
        audioExt: ov.audioExt || meta.audioExt || "mp3"
      };
      await applyLessonMedia(item, !!(ov.hasImage || meta.hasImage), !!(ov.hasAudio || meta.hasAudio));
      finalList.push(item);
    }

    SENTENCE_LESSONS.length = 0;
    finalList.forEach(item => SENTENCE_LESSONS.push(item));
    return finalList.length;
  }

  async function saveLesson({ level, topic, pattern, words, customText, tip, imageFile, audioBlob }) {
    const id = `custom_l${level || 2}_${Date.now().toString(36)}`;
    let hasImage = false;
    let hasAudio = false;
    let imgExt = "webp";
    let audioExt = "mp3";

    if (imageFile) {
      const compressed = await compressImage(imageFile, 600, 0.82);
      if (compressed) {
        await idbSet(`lesson_img:${id}`, compressed);
        imgExt = extFromMime(compressed.type, "webp");
        hasImage = true;
      }
    }
    if (audioBlob) {
      await idbSet(`lesson_audio:${id}`, audioBlob);
      audioExt = extFromMime(audioBlob.type, "mp3");
      hasAudio = true;
    }

    const st = loadLessonsState();
    st.customLessons.push({
      id,
      level: Number(level) || 2,
      topic: topic || "gia-dinh",
      pattern: pattern || "Mẫu câu tự tạo",
      words: Array.isArray(words) ? words : [],
      customText: (customText || "").trim(),
      tip: (tip || "").trim(),
      hasImage,
      hasAudio,
      imgExt,
      audioExt
    });
    saveLessonsState(st);
    await loadAllLessons();
    return SENTENCE_LESSONS.find(s => s.id === id);
  }

  async function updateLesson(id, { level, topic, pattern, words, customText, tip, imageFile, audioBlob }) {
    const st = loadLessonsState();
    const prev = st.overrides[id] || {};
    const next = {
      ...prev,
      level: Number(level) || prev.level || 2,
      topic: topic || prev.topic || "gia-dinh",
      pattern: pattern || prev.pattern || "",
      words: Array.isArray(words) ? words : prev.words,
      customText: typeof customText === "string" ? customText.trim() : (prev.customText || ""),
      tip: typeof tip === "string" ? tip.trim() : (prev.tip || "")
    };

    if (imageFile) {
      const compressed = await compressImage(imageFile, 600, 0.82);
      if (compressed) {
        await idbSet(`lesson_img:${id}`, compressed);
        next.hasImage = true;
        next.imgExt = extFromMime(compressed.type, "webp");
      }
    }
    if (audioBlob) {
      await idbSet(`lesson_audio:${id}`, audioBlob);
      next.hasAudio = true;
      next.audioExt = extFromMime(audioBlob.type, "mp3");
    }

    st.overrides[id] = next;
    saveLessonsState(st);

    if (window.audioEngine && window.audioEngine.bufferCache) {
      window.audioEngine.bufferCache.delete(`lesson_${id}`);
    }
    await loadAllLessons();
    return SENTENCE_LESSONS.find(s => s.id === id);
  }

  async function deleteLesson(id) {
    const st = loadLessonsState();
    st.customLessons = st.customLessons.filter(item => item.id !== id);
    st.importedLessons = st.importedLessons.filter(item => item.id !== id);
    delete st.overrides[id];
    if (!st.deletedIds.includes(id)) st.deletedIds.push(id);
    saveLessonsState(st);

    try {
      await idbDelete(`lesson_img:${id}`);
      await idbDelete(`lesson_audio:${id}`);
    } catch (_) {}

    if (window.audioEngine && window.audioEngine.bufferCache) {
      window.audioEngine.bufferCache.delete(`lesson_${id}`);
    }
    await loadAllLessons();
  }

  async function resetAll() {
    localStorage.removeItem(STATE_KEY);
    localStorage.removeItem(LEGACY_META_KEY);
    localStorage.removeItem(LESSONS_STATE_KEY);
    localStorage.removeItem(LEGACY_LESSONS_KEY);
    try { await idbClearAll(); } catch (_) {}
    await loadAll();
    await loadAllLessons();
  }

  async function clearAll() {
    localStorage.removeItem(LEGACY_META_KEY);
    localStorage.removeItem(LEGACY_LESSONS_KEY);
    try { await idbClearAll(); } catch (_) {}

    const nextState = defaultState();
    nextState.replaced = true;
    nextState.importedWords = [];
    saveState(nextState);

    const nextLessonsState = defaultLessonsState();
    nextLessonsState.replaced = true;
    nextLessonsState.importedLessons = [];
    saveLessonsState(nextLessonsState);

    await loadAll();
    await loadAllLessons();
  }

  async function fetchBinaryOrNull(url) {
    if (!url) return null;
    try {
      const res = await fetch(url, { cache: "no-cache" });
      if (!res.ok) return null;
      return new Blob([await res.arrayBuffer()], {
        type: res.headers.get("content-type") || mimeFromFilename(url)
      });
    } catch (_) {
      return null;
    }
  }

  async function exportZip(onProgress) {
    if (!window.ZipUtils) throw new Error("Thiếu module ZipUtils.");

    const entries = [];
    const manifestWords = [];
    const total = WORD_LIST.length;

    for (let i = 0; i < total; i++) {
      const w = WORD_LIST[i];
      if (onProgress) onProgress(`Đang đóng gói từ ${i + 1}/${total}: ${w.text}...`);

      let imgFile = null;
      let soundFile = null;

      let imgBlob = null;
      try { imgBlob = await idbGet(`img:${w.id}`); } catch (_) {}
      if (!imgBlob && !w.color && !w.displayText && w.img) {
        imgBlob = await fetchBinaryOrNull(w.img);
      }
      if (imgBlob) {
        const ext = extFromMime(imgBlob.type, w.imgExt || "webp");
        imgFile = `img/${w.id}.${ext}`;
        entries.push({ name: imgFile, data: new Uint8Array(await imgBlob.arrayBuffer()) });
      }

      let audioBlob = null;
      try { audioBlob = await idbGet(`audio:${w.id}`); } catch (_) {}
      if (!audioBlob && w.sound) {
        audioBlob = await fetchBinaryOrNull(w.sound);
      }
      if (audioBlob) {
        const ext = extFromMime(audioBlob.type, w.audioExt || "mp3");
        soundFile = `sound/${w.id}.${ext}`;
        entries.push({ name: soundFile, data: new Uint8Array(await audioBlob.arrayBuffer()) });
      }

      manifestWords.push({
        id: w.id,
        text: w.text,
        hint: w.hint || w.text,
        topic: w.topic,
        type: w.type,
        emoji: w.emoji || "⭐",
        color: w.color || null,
        displayText: w.displayText || null,
        imgFile,
        soundFile
      });
    }

    // Đóng gói toàn bộ mẫu câu (cả mặc định lẫn tự tạo) kèm hình ảnh & âm thanh nguyên câu
    const manifestLessons = [];
    const lessonsArr = (typeof SENTENCE_LESSONS !== "undefined") ? SENTENCE_LESSONS : [];
    for (let i = 0; i < lessonsArr.length; i++) {
      const l = lessonsArr[i];
      if (onProgress) onProgress(`Đang đóng gói mẫu câu ${i + 1}/${lessonsArr.length}...`);

      let imgFile = null;
      let soundFile = null;

      let imgBlob = null;
      try { imgBlob = await idbGet(`lesson_img:${l.id}`); } catch (_) {}
      if (imgBlob) {
        const ext = extFromMime(imgBlob.type, l.imgExt || "webp");
        imgFile = `lesson_img/${l.id}.${ext}`;
        entries.push({ name: imgFile, data: new Uint8Array(await imgBlob.arrayBuffer()) });
      }

      let audioBlob = null;
      try { audioBlob = await idbGet(`lesson_audio:${l.id}`); } catch (_) {}
      if (audioBlob) {
        const ext = extFromMime(audioBlob.type, l.audioExt || "mp3");
        soundFile = `lesson_sound/${l.id}.${ext}`;
        entries.push({ name: soundFile, data: new Uint8Array(await audioBlob.arrayBuffer()) });
      }

      manifestLessons.push({
        id: l.id,
        level: l.level,
        topic: l.topic || "gia-dinh",
        pattern: l.pattern || "",
        words: Array.isArray(l.words) ? l.words : [],
        customText: l.customText || "",
        tip: l.tip || "",
        isCustom: !!l.isCustom,
        imgFile,
        soundFile
      });
    }

    const manifest = {
      app: "SieuNoi",
      version: 2,
      exportedAt: new Date().toISOString(),
      count: manifestWords.length,
      lessonCount: manifestLessons.length,
      words: manifestWords
    };
    entries.unshift({
      name: "words.json",
      data: JSON.stringify(manifest, null, 2)
    });
    entries.push({
      name: "lessons.json",
      data: JSON.stringify({ version: 1, count: manifestLessons.length, lessons: manifestLessons }, null, 2)
    });

    if (onProgress) onProgress("Đang tạo file ZIP...");
    const zipBlob = window.ZipUtils.createZip(entries);
    const stamp = new Date().toISOString().slice(0, 10);
    const fileName = `sieu_noi_du_lieu_${stamp}.zip`;

    const a = document.createElement("a");
    const dlUrl = URL.createObjectURL(zipBlob);
    a.href = dlUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(dlUrl), 3000);

    return { fileName, count: manifestWords.length, lessonCount: manifestLessons.length, sizeBytes: zipBlob.size };
  }

  async function importZip(file, onProgress) {
    if (!window.ZipUtils) throw new Error("Thiếu module ZipUtils.");
    if (!file) throw new Error("Chưa chọn file ZIP.");

    if (onProgress) onProgress("Đang đọc file ZIP...");
    const zipMap = await window.ZipUtils.readZip(await file.arrayBuffer());

    const jsonBytes = zipMap.get("words.json");
    if (!jsonBytes) {
      throw new Error("File ZIP không có file words.json hợp lệ.");
    }
    const manifest = JSON.parse(new TextDecoder("utf-8").decode(jsonBytes));
    const words = Array.isArray(manifest) ? manifest : manifest.words;
    if (!Array.isArray(words) || !words.length) {
      throw new Error("Danh sách từ trong words.json bị trống.");
    }

    if (onProgress) onProgress("Đang dọn dữ liệu cũ...");
    try { await idbClearAll(); } catch (_) {}

    const importedWords = [];
    for (let i = 0; i < words.length; i++) {
      const m = words[i];
      if (!m || !m.id || !m.text) continue;
      if (onProgress) onProgress(`Đang nhập từ ${i + 1}/${words.length}: ${m.text}...`);

      let hasImage = false;
      let hasAudio = false;
      let imgExt = "webp";
      let audioExt = "mp3";

      if (m.imgFile && zipMap.has(m.imgFile)) {
        const imgBytes = zipMap.get(m.imgFile);
        const imgMime = mimeFromFilename(m.imgFile);
        imgExt = (m.imgFile.split(".").pop() || "webp").toLowerCase();
        await idbSet(`img:${m.id}`, new Blob([imgBytes], { type: imgMime }));
        hasImage = true;
      }

      if (m.soundFile && zipMap.has(m.soundFile)) {
        const audBytes = zipMap.get(m.soundFile);
        const audMime = mimeFromFilename(m.soundFile);
        audioExt = (m.soundFile.split(".").pop() || "mp3").toLowerCase();
        await idbSet(`audio:${m.id}`, new Blob([audBytes], { type: audMime }));
        hasAudio = true;
      }

      importedWords.push({
        id: m.id,
        text: m.text,
        hint: m.hint || m.text,
        topic: m.topic || "gia-dinh",
        type: m.type || "object",
        emoji: m.emoji || "⭐",
        color: m.color || null,
        displayText: m.displayText || null,
        hasImage,
        hasAudio,
        imgExt,
        audioExt
      });
    }

    const nextState = defaultState();
    nextState.replaced = true;
    nextState.importedWords = importedWords;
    saveState(nextState);
    localStorage.removeItem(LEGACY_META_KEY);

    // Nhập mẫu câu kèm hình ảnh & âm thanh nguyên câu (nếu file ZIP có lessons.json)
    let importedLessonCount = 0;
    const lessonsJsonBytes = zipMap.get("lessons.json");
    if (lessonsJsonBytes) {
      const lManifest = JSON.parse(new TextDecoder("utf-8").decode(lessonsJsonBytes));
      const lessons = Array.isArray(lManifest) ? lManifest : lManifest.lessons;
      if (Array.isArray(lessons)) {
        const importedLessons = [];
        for (let i = 0; i < lessons.length; i++) {
          const l = lessons[i];
          if (!l || !l.id || !Array.isArray(l.words)) continue;
          if (onProgress) onProgress(`Đang nhập mẫu câu ${i + 1}/${lessons.length}...`);

          let hasImage = false;
          let hasAudio = false;
          let imgExt = "webp";
          let audioExt = "mp3";

          if (l.imgFile && zipMap.has(l.imgFile)) {
            const imgBytes = zipMap.get(l.imgFile);
            const imgMime = mimeFromFilename(l.imgFile);
            imgExt = (l.imgFile.split(".").pop() || "webp").toLowerCase();
            await idbSet(`lesson_img:${l.id}`, new Blob([imgBytes], { type: imgMime }));
            hasImage = true;
          }

          if (l.soundFile && zipMap.has(l.soundFile)) {
            const audBytes = zipMap.get(l.soundFile);
            const audMime = mimeFromFilename(l.soundFile);
            audioExt = (l.soundFile.split(".").pop() || "mp3").toLowerCase();
            await idbSet(`lesson_audio:${l.id}`, new Blob([audBytes], { type: audMime }));
            hasAudio = true;
          }

          importedLessons.push({
            id: l.id,
            level: Number(l.level) || 2,
            topic: l.topic || "gia-dinh",
            pattern: l.pattern || "",
            words: Array.isArray(l.words) ? l.words : [],
            customText: l.customText || "",
            tip: l.tip || "",
            isCustom: !!l.isCustom,
            hasImage,
            hasAudio,
            imgExt,
            audioExt
          });
        }

        const nextLessonsState = defaultLessonsState();
        nextLessonsState.replaced = true;
        nextLessonsState.importedLessons = importedLessons;
        saveLessonsState(nextLessonsState);
        localStorage.removeItem(LEGACY_LESSONS_KEY);
        importedLessonCount = importedLessons.length;
      }
    }

    await loadAll();
    await loadAllLessons();
    return { wordCount: importedWords.length, lessonCount: importedLessonCount };
  }

  window.customWordsStore = {
    loadAll,
    loadAllLessons,
    saveWord,
    updateWord,
    deleteWord,
    saveLesson,
    updateLesson,
    deleteLesson,
    resetAll,
    clearAll,
    exportZip,
    importZip,
    compressImage
  };
})();

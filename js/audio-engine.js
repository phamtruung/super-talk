/* =========================================================
 * BỘ MÁY ÂM THANH CHUẨN DUY NHẤT: src/sound/<id>.mp3
 * ---------------------------------------------------------
 * KHÔNG sử dụng speechSynthesis (TTS trình duyệt).
 * Mọi từ đơn và câu ghép đều phát trực tiếp từ file MP3 trong src/sound/.
 *
 * Cơ chế phát 1 chuẩn duy nhất tương thích mọi trình duyệt:
 *   1) Khi chạy qua HTTP / HTTPS (web tĩnh, localhost, iPhone Safari):
 *      -> Dùng Web Audio API (AudioContext + decodeAudioData + lên lịch
 *         source.start(cursorTime)) để ghép nối liền mạch 100%, KHÔNG BỊ
 *         NGẮT sau 1–2 từ trên iPhone Safari.
 *   2) Khi mở trực tiếp file:// trên PC (Firefox, Chrome, Edge):
 *      -> Trình duyệt chặn fetch() trên file:// nên tự dùng thẻ Audio
 *         duy nhất (<audio src="src/sound/<id>.mp3">) phát nối tiếp
 *         đúng các file MP3 đó trong src/sound/.
 * ========================================================= */

class KidsAudioEngine {
  constructor() {
    this.ctx = null;
    this.unlocked = false;
    this.speed = 1.0; // 0.78 (chậm), 1.0 (vừa), 1.15 (nhanh)
    this.bufferCache = new Map(); // wordId -> AudioBuffer | null
    this.activeSources = [];
    this.highlightTimers = [];
    this.isSpeaking = false;
    this.isFileProtocol = window.location.protocol === "file:";
    this.lastStatus = "";
    this.missingFiles = new Set();

    // Một phần tử Audio duy nhất tái sử dụng cho chế độ file:// trên Firefox/Chrome PC
    this._player = new Audio();
    this._player.preload = "auto";
    this._playToken = 0;
  }

  /**
   * Mở khóa AudioContext & HTMLAudioElement khi bé chạm màn hình (bắt buộc cho iPhone Safari).
   */
  async unlock() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        if (!this.ctx) {
          this.ctx = new AudioCtx();
        }
        if (this.ctx.state === "suspended") {
          await this.ctx.resume();
        }
        // Mẫu im lặng cực ngắn để đánh thức phần cứng âm thanh trên iOS
        const silent = this.ctx.createBuffer(1, 1, 22050);
        const src = this.ctx.createBufferSource();
        src.buffer = silent;
        src.connect(this.ctx.destination);
        src.start(0);
      }
      this.unlocked = true;
      return true;
    } catch (err) {
      console.warn("Audio unlock warning:", err);
      this.unlocked = true;
      return false;
    }
  }

  setSpeed(rate) {
    this.speed = rate;
  }

  stopAll() {
    this._playToken += 1;

    this.activeSources.forEach(s => {
      try { s.stop(); } catch (_) {}
    });
    this.activeSources = [];

    this.highlightTimers.forEach(t => clearTimeout(t));
    this.highlightTimers = [];

    try {
      this._player.onended = null;
      this._player.onerror = null;
      this._player.pause();
      this._player.currentTime = 0;
    } catch (_) {}

    this.isSpeaking = false;
  }

  /**
   * Nạp file src/sound/<id>.mp3 vào AudioBuffer (chỉ dùng trên HTTP/HTTPS).
   */
  async loadWordBuffer(word) {
    if (!word || !this.ctx || this.isFileProtocol) return null;
    if (this.bufferCache.has(word.id)) {
      return this.bufferCache.get(word.id);
    }
    try {
      const resp = await fetch(word.sound, { cache: "no-cache" });
      if (!resp.ok) {
        this.bufferCache.set(word.id, null);
        this.missingFiles.add(word.sound);
        return null;
      }
      const arr = await resp.arrayBuffer();
      const decoded = await new Promise((resolve, reject) => {
        const maybePromise = this.ctx.decodeAudioData(arr, resolve, reject);
        if (maybePromise && typeof maybePromise.then === "function") {
          maybePromise.then(resolve).catch(reject);
        }
      });
      this.bufferCache.set(word.id, decoded);
      this.missingFiles.delete(word.sound);
      return decoded;
    } catch (_) {
      this.bufferCache.set(word.id, null);
      this.missingFiles.add(word.sound);
      return null;
    }
  }

  /**
   * Đọc 1 từ đơn từ src/sound/<id>.mp3
   */
  async speakWord(word, opts = {}) {
    if (!word) return;
    await this.speakSequence([word], opts);
  }

  /**
   * Đọc cả câu ghép từ mảng object từ (1 chuẩn duy nhất: src/sound/<id>.mp3)
   */
  async speakSequence(words, opts = {}) {
    if (!words || !words.length) return;
    this.stopAll();
    const token = this._playToken;
    this.isSpeaking = true;

    const rate = opts.speedOverride || this.speed;
    const onHighlight = typeof opts.onHighlight === "function" ? opts.onHighlight : () => {};
    const onEnd = typeof opts.onEnd === "function" ? opts.onEnd : () => {};

    if (!this.unlocked) {
      await this.unlock();
    } else if (this.ctx && this.ctx.state === "suspended") {
      try { await this.ctx.resume(); } catch (_) {}
    }

    // === CHẾ ĐỘ 1: Web Audio API (HTTP/HTTPS & iPhone Safari — ghép liền mạch không ngắt) ===
    if (!this.isFileProtocol && this.ctx) {
      const buffers = await Promise.all(words.map(w => this.loadWordBuffer(w)));
      if (token !== this._playToken) return;

      const missing = words.filter((_, i) => !buffers[i]).map(w => w.sound);
      if (missing.length > 0) {
        this.lastStatus = `Thiếu hoặc lỗi file: ${missing.join(", ")}`;
      } else {
        this.lastStatus = "";
      }

      const playable = buffers
        .map((buf, idx) => ({ buf, idx }))
        .filter(item => item.buf !== null);

      if (!playable.length) {
        this.isSpeaking = false;
        onHighlight(-1);
        onEnd();
        return;
      }

      const gapSeconds = rate < 0.9 ? 0.22 : (rate > 1.05 ? 0.05 : 0.10);
      let cursor = this.ctx.currentTime + 0.03;
      const startRef = cursor;

      playable.forEach(({ buf, idx }) => {
        const source = this.ctx.createBufferSource();
        source.buffer = buf;
        source.playbackRate.value = rate;
        source.connect(this.ctx.destination);
        source.start(cursor);
        this.activeSources.push(source);

        const delayMs = Math.max(0, (cursor - startRef) * 1000);
        const timer = setTimeout(() => {
          if (token === this._playToken) onHighlight(idx);
        }, delayMs);
        this.highlightTimers.push(timer);

        cursor += (buf.duration / rate) + gapSeconds;
      });

      const totalMs = Math.max(200, (cursor - startRef) * 1000 + 60);
      const endTimer = setTimeout(() => {
        if (token !== this._playToken) return;
        this.isSpeaking = false;
        onHighlight(-1);
        onEnd();
      }, totalMs);
      this.highlightTimers.push(endTimer);
      return;
    }

    // === CHẾ ĐỘ 2: Mở file:// trực tiếp trên PC (Firefox/Chrome/Edge) ===
    // Dùng duy nhất thẻ <audio> phát tuần tự đúng các file src/sound/<id>.mp3
    this._playSequentialElement(words, rate, token, onHighlight, onEnd);
  }

  _playSequentialElement(words, rate, token, onHighlight, onEnd) {
    let idx = 0;
    const gapMs = rate < 0.9 ? 200 : (rate > 1.05 ? 40 : 90);
    const failed = [];

    const finish = () => {
      if (token !== this._playToken) return;
      this.isSpeaking = false;
      this.lastStatus = failed.length ? `Thiếu hoặc lỗi file: ${failed.join(", ")}` : "";
      onHighlight(-1);
      onEnd();
    };

    const playNext = () => {
      if (token !== this._playToken) return;
      if (idx >= words.length) {
        finish();
        return;
      }

      const currentIdx = idx;
      const word = words[currentIdx];
      idx += 1;

      onHighlight(currentIdx);
      this._player.onended = () => {
        if (token !== this._playToken) return;
        const t = setTimeout(playNext, gapMs);
        this.highlightTimers.push(t);
      };
      this._player.onerror = () => {
        if (token !== this._playToken) return;
        failed.push(word.sound);
        this.missingFiles.add(word.sound);
        playNext();
      };

      this._player.src = word.sound;
      this._player.playbackRate = Math.min(1.5, Math.max(0.5, rate));
      this._player.load();

      const playPromise = this._player.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          if (token !== this._playToken) return;
          failed.push(word.sound);
          this.missingFiles.add(word.sound);
          playNext();
        });
      }
    };

    playNext();
  }

  /**
   * Hiệu ứng chuông khen thưởng nhẹ bằng Web Audio (không cần file MP3 ngoài).
   */
  playChime(type = "good") {
    if (!this.ctx) return;
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    const now = this.ctx.currentTime;
    const notes = type === "good" ? [523.25, 659.25, 783.99, 1046.5] : [330, 293.66];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const t = now + i * 0.085;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.14, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  getStatusSummary() {
    if (!this.unlocked) return "";
    if (this.lastStatus) return `⚠️ ${this.lastStatus}`;
    return "";
  }
}

window.audioEngine = new KidsAudioEngine();

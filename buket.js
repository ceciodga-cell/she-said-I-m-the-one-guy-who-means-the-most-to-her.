(() => {
  'use strict';

  /* ========================================================================
   * ========================================================================
   *  >>> PENGATURAN LAGU MP3 (UBAH DI SINI) <<<
   * ========================================================================
   *  Letakkan file MP3 di folder yang sama dengan index.html.
   *
   *  TIMELINE ANIMASI (untuk memudahkan sinkronisasi detik lagu):
   *    0.0s -  6.0s : SPROUTING        (tunas tumbuh)
   *    6.0s - 14.5s : GROWING_CLOSING  (batang naik, daun menutup)
   *   14.5s - 18.5s : BUD_TENSE        (kuncup tegang bergetar)
   *   18.5s - 28.0s : BLOOMING_BOUQUET (bunga mekar berlapis)
   *   28.0s - 29.0s : SILENCE_HOLD     (jeda dramatis 1 detik)
   *   29.0s - 35.5s : STAGED_CLIMAX    (PUNCAK: air mancur & kembang api,
   *                                     ledakan roket utama di ~34.8s)
   *   35.5s - 38.5s : HEART            (partikel membentuk hati)
   *   38.5s - 42.0s : MORPH_TEXT       (morph ke teks "Love u a lot isell")
   *   42.0s+        : RESTING          (hanya teks, lagu perlahan mengecil)
   * ======================================================================== */
  const MUSIC_CONFIG = {
    // 1. Nama / path file MP3 (bisa pakai folder, misal 'audio/i miss u.mp3')
    src: 'i miss u.mp3',

    // 2. Mulai dari detik ke berapa di lagumu?
    //    Contoh: 0 (dari awal), 45 (dari 0:45), atau 1 * 60 + 12 (dari 1:12)
    startTimeSec: 141-23,

    // 3. Jika lagu selesai sebelum user menutup halaman, apakah mengulang?
    loop: true,

    // 4. Saat mengulang (loop), balik ke detik berapa?
    //    Isi null agar balik ke startTimeSec, atau isi angka (misal 0)
    loopStartSec: null,

    // 5. Volume maksimal lagu MP3 saat puncak klimaks (0.0 sampai 1.0)
    maxVolume: 0.90,

    // 6. Volume sound effect bawaan (0.0 sampai 1.0) — SFX tetap aktif
    sfxVolume: 1,

    // 7. Durasi fade-in lembut di awal lagu (detik)
    introFadeInSec: 2.2,

    // 8. Durasi lagu perlahan mengecil saat hanya tersisa teks "Love u a lot isell" (detik)
    restingFadeDurationSec: 12.0,

    // 9. Kurva kenaikan tense dari fase ke fase (skala 0.0 - 1.0, dikali maxVolume)
    //    Nilai setiap fase tersambung otomatis ke fase berikutnya agar naik/turun smooth.
    phaseLevels: {
      sproutingStart: 0.24,     // Volume awal setelah fade-in (lembut)
      sproutingEnd: 0.30,       // Akhir SPROUTING
      growingClosingEnd: 0.46,  // Akhir GROWING_CLOSING (tense mulai naik)
      budTenseEnd: 0.62,        // Akhir BUD_TENSE (tense makin terasa)
      bloomingEnd: 0.84,        // Akhir BLOOMING_BOUQUET (megah mendekati puncak)
      silenceHoldEnd: 0.90,     // Akhir SILENCE_HOLD (menahan tense menuju ledakan)
      climaxPeak: 1.00,         // Puncak STAGED_CLIMAX (suara penuh)
      heartEnd: 1,           // Akhir HEART (mulai mereda hangat)
      morphTextEnd: 0.88,       // Akhir MORPH_TEXT (saat tulisan terbentuk penuh)
      restingEnd: 0.08          // Akhir RESTING (lebih kecil dari awal; isi 0 jika mau fade sampai habis)
    }
  };
  /* ========================================================================
   *  >>> AKHIR PENGATURAN LAGU MP3 <<<
   * ======================================================================== */

  /* ========================================================================
   * 1. CONFIGURATION, STATE MACHINE & MATH UTILITIES
   * ======================================================================== */

  const PHASES = Object.freeze({
    IDLE: 'IDLE',
    SPROUTING: 'SPROUTING',               // ~6.0s
    GROWING_CLOSING: 'GROWING_CLOSING',   // ~8.5s
    BUD_TENSE: 'BUD_TENSE',               // ~4.0s
    BLOOMING_BOUQUET: 'BLOOMING_BOUQUET', // ~9.5s
    SILENCE_HOLD: 'SILENCE_HOLD',         // ~1.0s
    STAGED_CLIMAX: 'STAGED_CLIMAX',       // ~6.5s
    HEART: 'HEART',                       // ~3.0s
    MORPH_TEXT: 'MORPH_TEXT',             // ~3.5s
    RESTING: 'RESTING'                    // continuous ambient
  });

  const PHASE_DURATION = Object.freeze({
    SPROUTING: 6.0,
    GROWING_CLOSING: 8.5,
    BUD_TENSE: 4.0,
    BLOOMING_BOUQUET: 9.5,
    SILENCE_HOLD: 1.0,
    STAGED_CLIMAX: 6.5,
    HEART: 3.0,
    MORPH_TEXT: 3.5
  });

  // Strict pre-allocated particle budgets
  const HERO_POOL_MAX = 820;
  const HERO_TARGET_DESKTOP = 700;

  // Celebration pool strictly capped at 420, partitioned in-place
  const CELEB_POOL_MAX = 420;
  const DUST_START = 0;
  const DUST_COUNT = 50;        // [0..49]
  const FOUNTAIN_START = 50;
  const FOUNTAIN_COUNT = 170;   // [50..219]
  const FW_START = 220;
  const FW_COUNT = 200;         // [220..419]
  const ROCKET_POOL_MAX = 8;

  const KIND_DUST = 0;
  const KIND_FOUNTAIN = 1;
  const KIND_FW_TRAIL = 2;
  const KIND_FW_BURST = 3;

  const LETTERS = ['a', 'u', 'r', 'e', 'l'];
  const TWO_PI = Math.PI * 2;

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function easeOutQuart(t) {
    return 1 - Math.pow(1 - t, 4);
  }

  function easeInOutSine(t) {
    return -(Math.cos(Math.PI * t) - 1) * 0.5;
  }

  function createRng(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function safeAudioUrl(rawSrc) {
    if (!rawSrc) return '';
    try {
      return encodeURI(decodeURI(rawSrc));
    } catch (_) {
      return encodeURI(rawSrc);
    }
  }

  /* ========================================================================
   * 2. PROCEDURAL WEB AUDIO ENGINE + LAYERED MP3 MUSIC ENGINE (Leak-Free)
   * ======================================================================== */

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.compressor = null;
      this.masterGain = null;
      this.sfxGain = null;
      this.dryGain = null;
      this.wetGain = null;
      this.padBus = null;
      this.convolver = null;
      this.noiseBuffer = null;

      // Custom MP3 layer state
      this.musicAudio = null;
      this.musicSource = null;
      this.musicGain = null;
      this.useWebAudioMusic = false;
      this.musicPlaying = false;
      this.currentMusicGain = 0;
      this._seekVersion = 0;

      this.isMuted = false;
      this.isInitialized = false;

      this.activeNodes = new Set();
      this.padNodes = new Set();
      this.timers = new Set();

      this.fountainSource = null;
      this.fountainLfo = null;
      this.fountainFilter = null;
      this.fountainGain = null;
      this.fountainRunning = false;

      // Preload MP3 metadata immediately so startTimeSec seeking is ready on first click
      this._prepareMusicElement();
    }

    _prepareMusicElement() {
      if (this.musicAudio || !MUSIC_CONFIG.src) return;

      const audio = new Audio();
      audio.src = safeAudioUrl(MUSIC_CONFIG.src);
      audio.preload = 'auto';
      audio.playsInline = true;
      audio.volume = 0;

      audio.addEventListener('ended', () => {
        if (!this.musicPlaying || !MUSIC_CONFIG.loop) {
          this.musicPlaying = false;
          return;
        }
        const loopSec = MUSIC_CONFIG.loopStartSec !== null
          ? Math.max(0, Number(MUSIC_CONFIG.loopStartSec) || 0)
          : Math.max(0, Number(MUSIC_CONFIG.startTimeSec) || 0);
        this._seekMusicSafely(loopSec);
        audio.play().catch(() => {});
      });

      audio.addEventListener('error', () => {
        console.warn(
          `[Music] File "${MUSIC_CONFIG.src}" tidak ditemukan atau tidak didukung. Sound effect bawaan tetap berjalan.`
        );
      });

      this.musicAudio = audio;
    }

    _seekMusicSafely(targetSec) {
      if (!this.musicAudio) return;
      const desired = Math.max(0, Number(targetSec) || 0);
      if (Math.abs(this.musicAudio.currentTime - desired) < 0.05 && this.musicAudio.readyState >= 2) return;
      if (Number.isFinite(this.musicAudio.duration) && this.musicAudio.duration > 0) {
        this.musicAudio.currentTime = Math.min(desired, Math.max(0, this.musicAudio.duration - 0.5));
      } else {
        this.musicAudio.currentTime = desired;
      }
    }

    // Siapkan lagu SEBELUM adegan mulai: muat metadata, lompat ke detik mulai, tunggu buffer.
    // Dengan begini lagu tidak telat saat adegan dimulai.
    prepare(timeoutMs = 5000) {
      return new Promise((resolve) => {
        this._prepareMusicElement();
        const a = this.musicAudio;
        if (!a || !MUSIC_CONFIG.src) { resolve(); return; }
        const startSec = Math.max(0, Number(MUSIC_CONFIG.startTimeSec) || 0);
        const t0 = performance.now();
        let sought = false;
        // File lagu gagal dimuat (hilang/salah nama): jangan menahan adegan
        a.addEventListener('error', () => { window.clearInterval(poll); resolve(); }, { once: true });
        const poll = window.setInterval(() => {
          if (!sought && a.readyState >= 1) {
            sought = true;
            this._seekMusicSafely(startSec);
          }
          const ready = sought && a.readyState >= 3 && !a.seeking;
          if (ready || performance.now() - t0 > timeoutMs) {
            window.clearInterval(poll);
            resolve();
          }
        }, 80);
      });
    }

    init() {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      this._prepareMusicElement();

      if (!this.ctx) {
        this.ctx = new AudioCtx();

        const compressor = this.ctx.createDynamicsCompressor();
        compressor.threshold.value = -14;
        compressor.knee.value = 18;
        compressor.ratio.value = 6;
        compressor.attack.value = 0.005;
        compressor.release.value = 0.18;
        this.compressor = compressor;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.isMuted ? 0 : 0.85;

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = clamp(MUSIC_CONFIG.sfxVolume, 0, 1.5);

        this.dryGain = this.ctx.createGain();
        this.dryGain.gain.value = 0.88;

        this.wetGain = this.ctx.createGain();
        this.wetGain.gain.value = 0.44;

        this.convolver = this.ctx.createConvolver();
        this.convolver.buffer = this._createReverbImpulse(2.5, 2.6);

        this.padBus = this.ctx.createGain();
        this.padBus.gain.value = 1.0;

        this.padBus.connect(this.dryGain);
        this.padBus.connect(this.wetGain);

        this.dryGain.connect(this.sfxGain);
        this.wetGain.connect(this.convolver);
        this.convolver.connect(this.sfxGain);
        this.sfxGain.connect(compressor);
        compressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        // Route MP3 through Web Audio GainNode when served via http/https
        // (supports iOS Safari volume ramps + shared DynamicsCompressor).
        // On file:// protocol, fallback to HTMLAudioElement.volume to avoid Chromium CORS mute.
        const isFileProtocol = window.location && window.location.protocol === 'file:';
        if (this.musicAudio && !isFileProtocol && !this.musicSource) {
          try {
            this.musicSource = this.ctx.createMediaElementSource(this.musicAudio);
            this.musicGain = this.ctx.createGain();
            this.musicGain.gain.value = 0;
            this.musicSource.connect(this.musicGain);
            this.musicGain.connect(compressor);
            this.musicAudio.volume = 1.0;
            this.useWebAudioMusic = true;
          } catch (_) {
            this.useWebAudioMusic = false;
          }
        }

        this.noiseBuffer = this._createNoiseBuffer(2.5);
        this.isInitialized = true;
      }

      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    }

    startMusic() {
      if (!this.musicAudio || !MUSIC_CONFIG.src) return;

      const startSec = Math.max(0, Number(MUSIC_CONFIG.startTimeSec) || 0);
      const version = ++this._seekVersion;

      this.musicPlaying = true;
      this.currentMusicGain = 0;

      if (this.useWebAudioMusic && this.musicGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.musicGain.gain.cancelScheduledValues(now);
        this.musicGain.gain.setValueAtTime(0, now);
        this.musicAudio.volume = 1.0;
        this.musicAudio.muted = false;
      } else {
        this.musicAudio.volume = 0;
        this.musicAudio.muted = this.isMuted;
      }

      if (this.musicAudio.readyState >= 1) {
        this._seekMusicSafely(startSec);
      } else {
        const onMeta = () => {
          if (version !== this._seekVersion || !this.musicPlaying) return;
          this._seekMusicSafely(startSec);
        };
        this.musicAudio.addEventListener('loadedmetadata', onMeta, { once: true });
      }

      const playPromise = this.musicAudio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((err) => {
          console.warn('[Music] Gagal memutar MP3:', err && err.message ? err.message : err);
        });
      }
    }

    stopMusic() {
      this._seekVersion++;
      this.musicPlaying = false;
      this.currentMusicGain = 0;

      if (this.useWebAudioMusic && this.musicGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.musicGain.gain.cancelScheduledValues(now);
        this.musicGain.gain.setValueAtTime(0, now);
      }

      if (this.musicAudio) {
        try {
          this.musicAudio.pause();
          if (this.musicAudio.readyState >= 1) {
            this._seekMusicSafely(MUSIC_CONFIG.startTimeSec);
          }
          if (!this.useWebAudioMusic) {
            this.musicAudio.volume = 0;
          }
        } catch (_) {}
      }
    }

    _computeMusicLevel(phase, phaseTime) {
      const lvl = MUSIC_CONFIG.phaseLevels;

      switch (phase) {
        case PHASES.SPROUTING: {
          const fadeDur = Math.max(0.1, MUSIC_CONFIG.introFadeInSec);
          if (phaseTime < fadeDur) {
            return lerp(0, lvl.sproutingStart, easeInOutSine(clamp(phaseTime / fadeDur, 0, 1)));
          }
          const remDur = Math.max(0.1, PHASE_DURATION.SPROUTING - fadeDur);
          const t = clamp((phaseTime - fadeDur) / remDur, 0, 1);
          return lerp(lvl.sproutingStart, lvl.sproutingEnd, easeInOutSine(t));
        }

        case PHASES.GROWING_CLOSING: {
          const t = clamp(phaseTime / PHASE_DURATION.GROWING_CLOSING, 0, 1);
          return lerp(lvl.sproutingEnd, lvl.growingClosingEnd, easeInOutSine(t));
        }

        case PHASES.BUD_TENSE: {
          const t = clamp(phaseTime / PHASE_DURATION.BUD_TENSE, 0, 1);
          return lerp(lvl.growingClosingEnd, lvl.budTenseEnd, easeInOutSine(t));
        }

        case PHASES.BLOOMING_BOUQUET: {
          const t = clamp(phaseTime / PHASE_DURATION.BLOOMING_BOUQUET, 0, 1);
          return lerp(lvl.budTenseEnd, lvl.bloomingEnd, easeInOutSine(t));
        }

        case PHASES.SILENCE_HOLD: {
          const t = clamp(phaseTime / PHASE_DURATION.SILENCE_HOLD, 0, 1);
          return lerp(lvl.bloomingEnd, lvl.silenceHoldEnd, easeInOutSine(t));
        }

        case PHASES.STAGED_CLIMAX: {
          // Reaches full climax peak right before centerpiece rocket detonates
          const t = clamp(phaseTime / (PHASE_DURATION.STAGED_CLIMAX * 0.78), 0, 1);
          return lerp(lvl.silenceHoldEnd, lvl.climaxPeak, easeOutCubic(t));
        }

        case PHASES.HEART: {
          const t = clamp(phaseTime / PHASE_DURATION.HEART, 0, 1);
          return lerp(lvl.climaxPeak, lvl.heartEnd, easeInOutSine(t));
        }

        case PHASES.MORPH_TEXT: {
          const t = clamp(phaseTime / PHASE_DURATION.MORPH_TEXT, 0, 1);
          return lerp(lvl.heartEnd, lvl.morphTextEnd, easeInOutSine(t));
        }

        case PHASES.RESTING: {
          const fadeDur = Math.max(0.5, MUSIC_CONFIG.restingFadeDurationSec);
          const t = clamp(phaseTime / fadeDur, 0, 1);
          return lerp(lvl.morphTextEnd, lvl.restingEnd, easeOutCubic(t));
        }

        default:
          return 0;
      }
    }

    updateMusic(phase, phaseTime, dt) {
      if (!this.musicPlaying || !this.musicAudio) return;

      const rawLevel = this._computeMusicLevel(phase, phaseTime);
      const targetGain = clamp(rawLevel * MUSIC_CONFIG.maxVolume, 0, 1);
      const smoothFactor = 1 - Math.exp(-dt * 4.2);
      this.currentMusicGain += (targetGain - this.currentMusicGain) * smoothFactor;

      if (this.useWebAudioMusic && this.musicGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.musicGain.gain.setTargetAtTime(clamp(this.currentMusicGain, 0, 1), now, 0.08);
      } else {
        this.musicAudio.muted = this.isMuted;
        this.musicAudio.volume = this.isMuted ? 0 : clamp(this.currentMusicGain, 0, 1);
      }
    }

    _createNoiseBuffer(durationSec) {
      const len = Math.floor(this.ctx.sampleRate * durationSec);
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    _createReverbImpulse(durationSec, decay) {
      const rate = this.ctx.sampleRate;
      const len = Math.floor(rate * durationSec);
      const impulse = this.ctx.createBuffer(2, len, rate);
      for (let ch = 0; ch < 2; ch++) {
        const data = impulse.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < len; i++) {
          const env = Math.pow(1 - i / len, decay);
          const white = Math.random() * 2 - 1;
          lp = lp * 0.72 + white * 0.28;
          data[i] = lp * env;
        }
      }
      return impulse;
    }

    _track(node, isPad = false) {
      this.activeNodes.add(node);
      if (isPad) this.padNodes.add(node);
      node.onended = () => {
        this.activeNodes.delete(node);
        this.padNodes.delete(node);
        try { node.disconnect(); } catch (_) {}
      };
      return node;
    }

    _schedule(fn, delayMs) {
      const id = window.setTimeout(() => {
        this.timers.delete(id);
        fn();
      }, delayMs);
      this.timers.add(id);
      return id;
    }

    setMuted(muted) {
      this.isMuted = muted;
      if (this.masterGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(muted ? 0.0001 : 0.85, now, 0.06);
      }
      if (this.musicAudio && !this.useWebAudioMusic) {
        this.musicAudio.muted = muted;
        this.musicAudio.volume = muted ? 0 : clamp(this.currentMusicGain, 0, 1);
      }
    }

    reset() {
      this.stopMusic();

      for (const id of this.timers) {
        window.clearTimeout(id);
      }
      this.timers.clear();

      for (const node of this.activeNodes) {
        try {
          node.onended = null;
          if (typeof node.stop === 'function') node.stop();
        } catch (_) {}
        try { node.disconnect(); } catch (_) {}
      }
      this.activeNodes.clear();
      this.padNodes.clear();

      this.fountainSource = null;
      this.fountainLfo = null;
      this.fountainFilter = null;
      this.fountainGain = null;
      this.fountainRunning = false;

      if (this.padBus && this.ctx) {
        const now = this.ctx.currentTime;
        this.padBus.gain.cancelScheduledValues(now);
        this.padBus.gain.setValueAtTime(1.0, now);
      }
    }

    _clearPadNodes() {
      for (const node of this.padNodes) {
        try {
          node.onended = null;
          if (typeof node.stop === 'function') node.stop();
        } catch (_) {}
        try { node.disconnect(); } catch (_) {}
        this.activeNodes.delete(node);
      }
      this.padNodes.clear();
    }

    startSprouting() {
      if (!this.isInitialized) return;
      const now = this.ctx.currentTime;
      this.padBus.gain.cancelScheduledValues(now);
      this.padBus.gain.setValueAtTime(1.0, now);

      const droneFilter = this.ctx.createBiquadFilter();
      droneFilter.type = 'lowpass';
      droneFilter.frequency.setValueAtTime(240, now);
      droneFilter.connect(this.padBus);

      const droneGain = this.ctx.createGain();
      droneGain.gain.setValueAtTime(0.0001, now);
      droneGain.gain.linearRampToValueAtTime(0.11, now + 2.8);
      droneGain.connect(droneFilter);

      [65.41, 98.0].forEach((freq, idx) => {
        const osc = this._track(this.ctx.createOscillator(), true);
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        osc.connect(droneGain);
        osc.start(now);
      });

      const chimeNotes = [523.25, 659.25, 783.99, 987.77];
      [900, 2700, 4600].forEach((ms, i) => {
        this._schedule(() => {
          this.playSoftChime(chimeNotes[i % chimeNotes.length], 0.045, 2.2);
        }, ms);
      });
    }

    playSoftChime(freq, volume = 0.05, duration = 2.0) {
      if (!this.isInitialized) return;
      const now = this.ctx.currentTime;

      const osc = this._track(this.ctx.createOscillator());
      const overtone = this._track(this.ctx.createOscillator());
      const gain = this.ctx.createGain();
      const ovGain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2.002, now);

      ovGain.gain.value = 0.22;

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      overtone.connect(ovGain);
      ovGain.connect(gain);
      gain.connect(this.dryGain);
      gain.connect(this.wetGain);

      osc.start(now);
      overtone.start(now);
      osc.stop(now + duration + 0.05);
      overtone.stop(now + duration + 0.05);
    }

    startGrowingClosing() {
      if (!this.isInitialized) return;
      const now = this.ctx.currentTime;
      const dur = PHASE_DURATION.GROWING_CLOSING;

      const riserFilter = this.ctx.createBiquadFilter();
      riserFilter.type = 'lowpass';
      riserFilter.Q.value = 2.2;
      riserFilter.frequency.setValueAtTime(160, now);
      riserFilter.frequency.exponentialRampToValueAtTime(1250, now + dur + PHASE_DURATION.BUD_TENSE);
      riserFilter.connect(this.padBus);

      const riserGain = this.ctx.createGain();
      riserGain.gain.setValueAtTime(0.0001, now);
      riserGain.gain.linearRampToValueAtTime(0.085, now + dur);
      riserGain.connect(riserFilter);

      [130.81, 196.0, 293.66].forEach((freq, idx) => {
        const osc = this._track(this.ctx.createOscillator(), true);
        osc.type = idx === 0 ? 'sawtooth' : 'triangle';
        osc.detune.setValueAtTime(idx === 1 ? -6 : idx === 2 ? 7 : 0, now);
        osc.frequency.setValueAtTime(freq, now);
        osc.connect(riserGain);
        osc.start(now);
      });

      const beats = [900, 2250, 3550, 4800, 6000, 7150, 8250];
      beats.forEach((ms, i) => {
        const strength = 0.07 + (i / beats.length) * 0.12;
        this._schedule(() => this._playHeartbeat(strength), ms);
      });
    }

    _playHeartbeat(strength) {
      if (!this.isInitialized) return;
      const now = this.ctx.currentTime;
      [0, 0.21].forEach((offset, idx) => {
        const t = now + offset;
        const osc = this._track(this.ctx.createOscillator(), true);
        const gain = this.ctx.createGain();
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 115;

        osc.type = 'sine';
        osc.frequency.setValueAtTime(idx === 0 ? 58 : 48, t);
        osc.frequency.exponentialRampToValueAtTime(30, t + 0.16);

        const peak = strength * (idx === 0 ? 1.0 : 0.72);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(peak, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);

        osc.connect(lp);
        lp.connect(gain);
        gain.connect(this.padBus);
        osc.start(t);
        osc.stop(t + 0.24);
      });
    }

    startBudTense() {
      if (!this.isInitialized) return;
      const now = this.ctx.currentTime;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(720, now);
      filter.frequency.linearRampToValueAtTime(1380, now + PHASE_DURATION.BUD_TENSE);
      filter.Q.value = 1.6;
      filter.connect(this.padBus);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.055, now + 3.2);
      gain.connect(filter);

      [392.0, 493.88, 587.33].forEach((freq, i) => {
        const osc = this._track(this.ctx.createOscillator(), true);
        osc.type = 'triangle';
        osc.detune.value = (i - 1) * 9;
        osc.frequency.setValueAtTime(freq, now);
        osc.connect(gain);
        osc.start(now);
      });

      [350, 1300, 2200, 3050].forEach((ms, i) => {
        this._schedule(() => this._playHeartbeat(0.18 + i * 0.025), ms);
      });
    }

    startBloomingBouquet() {
      if (!this.isInitialized) return;
      const now = this.ctx.currentTime;
      const dur = PHASE_DURATION.BLOOMING_BOUQUET;

      const chordFilter = this.ctx.createBiquadFilter();
      chordFilter.type = 'lowpass';
      chordFilter.frequency.setValueAtTime(320, now);
      chordFilter.frequency.exponentialRampToValueAtTime(2700, now + dur - 0.3);
      chordFilter.connect(this.padBus);

      const chordGain = this.ctx.createGain();
      chordGain.gain.setValueAtTime(0.0001, now);
      chordGain.gain.linearRampToValueAtTime(0.075, now + 2.6);
      chordGain.gain.linearRampToValueAtTime(0.14, now + dur - 0.35);
      chordGain.connect(chordFilter);

      const voices = [130.81, 196.0, 246.94, 293.66, 329.63, 392.0];
      voices.forEach((freq, idx) => {
        const osc = this._track(this.ctx.createOscillator(), true);
        osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
        osc.detune.setValueAtTime((idx - 2.5) * 6, now);
        osc.frequency.setValueAtTime(freq, now);
        osc.connect(chordGain);
        osc.start(now);
      });

      [1600, 4200, 6800, 8200].forEach((ms, idx) => {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        this._schedule(() => this.playSoftChime(notes[idx], 0.055, 2.4), ms);
      });
    }

    triggerSilenceDrop() {
      if (!this.isInitialized) return;
      const now = this.ctx.currentTime;
      this.padBus.gain.cancelScheduledValues(now);
      this.padBus.gain.setValueAtTime(this.padBus.gain.value, now);
      this.padBus.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

      this._schedule(() => {
        this._clearPadNodes();
        if (this.padBus && this.ctx) {
          this.padBus.gain.setValueAtTime(1.0, this.ctx.currentTime);
        }
      }, 220);
    }

    startFountains() {
      if (!this.isInitialized || this.fountainRunning) return;
      const now = this.ctx.currentTime;

      const src = this._track(this.ctx.createBufferSource());
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1100, now);
      bp.Q.value = 1.2;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(3400, now);

      const lfo = this._track(this.ctx.createOscillator());
      const lfoGain = this.ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 0.42;
      lfoGain.gain.value = 210;
      lfo.connect(lfoGain);
      lfoGain.connect(bp.frequency);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);

      src.connect(bp);
      bp.connect(lp);
      lp.connect(gain);
      gain.connect(this.dryGain);
      gain.connect(this.wetGain);

      src.start(now);
      lfo.start(now);

      this.fountainSource = src;
      this.fountainLfo = lfo;
      this.fountainFilter = bp;
      this.fountainGain = gain;
      this.fountainRunning = true;
    }

    setFountainIntensity(level) {
      if (!this.fountainRunning || !this.ctx || !this.fountainGain) return;
      const now = this.ctx.currentTime;
      const clamped = clamp(level, 0, 1.2);
      const targetVol = clamped > 0.01 ? 0.012 + clamped * 0.055 : 0.0001;
      const targetFreq = 780 + clamped * 1250;
      this.fountainGain.gain.setTargetAtTime(targetVol, now, 0.18);
      this.fountainFilter.frequency.setTargetAtTime(targetFreq, now, 0.22);
    }

    playRocketLaunch(isCenterpiece = false) {
      if (!this.isInitialized) return;
      const now = this.ctx.currentTime;
      const dur = isCenterpiece ? 1.2 : 0.9;

      const osc = this._track(this.ctx.createOscillator());
      const oscGain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isCenterpiece ? 330 : 480, now);
      osc.frequency.exponentialRampToValueAtTime(isCenterpiece ? 1850 : 1420, now + dur);

      oscGain.gain.setValueAtTime(0.0001, now);
      oscGain.gain.linearRampToValueAtTime(isCenterpiece ? 0.048 : 0.028, now + 0.12);
      oscGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(oscGain);
      oscGain.connect(this.dryGain);
      oscGain.connect(this.wetGain);
      osc.start(now);
      osc.stop(now + dur + 0.04);

      const noise = this._track(this.ctx.createBufferSource());
      noise.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1600, now);
      bp.frequency.exponentialRampToValueAtTime(4200, now + dur);
      bp.Q.value = 2.0;

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, now);
      nGain.gain.linearRampToValueAtTime(isCenterpiece ? 0.075 : 0.045, now + 0.08);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.dryGain);
      noise.start(now);
      noise.stop(now + dur + 0.04);
    }

    playFireworkBoom(intensity = 1.0) {
      if (!this.isInitialized) return;
      const now = this.ctx.currentTime;

      const sub = this._track(this.ctx.createOscillator());
      const subGain = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(118 * (0.92 + intensity * 0.12), now);
      sub.frequency.exponentialRampToValueAtTime(30, now + 0.42);

      subGain.gain.setValueAtTime(0.0001, now);
      subGain.gain.linearRampToValueAtTime(0.28 * intensity, now + 0.015);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);

      sub.connect(subGain);
      subGain.connect(this.dryGain);
      subGain.connect(this.wetGain);
      sub.start(now);
      sub.stop(now + 0.62);

      const body = this._track(this.ctx.createBufferSource());
      body.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(950, now);
      lp.frequency.exponentialRampToValueAtTime(160, now + 0.5);

      const bGain = this.ctx.createGain();
      bGain.gain.setValueAtTime(0.0001, now);
      bGain.gain.linearRampToValueAtTime(0.22 * intensity, now + 0.012);
      bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

      body.connect(lp);
      lp.connect(bGain);
      bGain.connect(this.dryGain);
      bGain.connect(this.wetGain);
      body.start(now);
      body.stop(now + 0.58);

      const crackleCount = Math.round(5 + intensity * 5);
      for (let i = 0; i < crackleCount; i++) {
        const delayMs = 90 + Math.random() * 680;
        this._schedule(() => this._playCracklePop(intensity), delayMs);
      }
    }

    _playCracklePop(intensity) {
      if (!this.isInitialized) return;
      const now = this.ctx.currentTime;
      const src = this._track(this.ctx.createBufferSource());
      src.buffer = this.noiseBuffer;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 3200 + Math.random() * 2800;
      bp.Q.value = 3.2;

      const gain = this.ctx.createGain();
      const dur = 0.025 + Math.random() * 0.04;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.055 * intensity, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.dryGain);
      src.start(now, Math.random() * 1.5, dur + 0.01);
    }

    playClimaxCrescendo() {
      if (!this.isInitialized) return;
      const now = this.ctx.currentTime;
      this.padBus.gain.cancelScheduledValues(now);
      this.padBus.gain.setValueAtTime(1.0, now);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(380, now);
      filter.frequency.exponentialRampToValueAtTime(3400, now + 4.0);
      filter.connect(this.padBus);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 3.6);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 5.2);
      gain.connect(filter);

      [174.61, 220.0, 261.63, 329.63, 392.0].forEach((freq, i) => {
        const osc = this._track(this.ctx.createOscillator(), true);
        osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
        osc.detune.value = (i - 2) * 7;
        osc.frequency.setValueAtTime(freq, now);
        osc.connect(gain);
        osc.start(now);
        osc.stop(now + 5.3);
      });
    }

    playHeartShimmer() {
      if (!this.isInitialized) return;
      const now = this.ctx.currentTime;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1850, now);
      filter.frequency.exponentialRampToValueAtTime(920, now + 4.5);
      filter.connect(this.padBus);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.125, now + 0.55);
      gain.gain.exponentialRampToValueAtTime(0.045, now + 4.2);
      gain.connect(filter);

      [130.81, 196.0, 246.94, 293.66, 329.63, 493.88].forEach((freq, i) => {
        const osc = this._track(this.ctx.createOscillator(), true);
        osc.type = i < 2 ? 'sine' : 'triangle';
        osc.detune.value = (i - 2.5) * 5;
        osc.frequency.setValueAtTime(freq, now);
        osc.connect(gain);
        osc.start(now);
        osc.stop(now + 4.6);
      });

      [523.25, 659.25, 783.99, 987.77, 1174.66].forEach((note, i) => {
        this._schedule(() => this.playSoftChime(note, 0.048, 2.5), i * 160);
      });
    }

    playResolutionAndAmbientLoop() {
      if (!this.isInitialized) return;
      const now = this.ctx.currentTime;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(520, now + 4.2);
      filter.connect(this.padBus);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.115, now + 1.1);
      gain.gain.linearRampToValueAtTime(0.06, now + 5.0);
      gain.connect(filter);

      [130.81, 196.0, 261.63, 329.63, 392.0].forEach((freq, i) => {
        const osc = this._track(this.ctx.createOscillator(), true);
        osc.type = i % 2 === 0 ? 'sine' : 'triangle';
        osc.detune.value = (i - 2) * 4;
        osc.frequency.setValueAtTime(freq, now);
        osc.connect(gain);
        osc.start(now);
      });

      const motif = [783.99, 987.77, 1046.5, 1318.51];
      motif.forEach((n, idx) => {
        this._schedule(() => this.playSoftChime(n, 0.046, 3.0), 300 + idx * 340);
      });
    }
  }

  /* ========================================================================
   * 3. PRE-BAKED SPRITE ATLAS (High-Clarity 56x56 Letter Sprites + Orbs)
   * ======================================================================== */

  function createSpriteAtlas() {
    const orbSpecs = [
      ['#ffffff', '#ff5cb8', 'rgba(236, 72, 153, 0.45)', 'rgba(236, 72, 153, 0)'],
      ['#ffffff', '#ffc2e2', 'rgba(244, 114, 182, 0.42)', 'rgba(244, 114, 182, 0)'],
      ['#fffdf5', '#ffd1a8', 'rgba(251, 146, 180, 0.42)', 'rgba(251, 146, 180, 0)'],
      ['#ffffff', '#ffe8f5', 'rgba(251, 207, 232, 0.45)', 'rgba(251, 207, 232, 0)']
    ];

    const orbs = orbSpecs.map(([c0, c1, c2, c3]) => {
      const c = document.createElement('canvas');
      c.width = 32;
      c.height = 32;
      const g = c.getContext('2d');
      const grad = g.createRadialGradient(16, 16, 0.5, 16, 16, 15.5);
      grad.addColorStop(0.0, c0);
      grad.addColorStop(0.24, c1);
      grad.addColorStop(0.55, c2);
      grad.addColorStop(1.0, c3);
      g.fillStyle = grad;
      g.fillRect(0, 0, 32, 32);
      return c;
    });

    const dropSpecs = [
      ['#ffffff', '#cffafe', 'rgba(125, 211, 252, 0.42)', 'rgba(125, 211, 252, 0)'],
      ['#ffffff', '#fce7f3', 'rgba(244, 114, 182, 0.40)', 'rgba(244, 114, 182, 0)'],
      ['#ffffff', '#fef3c7', 'rgba(253, 214, 140, 0.36)', 'rgba(253, 214, 140, 0)']
    ];

    const droplets = dropSpecs.map(([c0, c1, c2, c3]) => {
      const c = document.createElement('canvas');
      c.width = 24;
      c.height = 24;
      const g = c.getContext('2d');
      const grad = g.createRadialGradient(12, 12, 0.5, 12, 12, 11.5);
      grad.addColorStop(0.0, c0);
      grad.addColorStop(0.3, c1);
      grad.addColorStop(0.62, c2);
      grad.addColorStop(1.0, c3);
      g.fillStyle = grad;
      g.fillRect(0, 0, 24, 24);
      return c;
    });

    const letterShades = [
      { fill: '#fff6fb', glow: '#ff4fb0', blur: 8 },
      { fill: '#ffc2e5', glow: '#ec4899', blur: 8 },
      { fill: '#ff85c4', glow: '#f43f5e', blur: 9 }
    ];

    const letters = LETTERS.map((ch) =>
      letterShades.map(({ fill, glow, blur }) => {
        const c = document.createElement('canvas');
        c.width = 56;
        c.height = 56;
        const g = c.getContext('2d');
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = '800 34px "Trebuchet MS", system-ui, -apple-system, sans-serif';
        g.lineJoin = 'round';

        g.shadowColor = glow;
        g.shadowBlur = blur;
        g.fillStyle = fill;
        g.fillText(ch, 28, 29);

        g.shadowBlur = 0;
        g.strokeStyle = 'rgba(20, 4, 28, 0.72)';
        g.lineWidth = 2.6;
        g.strokeText(ch, 28, 29);

        g.fillStyle = fill;
        g.fillText(ch, 28, 29);
        return c;
      })
    );

    const flash = document.createElement('canvas');
    flash.width = 128;
    flash.height = 128;
    const fg = flash.getContext('2d');
    const fGrad = fg.createRadialGradient(64, 64, 1, 64, 64, 64);
    fGrad.addColorStop(0.0, 'rgba(255, 248, 252, 0.95)');
    fGrad.addColorStop(0.25, 'rgba(255, 165, 214, 0.55)');
    fGrad.addColorStop(0.6, 'rgba(236, 72, 153, 0.18)');
    fGrad.addColorStop(1.0, 'rgba(236, 72, 153, 0)');
    fg.fillStyle = fGrad;
    fg.fillRect(0, 0, 128, 128);

    return { orbs, droplets, letters, flash };
  }

  /* ========================================================================
   * 4. ANATOMICAL LOW-ANGLE TYPOGRAPHIC 'a' BOUQUET PRE-RENDERER
   *    Larger, high-contrast 'a' glyphs baked ONCE on init/resize
   * ======================================================================== */

  function makeLayerCanvas(w, h, dpr, pivotX, pivotY) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(2, Math.ceil(w * dpr));
    canvas.height = Math.max(2, Math.ceil(h * dpr));
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    return { canvas, ctx, w, h, pivotX, pivotY };
  }

  function drawGlyphA(ctx, x, y, size, rot, color, alpha, italic) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.font = `${italic ? 'italic ' : ''}700 ${size.toFixed(1)}px Georgia, "Times New Roman", serif`;
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1.1, size * 0.11);
    ctx.strokeStyle = 'rgba(7, 3, 14, 0.58)';
    ctx.strokeText('a', 0, 0);
    ctx.fillStyle = color;
    ctx.fillText('a', 0, 0);
    ctx.restore();
  }

  function drawTypographicLeaf(ctx, x0, y0, cx, cy, x1, y1, maxWidth, colors, rng, density = 1) {
    const steps = Math.max(8, Math.floor(15 * density));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const mt = 1 - t;
      const px = mt * mt * x0 + 2 * mt * t * cx + t * t * x1;
      const py = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;

      const tx = 2 * mt * (cx - x0) + 2 * t * (x1 - cx);
      const ty = 2 * mt * (cy - y0) + 2 * t * (y1 - cy);
      const angle = Math.atan2(ty, tx);
      const nx = -Math.sin(angle);
      const ny = Math.cos(angle);

      const env = Math.sin(Math.pow(t, 0.72) * Math.PI);
      const halfW = maxWidth * env;
      const rows = Math.max(1, Math.round(env * 2.5 * density));

      const midSize = clamp(12.5 + env * 12, 11.5, 26);
      drawGlyphA(
        ctx, px, py, midSize, angle + Math.PI * 0.5,
        colors[0], 0.94, rng() > 0.35
      );

      for (let r = 1; r <= rows; r++) {
        const frac = r / (rows + 0.25);
        const offset = halfW * frac;
        const size = clamp(10.8 + (1 - frac * 0.35) * env * 13 + (rng() - 0.5) * 3, 10, 25);
        const colIdx = frac > 0.7 ? colors.length - 1 : Math.min(colors.length - 1, Math.floor(frac * colors.length));
        const alpha = 0.78 + (1 - frac) * 0.2;

        drawGlyphA(
          ctx,
          px + nx * offset + (rng() - 0.5) * 2,
          py + ny * offset + (rng() - 0.5) * 2,
          size,
          angle + 0.55 + frac * 0.42,
          colors[colIdx],
          alpha,
          rng() > 0.4
        );
        drawGlyphA(
          ctx,
          px - nx * offset + (rng() - 0.5) * 2,
          py - ny * offset + (rng() - 0.5) * 2,
          size,
          angle - 0.55 - frac * 0.42,
          colors[colIdx],
          alpha,
          rng() > 0.4
        );
      }
    }
  }

  function drawTypographicBlossom(ctx, bx, by, radius, palette, rng, tiltY = 0.84, glowCore = false) {
    const golden = 2.399963229728653;

    const outerCount = Math.floor(15 + radius * 0.22);
    for (let i = 0; i < outerCount; i++) {
      const a = (i / outerCount) * TWO_PI + (rng() - 0.5) * 0.16;
      const r = radius * (0.76 + rng() * 0.24);
      const px = bx + Math.cos(a) * r;
      const py = by + Math.sin(a) * r * tiltY;
      const size = clamp(radius * (0.46 + rng() * 0.16), 14, 38);
      const col = palette.outer[Math.floor(rng() * palette.outer.length)];
      drawGlyphA(ctx, px, py, size, a + Math.PI * 0.5 + (rng() - 0.5) * 0.3, col, 0.9, rng() > 0.3);
    }

    const midCount = Math.floor(16 + radius * 0.24);
    for (let i = 0; i < midCount; i++) {
      const f = (i + 0.5) / midCount;
      const a = i * golden + rng() * 0.18;
      const r = radius * (0.34 + Math.sqrt(f) * 0.50);
      const px = bx + Math.cos(a) * r;
      const py = by + Math.sin(a) * r * tiltY - radius * 0.05;
      const size = clamp(radius * (0.38 + (1 - f * 0.3) * 0.16), 13, 33);
      const col = palette.mid[Math.floor(rng() * palette.mid.length)];
      drawGlyphA(ctx, px, py, size, a + Math.PI * 0.5, col, 0.94, rng() > 0.35);
    }

    const innerCount = Math.floor(10 + radius * 0.16);
    for (let i = 0; i < innerCount; i++) {
      const f = i / innerCount;
      const a = i * golden;
      const r = radius * (0.12 + Math.sqrt(f) * 0.30);
      const px = bx + Math.cos(a) * r;
      const py = by + Math.sin(a) * r * tiltY - radius * 0.09;
      const size = clamp(radius * (0.32 + (1 - f) * 0.12), 11.5, 27);
      const col = palette.inner[Math.floor(rng() * palette.inner.length)];
      drawGlyphA(ctx, px, py, size, a + Math.PI * 0.42, col, 0.97, true);
    }

    if (glowCore) {
      ctx.save();
      ctx.shadowColor = '#ff7cc8';
      ctx.shadowBlur = 9;
      const coreCount = 6;
      for (let i = 0; i < coreCount; i++) {
        const a = i * golden;
        const r = radius * (0.05 + (i / coreCount) * 0.16);
        const px = bx + Math.cos(a) * r;
        const py = by + Math.sin(a) * r * tiltY - radius * 0.1;
        const col = i % 2 === 0 ? '#fff7d6' : '#ffffff';
        drawGlyphA(ctx, px, py, clamp(radius * 0.28, 11, 23), a, col, 0.98, true);
      }
      ctx.restore();
    }
  }

  function buildBouquetLayers(viewW, viewH, dpr) {
    const rng = createRng(20261127);
    const isPortrait = viewH > viewW * 1.15;

    const U = isPortrait
      ? Math.min(viewW * 1.04, viewH * 0.66)
      : Math.min(viewW * 0.92, viewH * 0.82);
    const stemH = U * 0.36;
    const crownW = U * 0.86;
    const crownH = U * 0.58;

    const leafDark = ['#064e3b', '#065f46', '#047857', '#10b981', '#34d399'];
    const leafBright = ['#065f46', '#047857', '#10b981', '#34d399', '#6ee7b7'];

    // --- LAYER 0A: Clustered Green 'a' Sprouts ---
    const l0A = makeLayerCanvas(U * 0.38, U * 0.25, dpr, U * 0.19, U * 0.24);
    {
      const ctx = l0A.ctx;
      const ox = l0A.pivotX;
      const oy = l0A.pivotY;
      const shoots = [
        { dx: -U * 0.06,  dy: -U * 0.115, cx: -U * 0.028, cy: -U * 0.06, w: U * 0.024 },
        { dx: -U * 0.024, dy: -U * 0.155, cx: -U * 0.02,  cy: -U * 0.08, w: U * 0.026 },
        { dx: 0,          dy: -U * 0.17,  cx: U * 0.008,  cy: -U * 0.09, w: U * 0.028 },
        { dx: U * 0.028,  dy: -U * 0.15,  cx: U * 0.022,  cy: -U * 0.075, w: U * 0.026 },
        { dx: U * 0.062,  dy: -U * 0.11,  cx: U * 0.03,   cy: -U * 0.055, w: U * 0.024 }
      ];
      shoots.forEach((s) => {
        drawTypographicLeaf(ctx, ox, oy, ox + s.cx, oy + s.cy, ox + s.dx, oy + s.dy, s.w, leafBright, rng, 0.72);
      });
    }

    // --- LAYER 0B: Bundled Multi-Stem Base ---
    const l0B = makeLayerCanvas(U * 0.46, stemH, dpr, U * 0.23, stemH);
    {
      const ctx = l0B.ctx;
      const ox = l0B.pivotX;
      const h = l0B.h;
      const stemCount = 9;

      for (let s = 0; s < stemCount; s++) {
        const frac = (s / (stemCount - 1)) * 2 - 1;
        const startX = ox + frac * U * 0.05;
        const waistX = ox + frac * U * 0.03;
        const endX = ox + frac * U * 0.13;
        const c1x = waistX + frac * U * 0.015;
        const c1y = h * 0.56;
        const segs = 22;

        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const mt = 1 - t;
          const px = mt * mt * startX + 2 * mt * t * c1x + t * t * endX;
          const py = mt * mt * (h - 3) + 2 * mt * t * c1y + t * t * 7;
          const tx = 2 * mt * (c1x - startX) + 2 * t * (endX - c1x);
          const ty = 2 * mt * (c1y - (h - 3)) + 2 * t * (7 - c1y);
          const ang = Math.atan2(ty, tx);

          const isEdge = Math.abs(frac) > 0.6;
          const col = isEdge
            ? (rng() > 0.45 ? '#34d399' : '#10b981')
            : (rng() > 0.5 ? '#047857' : '#065f46');
          const size = clamp(12.5 + (1 - Math.abs(frac) * 0.22) * 7.5 + (rng() - 0.5) * 2.5, 11.5, 22);
          drawGlyphA(ctx, px, py, size, ang + Math.PI * 0.5, col, 0.92, rng() > 0.5);
        }
      }

      const waistY = h * 0.54;
      for (let i = 0; i < 16; i++) {
        const f = (i / 15) * 2 - 1;
        const px = ox + f * U * 0.06;
        const py = waistY + Math.cos(f * Math.PI * 0.5) * 4 + (rng() - 0.5) * 4;
        const col = i % 3 === 0 ? '#f9a8d4' : '#db2777';
        drawGlyphA(ctx, px, py, 14 + rng() * 4, f * 0.35, col, 0.95, true);
      }

      drawTypographicLeaf(ctx, ox - U * 0.02, h - 4, ox - U * 0.09, h * 0.82, ox - U * 0.16, h * 0.72, U * 0.038, leafDark, rng, 0.75);
      drawTypographicLeaf(ctx, ox + U * 0.02, h - 4, ox + U * 0.09, h * 0.82, ox + U * 0.16, h * 0.72, U * 0.038, leafDark, rng, 0.75);
    }

    // --- LAYER 1D: Back Foliage Collar ---
    const l1D = makeLayerCanvas(crownW * 1.14, crownH * 0.94, dpr, crownW * 0.57, crownH * 0.88);
    {
      const ctx = l1D.ctx;
      const ox = l1D.pivotX;
      const oy = l1D.pivotY;
      const backFronds = [
        { a: -1.18, len: U * 0.42, w: U * 0.072, bend: -0.22 },
        { a: -0.78, len: U * 0.46, w: U * 0.076, bend: -0.14 },
        { a: -0.38, len: U * 0.48, w: U * 0.074, bend: -0.06 },
        { a: 0.0,   len: U * 0.49, w: U * 0.078, bend: 0.02 },
        { a: 0.38,  len: U * 0.48, w: U * 0.074, bend: 0.06 },
        { a: 0.78,  len: U * 0.46, w: U * 0.076, bend: 0.14 },
        { a: 1.18,  len: U * 0.42, w: U * 0.072, bend: 0.22 }
      ];
      backFronds.forEach((f) => {
        const ex = ox + Math.sin(f.a) * f.len;
        const ey = oy - Math.cos(f.a) * f.len;
        const cx = ox + Math.sin(f.a + f.bend) * f.len * 0.56;
        const cy = oy - Math.cos(f.a + f.bend) * f.len * 0.56;
        drawTypographicLeaf(ctx, ox, oy, cx, cy, ex, ey, f.w, leafDark, rng, 0.82);
      });
    }

    // --- LAYER 1A & 1B: Left & Right Wrapping 'a' Leaf Clusters ---
    const leafBoxW = U * 0.48;
    const leafBoxH = U * 0.52;
    const l1A = makeLayerCanvas(leafBoxW, leafBoxH, dpr, leafBoxW * 0.82, leafBoxH * 0.92);
    const l1B = makeLayerCanvas(leafBoxW, leafBoxH, dpr, leafBoxW * 0.18, leafBoxH * 0.92);

    const buildWrapWing = (layer, dir) => {
      const ctx = layer.ctx;
      const ox = layer.pivotX;
      const oy = layer.pivotY;
      const specs = [
        { cx: dir * U * 0.18, cy: -U * 0.18, ex: dir * U * 0.11, ey: -U * 0.41, w: U * 0.08, cols: leafBright },
        { cx: dir * U * 0.25, cy: -U * 0.14, ex: dir * U * 0.22, ey: -U * 0.34, w: U * 0.07, cols: leafDark },
        { cx: dir * U * 0.12, cy: -U * 0.20, ex: dir * U * 0.03, ey: -U * 0.43, w: U * 0.064, cols: leafBright }
      ];
      specs.forEach((s) => {
        drawTypographicLeaf(ctx, ox, oy, ox + s.cx, oy + s.cy, ox + s.ex, oy + s.ey, s.w, s.cols, rng, 0.92);
      });
    };
    buildWrapWing(l1A, -1);
    buildWrapWing(l1B, 1);

    // --- LAYER 1C: Front Center Enclosing 'a' Leaf Shield ---
    const l1C = makeLayerCanvas(U * 0.38, U * 0.48, dpr, U * 0.19, U * 0.45);
    {
      const ctx = l1C.ctx;
      const ox = l1C.pivotX;
      const oy = l1C.pivotY;
      drawTypographicLeaf(ctx, ox, oy, ox - U * 0.055, oy - U * 0.19, ox - U * 0.015, oy - U * 0.37, U * 0.064, leafDark, rng, 0.88);
      drawTypographicLeaf(ctx, ox, oy, ox + U * 0.055, oy - U * 0.19, ox + U * 0.015, oy - U * 0.37, U * 0.064, leafDark, rng, 0.88);
      drawTypographicLeaf(ctx, ox, oy, ox, oy - U * 0.21, ox, oy - U * 0.39, U * 0.076, leafBright, rng, 0.95);
    }

    const palOuter = {
      outer: ['#701a45', '#831843', '#9d174d'],
      mid: ['#be185d', '#db2777', '#e11d48'],
      inner: ['#ec4899', '#f472b6', '#fb7185']
    };
    const palMid = {
      outer: ['#9d174d', '#be185d', '#db2777'],
      mid: ['#ec4899', '#f472b6', '#fb7185'],
      inner: ['#f9a8d4', '#fbcfe8', '#fda4af']
    };
    const palCrown = {
      outer: ['#db2777', '#ec4899', '#f472b6'],
      mid: ['#f9a8d4', '#fbcfe8', '#fce7f3'],
      inner: ['#fce7f3', '#fff1f2', '#ffffff']
    };

    // --- LAYER 2L & 2R: Outer Bouquet Blossoms ---
    const l2L = makeLayerCanvas(crownW * 0.68, crownH, dpr, crownW * 0.58, crownH * 0.9);
    const l2R = makeLayerCanvas(crownW * 0.68, crownH, dpr, crownW * 0.10, crownH * 0.9);

    const buildOuterWing = (layer, dir) => {
      const ctx = layer.ctx;
      const ox = layer.pivotX;
      const oy = layer.pivotY;
      const blooms = [
        { x: dir * U * 0.28, y: -U * 0.17, r: U * 0.106, tilt: 0.84 },
        { x: dir * U * 0.24, y: -U * 0.30, r: U * 0.104, tilt: 0.86 },
        { x: dir * U * 0.14, y: -U * 0.39, r: U * 0.098, tilt: 0.88 },
        { x: dir * U * 0.17, y: -U * 0.13, r: U * 0.090, tilt: 0.80 }
      ];
      blooms.forEach((b) => {
        drawTypographicBlossom(ctx, ox + b.x, oy + b.y, b.r, palOuter, rng, b.tilt, false);
      });
    };
    buildOuterWing(l2L, -1);
    buildOuterWing(l2R, 1);

    // --- LAYER 3: Mid Bouquet Blossoms ---
    const l3 = makeLayerCanvas(crownW * 1.04, crownH, dpr, crownW * 0.52, crownH * 0.9);
    {
      const ctx = l3.ctx;
      const ox = l3.pivotX;
      const oy = l3.pivotY;
      const midBlooms = [
        { x: -U * 0.18, y: -U * 0.24, r: U * 0.104 },
        { x:  U * 0.18, y: -U * 0.24, r: U * 0.104 },
        { x: -U * 0.10, y: -U * 0.35, r: U * 0.106 },
        { x:  U * 0.10, y: -U * 0.35, r: U * 0.106 },
        { x: -U * 0.11, y: -U * 0.15, r: U * 0.096 },
        { x:  U * 0.11, y: -U * 0.15, r: U * 0.096 },
        { x:  0,        y: -U * 0.40, r: U * 0.104 }
      ];
      midBlooms.forEach((b) => {
        drawTypographicBlossom(ctx, ox + b.x, oy + b.y, b.r, palMid, rng, 0.86, false);
      });
    }

    // --- LAYER 4: Inner & Crown Bouquet Blossoms ---
    const l4 = makeLayerCanvas(crownW * 0.82, crownH, dpr, crownW * 0.41, crownH * 0.9);
    {
      const ctx = l4.ctx;
      const ox = l4.pivotX;
      const oy = l4.pivotY;
      const crownBlooms = [
        { x: -U * 0.085, y: -U * 0.25, r: U * 0.098, glow: true },
        { x:  U * 0.085, y: -U * 0.25, r: U * 0.098, glow: true },
        { x:  0,         y: -U * 0.17, r: U * 0.096, glow: true },
        { x:  0,         y: -U * 0.31, r: U * 0.114, glow: true }
      ];
      crownBlooms.forEach((b) => {
        drawTypographicBlossom(ctx, ox + b.x, oy + b.y, b.r, palCrown, rng, 0.88, b.glow);
      });
    }

    return { U, stemH, l0A, l0B, l1D, l1A, l1B, l1C, l2L, l2R, l3, l4 };
  }

  /* ========================================================================
   * 5. TARGET GEOMETRY SAMPLERS (Adaptive Spacing for Large Readable Letters)
   * ======================================================================== */

  function sampleTextTargets(viewW, viewH) {
    const isPortrait = viewH > viewW * 1.15;
    const temp = document.createElement('canvas');
    const padW = Math.min(Math.floor(viewW), 1400);
    const padH = Math.min(Math.floor(viewH * (isPortrait ? 0.40 : 0.46)), 520);
    temp.width = Math.max(300, padW);
    temp.height = Math.max(170, padH);
    const ctx = temp.getContext('2d', { willReadFrequently: true });

    const line1 = 'Love u a lot';
    const line2 = 'isell';

    const targetPoints = viewW < 480 ? 340 : (viewW < 768 ? 480 : HERO_TARGET_DESKTOP);
    const minPoints = Math.floor(targetPoints * 0.85);
    const maxPoints = Math.min(HERO_POOL_MAX, Math.ceil(targetPoints * 1.14));

    const refSize = 100;
    ctx.font = `800 ${refSize}px Georgia, "Times New Roman", serif`;
    const m1 = ctx.measureText(line1).width;
    const m2 = ctx.measureText(line2).width;

    const maxW = temp.width * (isPortrait ? 0.90 : 0.84);
    const sizeByW1 = (maxW / m1) * refSize;
    const sizeByW2 = ((temp.width * (isPortrait ? 0.64 : 0.56)) / m2) * refSize;
    const sizeByH = temp.height * 0.34;

    const fontSize1 = Math.max(28, Math.min(sizeByW1, sizeByH));
    const fontSize2 = Math.max(34, Math.min(sizeByW2, fontSize1 * 1.28, temp.height * 0.42));

    ctx.clearRect(0, 0, temp.width, temp.height);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const centerX = temp.width * 0.5;
    const y1 = temp.height * 0.31;
    const y2 = temp.height * 0.72;

    ctx.font = `800 ${fontSize1.toFixed(1)}px Georgia, "Times New Roman", serif`;
    ctx.fillText(line1, centerX, y1);

    ctx.font = `italic 800 ${fontSize2.toFixed(1)}px Georgia, "Times New Roman", serif`;
    ctx.fillText(line2, centerX, y2);

    const imgData = ctx.getImageData(0, 0, temp.width, temp.height).data;
    const w = temp.width;
    const h = temp.height;

    let filled = 0;
    for (let i = 3; i < imgData.length; i += 4) {
      if (imgData[i] > 120) filled++;
    }

    let step = Math.max(3, Math.floor(Math.sqrt(filled / targetPoints)));
    let raw = [];

    for (let attempt = 0; attempt < 8; attempt++) {
      raw = [];
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const alpha = imgData[(y * w + x) * 4 + 3];
          if (alpha > 120) {
            raw.push({ x, y });
          }
        }
      }
      if (raw.length > maxPoints && step < 18) {
        step++;
      } else if (raw.length < minPoints && step > 2) {
        step--;
      } else {
        break;
      }
    }

    let chosen = raw;
    if (raw.length > maxPoints) {
      chosen = [];
      const stride = raw.length / targetPoints;
      for (let i = 0; i < targetPoints; i++) {
        chosen.push(raw[Math.floor(i * stride)]);
      }
    }

    const offsetX = (viewW - temp.width) * 0.5;
    const skyCenterY = viewH * (isPortrait ? 0.27 : 0.255);
    const offsetY = skyCenterY - temp.height * 0.5;

    const points = chosen.map((p) => ({
      x: p.x + offsetX,
      y: p.y + offsetY
    }));

    points.sort((a, b) => (a.x + a.y * 0.18) - (b.x + b.y * 0.18));
    return points;
  }

  function generateHeartTargets(count, viewW, viewH) {
    const isPortrait = viewH > viewW * 1.15;
    const cx = viewW * 0.5;
    const cy = viewH * (isPortrait ? 0.28 : 0.265);
    const scale = isPortrait
      ? Math.min(viewW * 0.021, viewH * 0.0125)
      : Math.min(viewW * 0.0175, viewH * 0.0138);
    const rng = createRng(99412);
    const pts = new Array(count);

    for (let i = 0; i < count; i++) {
      const f = i / count;
      let t;
      let radial;

      if (f < 0.70) {
        t = (f / 0.70) * TWO_PI;
        radial = 0.96 + (rng() - 0.5) * 0.07;
      } else if (f < 0.90) {
        t = ((f - 0.70) / 0.20) * TWO_PI;
        radial = 0.78 + rng() * 0.13;
      } else {
        t = rng() * TWO_PI;
        radial = 0.36 + Math.sqrt(rng()) * 0.42;
      }

      const sinT = Math.sin(t);
      const hx = 16 * sinT * sinT * sinT;
      const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));

      pts[i] = {
        x: cx + hx * scale * radial,
        y: cy + hy * scale * radial
      };
    }

    pts.sort((a, b) => (a.x + a.y * 0.18) - (b.x + b.y * 0.18));
    return pts;
  }

  /* ========================================================================
   * 6. MAIN APPLICATION ENGINE
   * ======================================================================== */

  const sharpCanvas = document.getElementById('flower-sharp');
  const blurredCanvas = document.getElementById('flower-blurred');
  const fxCanvas = document.getElementById('fx-canvas');

  const sharpCtx = sharpCanvas.getContext('2d', { alpha: true });
  const blurredCtx = blurredCanvas.getContext('2d', { alpha: true });
  const fxCtx = fxCanvas.getContext('2d', { alpha: true });

  const muteBtn = document.getElementById('mute-btn');
  const replayBtn = document.getElementById('replay-btn');

  const sound = new SoundEngine();
  const sprites = createSpriteAtlas();

  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let isPortrait = viewH > viewW * 1.15;
  let DPR = Math.min(window.devicePixelRatio || 1, 1.5);

  let bouquet = null;
  let heroCount = HERO_TARGET_DESKTOP;

  const heroPool = new Array(HERO_POOL_MAX);
  for (let i = 0; i < HERO_POOL_MAX; i++) {
    heroPool[i] = {
      active: false,
      x: 0, y: 0,
      vx: 0, vy: 0,
      hx: 0, hy: 0,
      tx: 0, ty: 0,
      sx: 0, sy: 0,
      cx: 0, cy: 0,
      size: 11,
      letterSize: 20,
      orbIdx: i % 4,
      letterIdx: i % LETTERS.length,
      shadeIdx: i % 3,
      phase: (i * 1.618) % TWO_PI,
      morphDelay: 0,
      morphDur: 2.3
    };
  }

  const celebPool = new Array(CELEB_POOL_MAX);
  for (let i = 0; i < CELEB_POOL_MAX; i++) {
    celebPool[i] = {
      active: false,
      kind: KIND_DUST,
      x: 0, y: 0,
      vx: 0, vy: 0,
      ay: 0,
      drag: 0.98,
      life: 0,
      maxLife: 1,
      size: 8,
      spriteIdx: 0,
      alpha: 1,
      phase: Math.random() * TWO_PI
    };
  }

  const rocketPool = new Array(ROCKET_POOL_MAX);
  for (let i = 0; i < ROCKET_POOL_MAX; i++) {
    rocketPool[i] = {
      active: false,
      x: 0, y: 0,
      sx: 0, sy: 0,
      tx: 0, ty: 0,
      elapsed: 0,
      flightDur: 1.0,
      holdDur: 0,
      orbIdx: 0,
      isCenterpiece: false,
      trailAccum: 0,
      burstCount: 38
    };
  }

  let fountainCursor = 0;
  let fwCursor = 0;

  const state = {
    phase: PHASES.IDLE,
    phaseTime: 0,
    totalTime: 0,
    bouquetFrozen: false,
    fountainIntensity: 0,
    fountainSpawnAccum: 0,
    flashAlpha: 0,
    flashX: 0,
    flashY: 0,
    flashScale: 1,
    climaxStepMask: 0,
    centerpieceDetonated: false,
    lastFrameTime: 0,
    rafId: 0
  };

  /* ------------------------------------------------------------------------
   * Resize & Asset Initialization
   * ------------------------------------------------------------------------ */
  function resizeAll(preserveVisuals = true) {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    isPortrait = viewH > viewW * 1.15;
    DPR = Math.min(window.devicePixelRatio || 1, 1.5);

    const pw = Math.round(viewW * DPR);
    const ph = Math.round(viewH * DPR);

    [sharpCanvas, blurredCanvas, fxCanvas].forEach((c) => {
      c.width = pw;
      c.height = ph;
    });

    sharpCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
    blurredCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
    fxCtx.setTransform(DPR, 0, 0, DPR, 0, 0);

    bouquet = buildBouquetLayers(viewW, viewH, DPR);

    const textPts = sampleTextTargets(viewW, viewH);
    heroCount = textPts.length;
    const heartPts = generateHeartTargets(heroCount, viewW, viewH);

    const baseLetterSize = isPortrait
      ? clamp(viewW * 0.045, 16, 22)
      : clamp(Math.min(viewW, viewH) * 0.033, 19, 27);
    const baseOrbSize = clamp(Math.min(viewW, viewH) * 0.020, 9.5, 15);

    for (let i = 0; i < HERO_POOL_MAX; i++) {
      const p = heroPool[i];
      if (i < heroCount) {
        p.hx = heartPts[i].x;
        p.hy = heartPts[i].y;
        p.tx = textPts[i].x;
        p.ty = textPts[i].y;
        p.size = baseOrbSize * (0.8 + ((i * 19) % 10) * 0.042);
        p.letterSize = baseLetterSize * (0.90 + ((i * 13) % 7) * 0.036);

        if (preserveVisuals && p.active) {
          if (state.phase === PHASES.HEART) {
            p.x = p.hx;
            p.y = p.hy;
          } else if (state.phase === PHASES.RESTING) {
            p.x = p.tx;
            p.y = p.ty;
          }
        }
      } else {
        p.active = false;
      }
    }

    if (preserveVisuals && state.bouquetFrozen) {
      renderBouquetSharp(1, 0, 1, 1, 0, isPortrait ? 0.96 : 0.94, viewH * 0.028, 0);
      copySharpToBlurredOnce();
    }
  }

  // Blur halus + sedikit gelap dibuat SEKALI di canvas (turun-skala lalu naik-skala),
  // menggantikan CSS filter:blur yang dihitung ulang GPU di setiap frame dan bikin lag.
  const BLUR_FACTORS = [3, 8, 20];
  const blurSteps = BLUR_FACTORS.map(() => document.createElement('canvas'));

  function copySharpToBlurredOnce() {
    const W = blurredCanvas.width;
    const H = blurredCanvas.height;
    const dims = BLUR_FACTORS.map((f) => [Math.max(4, Math.round(W / f)), Math.max(4, Math.round(H / f))]);
    const ctxs = blurSteps.map((cv, i) => {
      cv.width = dims[i][0];
      cv.height = dims[i][1];
      const g = cv.getContext('2d');
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';
      g.clearRect(0, 0, cv.width, cv.height);
      return g;
    });

    // turun-skala bertahap
    ctxs[0].drawImage(sharpCanvas, 0, 0, W, H, 0, 0, dims[0][0], dims[0][1]);
    for (let i = 1; i < blurSteps.length; i++) {
      const prev = blurSteps[i - 1];
      ctxs[i].drawImage(prev, 0, 0, prev.width, prev.height, 0, 0, dims[i][0], dims[i][1]);
    }
    // naik-skala bertahap agar halus
    for (let i = blurSteps.length - 1; i >= 1; i--) {
      const small = blurSteps[i];
      const big = blurSteps[i - 1];
      ctxs[i - 1].clearRect(0, 0, big.width, big.height);
      ctxs[i - 1].drawImage(small, 0, 0, small.width, small.height, 0, 0, big.width, big.height);
    }

    blurredCtx.save();
    blurredCtx.setTransform(1, 0, 0, 1, 0, 0);
    blurredCtx.clearRect(0, 0, W, H);
    blurredCtx.imageSmoothingEnabled = true;
    blurredCtx.imageSmoothingQuality = 'high';
    blurredCtx.drawImage(blurSteps[0], 0, 0, blurSteps[0].width, blurSteps[0].height, 0, 0, W, H);
    // setara brightness(0.72) tanpa mengubah bentuk transparansi
    blurredCtx.globalCompositeOperation = 'source-atop';
    blurredCtx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    blurredCtx.fillRect(0, 0, W, H);
    blurredCtx.restore();
  }

  /* ------------------------------------------------------------------------
   * Pool Spawners
   * ------------------------------------------------------------------------ */
  function seedAmbientDust() {
    for (let i = 0; i < DUST_COUNT; i++) {
      const p = celebPool[DUST_START + i];
      p.active = true;
      p.kind = KIND_DUST;
      p.x = Math.random() * viewW;
      p.y = viewH * (0.14 + Math.random() * 0.82);
      p.vx = (Math.random() - 0.5) * 14;
      p.vy = -4 - Math.random() * 11;
      p.ay = 0;
      p.drag = 0.99;
      p.life = Math.random() * 6;
      p.maxLife = 6 + Math.random() * 6;
      p.size = 5 + Math.random() * 7;
      p.spriteIdx = i % 4;
      p.alpha = 0.22 + Math.random() * 0.35;
    }
  }

  function spawnFountainDroplet(originX, originY, vx, vy, size, spriteIdx, maxLife) {
    const p = celebPool[FOUNTAIN_START + fountainCursor];
    fountainCursor = (fountainCursor + 1) % FOUNTAIN_COUNT;

    p.active = true;
    p.kind = KIND_FOUNTAIN;
    p.x = originX;
    p.y = originY;
    p.vx = vx;
    p.vy = vy;
    p.ay = (isPortrait ? Math.min(viewH, viewW * 1.65) : viewH) * 0.42;
    p.drag = 0.992;
    p.life = 0;
    p.maxLife = maxLife;
    p.size = size;
    p.spriteIdx = spriteIdx;
    p.alpha = 0.85;
  }

  function spawnFwParticle(kind, x, y, vx, vy, ay, drag, size, spriteIdx, maxLife, alpha) {
    const p = celebPool[FW_START + fwCursor];
    fwCursor = (fwCursor + 1) % FW_COUNT;

    p.active = true;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.ay = ay;
    p.drag = drag;
    p.life = 0;
    p.maxLife = maxLife;
    p.size = size;
    p.spriteIdx = spriteIdx;
    p.alpha = alpha;
  }

  function launchRocket(startX, startY, targetX, targetY, flightDur, holdDur, orbIdx, burstCount, isCenterpiece) {
    for (let i = 0; i < ROCKET_POOL_MAX; i++) {
      const r = rocketPool[i];
      if (!r.active) {
        r.active = true;
        r.x = startX;
        r.y = startY;
        r.sx = startX;
        r.sy = startY;
        r.tx = targetX;
        r.ty = targetY;
        r.elapsed = 0;
        r.flightDur = flightDur;
        r.holdDur = holdDur;
        r.orbIdx = orbIdx;
        r.burstCount = burstCount;
        r.isCenterpiece = isCenterpiece;
        r.trailAccum = 0;
        sound.playRocketLaunch(isCenterpiece);
        return;
      }
    }
  }

  function triggerStandardBurst(x, y, count, primaryOrbIdx) {
    const speedScale = Math.min(viewW, viewH) * 0.24;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TWO_PI + (Math.random() - 0.5) * 0.14;
      const spd = speedScale * (0.35 + Math.random() * 0.72);
      const orbIdx = i % 3 === 0 ? 3 : primaryOrbIdx;
      spawnFwParticle(
        KIND_FW_BURST,
        x, y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        viewH * 0.12,
        0.955,
        8 + Math.random() * 8,
        orbIdx,
        1.15 + Math.random() * 0.65,
        0.98
      );
    }
    state.flashX = x;
    state.flashY = y;
    state.flashAlpha = 0.55;
    state.flashScale = Math.min(viewW, viewH) * 0.42;
    sound.playFireworkBoom(0.82);
  }

  function triggerCenterpieceDetonation(x, y) {
    state.centerpieceDetonated = true;

    state.flashX = x;
    state.flashY = y;
    state.flashAlpha = 0.96;
    state.flashScale = Math.min(viewW, viewH) * 0.85;
    sound.playFireworkBoom(1.25);

    const burstSpeed = Math.min(viewW, viewH) * 0.29;
    for (let i = 0; i < heroCount; i++) {
      const p = heroPool[i];
      p.active = true;
      p.x = x;
      p.y = y;

      const dx = p.hx - x;
      const dy = p.hy - y;
      const dist = Math.hypot(dx, dy) || 1;
      const jitter = (Math.random() - 0.5) * 0.55;
      const baseAngle = Math.atan2(dy, dx) + jitter;
      const spd = burstSpeed * (0.55 + Math.random() * 0.7) + dist * 0.45;

      p.vx = Math.cos(baseAngle) * spd;
      p.vy = Math.sin(baseAngle) * spd;
    }

    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * TWO_PI + Math.random() * 0.1;
      const spd = Math.min(viewW, viewH) * (0.28 + Math.random() * 0.18);
      spawnFwParticle(
        KIND_FW_BURST,
        x, y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        viewH * 0.09,
        0.952,
        10 + Math.random() * 7,
        i % 2 === 0 ? 2 : 3,
        1.4 + Math.random() * 0.6,
        0.95
      );
    }
  }

  /* ------------------------------------------------------------------------
   * Phase Transitions
   * ------------------------------------------------------------------------ */
  function enterPhase(nextPhase) {
    state.phase = nextPhase;
    state.phaseTime = 0;

    switch (nextPhase) {
      case PHASES.SPROUTING:
        state.bouquetFrozen = false;
        state.fountainIntensity = 0;
        state.climaxStepMask = 0;
        state.centerpieceDetonated = false;
        seedAmbientDust();
        sound.startSprouting();
        sound.startMusic();
        break;

      case PHASES.GROWING_CLOSING:
        sound.startGrowingClosing();
        break;

      case PHASES.BUD_TENSE:
        sound.startBudTense();
        break;

      case PHASES.BLOOMING_BOUQUET:
        sound.startBloomingBouquet();
        break;

      case PHASES.SILENCE_HOLD:
        renderBouquetSharp(1, 0, 1, 1, 0, isPortrait ? 0.96 : 0.94, viewH * 0.028, 0);
        copySharpToBlurredOnce();
        state.bouquetFrozen = true;

        sharpCanvas.classList.add('is-faded');
        blurredCanvas.classList.add('is-visible', 'is-breathing');
        sound.triggerSilenceDrop();
        break;

      case PHASES.STAGED_CLIMAX:
        state.climaxStepMask = 0;
        state.centerpieceDetonated = false;
        sound.startFountains();
        break;

      case PHASES.HEART:
        sound.playHeartShimmer();
        break;

      case PHASES.MORPH_TEXT: {
        const midX = viewW * 0.5;
        const midY = viewH * 0.27;
        for (let i = 0; i < heroCount; i++) {
          const p = heroPool[i];
          p.sx = p.x;
          p.sy = p.y;
          const mx = (p.sx + p.tx) * 0.5;
          const my = (p.sy + p.ty) * 0.5;
          const dx = p.tx - p.sx;
          const dy = p.ty - p.sy;
          const bend = ((i % 2 === 0 ? 1 : -1) * 0.16) + ((mx - midX) / viewW) * 0.12;
          p.cx = mx - dy * bend;
          p.cy = my + dx * bend - Math.abs(my - midY) * 0.12;

          const waveFrac = i / heroCount;
          p.morphDelay = waveFrac * 0.72;
          p.morphDur = 2.05 + ((i * 29) % 10) * 0.068;
        }
        sound.playResolutionAndAmbientLoop();
        break;
      }

      case PHASES.RESTING:
        replayBtn.classList.add('is-visible');
        notifyParent('BUKET_RESTING');
        break;
    }
  }

  /* ------------------------------------------------------------------------
   * Bouquet Renderer (#flower-sharp)
   * ------------------------------------------------------------------------ */
  function renderBouquetSharp(
    stemGrow,
    leafClose,
    leafOpen,
    bloomProg,
    budPulse,
    camScale,
    camPanY,
    swayAngle
  ) {
    if (!bouquet) return;
    const ctx = sharpCtx;
    const b = bouquet;

    ctx.clearRect(0, 0, viewW, viewH);

    const cx = viewW * 0.5;
    const groundY = viewH * 0.992;

    ctx.save();
    ctx.translate(cx, groundY + camPanY);
    ctx.scale(camScale, camScale);

    const sproutScale = smoothstep(0.0, 0.26, stemGrow);
    if (sproutScale > 0.005) {
      const s = 0.22 + sproutScale * 0.85;
      ctx.save();
      ctx.rotate(swayAngle * 1.15);
      ctx.scale(s, s);
      ctx.globalAlpha = smoothstep(0.0, 0.12, stemGrow);
      ctx.drawImage(b.l0A.canvas, -b.l0A.pivotX, -b.l0A.pivotY, b.l0A.w, b.l0A.h);
      ctx.restore();
    }

    const stemFrac = smoothstep(0.16, 1.0, stemGrow);
    const calyxY = -b.stemH * stemFrac;

    if (stemFrac > 0.01) {
      const srcH = Math.max(1, b.l0B.canvas.height * stemFrac);
      const dstH = b.l0B.h * stemFrac;
      ctx.save();
      ctx.rotate(swayAngle * 0.65);
      ctx.globalAlpha = smoothstep(0.16, 0.30, stemGrow);
      ctx.drawImage(
        b.l0B.canvas,
        0, 0, b.l0B.canvas.width, srcH,
        -b.l0B.pivotX, -dstH, b.l0B.w, dstH
      );
      ctx.restore();
    }

    const swayTipX = Math.sin(swayAngle * 0.65) * Math.abs(calyxY);
    ctx.translate(swayTipX, calyxY);
    ctx.rotate(swayAngle * 0.5);

    const leafPresence = smoothstep(0.32, 0.72, stemGrow);
    const wingAngle = lerp(0.22, -0.44, leafClose) + leafOpen * 0.68;
    const wingScaleX = lerp(0.95, 0.76, leafClose) + leafOpen * 0.30;
    const wingScaleY = lerp(0.35, 1.0, leafPresence) * (1 + leafOpen * 0.06);

    const backReveal = smoothstep(0.0, 0.55, bloomProg);
    if (backReveal > 0.01) {
      const bs = 0.42 + easeOutCubic(backReveal) * 0.62;
      ctx.save();
      ctx.scale(bs, bs);
      ctx.globalAlpha = backReveal * 0.94;
      ctx.drawImage(b.l1D.canvas, -b.l1D.pivotX, -b.l1D.pivotY, b.l1D.w, b.l1D.h);
      ctx.restore();
    }

    const outerP = smoothstep(0.08, 0.62, bloomProg);
    if (outerP > 0.005) {
      const e = easeOutCubic(outerP);
      const fanRot = lerp(0.52, 0.0, e);
      const sx = 0.28 + e * 0.74;
      const sy = 0.30 + e * 0.72;
      const liftY = (1 - e) * b.U * 0.04;

      ctx.save();
      ctx.translate(0, liftY);
      ctx.rotate(fanRot);
      ctx.scale(sx, sy);
      ctx.globalAlpha = smoothstep(0.08, 0.28, bloomProg);
      ctx.drawImage(b.l2L.canvas, -b.l2L.pivotX, -b.l2L.pivotY, b.l2L.w, b.l2L.h);
      ctx.restore();

      ctx.save();
      ctx.translate(0, liftY);
      ctx.rotate(-fanRot);
      ctx.scale(sx, sy);
      ctx.globalAlpha = smoothstep(0.08, 0.28, bloomProg);
      ctx.drawImage(b.l2R.canvas, -b.l2R.pivotX, -b.l2R.pivotY, b.l2R.w, b.l2R.h);
      ctx.restore();
    }

    const midP = smoothstep(0.28, 0.82, bloomProg);
    if (midP > 0.005) {
      const e = easeOutCubic(midP);
      const sx = 0.24 + e * 0.78;
      const sy = 0.28 + e * 0.74;
      ctx.save();
      ctx.translate(0, (1 - e) * b.U * 0.05);
      ctx.scale(sx, sy);
      ctx.globalAlpha = smoothstep(0.28, 0.48, bloomProg);
      ctx.drawImage(b.l3.canvas, -b.l3.pivotX, -b.l3.pivotY, b.l3.w, b.l3.h);
      ctx.restore();
    }

    const crownP = smoothstep(0.50, 1.0, bloomProg);
    if (crownP > 0.005) {
      const e = easeOutCubic(crownP);
      const s = 0.22 + e * 0.80;
      ctx.save();
      ctx.translate(0, (1 - e) * b.U * 0.04);
      ctx.scale(s, s);
      ctx.globalAlpha = smoothstep(0.50, 0.72, bloomProg);
      ctx.drawImage(b.l4.canvas, -b.l4.pivotX, -b.l4.pivotY, b.l4.w, b.l4.h);
      ctx.restore();
    }

    if (budPulse > 0.01) {
      const glowSize = b.U * (0.34 + budPulse * 0.24);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = budPulse * 0.75;
      ctx.drawImage(
        sprites.flash,
        -glowSize * 0.5,
        -b.U * 0.24 - glowSize * 0.5,
        glowSize,
        glowSize
      );
      ctx.restore();
    }

    if (leafPresence > 0.01) {
      const aAlpha = smoothstep(0.32, 0.52, stemGrow);
      const dropY = leafOpen * b.U * 0.045;

      ctx.save();
      ctx.translate(-b.U * 0.015, dropY);
      ctx.rotate(-wingAngle);
      ctx.scale(wingScaleX, wingScaleY);
      ctx.globalAlpha = aAlpha;
      ctx.drawImage(b.l1A.canvas, -b.l1A.pivotX, -b.l1A.pivotY, b.l1A.w, b.l1A.h);
      ctx.restore();

      ctx.save();
      ctx.translate(b.U * 0.015, dropY);
      ctx.rotate(wingAngle);
      ctx.scale(wingScaleX, wingScaleY);
      ctx.globalAlpha = aAlpha;
      ctx.drawImage(b.l1B.canvas, -b.l1B.pivotX, -b.l1B.pivotY, b.l1B.w, b.l1B.h);
      ctx.restore();
    }

    const frontPresence = smoothstep(0.42, 0.78, stemGrow);
    if (frontPresence > 0.01) {
      const fScaleX = lerp(0.72, 1.0, frontPresence) * (1 + leafOpen * 0.28);
      const fScaleY = lerp(0.32, 1.0, frontPresence) * lerp(1.0, 0.44, leafOpen);
      const fDropY = leafOpen * b.U * 0.085;
      ctx.save();
      ctx.translate(0, fDropY);
      ctx.scale(fScaleX, fScaleY);
      ctx.globalAlpha = frontPresence * lerp(0.96, 0.88, leafOpen);
      ctx.drawImage(b.l1C.canvas, -b.l1C.pivotX, -b.l1C.pivotY, b.l1C.w, b.l1C.h);
      ctx.restore();
    }

    ctx.restore();
  }

  /* ------------------------------------------------------------------------
   * Phase Simulation & Choreography Updates
   * ------------------------------------------------------------------------ */
  function updateBouquetPhase() {
    if (state.bouquetFrozen) return;

    let stemGrow = 0;
    let leafClose = 0;
    let leafOpen = 0;
    let bloomProg = 0;
    let budPulse = 0;
    let camScale = isPortrait ? 1.56 : 1.62;
    let camPanY = -viewH * 0.04;
    let sway = Math.sin(state.totalTime * 0.85) * 0.022;

    if (state.phase === PHASES.SPROUTING) {
      const p = clamp(state.phaseTime / PHASE_DURATION.SPROUTING, 0, 1);
      stemGrow = easeInOutSine(p) * 0.28;
      camScale = lerp(isPortrait ? 1.58 : 1.68, 1.42, easeInOutSine(p));
      camPanY = lerp(-viewH * 0.045, -viewH * 0.025, p);
      sway = Math.sin(state.totalTime * 1.1) * 0.032;
    } else if (state.phase === PHASES.GROWING_CLOSING) {
      const p = clamp(state.phaseTime / PHASE_DURATION.GROWING_CLOSING, 0, 1);
      stemGrow = lerp(0.28, 1.0, easeInOutCubic(p));
      leafClose = smoothstep(0.25, 0.96, p);
      camScale = lerp(1.42, 1.08, easeInOutSine(p));
      camPanY = lerp(-viewH * 0.025, viewH * 0.012, easeInOutSine(p));
      sway = Math.sin(state.totalTime * 0.95) * lerp(0.026, 0.01, p);
    } else if (state.phase === PHASES.BUD_TENSE) {
      const p = clamp(state.phaseTime / PHASE_DURATION.BUD_TENSE, 0, 1);
      stemGrow = 1.0;
      leafClose = 1.0 + Math.sin(p * Math.PI) * 0.06;
      camScale = lerp(1.08, 1.05, p);
      camPanY = viewH * 0.012;
      sway = Math.sin(state.totalTime * 29) * (0.004 + p * 0.009);
      budPulse = (0.28 + p * 0.62) * (0.65 + 0.35 * Math.sin(state.totalTime * (4.2 + p * 3.5)));
    } else if (state.phase === PHASES.BLOOMING_BOUQUET) {
      const p = clamp(state.phaseTime / PHASE_DURATION.BLOOMING_BOUQUET, 0, 1);
      stemGrow = 1.0;
      leafClose = lerp(1.0, 0.0, smoothstep(0.0, 0.36, p));
      leafOpen = easeInOutCubic(smoothstep(0.04, 0.66, p));
      bloomProg = easeInOutCubic(smoothstep(0.10, 1.0, p));
      budPulse = lerp(0.55, 0.0, smoothstep(0.0, 0.45, p));
      camScale = lerp(1.05, isPortrait ? 0.96 : 0.94, easeInOutSine(p));
      camPanY = lerp(viewH * 0.012, viewH * 0.028, easeInOutSine(p));
      sway = Math.sin(state.totalTime * 0.72) * 0.012;
    }

    renderBouquetSharp(stemGrow, leafClose, leafOpen, bloomProg, budPulse, camScale, camPanY, sway);
  }

  function updateStagedClimax(dt) {
    const t = state.phaseTime;
    const cx = viewW * 0.5;
    const launchY = viewH * 0.74;

    if (t < 2.0) {
      state.fountainIntensity = lerp(0.15, 0.58, smoothstep(0.0, 1.5, t));
    } else if (t < 4.2) {
      state.fountainIntensity = lerp(0.58, 0.88, smoothstep(2.0, 3.6, t));
    } else {
      state.fountainIntensity = lerp(0.88, 1.12, smoothstep(4.2, 5.8, t));
    }

    if (!(state.climaxStepMask & 1) && t >= 0.22) {
      state.climaxStepMask |= 1;
      launchRocket(cx - viewW * 0.06, launchY, viewW * 0.25, viewH * 0.30, 0.95, 0, 2, 34, false);
    }
    if (!(state.climaxStepMask & 2) && t >= 0.48) {
      state.climaxStepMask |= 2;
      launchRocket(cx + viewW * 0.06, launchY, viewW * 0.75, viewH * 0.28, 0.96, 0, 0, 34, false);
    }

    if (!(state.climaxStepMask & 4) && t >= 2.05) {
      state.climaxStepMask |= 4;
      sound.playClimaxCrescendo();
      launchRocket(cx - viewW * 0.12, launchY, viewW * 0.18, viewH * 0.20, 1.0, 0, 1, 38, false);
    }
    if (!(state.climaxStepMask & 8) && t >= 2.55) {
      state.climaxStepMask |= 8;
      launchRocket(cx + viewW * 0.12, launchY, viewW * 0.82, viewH * 0.19, 1.02, 0, 3, 38, false);
    }
    if (!(state.climaxStepMask & 16) && t >= 3.08) {
      state.climaxStepMask |= 16;
      launchRocket(cx - viewW * 0.04, launchY, viewW * 0.36, viewH * 0.16, 0.95, 0, 0, 40, false);
      launchRocket(cx + viewW * 0.04, launchY, viewW * 0.64, viewH * 0.16, 1.0, 0, 2, 40, false);
    }

    if (!(state.climaxStepMask & 32) && t >= 4.30) {
      state.climaxStepMask |= 32;
      const apexY = viewH * (isPortrait ? 0.28 : 0.265);
      launchRocket(cx, viewH * 0.70, cx, apexY, 1.18, 0.32, 0, 0, true);
    }
  }

  function updateFountains(dt) {
    if (state.phase === PHASES.HEART) {
      state.fountainIntensity = lerp(state.fountainIntensity, 0.68, dt * 1.6);
    } else if (state.phase === PHASES.MORPH_TEXT) {
      state.fountainIntensity = lerp(state.fountainIntensity, 0.56, dt * 1.4);
    } else if (state.phase === PHASES.RESTING) {
      const gentleBreath = 0.38 + Math.sin(state.totalTime * 0.9) * 0.07;
      state.fountainIntensity = lerp(state.fountainIntensity, gentleBreath, dt * 1.2);
    } else if (state.phase !== PHASES.STAGED_CLIMAX) {
      state.fountainIntensity = 0;
    }

    sound.setFountainIntensity(state.fountainIntensity);
    if (state.fountainIntensity <= 0.02) return;

    const rate = 42 + state.fountainIntensity * 72;
    state.fountainSpawnAccum += dt * rate;

    const cx = viewW * 0.5;
    const baseY = viewH * 0.975;
    const spreadX = Math.min(viewW * 0.26, viewH * 0.28);
    const effectiveH = isPortrait ? Math.min(viewH, viewW * 1.65) : viewH;
    const jetPower = effectiveH * (0.31 + state.fountainIntensity * 0.23);
    const reflected = state.flashAlpha > 0.18;

    while (state.fountainSpawnAccum >= 1) {
      state.fountainSpawnAccum -= 1;

      const jetIdx = fountainCursor % 5;
      let ox = cx;
      let oy = baseY;
      let vx = 0;
      let vy = -jetPower;

      if (jetIdx === 0) {
        ox = cx - spreadX * 0.78;
        vx = -viewW * (0.055 + Math.random() * 0.032) * (0.7 + state.fountainIntensity * 0.4);
        vy = -jetPower * (0.76 + Math.random() * 0.14);
      } else if (jetIdx === 1) {
        ox = cx + spreadX * 0.78;
        vx = viewW * (0.055 + Math.random() * 0.032) * (0.7 + state.fountainIntensity * 0.4);
        vy = -jetPower * (0.76 + Math.random() * 0.14);
      } else if (jetIdx === 2) {
        ox = cx - spreadX * 0.42;
        vx = -viewW * (0.022 + Math.random() * 0.018);
        vy = -jetPower * (0.92 + Math.random() * 0.14);
      } else if (jetIdx === 3) {
        ox = cx + spreadX * 0.42;
        vx = viewW * (0.022 + Math.random() * 0.018);
        vy = -jetPower * (0.92 + Math.random() * 0.14);
      } else {
        ox = cx + (Math.random() - 0.5) * spreadX * 0.18;
        oy = baseY - viewH * 0.04;
        vx = (Math.random() - 0.5) * viewW * 0.026;
        vy = -jetPower * (1.06 + Math.random() * 0.12);
      }

      let spriteIdx = 0;
      const r = Math.random();
      if (reflected) {
        spriteIdx = r < 0.55 ? 1 : (r < 0.85 ? 2 : 0);
      } else {
        spriteIdx = r < 0.52 ? 0 : (r < 0.82 ? 1 : 2);
      }

      spawnFountainDroplet(
        ox,
        oy,
        vx,
        vy,
        5.5 + Math.random() * 5.5,
        spriteIdx,
        1.15 + Math.random() * 0.65
      );
    }
  }

  function updateRockets(dt) {
    for (let i = 0; i < ROCKET_POOL_MAX; i++) {
      const r = rocketPool[i];
      if (!r.active) continue;

      r.elapsed += dt;
      const flyT = clamp(r.elapsed / r.flightDur, 0, 1);
      const eased = easeOutCubic(flyT);

      const prevX = r.x;
      const prevY = r.y;
      r.x = lerp(r.sx, r.tx, eased);
      r.y = lerp(r.sy, r.ty, eased) - Math.sin(flyT * Math.PI) * 18;

      if (flyT < 1) {
        r.trailAccum += dt * (r.isCenterpiece ? 62 : 34);
        while (r.trailAccum >= 1) {
          r.trailAccum -= 1;
          spawnFwParticle(
            KIND_FW_TRAIL,
            r.x + (Math.random() - 0.5) * 4,
            r.y + (Math.random() - 0.5) * 4,
            (prevX - r.x) * 4 + (Math.random() - 0.5) * 20,
            (prevY - r.y) * 4 + 14,
            35,
            0.94,
            r.isCenterpiece ? 9 : 6.5,
            r.isCenterpiece ? 0 : r.orbIdx,
            0.38 + Math.random() * 0.2,
            0.85
          );
        }
      }

      if (r.elapsed >= r.flightDur + r.holdDur) {
        r.active = false;
        if (r.isCenterpiece) {
          triggerCenterpieceDetonation(r.tx, r.ty);
        } else {
          triggerStandardBurst(r.tx, r.ty, r.burstCount, r.orbIdx);
        }
      }
    }
  }

  function updateCelebPool(dt) {
    const budX = viewW * 0.5;
    const budY = viewH * 0.68;
    const gatherEnergy = state.phase === PHASES.GROWING_CLOSING || state.phase === PHASES.BUD_TENSE;

    for (let i = 0; i < CELEB_POOL_MAX; i++) {
      const p = celebPool[i];
      if (!p.active) continue;

      if (p.kind === KIND_DUST) {
        p.life += dt;
        if (gatherEnergy) {
          const dx = budX - p.x;
          const dy = budY - p.y;
          const dist = Math.hypot(dx, dy) || 1;
          p.vx += (dx / dist) * 24 * dt;
          p.vy += (dy / dist) * 24 * dt;
          p.vx *= 0.985;
          p.vy *= 0.985;
          if (dist < 28) {
            p.x = Math.random() * viewW;
            p.y = viewH * (0.12 + Math.random() * 0.72);
          }
        } else {
          p.vx += Math.sin(state.totalTime * 0.7 + p.phase) * 5 * dt;
          p.vy += Math.cos(state.totalTime * 0.5 + p.phase) * 3 * dt;
          p.vx *= 0.992;
          p.vy = clamp(p.vy, -14, 6);
        }

        p.x += p.vx * dt;
        p.y += p.vy * dt;

        if (p.y < -12) p.y = viewH + 10;
        if (p.y > viewH + 12) p.y = -10;
        if (p.x < -12) p.x = viewW + 10;
        if (p.x > viewW + 12) p.x = -10;
        continue;
      }

      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }

      const damping = Math.pow(p.drag, dt * 60);
      p.vx *= damping;
      p.vy = p.vy * damping + p.ay * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.kind === KIND_FOUNTAIN && p.y > viewH + 12) {
        p.active = false;
      }
    }
  }

  function updateHeroPool(dt) {
    if (!state.centerpieceDetonated) return;

    if (state.phase === PHASES.STAGED_CLIMAX) {
      const drag = Math.pow(0.945, dt * 60);
      for (let i = 0; i < heroCount; i++) {
        const p = heroPool[i];
        if (!p.active) continue;
        p.vx *= drag;
        p.vy *= drag;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    } else if (state.phase === PHASES.HEART) {
      const pull = 1 - Math.exp(-4.8 * dt);
      const drag = Math.pow(0.86, dt * 60);
      for (let i = 0; i < heroCount; i++) {
        const p = heroPool[i];
        if (!p.active) continue;
        p.vx *= drag;
        p.vy *= drag;
        p.x += p.vx * dt + (p.hx - p.x) * pull;
        p.y += p.vy * dt + (p.hy - p.y) * pull;
      }
    } else if (state.phase === PHASES.MORPH_TEXT) {
      const t = state.phaseTime;
      for (let i = 0; i < heroCount; i++) {
        const p = heroPool[i];
        if (!p.active) continue;
        const u = clamp((t - p.morphDelay) / p.morphDur, 0, 1);
        const e = easeInOutCubic(u);
        const me = 1 - e;
        p.x = me * me * p.sx + 2 * me * e * p.cx + e * e * p.tx;
        p.y = me * me * p.sy + 2 * me * e * p.cy + e * e * p.ty;
      }
    } else if (state.phase === PHASES.RESTING) {
      const now = state.totalTime;
      for (let i = 0; i < heroCount; i++) {
        const p = heroPool[i];
        if (!p.active) continue;
        p.x = p.tx + Math.sin(now * 1.45 + p.phase) * 0.85;
        p.y = p.ty + Math.cos(now * 1.2 + p.phase * 1.3) * 0.75;
      }
    }
  }

  /* ------------------------------------------------------------------------
   * FX Canvas Renderer (#fx-canvas) — 2-Pass Blending (Orbs: lighter, Letters: source-over)
   * ------------------------------------------------------------------------ */
  function renderFxCanvas() {
    const ctx = fxCtx;
    ctx.clearRect(0, 0, viewW, viewH);

    ctx.globalCompositeOperation = 'lighter';

    if (state.flashAlpha > 0.005) {
      ctx.globalAlpha = state.flashAlpha;
      const hs = state.flashScale * 0.5;
      ctx.drawImage(sprites.flash, state.flashX - hs, state.flashY - hs, state.flashScale, state.flashScale);
    }

    const now = state.totalTime;
    for (let i = 0; i < CELEB_POOL_MAX; i++) {
      const p = celebPool[i];
      if (!p.active) continue;

      let alpha = p.alpha;
      let size = p.size;
      let img;

      if (p.kind === KIND_DUST) {
        const twinkle = 0.45 + 0.55 * Math.sin(now * 2.1 + p.phase);
        const phaseFade = state.phase === PHASES.SILENCE_HOLD ? 0.35 : 1.0;
        alpha *= twinkle * phaseFade;
        img = sprites.orbs[p.spriteIdx];
      } else if (p.kind === KIND_FOUNTAIN) {
        const lifeFrac = p.life / p.maxLife;
        const fadeIn = smoothstep(0.0, 0.14, lifeFrac);
        const fadeOut = 1 - smoothstep(0.55, 1.0, lifeFrac);
        alpha *= fadeIn * fadeOut;
        size *= 0.85 + lifeFrac * 0.35;
        img = sprites.droplets[p.spriteIdx];
      } else {
        const lifeFrac = p.life / p.maxLife;
        alpha *= Math.pow(1 - lifeFrac, 1.55);
        size *= 1.0 - lifeFrac * 0.35;
        img = sprites.orbs[p.spriteIdx];
      }

      if (alpha <= 0.01) continue;
      ctx.globalAlpha = alpha;
      const half = size * 0.5;
      ctx.drawImage(img, p.x - half, p.y - half, size, size);
    }

    for (let i = 0; i < ROCKET_POOL_MAX; i++) {
      const r = rocketPool[i];
      if (!r.active) continue;

      const isHolding = r.elapsed >= r.flightDur;
      const pulse = isHolding ? (1.2 + Math.sin(now * 34) * 0.32) : 1.0;
      const headSize = (r.isCenterpiece ? 28 : 16) * pulse;
      ctx.globalAlpha = 0.96;
      ctx.drawImage(
        sprites.orbs[r.isCenterpiece ? 3 : r.orbIdx],
        r.x - headSize * 0.5,
        r.y - headSize * 0.5,
        headSize,
        headSize
      );
    }

    if (state.centerpieceDetonated) {
      const isHeartPhase = state.phase === PHASES.HEART || state.phase === PHASES.STAGED_CLIMAX;
      const isMorphPhase = state.phase === PHASES.MORPH_TEXT;
      const phaseT = state.phaseTime;

      if (isHeartPhase) {
        for (let i = 0; i < heroCount; i++) {
          const p = heroPool[i];
          if (!p.active) continue;
          const twinkle = 0.80 + 0.20 * Math.sin(now * 3.1 + p.phase);
          const pulseScale = 0.88 + 0.24 * Math.sin(now * 3.6 + p.phase);
          const s = p.size * pulseScale;
          ctx.globalAlpha = 0.92 * twinkle;
          ctx.drawImage(sprites.orbs[p.orbIdx], p.x - s * 0.5, p.y - s * 0.5, s, s);
        }
      } else if (isMorphPhase) {
        for (let i = 0; i < heroCount; i++) {
          const p = heroPool[i];
          if (!p.active) continue;
          const u = clamp((phaseT - p.morphDelay) / p.morphDur, 0, 1);
          const orbWeight = 1 - smoothstep(0.24, 0.66, u);
          if (orbWeight > 0.02) {
            const twinkle = 0.82 + 0.18 * Math.sin(now * 3.1 + p.phase);
            const os = p.size * (0.9 + (1 - u) * 0.25);
            ctx.globalAlpha = orbWeight * 0.92 * twinkle;
            ctx.drawImage(sprites.orbs[p.orbIdx], p.x - os * 0.5, p.y - os * 0.5, os, os);
          }
        }

        ctx.globalCompositeOperation = 'source-over';
        for (let i = 0; i < heroCount; i++) {
          const p = heroPool[i];
          if (!p.active) continue;
          const u = clamp((phaseT - p.morphDelay) / p.morphDur, 0, 1);
          const letterWeight = smoothstep(0.28, 0.74, u);
          if (letterWeight > 0.02) {
            const twinkle = 0.88 + 0.12 * Math.sin(now * 3.0 + p.phase);
            const ls = p.letterSize * (0.78 + 0.22 * easeOutQuart(letterWeight));
            ctx.globalAlpha = letterWeight * twinkle;
            ctx.drawImage(
              sprites.letters[p.letterIdx][p.shadeIdx],
              p.x - ls * 0.5,
              p.y - ls * 0.5,
              ls,
              ls
            );
          }
        }
      } else {
        ctx.globalCompositeOperation = 'source-over';
        for (let i = 0; i < heroCount; i++) {
          const p = heroPool[i];
          if (!p.active) continue;
          const ls = p.letterSize;
          ctx.globalAlpha = 0.88 + 0.12 * Math.sin(now * 2.4 + p.phase);
          ctx.drawImage(
            sprites.letters[p.letterIdx][p.shadeIdx],
            p.x - ls * 0.5,
            p.y - ls * 0.5,
            ls,
            ls
          );
        }
      }
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  /* ------------------------------------------------------------------------
   * Main Animation Loop
   * ------------------------------------------------------------------------ */
  function tick(now) {
    state.rafId = window.requestAnimationFrame(tick);

    const rawDt = state.lastFrameTime ? (now - state.lastFrameTime) * 0.001 : 0.016;
    const dt = Math.min(rawDt, 0.05);
    state.lastFrameTime = now;

    if (state.phase === PHASES.IDLE) return;

    state.totalTime += dt;
    state.phaseTime += dt;

    switch (state.phase) {
      case PHASES.SPROUTING:
        if (state.phaseTime >= PHASE_DURATION.SPROUTING) enterPhase(PHASES.GROWING_CLOSING);
        break;
      case PHASES.GROWING_CLOSING:
        if (state.phaseTime >= PHASE_DURATION.GROWING_CLOSING) enterPhase(PHASES.BUD_TENSE);
        break;
      case PHASES.BUD_TENSE:
        if (state.phaseTime >= PHASE_DURATION.BUD_TENSE) enterPhase(PHASES.BLOOMING_BOUQUET);
        break;
      case PHASES.BLOOMING_BOUQUET:
        if (state.phaseTime >= PHASE_DURATION.BLOOMING_BOUQUET) enterPhase(PHASES.SILENCE_HOLD);
        break;
      case PHASES.SILENCE_HOLD:
        if (state.phaseTime >= PHASE_DURATION.SILENCE_HOLD) enterPhase(PHASES.STAGED_CLIMAX);
        break;
      case PHASES.STAGED_CLIMAX:
        updateStagedClimax(dt);
        if (state.phaseTime >= PHASE_DURATION.STAGED_CLIMAX) enterPhase(PHASES.HEART);
        break;
      case PHASES.HEART:
        if (state.phaseTime >= PHASE_DURATION.HEART) enterPhase(PHASES.MORPH_TEXT);
        break;
      case PHASES.MORPH_TEXT:
        if (state.phaseTime >= PHASE_DURATION.MORPH_TEXT) enterPhase(PHASES.RESTING);
        break;
      case PHASES.RESTING:
        break;
    }

    // Update smooth MP3 volume curve every frame according to current phase
    sound.updateMusic(state.phase, state.phaseTime, dt);

    if (state.flashAlpha > 0) {
      state.flashAlpha = Math.max(0, state.flashAlpha - dt * 1.45);
      state.flashScale += dt * Math.min(viewW, viewH) * 0.12;
    }

    updateBouquetPhase();
    updateFountains(dt);
    updateRockets(dt);
    updateCelebPool(dt);
    updateHeroPool(dt);
    renderFxCanvas();
  }

  /* ------------------------------------------------------------------------
   * Start, Replay & Controls
   * ------------------------------------------------------------------------ */
  function resetAllPoolsAndLayers() {
    for (let i = 0; i < HERO_POOL_MAX; i++) heroPool[i].active = false;
    for (let i = 0; i < CELEB_POOL_MAX; i++) celebPool[i].active = false;
    for (let i = 0; i < ROCKET_POOL_MAX; i++) rocketPool[i].active = false;

    fountainCursor = 0;
    fwCursor = 0;

    state.totalTime = 0;
    state.phaseTime = 0;
    state.bouquetFrozen = false;
    state.fountainIntensity = 0;
    state.fountainSpawnAccum = 0;
    state.flashAlpha = 0;
    state.climaxStepMask = 0;
    state.centerpieceDetonated = false;

    sharpCanvas.classList.add('no-transition');
    blurredCanvas.classList.add('no-transition');
    sharpCanvas.classList.remove('is-faded');
    blurredCanvas.classList.remove('is-visible', 'is-breathing');

    sharpCtx.clearRect(0, 0, viewW, viewH);
    blurredCtx.clearRect(0, 0, viewW, viewH);
    fxCtx.clearRect(0, 0, viewW, viewH);

    void sharpCanvas.offsetWidth;
    sharpCanvas.classList.remove('no-transition');
    blurredCanvas.classList.remove('no-transition');

    replayBtn.classList.remove('is-visible');
  }

  function startExperience() {
    sound.init();
    sound.reset();
    resetAllPoolsAndLayers();

    muteBtn.classList.add('is-visible');

    state.lastFrameTime = performance.now();
    enterPhase(PHASES.SPROUTING);
  }

  replayBtn.addEventListener('click', () => {
    sound.reset();
    resetAllPoolsAndLayers();
    state.lastFrameTime = performance.now();
    enterPhase(PHASES.SPROUTING);
  });

  function applyMuted(nextMuted) {
    sound.setMuted(nextMuted);
    muteBtn.classList.toggle('is-muted', nextMuted);
    muteBtn.setAttribute('aria-pressed', String(nextMuted));
    muteBtn.setAttribute('aria-label', nextMuted ? 'Unmute audio' : 'Mute audio');
  }

  muteBtn.addEventListener('click', () => applyMuted(!sound.isMuted));

  /* ------------------------------------------------------------------------
   * Mode tertanam: dikendalikan oleh index_3.html (video "her")
   * ------------------------------------------------------------------------ */
  const isEmbedded = window.self !== window.top;
  if (isEmbedded) document.documentElement.classList.add('is-embedded');

  function notifyParent(type) {
    if (!isEmbedded) return;
    try { window.parent.postMessage({ type }, '*'); } catch (_) {}
  }

  // Jika browser menahan suara (belum ada sentuhan), nyalakan di sentuhan pertama
  function armAudioUnlock() {
    const unlock = () => {
      if (sound.ctx && sound.ctx.state === 'suspended') sound.ctx.resume();
      if (sound.musicPlaying && sound.musicAudio && sound.musicAudio.paused) {
        sound.musicAudio.play().catch(() => {});
      }
      ['pointerdown', 'touchend', 'keydown'].forEach((t) => window.removeEventListener(t, unlock, true));
    };
    ['pointerdown', 'touchend', 'keydown'].forEach((t) => window.addEventListener(t, unlock, true));
    window.setTimeout(() => {
      const ctxOk = !sound.ctx || sound.ctx.state === 'running';
      const musicOk = !sound.musicAudio || !sound.musicPlaying || !sound.musicAudio.paused;
      if (ctxOk && musicOk) {
        ['pointerdown', 'touchend', 'keydown'].forEach((t) => window.removeEventListener(t, unlock, true));
      }
    }, 900);
  }

  function stopExperience() {
    sound.reset();
    resetAllPoolsAndLayers();
    state.phase = PHASES.IDLE;
    state.phaseTime = 0;
  }

  window.addEventListener('message', (ev) => {
    if (ev.source !== window.parent) return;
    const d = ev.data || {};
    if (d.type === 'START_BUKET') {
      if (typeof d.muted === 'boolean') applyMuted(d.muted);
      startExperience();
      armAudioUnlock();
    } else if (d.type === 'STOP_BUKET') {
      stopExperience();
    } else if (d.type === 'SET_MUTE_BUKET') {
      applyMuted(!!d.muted);
    }
  });

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => resizeAll(true), 180);
  });

  resizeAll(false);
  state.lastFrameTime = performance.now();
  state.rafId = window.requestAnimationFrame(tick);

  // Dibuka sendiri: langsung putar tanpa tombol Start.
  // Tertanam di index_3.html: kabari parent bahwa siap, lalu tunggu START_BUKET.
  sound.prepare().then(() => {
    if (isEmbedded) {
      notifyParent('BUKET_READY');
    } else {
      startExperience();
      armAudioUnlock();
    }
  });
})();
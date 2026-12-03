/**
 * ============================================================================
 * 1. PENGATURAN UTAMA (CUKUP UBAH DI SINI JIKA PERLU)
 * ============================================================================
 */
const CONFIG = {
  // Detik mulai lagu (54.0 = menit 0:54 pada lagu full; ubah ke 0 jika lagu sudah dipotong)
  AUDIO_START_SECOND: 60,

  // Geser halus seluruh lirik jika versi MP3 beda sepersekian detik (misal -0.2 atau +0.2)
  SYNC_OFFSET_SEC: +0.2,

  // Rasio video bebas: "9:16", "16:9", "1:1", "4:5", "auto", atau [21, 9]
  ASPECT_RATIO: "9:16",
  VIDEO_FIT: "cover", // "cover" (penuh layar) atau "contain" (utuh tanpa crop)

  // Kepadatan karakter ASCII & Frame Rate
  GRID_RESOLUTION: 120,
  FPS: 30,
  TOTAL_DURATION: 63,

  // Karakter ASCII ('a' untuk terang, kosong untuk gelap)
  CHARS: ["", "a", "a", "a"],
  BRIGHTNESS_THRESHOLD: 18,

  // Area wajah pada video (proporsi 0.0 - 1.0)
  FACE_ZONE: {
    x: 0.28,
    y: 0.30,
    w: 0.64,
    h: 0.17,
  },

  // Kecepatan ganti efek font saat "her" (milidetik)
  EFFECT_SWITCH_MS: 200,

  // ---- Adegan bunga setelah video selesai ----
  BOUQUET_URL: "buket.html",
  // Transisi video "her" -> bunga:
  //  1) tampilan ASCII memudar ke hitam (BOUQUET_FADE_OUT_MS),
  //  2) ASCII & video dibongkar dari memori, layar hitam sebentar (BOUQUET_BLACK_HOLD_MS)
  //     sambil halaman bunga dimuat dan lagunya disiapkan,
  //  3) bunga memudar masuk (durasi di style_3.css, .buket-frame).
  BOUQUET_FADE_OUT_MS: 1800,
  BOUQUET_BLACK_HOLD_MS: 1500,
  // Batas tunggu maksimal bunga siap (milidetik); lewat dari ini bunga tetap ditampilkan
  BOUQUET_MAX_WAIT_MS: 9000,
  // Setelah teks akhir bunga muncul, otomatis lanjut ke finale setelah N detik.
  // 0 = tidak otomatis (tunggu tombol "Selesai & Lanjut" ditekan)
  BOUQUET_AUTO_FINISH_SEC: 0,
};

/**
 * ============================================================================
 * 2. LIRIK PER FRASA (3-6 KATA) — TERKUNCI PADA TEMPO ASLI 84 BPM (JVKE - HER)
 *    1 Bar = 2.857s | 1/2 Bar = 1.428s
 * ============================================================================
 */
const LYRIC_CUES = [
  // --- VERSE (0.00s - 31.43s) ---
  [0.00,  "I've run for many miles",           "verse"],
  [1.43,  "trying to find love",               "verse"],
  [2.86,  "From a woman that could love me",   "verse"],
  [4.29,  "and never leave my side",           "verse"],
  [6.00,  "And I've run for many miles",       "verse"],
  [8.24,  "trying to get away from",           "verse"],
  [10.00, "The things I'm afraid of",          "verse"],
  [11.15, "and everything inside",             "verse"],
  [14.05, "You say that we're already done",   "verse"],
  [15.40, "(Done)",                            "verse"],
  [16.00, "But what does that even mean?",     "verse"],
  [17.24, "You tell me to open my eyes",       "verse"],
  [19.09, "Thank God it was just a dream",      "verse"],
  [20.30, "I guess that's how you know",       "verse"],
  [21.29, "that it's love",                    "verse"],
  [22.11, "When you're scared to death",        "verse"],
  [23.04, "they'll leave",                     "verse"],
  [24.17, "Just say that you'll never leave,",  "verse"],
  [25.16, "never leave",                       "verse"],

  // --- PRE-CHORUS ESCALATION (31.43s - 42.86s) ---
  [26.13, "(Baby, hold me close)",             "prechorus"],
  [28.86, "Look me dead in my eyes",           "prechorus"],
  [30.09, "(Dead in my)",                      "prechorus"],
  [32.11, "'Til the day that I die",           "prechorus"],
  [33.14, "(Dead inside)",                     "prechorus"],
  [35.57, "I just wanna feel alive",           "prechorus"],
  [36.70, "(With you, I'm alive)",             "prechorus"],
  [38.83, "With you, I'm a—, uh",              "prechorus"],

  // --- TENSION BUILD-UP (42.86s - 51.43s) ---
  [40.06, "Fell in love,",                     "buildup"],
  [41.29, "but it left me lonely",             "buildup"],
  [43.21, "Tried to trust,",                   "buildup"],
  [44.44, "but it burned me slowly",           "buildup"],
  [47.27, "I didn't know what I was looking for", "buildup"],
  [50.26, "'Til I",                            "buildup"],

  // --- CHORUS DROP: VIDEO MUNCUL + EFEK FONT LIRIK PENUTUP ---
  [52.23, "found her",                         "her_drop"],
  [58.39, "I found her",                       "her_drop"],

  // --- CLEAN REVEAL FINALE (56.10s - 58.00s) ---
  [63, "",                                  "clean_end"],
];

// ============================================================================
// ROUTE GUARD & DOM ELEMENTS (TANPA START OVERLAY)
// ============================================================================
(() => {
  try {
    const raw = localStorage.getItem("finalSecretState_v1");
    const st = raw ? JSON.parse(raw) : null;
    if (!st || !st.isTargetUser || !st.finalSurpriseUnlocked) {
      window.location.replace("index.html");
    }
  } catch (e) {
    window.location.replace("index.html");
  }
})();

const canvas = document.getElementById("render-canvas");
const ctx = canvas.getContext("2d", { willReadFrequently: true });
const outputEl = document.getElementById("ascii-output");
const videoEl = document.getElementById("bg-video");
const audioEl = document.getElementById("bg-audio");
const bouquetFrame = document.getElementById("buket-frame");
const VIDEO_SRC = videoEl.getAttribute("src");

// ============================================================================
// ADEGAN BUNGA (buket.html) — tampil setelah video "her" selesai
// ============================================================================
let bouquetReady = false;
let bouquetShown = false;
let bouquetPendingStart = false;
let bouquetTimers = [];

function postToBouquet(msg) {
  try {
    bouquetFrame.contentWindow.postMessage(msg, "*");
  } catch (e) {}
}

function isBouquetBlank() {
  const cur = bouquetFrame.getAttribute("src");
  return !cur || cur === "about:blank";
}

// Bunga baru dimuat SETELAH ASCII dibongkar, supaya tidak berebut CPU dengan video "her"
function ensureBouquetLoaded() {
  if (bouquetFrame && isBouquetBlank()) {
    bouquetReady = false;
    bouquetFrame.src = CONFIG.BOUQUET_URL;
  }
}

function startBouquet() {
  if (bouquetReady) {
    postToBouquet({ type: "START_BUKET", muted: audioEl.muted });
  } else {
    bouquetPendingStart = true;
  }
}

// Bebaskan memori: ribuan <span> ASCII dan decoder video tidak dipakai lagi
function teardownAscii() {
  outputEl.textContent = "";
  try {
    videoEl.pause();
    videoEl.removeAttribute("src");
    videoEl.load();
  } catch (e) {}
}

function revealBouquet() {
  bouquetFrame.classList.add("is-active");
  bouquetFrame.setAttribute("aria-hidden", "false");
  startBouquet();
}

function waitBouquetThenReveal() {
  const t0 = performance.now();
  const holdUntil = t0 + CONFIG.BOUQUET_BLACK_HOLD_MS;
  const giveUpAt = t0 + CONFIG.BOUQUET_MAX_WAIT_MS;
  const check = () => {
    const now = performance.now();
    if (now >= holdUntil && (bouquetReady || now >= giveUpAt)) {
      revealBouquet();
      return;
    }
    bouquetTimers.push(setTimeout(check, 100));
  };
  check();
}

function showBouquet() {
  if (!bouquetFrame || bouquetShown) return;
  bouquetShown = true;
  document.body.classList.add("her-ended"); // ASCII memudar ke hitam
  bouquetTimers.push(
    setTimeout(() => {
      teardownAscii();
      ensureBouquetLoaded();
      waitBouquetThenReveal();
    }, CONFIG.BOUQUET_FADE_OUT_MS)
  );
}

function resetBouquet() {
  bouquetTimers.forEach(clearTimeout);
  bouquetTimers = [];
  bouquetShown = false;
  bouquetPendingStart = false;
  bouquetReady = false;
  document.body.classList.remove("her-ended");
  if (!bouquetFrame) return;
  bouquetFrame.classList.remove("is-active");
  bouquetFrame.setAttribute("aria-hidden", "true");
  // bongkar halaman bunga (musik ikut berhenti, memori bebas)
  if (!isBouquetBlank()) bouquetFrame.setAttribute("src", "about:blank");
}

function handleBouquetMessage(data) {
  if (data.type === "BUKET_READY") {
    bouquetReady = true;
    postToBouquet({ type: "SET_MUTE_BUKET", muted: audioEl.muted });
    if (bouquetPendingStart) {
      bouquetPendingStart = false;
      startBouquet();
    }
  } else if (data.type === "BUKET_RESTING") {
    const wait = Number(CONFIG.BOUQUET_AUTO_FINISH_SEC) || 0;
    if (wait > 0) {
      bouquetTimers.push(
        setTimeout(() => {
          if (window.parent && window.parent !== window) {
            window.parent.postMessage({ type: "ASCII_SHOW_FINISHED" }, "*");
          }
        }, wait * 1000)
      );
    }
  }
}

function getDropTime(cues) {
  const dropCue = cues.find((c) => c[2] === "her_drop");
  return dropCue ? dropCue[0] : 51.43;
}

function getActiveCue(elapsed, cues) {
  let current = { time: 0, text: "", mode: cues[0]?.[2] || "verse" };
  for (let i = 0; i < cues.length; i++) {
    if (elapsed >= cues[i][0]) {
      current = { time: cues[i][0], text: cues[i][1], mode: cues[i][2] };
    } else {
      break;
    }
  }
  return current;
}

// Grid & Render State
let COLS = 70;
let ROWS = 125;
let isRunning = false;
let hasNotifiedFinish = false;
let fallbackStartTime = 0;
let lastFrameTime = 0;
let lastEffectSwitch = 0;
let currentEffectIndex = 0;

// Web Audio API
let audioCtx = null;
let analyser = null;
let freqData = null;

// Pool Partikel Sakura & Ember
const SAKURA_PALETTE = ["#ffc2d1", "#ffb3c6", "#ff8fab", "#ff758f", "#ffe5ec"];
const petals = [];
const embers = [];

function initParticles() {
  petals.length = 0;
  embers.length = 0;

  for (let i = 0; i < 110; i++) {
    petals.push({
      x: Math.random() * COLS,
      y: Math.random() * ROWS,
      size: 0.85 + Math.random() * 1.35,
      speedY: 0.25 + Math.random() * 0.55,
      speedX: -0.2 + Math.random() * 0.4,
      swayPhase: Math.random() * Math.PI * 2,
      swaySpeed: 1.5 + Math.random() * 2.5,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.14,
      color: SAKURA_PALETTE[i % SAKURA_PALETTE.length],
    });
  }

  for (let i = 0; i < 45; i++) {
    embers.push({
      x: Math.random() * COLS,
      y: Math.random() * ROWS,
      speedY: 0.3 + Math.random() * 0.7,
      phase: Math.random() * Math.PI * 2,
    });
  }
}

function parseAspectRatio(ratioSetting) {
  if (ratioSetting === "auto") {
    if (videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
      return [videoEl.videoWidth, videoEl.videoHeight];
    }
    return [9, 16];
  }
  if (Array.isArray(ratioSetting) && ratioSetting.length === 2) {
    return [Number(ratioSetting[0]) || 9, Number(ratioSetting[1]) || 16];
  }
  if (typeof ratioSetting === "string" && ratioSetting.includes(":")) {
    const [w, h] = ratioSetting.split(":").map(Number);
    if (w > 0 && h > 0) return [w, h];
  }
  return [9, 16];
}

function fitAsciiFontToViewport() {
  const cellRatio = 0.74;
  const maxW = window.innerWidth * 0.94;
  const maxH = window.innerHeight * 0.94;
  const fontSize = Math.min(maxW / (COLS * cellRatio), maxH / (ROWS * cellRatio));
  outputEl.style.fontSize = `${Math.max(4, fontSize).toFixed(2)}px`;
}

function applyAspectRatio() {
  const [rw, rh] = parseAspectRatio(CONFIG.ASPECT_RATIO);
  const ratio = rw / rh;

  COLS = Math.max(32, Math.round(CONFIG.GRID_RESOLUTION * Math.sqrt(ratio)));
  ROWS = Math.max(32, Math.round(CONFIG.GRID_RESOLUTION / Math.sqrt(ratio)));

  canvas.width = COLS;
  canvas.height = ROWS;

  initParticles();
  fitAsciiFontToViewport();
}

window.addEventListener("resize", fitAsciiFontToViewport);
videoEl.addEventListener("loadedmetadata", () => {
  if (CONFIG.ASPECT_RATIO === "auto") applyAspectRatio();
});

function setupAudioAnalyser() {
  try {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioContextClass();
      const source = audioCtx.createMediaElementSource(audioEl);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      analyser.connect(audioCtx.destination);
      freqData = new Uint8Array(analyser.frequencyBinCount);
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
  } catch (err) {
    analyser = null;
  }
}

function updateAndDrawSakuraPetals(intensity, elapsed) {
  const activeCount = Math.floor(10 + Math.pow(intensity, 1.35) * (petals.length - 10));
  const speedMultiplier = 0.65 + intensity * 1.85;
  const windGust = Math.sin(elapsed * 1.4) * (0.3 + intensity * 1.1);

  for (let i = 0; i < activeCount; i++) {
    const p = petals[i];
    p.y += p.speedY * speedMultiplier;
    p.x += (p.speedX + Math.sin(elapsed * p.swaySpeed + p.swayPhase) * 0.35 + windGust * 0.3) * speedMultiplier;
    p.angle += p.spin * speedMultiplier;

    if (p.y > ROWS + 2) {
      p.y = -2;
      p.x = Math.random() * COLS;
    }
    if (p.x < -2) p.x = COLS + 2;
    if (p.x > COLS + 2) p.x = -2;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.size * (0.9 + intensity * 0.35), p.size * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawBloomingFlower(cx, cy, maxRadius, bloomProgress, elapsed, seed) {
  if (bloomProgress <= 0.02) return;
  const r = maxRadius * bloomProgress;
  const petalCount = 5;
  const baseAngle = elapsed * 0.35 + seed;

  ctx.save();
  ctx.translate(cx, cy);

  for (let i = 0; i < petalCount; i++) {
    const a = baseAngle + (i * Math.PI * 2) / petalCount;
    const px = Math.cos(a) * (r * 0.65);
    const py = Math.sin(a) * (r * 0.65);

    ctx.fillStyle = i % 2 === 0 ? "#ff8fab" : "#ffc2d1";
    ctx.beginPath();
    ctx.ellipse(px, py, r * 0.62, r * 0.38, a, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "#fff0f3";
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.8, r * 0.26), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBloomingSakuraTree(intensity, elapsed) {
  const branchProgress = Math.max(0, Math.min(1, (intensity - 0.32) / 0.68));
  if (branchProgress <= 0) return;

  const spanX = COLS * 0.26;
  const spanY = ROWS * 0.14;

  ctx.strokeStyle = "#5c3a42";
  ctx.lineWidth = 1.4;

  ctx.beginPath();
  ctx.moveTo(0, spanY * 0.6);
  ctx.quadraticCurveTo(spanX * 0.55 * branchProgress, spanY * branchProgress, spanX * branchProgress, spanY * 0.45 * branchProgress);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(COLS, ROWS - spanY * 0.7);
  ctx.quadraticCurveTo(
    COLS - spanX * 0.55 * branchProgress,
    ROWS - spanY * 1.1 * branchProgress,
    COLS - spanX * branchProgress,
    ROWS - spanY * 0.5 * branchProgress
  );
  ctx.stroke();

  const baseR = Math.max(3.2, Math.min(COLS, ROWS) * 0.055);
  const flowers = [
    { x: spanX * 0.32, y: spanY * 0.72, maxR: baseR * 0.9, delay: 0.0, seed: 0.2 },
    { x: spanX * 0.66, y: spanY * 0.78, maxR: baseR * 1.1, delay: 0.2, seed: 1.1 },
    { x: spanX * 0.96, y: spanY * 0.45, maxR: baseR * 0.85, delay: 0.4, seed: 2.3 },
    { x: COLS - spanX * 0.34, y: ROWS - spanY * 0.82, maxR: baseR * 0.95, delay: 0.1, seed: 0.8 },
    { x: COLS - spanX * 0.68, y: ROWS - spanY * 0.9, maxR: baseR * 1.15, delay: 0.3, seed: 1.9 },
    { x: COLS - spanX * 0.96, y: ROWS - spanY * 0.5, maxR: baseR * 0.85, delay: 0.5, seed: 2.7 },
  ];

  flowers.forEach((f) => {
    const localBloom = Math.max(0, Math.min(1, (branchProgress - f.delay) / (1 - f.delay)));
    drawBloomingFlower(f.x, f.y, f.maxR, localBloom, elapsed, f.seed);
  });
}

function drawProgressiveAuraAndEmbers(intensity, elapsed) {
  const activeEmbers = Math.floor(intensity * embers.length);
  for (let i = 0; i < activeEmbers; i++) {
    const em = embers[i];
    em.y -= em.speedY * (0.6 + intensity * 1.4);
    if (em.y < 0) {
      em.y = ROWS;
      em.x = Math.random() * COLS;
    }
    const alpha = 0.35 + Math.sin(elapsed * 6 + em.phase) * 0.35;
    ctx.fillStyle = `rgba(255, 190, 210, ${Math.max(0.1, alpha)})`;
    ctx.fillRect(em.x, em.y, 1.2, 1.2);
  }

  if (intensity > 0.4) {
    const beatPulse = 0.5 + 0.5 * Math.sin(elapsed * (6 + intensity * 6));
    const glowAlpha = (intensity - 0.4) * 0.42 * beatPulse;
    const maxDim = Math.max(COLS, ROWS);
    const grad = ctx.createRadialGradient(
      COLS / 2,
      ROWS / 2,
      maxDim * 0.15,
      COLS / 2,
      ROWS / 2,
      maxDim * 0.65
    );
    grad.addColorStop(0, "rgba(0, 0, 0, 0)");
    grad.addColorStop(1, `rgba(255, 75, 125, ${glowAlpha.toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, COLS, ROWS);
  }
}

const FONT_EFFECTS = [
  {
    fontSpec: (size) => `900 ${size}px Impact, "Arial Black", sans-serif`,
    fill: "#ffffff",
    stroke: "#ff4d79",
    strokeWidth: 3.2,
    transformText: (txt) => txt.toUpperCase(),
  },
  {
    fontSpec: (size) => `italic bold ${size}px "Courier New", Consolas, monospace`,
    fill: "#ffffff",
    stroke: "#000000",
    strokeWidth: 3,
    rgbSplit: true,
    transformText: (txt) => txt,
  },
  {
    fontSpec: (size) => `900 ${size}px Georgia, "Times New Roman", serif`,
    fill: "#ffe5ec",
    stroke: "#000000",
    strokeWidth: 3.2,
    transformText: (txt) => txt,
  },
  {
    fontSpec: (size) => `bold ${size}px "Lucida Console", "Courier New", monospace`,
    fill: "#ffb7c5",
    stroke: "#000000",
    strokeWidth: 3,
    transformText: (txt) =>
      txt
        .split("")
        .map((ch, i) => (i % 2 === 0 ? ch.toUpperCase() : ch.toLowerCase()))
        .join(""),
  },
  {
    fontSpec: (size) => `900 ${size}px "Arial Black", Impact, sans-serif`,
    fill: "#1a050d",
    stroke: "#ffb7c5",
    strokeWidth: 3.5,
    transformText: (txt) => txt.toUpperCase(),
  },
  {
    fontSpec: (size) => `900 ${size}px Verdana, Geneva, sans-serif`,
    fill: "#ffffff",
    stroke: "#000000",
    strokeWidth: 3.2,
    scaleX: 1.12,
    transformText: (txt) => txt.toLowerCase(),
  },
  {
    fontSpec: (size) => `italic 900 ${size}px "Trebuchet MS", "Arial Black", sans-serif`,
    fill: "#ffd1dc",
    stroke: "#3a0ca3",
    strokeWidth: 3,
    skewX: -0.22,
    transformText: (txt) => txt,
  },
  {
    fontSpec: (size) => `italic bold ${Math.round(size * 1.08)}px "Comic Sans MS", "Brush Script MT", cursive`,
    fill: "#ff8fab",
    stroke: "#000000",
    strokeWidth: 3.2,
    transformText: (txt) => txt,
  },
];

function drawVideoFrame(scaleBoost = 1) {
  if (videoEl.readyState < 2 || videoEl.videoWidth === 0) {
    ctx.fillStyle = "#d99b82";
    ctx.beginPath();
    ctx.arc(COLS / 2, ROWS * 0.36, Math.min(COLS, ROWS) * 0.16, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  const vw = videoEl.videoWidth;
  const vh = videoEl.videoHeight;

  const baseScale =
    CONFIG.VIDEO_FIT === "contain"
      ? Math.min(COLS / vw, ROWS / vh)
      : Math.max(COLS / vw, ROWS / vh);

  const scale = baseScale * scaleBoost;
  const dw = vw * scale;
  const dh = vh * scale;
  const dx = (COLS - dw) / 2;
  const dy = (ROWS - dh) / 2;

  ctx.drawImage(videoEl, dx, dy, dw, dh);
}

function drawPhraseLyric(text, yCenterRatio = 0.45, baseScale = 0.13, color = "#ffffff", fontEffect = null) {
  if (!text) return;
  const displayText = fontEffect?.transformText ? fontEffect.transformText(text) : text;
  if (!displayText) return;

  ctx.save();

  const getFontString = (size) =>
    fontEffect?.fontSpec ? fontEffect.fontSpec(size) : `bold ${size}px "Arial Black", Impact, sans-serif`;

  let fontSize = Math.max(7, Math.floor(Math.min(COLS, ROWS) * baseScale));
  ctx.font = getFontString(fontSize);

  const rawMaxWidth = COLS * 0.86;
  const maxWidth = fontEffect?.scaleX ? rawMaxWidth / fontEffect.scaleX : rawMaxWidth;
  const words = displayText.split(" ");

  function wrapWords(size) {
    ctx.font = getFontString(size);
    const lines = [];
    let line = words[0];
    for (let i = 1; i < words.length; i++) {
      const test = line + " " + words[i];
      if (ctx.measureText(test).width <= maxWidth) {
        line = test;
      } else {
        lines.push(line);
        line = words[i];
      }
    }
    lines.push(line);
    return lines;
  }

  let lines = wrapWords(fontSize);
  while ((lines.length > 2 || lines.some((l) => ctx.measureText(l).width > maxWidth)) && fontSize > 6) {
    fontSize -= 1;
    lines = wrapWords(fontSize);
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const lineHeight = fontSize * 1.24;
  const startY = ROWS * yCenterRatio - ((lines.length - 1) * lineHeight) / 2;

  lines.forEach((line, idx) => {
    const y = startY + idx * lineHeight;

    ctx.save();
    ctx.translate(COLS / 2, y);
    if (fontEffect?.skewX) ctx.transform(1, 0, fontEffect.skewX, 1, 0, 0);
    if (fontEffect?.scaleX) ctx.scale(fontEffect.scaleX, 1);

    if (fontEffect?.rgbSplit) {
      ctx.fillStyle = "rgba(0, 255, 255, 0.85)";
      ctx.fillText(line, -2, 0);
      ctx.fillStyle = "rgba(255, 50, 110, 0.85)";
      ctx.fillText(line, 2, 0);
    }

    ctx.strokeStyle = fontEffect?.stroke || "#000000";
    ctx.lineWidth = fontEffect?.strokeWidth || 3;
    ctx.strokeText(line, 0, 0);

    ctx.fillStyle = fontEffect?.fill || color;
    ctx.fillText(line, 0, 0);
    ctx.restore();
  });

  ctx.restore();
}

function drawWaveformAndProgress(elapsed, intensity) {
  const barCount = Math.max(18, Math.floor(COLS * 0.32));
  const startX = Math.floor((COLS - barCount * 2) / 2);
  const baseY = Math.floor(ROWS * 0.78);

  if (analyser && freqData) {
    analyser.getByteFrequencyData(freqData);
  }

  for (let i = 0; i < barCount; i++) {
    let amp = 0;
    if (analyser && freqData) {
      amp = (freqData[i % freqData.length] / 255) * (5 + intensity * 8);
    } else {
      amp = Math.abs(Math.sin(elapsed * (6 + intensity * 5) + i * 0.45)) * (4 + intensity * 8);
    }
    const barH = Math.max(1, Math.round(amp));
    ctx.fillStyle = intensity > 0.6 ? "#ffb7c5" : "#ffffff";
    ctx.fillRect(startX + i * 2, baseY - Math.floor(barH / 2), 1, barH);
  }

  const totalW = barCount * 2;
  const progress = Math.min(1, elapsed / CONFIG.TOTAL_DURATION);
  ctx.fillStyle = "#333333";
  ctx.fillRect(startX, baseY + 8, totalW, 1);
  ctx.fillStyle = "#ff8fab";
  ctx.fillRect(startX, baseY + 8, Math.floor(totalW * progress), 1);
}

function renderCanvasToAscii() {
  const { data } = ctx.getImageData(0, 0, COLS, ROWS);
  const chars = CONFIG.CHARS;
  const maxIdx = chars.length - 1;
  let htmlBuffer = "";

  for (let y = 0; y < ROWS; y++) {
    let row = "";
    for (let x = 0; x < COLS; x++) {
      const idx = (y * COLS + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const brightness = (r + g + b) / 3;

      if (brightness < CONFIG.BRIGHTNESS_THRESHOLD) {
        row += " ";
      } else {
        const charIdx = Math.min(maxIdx, Math.floor((brightness / 255) * chars.length));
        const ch = chars[charIdx] || "a";
        row += `<span style="color:rgb(${r},${g},${b})">${ch}</span>`;
      }
    }
    htmlBuffer += row + "\n";
  }

  outputEl.innerHTML = htmlBuffer;
}

function updateLoop(timestamp) {
  if (!isRunning) return;
  requestAnimationFrame(updateLoop);

  if (timestamp - lastFrameTime < 1000 / CONFIG.FPS) return;
  lastFrameTime = timestamp;

  const startOffset = Math.max(0, Number(CONFIG.AUDIO_START_SECOND) || 0);
  const rawElapsed =
    !audioEl.paused && !isNaN(audioEl.currentTime) && audioEl.duration > 0
      ? Math.max(0, audioEl.currentTime - startOffset)
      : (performance.now() - fallbackStartTime) / 1000;

  let elapsed = Math.max(0, rawElapsed - (Number(CONFIG.SYNC_OFFSET_SEC) || 0));

  if (elapsed >= CONFIG.TOTAL_DURATION) {
    elapsed = CONFIG.TOTAL_DURATION;
    if (!audioEl.paused) audioEl.pause();
    if (!videoEl.paused) videoEl.pause();
    isRunning = false;

    if (!hasNotifiedFinish) {
      hasNotifiedFinish = true;
      showBouquet(); // lanjut ke adegan bunga (bukan langsung ke finale)
    }
  }

  const dropTime = getDropTime(LYRIC_CUES);
  const rawProgress = Math.min(1, elapsed / Math.max(0.1, dropTime));
  const intensity = elapsed >= dropTime ? 1.0 : 0.08 + 0.92 * Math.pow(rawProgress, 1.6);

  const scene = getActiveCue(elapsed, LYRIC_CUES);

  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, COLS, ROWS);

  if (scene.mode === "verse" || scene.mode === "prechorus" || scene.mode === "buildup") {
    if (!videoEl.paused) {
      videoEl.pause();
      videoEl.currentTime = 0;
    }

    drawProgressiveAuraAndEmbers(intensity, elapsed);
    drawBloomingSakuraTree(intensity, elapsed);
    updateAndDrawSakuraPetals(intensity, elapsed);

    ctx.save();
    if (scene.mode === "buildup") {
      const shake = (intensity - 0.75) * 5;
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    const scale = scene.mode === "buildup" ? 0.145 : scene.mode === "prechorus" ? 0.135 : 0.125;
    const textColor = scene.mode === "buildup" ? "#ffe5ec" : "#ffffff";
    drawPhraseLyric(scene.text, 0.45, scale, textColor);
    drawWaveformAndProgress(elapsed, intensity);
    ctx.restore();
  } else if (scene.mode === "her_drop") {
    if (videoEl.paused && elapsed < CONFIG.TOTAL_DURATION) {
      videoEl.play().catch(() => {});
    }

    const timeSinceDrop = Math.max(0, elapsed - dropTime);
    const pulse = 1 + Math.abs(Math.sin(elapsed * 10)) * 0.06;
    drawVideoFrame(pulse);

    if (timestamp - lastEffectSwitch > CONFIG.EFFECT_SWITCH_MS) {
      lastEffectSwitch = timestamp;
      currentEffectIndex = (currentEffectIndex + 1) % FONT_EFFECTS.length;
    }

    drawBloomingSakuraTree(1.0, elapsed);
    updateAndDrawSakuraPetals(1.0, elapsed);

    if (timeSinceDrop < 0.35) {
      ctx.fillStyle = `rgba(255, 220, 235, ${(1 - timeSinceDrop / 0.35) * 0.65})`;
      ctx.fillRect(0, 0, COLS, ROWS);
    }

    drawPhraseLyric(scene.text, 0.84, 0.19, "#ffffff", FONT_EFFECTS[currentEffectIndex]);
  } else {
    if (videoEl.paused && elapsed < CONFIG.TOTAL_DURATION) {
      videoEl.play().catch(() => {});
    }

    drawVideoFrame(1.0);
    drawBloomingSakuraTree(1.0, elapsed);
    updateAndDrawSakuraPetals(0.85, elapsed);
  }

  renderCanvasToAscii();
}

// ============================================================================
// FUNGSI LANGSUNG JALANKAN ANIMASI (DIPANGGIL SAAT GIFT BOX DITEKAN)
// ============================================================================
function startAsciiExperience() {
  applyAspectRatio();
  setupAudioAnalyser();

  hasNotifiedFinish = false;
  resetBouquet();
  if (VIDEO_SRC && !videoEl.getAttribute("src")) {
    videoEl.setAttribute("src", VIDEO_SRC);
    videoEl.load();
  }
  videoEl.pause();
  videoEl.currentTime = 0;

  const targetStart = Math.max(0, Number(CONFIG.AUDIO_START_SECOND) || 0);
  const playFromOffset = () => {
    audioEl.currentTime = targetStart;
    audioEl.play().catch(() => {});
    fallbackStartTime = performance.now();
  };

  if (audioEl.readyState >= 1) {
    playFromOffset();
  } else {
    audioEl.addEventListener("loadedmetadata", playFromOffset, { once: true });
    audioEl.play().catch(() => {});
    fallbackStartTime = performance.now();
  }

  if (!isRunning) {
    isRunning = true;
    requestAnimationFrame(updateLoop);
  }
}

function stopAsciiExperience() {
  isRunning = false;
  resetBouquet();
  try {
    audioEl.pause();
    videoEl.pause();
  } catch (e) {}
}

window.startAsciiExperience = startAsciiExperience;
window.stopAsciiExperience = stopAsciiExperience;

window.addEventListener("message", (event) => {
  const data = event.data || {};
  if (bouquetFrame && event.source === bouquetFrame.contentWindow) {
    handleBouquetMessage(data);
    return;
  }
  if (data.type === "START_ASCII_SHOW") {
    startAsciiExperience();
  } else if (data.type === "STOP_ASCII_SHOW") {
    stopAsciiExperience();
  } else if (data.type === "TOGGLE_MUTE_ASCII") {
    audioEl.muted = !audioEl.muted;
    postToBouquet({ type: "SET_MUTE_BUKET", muted: audioEl.muted });
  }
});

// Inisialisasi awal
applyAspectRatio();

// Jika dibuka langsung di tab penuh (bukan di dalam iframe kado), langsung mulai
if (window.self === window.top) {
  startAsciiExperience();
}
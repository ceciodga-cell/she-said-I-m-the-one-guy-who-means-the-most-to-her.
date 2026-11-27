// ==================================================
// MUSEUM BRIDGE — SCENE 04 (THE MUSEUM OF US)
// Menghubungkan index_2.html dengan alur The Final Secret
// Mendukung tampilan langsung maupun tersemat di dalam tab museum (iframe).
// ==================================================

(() => {
    const STORAGE_KEY = "finalSecretState_v1";
    const PENDING_SURPRISE_KEY = "pendingFinalSurprise";
    const isInIframe = (() => {
        try { return window.self !== window.top; } catch (e) { return true; }
    })();

    function notifyParent(type, extra = {}) {
        if (!isInIframe) return;
        try { window.parent.postMessage({ type, ...extra }, "*"); } catch (e) {}
    }

    function loadSecretState() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (e) {
            return null;
        }
    }

    function saveSecretState(state) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (e) {}
    }

    // 1. ROUTE GUARD: Pastikan museum hanya diakses setelah Scene 03 selesai
    const currentState = loadSecretState();
    const isAuthorized = Boolean(
        currentState &&
        currentState.isTargetUser &&
        currentState.allChallengesCompleted &&
        currentState.secretFileUnlocked &&
        currentState.letterOpened
    );

    if (!isAuthorized) {
        if (isInIframe) {
            try { window.top.location.replace("index.html"); } catch (e) { window.location.replace("index.html"); }
        } else {
            window.location.replace("index.html");
        }
        return;
    }

    // Pastikan array museumProgress tersedia
    if (!Array.isArray(currentState.museumProgress)) {
        currentState.museumProgress = [];
        saveSecretState(currentState);
    }

    const totalAvailablePhotos = (typeof imageSources !== "undefined" && Array.isArray(imageSources))
        ? imageSources.length
        : 14;

    const requiredCount = (typeof SECRET_CONFIG !== "undefined" && SECRET_CONFIG.museum && SECRET_CONFIG.museum.requiredPhotosCount)
        ? Math.min(SECRET_CONFIG.museum.requiredPhotosCount, totalAvailablePhotos)
        : 7;

    // Normalisasi URL foto agar tetap konsisten baik path relatif maupun URL penuh
    function normalizePhotoKey(src) {
        if (!src) return "";
        let decoded = src;
        try {
            decoded = decodeURIComponent(src);
        } catch (e) {}

        if (typeof imageSources !== "undefined" && Array.isArray(imageSources)) {
            const matched = imageSources.find(item => decoded.endsWith(item));
            if (matched) return matched;
        }

        const parts = decoded.split("/");
        return parts.slice(-2).join("/");
    }

    // 2. INJEKSI STYLE UI PROGRES RINGAN (SCOPED)
    function injectBridgeStyles() {
        if (document.getElementById("museumBridgeStyles")) return;
        const style = document.createElement("style");
        style.id = "museumBridgeStyles";
        style.textContent = `
            .museum-hud-bar {
                position: fixed;
                top: max(14px, env(safe-area-inset-top));
                left: max(14px, env(safe-area-inset-left));
                right: max(14px, env(safe-area-inset-right));
                display: flex;
                justify-content: space-between;
                align-items: center;
                flex-wrap: wrap;
                gap: 8px;
                z-index: 42;
                pointer-events: none;
                opacity: 0;
                transform: translateY(-10px);
                transition: opacity 0.6s ease, transform 0.6s ease;
            }
            .museum-hud-bar.visible {
                opacity: 1;
                transform: translateY(0);
            }
            .museum-hud-pill {
                pointer-events: auto;
                background: rgba(9, 19, 17, 0.86);
                backdrop-filter: blur(8px);
                border: 1.5px solid #d4af37;
                color: #fffdf9;
                padding: 8px 14px;
                min-height: 44px;
                border-radius: 999px;
                font-family: 'Fira Code', monospace;
                font-size: 0.78rem;
                font-weight: 600;
                letter-spacing: 0.3px;
                box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45);
                display: inline-flex;
                align-items: center;
                gap: 8px;
            }
            .museum-hud-pill strong {
                color: #f3e5ab;
            }
            .museum-audio-btn {
                cursor: pointer;
                transition: transform 0.2s ease, background 0.2s ease;
            }
            .museum-audio-btn:hover {
                transform: scale(1.04);
                background: rgba(25, 42, 36, 0.95);
            }
            .photo-item.memory-visited {
                border-color: #d4af37 !important;
                filter: grayscale(10%) sepia(5%) brightness(1.05) !important;
                box-shadow: 0 0 14px rgba(212, 175, 55, 0.55) !important;
            }
            .museum-unlock-banner {
                position: fixed;
                bottom: max(18px, env(safe-area-inset-bottom));
                left: 50%;
                transform: translate(-50%, 30px);
                width: 92%;
                max-width: 480px;
                background: rgba(12, 22, 19, 0.94);
                backdrop-filter: blur(12px);
                border: 2px solid #d4af37;
                border-radius: 16px;
                padding: 18px 20px;
                text-align: center;
                color: #fffdf9;
                box-shadow: 0 18px 45px rgba(0, 0, 0, 0.75), 0 0 25px rgba(212, 175, 55, 0.3);
                z-index: 45;
                opacity: 0;
                pointer-events: none;
                transition: opacity 0.65s ease, transform 0.65s ease;
            }
            .museum-unlock-banner.visible {
                opacity: 1;
                pointer-events: auto;
                transform: translate(-50%, 0);
            }
            .museum-unlock-main {
                font-family: 'Spectral', Georgia, serif;
                font-size: 1.05rem;
                font-weight: 700;
                letter-spacing: 0.8px;
                color: #f3e5ab;
                margin-bottom: 4px;
            }
            .museum-unlock-sub {
                font-family: 'Plus Jakarta Sans', sans-serif;
                font-size: 0.82rem;
                color: #e2e8f0;
                margin-bottom: 14px;
                line-height: 1.45;
            }
            .museum-unlock-btn {
                padding: 12px 22px;
                min-height: 44px;
                background: linear-gradient(135deg, #be123c, #9f1239);
                color: #fffdf9;
                border: 1.5px solid #d4af37;
                border-radius: 999px;
                font-family: 'Fira Code', monospace;
                font-size: 0.85rem;
                font-weight: 700;
                letter-spacing: 0.8px;
                cursor: pointer;
                box-shadow: 0 6px 20px rgba(190, 18, 60, 0.5);
                transition: transform 0.25s ease, box-shadow 0.25s ease;
            }
            .museum-unlock-btn:hover {
                transform: scale(1.04);
                box-shadow: 0 8px 26px rgba(212, 175, 55, 0.45);
            }
            .museum-polaroid-hint {
                margin-top: 8px;
                font-family: 'Fira Code', monospace;
                font-size: 0.76rem;
                font-weight: 600;
                color: #9f1239;
                background: #ffe4e6;
                border: 1px solid #d4af37;
                padding: 4px 10px;
                border-radius: 12px;
            }
            .museum-exit-fade {
                position: fixed;
                inset: 0;
                background: #07050a;
                z-index: 9999;
                opacity: 0;
                pointer-events: none;
                transition: opacity 0.9s ease;
            }
            .museum-exit-fade.active {
                opacity: 1;
                pointer-events: auto;
            }
        `;
        document.head.appendChild(style);
    }

    // 3. BUAT ELEMEN HUD & BANNER PENYELESAIAN
    function createBridgeUI() {
        injectBridgeStyles();

        if (!document.getElementById("museumHudBar")) {
            const hudBar = document.createElement("div");
            hudBar.id = "museumHudBar";
            hudBar.className = "museum-hud-bar";
            hudBar.innerHTML = `
                <div class="museum-hud-pill" id="museumProgressPill">
                    <span>✨ Memories:</span>
                    <strong id="museumProgressCount">0 / ${requiredCount}</strong>
                </div>
                <button type="button" class="museum-hud-pill museum-audio-btn" id="btnMuseumAudioToggle">
                    🔊 Audio: ON
                </button>
            `;
            document.body.appendChild(hudBar);
        }

        if (!document.getElementById("museumUnlockBanner")) {
            const unlockBanner = document.createElement("div");
            unlockBanner.id = "museumUnlockBanner";
            unlockBanner.className = "museum-unlock-banner";
            unlockBanner.innerHTML = `
                <p class="museum-unlock-main">ALL MEMORIES RESTORED.</p>
                <p class="museum-unlock-sub">YOU'VE SEEN EVERY PIECE OF THIS LITTLE WORLD.</p>
                <button type="button" id="btnUnlockFinalSecret" class="museum-unlock-btn">
                    [ UNLOCK THE FINAL SECRET ]
                </button>
            `;
            document.body.appendChild(unlockBanner);
        }

        if (!document.getElementById("museumExitFade")) {
            const fadeOverlay = document.createElement("div");
            fadeOverlay.id = "museumExitFade";
            fadeOverlay.className = "museum-exit-fade";
            document.body.appendChild(fadeOverlay);
        }

        const audioBtn = document.getElementById("btnMuseumAudioToggle");
        const bgMusicEl = document.getElementById("bgMusic");
        if (audioBtn && bgMusicEl) {
            audioBtn.addEventListener("click", () => {
                bgMusicEl.muted = !bgMusicEl.muted;
                audioBtn.textContent = bgMusicEl.muted ? "🔇 Audio: OFF" : "🔊 Audio: ON";
            });
        }

        const unlockBtn = document.getElementById("btnUnlockFinalSecret");
        if (unlockBtn) {
            unlockBtn.addEventListener("click", () => {
                const latest = loadSecretState() || currentState;
                latest.museumCompleted = true;
                latest.finalSurpriseUnlocked = true;
                saveSecretState(latest);

                if (bgMusicEl) {
                    try { bgMusicEl.pause(); } catch (e) {}
                }

                const fadeOverlay = document.getElementById("museumExitFade");
                if (fadeOverlay) fadeOverlay.classList.add("active");

                if (isInIframe) {
                    setTimeout(() => {
                        notifyParent("museum-done");
                    }, 750);
                } else {
                    try {
                        sessionStorage.setItem(PENDING_SURPRISE_KEY, "1");
                    } catch (e) {}
                    setTimeout(() => {
                        window.location.href = "index.html";
                    }, 950);
                }
            });
        }
    }

    function markVisitedThumbnails(visitedList) {
        const visitedSet = new Set(visitedList);
        document.querySelectorAll("#gallery-container .photo-item").forEach(img => {
            const rawAttr = img.getAttribute("src") || img.src;
            const key = normalizePhotoKey(rawAttr);
            if (visitedSet.has(key)) {
                img.classList.add("memory-visited");
            }
        });
    }

    function updateProgressUI(showUnlockBanner = true) {
        const latest = loadSecretState() || currentState;
        const visited = Array.isArray(latest.museumProgress) ? latest.museumProgress : [];
        const count = visited.length;

        const countEl = document.getElementById("museumProgressCount");
        if (countEl) {
            countEl.textContent = count >= requiredCount
                ? `${count} / ${requiredCount} ★`
                : `${count} / ${requiredCount} (Klik foto)`;
        }

        markVisitedThumbnails(visited);

        if (count >= requiredCount) {
            if (!latest.museumCompleted) {
                latest.museumCompleted = true;
                saveSecretState(latest);
            }
            const banner = document.getElementById("museumUnlockBanner");
            if (banner && showUnlockBanner) {
                banner.classList.add("visible");
            }
        }
    }

    function showPolaroidCompletionHint(isDone) {
        const polaroid = document.querySelector("#modal .polaroid");
        if (!polaroid) return;
        let hintEl = document.getElementById("museumPolaroidHint");
        if (!hintEl) {
            hintEl = document.createElement("div");
            hintEl.id = "museumPolaroidHint";
            hintEl.className = "museum-polaroid-hint";
            polaroid.appendChild(hintEl);
        }
        const latest = loadSecretState() || currentState;
        const count = (latest.museumProgress || []).length;
        hintEl.textContent = isDone
            ? "✨ Semua kenangan wajib terkumpul! Tutup foto (✕) untuk lanjut."
            : `Kenangan dikunjungi: ${count} / ${requiredCount}`;
    }

    // 4. INTERCEPT FUNGSI GALERI & POLAROID DARI script_2.js TANPA MERUSAKNYA
    function hookMuseumFunctions() {
        const origOpenEnvelope = window.openEnvelope;
        if (typeof origOpenEnvelope === "function") {
            window.openEnvelope = function (...args) {
                origOpenEnvelope.apply(this, args);
                notifyParent("museum-phase", { phase: "letter" });
            };
        }

        const origStartTransition = window.startTransition;
        if (typeof origStartTransition === "function") {
            window.startTransition = function (...args) {
                origStartTransition.apply(this, args);
                notifyParent("museum-phase", { phase: "lyrics" });
            };
        }

        const origStartGallery = window.startGallery;
        if (typeof origStartGallery === "function") {
            window.startGallery = function (...args) {
                origStartGallery.apply(this, args);
                const hud = document.getElementById("museumHudBar");
                if (hud) hud.classList.add("visible");
                updateProgressUI(true);
                notifyParent("museum-phase", { phase: "gallery" });
            };
        }

        const origOpenPhoto = window.openPhoto;
        if (typeof origOpenPhoto === "function") {
            window.openPhoto = function (src, ...rest) {
                origOpenPhoto.apply(this, [src, ...rest]);

                const key = normalizePhotoKey(src);
                const latest = loadSecretState() || currentState;
                if (!Array.isArray(latest.museumProgress)) {
                    latest.museumProgress = [];
                }
                if (key && !latest.museumProgress.includes(key)) {
                    latest.museumProgress.push(key);
                    saveSecretState(latest);
                }

                const isDone = latest.museumProgress.length >= requiredCount;
                updateProgressUI(false);
                showPolaroidCompletionHint(isDone);
                notifyParent("museum-phase", { phase: "polaroid" });
            };
        }

        const origCloseModal = window.closeModal;
        if (typeof origCloseModal === "function") {
            window.closeModal = function (...args) {
                origCloseModal.apply(this, args);
                updateProgressUI(true);
                notifyParent("museum-phase", { phase: "gallery" });
            };
        }
    }

    // Satu listener DOMContentLoaded (memperbaiki bug DOMContentLoaded bersarang)
    document.addEventListener("DOMContentLoaded", () => {
        createBridgeUI();
        hookMuseumFunctions();
        notifyParent("museum-phase", { phase: "envelope" });

        const params = new URLSearchParams(window.location.search);
        const isFromToyBox = params.get("from") === "toybox";
        const latest = loadSecretState() || currentState;

        if (latest && latest.finalSurpriseUnlocked) {
            const hudBar = document.getElementById("museumHudBar");
            if (hudBar) {
                const backToyBtn = document.createElement("button");
                backToyBtn.type = "button";
                backToyBtn.className = "museum-hud-pill museum-audio-btn";
                backToyBtn.textContent = "📦 Kotak Mainan";
                backToyBtn.addEventListener("click", () => {
                    const bgMusicEl = document.getElementById("bgMusic");
                    if (bgMusicEl) {
                        try { bgMusicEl.pause(); } catch (e) {}
                    }
                    const fade = document.getElementById("museumExitFade");
                    if (fade) fade.classList.add("active");

                    if (isInIframe) {
                        setTimeout(() => {
                            notifyParent("museum-back-toybox");
                        }, 550);
                    } else {
                        try {
                            sessionStorage.setItem("pendingOpenToyBox", "1");
                        } catch (e) {}
                        setTimeout(() => {
                            window.location.href = "index.html";
                        }, 700);
                    }
                });
                hudBar.appendChild(backToyBtn);
            }
        }

        if (isFromToyBox) {
            const hud = document.getElementById("museumHudBar");
            if (hud) hud.classList.add("visible");
            const p1 = document.getElementById("phase1");
            if (p1) p1.style.display = "none";

            const bgMusicEl = document.getElementById("bgMusic");
            if (bgMusicEl) {
                bgMusicEl.currentTime = typeof MULAI_LIRIK_DETIK !== "undefined" ? MULAI_LIRIK_DETIK : 142.5;
                bgMusicEl.volume = 0.85;
                bgMusicEl.play().catch(() => {});
            }

            const lyricScreen = document.getElementById("lyrics-screen");
            if (lyricScreen) lyricScreen.classList.add("active");
            notifyParent("museum-phase", { phase: "lyrics" });

            if (typeof playLyrics === "function") {
                playLyrics();
            } else if (typeof startGallery === "function") {
                startGallery();
            }
        }
    });
})();

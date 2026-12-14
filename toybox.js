// ==================================================
// INTERACTIVE TOY BOX ENGINE (PHASE 7)
// Box Kardus + Bulir Warna-Warni + 4 Artefak Interaktif
// ==================================================

const ToyBoxEngine = (() => {
    // Teks Surat ke-2 (Dipindahkan dari amplop awal The Museum of Us)
    const MUSEUM_CHRISTMAS_LETTER = {
        badge: "🎄 17 Desember • Christmas Anniversary ✨",
        title: "Merry Christmas & Happy 1st Anniversary!",
        content:
            "Sayaaaaanggg makasiii udah nemenin aku selama ini, makasi udah selalu ada buat aku even in my lowest.\n\n" +
            "Di hari Natal sekolah dan aniv yang spesial ini, aku bersyukur banget punya kamu. " +
            "I love u with ALLLL MY HEARTHH ISEEELLLL, i know it just the beginning of us, " +
            "and i excited to see us in future like how we celebrate 80th Anniversary of us.\n\n" +
            "I am truly lovee you isell... ❄️❤️"
    };

    // Palet warna bulir packing peanuts (cerah & pastel lembut)
    const PEANUT_COLORS = [
        "#fbcfe8", // Pink lembut
        "#fde68a", // Kuning pastel
        "#bae6fd", // Biru langit
        "#bbf7d0", // Mint hijau
        "#ddd6fe", // Lavender
        "#fed7aa", // Peach
        "#fffbeb"  // Putih krem busa
    ];

    // ==================================================
    // ILUSTRASI SVG KUSTOM (TEDDY, KUCING PUTIH, ALBUM, DVD, KACA PEMBESAR)
    // ==================================================
    function getTeddySvg() {
        return `
        <svg viewBox="0 0 120 150" width="100%" height="100%" aria-hidden="true">
            <!-- Telinga -->
            <circle cx="32" cy="34" r="16" fill="#9c6644" stroke="#582f0e" stroke-width="2.5"/>
            <circle cx="32" cy="34" r="8" fill="#ddb892"/>
            <circle cx="88" cy="34" r="16" fill="#9c6644" stroke="#582f0e" stroke-width="2.5"/>
            <circle cx="88" cy="34" r="8" fill="#ddb892"/>
            <!-- Kepala -->
            <ellipse cx="60" cy="54" rx="34" ry="30" fill="#b07d56" stroke="#582f0e" stroke-width="2.5"/>
            <!-- Moncong -->
            <ellipse cx="60" cy="63" rx="14" ry="11" fill="#ede0d4"/>
            <ellipse cx="60" cy="59" rx="5.5" ry="4" fill="#3d2314"/>
            <path d="M54 66 Q60 72 66 66" fill="none" stroke="#3d2314" stroke-width="2.2" stroke-linecap="round"/>
            <!-- Mata -->
            <circle cx="46" cy="49" r="3.8" fill="#1f130c"/>
            <circle cx="47" cy="48" r="1.2" fill="#ffffff"/>
            <circle cx="74" cy="49" r="3.8" fill="#1f130c"/>
            <circle cx="75" cy="48" r="1.2" fill="#ffffff"/>
            <!-- Pipi -->
            <ellipse cx="38" cy="58" rx="5" ry="3" fill="#f472b6" opacity="0.5"/>
            <ellipse cx="82" cy="58" rx="5" ry="3" fill="#f472b6" opacity="0.5"/>
            <!-- Badan -->
            <ellipse cx="60" cy="112" rx="30" ry="32" fill="#9c6644" stroke="#582f0e" stroke-width="2.5"/>
            <ellipse cx="60" cy="114" rx="18" ry="20" fill="#ddb892"/>
            <!-- Amplop Surat 1 di Tangan Teddy -->
            <g transform="translate(28, 78) rotate(-4)">
                <rect x="0" y="0" width="64" height="42" rx="6" fill="#fff1f2" stroke="#e11d48" stroke-width="2.2"/>
                <path d="M2 2 L32 23 L62 2" fill="none" stroke="#e11d48" stroke-width="2"/>
                <circle cx="32" cy="22" r="6" fill="#e11d48"/>
                <text x="32" y="25" text-anchor="middle" font-size="8" fill="#fff">♥</text>
            </g>
            <!-- Tangan Memegang Surat -->
            <ellipse cx="26" cy="98" rx="11" ry="9" fill="#b07d56" stroke="#582f0e" stroke-width="2"/>
            <ellipse cx="94" cy="98" rx="11" ry="9" fill="#b07d56" stroke="#582f0e" stroke-width="2"/>
        </svg>`;
    }

    function getWhiteCatSvg() {
        return `
        <svg viewBox="0 0 120 150" width="100%" height="100%" aria-hidden="true">
            <!-- Telinga Kucing Putih -->
            <polygon points="26,50 34,14 54,36" fill="#ffffff" stroke="#cbd5e1" stroke-width="2.5" stroke-linejoin="round"/>
            <polygon points="32,44 36,22 49,36" fill="#fbcfe8"/>
            <polygon points="94,50 86,14 66,36" fill="#ffffff" stroke="#cbd5e1" stroke-width="2.5" stroke-linejoin="round"/>
            <polygon points="88,44 84,22 71,36" fill="#fbcfe8"/>
            <!-- Kepala -->
            <ellipse cx="60" cy="56" rx="34" ry="28" fill="#ffffff" stroke="#cbd5e1" stroke-width="2.5"/>
            <!-- Mata Biru-Pink Lembut -->
            <circle cx="46" cy="52" r="4.2" fill="#1e293b"/>
            <circle cx="47.2" cy="50.5" r="1.4" fill="#ffffff"/>
            <circle cx="74" cy="52" r="4.2" fill="#1e293b"/>
            <circle cx="75.2" cy="50.5" r="1.4" fill="#ffffff"/>
            <!-- Hidung & Mulut Kucing (:3) -->
            <polygon points="57,59 63,59 60,63" fill="#f472b6"/>
            <path d="M52 65 Q56 69 60 64 Q64 69 68 65" fill="none" stroke="#64748b" stroke-width="2" stroke-linecap="round"/>
            <!-- Kumis Halus -->
            <line x1="18" y1="56" x2="32" y2="58" stroke="#94a3b8" stroke-width="1.6" stroke-linecap="round"/>
            <line x1="18" y1="63" x2="32" y2="63" stroke="#94a3b8" stroke-width="1.6" stroke-linecap="round"/>
            <line x1="88" y1="58" x2="102" y2="56" stroke="#94a3b8" stroke-width="1.6" stroke-linecap="round"/>
            <line x1="88" y1="63" x2="102" y2="63" stroke="#94a3b8" stroke-width="1.6" stroke-linecap="round"/>
            <!-- Pipi -->
            <ellipse cx="37" cy="60" rx="5" ry="2.8" fill="#f9a8d4" opacity="0.65"/>
            <ellipse cx="83" cy="60" rx="5" ry="2.8" fill="#f9a8d4" opacity="0.65"/>
            <!-- Badan Putih Bersih -->
            <ellipse cx="60" cy="112" rx="28" ry="31" fill="#ffffff" stroke="#cbd5e1" stroke-width="2.5"/>
            <!-- Pita Leher -->
            <path d="M48 84 L60 90 L72 84 L70 93 L60 90 L50 93 Z" fill="#f43f5e"/>
            <!-- Amplop Surat 2 (Christmas Anniversary) -->
            <g transform="translate(28, 82) rotate(4)">
                <rect x="0" y="0" width="64" height="42" rx="6" fill="#fffbeb" stroke="#d97706" stroke-width="2.2"/>
                <path d="M2 2 L32 23 L62 2" fill="none" stroke="#d97706" stroke-width="2"/>
                <circle cx="32" cy="22" r="6" fill="#be123c"/>
                <text x="32" y="25" text-anchor="middle" font-size="8" fill="#fde047">★</text>
            </g>
            <!-- Cakar Putih Memegang Surat -->
            <ellipse cx="26" cy="100" rx="10" ry="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
            <ellipse cx="94" cy="100" rx="10" ry="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
        </svg>`;
    }

    function getVintageAlbumSvg() {
        return `
        <svg viewBox="0 0 120 150" width="100%" height="100%" aria-hidden="true">
            <!-- Halaman Kertas Tebal -->
            <rect x="22" y="18" width="82" height="116" rx="6" fill="#fef3c7" stroke="#b45309" stroke-width="2"/>
            <!-- Sampul Kulit Usang -->
            <rect x="16" y="14" width="84" height="118" rx="6" fill="#6b3e26" stroke="#3e1f0d" stroke-width="2.5"/>
            <!-- Punggung Buku -->
            <rect x="16" y="14" width="13" height="118" rx="3" fill="#4a2816"/>
            <!-- Sudut Kuningan Antik -->
            <polygon points="86,14 100,14 100,28" fill="#f59e0b"/>
            <polygon points="86,132 100,132 100,118" fill="#f59e0b"/>
            <!-- Bingkai Emas Usang -->
            <rect x="36" y="28" width="54" height="88" rx="4" fill="none" stroke="#fbbf24" stroke-width="1.6" stroke-dasharray="4 2"/>
            <!-- Foto Mini di Sampul -->
            <rect x="44" y="38" width="38" height="30" rx="2" fill="#fde68a" stroke="#92400e" stroke-width="1.5"/>
            <circle cx="56" cy="49" r="4" fill="#d97706"/>
            <path d="M46 66 L58 54 L68 62 L75 56 L80 66 Z" fill="#b45309"/>
            <text x="63" y="86" text-anchor="middle" font-family="Georgia, serif" font-size="8.5" font-weight="bold" fill="#fde68a">OUR</text>
            <text x="63" y="97" text-anchor="middle" font-family="Georgia, serif" font-size="8" font-weight="bold" fill="#fde68a">ALBUM</text>
        </svg>`;
    }

    function getRetroDvdSvg() {
        return `
        <svg viewBox="0 0 120 150" width="100%" height="100%" aria-hidden="true">
            <!-- Casing Kotak DVD Hitam Retro -->
            <rect x="18" y="14" width="84" height="120" rx="6" fill="#18181b" stroke="#f472b6" stroke-width="2.4"/>
            <!-- Header DVD Video -->
            <rect x="18" y="14" width="84" height="18" rx="4" fill="#27272a"/>
            <text x="60" y="26" text-anchor="middle" font-family="Courier New, monospace" font-size="8.5" font-weight="bold" fill="#fbcfe8">DVD // ASCII</text>
            <!-- Piringan DVD Mengintip di Tengah -->
            <circle cx="60" cy="74" r="31" fill="url(#dvdGrad)" stroke="#ffffff" stroke-width="1.8"/>
            <circle cx="60" cy="74" r="9" fill="#18181b" stroke="#e4e4e7" stroke-width="2"/>
            <!-- Label Stiker Tulisan Tangan -->
            <rect x="28" y="110" width="64" height="16" rx="3" fill="#fff1f2"/>
            <text x="60" y="121" text-anchor="middle" font-family="Courier New, monospace" font-size="8" font-weight="bold" fill="#be185d">her - JVKE</text>
            <defs>
                <linearGradient id="dvdGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#f472b6"/>
                    <stop offset="50%" stop-color="#38bdf8"/>
                    <stop offset="100%" stop-color="#fde047"/>
                </linearGradient>
            </defs>
        </svg>`;
    }

    function getMagnifierSvg() {
        return `
        <svg viewBox="0 0 120 150" width="100%" height="100%" aria-hidden="true">
            <defs>
                <linearGradient id="magLensGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#f5f3ff" stop-opacity="0.95"/>
                    <stop offset="55%" stop-color="#fbcfe8" stop-opacity="0.82"/>
                    <stop offset="100%" stop-color="#c4b5fd" stop-opacity="0.9"/>
                </linearGradient>
                <linearGradient id="magHandleGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stop-color="#6b3e26"/>
                    <stop offset="50%" stop-color="#9c6644"/>
                    <stop offset="100%" stop-color="#582f0e"/>
                </linearGradient>
            </defs>
            <!-- Gagang Kaca Pembesar -->
            <g transform="rotate(34 62 72)">
                <rect x="54" y="88" width="14" height="52" rx="7" fill="url(#magHandleGrad)" stroke="#3e1f0d" stroke-width="2.2"/>
                <rect x="53" y="83" width="16" height="10" rx="3" fill="#f59e0b" stroke="#92400e" stroke-width="1.8"/>
            </g>
            <!-- Bingkai Emas Kaca Pembesar -->
            <circle cx="56" cy="54" r="35" fill="#fbbf24" stroke="#92400e" stroke-width="2.8"/>
            <!-- Lensa Kaca Pastel -->
            <circle cx="56" cy="54" r="27" fill="url(#magLensGrad)" stroke="#7c3aed" stroke-width="1.8"/>
            <!-- Ikon Gelembung Chat Mini di Dalam Lensa -->
            <rect x="41" y="42" width="28" height="19" rx="7" fill="#ffffff" stroke="#7c3aed" stroke-width="1.8"/>
            <polygon points="47,60 44,67 53,61" fill="#ffffff" stroke="#7c3aed" stroke-width="1.5" stroke-linejoin="round"/>
            <circle cx="49" cy="51.5" r="2" fill="#ec4899"/>
            <circle cx="55" cy="51.5" r="2" fill="#8b5cf6"/>
            <circle cx="61" cy="51.5" r="2" fill="#ec4899"/>
            <!-- Kilau Kaca -->
            <path d="M36 42 Q43 32 56 32" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.85"/>
        </svg>`;
    }

    // ==================================================
    // GENERATOR BULIR WARNA-WARNI (PACKING PEANUTS)
    // ==================================================
    function populatePackingPeanuts() {
        const backLayer = document.getElementById("peanutsBackLayer");
        const frontLayer = document.getElementById("peanutsFrontLayer");
        if (!backLayer || !frontLayer) return;

        backLayer.innerHTML = "";
        frontLayer.innerHTML = "";

        // 48 bulir di lapisan belakang
        for (let i = 0; i < 48; i++) {
            const p = document.createElement("div");
            p.className = "foam-peanut";
            const w = 26 + (i % 4) * 5;
            const h = 15 + (i % 3) * 3;
            const left = ((i * 19) % 94);
            const bottom = Math.floor(i / 8) * 24 + (i % 3) * 6;
            const rot = ((i * 37) % 140) - 70;
            p.style.width = `${w}px`;
            p.style.height = `${h}px`;
            p.style.left = `${left}%`;
            p.style.bottom = `${bottom}px`;
            p.style.backgroundColor = PEANUT_COLORS[i % PEANUT_COLORS.length];
            p.style.transform = `rotate(${rot}deg)`;
            backLayer.appendChild(p);
        }

        // 42 bulir di lapisan depan (menutupi setengah badan mainan)
        for (let i = 0; i < 42; i++) {
            const p = document.createElement("div");
            p.className = "foam-peanut";
            const w = 28 + (i % 3) * 6;
            const h = 16 + (i % 3) * 3;
            const left = ((i * 23 + 5) % 93);
            const bottom = Math.floor(i / 8) * 18 + (i % 4) * 5;
            const rot = ((i * 53) % 150) - 75;
            p.style.width = `${w}px`;
            p.style.height = `${h}px`;
            p.style.left = `${left}%`;
            p.style.bottom = `${bottom}px`;
            p.style.backgroundColor = PEANUT_COLORS[(i + 2) % PEANUT_COLORS.length];
            p.style.transform = `rotate(${rot}deg)`;
            frontLayer.appendChild(p);
        }
    }

    function triggerPeanutRustle() {
        const stage = document.getElementById("cardboardBoxStage");
        if (!stage) return;
        stage.classList.add("peanuts-rustle");
        if (typeof SysSFX !== "undefined") SysSFX.hover();
        setTimeout(() => {
            stage.classList.remove("peanuts-rustle");
        }, 380);
    }

    // ==================================================
    // BUKA SCENE KOTAK MAINAN
    // ==================================================
    function openToyBox() {
        document.body.classList.remove(
            "theme-default", "theme-pacar", "theme-tamu", "theme-creator",
            "theme-secret-offline", "theme-secret-warm", "theme-secret-surprise"
        );
        document.body.classList.add("theme-toybox");

        const titleEl = document.getElementById("terminalTitle");
        const badgeEl = document.getElementById("modeBadge");
        if (titleEl) titleEl.textContent = "MEMORY ARCHIVE // TOY BOX";
        if (badgeEl) badgeEl.textContent = "UNLOCKED ♥";

        setScene("sceneToyBox");
        populatePackingPeanuts();

        // Render SVG pada ke-5 slot mainan
        const figTeddy = document.getElementById("toyFigTeddy");
        const figCat = document.getElementById("toyFigCat");
        const figAlbum = document.getElementById("toyFigAlbum");
        const figDvd = document.getElementById("toyFigDvd");
        const figMagnifier = document.getElementById("toyFigMagnifier");

        if (figTeddy) figTeddy.innerHTML = getTeddySvg();
        if (figCat) figCat.innerHTML = getWhiteCatSvg();
        if (figAlbum) figAlbum.innerHTML = getVintageAlbumSvg();
        if (figDvd) figDvd.innerHTML = getRetroDvdSvg();
        if (figMagnifier) figMagnifier.innerHTML = getMagnifierSvg();

        document.querySelectorAll(".toy-slot").forEach(slot => {
            slot.classList.remove("is-activated", "is-peeking");
        });
    }

    // ==================================================
    // AKSI 1 & 2: TEDDY BEAR (SURAT 1) & KUCING PUTIH (SURAT 2)
    // ==================================================
    async function playCarrierLetterSequence(type) {
        const overlay = document.getElementById("artifactActionOverlay");
        const stage = document.getElementById("artifactActionStage");
        if (!overlay || !stage) return;

        const isTeddy = type === "teddy";
        const letterCfg = (typeof SECRET_CONFIG !== "undefined" && SECRET_CONFIG.letter) ? SECRET_CONFIG.letter : {};

        const letterData = isTeddy
            ? {
                badge: letterCfg.badge || "PRIVATE MESSAGE // SURAT 01",
                title: letterCfg.title || "Before You Continue...",
                body: [
                    letterCfg.greeting,
                    letterCfg.story,
                    letterCfg.gratitude,
                    letterCfg.personalMessage,
                    letterCfg.closing
                ].filter(Boolean).join("\n\n")
            }
            : {
                badge: MUSEUM_CHRISTMAS_LETTER.badge,
                title: MUSEUM_CHRISTMAS_LETTER.title,
                body: MUSEUM_CHRISTMAS_LETTER.content
            };

        stage.innerHTML = `
            <div id="carrierCharBox" class="carrier-character">
                ${isTeddy ? getTeddySvg() : getWhiteCatSvg()}
            </div>
            <div id="flyingEnvBox" class="flying-envelope">
                ${isTeddy ? "💌" : "❄️💌"}
            </div>
            <div id="toyLetterCard" class="toy-letter-modal-card">
                <div class="toy-letter-head">
                    <span>${letterData.badge}</span>
                    <button type="button" id="btnCloseToyLetter" class="btn-skip-type">Tutup Surat ✕</button>
                </div>
                <h3 class="toy-letter-title">${letterData.title}</h3>
                <div class="toy-letter-content">${letterData.body}</div>
            </div>
        `;

        overlay.classList.add("active");
        if (typeof SysSFX !== "undefined") SysSFX.surpriseSparkle();

        await sleep(80);
        const charBox = document.getElementById("carrierCharBox");
        const envBox = document.getElementById("flyingEnvBox");
        const letterCard = document.getElementById("toyLetterCard");

        // 1. Teddy / Kucing Putih maju membawa surat ke user
        if (charBox) charBox.classList.add("walk-forward");
        await sleep(950);

        // 2. Surat terbang berputar keluar ke arah user
        if (charBox) charBox.classList.add("step-back");
        if (envBox) envBox.classList.add("fly-to-user");
        await sleep(950);

        // 3. Kertas surat terbuka di layar
        if (charBox) charBox.style.display = "none";
        if (envBox) envBox.style.display = "none";
        if (letterCard) letterCard.classList.add("visible");

        const closeBtn = document.getElementById("btnCloseToyLetter");
        if (closeBtn) {
            closeBtn.onclick = () => closeActionOverlay();
        }
    }

    // ==================================================
    // AKSI 3: BUKU ALBUM USANG -> TERBUKA KE MUSEUM (14 FOTO)
    // ==================================================
    async function playVintageAlbumSequence() {
        const overlay = document.getElementById("artifactActionOverlay");
        const stage = document.getElementById("artifactActionStage");
        if (!overlay || !stage) return;

        stage.innerHTML = `
            <div id="vintageAlbum3d" class="vintage-album-3d">
                <div class="album-pages-base">
                    <span style="font-size:28px; margin-bottom:8px;">✨📸✨</span>
                    <strong style="font-size:14px;">14 Memories</strong>
                    <span style="font-size:11px; margin-top:4px;">Opening Gallery...</span>
                </div>
                <div class="album-cover-front">
                    <span style="font-size:11px; letter-spacing:2px; opacity:0.85;">ARCHIVE</span>
                    <strong style="font-family:Georgia,serif; font-size:18px; margin:10px 0; text-align:center;">
                        The Museum<br>of Us
                    </strong>
                    <span style="font-size:20px;">📖</span>
                </div>
            </div>
        `;

        overlay.classList.add("active");
        if (typeof SysSFX !== "undefined") SysSFX.callConnectedRomantic();

        await sleep(80);
        const book = document.getElementById("vintageAlbum3d");
        if (book) book.classList.add("approach");

        await sleep(750);
        if (book) book.classList.add("open-book");

        await sleep(950);
        if (book) book.classList.add("zoom-into-pages");

        await sleep(680);
        const museumUrl = (typeof SECRET_CONFIG !== "undefined" && SECRET_CONFIG.museum && SECRET_CONFIG.museum.url)
            ? SECRET_CONFIG.museum.url
            : "index_2.html";
        window.location.href = `${museumUrl}?from=toybox`;
    }

    // ==================================================
    // AKSI 4: KOTAK DVD LAMA -> BERPUTAR MEMUTAR VIDEO ASCII
    // ==================================================
    async function playRetroDvdSequence() {
        const overlay = document.getElementById("artifactActionOverlay");
        const stage = document.getElementById("artifactActionStage");
        if (!overlay || !stage) return;

        stage.innerHTML = `
            <div id="retroDvd3d" class="retro-dvd-3d">
                <div class="dvd-tray-base">
                    <div class="dvd-disc"></div>
                </div>
                <div class="dvd-case-cover">
                    <span style="font-family:var(--font-code); font-size:10px; letter-spacing:1.5px; color:#f472b6;">
                        SPECIAL EDITION DISC
                    </span>
                    <div style="text-align:center;">
                        <strong style="font-family:var(--font-code); font-size:18px; color:#ffffff;">her — JVKE</strong>
                        <p style="font-size:11px; color:#fbcfe8; margin-top:4px;">ASCII Visual Memory</p>
                    </div>
                    <span style="font-family:var(--font-code); font-size:10px; opacity:0.8;">▶ PLAY</span>
                </div>
            </div>
        `;

        overlay.classList.add("active");
        if (typeof SysSFX !== "undefined") SysSFX.surpriseSparkle();

        await sleep(80);
        const dvd = document.getElementById("retroDvd3d");
        if (dvd) dvd.classList.add("approach");

        await sleep(650);
        if (dvd) {
            dvd.classList.add("open-case");
            dvd.classList.add("spin-disc");
        }

        await sleep(950);
        if (dvd) dvd.classList.add("zoom-into-disc");

        await sleep(620);
        closeActionOverlay();

        // Langsung luncurkan pemutar Video ASCII layar penuh (tanpa layar interface awal)
        if (typeof SecretFlow !== "undefined" && typeof SecretFlow.launchAsciiTheater === "function") {
            SecretFlow.launchAsciiTheater();
        }
    }

    function closeActionOverlay() {
        const overlay = document.getElementById("artifactActionOverlay");
        const stage = document.getElementById("artifactActionStage");
        if (overlay) overlay.classList.remove("active");
        if (stage) stage.innerHTML = "";
        document.querySelectorAll(".toy-slot").forEach(slot => {
            slot.classList.remove("is-activated", "is-peeking");
        });
    }

    function bindToyBoxEvents() {
        const slots = document.querySelectorAll(".toy-slot");
        slots.forEach(slot => {
            const actionType = slot.getAttribute("data-toy");

            slot.addEventListener("mouseenter", () => {
                triggerPeanutRustle();
            });

            slot.addEventListener("keydown", (e) => {
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    slot.click();
                }
            });

            // Dukungan layar sentuh HP: sentuhan pertama mengangkat mainan dari bulir, sentuhan kedua menjalankan aksi
            slot.addEventListener("touchstart", (e) => {
                if (!slot.classList.contains("is-peeking")) {
                    e.preventDefault();
                    slots.forEach(s => s.classList.remove("is-peeking"));
                    slot.classList.add("is-peeking");
                    triggerPeanutRustle();
                }
            }, { passive: false });

            slot.addEventListener("click", async () => {
                slots.forEach(s => s.classList.remove("is-activated", "is-peeking"));
                slot.classList.add("is-activated");
                triggerPeanutRustle();

                await sleep(320);

                if (actionType === "teddy") {
                    playCarrierLetterSequence("teddy");
                } else if (actionType === "cat") {
                    playCarrierLetterSequence("cat");
                } else if (actionType === "album") {
                    playVintageAlbumSequence();
                } else if (actionType === "dvd") {
                    playRetroDvdSequence();
                } else if (actionType === "magnifier") {
                    if (typeof SysSFX !== "undefined") SysSFX.surpriseSparkle();
                    window.location.href = "text_wa.html?from=toybox";
                }
            });
        });

        const btnBackMenu = document.getElementById("btnToyBoxToMenu");
        if (btnBackMenu) {
            btnBackMenu.onclick = () => {
                if (typeof SysSFX !== "undefined") SysSFX.click();
                document.body.classList.remove("theme-toybox");
                updateTheme(currentMode);
                setScene("sceneMenuUtama");
            };
        }
    }

    document.addEventListener("DOMContentLoaded", () => {
        bindToyBoxEvents();
    });

    return {
        openToyBox,
        closeActionOverlay
    };
})();
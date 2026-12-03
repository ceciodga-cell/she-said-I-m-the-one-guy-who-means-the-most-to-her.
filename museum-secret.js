// ==========================================================
// MUSEUM SECRET 2.5D — penyajian sinematik jalur rahasia
// Scene 02 (blackout + senter + gagang pintu) & Ceruk + Tab Museum (iframe index_2.html)
// serta tautan Kotak Mainan album -> Tab Museum (?from=toybox).
// Tidak mengubah ID/fungsi/teks script.js.
// ==========================================================
(() => {
    const body = document.body;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ---- 1) panggung blackout & senter Scene 02 ----
    const blackoutRoom = document.createElement('div');
    blackoutRoom.id = 'secBlackoutRoom';
    blackoutRoom.setAttribute('aria-hidden', 'true');
    blackoutRoom.innerHTML = '<div class="sec-bo-arch"></div><div class="sec-bo-flashlight"></div>';
    body.appendChild(blackoutRoom);

    function moveFlashlight(x, y) {
        const px = Math.max(0, Math.min(100, (x / Math.max(1, innerWidth)) * 100));
        const py = Math.max(0, Math.min(100, (y / Math.max(1, innerHeight)) * 100));
        blackoutRoom.style.setProperty('--fx', px.toFixed(1) + '%');
        blackoutRoom.style.setProperty('--fy', py.toFixed(1) + '%');
        if (!reduce) {
            const ox = ((x / Math.max(1, innerWidth)) - .5) * -22;
            const oy = ((y / Math.max(1, innerHeight)) - .5) * -12;
            blackoutRoom.style.setProperty('--bo-px', ox.toFixed(1) + 'px');
            blackoutRoom.style.setProperty('--bo-py', oy.toFixed(1) + 'px');
        }
    }

    addEventListener('pointermove', e => {
        if (body.classList.contains('theme-secret-offline')) moveFlashlight(e.clientX, e.clientY);
        if (!reduce && body.classList.contains('alcove-active') && e.pointerType === 'mouse') {
            const ax = ((e.clientX / Math.max(1, innerWidth)) - .5) * -16;
            const ay = ((e.clientY / Math.max(1, innerHeight)) - .5) * -10;
            alcoveStage.style.setProperty('--al-px', ax.toFixed(1) + 'px');
            alcoveStage.style.setProperty('--al-py', ay.toFixed(1) + 'px');
        }
    }, { passive: true });

    addEventListener('touchmove', e => {
        if (body.classList.contains('theme-secret-offline') && e.touches.length) {
            moveFlashlight(e.touches[0].clientX, e.touches[0].clientY);
        }
    }, { passive: true });

    // ---- 2) panggung ceruk + tab museum ----
    const alcoveStage = document.createElement('div');
    alcoveStage.id = 'secAlcoveStage';
    alcoveStage.innerHTML = `
        <div class="alcove-backdrop"></div>
        <div class="alcove-stand"></div>
        <div class="alcove-tablet-wrap">
            <div class="alcove-tablet-bezel">
                <div class="alcove-tablet-topbar">
                    <span class="alcove-tablet-tag">ARCHIVE TAB // THE MUSEUM OF US</span>
                    <button type="button" id="btnTabletCloseFallback" class="btn btn-secondary btn-sm" style="min-height:36px; padding:4px 12px; display:none;">Tutup Tab</button>
                </div>
                <div class="alcove-tablet-screen">
                    <iframe id="museumTabletFrame" title="The Museum of Us" allow="autoplay"></iframe>
                </div>
            </div>
        </div>`;
    body.appendChild(alcoveStage);

    const tabletFrame = alcoveStage.querySelector('#museumTabletFrame');
    const PHASE_GLOW = {
        envelope: 'rgba(190, 18, 60, .38)',
        letter:   'rgba(212, 175, 55, .36)',
        lyrics:   'rgba(212, 175, 55, .28)',
        gallery:  'rgba(16, 185, 129, .26)',
        polaroid: 'rgba(243, 229, 171, .44)'
    };

    function stopTerminalAudio() {
        const bgm = document.getElementById('secretBgmAudio');
        if (bgm) { try { bgm.pause(); bgm.currentTime = 0; } catch (e) {} }
        const muteBtn = document.getElementById('btnSecretBgmToggle');
        if (muteBtn && /ON/i.test(muteBtn.textContent)) muteBtn.click();
    }

    function openMuseumTablet(url) {
        stopTerminalAudio();
        alcoveStage.style.setProperty('--alcove-glow', PHASE_GLOW.envelope);
        body.classList.add('alcove-active', 'alcove-tab-open');
        if (tabletFrame) tabletFrame.src = url;
    }

    function closeMuseumTablet() {
        body.classList.remove('alcove-tab-open', 'alcove-active');
        if (tabletFrame) tabletFrame.src = 'about:blank';
    }

    // ---- 3) cegah navigasi penuh pada tombol [ THERE'S SOMETHING ELSE ] ----
    document.addEventListener('click', e => {
        const btn = e.target.closest && e.target.closest('#btnLetterNextToMuseum');
        if (!btn) return;
        e.preventDefault();
        e.stopImmediatePropagation();

        if (typeof SysSFX !== 'undefined') SysSFX.click();
        const url = (typeof SECRET_CONFIG !== 'undefined' && SECRET_CONFIG.museum && SECRET_CONFIG.museum.url)
            ? SECRET_CONFIG.museum.url
            : 'index_2.html';
        openMuseumTablet(url);
    }, true);

    // ---- 4) cegah navigasi penuh pada buku album Kotak Mainan -> ?from=toybox di tab museum ----
    let albumSeqBusy = false;
    document.addEventListener('click', async e => {
        const slot = e.target.closest && e.target.closest('.toy-slot[data-toy="album"]');
        if (!slot) return;
        if (slot.closest('#sceneToyBox') && !slot.closest('#sceneToyBox').classList.contains('active')) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (albumSeqBusy) return;
        albumSeqBusy = true;

        const overlay = document.getElementById('artifactActionOverlay');
        const stage = document.getElementById('artifactActionStage');
        if (overlay && stage) {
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
                </div>`;
            overlay.classList.add('active');
            if (typeof SysSFX !== 'undefined') SysSFX.callConnectedRomantic();
            const wait = ms => new Promise(r => setTimeout(r, ms));
            await wait(80);
            const book = document.getElementById('vintageAlbum3d');
            if (book) book.classList.add('approach');
            await wait(700);
            if (book) book.classList.add('open-book');
            await wait(900);
            if (book) book.classList.add('zoom-into-pages');
            await wait(620);
            if (typeof ToyBoxEngine !== 'undefined') ToyBoxEngine.closeActionOverlay();
        }
        albumSeqBusy = false;
        const base = (typeof SECRET_CONFIG !== 'undefined' && SECRET_CONFIG.museum && SECRET_CONFIG.museum.url)
            ? SECRET_CONFIG.museum.url
            : 'index_2.html';
        openMuseumTablet(`${base}?from=toybox`);
    }, true);

    // ---- 5) sinkronkan Scene 05 tanpa reload halaman setelah selesai di museum ----
    async function enterFinaleFromTablet() {
        closeMuseumTablet();
        if (typeof SecretFlow !== 'undefined') {
            SecretFlow.onUserIdentified(
                (typeof currentMode !== 'undefined' && (currentMode === 'pacar' || currentMode === 'kaciu')) ? currentMode : 'pacar',
                (typeof currentUser !== 'undefined' && currentUser && currentUser !== 'pengguna misterius') ? currentUser : 'Isell'
            );
        }

        body.classList.remove('theme-default', 'theme-pacar', 'theme-tamu', 'theme-creator', 'theme-secret-offline', 'theme-secret-warm', 'theme-toybox');
        body.classList.add('theme-secret-surprise');

        const titleEl = document.getElementById('terminalTitle');
        const badgeEl = document.getElementById('modeBadge');
        if (titleEl) titleEl.textContent = 'FINAL CHAPTER // ONE LAST THING';
        if (badgeEl) badgeEl.textContent = 'JUST FOR YOU ♥';

        if (typeof setScene === 'function') setScene('sceneSecretSurprise');

        const cfg = (typeof SECRET_CONFIG !== 'undefined' && SECRET_CONFIG.surprise)
            ? SECRET_CONFIG.surprise
            : { subtitle: 'A Special Gift Just For You', asciiVideoUrl: 'index_3.html' };
        const subBadge = document.getElementById('surpriseSubtitleBadge');
        if (subBadge) subBadge.textContent = cfg.subtitle || 'A Special Gift Just For You';

        const intro = document.getElementById('surpriseIntroLines');
        const giftStage = document.getElementById('giftBoxStage');
        const giftBox = document.getElementById('secretGiftBox');
        const extrasBox = document.getElementById('surpriseExtrasContainer');
        const closingBox = document.getElementById('surpriseClosingLines');
        if (!intro || !giftStage || !giftBox) return;

        intro.innerHTML = '';
        giftStage.style.display = 'none';
        giftStage.classList.remove('visible');
        giftBox.classList.remove('opened');
        if (extrasBox) extrasBox.style.display = 'none';
        if (closingBox) { closingBox.style.display = 'none'; closingBox.classList.remove('visible'); }

        const asciiFrame = document.getElementById('asciiTheaterFrame');
        if (asciiFrame && !asciiFrame.getAttribute('src')) {
            asciiFrame.src = cfg.asciiVideoUrl || 'index_3.html';
        }

        const lines = [
            { text: 'YOU MADE IT THIS FAR.', highlight: false, delay: 750 },
            { text: 'THERE WAS ONE LAST THING I WANTED YOU TO FIND.', highlight: false, delay: 950 },
            { text: 'AND THIS ONE...', highlight: false, delay: 800 },
            { text: 'IS JUST FOR YOU.', highlight: true, delay: 600 }
        ];
        for (const item of lines) {
            const p = document.createElement('p');
            p.className = `surprise-intro-line ${item.highlight ? 'highlight' : ''}`.trim();
            p.textContent = item.text;
            intro.appendChild(p);
            await new Promise(r => setTimeout(r, reduce ? 60 : item.delay));
        }

        giftStage.style.display = 'flex';
        requestAnimationFrame(() => giftStage.classList.add('visible'));
    }

    // ---- 6) dengarkan postMessage dari iframe index_2.html ----
    window.addEventListener('message', ev => {
        const data = ev.data;
        if (!data || typeof data !== 'object') return;
        if (data.type === 'museum-phase') {
            alcoveStage.style.setProperty('--alcove-glow', PHASE_GLOW[data.phase] || PHASE_GLOW.envelope);
        } else if (data.type === 'museum-done') {
            enterFinaleFromTablet();
        } else if (data.type === 'museum-back-toybox') {
            closeMuseumTablet();
            if (typeof SecretFlow !== 'undefined') {
                SecretFlow.onUserIdentified(
                    (typeof currentMode !== 'undefined' && (currentMode === 'pacar' || currentMode === 'kaciu')) ? currentMode : 'pacar',
                    (typeof currentUser !== 'undefined' && currentUser && currentUser !== 'pengguna misterius') ? currentUser : 'Isell'
                );
            }
            if (typeof ToyBoxEngine !== 'undefined') ToyBoxEngine.openToyBox();
        }
    });

    // ---- 7) sinkronisasi status ceruk saat berpindah scene ----
    function syncSecretStage() {
        const act = document.querySelector('.scene.active');
        const id = act ? act.id : '';
        if (id === 'sceneSecretLetter') {
            body.classList.add('alcove-active');
        } else if (!body.classList.contains('alcove-tab-open')) {
            body.classList.remove('alcove-active');
        }
        if (id === 'sceneSecretOffline') {
            moveFlashlight(innerWidth * .5, innerHeight * .45);
        }
    }
    document.querySelectorAll('.scene').forEach(s => {
        new MutationObserver(syncSecretStage).observe(s, { attributes: true, attributeFilter: ['class'] });
    });
    syncSecretStage();

    // ---- 8) saat teater ASCII / bunga terbuka, hentikan render halaman di belakangnya ----
    // Overlay teater tidak benar-benar opak bagi browser (latarnya gradien), jadi dunia museum,
    // kanvas ambient, dan elemen dekor di belakangnya tetap digambar tiap frame dan membuat
    // video "her" serta bunga lag. Kelas theater-open menyembunyikannya (aturan CSS ada di museum-core.css).
    const theaterOverlay = document.getElementById('asciiTheaterOverlay');
    if (theaterOverlay) {
        const syncTheater = () => body.classList.toggle('theater-open', theaterOverlay.classList.contains('active'));
        new MutationObserver(syncTheater).observe(theaterOverlay, { attributes: true, attributeFilter: ['class'] });
        syncTheater();
    }
})();

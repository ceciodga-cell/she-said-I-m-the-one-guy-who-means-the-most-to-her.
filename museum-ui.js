// ==========================================================
// MUSEUM UI — lapisan presentasi (tanpa mengubah logika script.js)
// 1) skin on/off mengikuti tema  2) gerbang pembuka  3) cahaya pindah mode
// 4) latar ambient canvas + partikel vektor pengganti emoji  5) cahaya kursor
// ==========================================================
(() => {
    const body = document.body;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const themeOf = () => [...body.classList].find(c => c.startsWith('theme-')) || 'theme-default';
    const isSecret = t => t.indexOf('theme-secret') === 0;

    // ---- 1) skin hanya aktif di tema non-rahasia ----
    let lastTheme = themeOf();
    function syncSkin() {
        const on = !isSecret(themeOf());
        if (body.classList.contains('museum-skin') !== on) body.classList.toggle('museum-skin', on);
    }
    syncSkin();

    // ---- 2) perbaiki tombol baris duplikat pada finale (jika terlihat) ----
    document.addEventListener('DOMContentLoaded', () => {
        const altReplay = document.getElementById('btnReplayAsciiGift2');
        const primaryReplay = document.getElementById('btnReplayAsciiGift');
        if (altReplay && primaryReplay) {
            altReplay.addEventListener('click', () => primaryReplay.click());
        }
        const altBack = document.getElementById('btnFinishBackMenu2');
        const primaryBack = document.getElementById('btnFinishBackMenu');
        if (altBack && primaryBack) {
            altBack.addEventListener('click', () => primaryBack.click());
        }
    });

    // ---- 3) posisi terakhir interaksi: asal cahaya saat mode berganti ----
    let lastX = innerWidth / 2, lastY = innerHeight / 2;
    addEventListener('pointerdown', e => { lastX = e.clientX; lastY = e.clientY; }, { passive: true });

    function bloom() {
        if (reduce) return;
        const el = document.createElement('div');
        el.className = 'mc-bloom';
        el.style.setProperty('--bx', lastX + 'px');
        el.style.setProperty('--by', lastY + 'px');
        document.body.appendChild(el);
        setTimeout(() => el.remove(), 1200);
    }

    new MutationObserver(() => {
        syncSkin();
        const t = themeOf();
        if (t !== lastTheme) {
            const prev = lastTheme;
            lastTheme = t;
            readColors();
            if (!isSecret(t) && !isSecret(prev)) bloom();
        }
    }).observe(body, { attributes: true, attributeFilter: ['class'] });

    // ---- 4) gerbang pembuka: denah galeri tergambar, lalu tirai terangkat ----
    function openingVeil() {
        if (reduce) return;
        const veil = document.createElement('div');
        veil.className = 'mc-veil';
        veil.setAttribute('aria-hidden', 'true');
        veil.innerHTML = `
        <svg class="mc-plan" viewBox="0 0 400 250">
            <rect class="outer" x="6" y="6" width="388" height="238" pathLength="1"/>
            <path class="w2" d="M6 100 H190 M150 6 V100 M270 6 V100 M270 100 H394" pathLength="1"/>
            <path class="w3" d="M110 244 V150 H290 V244 M110 150 H6 M290 150 H394 M190 100 V150" pathLength="1"/>
            <path class="door" d="M150 100 a26 26 0 0 1 -26 -26" pathLength="1"/>
            <path class="door" d="M270 100 a26 26 0 0 0 26 -26" pathLength="1"/>
            <path class="door" d="M190 244 a30 30 0 0 1 30 -30" pathLength="1"/>
            <circle cx="200" cy="125" r="5"/>
        </svg>`;
        document.body.appendChild(veil);
        let closed = false;
        const close = () => {
            if (closed) return; closed = true;
            veil.classList.add('done');
            setTimeout(() => veil.remove(), 1000);
        };
        setTimeout(close, 2300);
        veil.addEventListener('pointerdown', close);
        addEventListener('keydown', close, { once: true });
    }

    // ---- 5) ambient canvas (partikel vektor halus per mode + pengganti partikel emoji PTN) ----
    const cv = document.createElement('canvas');
    cv.id = 'ambientCanvas';
    cv.setAttribute('aria-hidden', 'true');
    body.insertBefore(cv, body.firstChild);
    const ctx = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1, parts = [], bursts = [], color = '#3b82f6', raf = 0, lastT = 0, t0 = performance.now();

    function readColors() {
        color = getComputedStyle(body).getPropertyValue('--primary-color').trim() || '#3b82f6';
        seed();
    }
    function resize() {
        dpr = Math.min(devicePixelRatio || 1, 2);
        W = cv.clientWidth; H = cv.clientHeight;
        cv.width = W * dpr; cv.height = H * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        seed();
    }
    const mode = () => themeOf().replace('theme-', '');
    function seed() {
        const m = mode();
        const small = W < 720 ? 0.6 : 1;
        const n = { default: 44, pacar: 22, tamu: 18, creator: 28, 'secret-warm': 16, 'secret-surprise': 24 }[m] ?? 0;
        parts = Array.from({ length: Math.round(n * small) }, () => ({
            x: Math.random() * W, y: Math.random() * H,
            s: Math.random() * .8 + .5,
            r: Math.random() * Math.PI * 2,
            a: Math.random() * .4 + .15
        }));
    }

    // Konversi emoji mood PTN (memuji / ngusir / ngejek) menjadi partikel vektor di canvas
    const emojiBg = document.getElementById('emoji-background');
    if (emojiBg && !reduce) {
        new MutationObserver(muts => {
            for (const mu of muts) {
                if (mu.addedNodes.length === 0) continue;
                const ch = (mu.addedNodes[0].textContent || '');
                let kind = 'gold';
                if (/[😡🤬🚪🛑🚫🔪💢]/.test(ch)) kind = 'alert';
                else if (/[😂🤣🤪🤭🤡😹]/.test(ch)) kind = 'glitch';
                if (bursts.length < 48) {
                    bursts.push({
                        x: Math.random() * W,
                        y: H + 12,
                        vy: -(80 + Math.random() * 90),
                        vx: (Math.random() - .5) * 40,
                        s: 4 + Math.random() * 4,
                        r: Math.random() * Math.PI * 2,
                        vr: (Math.random() - .5) * 2.4,
                        a: .8,
                        kind
                    });
                }
            }
        }).observe(emojiBg, { childList: true });
    }

    function drawStar4(x, y, rad, rot) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
            const ang = i * Math.PI / 2;
            ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
            ctx.lineTo(Math.cos(ang + Math.PI / 4) * rad * .35, Math.sin(ang + Math.PI / 4) * rad * .35);
        }
        ctx.closePath(); ctx.fill(); ctx.restore();
    }

    function frame(now) {
        raf = requestAnimationFrame(frame);
        if (now - lastT < 33) return;
        const dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
        ctx.clearRect(0, 0, W, H);
        const m = mode();
        ctx.fillStyle = color; ctx.strokeStyle = color;

        if (m === 'default') {
            for (const p of parts) {
                p.x += 6 * p.s * dt; p.y -= 4 * p.s * dt;
                if (p.x > W) p.x = 0; if (p.y < 0) p.y = H;
                ctx.globalAlpha = p.a * (.6 + .4 * Math.sin(now / 1400 + p.r));
                ctx.fillRect(p.x, p.y, 1.8 * p.s, 1.8 * p.s);
            }
        } else if (m === 'pacar' || m === 'secret-warm' || m === 'secret-surprise') {
            for (const p of parts) {
                p.y += 15 * p.s * dt; p.x += Math.sin(now / 1800 + p.r) * 14 * dt; p.r += .55 * dt;
                if (p.y > H + 10) { p.y = -10; p.x = Math.random() * W; }
                ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
                ctx.fillStyle = (m === 'pacar' && (Math.round(p.r * 10) % 4 === 0)) ? '#d4af37' : color;
                ctx.globalAlpha = p.a * .75;
                ctx.beginPath(); ctx.ellipse(0, 0, 5.5 * p.s, 2.8 * p.s, 0, 0, Math.PI * 2); ctx.fill();
                ctx.restore();
            }
        } else if (m === 'tamu') {
            const period = 6800, k = ((now - t0) % period) / period;
            const y = k * (H + 160) - 80;
            const g = ctx.createLinearGradient(0, y - 80, 0, y + 80);
            g.addColorStop(0, 'transparent'); g.addColorStop(.5, color); g.addColorStop(1, 'transparent');
            ctx.globalAlpha = .11 + (Math.random() < .02 ? .08 : 0);
            ctx.fillStyle = g; ctx.fillRect(0, y - 80, W, 160);
            ctx.globalAlpha = .42; ctx.fillStyle = color; ctx.fillRect(0, y, W, 1.2);
            // Partikel telemetri kecil di sayap keamanan
            for (const p of parts) {
                p.y += 12 * p.s * dt;
                if (p.y > H + 8) { p.y = -8; p.x = Math.random() * W; }
                ctx.globalAlpha = p.a * .45;
                ctx.fillRect(p.x, p.y, 3 * p.s, 1.2);
            }
        } else if (m === 'creator') {
            for (const p of parts) {
                p.y -= 22 * p.s * dt; p.x += Math.sin(now / 1200 + p.r) * 8 * dt;
                if (p.y < -6) { p.y = H + 6; p.x = Math.random() * W; }
                ctx.globalAlpha = p.a * .9;
                ctx.fillRect(p.x, p.y, 2 * p.s, 2 * p.s);
            }
        }

        // Partikel vektor pengganti mood PTN
        for (let i = bursts.length - 1; i >= 0; i--) {
            const b = bursts[i];
            b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt; b.a -= .24 * dt;
            if (b.a <= 0 || b.y < -20) { bursts.splice(i, 1); continue; }
            ctx.globalAlpha = Math.max(0, b.a);
            if (b.kind === 'gold') {
                ctx.fillStyle = '#fde047';
                drawStar4(b.x, b.y, b.s, b.r);
            } else if (b.kind === 'alert') {
                ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 1.6;
                ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r);
                ctx.strokeRect(-b.s / 2, -b.s / 2, b.s, b.s);
                ctx.restore();
            } else {
                ctx.fillStyle = color;
                ctx.fillRect(b.x, b.y, b.s * 1.4, 2);
            }
        }
        ctx.globalAlpha = 1;
    }

    function startAmbient() {
        resize();
        readColors();
        if (reduce) return;
        cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    }
    addEventListener('resize', () => { resize(); });
    document.addEventListener('visibilitychange', () => {
        if (reduce) return;
        cancelAnimationFrame(raf);
        if (!document.hidden) raf = requestAnimationFrame(frame);
    });

    // ---- 6) cahaya kursor di dalam ruangan ----
    document.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return;
        const b = e.target.closest && e.target.closest('.menu-btn');
        if (!b) return;
        const r = b.getBoundingClientRect();
        b.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        b.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });

    // ---- start ----
    openingVeil();
    startAmbient();
})();

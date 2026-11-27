// ==========================================================
// MUSEUM WORLD 2.5D — lorong lurus dari lapisan gambar datar.
// Kamera hanya maju/mundur (c) dan sedikit bergeser (x). Tiap bingkai 2D
// dibesarkan dengan skala F/jarak sehingga muncul kedalaman tanpa 3D sungguhan.
// Tombol menu asli dipindah ke pintu; klik dicegat -> kamera mendekat -> klik asli diteruskan.
// ==========================================================
(() => {
    const body = document.body;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const N = 12, DZ = 300, Z0 = 600, END = N - 1, F = 700;
    const cam = { c: 0, x: 0 };
    let par = 0, parT = 0, skip = false, busy = false, leaving = false, dragMoved = false, passing = false;
    let sig = '', stops = [], snapTimer = 0, arrived = false, ret = null, uid = 0, lastNear = -1;

    // ---------- dunia ----------
    const world = document.createElement('div');
    world.id = 'world';
    world.innerHTML = '<div id="hall"></div><div id="ext"></div>';
    body.insertBefore(world, body.firstChild);
    const hall = world.querySelector('#hall'), ext = world.querySelector('#ext');
    hall.style.opacity = 0;

    // ---------- bingkai lorong ----------
    const frames = [];
    for (let i = 0; i < N; i++) {
        const f = document.createElement('div');
        f.className = 'hf';
        f.innerHTML = i === END ? '<div class="hf-w"></div>' : '<div class="hf-sl"></div><div class="hf-sr"></div><div class="hf-t"></div><div class="hf-b"></div><div class="hf-l"></div><div class="hf-r"></div>';
        hall.appendChild(f); frames.push(f);
    }

    // ---------- pintu (gambar SVG) + tombol asli ----------
    const btnFor = k => k === 'toy' ? document.getElementById('menuToyBox') : document.querySelector('.menu-btn[data-choice="' + k + '"]');
    const defs = [
        { i: 2, side: 'l', k: '1' }, { i: 2, side: 'r', k: '5' },
        { i: 4, side: 'l', k: '2' }, { i: 4, side: 'r', k: '6' },
        { i: 6, side: 'l', k: '3' }, { i: 6, side: 'r', k: 'toy' },
        { i: END, side: 'c', k: '4' }
    ];
    const doors = [];
    defs.forEach(def => {
        const b = btnFor(def.k); if (!b) return;
        const host = frames[def.i].querySelector(def.side === 'c' ? '.hf-w' : def.side === 'l' ? '.hf-l' : '.hf-r');
        const d = document.createElement('div');
        d.className = 'hd ' + def.side; d.dataset.i = def.i;
        const id = 'rg' + (uid++);
        d.innerHTML = '<svg class="hd-art" viewBox="0 0 100 182" preserveAspectRatio="none" aria-hidden="true"><defs><radialGradient id="' + id + '" cx="50%" cy="100%" r="95%"><stop offset="0" class="s0"/><stop offset="1" class="s1"/></radialGradient></defs>' +
            '<path class="fr" d="M2 182V58A48 48 0 0 1 98 58V182Z"/><path class="rm" fill="url(#' + id + ')" d="M10 182V60A40 40 0 0 1 90 60V182Z"/>' +
            '<g class="leaf"><path class="lf" d="M10 182V60A40 40 0 0 1 90 60V182Z"/><path class="pn" d="M22 172V66A28 28 0 0 1 78 66V172Z"/><circle class="kn" cx="' + (def.side === 'r' ? 24 : 76) + '" cy="118" r="3.5"/></g></svg>';
        const plaque = document.createElement('div');
        plaque.className = 'mw-plaque';
        [...b.children].filter(c => c.tagName === 'SPAN').forEach(s => plaque.appendChild(s));
        b.appendChild(plaque);
        d.appendChild(b); host.appendChild(d);
        doors.push({ d, b, i: def.i, k: def.k });
        if (def.k === 'toy') {
            const syncToy = () => d.classList.toggle('mw-off', getComputedStyle(b).display === 'none');
            syncToy(); new MutationObserver(syncToy).observe(b, { attributes: true, attributeFilter: ['style', 'class'] });
        }
    });

    // ---------- eksterior (lapisan gambar siluet berlapis) ----------
    let skd = 'M0 900', skx = 0;
    while (skx < 1600) {
        const w = 40 + (Math.sin(skx * .13) + 1) * 34;
        const h = 430 + (Math.sin(skx * .031) + Math.cos(skx * .077)) * 90 + (Math.sin(skx * .9) + 1) * 26;
        skd += 'V' + Math.round(h) + 'H' + Math.round(skx + w); skx += w;
    }
    const sky = '<svg class="ex-sk" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice"><path d="' + skd + 'V900Z"/></svg>';
    let cols = '', wins = '';
    for (let i = 0; i < 6; i++) cols += '<rect class="col" x="' + (486 + i * 118) + '" y="300" width="30" height="300"/>';
    for (let i = 0; i < 5; i++) wins += '<rect class="win" x="' + (532 + i * 118) + '" y="340" width="52" height="90" rx="26"/>';
    const fa = '<svg class="ex-fa" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice"><polygon class="wall" points="440,290 800,170 1160,290"/><rect class="wall" x="450" y="290" width="700" height="310"/><rect class="col" x="420" y="600" width="760" height="22"/><rect class="col" x="400" y="622" width="800" height="22"/>' + cols + wins + '<path class="dr" d="M738 600V478A62 62 0 0 1 862 478V600Z"/><path class="dr2" d="M762 600V484A38 38 0 0 1 838 484V600Z"/></svg>';
    let fg = '<svg class="ex-fg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice"><rect x="60" y="300" width="34" height="600"/><circle cx="78" cy="270" r="135"/><circle cx="-10" cy="360" r="110"/><circle cx="170" cy="340" r="95"/><rect x="1506" y="320" width="34" height="580"/><circle cx="1523" cy="290" r="140"/><circle cx="1610" cy="380" r="110"/><circle cx="1430" cy="360" r="95"/><rect x="0" y="770" width="1600" height="10"/><rect x="0" y="820" width="1600" height="10"/>';
    for (let x = 10; x < 1600; x += 64) fg += '<rect x="' + x + '" y="730" width="12" height="170"/>';
    fg += '</svg>';
    ext.innerHTML = '<div class="ex-sky"></div>' + sky + '<div class="ex-gr"></div>' + fa + fg;
    const exLayers = [...ext.children], exRate = [.04, .16, 1.0, 1.9, 2.8];
    const setExt = t => exLayers.forEach((el, k) => el.style.transform = 'scale(' + (1 + t * exRate[k]) + ')');
    setExt(0);

    // ---------- proyeksi kamera ----------
    function layout() {
        const x = cam.x + par;
        const s0 = cam.c.toFixed(1) + '|' + x.toFixed(1);
        if (s0 === sig) return; sig = s0;
        for (let i = 0; i < N; i++) {
            const d = Z0 + i * DZ - cam.c, f = frames[i];
            if (d < F * .22) { if (f.style.display !== 'none') f.style.display = 'none'; continue; }
            const s = F / d;
            f.style.display = '';
            f.style.zIndex = N - i;
            f.style.transform = 'translate(' + (-x * s).toFixed(1) + 'px,0) scale(' + s.toFixed(4) + ')';
            f.style.setProperty('--fog', Math.min(.8, Math.max(0, (d - F * .9) / (F * 5.2))).toFixed(3));
        }
    }
    function computeStops() {
        const vw = innerWidth, vh = innerHeight, portrait = vw < vh;
        const ow = portrait ? .28 : .5, oh = portrait ? .5 : .56;
        const bw = (1 - ow) / 2 * vw, dwp = Math.min(bw * .9, oh * vh * .429);
        const X = ow / 2 * vw + .06 * bw + dwp / 2;
        const list = [{ c: 0, x: 0, i: -1 }];
        [2, 4, 6].forEach(i => {
            const cz = Z0 + i * DZ;
            if (portrait) {
                const L = doors.find(o => o.i === i && o.d.classList.contains('l')), R = doors.find(o => o.i === i && o.d.classList.contains('r'));
                list.push({ c: cz - F / 2, x: -X, i, o: L }, { c: cz - F / 2, x: X, i, o: R });
            } else list.push({ c: cz - F, x: 0, i });
        });
        list.push({ c: Z0 + END * DZ - F * .72, x: 0, i: END });
        stops = list;
    }
    computeStops(); addEventListener('resize', () => { computeStops(); sig = ''; });
    const sd = v => Math.abs(v.c - cam.c) + Math.abs(v.x - cam.x) * .5;
    const nearestStop = () => stops.reduce((b, v, k) => sd(v) < sd(stops[b]) ? k : b, 0);

    const ease = { io: k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, in: k => k * k, out: k => 1 - (1 - k) * (1 - k) };
    function tween(props, ms, fn = ease.io) {
        return new Promise(res => {
            if (reduce || ms <= 0) { Object.assign(cam, props); return res(); }
            const from = {}; for (const k in props) from[k] = cam[k];
            const t0 = performance.now();
            (function step(now) {
                const k = Math.min(1, (now - t0) / ms);
                if (skip || k >= 1) { Object.assign(cam, props); return res(); }
                const e = fn(k); for (const key in props) cam[key] = from[key] + (props[key] - from[key]) * e;
                requestAnimationFrame(step);
            })(t0);
        });
    }
    const sleep = ms => new Promise(r => { const t0 = performance.now(); (function c() { (skip || performance.now() - t0 >= ms) ? r() : setTimeout(c, 40); })(); });

    function render() {
        const calm = reduce || body.classList.contains('mw-dim') || !body.classList.contains('museum-skin');
        par += ((calm ? 0 : parT) - par) * .08;
        layout();
        const idx = nearestStop();
        if (!busy && !leaving) cam.x += (stops[idx].x - cam.x) * .12;
        if (idx !== lastNear && !busy) {
            const st = stops[idx];
            doors.forEach(o => o.d.classList.toggle('near', st.o ? o === st.o : o.i === st.i));
            lastNear = idx;
        }
        requestAnimationFrame(render);
    }
    requestAnimationFrame(render);

    // ---------- status scene ----------
    const inMenu = () => body.classList.contains('mw-menu') && body.classList.contains('museum-skin') && !busy && !leaving;
    function sync() {
        const act = document.querySelector('.scene.active');
        const menu = !!act && act.id === 'sceneMenuUtama';
        body.classList.toggle('mw-menu', menu);
        body.classList.toggle('mw-dim', !menu && !body.classList.contains('mw-opening'));
        if (menu && body.classList.contains('mw-inside')) leaveRoom();
        else if (menu && !arrived && !body.classList.contains('mw-opening')) {
            arrived = true; busy = true;
            tween({ c: stops[1].c, x: stops[1].x }, 2200, ease.io).then(() => busy = false);
        }
    }
    document.querySelectorAll('.scene').forEach(s => new MutationObserver(sync).observe(s, { attributes: true, attributeFilter: ['class'] }));

    // ---------- masuk / keluar ruangan ----------
    const doorX = o => {
        const s = F / (Z0 + o.i * DZ - cam.c), r = o.d.getBoundingClientRect();
        return ((r.left + r.width / 2) - innerWidth / 2) / s + cam.x + par;
    };
    document.addEventListener('click', e => {
        const b = e.target.closest && e.target.closest('.hd .menu-btn, .hd #menuToyBox');
        if (!b || passing) return;
        e.preventDefault(); e.stopImmediatePropagation();
        if (dragMoved || busy || leaving || !body.classList.contains('mw-menu')) return;
        const found = doors.find(o => o.b === b);
        if (found && !found.d.classList.contains('mw-off')) enterDoor(found);
    }, true);

    async function enterDoor(o) {
        busy = true; { const st = stops[nearestStop()]; ret = { c: st.c, x: st.x }; }
        await tween({ x: doorX(o), c: Z0 + o.i * DZ - F * .5 }, 680, ease.io);
        o.d.classList.add('open');
        await sleep(420);
        await tween({ c: Z0 + o.i * DZ - F * .26 }, 560, ease.in);
        body.classList.add('mw-inside');
        passing = true; o.b.click(); passing = false;
        busy = false;
    }
    async function leaveRoom() {
        if (leaving) return;
        leaving = true;
        const back = ret || { c: stops[1].c, x: stops[1].x };
        await tween({ c: back.c - 30, x: back.x }, 720, ease.io);
        body.classList.remove('mw-inside');
        doors.forEach(o => o.d.classList.remove('open'));
        await tween({ c: back.c }, 240, ease.out);
        leaving = false; sync();
    }

    // ---------- berjalan: roda / seret / panah / tombol ----------
    const clampC = v => Math.max(0, Math.min(stops[stops.length - 1].c, v));
    function snapSoon() { clearTimeout(snapTimer); snapTimer = setTimeout(() => { if (inMenu()) { const st = stops[nearestStop()]; tween({ c: st.c, x: st.x }, 550, ease.out); } }, 420); }
    function step(d) {
        if (!inMenu()) return;
        const k = Math.max(0, Math.min(stops.length - 1, nearestStop() + d));
        busy = true; tween({ c: stops[k].c, x: stops[k].x }, 1100, ease.io).then(() => busy = false);
    }
    world.addEventListener('wheel', e => { if (!inMenu()) return; cam.c = clampC(cam.c + e.deltaY * 1.1); snapSoon(); }, { passive: true });
    let drag = null;
    world.addEventListener('pointerdown', e => { skip = skip || body.classList.contains('mw-opening'); if (inMenu()) drag = { y: e.clientY, c: cam.c, moved: false }; });
    addEventListener('pointermove', e => {
        if (drag) { const dy = e.clientY - drag.y; if (Math.abs(dy) > 6) drag.moved = true; if (drag.moved) cam.c = clampC(drag.c - dy * 1.7); }
        else if (e.pointerType === 'mouse') parT = (e.clientX / innerWidth - .5) * 90;
    }, { passive: true });
    addEventListener('pointerup', () => {
        if (!drag) return;
        if (drag.moved) { dragMoved = true; setTimeout(() => dragMoved = false, 80); snapSoon(); }
        drag = null;
    });
    addEventListener('keydown', e => {
        if (!inMenu() || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
        if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') step(1);
        else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') step(-1);
    });
    [['u', '\u25B2', 1], ['d', '\u25BC', -1]].forEach(([c, g, dir]) => {
        const n = document.createElement('button');
        n.className = 'mw-nav ' + c; n.type = 'button'; n.textContent = g;
        n.setAttribute('aria-label', dir > 0 ? 'Maju' : 'Mundur');
        n.addEventListener('click', () => step(dir));
        body.appendChild(n);
    });

    // ---------- opening: dari luar gedung, menembus pintu depan ----------
    async function opening() {
        body.classList.add('mw-opening'); sync();
        cam.c = -520; hall.style.opacity = 0;
        world.addEventListener('pointerdown', () => skip = true, { once: true });
        await sleep(2200);
        const t0 = performance.now(), T = reduce || skip ? 1 : 4300;
        await new Promise(res => (function f(now) {
            const k = skip ? 1 : Math.min(1, (now - t0) / T), e = ease.io(k);
            setExt(e * 2.4);
            if (k > .62) { hall.style.opacity = 1; ext.style.opacity = Math.max(0, 1 - (k - .62) / .3); }
            cam.c = -520 + Math.max(0, (k - .6) / .4) * 520;
            k < 1 ? requestAnimationFrame(f) : res();
        })(t0));
        ext.style.display = 'none'; hall.style.opacity = 1; cam.c = 0;
        skip = false;
        body.classList.remove('mw-opening');
        sync();
    }

    sync();
    opening();
    window.__mw = { cam, stops, doors };
})();

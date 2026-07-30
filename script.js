// ==================================================
// CONFIGURATION & DATA SETS (PRESERVED EXACTLY)
// ==================================================

const NAMA_PACAR = new Set([
    "aurell",
    "aurel",
    "isell",
    "isel",
    "putri",
    "gisella",
    "gisela",
    "pribadi",
    "putri aurel gisella pribadi",
    "putri aurell gisella pribadi",
    "putri aurell gisela pribadi",
    "putri aurel gisela pribadi"
]);

const NAMA_CREATOR = new Set([
    "cecio",
    "cio",
    "cecio danan galih abednego",
    "cecio dannang galih abednego",
    "ceco danang galih abednego",
    "cecio danang galih abedenego",
    "cecoi danang galih abednego",
    "cecio danang galih abednegp",
    "danang",
    "galih",
    "abednego"
]);

// ==================================================
// APPLICATION STATE
// ==================================================

let currentUser = "pengguna misterius";
let currentMode = "tamu"; // "pacar", "creator", "kaciu", "tamu"
let snakeHighScore = [0];

// ==================================================
// UTILITY FUNCTIONS
// ==================================================

function capitalize(str) {
    if (!str) return "";
    return str.replace(/\b\w/g, l => l.toUpperCase());
}

function getRandomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function setScene(sceneId) {
    document.querySelectorAll('.scene').forEach(s => s.classList.remove('active'));
    const target = document.getElementById(sceneId);
    if (target) {
        target.classList.add('active');
    }
}

// Dynamically generate background hearts for Pacar mode
function setupFloatingHearts() {
    const container = document.getElementById('bgHearts');
    container.innerHTML = '';
    const heartSymbols = ['❤️', '💖', '💕', '🌸', '✨'];
    for (let i = 0; i < 20; i++) {
        const heart = document.createElement('div');
        heart.className = 'floating-heart';
        heart.textContent = heartSymbols[Math.floor(Math.random() * heartSymbols.length)];
        heart.style.left = `${Math.random() * 100}%`;
        heart.style.animationDelay = `${Math.random() * 8}s`;
        heart.style.animationDuration = `${8 + Math.random() * 6}s`;
        container.appendChild(heart);
    }
}

// Update Theme and Atmosphere smoothly based on mode & text atmosphere
function updateTheme(mode) {
    const body = document.body;
    const badge = document.getElementById('modeBadge');
    const title = document.getElementById('terminalTitle');

    body.classList.remove('theme-default', 'theme-pacar', 'theme-tamu', 'theme-creator');

    if (mode === 'pacar' || mode === 'kaciu') {
        body.classList.add('theme-pacar');
        badge.textContent = 'MODE PACAR ❤️';
        title.textContent = 'SYSTEM // PACAR VERIFIED';
        setupFloatingHearts();
    } else if (mode === 'creator') {
        body.classList.add('theme-creator');
        badge.textContent = 'CREATOR DETECTED';
        title.textContent = 'SYSTEM // ACCESS DENIED';
    } else {
        body.classList.add('theme-tamu');
        badge.textContent = 'MODE TAMU ⚠️';
        title.textContent = 'SYSTEM // THREAT LEVEL HIGH';
    }
}

function determineMode(nama) {
    const clean = nama.trim().toLowerCase();
    if (NAMA_PACAR.has(clean)) return "pacar";
    if (NAMA_CREATOR.has(clean)) return "creator";
    if (clean === "kaciu") return "kaciu";
    return "tamu";
}

// Typing Effect Helper
async function typeTextToElement(element, text, speed = 20) {
    element.innerHTML = "";
    const lines = text.split('\n');
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const p = document.createElement('div');
        element.appendChild(p);
        for (let char of line) {
            p.textContent += char;
            await sleep(speed);
        }
    }
}

// ==================================================
// INTRO FLOW CONTROLLER
// ==================================================

document.addEventListener('DOMContentLoaded', () => {
    const btnSubmitName = document.getElementById('btnSubmitName');
    const usernameInput = document.getElementById('usernameInput');

    usernameInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') btnSubmitName.click();
    });

    btnSubmitName.addEventListener('click', async () => {
        let nameVal = usernameInput.value.trim();
        if (!nameVal) nameVal = "pengguna misterius";
        
        currentUser = nameVal;
        currentMode = determineMode(currentUser);

        // Transition UI theme dynamically according to mode
        updateTheme(currentMode);
        
        // Go to Intro Mode Scene
        setScene('sceneIntroMode');
        await runIntroSequence(currentMode, currentUser);
    });

    // Menu button listeners
    document.querySelectorAll('.menu-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const choice = btn.getAttribute('data-choice');
            handleMenuChoice(choice);
        });
    });

    // Back to menu buttons
    document.getElementById('btnNextFromIntro').addEventListener('click', () => setScene('sceneMenuUtama'));
    document.getElementById('btnPTNBack').addEventListener('click', () => setScene('sceneMenuUtama'));
    document.getElementById('btnMiniGameBack').addEventListener('click', () => setScene('sceneMenuUtama'));
    document.getElementById('btnProgBack').addEventListener('click', () => setScene('sceneMenuUtama'));

    // Restart System
    document.getElementById('btnRestartApp').addEventListener('click', () => {
        document.body.className = 'theme-default';
        document.getElementById('modeBadge').textContent = 'SYS_BLUE';
        document.getElementById('terminalTitle').textContent = 'SYSTEM // MODE: INITIALIZING';
        document.getElementById('usernameInput').value = '';
        setScene('sceneIntroUmum');
    });

    // PTN Game setup
    document.getElementById('btnStartPTN').addEventListener('click', runPTNAnalysis);
    document.getElementById('kampusInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') runPTNAnalysis();
    });
});

// Run sequence matching python code for each mode
async function runIntroSequence(mode, name) {
    const display = document.getElementById('modeContentDisplay');
    const nextBtn = document.getElementById('btnNextFromIntro');
    nextBtn.style.display = 'none';
    display.innerHTML = '';

    if (mode === 'pacar') {
        const p1 = document.createElement('div');
        display.appendChild(p1);
        await typeTextToElement(p1, "⚠️ ANOMALI TERDETEKSI ⚠️\n\nSistem menemukan pengguna spesial.\n\nMelakukan pengecekan...", 25);
        await sleep(1000);

        const check1 = document.createElement('div');
        check1.textContent = "✅ Nama cocok";
        display.appendChild(check1);
        await sleep(800);

        const check2 = document.createElement('div');
        check2.textContent = "✅ Prioritas maksimum";
        display.appendChild(check2);
        await sleep(800);

        const check3 = document.createElement('div');
        check3.textContent = "✅ Pengguna terverifikasi";
        display.appendChild(check3);
        await sleep(1000);

        const p2 = document.createElement('div');
        p2.textContent = "\nSebentar...";
        display.appendChild(p2);
        await sleep(1000);

        const p3 = document.createElement('div');
        p3.textContent = "LOH?";
        display.appendChild(p3);
        await sleep(1000);

        const p4 = document.createElement('div');
        p4.textContent = "INI DIA?????";
        display.appendChild(p4);
        await sleep(1200);

        const pLoad1 = document.createElement('div');
        pLoad1.textContent = "📡 Menghubungi creator.....";
        display.appendChild(pLoad1);
        await sleep(1500);

        const p5 = document.createElement('div');
        display.appendChild(p5);
        await typeTextToElement(p5, "\n⚡ Creator langsung mengangkat panggilan.\n\nSepertinya ada seseorang yang ingin menyampaikan sesuatu.\n\nSistem akan menonaktifkan diri sementara.", 25);
        await sleep(1000);

        const pLoad2 = document.createElement('div');
        pLoad2.textContent = "🎙️ Mengalihkan ke creator...";
        display.appendChild(pLoad2);
        await sleep(1500);

        const divider1 = document.createElement('pre');
        divider1.className = 'ascii-line';
        divider1.textContent = "━".repeat(48);
        display.appendChild(divider1);

        const creatorMsg = document.createElement('div');
        creatorMsg.style.color = 'var(--primary-color)';
        creatorMsg.style.fontWeight = 'bold';
        display.appendChild(creatorMsg);
        await typeTextToElement(creatorMsg, `
HALOOO SAYANGKUUUU 😭❤️

Makasiii yahh udah check website ini.

Ini hasil belajar coding pacar Isell heheehe.

MAKASIIIHH SAYANGG UDAH MAU NYEMPETIN LIHAT WEBSITEKUUU.

Makasii juga karena kamu udah jadi support system aku yang nomor satu.

I LOVEEEE YOUUU SO MUCHHH.

MWAAA SAYANGGG ❤️
`, 20);

        const divider2 = document.createElement('pre');
        divider2.className = 'ascii-line';
        divider2.textContent = "━".repeat(48);
        display.appendChild(divider2);

        nextBtn.style.display = 'block';

    } else if (mode === 'creator') {
        const p = document.createElement('div');
        display.appendChild(p);
        await typeTextToElement(p, `
LAH LU NGAPAIN JIR 😭

Lu kan creator-nya.

Udah nyobain program ini berkali-kali, masih masuk lagi.

Mending balik ngoding.

Sistem menolak memberi akses kepada pembuatnya sendiri.

Shutting down...
`, 25);
        await sleep(2000);
        triggerShutdown("Sistem telah dimatikan oleh keamanan internal.");

    } else if (mode === 'kaciu') {
        const p = document.createElement('div');
        display.appendChild(p);
        await typeTextToElement(p, `
IHHH SAYANGGG 😭❤️

Ngapain pakai nama Kaciu?

Isell penasaran yah apa yang terjadi kalau pakai nama ini.

Nih yang terjadi...

Aku tahu kalau itu kamuuu xixixi.

Love youuu sayanggg ❤️

MWAAA.

— Dear Creator
`, 25);
        nextBtn.style.display = 'block';

    } else { // TAMU MODE
        const p = document.createElement('div');
        display.appendChild(p);
        await typeTextToElement(p, `
Yah sianjing, ${capitalize(name)}.

Ngapain coba kesini? 😭

Yaudahlah, karena lu udah terlanjur masuk, nih gw kasih akses ke menu.

Tapi jangan berharap sistem bakal ramah.
`, 25);
        nextBtn.style.display = 'block';
    }
}

// ==================================================
// MENU SELECTION DISPATCHER
// ==================================================

function handleMenuChoice(choice) {
    if (choice === '1') {
        initPTNGame();
    } else if (choice === '2') {
        initSnakeGame();
    } else if (choice === '3') {
        setScene('sceneMiniGame');
    } else if (choice === '4') {
        showProgress();
    } else if (choice === '5') {
        triggerShutdown("Sistem akan dimatikan.\n\nTerima kasih sudah mencoba program buatan creator.\n\nSampai ketemu lagi.");
    }
}

// ==================================================
// GAME 1: PTN PERCENTAGE SYSTEM
// ==================================================

function initPTNGame() {
    setScene('sceneGamePTN');
    document.getElementById('ptnStepInput').style.display = 'block';
    document.getElementById('ptnStepLoading').style.display = 'none';
    document.getElementById('ptnStepResult').style.display = 'none';
    document.getElementById('kampusInput').value = '';

    const welcomeBox = document.getElementById('ptnWelcomeText');
    if (currentMode === 'pacar') {
        welcomeBox.textContent = `WELCOME TO PTN PERCENTAGE SYSTEM SAYANGGG ❤️\n\nSistem akan menganalisis peluangmu masuk ke kampus impian.`;
    } else {
        welcomeBox.textContent = `Sistem akan menghitung peluang pengguna masuk ke kampus impiannya.\n\nHasil dibuat oleh algoritma yang belum tentu tahu apa-apa.`;
    }
}

async function runPTNAnalysis() {
    let kampus = document.getElementById('kampusInput').value.trim();
    if (!kampus) kampus = "Kampus Misterius";

    document.getElementById('ptnStepInput').style.display = 'none';
    document.getElementById('ptnStepLoading').style.display = 'block';

    const logs = document.getElementById('ptnLoadingLogs');
    logs.textContent = "📡 Menghubungkan ke server...";
    await sleep(1000);
    logs.textContent = "🔍 Mengambil data pengguna...";
    await sleep(1000);
    logs.textContent = "⚡ Menganalisis peluang...";
    await sleep(1500);

    // Calculate Data based on mode
    let belajar, akademik, analitis, mental, peluang;
    if (currentMode === 'pacar') {
        belajar = getRandomInt(90, 100);
        akademik = getRandomInt(85, 100);
        analitis = getRandomInt(80, 100);
        mental = getRandomInt(75, 100);
        peluang = getRandomInt(85, 99);
    } else {
        belajar = getRandomInt(0, 100);
        akademik = getRandomInt(0, 100);
        analitis = getRandomInt(0, 100);
        mental = getRandomInt(0, 100);
        peluang = getRandomInt(0, 100);
    }

    // Populate Results
    document.getElementById('resNama').textContent = capitalize(currentUser);
    document.getElementById('resAkademik').textContent = `${akademik}%`;
    document.getElementById('resAnalitis').textContent = `${analitis}%`;
    document.getElementById('resBelajar').textContent = `${belajar}%`;
    document.getElementById('resMental').textContent = `${mental}%`;
    document.getElementById('resKampus').textContent = capitalize(kampus);
    document.getElementById('resPeluang').textContent = `${peluang}%`;

    // Comment string logic exactly as in Python
    let komentar = "";
    if (currentMode === 'pacar') {
        komentar = `Berdasarkan data yang berhasil dikumpulkan dan dianalisis...\n\nKamu memiliki peluang sebesar ${peluang}% untuk masuk ke:\n\n${capitalize(kampus)} ❤️\n\nTetap semangat belajar yaa sayang.\n\nAku percaya kamu bisa.\n\nJangan lupa istirahat juga.`;
    } else {
        if (peluang < 30) {
            komentar = `HASIL ANALISIS: KRITIS.\n\nPeluang masuk ke ${capitalize(kampus)} saat ini cuma ${peluang}%.\n\nBHAHAHAAH DONGOK gini😹😹😹 \n\nmau belajar juga susah ngejarnya AWOWKWAOKOSWOKWAO.`;
        } else if (peluang < 50) {
            komentar = `Peluang masuk ke ${capitalize(kampus)}:\n\n${peluang}%\n\nMasih ada harapan.\n\nHARAPAN DIPULANGIN PAKSA!!! AWKOWAKAKOKWKAWKO`;
        } else if (peluang < 80) {
            komentar = `Peluang masuk ke ${capitalize(kampus)}:\n\n${peluang}%\n\nWell Well Well \n\naga dongo tapi oke👍`;
        } else {
            komentar = `Peluang masuk ke ${capitalize(kampus)}:\n\n${peluang}%\n\nAn iq to high`;
        }
    }

    document.getElementById('resKomentar').textContent = komentar;

    document.getElementById('ptnStepLoading').style.display = 'none';
    document.getElementById('ptnStepResult').style.display = 'block';
}

// ==================================================
// GAME 2: SNAKE GAME RETRO
// ==================================================

let snakeCanvas, snakeCtx;
let snakeGridSize = 20;
let snakeHead = { x: 200, y: 200 };
let snakeDirection = "stop";
let snakeSegments = [];
let snakeFood = { x: 100, y: 100 };
let snakeScore = 0;
let snakeInterval = null;
let isSnakeGameOver = false;

function initSnakeGame() {
    setScene('sceneGameUlar');
    snakeCanvas = document.getElementById('snakeCanvas');
    snakeCtx = snakeCanvas.getContext('2d');

    resetSnakeGame();

    // Attach keyboard listener
    document.removeEventListener('keydown', handleSnakeKeydown);
    document.addEventListener('keydown', handleSnakeKeydown);

    // Touch controls
    document.getElementById('ctrlUp').onclick = () => { if (snakeDirection !== "down") snakeDirection = "up"; };
    document.getElementById('ctrlDown').onclick = () => { if (snakeDirection !== "up") snakeDirection = "down"; };
    document.getElementById('ctrlLeft').onclick = () => { if (snakeDirection !== "right") snakeDirection = "left"; };
    document.getElementById('ctrlRight').onclick = () => { if (snakeDirection !== "left") snakeDirection = "right"; };

    document.getElementById('btnRestartSnake').onclick = resetSnakeGame;
    document.getElementById('btnSnakeExit').onclick = exitSnakeGame;
}

function resetSnakeGame() {
    snakeHead = { x: 200, y: 200 };
    snakeDirection = "stop";
    snakeSegments = [];
    snakeScore = 0;
    isSnakeGameOver = false;

    document.getElementById('snakeScore').textContent = snakeScore;
    document.getElementById('snakeHighScore').textContent = snakeHighScore[0];
    document.getElementById('snakeGameOverOverlay').style.display = 'none';

    placeSnakeFood();

    if (snakeInterval) clearInterval(snakeInterval);
    snakeInterval = setInterval(gameLoopSnake, 120);
}

function exitSnakeGame() {
    if (snakeInterval) clearInterval(snakeInterval);
    document.removeEventListener('keydown', handleSnakeKeydown);
    setScene('sceneMenuUtama');
}

function handleSnakeKeydown(e) {
    const key = e.key.toLowerCase();
    if (key === 'w' || key === 'arrowup') {
        if (snakeDirection !== "down") snakeDirection = "up";
    } else if (key === 's' || key === 'arrowdown') {
        if (snakeDirection !== "up") snakeDirection = "down";
    } else if (key === 'a' || key === 'arrowleft') {
        if (snakeDirection !== "right") snakeDirection = "left";
    } else if (key === 'd' || key === 'arrowright') {
        if (snakeDirection !== "left") snakeDirection = "right";
    } else if (key === 'q') {
        exitSnakeGame();
    }
}

function placeSnakeFood() {
    const maxX = (snakeCanvas.width / snakeGridSize) - 1;
    const maxY = (snakeCanvas.height / snakeGridSize) - 1;
    snakeFood.x = Math.floor(Math.random() * maxX) * snakeGridSize;
    snakeFood.y = Math.floor(Math.random() * maxY) * snakeGridSize;
}

function gameLoopSnake() {
    if (isSnakeGameOver) return;

    // Move body
    for (let i = snakeSegments.length - 1; i > 0; i--) {
        snakeSegments[i].x = snakeSegments[i - 1].x;
        snakeSegments[i].y = snakeSegments[i - 1].y;
    }
    if (snakeSegments.length > 0) {
        snakeSegments[0].x = snakeHead.x;
        snakeSegments[0].y = snakeHead.y;
    }

    // Move Head
    if (snakeDirection === "up") snakeHead.y -= snakeGridSize;
    if (snakeDirection === "down") snakeHead.y += snakeGridSize;
    if (snakeDirection === "left") snakeHead.x -= snakeGridSize;
    if (snakeDirection === "right") snakeHead.x += snakeGridSize;

    // Check Wall Collision
    if (snakeHead.x < 0 || snakeHead.x >= snakeCanvas.width || snakeHead.y < 0 || snakeHead.y >= snakeCanvas.height) {
        triggerSnakeGameOver();
        return;
    }

    // Check Body Collision
    for (let seg of snakeSegments) {
        if (snakeHead.x === seg.x && snakeHead.y === seg.y) {
            triggerSnakeGameOver();
            return;
        }
    }

    // Check Food Collision
    if (snakeHead.x === snakeFood.x && snakeHead.y === snakeFood.y) {
        snakeSegments.push({ x: -20, y: -20 });
        snakeScore += 10;
        if (snakeScore > snakeHighScore[0]) {
            snakeHighScore[0] = snakeScore;
        }
        document.getElementById('snakeScore').textContent = snakeScore;
        document.getElementById('snakeHighScore').textContent = snakeHighScore[0];
        placeSnakeFood();
    }

    drawSnakeGame();
}

function drawSnakeGame() {
    // Clear Canvas
    snakeCtx.fillStyle = "#000000";
    snakeCtx.fillRect(0, 0, snakeCanvas.width, snakeCanvas.height);

    // Draw Head
    snakeCtx.fillStyle = (currentMode === 'pacar') ? "#ec4899" : "#10b981";
    snakeCtx.fillRect(snakeHead.x, snakeHead.y, snakeGridSize - 2, snakeGridSize - 2);

    // Draw Segments
    snakeCtx.fillStyle = (currentMode === 'pacar') ? "#f472b6" : "#34d399";
    for (let seg of snakeSegments) {
        snakeCtx.fillRect(seg.x, seg.y, snakeGridSize - 2, snakeGridSize - 2);
    }

    // Draw Food (🌯 for pacar, 🍎 for other)
    snakeCtx.font = "16px sans-serif";
    snakeCtx.textAlign = "center";
    snakeCtx.textBaseline = "middle";
    const foodIcon = (currentMode === 'pacar') ? "🌯" : "🍎";
    snakeCtx.fillText(foodIcon, snakeFood.x + snakeGridSize / 2, snakeFood.y + snakeGridSize / 2);
}

function triggerSnakeGameOver() {
    isSnakeGameOver = true;
    if (snakeInterval) clearInterval(snakeInterval);

    let pesanKalah = "";
    if (currentMode === 'pacar') {
        pesanKalah = `${capitalize(currentUser)} SAYANGGG 😭\nKamu kalahh...\nTapi gapapaa, coba lagi yaa ❤️`;
    } else {
        pesanKalah = `${currentUser.toUpperCase()}...\nDONGO!!! 😭`;
    }

    document.getElementById('snakeGameOverMsg').textContent = pesanKalah;
    document.getElementById('snakeGameOverOverlay').style.display = 'flex';
}

// ==================================================
// VIEW PROGRESS & SHUTDOWN
// ==================================================

function showProgress() {
    setScene('sceneProgress');
    document.getElementById('progNama').textContent = capitalize(currentUser);
    document.getElementById('progMode').textContent = currentMode.toUpperCase();
    document.getElementById('progScore').textContent = snakeHighScore[0];
}

function triggerShutdown(message) {
    setScene('sceneShutdown');
    document.getElementById('shutdownMsg').textContent = message;
}
// ==========================================
// ⚙️ BAGIAN SETTING (SILAHKAN UBAH DI SINI)
// ==========================================

// 1. SETTING AUDIO & PERGANTIAN LAGU NATAL
const LAGU_UTAMA_SRC = 'shape.mp3';   // Lagu utama (Backstreet Boys - Shape of My Heart)
const LAGU_NATAL_SRC = 'natal.mp3';   // Nama file lagu Natal yang diputar setelah lagu utama habis

// Tentukan di detik ke berapa lirik lagu utama mulai dinyanyikan
const MULAI_LIRIK_DETIK = 142.5;

// Jumlah partikel salju di layar
const SNOW_COUNT = 65;

// Format lirik: { text: "kata-katanya", duration: berapa_lama_teks_tampil_dalam_detik }
const LYRICS = [
    { text: "I don't know where to start", duration: 4.0 },
    { text: "But to show you", duration: 2.7 },
    { text: "the shape", duration: 1.0 },
    { text: "of. . .", duration: 0.7 },
    { text: "my heart...", duration: 3.7 }
];

// 2. Daftar Foto Kamu (Termasuk foto natal2.jpeg dari folder galeri_dalam)
const imageSources = [
    'galeri_dalam/atas.jpeg',
    'galeri_dalam/biru_teman.jpeg',
    'galeri_dalam/biru1.jpeg',
    'galeri_dalam/biru2.jpeg',
    'galeri_dalam/joging_1.jpeg',
    'galeri_dalam/lap1.jpeg',
    'galeri_dalam/lap2.jpeg',
    'galeri_dalam/love1.jpeg',
    'galeri_dalam/mall.jpeg',
    'galeri_dalam/miniso1.jpeg',
    'galeri_dalam/natal.jpeg',
    'galeri_dalam/natal2.jpeg',
    'galeri_dalam/perpus.jpeg',
    'galeri_dalam/retret.jpeg'
];

// 3. Kata-Kata Romantis & Nuansa Christmas Anniversary
const romanticPhrases = [
    "Merry Christmas, my love.", "Best Christmas gift is you.", "Our 1st Christmas Anniversary.",
    "You are my everything.", "Forever isn't long enough.", "My heart is yours.",
    "Always and forever.", "Written in the winter stars.", "My safe place.",
    "Endless love for you.", "You complete my soul.", "Simply perfectly you.",
    "I love you endlessly.", "My beautiful girl.", "One amazing year.",
    "Just the beginning.", "You and me forever.", "My dream come true.",
    "You make me smile.", "Forever my always.", "I adore you.",
    "My favorite person.", "Life is better together.", "You are my sunshine.",
    "Love of my life.", "Always on my mind.", "You stole my heart.",
    "My perfect soulmate.", "Perfect in every way.", "Better with you.",
    "My happily ever after.", "Every moment matters.", "You are so loved.",
    "I am so lucky.", "My greatest adventure.", "Always by your side.",
    "I choose you.", "My constant joy.", "You mean the world.",
    "You are my peace.", "I cherish you.", "My best friend.",
    "You are my rock.", "Love you to bits.", "You make me whole.",
    "I am yours.", "You are my light.", "My heart beats you.",
    "You are magic.", "You are my today.", "All of my tomorrows.",
    "I love us.", "My sweet angel.", "You are my treasure.",
    "My beautiful love.", "You inspire me.", "You are my gravity.",
    "My one and only.", "Our love story.", "You are my compass.",
    "I love your smile.", "You are my spark.", "My Christmas miracle.",
    "You are my muse.", "Completely unconditionally yours.", "You have my heart.",
    "My beautiful soulmate.", "You are my blessing.", "I love you more.",
    "My favorite memory.", "You are my heaven.", "I am so grateful.",
    "My lovely girl.", "You are my reason.", "I love your laugh.",
    "You are my joy.", "My precious love.", "You are my warmth.",
    "I am devoted.", "You are my star.", "My deepest love.",
    "You are my destiny.", "I adore your heart.", "My ultimate happiness.",
    "You are my dream.", "I love your soul.", "My everyday magic.",
    "You are my comfort.", "I am spellbound.", "My truest love.",
    "You are my passion.", "I love you deeply.", "My greatest gift.",
    "You are my breath.", "I am captivated.", "My lovely sweet.",
    "You are my wonder.", "I deeply love you.", "My perfect match.",
    "You are my dawn.", "I love you always.", "My eternal flame.", "You are my home."
];

// ==========================================
// 🚀 LOGIKA PROGRAM
// ==========================================

const bgMusic = document.getElementById('bgMusic');
let isEnvelopeOpened = false;
let isChristmasSongActive = false;

// Inisialisasi lagu utama & listener saat lagu utama selesai
bgMusic.src = LAGU_UTAMA_SRC;
bgMusic.loop = false;

bgMusic.addEventListener('ended', () => {
    if (!isChristmasSongActive) {
        isChristmasSongActive = true;
        bgMusic.src = LAGU_NATAL_SRC;
        bgMusic.loop = true; // Lagu Natal akan terus berulang setelah berganti
        bgMusic.volume = 0.85;
        bgMusic.play().catch(err => {
            console.warn("Lagu Natal gagal diputar. Pastikan file '" + LAGU_NATAL_SRC + "' ada di folder proyek:", err);
        });
    }
});

// Jalankan efek salju segera saat halaman dibuka
document.addEventListener('DOMContentLoaded', () => {
    generateSnow();
});

function generateSnow() {
    const snowContainer = document.getElementById('snow-container');
    if (!snowContainer) return;
    snowContainer.innerHTML = '';

    for (let i = 0; i < SNOW_COUNT; i++) {
        const flake = document.createElement('div');
        flake.className = 'snowflake';

        const size = Math.random() * 5 + 3; // Ukuran 3px - 8px
        flake.style.width = `${size}px`;
        flake.style.height = `${size}px`;
        flake.style.left = `${Math.random() * 100}vw`;
        flake.style.opacity = `${Math.random() * 0.65 + 0.3}`;
        flake.style.animationDuration = `${Math.random() * 8 + 7}s`;
        flake.style.animationDelay = `${Math.random() * -15}s`;

        snowContainer.appendChild(flake);
    }
}

function openEnvelope() {
    if (isEnvelopeOpened) return;
    isEnvelopeOpened = true;

    // Putar lagu utama dengan volume lembut saat surat dibaca
    bgMusic.volume = 0.35;
    bgMusic.play().catch(e => console.log("Menunggu interaksi user:", e));

    const wrapper = document.querySelector('.envelope-wrapper');
    const overlay = document.getElementById('letter-overlay');
    const btn = document.getElementById('continue-btn');

    // 1. Buka tutup amplop & tarik surat keluar ke atas
    wrapper.classList.add('open');

    // 2. Setelah 1.1 detik, amplop menghilang & surat membesar ke tengah
    setTimeout(() => {
        wrapper.classList.add('read-mode');
        overlay.classList.add('active');
    }, 1100);

    // 3. Munculkan tombol lanjutkan
    setTimeout(() => {
        btn.classList.add('visible');
    }, 2200);
}

function startTransition() {
    document.getElementById('phase1').style.opacity = '0';

    setTimeout(() => {
        document.getElementById('phase1').style.display = 'none';

        // Sinkronisasi lirik hanya dilakukan jika lagu utama masih berjalan
        if (!isChristmasSongActive) {
            bgMusic.currentTime = MULAI_LIRIK_DETIK;
            bgMusic.volume = 0.4;
        }

        // Munculkan layar lirik
        const lyricScreen = document.getElementById('lyrics-screen');
        lyricScreen.classList.add('active');

        playLyrics();
    }, 1000);
}

async function playLyrics() {
    const textElement = document.getElementById('lyric-text');

    for (let i = 0; i < LYRICS.length; i++) {
        textElement.innerText = LYRICS[i].text;
        textElement.classList.add('show');

        await new Promise(r => setTimeout(r, LYRICS[i].duration * 1000));

        textElement.classList.remove('show');
        await new Promise(r => setTimeout(r, 500));
    }

    // Masuk ke mode galeri musim dingin
    document.getElementById('lyrics-screen').style.opacity = '0';
    setTimeout(() => {
        document.getElementById('lyrics-screen').style.display = 'none';
        startGallery();
    }, 700);
}

function startGallery() {
    document.getElementById('phase2').classList.add('active');
    generateStars();
    generateGallery();
}

function generateStars() {
    const starContainer = document.getElementById('stars-container');
    starContainer.innerHTML = '';

    for (let i = 0; i < 35; i++) {
        const star = document.createElement('div');
        star.className = 'star';
        star.style.left = `${Math.random() * 100}vw`;
        star.style.width = `${Math.random() * 3 + 1.5}px`;
        star.style.height = star.style.width;
        star.style.animationDuration = `${Math.random() * 10 + 10}s`;
        star.style.animationDelay = `${Math.random() * -10}s`;
        starContainer.appendChild(star);
    }
}

function generateGallery() {
    const container = document.getElementById('gallery-container');
    container.innerHTML = '';

    for (let i = 0; i < 4; i++) {
        const row = document.createElement('div');
        row.className = 'row';
        const marquee = document.createElement('div');
        marquee.className = 'marquee';

        let rowImages = '';
        let shuffledImages = [...imageSources].sort(() => 0.5 - Math.random());

        for (let j = 0; j < 15; j++) {
            const img = shuffledImages[j % shuffledImages.length];
            rowImages += `<img src="${img}" class="photo-item" onclick="openPhoto(this.src)">`;
        }
        marquee.innerHTML = rowImages + rowImages;
        row.appendChild(marquee);
        container.appendChild(row);
    }
}

function openPhoto(src) {
    const modal = document.getElementById('modal');
    const modalImg = document.getElementById('modal-img');
    const modalText = document.getElementById('modal-text');

    modalText.classList.remove('reveal');
    modalText.innerText = '';

    modalImg.src = src;
    modal.classList.add('active');

    const randomPhrase = romanticPhrases[Math.floor(Math.random() * romanticPhrases.length)];
    const wordCount = randomPhrase.split(' ').length;

    if (wordCount === 1) modalText.style.fontSize = '3.5rem';
    else if (wordCount === 2) modalText.style.fontSize = '2.8rem';
    else if (wordCount === 3) modalText.style.fontSize = '2.2rem';
    else modalText.style.fontSize = '1.8rem';

    modalText.innerText = randomPhrase;

    setTimeout(() => {
        modalText.classList.add('reveal');
    }, 400);
}

function closeModal() {
    document.getElementById('modal').classList.remove('active');
    document.getElementById('modal-text').classList.remove('reveal');
}
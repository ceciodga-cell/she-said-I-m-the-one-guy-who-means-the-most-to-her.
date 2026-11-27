// ==================================================
// SECRET CONFIG — PENGATURAN KONTEN & TARGET RAHASIA
// ==================================================

const SECRET_CONFIG = {
    // 1. Syarat Perfect Score untuk 3 Mini-Game
    targets: {
        snake: 120,        // Game 1: Game Ular Retro (Skor >= 120)
        tower: 28,         // Game 2: Tower Survival (Lantai >= 28)
        neonBreaker: 800   // Game 3: Neon Breaker (Skor >= 800)
    },

    // 2. Pengaturan Musik Latar (Digunakan pada Phase 3 - 6)
    audio: {
        // Isi dengan nama file mp3 Anda di folder proyek (contoh: "lagu_rahasia.mp3")
        // Biarkan kosong ("") jika ingin menggunakan melodi lembut bawaan sistem
        secretBgmSrc: "",
        volume: 0.45
    },

    // 3. Pengaturan Integrasi The Museum of Us (Digunakan pada Phase 5)
    museum: {
        url: "index_2.html",
        requiredPhotosCount: 7 // Sebagian dari 14 foto unik yang wajib diklik
    },

    // 4. Template Surat Personal — SCENE 03 (Digunakan pada Phase 4)
    letter: {
        badge: "PRIVATE MESSAGE // FOR YOU",
        title: "Before You Continue...",
        greeting: "haloo sayaangg hebat juga bisa sampai nemuin fitur rahasia ini hehe",
        story: "jadi awalnya aku membuat ini cuman buat belajar belajar bikin web sendiri but at the end aku mutusin sekalian aja aku buat buat hadiah aniv kita hehe, yah akhirnya jadi deh ini semua, ini semua hasil kacii ngulik puluhan jam bikin semua website ini dari nol sampai jadi kaya gini hehe ily soomuch sayaangg muahh",
        gratitude: "terimakasih yah sayang sudah ada buat aku selama ini aku ingin berterimakasih sama kamu selama ini  dengan ngasih website ini kekamuu hehe muahh",
        personalMessage: "untuk kedepannya aku harap kita makin dekat dan terus bareng kaya gini sampai kehidupan kita terdistrosi oleh nirwana jiwa yang saling bertemu",
        closing: "kurasa cukup surat ini penuh cinta \nkacii"
    },

    // 5. Placeholder Hadiah Terakhir — SCENE 05 (Phase 6)
    surprise: {
        subtitle: "A Special Gift Just For You",
        asciiVideoUrl: "index_3.html", // Web animasi ASCII yang langsung terbuka saat gift ditekan
        voiceMessage: {
            enabled: false,
            label: "Pesan Suara Khusus Untukmu",
            audioSrc: "" // contoh: "voice_note.mp3"
        },
        secondLetter: {
            enabled: false, // Ubah ke true jika ingin menampilkan surat kedua setelah video
            title: "One More Note",
            content: "[ISI SURAT KEDUA ATAU PESAN MASA DEPAN DI SINI]"
        },
        physicalGiftHint: {
            enabled: false, // Ubah ke true jika ingin menampilkan info hadiah fisik setelah video
            title: "Something In The Real World",
            content: "[ISI PETUNJUK HADIAH FISIK DI SINI]"
        }
    }
};
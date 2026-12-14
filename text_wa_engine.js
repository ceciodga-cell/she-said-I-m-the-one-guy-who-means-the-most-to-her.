/* ==========================================================================
   MEMORY MACHINE - CORE DATA ENGINE (text_wa_engine.js)
   Modul 1: WhatsApp Parser (MM.Parser)
   Modul 2: Message Database (MM.Database)
   Modul 3: Behavior Analyzer (MM.Analyzer)
   Modul 4: Statistics Engine (MM.Stats)
   ========================================================================== */

(function (global) {
  "use strict";

  var MM = global.MemoryMachine = global.MemoryMachine || {};

  /* ------------------------------------------------------------------------
     INTERNAL HELPERS (Kompatibel Browser Android Lama)
     ------------------------------------------------------------------------ */

  var INVISIBLE_RE = /[\u200e\u200f\u202a-\u202e\ufeff]/g;
  var NBSP_RE = /[\u00a0\u202f]/g;
  var DAY_MS = 24 * 60 * 60 * 1000;

  function cleanInvisible(str) {
    if (!str) return "";
    return str.replace(INVISIBLE_RE, "");
  }

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function formatDateKey(y, m, d) {
    return y + "-" + pad2(m) + "-" + pad2(d);
  }

  function formatMonthKey(y, m) {
    return y + "-" + pad2(m);
  }

  function countWords(text) {
    var trimmed = text.trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  }

  function round1(num) {
    return Math.round(num * 10) / 10;
  }

  function calcMedian(arr) {
    if (!arr || arr.length === 0) return null;
    var sorted = arr.slice().sort(function (a, b) {
      return a - b;
    });
    var mid = Math.floor(sorted.length / 2);
    if (sorted.length % 2 === 0) {
      return (sorted[mid - 1] + sorted[mid]) / 2;
    }
    return sorted[mid];
  }

  function parseDateKeyUtcMs(dateKey) {
    if (!dateKey || dateKey === "0000-00-00") return null;
    var p = dateKey.split("-");
    if (p.length !== 3) return null;
    return Date.UTC(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
  }

  /* ------------------------------------------------------------------------
     MODUL 1: WHATSAPP PARSER (MM.Parser)
     ------------------------------------------------------------------------ */

  var ANDROID_HEADER_RE = /^(\d{1,4})[\/.\-](\d{1,2})[\/.\-](\d{2,4}),?\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?(?:\s*([AaPp][Mm]))?\s*[\-\u2013]\s*(.*)$/;
  var IOS_HEADER_RE = /^\[(\d{1,4})[\/.\-](\d{1,2})[\/.\-](\d{2,4}),?\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?(?:\s*([AaPp][Mm]))?\]\s*(.*)$/;

  var SYSTEM_TEXT_PATTERNS = [
    /end-to-end encrypted/i,
    /terenkripsi secara end-to-end/i,
    /security code.*changed/i,
    /kode keamanan.*berubah/i,
    /disappearing messages/i,
    /pesan sementara/i,
    /created group/i,
    /membuat grup/i,
    /changed the subject/i,
    /mengubah subjek/i,
    /changed the group description/i,
    /mengubah deskripsi grup/i,
    /changed this group's icon/i,
    /mengubah ikon grup/i,
    /added you/i,
    /menambahkan anda/i,
    /left$/i,
    /keluar$/i
  ];

  var MEDIA_OMITTED_RE = /^(?:<Media omitted>|<Media tidak disertakan>|image omitted|video omitted|audio omitted|sticker omitted|GIF omitted|document omitted|Contact card omitted|gambar tidak disertakan|video tidak disertakan|audio tidak disertakan|stiker tidak disertakan|dokumen tidak disertakan)$/i;
  var DELETED_RE = /^(?:This message was deleted\.?|You deleted this message\.?|Pesan ini telah dihapus\.?|Anda menghapus pesan ini\.?|Pesan ini dihapus\.?)$/i;
  var EDITED_TAG_RE = /\s*(?:<This message was edited>|<This edited message was>|<Pesan ini telah diedit>)\s*$/i;
  var ATTACH_ANDROID_RE = /^(.+?)\s*\((?:file attached|file terlampir)\)\s*$/i;
  var ATTACH_IOS_RE = /^<(?:attached|terlampir):\s*(.+?)>\s*$/i;

  function matchHeaderLine(rawLine) {
    var normalized = cleanInvisible(rawLine).replace(NBSP_RE, " ").trim();
    if (!normalized) return null;

    var m = ANDROID_HEADER_RE.exec(normalized);
    var sourceFormat = "android";
    if (!m) {
      m = IOS_HEADER_RE.exec(normalized);
      sourceFormat = "ios";
    }
    if (!m) return null;

    return {
      format: sourceFormat,
      p1: parseInt(m[1], 10),
      p2: parseInt(m[2], 10),
      p3: parseInt(m[3], 10),
      hourRaw: parseInt(m[4], 10),
      minute: parseInt(m[5], 10),
      second: m[6] ? parseInt(m[6], 10) : 0,
      ampm: m[7] ? m[7].toUpperCase() : null,
      body: m[8] || ""
    };
  }

  function detectDateOrder(lines) {
    var dmyHits = 0;
    var mdyHits = 0;
    var ymdHits = 0;
    var scannedHeaders = 0;

    for (var i = 0; i < lines.length && scannedHeaders < 400; i++) {
      var h = matchHeaderLine(lines[i]);
      if (!h) continue;
      scannedHeaders++;

      if (h.p1 > 31) {
        ymdHits++;
      } else if (h.p1 > 12 && h.p2 <= 12) {
        dmyHits++;
      } else if (h.p2 > 12 && h.p1 <= 12) {
        mdyHits++;
      }
    }

    if (ymdHits > 0 && ymdHits >= dmyHits && ymdHits >= mdyHits) {
      return { order: "YMD", confident: true };
    }
    if (dmyHits > 0 && mdyHits === 0) {
      return { order: "DMY", confident: true };
    }
    if (mdyHits > 0 && dmyHits === 0) {
      return { order: "MDY", confident: true };
    }
    if (dmyHits > mdyHits) {
      return { order: "DMY", confident: true };
    }
    if (mdyHits > dmyHits) {
      return { order: "MDY", confident: true };
    }
    return { order: "DMY", confident: false };
  }

  function resolveTimestamp(header, dateOrder) {
    var year, month, day;

    if (dateOrder === "YMD") {
      year = header.p1;
      month = header.p2;
      day = header.p3;
    } else if (dateOrder === "MDY") {
      month = header.p1;
      day = header.p2;
      year = header.p3;
    } else {
      day = header.p1;
      month = header.p2;
      year = header.p3;
    }

    if (year < 100) {
      year += 2000;
    }

    var hour = header.hourRaw;
    if (header.ampm === "PM" && hour < 12) {
      hour += 12;
    } else if (header.ampm === "AM" && hour === 12) {
      hour = 0;
    }

    if (month < 1 || month > 12 || day < 1 || day > 31 || hour < 0 || hour > 23 || header.minute < 0 || header.minute > 59) {
      return {
        valid: false,
        timestamp: null,
        dateKey: "0000-00-00",
        monthKey: "0000-00",
        dayOfWeek: 0,
        hour: 0,
        timeLabel: pad2(header.hourRaw) + ":" + pad2(header.minute)
      };
    }

    var dt = new Date(year, month - 1, day, hour, header.minute, header.second);
    return {
      valid: true,
      timestamp: dt.getTime(),
      dateKey: formatDateKey(year, month, day),
      monthKey: formatMonthKey(year, month),
      dayOfWeek: dt.getDay(),
      hour: hour,
      timeLabel: pad2(hour) + ":" + pad2(header.minute)
    };
  }

  function isLikelySystemBody(body) {
    for (var i = 0; i < SYSTEM_TEXT_PATTERNS.length; i++) {
      if (SYSTEM_TEXT_PATTERNS[i].test(body)) {
        return true;
      }
    }
    return false;
  }

  function splitSenderAndText(body) {
    var cleanedBody = cleanInvisible(body);
    var colonIdx = cleanedBody.indexOf(":");

    if (colonIdx <= 0) {
      return { isSystem: true, sender: null, text: cleanedBody.trim() };
    }

    var afterColon = cleanedBody.charAt(colonIdx + 1);
    var validSeparator = (afterColon === " " || colonIdx === cleanedBody.length - 1);
    if (!validSeparator) {
      return { isSystem: true, sender: null, text: cleanedBody.trim() };
    }

    var potentialSender = cleanedBody.slice(0, colonIdx).trim();
    var text = cleanedBody.slice(colonIdx + 1);
    if (text.charAt(0) === " ") {
      text = text.slice(1);
    }

    if (!potentialSender || (potentialSender.length > 60 && isLikelySystemBody(cleanedBody))) {
      return { isSystem: true, sender: null, text: cleanedBody.trim() };
    }

    return {
      isSystem: false,
      sender: potentialSender,
      text: text
    };
  }

  function finalizeMessageObject(msg) {
    if (msg.type === "system") {
      msg.charCount = msg.text.length;
      msg.wordCount = countWords(msg.text);
      return msg;
    }

    var text = cleanInvisible(msg.text);

    if (EDITED_TAG_RE.test(text)) {
      msg.isEdited = true;
      text = text.replace(EDITED_TAG_RE, "");
    }

    var trimmed = text.trim();

    if (DELETED_RE.test(trimmed)) {
      msg.type = "deleted";
      msg.text = trimmed;
    } else if (MEDIA_OMITTED_RE.test(trimmed)) {
      msg.type = "media";
      msg.text = trimmed;
    } else {
      var firstNewline = text.indexOf("\n");
      var firstLine = firstNewline === -1 ? trimmed : text.slice(0, firstNewline).trim();
      var restText = firstNewline === -1 ? "" : text.slice(firstNewline + 1).trim();

      var attMatch = ATTACH_ANDROID_RE.exec(firstLine) || ATTACH_IOS_RE.exec(firstLine);
      if (attMatch) {
        msg.type = "attachment";
        msg.attachmentName = attMatch[1].trim();
        msg.text = restText;
      } else {
        msg.type = "text";
        msg.text = text;
      }
    }

    msg.charCount = msg.text.length;
    msg.wordCount = countWords(msg.text);
    return msg;
  }

  MM.Parser = {
    MAX_RECOMMENDED_BYTES: 25 * 1024 * 1024,

    validateFile: function (file) {
      if (!file) {
        return { ok: false, error: "Tidak ada file yang dipilih." };
      }

      var nameLower = (file.name || "").toLowerCase();
      var isTxtExt = nameLower.slice(-4) === ".txt";
      var isPlainMime = !file.type || file.type === "text/plain";

      if (!isTxtExt && !isPlainMime) {
        return {
          ok: false,
          error: "Format file tidak didukung. Unggah file ekspor WhatsApp berformat .txt."
        };
      }

      if (file.size === 0) {
        return {
          ok: false,
          error: "File .txt kosong (0 byte). Pastikan ekspor WhatsApp berhasil sebelum diunggah."
        };
      }

      var warning = null;
      if (file.size > this.MAX_RECOMMENDED_BYTES) {
        warning = "Ukuran file cukup besar (" + (file.size / (1024 * 1024)).toFixed(1) + " MB). Pemrosesan dilakukan bertahap agar browser tetap stabil.";
      }

      return { ok: true, warning: warning };
    },

    parseAsync: function (rawText, fileMeta, onProgress, onComplete) {
      var startTime = Date.now();

      if (typeof rawText !== "string" || !rawText.trim()) {
        onComplete(new Error("Isi file kosong atau tidak berisi teks yang dapat dibaca."), null);
        return;
      }

      var normalizedText = rawText.replace(/^\ufeff/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
      var lines = normalizedText.split("\n");
      var totalLines = lines.length;

      var dateOrderInfo = detectDateOrder(lines);
      var dateOrder = dateOrderInfo.order;

      var messages = [];
      var systemEvents = [];
      var warnings = [];
      var participantMap = {};
      var currentEntry = null;
      var skippedLineCount = 0;
      var detectedFormats = {};

      if (!dateOrderInfo.confident) {
        warnings.push("Semua tanggal berada pada rentang 1-12; sistem menggunakan urutan standar DD/MM/YYYY.");
      }

      var CHUNK_LINES = 2500;
      var index = 0;

      function pushCurrent() {
        if (!currentEntry) return;
        finalizeMessageObject(currentEntry);

        if (currentEntry.type === "system") {
          currentEntry.id = messages.length;
          messages.push(currentEntry);
          systemEvents.push(currentEntry);
        } else {
          currentEntry.id = messages.length;
          messages.push(currentEntry);
          if (currentEntry.sender) {
            participantMap[currentEntry.sender] = (participantMap[currentEntry.sender] || 0) + 1;
          }
        }
        currentEntry = null;
      }

      function processChunk() {
        var limit = Math.min(index + CHUNK_LINES, totalLines);

        for (; index < limit; index++) {
          var line = lines[index];
          var header = matchHeaderLine(line);

          if (header) {
            pushCurrent();
            detectedFormats[header.format] = true;

            var timeInfo = resolveTimestamp(header, dateOrder);
            if (!timeInfo.valid && warnings.length < 30) {
              warnings.push("Baris " + (index + 1) + ": format tanggal/waktu di luar rentang normal.");
            }

            var parsedBody = splitSenderAndText(header.body);

            currentEntry = {
              id: -1,
              timestamp: timeInfo.timestamp,
              dateKey: timeInfo.dateKey,
              monthKey: timeInfo.monthKey,
              dayOfWeek: timeInfo.dayOfWeek,
              hour: timeInfo.hour,
              timeLabel: timeInfo.timeLabel,
              sender: parsedBody.isSystem ? null : parsedBody.sender,
              text: parsedBody.text,
              type: parsedBody.isSystem ? "system" : "text",
              isEdited: false,
              attachmentName: null,
              charCount: 0,
              wordCount: 0
            };
          } else {
            if (currentEntry) {
              currentEntry.text += "\n" + line;
            } else if (line.trim() !== "") {
              skippedLineCount++;
              if (warnings.length < 30) {
                var preview = line.trim().slice(0, 60);
                warnings.push("Baris " + (index + 1) + " dilewati (bukan header WhatsApp): \"" + preview + "\"");
              }
            }
          }
        }

        if (typeof onProgress === "function") {
          var pct = Math.min(99, Math.round((index / totalLines) * 100));
          onProgress(pct);
        }

        if (index < totalLines) {
          global.setTimeout(processChunk, 0);
        } else {
          pushCurrent();

          var userMsgCount = messages.length - systemEvents.length;
          if (messages.length === 0) {
            onComplete(
              new Error("Tidak ditemukan pesan WhatsApp yang valid. Pastikan file merupakan hasil ekspor langsung dari WhatsApp (.txt)."),
              null
            );
            return;
          }

          var participants = Object.keys(participantMap).map(function (name) {
            return {
              name: name,
              count: participantMap[name]
            };
          }).sort(function (a, b) {
            return b.count - a.count;
          });

          if (typeof onProgress === "function") {
            onProgress(100);
          }

          onComplete(null, {
            messages: messages,
            systemEvents: systemEvents,
            participants: participants,
            warnings: warnings,
            meta: {
              fileName: fileMeta && fileMeta.name ? fileMeta.name : "WhatsApp Chat.txt",
              fileSizeBytes: fileMeta && fileMeta.size ? fileMeta.size : rawText.length,
              totalRawLines: totalLines,
              totalEntries: messages.length,
              validMessageCount: userMsgCount,
              systemEventCount: systemEvents.length,
              skippedLineCount: skippedLineCount,
              dateOrder: dateOrder,
              detectedFormats: Object.keys(detectedFormats),
              parseDurationMs: Date.now() - startTime
            }
          });
        }
      }

      global.setTimeout(processChunk, 0);
    }
  };

  /* ------------------------------------------------------------------------
     MODUL 2: MESSAGE DATABASE (MM.Database)
     Single Source of Truth
     ------------------------------------------------------------------------ */

  var dbState = {
    loaded: false,
    messages: [],
    systemEvents: [],
    participants: [],
    warnings: [],
    meta: null
  };

  MM.Database = {
    load: function (parseResult) {
      dbState.loaded = true;
      dbState.messages = parseResult.messages || [];
      dbState.systemEvents = parseResult.systemEvents || [];
      dbState.participants = parseResult.participants || [];
      dbState.warnings = parseResult.warnings || [];
      dbState.meta = parseResult.meta || null;
    },

    isLoaded: function () {
      return dbState.loaded;
    },

    getAll: function () {
      return dbState.messages;
    },

    getCount: function () {
      return dbState.messages.length;
    },

    getById: function (id) {
      if (id < 0 || id >= dbState.messages.length) return null;
      return dbState.messages[id];
    },

    getSlice: function (start, end) {
      return dbState.messages.slice(start, end);
    },

    getParticipants: function () {
      return dbState.participants;
    },

    getWarnings: function () {
      return dbState.warnings;
    },

    getMeta: function () {
      return dbState.meta;
    },

    searchIds: function (query) {
      var q = (query || "").trim().toLowerCase();
      if (!q) return [];

      var hits = [];
      var list = dbState.messages;
      for (var i = 0; i < list.length; i++) {
        var msg = list[i];
        var inText = msg.text && msg.text.toLowerCase().indexOf(q) !== -1;
        var inSender = msg.sender && msg.sender.toLowerCase().indexOf(q) !== -1;
        var inAttach = msg.attachmentName && msg.attachmentName.toLowerCase().indexOf(q) !== -1;
        if (inText || inSender || inAttach) {
          hits.push(msg.id);
        }
      }
      return hits;
    },

    clear: function () {
      dbState.loaded = false;
      dbState.messages = [];
      dbState.systemEvents = [];
      dbState.participants = [];
      dbState.warnings = [];
      dbState.meta = null;
    }
  };

  /* ------------------------------------------------------------------------
     MODUL 3: BEHAVIOR ANALYZER (MM.Analyzer)
     Single-pass chunked analysis (O(N)) dari MM.Database
     ------------------------------------------------------------------------ */

  var SESSION_GAP_MS = 60 * 60 * 1000;     // 60 menit = pemisah sesi percakapan
  var DOUBLE_TEXT_GAP_MS = 5 * 60 * 1000;  // 5 menit = batas double texting
  var MAX_REPLY_SAMPLES_PER_SENDER = 4000; // Batas memori sampel median untuk arsip sangat besar

  // Daftar stopword umum Indonesia & Inggris agar kata populer benar-benar bermakna
  var STOPWORDS_LIST = [
    "yang", "dan", "ini", "itu", "ada", "aja", "saja", "tidak", "nggak", "ngga",
    "gak", "gaa", "gakk", "enggak", "bukan", "tapi", "kalo", "kalau", "untuk",
    "buat", "dari", "pada", "dengan", "atau", "juga", "sudah", "udah", "dah",
    "belum", "blm", "masih", "lagi", "mau", "bisa", "akan", "jadi", "sama",
    "kayak", "kaya", "gitu", "gini", "banget", "bgt", "sekali", "lebih", "paling",
    "nih", "sih", "deh", "dong", "kok", "kan", "lah", "mah", "tuh", "yah", "iya",
    "iyaa", "iyalah", "oke", "okey", "okay", "baik", "siap", "aku", "kamu", "saya",
    "kita", "kami", "mereka", "dia", "nya", "apa", "siapa", "kapan", "mana",
    "dimana", "kenapa", "mengapa", "gimana", "bagaimana", "berapa", "semua",
    "banyak", "dikit", "sedikit", "cuma", "cuman", "hanya", "karena", "karna",
    "soalnya", "biar", "supaya", "agar", "sampai", "sampe", "sekarang", "skrg",
    "nanti", "ntar", "tadi", "kemarin", "besok", "hari", "jam", "terus", "trus",
    "abis", "habis", "pas", "waktu", "saat", "baru", "lama", "dulu", "boleh",
    "harus", "mesti", "pernah", "selalu", "sering", "kadang", "emang", "memang",
    "padahal", "malah", "bahkan", "kurang", "cukup", "punya", "tau", "tahu",
    "liat", "lihat", "bilang", "kata", "orang", "hal", "itu", "pun", "lagi",
    "dong", "yuk", "ayok", "ayo", "halo", "hai", "hei", "hey", "the", "and",
    "for", "that", "this", "with", "you", "your", "are", "was", "were", "have",
    "has", "had", "not", "but", "what", "when", "where", "who", "why", "how",
    "from", "they", "them", "their", "there", "here", "just", "like", "very",
    "really", "about", "into", "out", "can", "will", "would", "could", "should",
    "media", "omitted", "tidak", "disertakan", "pesan", "dihapus", "deleted",
    "message", "attached", "file", "https", "http", "www", "com"
  ];

  var STOPWORD_SET = {};
  for (var swIdx = 0; swIdx < STOPWORDS_LIST.length; swIdx++) {
    STOPWORD_SET[STOPWORDS_LIST[swIdx]] = true;
  }

  // Kata panggilan / sapaan umum (bukan kata sambung seperti "yang")
  var CALL_WORDS_LIST = [
    "sayang", "sayangku", "ayang", "yank", "beb", "babe", "baby", "bby",
    "hubby", "wifey", "cinta", "kesayangan", "honey", "darling", "sweetheart",
    "mas", "mbak", "kak", "kakak", "abang", "bang", "adek", "adik", "dek",
    "bocil", "ndut", "bestie", "bro", "sis", "cantik", "ganteng"
  ];

  var CALL_WORD_SET = {};
  for (var cwIdx = 0; cwIdx < CALL_WORDS_LIST.length; cwIdx++) {
    CALL_WORD_SET[CALL_WORDS_LIST[cwIdx]] = true;
  }

  // Regex tawa kompatibel ES5 (teks & emoji tawa via surrogate pair UTF-16)
  var LAUGH_TOKEN_RE = /^(?:(?:wk){2,}[wk]*|(?:kw){2,}[kw]*|wkak+[a-z]*|ha{2,}[ha]*|he{2,}[he]*|hi{2,}[hi]*|xi{2,}[xi]*|hu{2,}[hu]*|bwahaha[a-z]*|muahaha[a-z]*|ngakak[a-z]*|ketawa|lol+|lmao+|rofl+|awok+[a-z]*|wkowk[a-z]*)$/i;
  var LAUGH_EMOJI_RE = /(\uD83D\uDE02|\uD83E\uDD23|\uD83D\uDE06|\uD83D\uDE39|\uD83D\uDE04|\uD83D\uDE01)/g;
  var URL_STRIP_RE = /https?:\/\/[^\s]+/gi;
  var NON_LETTER_RE = /[^a-zA-Z]+/g;
  var REPEATED_CHAR_RE = /(.)\1{3,}/;

  function isMidnightHour(hour) {
    return hour >= 22 || hour <= 4;
  }

  function getNightLatenessScore(hour, minute) {
    var shifted = hour >= 22 ? (hour - 22) : (hour + 2);
    return shifted * 60 + minute;
  }

  function extractTimeMinute(timeLabel) {
    if (!timeLabel) return 0;
    var p = timeLabel.split(":");
    return p.length >= 2 ? (parseInt(p[1], 10) || 0) : 0;
  }

  function normalizeLaughCategory(token) {
    if (/^(?:wk|kw|awok|wkowk)/i.test(token)) return "wkwk";
    if (/^(?:ha|bwaha|muaha)/i.test(token)) return "haha";
    if (/^he/i.test(token)) return "hehe";
    if (/^(?:hi|xi)/i.test(token)) return "hihi/xixi";
    if (/^ngakak/i.test(token)) return "ngakak";
    if (/^(?:lol|lmao|rofl)/i.test(token)) return "lol/lmao";
    return "tawa lain";
  }

  function createSenderBucket(name) {
    return {
      name: name,
      count: 0,
      textMsgCount: 0,
      totalChars: 0,
      totalWords: 0,
      nightCount: 0,
      starterCount: 0,
      doubleTextCount: 0,
      doubleTextBurstMax: 1,
      laughMsgCount: 0,
      laughTokenCount: 0,
      replyMinutesSamples: [],
      quickReplyCount: 0,
      replyTotalCount: 0,
      activeDaysMap: {},
      hourly: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      wordCounts: {}
    };
  }

  function buildPlayfulLabel(report) {
    var suff = report.sufficiency;
    if (!suff.hasEnoughForPersonality) {
      return {
        available: false,
        title: "Data Belum Cukup",
        tagline: "Dibutuhkan minimal 20 pesan teks/pengguna untuk membaca gaya obrolan arsip ini.",
        reason: "Jumlah pesan saat ini belum cukup mewakili pola kebiasaan.",
        disclaimer: "Label bersifat hiburan semata berdasarkan pola aktivitas, bukan analisis psikologis."
      };
    }

    var midnightPct = report.midnight.sharePct;
    var laughPct = report.laughStats.laughMessagePct;
    var avgWords = report.averages.avgWordsPerMessage;
    var doubleTextPct = report.totals.userMessages > 0
      ? round1((report.behavior.totalDoubleTexts / report.totals.userMessages) * 100)
      : 0;

    if (midnightPct >= 25) {
      return {
        available: true,
        title: "Penghuni Zona Tengah Malam",
        tagline: "Arsip ini paling hidup justru saat lampu kota mulai padam.",
        reason: midnightPct + "% pesan tercatat pada jam 22:00 - 04:59.",
        disclaimer: "Label bersifat hiburan semata berdasarkan pola jam pesan, bukan analisis psikologis."
      };
    }
    if (laughPct >= 10) {
      return {
        available: true,
        title: "Arsip Penuh Tawa",
        tagline: "Hampir setiap sudut obrolan punya bumbu tawa ringan.",
        reason: laughPct + "% pesan memuat ekspresi tawa (seperti wkwk, haha, atau emoji tawa).",
        disclaimer: "Label bersifat hiburan semata berdasarkan frekuensi ekspresi tawa, bukan analisis psikologis."
      };
    }
    if (avgWords >= 12) {
      return {
        available: true,
        title: "Tim Cerita Panjang",
        tagline: "Sekali kirim pesan, ceritanya niat dan penuh detail.",
        reason: "Rata-rata panjang pesan mencapai " + avgWords + " kata per pesan.",
        disclaimer: "Label bersifat hiburan semata berdasarkan panjang teks rata-rata, bukan analisis psikologis."
      };
    }
    if (doubleTextPct >= 38) {
      return {
        available: true,
        title: "Mode Kirim Beruntun",
        tagline: "Satu kalimat sering dibagi jadi beberapa bubble cepat berturut-turut.",
        reason: doubleTextPct + "% pesan dikirim beruntun dalam jeda 5 menit.",
        disclaimer: "Label bersifat hiburan semata berdasarkan pola kirim beruntun, bukan analisis psikologis."
      };
    }
    if (report.conversations.longestSession && report.conversations.longestSession.messageCount >= 80) {
      return {
        available: true,
        title: "Maraton Obrolan",
        tagline: "Sekali topiknya nyambung, obrolannya bisa jalan panjang tanpa jeda.",
        reason: "Sesi terpanjang mencapai " + report.conversations.longestSession.messageCount + " pesan berturut-turut.",
        disclaimer: "Label bersifat hiburan semata berdasarkan durasi sesi chat, bukan analisis psikologis."
      };
    }

    return {
      available: true,
      title: "Ritme Obrolan Harian",
      tagline: "Pola chat yang konsisten menemani aktivitas dari hari ke hari.",
      reason: "Rata-rata " + report.timeline.avgMessagesPerActiveDay + " pesan per hari aktif.",
      disclaimer: "Label bersifat hiburan semata berdasarkan distribusi waktu pesan, bukan analisis psikologis."
    };
  }

  MM.Analyzer = {
    ready: true,

    /**
     * Menjalankan analisis perilaku & statistik satu kali secara non-blocking
     * @param {function} onProgress - callback(percent: number)
     * @param {function} onComplete - callback(error, report)
     */
    runAsync: function (onProgress, onComplete) {
      var startTime = Date.now();
      var messages = MM.Database.getAll();
      var totalEntries = messages.length;

      if (totalEntries === 0) {
        onComplete(new Error("Message Database kosong. Tidak ada data untuk dianalisis."), null);
        return;
      }

      // Accumulators (Single Pass)
      var userMsgCount = 0;
      var systemMsgCount = 0;
      var mediaCount = 0;
      var deletedCount = 0;
      var attachmentCount = 0;
      var editedCount = 0;
      var textMsgCount = 0;
      var totalChars = 0;
      var totalWords = 0;

      var firstUserMsgId = -1;
      var lastUserMsgId = -1;
      var startDateKey = null;
      var endDateKey = null;

      var senderBuckets = {};
      var monthMap = {};       // monthKey -> { count, sampleMsgId }
      var dayMap = {};         // dateKey -> { count, firstMsgId }
      var weekdayDist = [0, 0, 0, 0, 0, 0, 0];
      var hourlyDist = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

      var midnightTotal = 0;
      var midnightSenderCounts = {};
      var latestNightMsgId = -1;
      var latestNightScore = -1;
      var midnightSampleIds = [];

      var wordGlobalMap = {};  // word -> { count, sampleMsgId }
      var callWordMap = {};    // word -> { count, sampleMsgId, bySender }
      var questionMsgCount = 0;
      var exclamationMsgCount = 0;
      var laughTotalMsgs = 0;
      var laughTotalTokens = 0;
      var laughCategoryCounts = {};
      var laughSampleIds = [];

      var longestMsg = null;

      // State lintas pesan (sesi, double text, respons, kandidat momen lucu)
      var prevUserMsg = null;
      var currentBurstLen = 1;
      var totalDoubleTexts = 0;

      var sessionCount = 0;
      var currentSession = null;
      var topSessions = []; // simpan hingga 5 sesi terpanjang

      // Ring buffer 3 pesan user terakhir untuk menilai pemicu tawa (The Funny Corner)
      var recentUserMsgs = [];
      var funnyCandidatesMap = {}; // msgId -> { msgId, score, reason, laughHits }

      function recordSession(sess) {
        if (!sess || sess.messageCount < 2) return;
        var durationMin = 0;
        if (sess.startTs !== null && sess.endTs !== null && sess.endTs >= sess.startTs) {
          durationMin = Math.max(1, Math.round((sess.endTs - sess.startTs) / 60000));
        }
        var item = {
          startMsgId: sess.startMsgId,
          endMsgId: sess.endMsgId,
          messageCount: sess.messageCount,
          durationMinutes: durationMin,
          dateKey: sess.dateKey,
          starter: sess.starter
        };
        topSessions.push(item);
        if (topSessions.length > 10) {
          topSessions.sort(function (a, b) {
            return b.messageCount - a.messageCount;
          });
          topSessions.length = 5;
        }
      }

      function addFunnyCandidate(msgId, scoreAdd, reason, laughHits) {
        if (msgId < 0) return;
        var existing = funnyCandidatesMap[msgId];
        if (!existing) {
          funnyCandidatesMap[msgId] = {
            msgId: msgId,
            score: scoreAdd,
            reason: reason,
            laughHits: laughHits || 1
          };
        } else {
          existing.score += scoreAdd;
          existing.laughHits += (laughHits || 0);
          if (scoreAdd >= 3) {
            existing.reason = reason;
          }
        }
      }

      var CHUNK_SIZE = 3000;
      var idx = 0;

      function processBatch() {
        var limit = Math.min(idx + CHUNK_SIZE, totalEntries);

        for (; idx < limit; idx++) {
          var msg = messages[idx];

          if (msg.type === "system") {
            systemMsgCount++;
            continue;
          }

          userMsgCount++;
          if (firstUserMsgId === -1) firstUserMsgId = msg.id;
          lastUserMsgId = msg.id;

          if (msg.type === "media") mediaCount++;
          else if (msg.type === "deleted") deletedCount++;
          else if (msg.type === "attachment") attachmentCount++;
          if (msg.isEdited) editedCount++;

          var senderName = msg.sender || "Pengirim Tidak Dikenal";
          var bucket = senderBuckets[senderName];
          if (!bucket) {
            bucket = createSenderBucket(senderName);
            senderBuckets[senderName] = bucket;
          }
          bucket.count++;

          // Timeline & distribusi waktu (jika tanggal valid)
          var hasValidDate = msg.dateKey && msg.dateKey !== "0000-00-00";
          if (hasValidDate) {
            if (!startDateKey || msg.dateKey < startDateKey) startDateKey = msg.dateKey;
            if (!endDateKey || msg.dateKey > endDateKey) endDateKey = msg.dateKey;

            bucket.activeDaysMap[msg.dateKey] = true;

            if (!dayMap[msg.dateKey]) {
              dayMap[msg.dateKey] = { count: 1, firstMsgId: msg.id };
            } else {
              dayMap[msg.dateKey].count++;
            }

            if (msg.monthKey && msg.monthKey !== "0000-00") {
              if (!monthMap[msg.monthKey]) {
                monthMap[msg.monthKey] = { count: 1, sampleMsgId: msg.id };
              } else {
                monthMap[msg.monthKey].count++;
              }
            }

            if (msg.dayOfWeek >= 0 && msg.dayOfWeek <= 6) {
              weekdayDist[msg.dayOfWeek]++;
            }

            if (msg.hour >= 0 && msg.hour <= 23) {
              hourlyDist[msg.hour]++;
              bucket.hourly[msg.hour]++;

              if (isMidnightHour(msg.hour)) {
                midnightTotal++;
                bucket.nightCount++;
                midnightSenderCounts[senderName] = (midnightSenderCounts[senderName] || 0) + 1;

                var minuteVal = extractTimeMinute(msg.timeLabel);
                var lateness = getNightLatenessScore(msg.hour, minuteVal);
                if (lateness > latestNightScore && (msg.type === "text" || msg.type === "attachment")) {
                  latestNightScore = lateness;
                  latestNightMsgId = msg.id;
                }
                if (midnightSampleIds.length < 12 && msg.type === "text" && msg.charCount >= 8) {
                  midnightSampleIds.push(msg.id);
                }
              }
            }
          }

          // Sesi percakapan, inisiator, double texting, dan ritme balasan
          var isNewSession = false;
          if (!prevUserMsg) {
            isNewSession = true;
          } else if (msg.timestamp !== null && prevUserMsg.timestamp !== null) {
            var gapMs = msg.timestamp - prevUserMsg.timestamp;
            if (gapMs > SESSION_GAP_MS || gapMs < 0) {
              isNewSession = true;
            } else if (prevUserMsg.sender === senderName) {
              if (gapMs <= DOUBLE_TEXT_GAP_MS) {
                bucket.doubleTextCount++;
                totalDoubleTexts++;
                currentBurstLen++;
                if (currentBurstLen > bucket.doubleTextBurstMax) {
                  bucket.doubleTextBurstMax = currentBurstLen;
                }
              } else {
                currentBurstLen = 1;
              }
            } else {
              // Pergantian pengirim dalam sesi aktif <= 60 menit
              currentBurstLen = 1;
              var gapMinutes = gapMs / 60000;
              bucket.replyTotalCount++;
              if (gapMinutes <= 2) {
                bucket.quickReplyCount++;
              }
              if (bucket.replyMinutesSamples.length < MAX_REPLY_SAMPLES_PER_SENDER) {
                bucket.replyMinutesSamples.push(gapMinutes);
              }
            }
          }

          if (isNewSession) {
            recordSession(currentSession);
            sessionCount++;
            bucket.starterCount++;
            currentBurstLen = 1;
            currentSession = {
              startMsgId: msg.id,
              endMsgId: msg.id,
              startTs: msg.timestamp,
              endTs: msg.timestamp,
              messageCount: 1,
              dateKey: msg.dateKey,
              starter: senderName
            };
          } else if (currentSession) {
            currentSession.endMsgId = msg.id;
            currentSession.endTs = msg.timestamp;
            currentSession.messageCount++;
          }

          // Analisis teks, panjang pesan, kata populer, dan tawa
          var isAnalyzableText = (msg.type === "text" || (msg.type === "attachment" && msg.text !== "")) && msg.text.trim() !== "";
          var msgLaughCount = 0;

          if (isAnalyzableText) {
            textMsgCount++;
            bucket.textMsgCount++;
            totalChars += msg.charCount;
            totalWords += msg.wordCount;
            bucket.totalChars += msg.charCount;
            bucket.totalWords += msg.wordCount;

            if (msg.text.indexOf("?") !== -1) questionMsgCount++;
            if (msg.text.indexOf("!") !== -1) exclamationMsgCount++;

            if (!longestMsg || msg.charCount > longestMsg.charCount) {
              longestMsg = {
                msgId: msg.id,
                charCount: msg.charCount,
                wordCount: msg.wordCount,
                sender: senderName,
                dateKey: msg.dateKey
              };
            }

            // Cek emoji tawa
            var emojiMatches = msg.text.match(LAUGH_EMOJI_RE);
            if (emojiMatches && emojiMatches.length > 0) {
              msgLaughCount += emojiMatches.length;
              laughCategoryCounts["emoji tawa"] = (laughCategoryCounts["emoji tawa"] || 0) + emojiMatches.length;
            }

            // Tokenisasi kata bersih (tanpa URL & karakter non-huruf)
            var cleanedForWords = msg.text.replace(URL_STRIP_RE, " ").toLowerCase().replace(NON_LETTER_RE, " ").trim();
            if (cleanedForWords) {
              var tokens = cleanedForWords.split(" ");
              for (var t = 0; t < tokens.length; t++) {
                var tok = tokens[t];
                if (!tok) continue;

                if (LAUGH_TOKEN_RE.test(tok)) {
                  msgLaughCount++;
                  var laughCat = normalizeLaughCategory(tok);
                  laughCategoryCounts[laughCat] = (laughCategoryCounts[laughCat] || 0) + 1;
                  continue;
                }

                if (tok.length < 3 || tok.length > 28) continue;
                if (STOPWORD_SET[tok]) continue;

                var gEntry = wordGlobalMap[tok];
                if (!gEntry) {
                  wordGlobalMap[tok] = { count: 1, sampleMsgId: msg.id };
                } else {
                  gEntry.count++;
                }

                bucket.wordCounts[tok] = (bucket.wordCounts[tok] || 0) + 1;

                if (CALL_WORD_SET[tok]) {
                  var cwEntry = callWordMap[tok];
                  if (!cwEntry) {
                    cwEntry = { count: 0, sampleMsgId: msg.id, bySender: {} };
                    callWordMap[tok] = cwEntry;
                  }
                  cwEntry.count++;
                  cwEntry.bySender[senderName] = (cwEntry.bySender[senderName] || 0) + 1;
                }
              }
            }

            if (msgLaughCount > 0) {
              laughTotalMsgs++;
              laughTotalTokens += msgLaughCount;
              bucket.laughMsgCount++;
              bucket.laughTokenCount += msgLaughCount;
              if (laughSampleIds.length < 15) {
                laughSampleIds.push(msg.id);
              }

              // Evaluasi kandidat The Funny Corner berbasis bukti objektif
              var hasRepeatOrBang = REPEATED_CHAR_RE.test(msg.text) || msg.text.indexOf("!") !== -1;
              if (msgLaughCount >= 2 || (msg.wordCount >= 4 && hasRepeatOrBang)) {
                addFunnyCandidate(
                  msg.id,
                  2 + Math.min(3, msgLaughCount),
                  "Ekspresi tawa berulang di dalam pesan (" + msgLaughCount + " penanda tawa)",
                  msgLaughCount
                );
              }

              // Jika pesan ini membalas pesan orang lain dengan tawa dalam <= 5 menit,
              // pesan sebelumnya menjadi kandidat pemicu tawa
              if (recentUserMsgs.length > 0) {
                var prevCand = recentUserMsgs[recentUserMsgs.length - 1];
                var isDifferentSender = prevCand.sender !== senderName;
                var isCloseInTime = (msg.timestamp !== null && prevCand.timestamp !== null)
                  ? ((msg.timestamp - prevCand.timestamp) <= DOUBLE_TEXT_GAP_MS && (msg.timestamp >= prevCand.timestamp))
                  : true;

                if (isDifferentSender && isCloseInTime && prevCand.type === "text" && prevCand.wordCount >= 3) {
                  addFunnyCandidate(
                    prevCand.id,
                    3 + Math.min(2, msgLaughCount),
                    "Memicu respons tawa langsung dari " + senderName,
                    msgLaughCount
                  );
                }
              }
            }
          }

          prevUserMsg = msg;
          recentUserMsgs.push(msg);
          if (recentUserMsgs.length > 3) {
            recentUserMsgs.shift();
          }
        }

        if (typeof onProgress === "function") {
          var pct = Math.min(99, Math.round((idx / totalEntries) * 100));
          onProgress(pct);
        }

        if (idx < totalEntries) {
          global.setTimeout(processBatch, 0);
        } else {
          // Finalisasi sesi terakhir
          recordSession(currentSession);
          topSessions.sort(function (a, b) {
            return b.messageCount - a.messageCount;
          });
          if (topSessions.length > 5) {
            topSessions.length = 5;
          }

          var report = finalizeReport({
            startTime: startTime,
            totalEntries: totalEntries,
            userMsgCount: userMsgCount,
            systemMsgCount: systemMsgCount,
            mediaCount: mediaCount,
            deletedCount: deletedCount,
            attachmentCount: attachmentCount,
            editedCount: editedCount,
            textMsgCount: textMsgCount,
            totalChars: totalChars,
            totalWords: totalWords,
            firstUserMsgId: firstUserMsgId,
            lastUserMsgId: lastUserMsgId,
            startDateKey: startDateKey,
            endDateKey: endDateKey,
            senderBuckets: senderBuckets,
            monthMap: monthMap,
            dayMap: dayMap,
            weekdayDist: weekdayDist,
            hourlyDist: hourlyDist,
            midnightTotal: midnightTotal,
            midnightSenderCounts: midnightSenderCounts,
            latestNightMsgId: latestNightMsgId,
            midnightSampleIds: midnightSampleIds,
            wordGlobalMap: wordGlobalMap,
            callWordMap: callWordMap,
            questionMsgCount: questionMsgCount,
            exclamationMsgCount: exclamationMsgCount,
            laughTotalMsgs: laughTotalMsgs,
            laughTotalTokens: laughTotalTokens,
            laughCategoryCounts: laughCategoryCounts,
            laughSampleIds: laughSampleIds,
            longestMsg: longestMsg,
            totalDoubleTexts: totalDoubleTexts,
            sessionCount: sessionCount,
            topSessions: topSessions,
            funnyCandidatesMap: funnyCandidatesMap
          });

          MM.Stats.setReport(report);

          if (typeof onProgress === "function") {
            onProgress(100);
          }

          onComplete(null, report);
        }
      }

      global.setTimeout(processBatch, 0);
    }
  };

  function finalizeReport(acc) {
    var userTotal = acc.userMsgCount;
    var textTotal = acc.textMsgCount;

    // 1. Peserta / distribusi setiap pengirim
    var participants = Object.keys(acc.senderBuckets).map(function (name) {
      var b = acc.senderBuckets[name];
      var activeDays = Object.keys(b.activeDaysMap).length;
      var medianReply = calcMedian(b.replyMinutesSamples);
      return {
        name: b.name,
        count: b.count,
        sharePct: userTotal > 0 ? round1((b.count / userTotal) * 100) : 0,
        avgChars: b.textMsgCount > 0 ? round1(b.totalChars / b.textMsgCount) : 0,
        avgWords: b.textMsgCount > 0 ? round1(b.totalWords / b.textMsgCount) : 0,
        nightCount: b.nightCount,
        nightSharePct: b.count > 0 ? round1((b.nightCount / b.count) * 100) : 0,
        starterCount: b.starterCount,
        starterSharePct: acc.sessionCount > 0 ? round1((b.starterCount / acc.sessionCount) * 100) : 0,
        doubleTextCount: b.doubleTextCount,
        doubleTextBurstMax: b.doubleTextBurstMax,
        laughMsgCount: b.laughMsgCount,
        laughTokenCount: b.laughTokenCount,
        medianReplyMinutes: medianReply !== null ? round1(medianReply) : null,
        quickReplyPct: b.replyTotalCount > 0 ? round1((b.quickReplyCount / b.replyTotalCount) * 100) : null,
        replySampleCount: b.replyTotalCount,
        activeDaysCount: activeDays,
        hourly: b.hourly
      };
    }).sort(function (a, b) {
      return b.count - a.count;
    });

    // 2. Timeline & periode percakapan
    var activeDaysKeys = Object.keys(acc.dayMap).sort();
    var activeDaysCount = activeDaysKeys.length;
    var spanDays = 0;
    if (acc.startDateKey && acc.endDateKey) {
      var sMs = parseDateKeyUtcMs(acc.startDateKey);
      var eMs = parseDateKeyUtcMs(acc.endDateKey);
      if (sMs !== null && eMs !== null && eMs >= sMs) {
        spanDays = Math.floor((eMs - sMs) / DAY_MS) + 1;
      }
    }

    // 3. Bulan paling aktif & distribusi bulanan
    var monthlyDistribution = Object.keys(acc.monthMap).sort().map(function (mk) {
      return {
        monthKey: mk,
        count: acc.monthMap[mk].count,
        sampleMsgId: acc.monthMap[mk].sampleMsgId
      };
    });

    var mostActiveMonth = null;
    for (var mi = 0; mi < monthlyDistribution.length; mi++) {
      if (!mostActiveMonth || monthlyDistribution[mi].count > mostActiveMonth.count) {
        mostActiveMonth = monthlyDistribution[mi];
      }
    }

    // 4. Hari paling aktif (tanggal spesifik & nama hari)
    var dayList = activeDaysKeys.map(function (dk) {
      return {
        dateKey: dk,
        count: acc.dayMap[dk].count,
        firstMsgId: acc.dayMap[dk].firstMsgId
      };
    }).sort(function (a, b) {
      return b.count - a.count;
    });

    var mostActiveDay = dayList.length > 0 ? dayList[0] : null;
    var topBusiestDays = dayList.slice(0, 5);

    var mostActiveWeekday = { dayIndex: 0, count: 0 };
    for (var wi = 0; wi < 7; wi++) {
      if (acc.weekdayDist[wi] > mostActiveWeekday.count) {
        mostActiveWeekday = { dayIndex: wi, count: acc.weekdayDist[wi] };
      }
    }

    // 5. Jam paling aktif
    var mostActiveHour = { hour: 0, count: 0 };
    for (var hi = 0; hi < 24; hi++) {
      if (acc.hourlyDist[hi] > mostActiveHour.count) {
        mostActiveHour = { hour: hi, count: acc.hourlyDist[hi] };
      }
    }

    // 6. Aktivitas malam (22:00 - 04:59)
    var topNightSender = null;
    var topNightCount = 0;
    var nightSenderKeys = Object.keys(acc.midnightSenderCounts);
    for (var ni = 0; ni < nightSenderKeys.length; ni++) {
      var nName = nightSenderKeys[ni];
      if (acc.midnightSenderCounts[nName] > topNightCount) {
        topNightCount = acc.midnightSenderCounts[nName];
        topNightSender = nName;
      }
    }

    // 7. Kata paling sering digunakan (Top 25)
    var topWords = Object.keys(acc.wordGlobalMap).map(function (w) {
      return {
        word: w,
        count: acc.wordGlobalMap[w].count,
        sampleMsgId: acc.wordGlobalMap[w].sampleMsgId
      };
    }).filter(function (item) {
      return item.count >= 2;
    }).sort(function (a, b) {
      return b.count - a.count;
    }).slice(0, 25);

    // Kata khas tiap pengirim (hanya jika >= 2 pengirim)
    var distinctiveBySender = {};
    if (participants.length >= 2) {
      for (var pi = 0; pi < Math.min(participants.length, 4); pi++) {
        var pName = participants[pi].name;
        var pBucket = acc.senderBuckets[pName];
        var pWords = Object.keys(pBucket.wordCounts).map(function (w) {
          var ownCount = pBucket.wordCounts[w];
          var globalCount = acc.wordGlobalMap[w] ? acc.wordGlobalMap[w].count : ownCount;
          var dominance = globalCount > 0 ? ownCount / globalCount : 0;
          return {
            word: w,
            count: ownCount,
            dominancePct: round1(dominance * 100),
            sampleMsgId: acc.wordGlobalMap[w] ? acc.wordGlobalMap[w].sampleMsgId : -1
          };
        }).filter(function (item) {
          return item.count >= 3 && item.dominancePct >= 65;
        }).sort(function (a, b) {
          return b.count - a.count;
        }).slice(0, 5);

        distinctiveBySender[pName] = pWords;
      }
    }

    // 7b. Panggilan / sapaan yang terdeteksi
    var callWords = Object.keys(acc.callWordMap).map(function (cw) {
      var item = acc.callWordMap[cw];
      var cwTopSender = null;
      var cwTopCount = 0;
      var sKeys = Object.keys(item.bySender);
      for (var k = 0; k < sKeys.length; k++) {
        if (item.bySender[sKeys[k]] > cwTopCount) {
          cwTopCount = item.bySender[sKeys[k]];
          cwTopSender = sKeys[k];
        }
      }
      return {
        word: cw,
        count: item.count,
        sampleMsgId: item.sampleMsgId,
        topSender: cwTopSender
      };
    }).filter(function (item) {
      return item.count >= 2;
    }).sort(function (a, b) {
      return b.count - a.count;
    }).slice(0, 10);

    // 8. Statistik tawa
    var laughCategories = Object.keys(acc.laughCategoryCounts).map(function (cat) {
      return { label: cat, count: acc.laughCategoryCounts[cat] };
    }).sort(function (a, b) {
      return b.count - a.count;
    });

    var topLaughSender = null;
    var topLaughSenderCount = 0;
    for (var li = 0; li < participants.length; li++) {
      if (participants[li].laughMsgCount > topLaughSenderCount) {
        topLaughSenderCount = participants[li].laughMsgCount;
        topLaughSender = participants[li].name;
      }
    }

    // 9. Inisiator terbanyak & double-texter terbanyak
    var topStarter = null;
    var topDoubleTexter = null;
    for (var si = 0; si < participants.length; si++) {
      if (!topStarter || participants[si].starterCount > topStarter.starterCount) {
        topStarter = participants[si];
      }
      if (!topDoubleTexter || participants[si].doubleTextCount > topDoubleTexter.doubleTextCount) {
        topDoubleTexter = participants[si];
      }
    }

    // 10. Kandidat momen lucu (Top 10 berbasis skor bukti)
    var funnyCandidates = Object.keys(acc.funnyCandidatesMap).map(function (k) {
      return acc.funnyCandidatesMap[k];
    }).sort(function (a, b) {
      return b.score - a.score;
    }).slice(0, 10);

    // 11. Flag kecukupan data agar tidak pernah mengarang statistik
    var longestSession = acc.topSessions.length > 0 ? acc.topSessions[0] : null;
    var hasResponseData = participants.some(function (p) {
      return p.replySampleCount >= 5 && p.medianReplyMinutes !== null;
    });

    var sufficiency = {
      hasMessages: userTotal > 0,
      hasEnoughForBasicStats: userTotal >= 10,
      hasEnoughForPersonality: userTotal >= 20,
      hasMultipleSenders: participants.length >= 2,
      hasMultipleDays: activeDaysCount >= 2,
      hasMultipleMonths: monthlyDistribution.length >= 2,
      hasMidnightActivity: acc.midnightTotal >= 5,
      hasEnoughWords: topWords.length >= 5,
      hasCallWords: callWords.length >= 1,
      hasEnoughLaughs: acc.laughTotalMsgs >= 3,
      hasFunnyCandidates: funnyCandidates.length >= 1,
      hasLongConversation: Boolean(longestSession && longestSession.messageCount >= 10),
      hasResponseData: hasResponseData
    };

    var report = {
      analyzedAt: Date.now(),
      analysisDurationMs: Date.now() - acc.startTime,
      totals: {
        allEntries: acc.totalEntries,
        userMessages: userTotal,
        systemMessages: acc.systemMsgCount,
        textMessages: textTotal,
        mediaCount: acc.mediaCount,
        deletedCount: acc.deletedCount,
        attachmentCount: acc.attachmentCount,
        editedCount: acc.editedCount,
        totalChars: acc.totalChars,
        totalWords: acc.totalWords
      },
      participants: participants,
      timeline: {
        firstUserMsgId: acc.firstUserMsgId,
        lastUserMsgId: acc.lastUserMsgId,
        startDateKey: acc.startDateKey,
        endDateKey: acc.endDateKey,
        spanDays: spanDays,
        activeDaysCount: activeDaysCount,
        avgMessagesPerActiveDay: activeDaysCount > 0 ? round1(userTotal / activeDaysCount) : 0,
        avgMessagesPerSpanDay: spanDays > 0 ? round1(userTotal / spanDays) : 0
      },
      peaks: {
        mostActiveMonth: mostActiveMonth,
        mostActiveDay: mostActiveDay,
        mostActiveWeekday: mostActiveWeekday,
        mostActiveHour: mostActiveHour,
        topBusiestDays: topBusiestDays
      },
      distributions: {
        monthly: monthlyDistribution,
        weekday: acc.weekdayDist,
        hourly: acc.hourlyDist
      },
      midnight: {
        totalCount: acc.midnightTotal,
        sharePct: userTotal > 0 ? round1((acc.midnightTotal / userTotal) * 100) : 0,
        topSender: topNightSender,
        topSenderCount: topNightCount,
        latestNightMsgId: acc.latestNightMsgId,
        sampleMsgIds: acc.midnightSampleIds
      },
      averages: {
        avgCharsPerMessage: textTotal > 0 ? round1(acc.totalChars / textTotal) : 0,
        avgWordsPerMessage: textTotal > 0 ? round1(acc.totalWords / textTotal) : 0,
        longestMessage: acc.longestMsg
      },
      words: {
        topWords: topWords,
        distinctiveBySender: distinctiveBySender
      },
      details: {
        callWords: callWords,
        questionMsgCount: acc.questionMsgCount,
        questionSharePct: textTotal > 0 ? round1((acc.questionMsgCount / textTotal) * 100) : 0,
        exclamationMsgCount: acc.exclamationMsgCount,
        exclamationSharePct: textTotal > 0 ? round1((acc.exclamationMsgCount / textTotal) * 100) : 0
      },
      laughStats: {
        totalMessagesWithLaugh: acc.laughTotalMsgs,
        totalLaughTokens: acc.laughTotalTokens,
        laughMessagePct: textTotal > 0 ? round1((acc.laughTotalMsgs / textTotal) * 100) : 0,
        topSender: topLaughSender,
        topSenderCount: topLaughSenderCount,
        categories: laughCategories,
        sampleMsgIds: acc.laughSampleIds
      },
      behavior: {
        totalDoubleTexts: acc.totalDoubleTexts,
        topDoubleTexter: topDoubleTexter ? {
          name: topDoubleTexter.name,
          count: topDoubleTexter.doubleTextCount,
          burstMax: topDoubleTexter.doubleTextBurstMax
        } : null,
        topStarter: topStarter ? {
          name: topStarter.name,
          count: topStarter.starterCount,
          sharePct: topStarter.starterSharePct
        } : null
      },
      conversations: {
        sessionCount: acc.sessionCount,
        longestSession: longestSession,
        topSessions: acc.topSessions,
        funnyCandidates: funnyCandidates
      },
      sufficiency: sufficiency,
      playfulLabel: null
    };

    report.playfulLabel = buildPlayfulLabel(report);
    return report;
  }

  /* ------------------------------------------------------------------------
     MODUL 4: STATISTICS ENGINE (MM.Stats)
     Penyimpanan hasil analitik tunggal untuk seluruh modul pengalaman
     ------------------------------------------------------------------------ */

  var statsReport = null;

  MM.Stats = {
    ready: true,

    setReport: function (report) {
      statsReport = report;
    },

    hasReport: function () {
      return statsReport !== null;
    },

    getReport: function () {
      return statsReport;
    },

    clear: function () {
      statsReport = null;
    }
  };

})(window);
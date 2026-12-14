/* ==========================================================================
   MEMORY MACHINE - EXPERIENCE MODULES (text_wa_modules.js)
   Modul 5: Memory Wrapped (MM.Wrapped) - AKTIF (Phase 4 Motion Overhaul)
   Modul 6: Chat Detective (MM.Detective) - AKTIF (Phase 6)
   Modul 7: Dynamic Collectibles (MM.Collectibles) - AKTIF (Phase 7)
   Modul 8: M.I.M.I. Personality Engine (MM.Mimi) - AKTIF (Phase 8)
   Modul 9: Memory Adventure (MM.Adventure) - AKTIF (Phase 5)
   Versi bersih: 100% DOM API murni (tanpa innerHTML & tanpa HTML entities)
   ========================================================================== */

(function (global, doc) {
  "use strict";

  var MM = global.MemoryMachine = global.MemoryMachine || {};

  /* ------------------------------------------------------------------------
     SHARED MODULE UTILITIES (Dipakai bersama oleh Modul 5 - 9)
     ------------------------------------------------------------------------ */

  var DAYS_ID = [
    "Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"
  ];

  var MONTHS_ID = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];

  var MONTHS_SHORT_ID = [
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
    "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
  ];

  var SVG_NS = "http://www.w3.org/2000/svg";

  function el(tag, className, text) {
    var node = doc.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function svgEl(tag, attrs) {
    var node = doc.createElementNS(SVG_NS, tag);
    if (attrs) {
      var keys = Object.keys(attrs);
      for (var i = 0; i < keys.length; i++) {
        node.setAttribute(keys[i], String(attrs[keys[i]]));
      }
    }
    return node;
  }

  function clearEl(node) {
    if (node) node.textContent = "";
  }

  function fmtNum(n) {
    if (typeof n !== "number" || isNaN(n)) return "0";
    return n.toLocaleString("id-ID");
  }

  function fmtDate(dateKey, dayOfWeek) {
    if (!dateKey || dateKey === "0000-00-00") return "Tanggal tidak tersedia";
    var p = dateKey.split("-");
    if (p.length !== 3) return dateKey;
    var y = parseInt(p[0], 10);
    var mIdx = parseInt(p[1], 10) - 1;
    var d = parseInt(p[2], 10);
    var dayName = (dayOfWeek !== undefined && dayOfWeek !== null && DAYS_ID[dayOfWeek])
      ? DAYS_ID[dayOfWeek] + ", "
      : "";
    var monthName = MONTHS_ID[mIdx] || p[1];
    return dayName + d + " " + monthName + " " + y;
  }

  function fmtMonth(monthKey, shortForm) {
    if (!monthKey || monthKey === "0000-00") return "-";
    var p = monthKey.split("-");
    if (p.length < 2) return monthKey;
    var y = p[0];
    var mIdx = parseInt(p[1], 10) - 1;
    var list = shortForm ? MONTHS_SHORT_ID : MONTHS_ID;
    var name = list[mIdx] || p[1];
    return shortForm ? (name + " " + y.slice(-2)) : (name + " " + y);
  }

  function fmtHourRange(hour) {
    var h1 = hour < 10 ? "0" + hour : String(hour);
    var next = (hour + 1) % 24;
    var h2 = next < 10 ? "0" + next : String(next);
    return h1 + ":00 - " + h2 + ":00";
  }

  function fmtReplyMinutes(min) {
    if (min === null || min === undefined) return "Data belum cukup";
    if (min < 1) return "< 1 menit";
    return min + " menit";
  }

  function truncateText(text, maxLen) {
    if (!text) return "";
    var singleLine = String(text).replace(/\s+/g, " ").trim();
    if (singleLine.length <= maxLen) return singleLine;
    return singleLine.slice(0, maxLen - 3) + "...";
  }

  function createJumpBtn(msgId, label) {
    var btn = el("button", "mm-wrap-jump-btn", label || "Buka di Chat Room");
    btn.type = "button";
    btn.addEventListener("click", function () {
      if (MM.ChatRoom && typeof MM.ChatRoom.jumpToMessage === "function") {
        MM.ChatRoom.jumpToMessage(msgId);
      }
    });
    return btn;
  }

  function setStaggerIndex(node, idx) {
    if (node && node.style && typeof node.style.setProperty === "function") {
      node.style.setProperty("--mm-i", String(idx));
    }
  }

  function appendSubtitleParts(parentEl, parts, fallbackText) {
    if (parts && parts.length > 0) {
      for (var i = 0; i < parts.length; i++) {
        var part = parts[i];
        if (typeof part === "string") {
          parentEl.appendChild(doc.createTextNode(part));
        } else if (part && part.key) {
          parentEl.appendChild(el("strong", "mm-wrap-key-text", part.key));
        }
      }
      return;
    }
    if (fallbackText) {
      parentEl.appendChild(doc.createTextNode(fallbackText));
    }
  }

  /* ------------------------------------------------------------------------
     MODUL 5: MEMORY WRAPPED GENERATOR & INTERACTIVE DECK (MM.Wrapped)
     Menyusun slide cerita dinamis bergaya Teaser -> Spill berbasis MM.Stats
     Dilengkapi lapisan motion M1 - M12 (Opsi A: Palet Memory Machine)
     ------------------------------------------------------------------------ */

  var SLIDE_DURATION_MS = 7600;
  var TEASER_DURATION_MS = 3800;
  var TRANSITION_DURATION_MS = 840;
  var LOW_PERF_TRANSITION_MS = 180;

  var wrapState = {
    slides: [],
    skippedNotes: [],
    currentIndex: 0,
    viewMode: "deck",
    container: null,
    prepared: false,
    touchStartX: null,
    touchStartY: null,

    // State orkestrasi animasi (M1, M4, M7, M8, M9, M11, M12)
    deckFrameEl: null,
    stageEl: null,
    segFillEls: [],
    segBtnEls: [],
    morphPillEl: null,
    morphTextEl: null,
    morphCountEl: null,
    progressLineFillEl: null,
    prevBtnEl: null,
    nextBtnEl: null,
    pauseBtnEl: null,
    activeCardEl: null,
    exitingCards: [],
    transitionTimer: null,
    autoTimer: null,
    holdTimer: null,
    isUserPaused: false,
    isHoldPaused: false,
    isTabPaused: false,
    progressRemaining: SLIDE_DURATION_MS,
    progressStartedAt: 0,
    rafCountId: null,
    modeSwapTimer: null
  };

  function isLowPerfActive() {
    if (doc.body && doc.body.classList.contains("mm-low-perf")) {
      return true;
    }
    if (global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return true;
    }
    return false;
  }

  function isEffectivelyPaused() {
    return wrapState.isUserPaused || wrapState.isHoldPaused || wrapState.isTabPaused;
  }

  function cancelCountUp() {
    if (wrapState.rafCountId !== null) {
      if (global.cancelAnimationFrame) {
        global.cancelAnimationFrame(wrapState.rafCountId);
      } else {
        global.clearTimeout(wrapState.rafCountId);
      }
      wrapState.rafCountId = null;
    }
  }

  function clearAutoTimer() {
    if (wrapState.autoTimer !== null) {
      global.clearTimeout(wrapState.autoTimer);
      wrapState.autoTimer = null;
    }
  }

  function clearHoldTimer() {
    if (wrapState.holdTimer !== null) {
      global.clearTimeout(wrapState.holdTimer);
      wrapState.holdTimer = null;
    }
  }

  function clearTransitionTimer() {
    if (wrapState.transitionTimer !== null) {
      global.clearTimeout(wrapState.transitionTimer);
      wrapState.transitionTimer = null;
    }
  }

  function cleanupExitingCards() {
    for (var i = 0; i < wrapState.exitingCards.length; i++) {
      var node = wrapState.exitingCards[i];
      if (node && node.parentNode) {
        node.parentNode.removeChild(node);
      }
    }
    wrapState.exitingCards = [];
  }

  function makeMiniStat(label, value, idx) {
    var box = el("div", "mm-wrap-mini-stat mm-m2-item");
    setStaggerIndex(box, idx || 0);
    box.appendChild(el("span", "mm-wrap-mini-label", label));
    box.appendChild(el("strong", "mm-wrap-mini-val", value));
    return box;
  }

  function makeHabitItem(label, value, idx) {
    var item = el("div", "mm-wrap-habit-item mm-m2-item");
    setStaggerIndex(item, idx || 0);
    item.appendChild(el("span", "mm-wrap-habit-label", label));
    item.appendChild(el("strong", "mm-wrap-habit-val", value));
    return item;
  }

  function createFloatingDecor(theme) {
    var layer = el("div", "mm-wrap-float-layer");
    layer.setAttribute("aria-hidden", "true");

    // 3 objek dekoratif vektor ringan untuk M6 (fase, ukuran, dan posisi berbeda)
    var items = theme === "theme-midnight"
      ? [
          { cls: "float-a", kind: "moon" },
          { cls: "float-b", kind: "spark" },
          { cls: "float-c", kind: "dotstar" }
        ]
      : [
          { cls: "float-a", kind: "spark" },
          { cls: "float-b", kind: "stamp" },
          { cls: "float-c", kind: "dotstar" }
        ];

    for (var i = 0; i < items.length; i++) {
      var wrap = el("span", "mm-wrap-float-item " + items[i].cls);
      var svg = svgEl("svg", { viewBox: "0 0 36 36", width: "36", height: "36", fill: "none" });

      if (items[i].kind === "moon") {
        svg.appendChild(svgEl("path", {
          d: "M24.5 21.8A10.5 10.5 0 0 1 14.2 11.5a10.4 10.4 0 0 1 1.4-5.2A11.5 11.5 0 1 0 29.7 20.4a10.4 10.4 0 0 1-5.2 1.4Z",
          fill: "currentColor",
          opacity: "0.75"
        }));
      } else if (items[i].kind === "spark") {
        svg.appendChild(svgEl("path", {
          d: "M18 3L21.4 14.6L33 18L21.4 21.4L18 33L14.6 21.4L3 18L14.6 14.6L18 3Z",
          fill: "currentColor",
          opacity: "0.6"
        }));
      } else if (items[i].kind === "stamp") {
        svg.appendChild(svgEl("rect", {
          x: "6", y: "6", width: "24", height: "24", rx: "6",
          stroke: "currentColor", "stroke-width": "2.2", "stroke-dasharray": "4 3", opacity: "0.55"
        }));
        svg.appendChild(svgEl("circle", {
          cx: "18", cy: "18", r: "4", fill: "currentColor", opacity: "0.45"
        }));
      } else {
        svg.appendChild(svgEl("circle", {
          cx: "18", cy: "18", r: "6", stroke: "currentColor", "stroke-width": "2", opacity: "0.5"
        }));
        svg.appendChild(svgEl("circle", {
          cx: "18", cy: "18", r: "2.2", fill: "currentColor", opacity: "0.7"
        }));
      }

      wrap.appendChild(svg);
      layer.appendChild(wrap);
    }

    return layer;
  }

  function createAmbientBgLayer(theme) {
    var bg = el("div", "mm-wrap-bg-layer");
    bg.setAttribute("aria-hidden", "true");

    bg.appendChild(el("span", "mm-wrap-orb orb-1"));
    bg.appendChild(el("span", "mm-wrap-orb orb-2"));
    bg.appendChild(el("span", "mm-wrap-orb orb-3"));
    bg.appendChild(createFloatingDecor(theme));

    return bg;
  }

  function createEqualizerEl() {
    var eq = el("span", "mm-wrap-eq");
    eq.setAttribute("aria-hidden", "true");
    for (var i = 0; i < 4; i++) {
      var bar = el("span", "mm-wrap-eq-bar eq-b" + (i + 1));
      eq.appendChild(bar);
    }
    return eq;
  }

  function getActiveSlideDurationMs() {
    var slide = wrapState.slides[wrapState.currentIndex];
    if (slide && typeof slide.durationMs === "number" && slide.durationMs > 0) {
      return slide.durationMs;
    }
    return SLIDE_DURATION_MS;
  }

  function buildWrappedSlides(report) {
    var slides = [];
    var skipped = [];
    var meta = MM.Database.getMeta();
    var suff = report.sufficiency;
    var revealCounter = 0;

    function nextRevealKicker(label) {
      revealCounter++;
      var prefix = revealCounter < 10 ? "0" + revealCounter : String(revealCounter);
      return prefix + " / " + label;
    }

    function addTeaserSlide(cfg) {
      slides.push({
        id: cfg.id,
        isTeaser: true,
        durationMs: TEASER_DURATION_MS,
        theme: cfg.theme || "theme-purple",
        kicker: cfg.kicker || "TEASER",
        title: cfg.title,
        heroValue: cfg.sealLabel || "?",
        subtitle: cfg.subtitle,
        subtitleParts: cfg.subtitleParts || null,
        ctaLabel: cfg.ctaLabel || "Spill Sekarang \u2193",
        bodyBuilder: cfg.bodyBuilder || null
      });
    }

    // SLIDE 1 (TEASER PROLOG): Bikin penasaran sebelum masuk data
    addTeaserSlide({
      id: "opening_hook",
      theme: "theme-purple",
      kicker: "PROLOG / MEMORY WRAPPED",
      sealLabel: "!",
      title: "Mesin Ingatan Siap Membongkar Arsipmu",
      subtitle: "Kami memindai setiap pesan secara lokal. Siap melihat kebiasaan rahasia, kata favorit, dan rekor tak terduga kalian?",
      ctaLabel: "Mulai Rekap \u2193"
    });

    // SLIDE 2 (REVEAL): Archive Successfully Analyzed
    slides.push({
      id: "analyzed",
      theme: "theme-purple",
      kicker: nextRevealKicker("ARSIP TERBUKA"),
      title: "Arsip Berhasil Dianalisis",
      heroValue: fmtNum(report.timeline.activeDaysCount) + " Hari Aktif",
      heroCount: { target: report.timeline.activeDaysCount, suffix: " Hari Aktif" },
      subtitle: report.timeline.startDateKey
        ? fmtDate(report.timeline.startDateKey) + " s/d " + fmtDate(report.timeline.endDateKey)
        : "Rentang tanggal tidak terdeteksi penuh",
      subtitleParts: report.timeline.startDateKey
        ? [
            { key: fmtDate(report.timeline.startDateKey) },
            " s/d ",
            { key: fmtDate(report.timeline.endDateKey) }
          ]
        : null,
      bodyBuilder: function (box) {
        var grid = el("div", "mm-wrap-mini-grid");
        grid.appendChild(makeMiniStat("Nama Arsip", meta ? truncateText(meta.fileName, 28) : "Arsip TXT", 0));
        grid.appendChild(makeMiniStat("Rentang Kalender", fmtNum(report.timeline.spanDays) + " hari", 1));
        grid.appendChild(makeMiniStat("Pengirim Terdeteksi", fmtNum(report.participants.length) + " orang", 2));
        grid.appendChild(makeMiniStat("Pemrosesan Lokal", ((meta ? meta.parseDurationMs : 0) + report.analysisDurationMs) + " md", 3));
        box.appendChild(grid);

        box.appendChild(el(
          "p",
          "mm-wrap-caption",
          "Seluruh angka pada Memory Wrapped ini dihitung langsung dari file yang kamu unggah di perangkatmu."
        ));

        if (report.timeline.firstUserMsgId >= 0) {
          var actions = el("div", "mm-wrap-inline-actions");
          actions.appendChild(createJumpBtn(report.timeline.firstUserMsgId, "Lihat Pesan Pertama di Chat"));
          box.appendChild(actions);
        }
      }
    });

    // SLIDE 3 (TEASER VOLUME)
    addTeaserSlide({
      id: "totals_teaser",
      theme: "theme-pink",
      kicker: "TEASER / VOLUME OBROLAN",
      sealLabel: "?",
      title: "Kira-kira seberapa panjang cerita kalian di arsip ini?",
      subtitle: "Dari sapaan singkat sampai obrolan panjang... waktunya membongkar total pesan yang tersimpan.",
      ctaLabel: "Spill Jumlahnya \u2193"
    });

    // SLIDE 4 (REVEAL): Total Messages Exchanged
    slides.push({
      id: "totals",
      theme: "theme-pink",
      kicker: nextRevealKicker("VOLUME OBROLAN"),
      title: "Total Pesan dalam Arsip",
      heroValue: fmtNum(report.totals.userMessages),
      heroCount: { target: report.totals.userMessages, suffix: "" },
      subtitle: "Pesan terkirim dengan rata-rata " + report.timeline.avgMessagesPerActiveDay + " pesan per hari aktif",
      subtitleParts: [
        "Pesan terkirim dengan rata-rata ",
        { key: report.timeline.avgMessagesPerActiveDay + " pesan" },
        " per hari aktif"
      ],
      bodyBuilder: function (box) {
        var grid = el("div", "mm-wrap-mini-grid");
        grid.appendChild(makeMiniStat("Pesan Teks", fmtNum(report.totals.textMessages), 0));
        grid.appendChild(makeMiniStat("Total Kata", fmtNum(report.totals.totalWords), 1));
        grid.appendChild(makeMiniStat("Media & Lampiran", fmtNum(report.totals.mediaCount + report.totals.attachmentCount), 2));
        grid.appendChild(makeMiniStat("Sesi Percakapan", fmtNum(report.conversations.sessionCount) + " sesi", 3));
        box.appendChild(grid);

        if (report.totals.deletedCount > 0 || report.totals.editedCount > 0) {
          box.appendChild(el(
            "p",
            "mm-wrap-caption",
            "Catatan tambahan: terdapat " + fmtNum(report.totals.editedCount) +
            " pesan diedit dan " + fmtNum(report.totals.deletedCount) + " pesan dihapus."
          ));
        }
      }
    });

    // SLIDE 5 & 6: Most Active Sender (Teaser -> Spill jika >= 2 pengirim)
    if (report.participants.length > 0) {
      var topSender = report.participants[0];
      if (suff.hasMultipleSenders) {
        addTeaserSlide({
          id: "sender_teaser",
          theme: "theme-cream",
          kicker: "TEASER / PENGIRIM",
          sealLabel: "VS",
          title: "Siapa yang jempolnya paling rajin mencet kirim?",
          subtitle: "Ada " + fmtNum(report.participants.length) + " pengirim di ruang obrolan ini. Tapi siapa yang paling sering memenuhi layar?",
          ctaLabel: "Spill Pemenangnya \u2193",
          bodyBuilder: function (box) {
            var row = el("div", "mm-wrap-teaser-chips");
            var lim = Math.min(report.participants.length, 4);
            for (var pi = 0; pi < lim; pi++) {
              var chip = el("span", "mm-wrap-teaser-chip mm-m2-item", report.participants[pi].name + " • ??%");
              setStaggerIndex(chip, pi);
              row.appendChild(chip);
            }
            box.appendChild(row);
          }
        });

        slides.push({
          id: "sender",
          theme: "theme-cream",
          kicker: nextRevealKicker("PENGIRIM TERAKTIF"),
          title: "Pengirim Paling Aktif",
          heroValue: topSender.name,
          subtitle: fmtNum(topSender.count) + " pesan (" + topSender.sharePct + "% dari seluruh pesan)",
          subtitleParts: [
            { key: fmtNum(topSender.count) + " pesan" },
            " (",
            { key: topSender.sharePct + "%" },
            " dari seluruh pesan)"
          ],
          bodyBuilder: function (box) {
            var list = el("div", "mm-wrap-bars");
            var maxShow = Math.min(report.participants.length, 5);
            for (var i = 0; i < maxShow; i++) {
              var p = report.participants[i];
              var row = el("div", "mm-wrap-bar-row mm-m2-item" + (i === 0 ? " is-primary" : ""));
              setStaggerIndex(row, i);

              var head = el("div", "mm-wrap-bar-head");
              head.appendChild(el("strong", "", p.name));
              head.appendChild(el("span", "", fmtNum(p.count) + " (" + p.sharePct + "%)"));
              row.appendChild(head);

              var track = el("div", "mm-wrap-bar-track");
              var fill = el("div", "mm-wrap-bar-fill");
              fill.style.width = Math.max(3, p.sharePct) + "%";
              setStaggerIndex(fill, i);
              track.appendChild(fill);
              row.appendChild(track);

              list.appendChild(row);
            }
            box.appendChild(list);

            box.appendChild(el(
              "p",
              "mm-wrap-caption",
              "Jumlah pesan hanya menunjukkan frekuensi kirim (termasuk kebiasaan memecah kalimat), bukan ukuran perhatian."
            ));
          }
        });
      } else {
        slides.push({
          id: "sender",
          theme: "theme-cream",
          kicker: nextRevealKicker("PESERTA ARSIP"),
          title: "Satu Pengirim Terdeteksi",
          heroValue: topSender.name,
          subtitle: fmtNum(topSender.count) + " pesan tercatat atas nama ini",
          subtitleParts: [
            { key: fmtNum(topSender.count) + " pesan" },
            " tercatat atas nama ini"
          ],
          bodyBuilder: function (box) {
            box.appendChild(el(
              "p",
              "mm-wrap-caption",
              "Hanya ada satu pengirim yang terdeteksi dalam file ini, sehingga perbandingan jumlah antar pengirim tidak ditampilkan."
            ));
          }
        });
      }
    }

    // SLIDE 7: Most Active Month
    if (report.peaks.mostActiveMonth) {
      var peakM = report.peaks.mostActiveMonth;
      var monthly = report.distributions.monthly || [];

      slides.push({
        id: "month",
        theme: "theme-purple",
        kicker: nextRevealKicker("PUNCAK KALENDER"),
        title: suff.hasMultipleMonths ? "Bulan Paling Aktif" : "Bulan Tercatat di Arsip",
        heroValue: fmtMonth(peakM.monthKey, false),
        subtitle: fmtNum(peakM.count) + " pesan tercatat pada bulan ini",
        subtitleParts: [
          { key: fmtNum(peakM.count) + " pesan" },
          " tercatat pada bulan ini"
        ],
        bodyBuilder: function (box) {
          if (suff.hasMultipleMonths && monthly.length >= 2) {
            var topMonths = monthly.slice().sort(function (a, b) {
              return b.count - a.count;
            }).slice(0, 6).sort(function (a, b) {
              return a.monthKey < b.monthKey ? -1 : (a.monthKey > b.monthKey ? 1 : 0);
            });

            var maxCount = peakM.count || 1;
            var chart = el("div", "mm-wrap-col-chart");
            for (var i = 0; i < topMonths.length; i++) {
              var mItem = topMonths[i];
              var col = el("div", "mm-wrap-col mm-m2-item" + (mItem.monthKey === peakM.monthKey ? " is-peak" : ""));
              setStaggerIndex(col, i);
              var pct = Math.max(10, Math.round((mItem.count / maxCount) * 100));

              col.appendChild(el("span", "mm-wrap-col-val", fmtNum(mItem.count)));
              var pillarWrap = el("div", "mm-wrap-col-track");
              var pillar = el("div", "mm-wrap-col-fill");
              pillar.style.height = pct + "%";
              setStaggerIndex(pillar, i);
              pillarWrap.appendChild(pillar);
              col.appendChild(pillarWrap);
              col.appendChild(el("span", "mm-wrap-col-lbl", fmtMonth(mItem.monthKey, true)));

              chart.appendChild(col);
            }
            box.appendChild(chart);
          } else {
            box.appendChild(el(
              "p",
              "mm-wrap-caption",
              "Seluruh percakapan pada arsip ini berada dalam satu bulan kalender."
            ));
          }

          if (peakM.sampleMsgId >= 0) {
            var actions = el("div", "mm-wrap-inline-actions");
            actions.appendChild(createJumpBtn(peakM.sampleMsgId, "Buka Awal " + fmtMonth(peakM.monthKey, false)));
            box.appendChild(actions);
          }
        }
      });
    } else {
      skipped.push("Bulan Paling Aktif (tanggal bulan tidak terbaca)");
    }

    // SLIDE 8 & 9: Midnight Activity (Teaser -> Spill)
    if (report.midnight.totalCount > 0 || report.totals.userMessages >= 20) {
      var hasNight = report.midnight.totalCount > 0;
      addTeaserSlide({
        id: "midnight_teaser",
        theme: "theme-midnight",
        kicker: "TEASER / ZONA JAM MALAM",
        sealLabel: "22+",
        title: "Apa yang terjadi lewat pukul 22:00?",
        subtitle: "Antara pukul 22:00 hingga 04:59... apakah obrolan ini ikut tertidur pulas atau justru aktif begadang?",
        ctaLabel: "Spill Jam Malam \u2193"
      });

      slides.push({
        id: "midnight",
        theme: "theme-midnight",
        kicker: nextRevealKicker("ZONA JAM MALAM"),
        title: hasNight ? "Aktivitas Tengah Malam" : "Tim Tidur Teratur",
        heroValue: hasNight
          ? (fmtNum(report.midnight.totalCount) + " Pesan")
          : "0 Pesan Malam",
        heroCount: hasNight ? { target: report.midnight.totalCount, suffix: " Pesan" } : null,
        subtitle: hasNight
          ? (report.midnight.sharePct + "% dari seluruh arsip terkirim pada jam 22:00 - 04:59")
          : "Tidak ada pesan yang tercatat pada jam 22:00 - 04:59 di arsip ini.",
        subtitleParts: hasNight
          ? [
              { key: report.midnight.sharePct + "%" },
              " dari seluruh arsip terkirim pada jam ",
              { key: "22:00 - 04:59" }
            ]
          : null,
        bodyBuilder: function (box) {
          if (!hasNight) {
            box.appendChild(el(
              "p",
              "mm-wrap-caption",
              "Semua percakapan berlangsung di jam pagi hingga sore hari (05:00 - 21:59)."
            ));
            return;
          }

          if (suff.hasMultipleSenders && report.midnight.topSender) {
            box.appendChild(el(
              "p",
              "mm-wrap-caption",
              "Paling sering aktif di jam malam: " + report.midnight.topSender +
              " (" + fmtNum(report.midnight.topSenderCount) + " pesan)."
            ));
          }

          if (report.midnight.latestNightMsgId >= 0) {
            var nightMsg = MM.Database.getById(report.midnight.latestNightMsgId);
            if (nightMsg) {
              var quoteBox = el("div", "mm-wrap-quote mm-m4-focus");
              quoteBox.appendChild(el("div", "mm-wrap-quote-meta",
                "Catatan paling larut: " + nightMsg.timeLabel + " \u2022 " +
                fmtDate(nightMsg.dateKey) + (nightMsg.sender ? " \u2022 " + nightMsg.sender : "")
              ));
              quoteBox.appendChild(el("div", "mm-wrap-quote-text",
                "\"" + truncateText(nightMsg.text || "(pesan tanpa teks)", 130) + "\""
              ));
              box.appendChild(quoteBox);

              var actions = el("div", "mm-wrap-inline-actions");
              actions.appendChild(createJumpBtn(nightMsg.id, "Buka Pesan Malam di Chat"));
              box.appendChild(actions);
            }
          }
        }
      });
    } else {
      skipped.push("Aktivitas Tengah Malam (data pesan belum cukup)");
    }

    // SLIDE 10 & 11: Most Frequently Used Words (Teaser -> Spill)
    if (suff.hasEnoughWords) {
      var topWords = report.words.topWords;
      var topWordObj = topWords[0];

      addTeaserSlide({
        id: "words_teaser",
        theme: "theme-pink",
        kicker: "TEASER / KOSAKATA",
        sealLabel: "\"...\"",
        title: "Satu kata yang diam-diam terus muncul...",
        subtitle: "Dari ribuan kata yang terucap di arsip ini, satu kata berikut menduduki posisi nomor satu.",
        ctaLabel: "Spill Kata #1 \u2193"
      });

      slides.push({
        id: "words",
        theme: "theme-pink",
        kicker: nextRevealKicker("KOSAKATA ANDALAN"),
        title: "Kata Paling Sering Muncul",
        heroValue: "\"" + topWordObj.word + "\"",
        subtitle: "Muncul " + fmtNum(topWordObj.count) + " kali (setelah menyaring kata sambung umum & ekspresi tawa)",
        subtitleParts: [
          "Muncul ",
          { key: fmtNum(topWordObj.count) + " kali" },
          " (setelah menyaring kata sambung umum & ekspresi tawa)"
        ],
        bodyBuilder: function (box) {
          var chips = el("div", "mm-wrap-word-cloud");
          var limit = Math.min(topWords.length, 12);
          for (var i = 0; i < limit; i++) {
            var wItem = topWords[i];
            var btn = el(
              "button",
              "mm-wrap-word-pill mm-m2-item" + (i === 0 ? " is-top" : ""),
              "#" + (i + 1) + " " + wItem.word + " (" + fmtNum(wItem.count) + ")"
            );
            setStaggerIndex(btn, i);
            btn.type = "button";
            btn.title = "Klik untuk lompat ke contoh pesan dengan kata ini";
            (function (targetId) {
              btn.addEventListener("click", function () {
                if (MM.ChatRoom && MM.ChatRoom.jumpToMessage) {
                  MM.ChatRoom.jumpToMessage(targetId);
                }
              });
            })(wItem.sampleMsgId);
            chips.appendChild(btn);
          }
          box.appendChild(chips);
          box.appendChild(el(
            "p",
            "mm-wrap-caption",
            "Klik kata mana saja di atas untuk melihat salah satu contoh pesannya di Chat Room."
          ));
        }
      });
    } else {
      skipped.push("Kata Paling Sering Muncul (variasi kata berulang < 5)");
    }

    // SLIDE 12 (BARU): Radar Tawa & Gaya Ngakak
    if (suff.hasEnoughLaughs) {
      var lStats = report.laughStats;
      var topLaughCat = lStats.categories.length > 0 ? lStats.categories[0].label : "tawa";
      slides.push({
        id: "laughs",
        theme: "theme-cream",
        kicker: nextRevealKicker("RADAR TAWA"),
        title: "Seberapa Sering Kalian Tertawa?",
        heroValue: lStats.laughMessagePct + "% Pesan",
        subtitle: fmtNum(lStats.totalMessagesWithLaugh) + " pesan teks memuat tawa • Gaya andalan: \"" + topLaughCat + "\"",
        subtitleParts: [
          { key: fmtNum(lStats.totalMessagesWithLaugh) + " pesan teks" },
          " memuat tawa \u2022 Gaya andalan: ",
          { key: "\"" + topLaughCat + "\"" }
        ],
        bodyBuilder: function (box) {
          var cats = lStats.categories.slice(0, 4);
          if (cats.length > 0) {
            var maxCat = cats[0].count || 1;
            var list = el("div", "mm-wrap-bars");
            for (var ci = 0; ci < cats.length; ci++) {
              var cat = cats[ci];
              var row = el("div", "mm-wrap-bar-row mm-m2-item" + (ci === 0 ? " is-primary" : ""));
              setStaggerIndex(row, ci);
              var head = el("div", "mm-wrap-bar-head");
              head.appendChild(el("strong", "", cat.label));
              head.appendChild(el("span", "", fmtNum(cat.count) + "x"));
              row.appendChild(head);
              var track = el("div", "mm-wrap-bar-track");
              var fill = el("div", "mm-wrap-bar-fill");
              fill.style.width = Math.max(6, Math.round((cat.count / maxCat) * 100)) + "%";
              setStaggerIndex(fill, ci);
              track.appendChild(fill);
              row.appendChild(track);
              list.appendChild(row);
            }
            box.appendChild(list);
          }

          if (suff.hasMultipleSenders && lStats.topSender) {
            box.appendChild(el(
              "p",
              "mm-wrap-caption",
              "Paling sering menyumbang tawa di arsip ini: " + lStats.topSender +
              " (" + fmtNum(lStats.topSenderCount) + " pesan bertawa)."
            ));
          }
          if (lStats.sampleMsgIds && lStats.sampleMsgIds.length > 0) {
            var act = el("div", "mm-wrap-inline-actions");
            act.appendChild(createJumpBtn(lStats.sampleMsgIds[0], "Intip Contoh Tawa di Chat"));
            box.appendChild(act);
          }
        }
      });
    }

    // SLIDE 13: Conversation Habits
    if (suff.hasEnoughForBasicStats) {
      slides.push({
        id: "habits",
        theme: "theme-purple",
        kicker: nextRevealKicker("KEBIASAAN CHAT"),
        title: "Pola & Ritme Percakapan",
        heroValue: fmtHourRange(report.peaks.mostActiveHour.hour),
        subtitle: "Jam paling ramai (" + fmtNum(report.peaks.mostActiveHour.count) + " pesan) \u2022 Hari favorit: " + DAYS_ID[report.peaks.mostActiveWeekday.dayIndex],
        subtitleParts: [
          "Jam paling ramai (",
          { key: fmtNum(report.peaks.mostActiveHour.count) + " pesan" },
          ") \u2022 Hari favorit: ",
          { key: DAYS_ID[report.peaks.mostActiveWeekday.dayIndex] }
        ],
        bodyBuilder: function (box) {
          var list = el("div", "mm-wrap-habit-list");
          var hIdx = 0;

          list.appendChild(makeHabitItem(
            "Rata-rata Panjang Pesan",
            report.averages.avgWordsPerMessage + " kata (" + report.averages.avgCharsPerMessage + " karakter)",
            hIdx++
          ));

          if (suff.hasMultipleSenders && report.behavior.topStarter && report.conversations.sessionCount >= 2) {
            list.appendChild(makeHabitItem(
              "Paling Sering Memulai Sesi Baru",
              report.behavior.topStarter.name + " (" + fmtNum(report.behavior.topStarter.count) + " dari " +
              fmtNum(report.conversations.sessionCount) + " sesi, " + report.behavior.topStarter.sharePct + "%)",
              hIdx++
            ));
          }

          if (report.behavior.totalDoubleTexts > 0 && report.behavior.topDoubleTexter) {
            list.appendChild(makeHabitItem(
              "Kebiasaan Kirim Beruntun (Double Texting)",
              fmtNum(report.behavior.totalDoubleTexts) + "x total \u2022 terbanyak: " +
              report.behavior.topDoubleTexter.name + " (rekor " + report.behavior.topDoubleTexter.burstMax + " bubble berturut-turut)",
              hIdx++
            ));
          }

          if (suff.hasMultipleSenders && suff.hasResponseData) {
            var replyParts = [];
            for (var i = 0; i < Math.min(report.participants.length, 3); i++) {
              var p = report.participants[i];
              if (p.replySampleCount >= 5 && p.medianReplyMinutes !== null) {
                replyParts.push(p.name + ": " + fmtReplyMinutes(p.medianReplyMinutes));
              }
            }
            if (replyParts.length > 0) {
              list.appendChild(makeHabitItem(
                "Median Jeda Balasan (Sesi Aktif <= 60 mnt)",
                replyParts.join(" | "),
                hIdx++
              ));
            }
          }

          box.appendChild(list);
          box.appendChild(el(
            "p",
            "mm-wrap-caption",
            "Catatan: jeda balasan hanya mencerminkan ritme waktu saat sesi aktif, bukan ukuran kepedulian atau perhatian."
          ));
        }
      });
    } else {
      skipped.push("Kebiasaan Percakapan (membutuhkan minimal 10 pesan)");
    }

    // SLIDE 14 & 15: Unique Chat Personality (Teaser -> Spill)
    addTeaserSlide({
      id: "personality_teaser",
      theme: "theme-pink",
      kicker: "TEASER / KARAKTER ARSIP",
      sealLabel: "?",
      title: "Jika obrolan ini punya satu julukan khusus...",
      subtitle: "Berdasarkan jam aktif, ritme balas, panjang bubble, dan tawa — karakter apa yang paling cocok untuk arsip ini?",
      ctaLabel: "Spill Julukannya \u2193"
    });

    slides.push({
      id: "personality",
      theme: "theme-purple",
      kicker: nextRevealKicker("KARAKTER ARSIP"),
      title: "Gaya Unik Obrolan Ini",
      heroValue: report.playfulLabel.title,
      subtitle: report.playfulLabel.tagline,
      bodyBuilder: function (box) {
        var card = el("div", "mm-wrap-fact-box mm-m7-reveal mm-m4-focus");
        card.appendChild(el("div", "mm-wrap-fact-title", "Dasar Data:"));
        card.appendChild(el("div", "mm-wrap-fact-desc", report.playfulLabel.reason));
        box.appendChild(card);

        box.appendChild(el("p", "mm-wrap-caption", report.playfulLabel.disclaimer));
      }
    });

    // SLIDE 16: Unexpected Discoveries
    var discoveries = [];

    if (report.peaks.mostActiveDay && report.peaks.mostActiveDay.count >= 5) {
      discoveries.push({
        label: "Hari Paling Ramai",
        detail: fmtDate(report.peaks.mostActiveDay.dateKey) + " mencatat " +
          fmtNum(report.peaks.mostActiveDay.count) + " pesan dalam sehari.",
        msgId: report.peaks.mostActiveDay.firstMsgId
      });
    }

    if (suff.hasLongConversation && report.conversations.longestSession) {
      var ls = report.conversations.longestSession;
      discoveries.push({
        label: "Sesi Maraton Terpanjang",
        detail: fmtNum(ls.messageCount) + " pesan bersambung pada " + fmtDate(ls.dateKey) +
          " (sekitar " + fmtNum(ls.durationMinutes) + " menit).",
        msgId: ls.startMsgId
      });
    }

    if (report.averages.longestMessage && report.averages.longestMessage.charCount >= 80) {
      var lm = report.averages.longestMessage;
      discoveries.push({
        label: "Pesan Terpanjang di Arsip",
        detail: lm.sender + " menulis " + fmtNum(lm.charCount) + " karakter (" +
          fmtNum(lm.wordCount) + " kata) pada " + fmtDate(lm.dateKey) + ".",
        msgId: lm.msgId
      });
    }

    if (report.details && report.details.callWords && report.details.callWords.length > 0) {
      var cwTop = report.details.callWords[0];
      discoveries.push({
        label: "Panggilan Paling Sering",
        detail: "\"" + cwTop.word + "\" terucap " + fmtNum(cwTop.count) + " kali" +
          (cwTop.topSender ? (" (paling sering oleh " + cwTop.topSender + ").") : "."),
        msgId: cwTop.sampleMsgId
      });
    }

    if (suff.hasMultipleSenders && report.words.distinctiveBySender) {
      var distKeys = Object.keys(report.words.distinctiveBySender);
      var distParts = [];
      var distSampleId = -1;
      for (var dk = 0; dk < distKeys.length; dk++) {
        var pName = distKeys[dk];
        var wArr = report.words.distinctiveBySender[pName];
        if (wArr && wArr.length > 0) {
          distParts.push(pName + ": \"" + wArr[0].word + "\" (" + wArr[0].count + "x)");
          if (distSampleId === -1 && wArr[0].sampleMsgId >= 0) {
            distSampleId = wArr[0].sampleMsgId;
          }
        }
      }
      if (distParts.length > 0) {
        discoveries.push({
          label: "Kata Khas Masing-Masing",
          detail: distParts.join(" \u2022 "),
          msgId: distSampleId
        });
      }
    }

    if (discoveries.length > 0) {
      slides.push({
        id: "discoveries",
        theme: "theme-pink",
        kicker: nextRevealKicker("TEMUAN TAK TERDUGA"),
        title: "Fakta Menarik di Balik Arsip",
        heroValue: discoveries.length + " Temuan Nyata",
        heroCount: { target: discoveries.length, suffix: " Temuan Nyata" },
        subtitle: "Seluruh fakta berikut bisa langsung diverifikasi ke pesan aslinya",
        bodyBuilder: function (box) {
          var list = el("div", "mm-wrap-discovery-list");
          for (var i = 0; i < discoveries.length; i++) {
            var d = discoveries[i];
            var item = el("div", "mm-wrap-discovery-item mm-m2-item");
            setStaggerIndex(item, i);
            var textCol = el("div", "mm-wrap-discovery-text");
            textCol.appendChild(el("strong", "", d.label));
            textCol.appendChild(el("span", "", d.detail));
            item.appendChild(textCol);

            if (typeof d.msgId === "number" && d.msgId >= 0) {
              item.appendChild(createJumpBtn(d.msgId, "Lihat"));
            }
            list.appendChild(item);
          }
          box.appendChild(list);

          var endActions = el("div", "mm-wrap-inline-actions");
          var replayBtn = el("button", "mm-btn mm-wrap-cta-pill", "Putar Ulang dari Awal");
          replayBtn.type = "button";
          replayBtn.addEventListener("click", function () {
            MM.Wrapped.goTo(0);
          });
          endActions.appendChild(replayBtn);

          var backChatBtn = el("button", "mm-btn mm-wrap-glass-pill", "Kembali ke Chat Room");
          backChatBtn.type = "button";
          backChatBtn.addEventListener("click", function () {
            if (MM.UI && MM.UI.switchTab) MM.UI.switchTab("chat");
          });
          endActions.appendChild(backChatBtn);

          box.appendChild(endActions);
        }
      });
    } else {
      skipped.push("Temuan Tak Terduga (belum ada rekor menonjol di arsip singkat ini)");
    }

    return {
      slides: slides,
      skipped: skipped,
      revealCount: revealCounter
    };
  }

  function buildSlideCardElement(slide, idx, total, isOverview) {
    var isTeaserCard = Boolean(slide.isTeaser && !isOverview);
    var card = el(
      "article",
      "mm-wrap-card " + slide.theme +
      (isOverview ? " is-overview-card" : " is-deck-card") +
      (isTeaserCard ? " is-teaser-card" : "")
    );

    // Layer M5 + M6: Ambient Looping Orbs & Floating SVG Decor
    card.appendChild(createAmbientBgLayer(slide.theme));

    // Layer Konten (Bergerak dengan kecepatan parallax terpisah pada M1)
    var content = el("div", "mm-wrap-content");

    var topRow = el("div", "mm-wrap-card-top");
    topRow.appendChild(el("span", "mm-wrap-kicker", slide.kicker));
    topRow.appendChild(el("span", "mm-wrap-counter", (idx + 1) + " / " + total));
    content.appendChild(topRow);

    if (isTeaserCard) {
      var seal = el("div", "mm-wrap-mystery-seal mm-m4-focus");
      seal.setAttribute("aria-hidden", "true");
      seal.appendChild(el("span", "mm-wrap-mystery-mark", slide.heroValue || "?"));
      content.appendChild(seal);
    }

    content.appendChild(el("h2", "mm-wrap-title", slide.title));

    if (!isTeaserCard) {
      var heroEl = el("div", "mm-wrap-hero-val", slide.heroValue);
      content.appendChild(heroEl);
    }

    if (slide.subtitle || slide.subtitleParts) {
      var subEl = el("p", "mm-wrap-subtitle");
      appendSubtitleParts(subEl, slide.subtitleParts, slide.subtitle);
      content.appendChild(subEl);
    }

    var body = el("div", "mm-wrap-card-body");
    if (typeof slide.bodyBuilder === "function") {
      slide.bodyBuilder(body);
    }

    if (isTeaserCard) {
      var teaserActions = el("div", "mm-wrap-inline-actions mm-wrap-teaser-actions");
      var spillBtn = el("button", "mm-btn mm-wrap-cta-pill mm-wrap-spill-btn", slide.ctaLabel || "Spill Sekarang \u2193");
      spillBtn.type = "button";
      spillBtn.addEventListener("click", function () {
        MM.Wrapped.next();
      });
      teaserActions.appendChild(spillBtn);
      body.appendChild(teaserActions);
    }

    content.appendChild(body);
    card.appendChild(content);

    return card;
  }

  function runHeroCountUp(cardEl, slide) {
    cancelCountUp();
    if (!cardEl || !slide || !slide.heroCount || isLowPerfActive()) return;

    var target = slide.heroCount.target;
    if (typeof target !== "number" || target <= 1) return;

    var heroEl = cardEl.querySelector(".mm-wrap-hero-val");
    if (!heroEl) return;

    var suffix = slide.heroCount.suffix || "";
    var delayMs = 300;
    var durationMs = 820;
    var startedAt = Date.now() + delayMs;

    heroEl.textContent = "0" + suffix;

    function tick() {
      var now = Date.now();
      if (now < startedAt) {
        wrapState.rafCountId = global.requestAnimationFrame
          ? global.requestAnimationFrame(tick)
          : global.setTimeout(tick, 16);
        return;
      }

      var elapsed = now - startedAt;
      var t = Math.min(1, elapsed / durationMs);
      // Ease-out cubic selaras dengan kurva global
      var eased = 1 - Math.pow(1 - t, 3);
      var currentVal = Math.round(target * eased);
      heroEl.textContent = fmtNum(currentVal) + suffix;

      if (t < 1) {
        wrapState.rafCountId = global.requestAnimationFrame
          ? global.requestAnimationFrame(tick)
          : global.setTimeout(tick, 16);
      } else {
        heroEl.textContent = fmtNum(target) + suffix;
        wrapState.rafCountId = null;
      }
    }

    wrapState.rafCountId = global.requestAnimationFrame
      ? global.requestAnimationFrame(tick)
      : global.setTimeout(tick, 16);
  }

  function restartCssAnimation(node, runningClass, durationMs) {
    if (!node) return;
    node.classList.remove(runningClass);
    if (durationMs) {
      node.style.animationDuration = durationMs + "ms";
    }
    // Force reflow terkontrol khusus pada 1 node progress bar agar animasi reset presisi
    void node.offsetWidth;
    node.classList.add(runningClass);
  }

  function syncDeckChrome(animatePill) {
    var slides = wrapState.slides;
    var total = slides.length;
    var idx = wrapState.currentIndex;
    var slide = slides[idx];
    if (!slide) return;

    // 1. Update tema frame agar warna header pill & progress line menyatu
    if (wrapState.deckFrameEl) {
      wrapState.deckFrameEl.classList.remove("theme-purple", "theme-pink", "theme-cream", "theme-midnight");
      wrapState.deckFrameEl.classList.add(slide.theme);
    }

    var slideDur = getActiveSlideDurationMs();

    // 2. Update segmen progress atas (M8)
    for (var i = 0; i < wrapState.segBtnEls.length; i++) {
      var segBtn = wrapState.segBtnEls[i];
      var segFill = wrapState.segFillEls[i];
      segBtn.classList.remove("is-done", "is-current");
      if (segFill) {
        segFill.classList.remove("is-running");
        segFill.style.animationDuration = "";
      }

      if (i < idx) {
        segBtn.classList.add("is-done");
      } else if (i === idx) {
        segBtn.classList.add("is-current");
        if (segFill && !isLowPerfActive()) {
          restartCssAnimation(segFill, "is-running", slideDur);
        }
      }
    }

    // 3. Update progress line bawah (M8)
    if (wrapState.progressLineFillEl) {
      if (isLowPerfActive()) {
        wrapState.progressLineFillEl.classList.remove("is-running");
        wrapState.progressLineFillEl.style.transform = "scaleX(" + ((idx + 1) / total) + ")";
      } else {
        wrapState.progressLineFillEl.style.transform = "";
        restartCssAnimation(wrapState.progressLineFillEl, "is-running", slideDur);
      }
    }

    // 4. Morph header compact pill + equalizer (M9)
    if (wrapState.morphTextEl) {
      wrapState.morphTextEl.textContent = slide.title;
    }
    if (wrapState.morphCountEl) {
      wrapState.morphCountEl.textContent = (idx + 1) + " / " + total;
    }
    if (animatePill && wrapState.morphPillEl && !isLowPerfActive()) {
      restartCssAnimation(wrapState.morphPillEl, "is-morphing", 320);
    }

    // 5. Update kontrol bawah (M11)
    if (wrapState.prevBtnEl) {
      wrapState.prevBtnEl.disabled = idx <= 0;
    }
    if (wrapState.nextBtnEl) {
      wrapState.nextBtnEl.textContent = idx >= total - 1 ? "Ulangi \u21BB" : "Berikutnya \u2193";
    }
    updatePauseUI();
  }

  function updatePauseUI() {
    var paused = isEffectivelyPaused();
    if (wrapState.deckFrameEl) {
      if (paused) {
        wrapState.deckFrameEl.classList.add("is-paused");
      } else {
        wrapState.deckFrameEl.classList.remove("is-paused");
      }
    }
    if (wrapState.pauseBtnEl) {
      wrapState.pauseBtnEl.textContent = wrapState.isUserPaused ? "\u25B6" : "\u275A\u275A";
      wrapState.pauseBtnEl.setAttribute("aria-label", wrapState.isUserPaused ? "Lanjutkan putar otomatis" : "Jeda putar otomatis");
      wrapState.pauseBtnEl.title = wrapState.isUserPaused ? "Lanjutkan (Spasi)" : "Jeda (Spasi)";
    }
  }

  function startSlideAutoTimer(fullReset) {
    clearAutoTimer();
    if (fullReset) {
      wrapState.progressRemaining = getActiveSlideDurationMs();
    }

    // Tidak auto-advance saat Mode Hemat, mode Overview, atau sedang dijeda
    if (isLowPerfActive() || wrapState.viewMode !== "deck" || isEffectivelyPaused()) {
      updatePauseUI();
      return;
    }

    // Berhenti santun di slide terakhir agar user bisa membaca daftar temuan & CTA
    if (wrapState.currentIndex >= wrapState.slides.length - 1) {
      updatePauseUI();
      return;
    }

    wrapState.progressStartedAt = Date.now();
    updatePauseUI();

    wrapState.autoTimer = global.setTimeout(function () {
      wrapState.autoTimer = null;
      if (wrapState.viewMode === "deck" && !isEffectivelyPaused()) {
        MM.Wrapped.next();
      }
    }, Math.max(120, wrapState.progressRemaining));
  }

  function pauseAutoTimerInternal() {
    if (wrapState.autoTimer !== null) {
      var elapsed = Date.now() - wrapState.progressStartedAt;
      wrapState.progressRemaining = Math.max(150, wrapState.progressRemaining - elapsed);
      clearAutoTimer();
    }
    updatePauseUI();
  }

  function attachStageGestures(stage) {
    var interactiveSelector = "button, a, input, select, textarea";

    stage.addEventListener("touchstart", function (e) {
      if (!e.touches || e.touches.length !== 1) return;
      wrapState.touchStartX = e.touches[0].clientX;
      wrapState.touchStartY = e.touches[0].clientY;

      // Hold-to-pause saat jari menahan area non-tombol
      var target = e.target;
      if (!target || !target.closest || !target.closest(interactiveSelector)) {
        clearHoldTimer();
        wrapState.holdTimer = global.setTimeout(function () {
          wrapState.isHoldPaused = true;
          pauseAutoTimerInternal();
        }, 200);
      }
    }, { passive: true });

    stage.addEventListener("touchend", function (e) {
      clearHoldTimer();
      var wasHoldPaused = wrapState.isHoldPaused;
      if (wasHoldPaused) {
        wrapState.isHoldPaused = false;
        if (!isEffectivelyPaused()) {
          startSlideAutoTimer(false);
        } else {
          updatePauseUI();
        }
      }

      if (wrapState.touchStartX === null || !e.changedTouches || e.changedTouches.length !== 1) return;
      var dx = e.changedTouches[0].clientX - wrapState.touchStartX;
      var dy = e.changedTouches[0].clientY - wrapState.touchStartY;
      wrapState.touchStartX = null;
      wrapState.touchStartY = null;

      // Jika user hanya menahan layar untuk membaca, jangan langsung pindah slide
      if (wasHoldPaused && Math.abs(dx) < 35 && Math.abs(dy) < 40) return;

      // 1. Geser horizontal (tetap didukung penuh)
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) MM.Wrapped.next();
        else MM.Wrapped.prev();
        return;
      }

      // 2. Geser vertikal ala mobile story (selaras M1), menghormati scroll internal kartu
      if (Math.abs(dy) > 55 && Math.abs(dy) > Math.abs(dx)) {
        var card = wrapState.activeCardEl;
        var canScrollDown = false;
        var canScrollUp = false;
        if (card) {
          canScrollUp = card.scrollTop > 4;
          canScrollDown = (card.scrollTop + card.clientHeight) < (card.scrollHeight - 4);
        }
        if (dy < 0 && !canScrollDown) {
          MM.Wrapped.next();
        } else if (dy > 0 && !canScrollUp) {
          MM.Wrapped.prev();
        }
      }
    }, { passive: true });

    stage.addEventListener("touchcancel", function () {
      clearHoldTimer();
      if (wrapState.isHoldPaused) {
        wrapState.isHoldPaused = false;
        if (!isEffectivelyPaused()) {
          startSlideAutoTimer(false);
        } else {
          updatePauseUI();
        }
      }
      wrapState.touchStartX = null;
      wrapState.touchStartY = null;
    }, { passive: true });
  }

  MM.Wrapped = {
    implemented: true,

    prepare: function () {
      var report = MM.Stats && MM.Stats.getReport ? MM.Stats.getReport() : null;
      if (!report) {
        this.reset();
        return;
      }
      var built = buildWrappedSlides(report);
      wrapState.slides = built.slides;
      wrapState.skippedNotes = built.skipped;
      wrapState.currentIndex = 0;
      wrapState.viewMode = "deck";
      wrapState.isUserPaused = false;
      wrapState.isHoldPaused = false;
      wrapState.isTabPaused = false;
      wrapState.prepared = true;
    },

    render: function (container) {
      if (!container) return;
      wrapState.container = container;

      if (!wrapState.prepared) {
        this.prepare();
      }

      clearAutoTimer();
      clearTransitionTimer();
      clearHoldTimer();
      cancelCountUp();
      cleanupExitingCards();

      wrapState.deckFrameEl = null;
      wrapState.stageEl = null;
      wrapState.activeCardEl = null;
      wrapState.segFillEls = [];
      wrapState.segBtnEls = [];
      wrapState.morphPillEl = null;
      wrapState.morphTextEl = null;
      wrapState.morphCountEl = null;
      wrapState.progressLineFillEl = null;
      wrapState.prevBtnEl = null;
      wrapState.nextBtnEl = null;
      wrapState.pauseBtnEl = null;

      clearEl(container);

      if (wrapState.slides.length === 0) {
        var emptyCard = el("div", "mm-phase-card");
        emptyCard.appendChild(el("span", "mm-phase-tag", "Memory Wrapped"));
        emptyCard.appendChild(el("h2", "", "Data Belum Tersedia"));
        emptyCard.appendChild(el("p", "", "Unggah arsip .txt WhatsApp terlebih dahulu untuk membuat presentasi Memory Wrapped."));
        container.appendChild(emptyCard);
        return;
      }

      var shell = el("div", "mm-wrap-shell");

      var header = el("div", "mm-wrap-header");
      var titleGroup = el("div", "mm-wrap-header-info");
      titleGroup.appendChild(el("span", "mm-phase-tag", "MEMORY WRAPPED \u2022 REKAP ARSIP"));
      var revealCount = 0;
      for (var ri = 0; ri < wrapState.slides.length; ri++) {
        if (!wrapState.slides[ri].isTeaser) revealCount++;
      }
      titleGroup.appendChild(el("div", "mm-wrap-header-sub",
        revealCount + " rekap utama (" + wrapState.slides.length + " slide cerita dari arsipmu)"
      ));
      header.appendChild(titleGroup);

      var modeBtn = el(
        "button",
        "mm-btn mm-btn-ghost",
        wrapState.viewMode === "deck" ? "Lihat Semua Slide" : "Kembali ke Mode Slide"
      );
      modeBtn.type = "button";
      modeBtn.addEventListener("click", function () {
        MM.Wrapped.switchViewMode(wrapState.viewMode === "deck" ? "overview" : "deck");
      });
      header.appendChild(modeBtn);
      shell.appendChild(header);

      var viewHost = el("div", "mm-wrap-view-host mm-m7-swap-in");
      if (wrapState.viewMode === "deck") {
        this.renderDeckView(viewHost);
      } else {
        this.renderOverviewView(viewHost);
      }
      shell.appendChild(viewHost);

      if (wrapState.skippedNotes.length > 0) {
        var skipBox = el("div", "mm-wrap-skip-note");
        skipBox.appendChild(el(
          "strong",
          "",
          "Slide yang tidak ditampilkan karena data arsip belum mencukupi: "
        ));
        skipBox.appendChild(doc.createTextNode(wrapState.skippedNotes.join(" \u2022 ")));
        shell.appendChild(skipBox);
      }

      container.appendChild(shell);

      if (wrapState.viewMode === "deck") {
        syncDeckChrome(true);
        if (wrapState.activeCardEl) {
          runHeroCountUp(wrapState.activeCardEl, wrapState.slides[wrapState.currentIndex]);
        }
        startSlideAutoTimer(true);
      }
    },

    switchViewMode: function (targetMode) {
      if (wrapState.viewMode === targetMode) return;
      if (wrapState.modeSwapTimer) {
        global.clearTimeout(wrapState.modeSwapTimer);
        wrapState.modeSwapTimer = null;
      }

      var host = wrapState.container ? wrapState.container.querySelector(".mm-wrap-view-host") : null;
      if (host && !isLowPerfActive()) {
        // M7 Object Swap Exit sebelum mode baru muncul dari titik tengah
        clearAutoTimer();
        host.classList.remove("mm-m7-swap-in");
        host.classList.add("mm-m7-swap-out");
        wrapState.modeSwapTimer = global.setTimeout(function () {
          wrapState.modeSwapTimer = null;
          wrapState.viewMode = targetMode;
          MM.Wrapped.render(wrapState.container);
        }, 230);
      } else {
        wrapState.viewMode = targetMode;
        this.render(wrapState.container);
      }
    },

    renderDeckView: function (shell) {
      var slides = wrapState.slides;
      var total = slides.length;
      var idx = wrapState.currentIndex;

      // Story Frame terpadu: fixed header (M12/M9) + stage (M1) + progress line (M8) + kontrol (M11)
      var frame = el("div", "mm-wrap-deck-frame " + slides[idx].theme);
      wrapState.deckFrameEl = frame;

      // Fixed Top Bar di dalam frame (M12 + M8 + M9)
      var stageTop = el("div", "mm-wrap-stage-top");

      var segBar = el("div", "mm-wrap-segments");
      segBar.setAttribute("role", "tablist");
      segBar.setAttribute("aria-label", "Navigasi Slide Memory Wrapped");

      wrapState.segBtnEls = [];
      wrapState.segFillEls = [];

      for (var i = 0; i < total; i++) {
        var segBtn = el("button", "mm-wrap-seg");
        segBtn.type = "button";
        segBtn.setAttribute("aria-label", "Buka slide " + (i + 1) + ": " + slides[i].title);
        var segFill = el("span", "mm-wrap-seg-fill");
        segBtn.appendChild(segFill);

        (function (targetIdx) {
          segBtn.addEventListener("click", function () {
            MM.Wrapped.goTo(targetIdx);
          });
        })(i);

        segBar.appendChild(segBtn);
        wrapState.segBtnEls.push(segBtn);
        wrapState.segFillEls.push(segFill);
      }
      stageTop.appendChild(segBar);

      // M9 Compact Morphed Header Pill + Equalizer + Pause Button
      var topBarRow = el("div", "mm-wrap-top-row");

      var morphPill = el("div", "mm-wrap-morph-pill");
      morphPill.appendChild(createEqualizerEl());
      var morphText = el("span", "mm-wrap-morph-text", slides[idx].title);
      var morphCount = el("span", "mm-wrap-morph-count", (idx + 1) + " / " + total);
      morphPill.appendChild(morphText);
      morphPill.appendChild(morphCount);

      wrapState.morphPillEl = morphPill;
      wrapState.morphTextEl = morphText;
      wrapState.morphCountEl = morphCount;

      var pauseBtn = el("button", "mm-wrap-icon-btn mm-wrap-pause-btn", "\u275A\u275A");
      pauseBtn.type = "button";
      pauseBtn.addEventListener("click", function () {
        MM.Wrapped.togglePause();
      });
      wrapState.pauseBtnEl = pauseBtn;

      topBarRow.appendChild(morphPill);
      topBarRow.appendChild(pauseBtn);
      stageTop.appendChild(topBarRow);
      frame.appendChild(stageTop);

      // Persistent Stage Viewport untuk M1 Vertical Push + Parallax
      var stage = el("div", "mm-wrap-stage");
      wrapState.stageEl = stage;

      var cardEl = buildSlideCardElement(slides[idx], idx, total, false);
      cardEl.classList.add("is-initial");
      stage.appendChild(cardEl);
      wrapState.activeCardEl = cardEl;

      attachStageGestures(stage);
      frame.appendChild(stage);

      // M11 Late-Arriving Floating Controls di bagian bawah frame
      var controls = el("div", "mm-wrap-controls mm-m11-controls");

      var prevBtn = el("button", "mm-wrap-icon-btn mm-wrap-nav-circle", "\u2191");
      prevBtn.type = "button";
      prevBtn.title = "Slide sebelumnya (Panah Atas / Kiri)";
      prevBtn.setAttribute("aria-label", "Slide sebelumnya");
      prevBtn.disabled = idx <= 0;
      prevBtn.addEventListener("click", function () {
        MM.Wrapped.prev();
      });
      wrapState.prevBtnEl = prevBtn;

      var hint = el("span", "mm-wrap-hint", "Geser \u2195 atau tombol panah \u2022 Tahan untuk jeda");

      var nextBtn = el(
        "button",
        "mm-wrap-cta-pill mm-wrap-next-pill",
        idx >= total - 1 ? "Ulangi \u21BB" : "Berikutnya \u2193"
      );
      nextBtn.type = "button";
      nextBtn.addEventListener("click", function () {
        if (wrapState.currentIndex >= wrapState.slides.length - 1) {
          MM.Wrapped.goTo(0, "prev");
        } else {
          MM.Wrapped.next();
        }
      });
      wrapState.nextBtnEl = nextBtn;

      controls.appendChild(prevBtn);
      controls.appendChild(hint);
      controls.appendChild(nextBtn);
      frame.appendChild(controls);

      // M8 Bottom Linear Progress Line
      var progressLine = el("div", "mm-wrap-progress-line");
      progressLine.setAttribute("aria-hidden", "true");
      var progressFill = el("div", "mm-wrap-progress-line-fill");
      progressLine.appendChild(progressFill);
      wrapState.progressLineFillEl = progressFill;
      frame.appendChild(progressLine);

      shell.appendChild(frame);
    },

    renderOverviewView: function (shell) {
      var grid = el("div", "mm-wrap-overview-grid");
      var slides = wrapState.slides;
      var cardOrder = 0;
      for (var i = 0; i < slides.length; i++) {
        if (slides[i].isTeaser) continue;
        var card = buildSlideCardElement(slides[i], i, slides.length, true);
        card.classList.add("mm-m2-item");
        setStaggerIndex(card, cardOrder++);
        card.title = "Klik untuk membuka slide ini di Mode Slide";
        (function (targetIdx) {
          card.addEventListener("click", function (e) {
            if (e.target && e.target.closest && e.target.closest("button, a")) return;
            wrapState.currentIndex = targetIdx;
            MM.Wrapped.switchViewMode("deck");
          });
        })(i);
        grid.appendChild(card);
      }
      shell.appendChild(grid);
    },

    goTo: function (index, forcedDirection) {
      var total = wrapState.slides.length;
      if (index < 0 || index >= total) return;

      // Jika sedang di overview atau stage belum terpasang, render penuh ke deck
      if (wrapState.viewMode !== "deck" || !wrapState.stageEl) {
        wrapState.currentIndex = index;
        wrapState.viewMode = "deck";
        if (wrapState.container) {
          this.render(wrapState.container);
        }
        return;
      }

      if (index === wrapState.currentIndex && wrapState.activeCardEl) {
        return;
      }

      var direction = forcedDirection || (index > wrapState.currentIndex ? "next" : "prev");
      var oldCard = wrapState.activeCardEl;

      // Bersihkan transisi sebelumnya jika user menekan cepat berulang kali
      clearTransitionTimer();
      cleanupExitingCards();
      cancelCountUp();

      wrapState.currentIndex = index;
      var newSlide = wrapState.slides[index];
      var newCard = buildSlideCardElement(newSlide, index, total, false);

      var lowPerf = isLowPerfActive();
      var enterClass = lowPerf
        ? "is-entering-simple"
        : (direction === "next" ? "is-entering-up" : "is-entering-down");
      var exitClass = lowPerf
        ? "is-exiting-simple"
        : (direction === "next" ? "is-exiting-up" : "is-exiting-down");

      if (oldCard) {
        oldCard.classList.remove("is-initial", "is-entering-up", "is-entering-down", "is-entering-simple");
        oldCard.classList.add(exitClass);
        oldCard.setAttribute("aria-hidden", "true");
        wrapState.exitingCards.push(oldCard);
      }

      newCard.classList.add(enterClass);
      wrapState.stageEl.appendChild(newCard);
      wrapState.activeCardEl = newCard;

      // Re-trigger M11 late-arriving feel halus pada tombol deck tidak mengganggu klik
      syncDeckChrome(true);
      runHeroCountUp(newCard, newSlide);
      startSlideAutoTimer(true);

      if (MM.Mimi && MM.Mimi.implemented && typeof MM.Mimi.notify === "function") {
        MM.Mimi.notify("wrapped_slide_changed", {
          slideId: newSlide.id,
          index: index,
          total: total
        });
      }

      var cleanupDelay = lowPerf ? LOW_PERF_TRANSITION_MS : TRANSITION_DURATION_MS;
      wrapState.transitionTimer = global.setTimeout(function () {
        wrapState.transitionTimer = null;
        cleanupExitingCards();
      }, cleanupDelay);
    },

    next: function () {
      if (wrapState.currentIndex < wrapState.slides.length - 1) {
        this.goTo(wrapState.currentIndex + 1, "next");
      }
    },

    prev: function () {
      if (wrapState.currentIndex > 0) {
        this.goTo(wrapState.currentIndex - 1, "prev");
      }
    },

    pause: function () {
      wrapState.isTabPaused = true;
      pauseAutoTimerInternal();
    },

    resume: function () {
      wrapState.isTabPaused = false;
      if (wrapState.prepared && wrapState.viewMode === "deck" && !isEffectivelyPaused()) {
        startSlideAutoTimer(false);
      } else {
        updatePauseUI();
      }
    },

    togglePause: function () {
      wrapState.isUserPaused = !wrapState.isUserPaused;
      if (wrapState.isUserPaused) {
        pauseAutoTimerInternal();
      } else {
        startSlideAutoTimer(false);
      }
    },

    syncPerfMode: function () {
      if (!wrapState.prepared || wrapState.viewMode !== "deck" || !wrapState.deckFrameEl) return;
      if (isLowPerfActive()) {
        clearAutoTimer();
        cancelCountUp();
        syncDeckChrome(false);
      } else {
        syncDeckChrome(false);
        startSlideAutoTimer(true);
      }
    },

    handleKey: function (key) {
      if (!wrapState.prepared || wrapState.viewMode !== "deck") return;
      if (key === "ArrowRight" || key === "ArrowDown") {
        this.next();
      } else if (key === "ArrowLeft" || key === "ArrowUp") {
        this.prev();
      } else if (key === " " || key === "Spacebar") {
        this.togglePause();
      }
    },

    reset: function () {
      clearAutoTimer();
      clearTransitionTimer();
      clearHoldTimer();
      cancelCountUp();
      if (wrapState.modeSwapTimer) {
        global.clearTimeout(wrapState.modeSwapTimer);
        wrapState.modeSwapTimer = null;
      }
      cleanupExitingCards();

      wrapState.slides = [];
      wrapState.skippedNotes = [];
      wrapState.currentIndex = 0;
      wrapState.viewMode = "deck";
      wrapState.prepared = false;
      wrapState.isUserPaused = false;
      wrapState.isHoldPaused = false;
      wrapState.isTabPaused = false;
      wrapState.deckFrameEl = null;
      wrapState.stageEl = null;
      wrapState.activeCardEl = null;
      wrapState.segFillEls = [];
      wrapState.segBtnEls = [];
      wrapState.morphPillEl = null;
      wrapState.morphTextEl = null;
      wrapState.morphCountEl = null;
      wrapState.progressLineFillEl = null;
      wrapState.prevBtnEl = null;
      wrapState.nextBtnEl = null;
      wrapState.pauseBtnEl = null;

      if (wrapState.container) {
        clearEl(wrapState.container);
      }
    }
  };

  /* ------------------------------------------------------------------------
     MODUL 9: MEMORY ADVENTURE SYSTEM (MM.Adventure) - Phase 5
     4 Zona Eksplorasi: The Beginning, The Funny Corner, Midnight Zone,
     dan The Little Details (100% berbasis MM.Stats & MM.Database)
     ------------------------------------------------------------------------ */

  var ADV_ZONES = [
    {
      id: "beginning",
      num: "01",
      title: "The Beginning",
      subtitle: "Jejak pesan pertama & tanggal lahirnya arsip ini",
      theme: "theme-purple",
      icon: "envelope"
    },
    {
      id: "funny",
      num: "02",
      title: "The Funny Corner",
      subtitle: "Ekspresi tawa & momen pemancing tawa berbasis bukti",
      theme: "theme-pink",
      icon: "smile"
    },
    {
      id: "midnight",
      num: "03",
      title: "Midnight Zone",
      subtitle: "Aktivitas percakapan larut malam (22:00 - 04:59)",
      theme: "theme-midnight",
      icon: "moon"
    },
    {
      id: "details",
      num: "04",
      title: "The Little Details",
      subtitle: "Kata unik, panggilan, dan kebiasaan kecil komunikasi",
      theme: "theme-cream",
      icon: "magnifier"
    }
  ];

  var MIDNIGHT_HOURS = [22, 23, 0, 1, 2, 3, 4];

  var advState = {
    prepared: false,
    container: null,
    activeView: "map",
    exploredZones: {},
    unlockedRewards: {},
    funnyCursor: 0,
    midnightCursor: 0
  };

  function getAdvZoneMeta(zoneId) {
    for (var i = 0; i < ADV_ZONES.length; i++) {
      if (ADV_ZONES[i].id === zoneId) return ADV_ZONES[i];
    }
    return ADV_ZONES[0];
  }

  function createZoneSvgIcon(kind, size) {
    var s = size || 28;
    var svg = svgEl("svg", {
      viewBox: "0 0 36 36",
      width: String(s),
      height: String(s),
      fill: "none"
    });

    if (kind === "envelope") {
      svg.appendChild(svgEl("rect", {
        x: "4", y: "8", width: "28", height: "20", rx: "4",
        stroke: "currentColor", "stroke-width": "2.2"
      }));
      svg.appendChild(svgEl("path", {
        d: "M5.5 10.5L18 20L30.5 10.5",
        stroke: "currentColor", "stroke-width": "2.2", "stroke-linecap": "round", "stroke-linejoin": "round"
      }));
    } else if (kind === "smile") {
      svg.appendChild(svgEl("circle", {
        cx: "18", cy: "18", r: "13",
        stroke: "currentColor", "stroke-width": "2.2"
      }));
      svg.appendChild(svgEl("circle", { cx: "13.5", cy: "14.5", r: "1.6", fill: "currentColor" }));
      svg.appendChild(svgEl("circle", { cx: "22.5", cy: "14.5", r: "1.6", fill: "currentColor" }));
      svg.appendChild(svgEl("path", {
        d: "M12.5 20.5C13.8 23.2 15.8 24.5 18 24.5C20.2 24.5 22.2 23.2 23.5 20.5",
        stroke: "currentColor", "stroke-width": "2.2", "stroke-linecap": "round"
      }));
    } else if (kind === "moon") {
      svg.appendChild(svgEl("path", {
        d: "M24.8 22.8A10.2 10.2 0 0 1 13.2 11.2a9.8 9.8 0 0 1 1.2-4.6A11.4 11.4 0 1 0 29.4 21.6a9.8 9.8 0 0 1-4.6 1.2Z",
        stroke: "currentColor", "stroke-width": "2.2", "stroke-linejoin": "round"
      }));
      svg.appendChild(svgEl("path", {
        d: "M25 8L26.1 10.9L29 12L26.1 13.1L25 16L23.9 13.1L21 12L23.9 10.9L25 8Z",
        fill: "currentColor"
      }));
    } else if (kind === "cassette") {
      svg.appendChild(svgEl("rect", {
        x: "4", y: "9", width: "28", height: "18", rx: "3.5",
        stroke: "currentColor", "stroke-width": "2.2"
      }));
      svg.appendChild(svgEl("circle", { cx: "12.5", cy: "17.5", r: "3", stroke: "currentColor", "stroke-width": "2" }));
      svg.appendChild(svgEl("circle", { cx: "23.5", cy: "17.5", r: "3", stroke: "currentColor", "stroke-width": "2" }));
      svg.appendChild(svgEl("path", { d: "M12.5 20.5H23.5", stroke: "currentColor", "stroke-width": "2" }));
    } else if (kind === "ticket") {
      svg.appendChild(svgEl("path", {
        d: "M5 11.5C5 10.1 6.1 9 7.5 9H28.5C29.9 9 31 10.1 31 11.5V15A3 3 0 0 0 31 21V24.5C31 25.9 29.9 27 28.5 27H7.5C6.1 27 5 25.9 5 24.5V21A3 3 0 0 0 5 15V11.5Z",
        stroke: "currentColor", "stroke-width": "2.2", "stroke-linejoin": "round"
      }));
      svg.appendChild(svgEl("path", {
        d: "M14 13V23",
        stroke: "currentColor", "stroke-width": "1.8", "stroke-dasharray": "2.5 2.5"
      }));
    } else if (kind === "badge") {
      svg.appendChild(svgEl("circle", {
        cx: "18", cy: "15", r: "8.5",
        stroke: "currentColor", "stroke-width": "2.2"
      }));
      svg.appendChild(svgEl("path", {
        d: "M13.5 22.5L11.5 30L18 26.8L24.5 30L22.5 22.5",
        stroke: "currentColor", "stroke-width": "2.2", "stroke-linejoin": "round"
      }));
      svg.appendChild(svgEl("path", {
        d: "M18 10.8L19.4 13.7L22.6 14.1L20.3 16.3L20.9 19.5L18 18L15.1 19.5L15.7 16.3L13.4 14.1L16.6 13.7L18 10.8Z",
        fill: "currentColor"
      }));
    } else {
      svg.appendChild(svgEl("circle", {
        cx: "16", cy: "16", r: "9",
        stroke: "currentColor", "stroke-width": "2.2"
      }));
      svg.appendChild(svgEl("path", {
        d: "M22.8 22.8L30 30",
        stroke: "currentColor", "stroke-width": "2.5", "stroke-linecap": "round"
      }));
    }

    return svg;
  }

  function buildFunnyEvidenceList(report) {
    var list = [];
    var seen = {};
    var cands = (report.conversations && report.conversations.funnyCandidates) || [];

    for (var i = 0; i < cands.length; i++) {
      var c = cands[i];
      if (!seen[c.msgId]) {
        var msg = MM.Database.getById(c.msgId);
        if (msg) {
          seen[c.msgId] = true;
          list.push({
            msg: msg,
            reason: c.reason,
            laughHits: c.laughHits || 1,
            isTrigger: c.reason && c.reason.indexOf("Memicu respons tawa") !== -1
          });
        }
      }
    }

    if (list.length === 0 && report.laughStats && report.laughStats.sampleMsgIds) {
      var samples = report.laughStats.sampleMsgIds;
      for (var j = 0; j < samples.length; j++) {
        var sId = samples[j];
        if (!seen[sId]) {
          var sMsg = MM.Database.getById(sId);
          if (sMsg) {
            seen[sId] = true;
            list.push({
              msg: sMsg,
              reason: "Memuat ekspresi tawa yang terdeteksi di arsip",
              laughHits: 1,
              isTrigger: false
            });
          }
        }
      }
    }

    return list;
  }

  function buildZoneRewardDescriptor(zoneId, report) {
    if (zoneId === "beginning") {
      var firstId = report.timeline.firstUserMsgId >= 0 ? report.timeline.firstUserMsgId : 0;
      var firstMsg = MM.Database.getById(firstId);
      if (!firstMsg) {
        return {
          id: "adv_beginning",
          zoneId: "beginning",
          available: false,
          reason: "Tidak ditemukan pesan pembuka yang valid di arsip ini."
        };
      }
      var previewBody = firstMsg.text
        ? truncateText(firstMsg.text, 130)
        : (firstMsg.attachmentName ? "[Lampiran] " + firstMsg.attachmentName : "(pesan media)");
      return {
        id: "adv_beginning",
        zoneId: "beginning",
        available: true,
        kind: "envelope",
        kindLabel: "Memory Envelope",
        title: "Surat Pembuka Arsip",
        subtitle: fmtDate(firstMsg.dateKey, firstMsg.dayOfWeek) + " \u2022 " + firstMsg.timeLabel,
        sender: firstMsg.sender || "Pesan Sistem",
        quote: "\"" + previewBody + "\"",
        msgId: firstMsg.id
      };
    }

    if (zoneId === "funny") {
      var funnyList = buildFunnyEvidenceList(report);
      if (funnyList.length === 0) {
        return {
          id: "adv_funny",
          zoneId: "funny",
          available: false,
          reason: "Belum ada cukup ekspresi tawa (seperti wkwk, haha, atau emoji tawa) untuk menghasilkan Memory Ticket."
        };
      }
      var topF = funnyList[0];
      return {
        id: "adv_funny",
        zoneId: "funny",
        available: true,
        kind: "ticket",
        kindLabel: "Memory Ticket",
        title: "Tiket Pojok Tawa",
        subtitle: fmtNum(report.laughStats.totalMessagesWithLaugh) + " pesan bertanda tawa (" + report.laughStats.laughMessagePct + "%)",
        sender: topF.msg.sender || "Arsip",
        quote: "\"" + truncateText(topF.msg.text || "(pesan)", 120) + "\"",
        msgId: topF.msg.id
      };
    }

    if (zoneId === "midnight") {
      if (!report.midnight || report.midnight.totalCount <= 0) {
        return {
          id: "adv_midnight",
          zoneId: "midnight",
          available: false,
          reason: "Arsip ini memiliki 0 pesan pada jam 22:00 - 04:59, sehingga Memory Cassette malam tidak dibuat."
        };
      }
      var nightMsg = report.midnight.latestNightMsgId >= 0
        ? MM.Database.getById(report.midnight.latestNightMsgId)
        : null;
      return {
        id: "adv_midnight",
        zoneId: "midnight",
        available: true,
        kind: "cassette",
        kindLabel: "Memory Cassette",
        title: "Kaset Obrolan Tengah Malam",
        subtitle: fmtNum(report.midnight.totalCount) + " pesan malam (" + report.midnight.sharePct + "%)",
        sender: report.midnight.topSender || (nightMsg && nightMsg.sender ? nightMsg.sender : "Zona Malam"),
        quote: nightMsg
          ? ("Catatan paling larut " + nightMsg.timeLabel + ": \"" + truncateText(nightMsg.text, 110) + "\"")
          : (fmtNum(report.midnight.totalCount) + " pesan terekam antara pukul 22:00 - 04:59."),
        msgId: nightMsg ? nightMsg.id : -1
      };
    }

    // zoneId === "details"
    var callWords = (report.details && report.details.callWords) || [];
    var topWords = (report.words && report.words.topWords) || [];
    var busiestDay = report.peaks ? report.peaks.mostActiveDay : null;
    var hasDetailData = callWords.length > 0 || topWords.length > 0 || Boolean(busiestDay);

    if (!hasDetailData || report.totals.userMessages < 3) {
      return {
        id: "adv_details",
        zoneId: "details",
        available: false,
        reason: "Jumlah pesan belum cukup untuk merangkum kebiasaan detail arsip."
      };
    }

    var factSummary = "";
    var targetMsgId = -1;
    if (callWords.length > 0) {
      factSummary = "Panggilan \"" + callWords[0].word + "\" muncul " + fmtNum(callWords[0].count) + " kali.";
      targetMsgId = callWords[0].sampleMsgId;
    } else if (topWords.length > 0) {
      factSummary = "Kata andalan \"" + topWords[0].word + "\" tercatat " + fmtNum(topWords[0].count) + " kali.";
      targetMsgId = topWords[0].sampleMsgId;
    } else if (busiestDay) {
      factSummary = "Hari tersibuk: " + fmtDate(busiestDay.dateKey) + " (" + fmtNum(busiestDay.count) + " pesan).";
      targetMsgId = busiestDay.firstMsgId;
    }

    return {
      id: "adv_details",
      zoneId: "details",
      available: true,
      kind: "badge",
      kindLabel: "Detective Badge",
      title: "Penjelajah Detail Kecil",
      subtitle: fmtNum(report.timeline.activeDaysCount) + " hari aktif \u2022 " + fmtNum(report.totals.totalWords) + " kata",
      sender: report.participants.length > 0 ? report.participants[0].name : "Arsip",
      quote: factSummary,
      msgId: targetMsgId
    };
  }

  function buildZonePreviewText(zoneId, report) {
    if (zoneId === "beginning") {
      if (report.timeline.startDateKey) {
        return "Mulai " + fmtDate(report.timeline.startDateKey) + " (" + fmtNum(report.timeline.spanDays) + " hari rentang)";
      }
      return fmtNum(MM.Database.getCount()) + " entri ditemukan di arsip";
    }
    if (zoneId === "funny") {
      var candCount = report.conversations && report.conversations.funnyCandidates
        ? report.conversations.funnyCandidates.length
        : 0;
      if (report.laughStats.totalMessagesWithLaugh > 0) {
        return fmtNum(report.laughStats.totalMessagesWithLaugh) + " pesan tawa \u2022 " + candCount + " kandidat momen";
      }
      return "Belum ada pola tawa yang terdeteksi";
    }
    if (zoneId === "midnight") {
      if (report.midnight.totalCount > 0) {
        return fmtNum(report.midnight.totalCount) + " pesan larut malam (" + report.midnight.sharePct + "%)";
      }
      return "0 pesan pada jam 22:00 - 04:59";
    }
    var callCount = (report.details && report.details.callWords) ? report.details.callWords.length : 0;
    var wordCount = (report.words && report.words.topWords) ? report.words.topWords.length : 0;
    return callCount + " panggilan terdeteksi \u2022 " + wordCount + " kata populer";
  }

  function buildAdvMessageCard(msg, badgeLabel, highlightLabel) {
    var box = el("div", "mm-adv-msg-card" + (highlightLabel ? " is-highlighted" : ""));
    var head = el("div", "mm-adv-msg-head");

    var who = el("strong", "mm-adv-msg-sender", msg.sender || "Sistem WhatsApp");
    head.appendChild(who);

    var whenText = (msg.dateKey && msg.dateKey !== "0000-00-00" ? fmtDate(msg.dateKey) + " \u2022 " : "") + (msg.timeLabel || "");
    head.appendChild(el("span", "mm-adv-msg-time", whenText));
    box.appendChild(head);

    if (badgeLabel) {
      box.appendChild(el("div", "mm-adv-evidence-pill", badgeLabel));
    }

    var displayBody = "";
    if (msg.type === "media") {
      displayBody = "[Media] " + msg.text;
    } else if (msg.type === "deleted") {
      displayBody = "[Pesan dihapus] " + msg.text;
    } else if (msg.type === "attachment" && msg.attachmentName) {
      displayBody = "[Lampiran: " + msg.attachmentName + "]" + (msg.text ? " " + msg.text : "");
    } else {
      displayBody = msg.text || "(pesan kosong)";
    }

    box.appendChild(el("div", "mm-adv-msg-body", truncateText(displayBody, 240)));

    var foot = el("div", "mm-adv-msg-foot");
    foot.appendChild(createJumpBtn(msg.id, "Buka di Chat Room"));
    box.appendChild(foot);

    return box;
  }

  function buildAdvStatGrid(items) {
    var grid = el("div", "mm-adv-stat-grid");
    for (var i = 0; i < items.length; i++) {
      var cell = el("div", "mm-adv-stat-box");
      cell.appendChild(el("span", "mm-adv-stat-label", items[i].label));
      cell.appendChild(el("strong", "mm-adv-stat-val", items[i].value));
      grid.appendChild(cell);
    }
    return grid;
  }

  function renderZoneBeginning(host, report) {
    var firstId = report.timeline.firstUserMsgId >= 0 ? report.timeline.firstUserMsgId : 0;
    var firstMsg = MM.Database.getById(firstId);
    var totalCount = MM.Database.getCount();

    if (!firstMsg) {
      host.appendChild(el("div", "mm-adv-empty-box", "Arsip tidak memiliki pesan yang dapat ditampilkan."));
      return;
    }

    host.appendChild(buildAdvStatGrid([
      { label: "Tanggal Mulai", value: fmtDate(firstMsg.dateKey, firstMsg.dayOfWeek) },
      { label: "Waktu Pertama", value: firstMsg.timeLabel || "-" },
      { label: "Pengirim Pembuka", value: firstMsg.sender || "Sistem" },
      { label: "Rentang Arsip", value: report.timeline.spanDays > 0 ? (fmtNum(report.timeline.spanDays) + " hari") : "-" }
    ]));

    var sec1 = el("div", "mm-adv-section");
    sec1.appendChild(el("h3", "mm-adv-sec-title", "Pesan Pertama di Arsip"));
    sec1.appendChild(buildAdvMessageCard(
      firstMsg,
      report.timeline.firstUserMsgId >= 0 ? "Titik Awal Percakapan" : "Entri Sistem Awal",
      true
    ));
    host.appendChild(sec1);

    // Cuplikan 3 pesan lanjutan tepat setelah pesan pertama
    var followUps = [];
    for (var offset = 1; offset <= 3 && (firstId + offset) < totalCount; offset++) {
      var nextM = MM.Database.getById(firstId + offset);
      if (nextM) followUps.push(nextM);
    }

    if (followUps.length > 0) {
      var sec2 = el("div", "mm-adv-section");
      sec2.appendChild(el("h3", "mm-adv-sec-title", "Kelanjutan Obrolan Pembuka"));
      var thread = el("div", "mm-adv-thread");
      for (var i = 0; i < followUps.length; i++) {
        thread.appendChild(buildAdvMessageCard(followUps[i], null, false));
      }
      sec2.appendChild(thread);
      host.appendChild(sec2);
    }
  }

  function renderZoneFunny(host, report) {
    var laughStats = report.laughStats;
    var topCat = (laughStats.categories && laughStats.categories.length > 0)
      ? laughStats.categories[0].label
      : "-";

    var statsItems = [
      { label: "Pesan Mengandung Tawa", value: fmtNum(laughStats.totalMessagesWithLaugh) },
      { label: "Porsi dari Pesan Teks", value: laughStats.laughMessagePct + "%" },
      { label: "Ekspresi Tawa Dominan", value: topCat }
    ];
    if (report.sufficiency.hasMultipleSenders && laughStats.topSender) {
      statsItems.push({ label: "Paling Sering Tertawa", value: laughStats.topSender + " (" + fmtNum(laughStats.topSenderCount) + "x)" });
    }
    host.appendChild(buildAdvStatGrid(statsItems));

    if (laughStats.categories && laughStats.categories.length > 0) {
      var catSec = el("div", "mm-adv-section");
      catSec.appendChild(el("h3", "mm-adv-sec-title", "Variasi Gaya Tawa Terdeteksi"));
      var catWrap = el("div", "mm-adv-pill-list");
      for (var c = 0; c < laughStats.categories.length; c++) {
        var cat = laughStats.categories[c];
        catWrap.appendChild(el("span", "mm-adv-stat-pill", cat.label + " (" + fmtNum(cat.count) + "x)"));
      }
      catSec.appendChild(catWrap);
      host.appendChild(catSec);
    }

    var evidenceList = buildFunnyEvidenceList(report);
    var evSec = el("div", "mm-adv-section");
    evSec.appendChild(el("h3", "mm-adv-sec-title", "Bukti Momen & Respons Tawa"));

    if (evidenceList.length === 0) {
      evSec.appendChild(el(
        "div",
        "mm-adv-empty-box",
        "Belum ditemukan ekspresi tawa (seperti wkwk, haha, hehe, lol, atau emoji tawa) yang cukup di arsip ini. Zona ini tidak menebak momen lucu tanpa dasar data."
      ));
      host.appendChild(evSec);
      return;
    }

    if (advState.funnyCursor >= evidenceList.length) advState.funnyCursor = 0;
    if (advState.funnyCursor < 0) advState.funnyCursor = 0;

    var browserWrap = el("div", "mm-adv-browser");
    var navRow = el("div", "mm-adv-browser-nav");
    var prevBtn = el("button", "mm-btn mm-btn-ghost mm-adv-sm-btn", "\u2190 Sebelumnya");
    prevBtn.type = "button";
    var counterEl = el("span", "mm-adv-browser-count", "");
    var nextBtn = el("button", "mm-btn mm-btn-ghost mm-adv-sm-btn", "Berikutnya \u2192");
    nextBtn.type = "button";

    navRow.appendChild(prevBtn);
    navRow.appendChild(counterEl);
    navRow.appendChild(nextBtn);
    browserWrap.appendChild(navRow);

    var stage = el("div", "mm-adv-browser-stage");
    browserWrap.appendChild(stage);

    function renderCurrentEvidence() {
      clearEl(stage);
      var item = evidenceList[advState.funnyCursor];
      counterEl.textContent = "Bukti " + (advState.funnyCursor + 1) + " dari " + evidenceList.length;
      prevBtn.disabled = evidenceList.length <= 1;
      nextBtn.disabled = evidenceList.length <= 1;

      stage.appendChild(buildAdvMessageCard(item.msg, item.reason, true));

      // Tampilkan pesan balasan tawa jika item adalah pemicu tawa
      if (item.isTrigger) {
        var totalDb = MM.Database.getCount();
        for (var k = 1; k <= 2 && (item.msg.id + k) < totalDb; k++) {
          var replyMsg = MM.Database.getById(item.msg.id + k);
          if (replyMsg && replyMsg.type !== "system" && replyMsg.sender !== item.msg.sender) {
            stage.appendChild(buildAdvMessageCard(replyMsg, "Balasan tawa langsung", false));
            break;
          }
        }
      }
    }

    prevBtn.addEventListener("click", function () {
      advState.funnyCursor = (advState.funnyCursor - 1 + evidenceList.length) % evidenceList.length;
      renderCurrentEvidence();
      if (MM.Mimi && MM.Mimi.implemented && typeof MM.Mimi.reactToMessage === "function") {
        MM.Mimi.reactToMessage(evidenceList[advState.funnyCursor].msg, "funny_view");
      }
    });

    nextBtn.addEventListener("click", function () {
      advState.funnyCursor = (advState.funnyCursor + 1) % evidenceList.length;
      renderCurrentEvidence();
      if (MM.Mimi && MM.Mimi.implemented && typeof MM.Mimi.reactToMessage === "function") {
        MM.Mimi.reactToMessage(evidenceList[advState.funnyCursor].msg, "funny_view");
      }
    });

    renderCurrentEvidence();
    evSec.appendChild(browserWrap);
    host.appendChild(evSec);
  }

  function renderZoneMidnight(host, report) {
    var mn = report.midnight;

    if (!mn || mn.totalCount <= 0) {
      host.appendChild(buildAdvStatGrid([
        { label: "Pesan Jam Malam", value: "0" },
        { label: "Rentang Waktu", value: "22:00 - 04:59" }
      ]));
      host.appendChild(el(
        "div",
        "mm-adv-empty-box",
        "Tidak ada pesan yang tercatat antara pukul 22:00 hingga 04:59 di arsip ini. Seluruh percakapan berlangsung pada pukul 05:00 - 21:59."
      ));
      return;
    }

    var hourly = (report.distributions && report.distributions.hourly) || [];
    var peakNightHour = 22;
    var peakNightVal = -1;
    var maxNightVal = 1;
    for (var i = 0; i < MIDNIGHT_HOURS.length; i++) {
      var h = MIDNIGHT_HOURS[i];
      var cnt = hourly[h] || 0;
      if (cnt > peakNightVal) {
        peakNightVal = cnt;
        peakNightHour = h;
      }
      if (cnt > maxNightVal) {
        maxNightVal = cnt;
      }
    }

    var statList = [
      { label: "Total Pesan Malam", value: fmtNum(mn.totalCount) },
      { label: "Porsi dari Arsip", value: mn.sharePct + "%" },
      { label: "Jam Malam Teramai", value: fmtHourRange(peakNightHour) }
    ];
    if (report.sufficiency.hasMultipleSenders && mn.topSender) {
      statList.push({ label: "Penjaga Malam Utama", value: mn.topSender + " (" + fmtNum(mn.topSenderCount) + ")" });
    }
    host.appendChild(buildAdvStatGrid(statList));

    // Grafik 7 Jam Malam (22:00 - 04:59)
    var chartSec = el("div", "mm-adv-section");
    chartSec.appendChild(el("h3", "mm-adv-sec-title", "Distribusi Jam Malam (22:00 - 04:59)"));
    var chart = el("div", "mm-adv-night-chart");
    for (var ci = 0; ci < MIDNIGHT_HOURS.length; ci++) {
      var hr = MIDNIGHT_HOURS[ci];
      var val = hourly[hr] || 0;
      var pct = val > 0 ? Math.max(10, Math.round((val / maxNightVal) * 100)) : 0;

      var col = el("div", "mm-adv-night-col" + (hr === peakNightHour && val > 0 ? " is-peak" : ""));
      col.appendChild(el("span", "mm-adv-night-val", fmtNum(val)));

      var track = el("div", "mm-adv-night-track");
      var fill = el("div", "mm-adv-night-fill");
      fill.style.height = pct + "%";
      track.appendChild(fill);
      col.appendChild(track);

      col.appendChild(el("span", "mm-adv-night-lbl", (hr < 10 ? "0" + hr : String(hr)) + ":00"));
      chart.appendChild(col);
    }
    chartSec.appendChild(chart);
    host.appendChild(chartSec);

    // Pesan paling larut
    if (mn.latestNightMsgId >= 0) {
      var latestMsg = MM.Database.getById(mn.latestNightMsgId);
      if (latestMsg) {
        var lateSec = el("div", "mm-adv-section");
        lateSec.appendChild(el("h3", "mm-adv-sec-title", "Catatan Paling Larut"));
        lateSec.appendChild(buildAdvMessageCard(latestMsg, "Rekor Jam Paling Larut (" + latestMsg.timeLabel + ")", true));
        host.appendChild(lateSec);
      }
    }

    // Sampel percakapan malam
    var samples = mn.sampleMsgIds || [];
    if (samples.length > 0) {
      if (advState.midnightCursor >= samples.length) advState.midnightCursor = 0;
      var sampSec = el("div", "mm-adv-section");
      sampSec.appendChild(el("h3", "mm-adv-sec-title", "Jelajahi Sampel Obrolan Malam"));

      var browser = el("div", "mm-adv-browser");
      var nav = el("div", "mm-adv-browser-nav");
      var prevB = el("button", "mm-btn mm-btn-ghost mm-adv-sm-btn", "\u2190 Sebelumnya");
      prevB.type = "button";
      var countSpan = el("span", "mm-adv-browser-count", "");
      var nextB = el("button", "mm-btn mm-btn-ghost mm-adv-sm-btn", "Berikutnya \u2192");
      nextB.type = "button";

      nav.appendChild(prevB);
      nav.appendChild(countSpan);
      nav.appendChild(nextB);
      browser.appendChild(nav);

      var sStage = el("div", "mm-adv-browser-stage");
      browser.appendChild(sStage);

      function renderNightSample() {
        clearEl(sStage);
        var sMsg = MM.Database.getById(samples[advState.midnightCursor]);
        countSpan.textContent = "Sampel " + (advState.midnightCursor + 1) + " dari " + samples.length;
        prevB.disabled = samples.length <= 1;
        nextB.disabled = samples.length <= 1;
        if (sMsg) {
          sStage.appendChild(buildAdvMessageCard(sMsg, "Arsip Jam " + sMsg.timeLabel, false));
        }
      }

      prevB.addEventListener("click", function () {
        advState.midnightCursor = (advState.midnightCursor - 1 + samples.length) % samples.length;
        renderNightSample();
        var sMsg = MM.Database.getById(samples[advState.midnightCursor]);
        if (sMsg && MM.Mimi && MM.Mimi.implemented && typeof MM.Mimi.reactToMessage === "function") {
          MM.Mimi.reactToMessage(sMsg, "midnight_view");
        }
      });
      nextB.addEventListener("click", function () {
        advState.midnightCursor = (advState.midnightCursor + 1) % samples.length;
        renderNightSample();
        var sMsg = MM.Database.getById(samples[advState.midnightCursor]);
        if (sMsg && MM.Mimi && MM.Mimi.implemented && typeof MM.Mimi.reactToMessage === "function") {
          MM.Mimi.reactToMessage(sMsg, "midnight_view");
        }
      });

      renderNightSample();
      sampSec.appendChild(browser);
      host.appendChild(sampSec);
    }
  }

  function renderZoneDetails(host, report) {
    var details = report.details || { callWords: [], questionMsgCount: 0, questionSharePct: 0, exclamationMsgCount: 0, exclamationSharePct: 0 };

    // 1. Panggilan & Sapaan
    var callSec = el("div", "mm-adv-section");
    callSec.appendChild(el("h3", "mm-adv-sec-title", "Panggilan & Sapaan Terdeteksi"));
    if (details.callWords && details.callWords.length > 0) {
      var callList = el("div", "mm-adv-detail-list");
      for (var i = 0; i < details.callWords.length; i++) {
        var cw = details.callWords[i];
        var row = el("div", "mm-adv-detail-row");
        var info = el("div", "mm-adv-detail-info");
        info.appendChild(el("strong", "", "\"" + cw.word + "\" (" + fmtNum(cw.count) + "x)"));
        if (report.sufficiency.hasMultipleSenders && cw.topSender) {
          info.appendChild(el("span", "", "Paling sering dipakai oleh " + cw.topSender));
        }
        row.appendChild(info);
        if (cw.sampleMsgId >= 0) {
          row.appendChild(createJumpBtn(cw.sampleMsgId, "Lihat"));
        }
        callList.appendChild(row);
      }
      callSec.appendChild(callList);
    } else {
      callSec.appendChild(el(
        "div",
        "mm-adv-empty-box",
        "Tidak ditemukan kata panggilan umum yang berulang minimal 2 kali di arsip ini. Coba cek kata khas tiap pengirim di bawah."
      ));
    }
    host.appendChild(callSec);

    // 2. Kata Khas Tiap Pengirim (jika >= 2 pengirim)
    if (report.sufficiency.hasMultipleSenders && report.words && report.words.distinctiveBySender) {
      var distMap = report.words.distinctiveBySender;
      var senders = Object.keys(distMap);
      var hasAnyDist = false;
      for (var s = 0; s < senders.length; s++) {
        if (distMap[senders[s]] && distMap[senders[s]].length > 0) {
          hasAnyDist = true;
          break;
        }
      }

      if (hasAnyDist) {
        var distSec = el("div", "mm-adv-section");
        distSec.appendChild(el("h3", "mm-adv-sec-title", "Kata Khas Masing-Masing Pengirim"));
        var distGrid = el("div", "mm-adv-distinct-grid");

        for (var si = 0; si < senders.length; si++) {
          var sName = senders[si];
          var wList = distMap[sName] || [];
          if (wList.length === 0) continue;

          var sCard = el("div", "mm-adv-distinct-card");
          sCard.appendChild(el("strong", "mm-adv-distinct-name", sName));
          var pillBox = el("div", "mm-adv-pill-list");
          for (var wi = 0; wi < wList.length; wi++) {
            var wObj = wList[wi];
            var wBtn = el(
              "button",
              "mm-adv-word-btn",
              wObj.word + " (" + fmtNum(wObj.count) + "x \u2022 " + wObj.dominancePct + "%)"
            );
            wBtn.type = "button";
            wBtn.title = "Klik untuk melihat contoh pesan";
            (function (targetId) {
              wBtn.addEventListener("click", function () {
                if (MM.ChatRoom && MM.ChatRoom.jumpToMessage) {
                  MM.ChatRoom.jumpToMessage(targetId);
                }
              });
            })(wObj.sampleMsgId);
            pillBox.appendChild(wBtn);
          }
          sCard.appendChild(pillBox);
          distGrid.appendChild(sCard);
        }

        distSec.appendChild(distGrid);
        host.appendChild(distSec);
      }
    }

    // 3. Kosakata Teratas
    if (report.words && report.words.topWords && report.words.topWords.length > 0) {
      var topSec = el("div", "mm-adv-section");
      topSec.appendChild(el("h3", "mm-adv-sec-title", "Kata Unik & Sering Muncul"));
      var cloud = el("div", "mm-adv-pill-list");
      var maxW = Math.min(report.words.topWords.length, 10);
      for (var ti = 0; ti < maxW; ti++) {
        var tw = report.words.topWords[ti];
        var tBtn = el("button", "mm-adv-word-btn", "#" + (ti + 1) + " " + tw.word + " (" + fmtNum(tw.count) + ")");
        tBtn.type = "button";
        (function (targetId) {
          tBtn.addEventListener("click", function () {
            if (MM.ChatRoom && MM.ChatRoom.jumpToMessage) {
              MM.ChatRoom.jumpToMessage(targetId);
            }
          });
        })(tw.sampleMsgId);
        cloud.appendChild(tBtn);
      }
      topSec.appendChild(cloud);
      host.appendChild(topSec);
    }

    // 4. Kebiasaan Komunikasi Nyata
    var habitSec = el("div", "mm-adv-section");
    habitSec.appendChild(el("h3", "mm-adv-sec-title", "Kebiasaan Komunikasi Nyata"));
    var habitList = el("div", "mm-adv-detail-list");

    var habitFacts = [
      {
        label: "Pertanyaan (?)",
        detail: fmtNum(details.questionMsgCount) + " pesan teks memuat tanda tanya (" + details.questionSharePct + "%).",
        msgId: -1
      },
      {
        label: "Ekspresi Antusias (!)",
        detail: fmtNum(details.exclamationMsgCount) + " pesan teks memuat tanda seru (" + details.exclamationSharePct + "%).",
        msgId: -1
      },
      {
        label: "Kirim Beruntun (Double Texting)",
        detail: report.behavior.totalDoubleTexts > 0 && report.behavior.topDoubleTexter
          ? (fmtNum(report.behavior.totalDoubleTexts) + "x total \u2022 rekor beruntun " + report.behavior.topDoubleTexter.burstMax + " pesan oleh " + report.behavior.topDoubleTexter.name + ".")
          : "Tidak ada pola double texting dalam jeda <= 5 menit.",
        msgId: -1
      }
    ];

    if (report.averages.longestMessage) {
      var lm = report.averages.longestMessage;
      habitFacts.push({
        label: "Pesan Terpanjang",
        detail: lm.sender + " menulis " + fmtNum(lm.charCount) + " karakter (" + fmtNum(lm.wordCount) + " kata) pada " + fmtDate(lm.dateKey) + ".",
        msgId: lm.msgId
      });
    }

    if (report.peaks && report.peaks.mostActiveDay) {
      var md = report.peaks.mostActiveDay;
      habitFacts.push({
        label: "Hari Tersibuk Sepanjang Arsip",
        detail: fmtDate(md.dateKey) + " dengan " + fmtNum(md.count) + " pesan.",
        msgId: md.firstMsgId
      });
    }

    habitFacts.push({
      label: "Jejak Media & Suntingan",
      detail: fmtNum(report.totals.mediaCount) + " media tidak disertakan, " +
        fmtNum(report.totals.attachmentCount) + " lampiran, dan " +
        fmtNum(report.totals.editedCount) + " pesan diedit.",
      msgId: -1
    });

    for (var fi = 0; fi < habitFacts.length; fi++) {
      var f = habitFacts[fi];
      var fRow = el("div", "mm-adv-detail-row");
      var fInfo = el("div", "mm-adv-detail-info");
      fInfo.appendChild(el("strong", "", f.label));
      fInfo.appendChild(el("span", "", f.detail));
      fRow.appendChild(fInfo);
      if (f.msgId >= 0) {
        fRow.appendChild(createJumpBtn(f.msgId, "Lihat"));
      }
      habitList.appendChild(fRow);
    }

    habitSec.appendChild(habitList);
    host.appendChild(habitSec);
  }

  function buildZoneRewardBox(zoneMeta, report) {
    var reward = buildZoneRewardDescriptor(zoneMeta.id, report);
    var box = el("div", "mm-adv-reward-box");

    if (!reward.available) {
      box.classList.add("is-unavailable");
      box.appendChild(el("span", "mm-adv-reward-tag", "Reward Belum Tersedia"));
      box.appendChild(el("h3", "mm-adv-reward-title", "Zona Tidak Memaksakan Collectible"));
      box.appendChild(el("p", "mm-adv-reward-desc", reward.reason));
      return box;
    }

    var isUnlocked = Boolean(advState.unlockedRewards[zoneMeta.id]);

    if (!isUnlocked) {
      box.classList.add("is-locked");
      var left = el("div", "mm-adv-reward-copy");
      left.appendChild(el("span", "mm-adv-reward-tag", "Reward Zona Siap Dibuka"));
      left.appendChild(el("h3", "mm-adv-reward-title", reward.kindLabel + ": " + reward.title));
      left.appendChild(el("p", "mm-adv-reward-desc", "Sudah membaca bukti di zona ini? Buka segel untuk menyimpan reward ke progres eksplorasi."));
      box.appendChild(left);

      var unlockBtn = el("button", "mm-btn mm-btn-primary", "Buka Reward Zona");
      unlockBtn.type = "button";
      unlockBtn.addEventListener("click", function () {
        advState.unlockedRewards[zoneMeta.id] = reward;
        if (MM.Collectibles && MM.Collectibles.implemented && typeof MM.Collectibles.unlockFromAdventure === "function") {
          MM.Collectibles.unlockFromAdventure(reward);
        }
        if (MM.Mimi && MM.Mimi.implemented && typeof MM.Mimi.notify === "function") {
          MM.Mimi.notify("reward_unlocked", { title: reward.title, kind: reward.kindLabel });
        }
        MM.Adventure.render(advState.container);
      });
      box.appendChild(unlockBtn);
      return box;
    }

    box.classList.add("is-unlocked");
    var emblem = el("div", "mm-adv-reward-emblem");
    emblem.appendChild(createZoneSvgIcon(reward.kind, 34));
    box.appendChild(emblem);

    var details = el("div", "mm-adv-reward-copy");
    details.appendChild(el("span", "mm-adv-reward-tag", reward.kindLabel + " \u2022 Terbuka"));
    details.appendChild(el("h3", "mm-adv-reward-title", reward.title));
    details.appendChild(el("div", "mm-adv-reward-sub", reward.subtitle + " \u2022 " + reward.sender));
    if (reward.quote) {
      details.appendChild(el("p", "mm-adv-reward-quote", reward.quote));
    }
    details.appendChild(el("div", "mm-adv-reward-note", "Reward tercatat dan siap masuk ke Collection Room."));
    box.appendChild(details);

    if (typeof reward.msgId === "number" && reward.msgId >= 0) {
      box.appendChild(createJumpBtn(reward.msgId, "Lihat Sumber"));
    }

    return box;
  }

  MM.Adventure = {
    implemented: true,

    prepare: function () {
      advState.activeView = "map";
      advState.exploredZones = {};
      advState.unlockedRewards = {};
      advState.funnyCursor = 0;
      advState.midnightCursor = 0;
      advState.prepared = Boolean(MM.Stats && MM.Stats.hasReport && MM.Stats.hasReport());
    },

    getProgress: function () {
      var exploredCount = 0;
      var unlockedList = [];
      for (var i = 0; i < ADV_ZONES.length; i++) {
        var zId = ADV_ZONES[i].id;
        if (advState.exploredZones[zId]) exploredCount++;
        if (advState.unlockedRewards[zId]) unlockedList.push(advState.unlockedRewards[zId]);
      }
      return {
        exploredCount: exploredCount,
        totalZones: ADV_ZONES.length,
        exploredZones: advState.exploredZones,
        unlockedRewards: unlockedList
      };
    },

    getUnlockedRewards: function () {
      return this.getProgress().unlockedRewards;
    },

    openZone: function (zoneId) {
      var meta = getAdvZoneMeta(zoneId);
      advState.activeView = meta.id;
      advState.exploredZones[meta.id] = true;
      if (MM.Mimi && MM.Mimi.implemented && typeof MM.Mimi.notify === "function") {
        MM.Mimi.notify("zone_opened", {
          zoneId: meta.id,
          exploredCount: Object.keys(advState.exploredZones).length
        });
      }
      if (advState.container) {
        this.render(advState.container);
      }
    },

    openMap: function () {
      advState.activeView = "map";
      if (advState.container) {
        this.render(advState.container);
      }
    },

    render: function (container) {
      if (!container) return;
      advState.container = container;
      clearEl(container);

      var report = MM.Stats && MM.Stats.getReport ? MM.Stats.getReport() : null;
      if (!report) {
        var emptyCard = el("div", "mm-phase-card");
        emptyCard.appendChild(el("span", "mm-phase-tag", "Memory Adventure"));
        emptyCard.appendChild(el("h2", "", "4 Zona Eksplorasi Arsip"));
        emptyCard.appendChild(el("p", "", "Unggah arsip .txt WhatsApp terlebih dahulu untuk menjelajahi The Beginning, The Funny Corner, Midnight Zone, dan The Little Details."));
        container.appendChild(emptyCard);
        return;
      }

      var progress = this.getProgress();
      var shell = el("div", "mm-adv-shell");

      // Header progres Memory Adventure
      var header = el("div", "mm-adv-header");
      var headerInfo = el("div", "mm-adv-header-info");
      headerInfo.appendChild(el("span", "mm-phase-tag", "MEMORY ADVENTURE \u2022 4 ZONA EKSPLORASI"));
      headerInfo.appendChild(el(
        "div",
        "mm-adv-header-sub",
        progress.exploredCount + " / " + progress.totalZones + " zona dijelajahi \u2022 " +
        progress.unlockedRewards.length + " reward terbuka"
      ));
      header.appendChild(headerInfo);

      var progressPills = el("div", "mm-adv-stamp-row");
      for (var i = 0; i < ADV_ZONES.length; i++) {
        var z = ADV_ZONES[i];
        var isExp = Boolean(advState.exploredZones[z.id]);
        var isRew = Boolean(advState.unlockedRewards[z.id]);
        var stamp = el(
          "button",
          "mm-adv-stamp" + (isExp ? " is-explored" : "") + (advState.activeView === z.id ? " is-current" : ""),
          z.num + " " + z.title + (isRew ? " \u2713" : "")
        );
        stamp.type = "button";
        (function (targetZoneId) {
          stamp.addEventListener("click", function () {
            MM.Adventure.openZone(targetZoneId);
          });
        })(z.id);
        progressPills.appendChild(stamp);
      }
      header.appendChild(progressPills);
      shell.appendChild(header);

      if (advState.activeView === "map") {
        this.renderMapView(shell, report);
      } else {
        this.renderZoneView(shell, advState.activeView, report);
      }

      container.appendChild(shell);
    },

    renderMapView: function (shell, report) {
      var grid = el("div", "mm-adv-map-grid");

      for (var i = 0; i < ADV_ZONES.length; i++) {
        var z = ADV_ZONES[i];
        var rewardPreview = buildZoneRewardDescriptor(z.id, report);
        var isExplored = Boolean(advState.exploredZones[z.id]);
        var isUnlocked = Boolean(advState.unlockedRewards[z.id]);

        var card = el("article", "mm-adv-zone-card " + z.theme + (isExplored ? " is-explored" : ""));

        var top = el("div", "mm-adv-zone-top");
        var iconWrap = el("div", "mm-adv-zone-icon");
        iconWrap.appendChild(createZoneSvgIcon(z.icon, 26));
        top.appendChild(iconWrap);

        var statusText = isUnlocked
          ? "Reward Terbuka"
          : (isExplored ? "Sudah Dijelajahi" : (!rewardPreview.available ? "Data Terbatas" : "Siap Dijelajahi"));
        top.appendChild(el("span", "mm-adv-zone-badge" + (isUnlocked ? " is-unlocked" : ""), statusText));
        card.appendChild(top);

        card.appendChild(el("div", "mm-adv-zone-num", "ZONA " + z.num));
        card.appendChild(el("h3", "mm-adv-zone-title", z.title));
        card.appendChild(el("p", "mm-adv-zone-desc", z.subtitle));
        card.appendChild(el("div", "mm-adv-zone-preview", buildZonePreviewText(z.id, report)));

        var btn = el("button", "mm-btn mm-btn-primary mm-adv-enter-btn", isExplored ? "Buka Kembali Zona \u2192" : "Masuk Zona \u2192");
        btn.type = "button";
        (function (targetId) {
          btn.addEventListener("click", function () {
            MM.Adventure.openZone(targetId);
          });
        })(z.id);
        card.appendChild(btn);

        grid.appendChild(card);
      }

      shell.appendChild(grid);
    },

    renderZoneView: function (shell, zoneId, report) {
      var zoneMeta = getAdvZoneMeta(zoneId);
      var zoneBox = el("section", "mm-adv-zone-view " + zoneMeta.theme);

      var navBar = el("div", "mm-adv-zone-topbar");
      var backBtn = el("button", "mm-btn mm-btn-ghost", "\u2190 Kembali ke Peta 4 Zona");
      backBtn.type = "button";
      backBtn.addEventListener("click", function () {
        MM.Adventure.openMap();
      });
      navBar.appendChild(backBtn);

      var curIdx = 0;
      for (var i = 0; i < ADV_ZONES.length; i++) {
        if (ADV_ZONES[i].id === zoneMeta.id) {
          curIdx = i;
          break;
        }
      }
      var nextZone = ADV_ZONES[(curIdx + 1) % ADV_ZONES.length];
      var nextZoneBtn = el("button", "mm-btn mm-btn-ghost", "Zona Berikutnya: " + nextZone.title + " \u2192");
      nextZoneBtn.type = "button";
      nextZoneBtn.addEventListener("click", function () {
        MM.Adventure.openZone(nextZone.id);
      });
      navBar.appendChild(nextZoneBtn);
      zoneBox.appendChild(navBar);

      var hero = el("div", "mm-adv-zone-hero");
      var heroIcon = el("div", "mm-adv-zone-hero-icon");
      heroIcon.appendChild(createZoneSvgIcon(zoneMeta.icon, 32));
      hero.appendChild(heroIcon);

      var heroText = el("div", "mm-adv-zone-hero-text");
      heroText.appendChild(el("span", "mm-adv-zone-num", "ZONA " + zoneMeta.num));
      heroText.appendChild(el("h2", "", zoneMeta.title));
      heroText.appendChild(el("p", "", zoneMeta.subtitle));
      hero.appendChild(heroText);
      zoneBox.appendChild(hero);

      var body = el("div", "mm-adv-zone-body");
      if (zoneMeta.id === "beginning") {
        renderZoneBeginning(body, report);
      } else if (zoneMeta.id === "funny") {
        renderZoneFunny(body, report);
      } else if (zoneMeta.id === "midnight") {
        renderZoneMidnight(body, report);
      } else {
        renderZoneDetails(body, report);
      }
      zoneBox.appendChild(body);

      zoneBox.appendChild(buildZoneRewardBox(zoneMeta, report));
      shell.appendChild(zoneBox);
    },

    reset: function () {
      advState.prepared = false;
      advState.activeView = "map";
      advState.exploredZones = {};
      advState.unlockedRewards = {};
      advState.funnyCursor = 0;
      advState.midnightCursor = 0;
      if (advState.container) {
        clearEl(advState.container);
      }
    }
  };

  /* ------------------------------------------------------------------------
     MODUL 6: CHAT DETECTIVE ENGINE (MM.Detective) - Phase 6
     Kuis interaktif berbasis fakta objektif & bukti nyata dari arsip
     ------------------------------------------------------------------------ */

  var DET_WRONG_QUIPS = [
    "Wah, ingatan detektif agak meleset tipis nih! Tenang, catatan arsip tidak pernah bohong.",
    "Hampir tepat! Kayaknya perlu baca ulang arsip sambil ngopi sebentar.",
    "Belum pas, Detektif! Untung bukti percakapan aslinya masih tersimpan rapi.",
    "Meleset sedikit dari jejak arsip. Yuk lihat bukti aslinya di bawah ini!"
  ];

  var DET_RIGHT_QUIPS = [
    "Tepat sasaran, Detektif! Bukti arsip mendukung penuh jawabanmu.",
    "Insting detektifmu tajam! Fakta arsip ini berhasil kamu tebak dengan akurat.",
    "Benar sekali! Jejak percakapan ini memang tercatat jelas di arsip.",
    "Kasus terpecahkan! Jawabanmu cocok 100% dengan data arsip."
  ];

  var detState = {
    prepared: false,
    container: null,
    questions: [],
    skippedCategories: [],
    currentIndex: 0,
    score: 0,
    answers: [],       // [{ selectedIdx, isCorrect }]
    unlockedBadges: {},// badgeId -> badgeDescriptor
    viewMode: "quiz",  // "quiz" | "summary"
    roundSeed: 0
  };

  function shuffleArray(arr) {
    var copy = arr.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function shiftDateKeyFormatted(dateKey, offsetDays) {
    if (!dateKey || dateKey === "0000-00-00") return null;
    var p = dateKey.split("-");
    if (p.length !== 3) return null;
    var dt = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10) + offsetDays);
    var key = dt.getFullYear() + "-" +
      (dt.getMonth() + 1 < 10 ? "0" + (dt.getMonth() + 1) : String(dt.getMonth() + 1)) + "-" +
      (dt.getDate() < 10 ? "0" + dt.getDate() : String(dt.getDate()));
    return fmtDate(key);
  }

  function shiftMonthKeyFormatted(monthKey, offsetMonths) {
    if (!monthKey || monthKey === "0000-00") return null;
    var p = monthKey.split("-");
    if (p.length < 2) return null;
    var dt = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1 + offsetMonths, 1);
    var mk = dt.getFullYear() + "-" + (dt.getMonth() + 1 < 10 ? "0" + (dt.getMonth() + 1) : String(dt.getMonth() + 1));
    return fmtMonth(mk, false);
  }

  function findSampleMessageBySender(senderName) {
    var list = MM.Database.getAll();
    var fallbackId = -1;
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (m.type !== "system" && m.sender === senderName) {
        if (fallbackId === -1) fallbackId = m.id;
        if (m.type === "text" && m.text && m.text.trim().length >= 8) {
          return m;
        }
      }
    }
    return fallbackId >= 0 ? MM.Database.getById(fallbackId) : null;
  }

  function findSampleMessageByWeekday(dayIdx) {
    var list = MM.Database.getAll();
    var fallbackId = -1;
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (m.type !== "system" && m.dayOfWeek === dayIdx && m.dateKey !== "0000-00-00") {
        if (fallbackId === -1) fallbackId = m.id;
        if (m.type === "text" && m.text && m.text.trim().length >= 6) {
          return m;
        }
      }
    }
    return fallbackId >= 0 ? MM.Database.getById(fallbackId) : null;
  }

  function buildOptionChoices(correctValue, distractorValues, maxOptions) {
    var limit = maxOptions || 4;
    var seen = {};
    seen[correctValue] = true;
    var pool = [correctValue];

    for (var i = 0; i < distractorValues.length && pool.length < limit; i++) {
      var val = distractorValues[i];
      if (val && !seen[val]) {
        seen[val] = true;
        pool.push(val);
      }
    }

    if (pool.length < 2) return null;

    var shuffled = shuffleArray(pool);
    var correctIdx = 0;
    for (var k = 0; k < shuffled.length; k++) {
      if (shuffled[k] === correctValue) {
        correctIdx = k;
        break;
      }
    }

    return {
      options: shuffled,
      correctIndex: correctIdx
    };
  }

  function buildDetectiveBadge(badgeId, title, subtitle, quote, msgId) {
    return {
      id: badgeId,
      kind: "badge",
      kindLabel: "Detective Badge",
      title: title,
      subtitle: subtitle,
      quote: quote,
      msgId: typeof msgId === "number" ? msgId : -1
    };
  }

  function generateDetectivePool(report) {
    var pool = [];
    var skipped = [];
    var participants = report.participants || [];

    // 1. First Message (Sender atau Tanggal Awal) - Level 1
    var firstId = report.timeline.firstUserMsgId;
    var firstMsg = firstId >= 0 ? MM.Database.getById(firstId) : null;
    if (firstMsg) {
      if (participants.length >= 2 && firstMsg.sender) {
        var otherSenders = [];
        for (var i = 0; i < participants.length; i++) {
          if (participants[i].name !== firstMsg.sender) {
            otherSenders.push(participants[i].name);
          }
        }
        var ch1 = buildOptionChoices(firstMsg.sender, otherSenders, 4);
        if (ch1) {
          pool.push({
            id: "first_sender",
            category: "First Message",
            difficulty: 1,
            prompt: "Siapa pengirim pesan pertama yang tercatat di arsip percakapan ini?",
            options: ch1.options,
            correctIndex: ch1.correctIndex,
            explanation: firstMsg.sender + " membuka arsip pada " + fmtDate(firstMsg.dateKey) + " pukul " + firstMsg.timeLabel + ".",
            evidenceMsgId: firstMsg.id,
            evidenceLabel: "Pesan Pertama Arsip",
            badge: buildDetectiveBadge(
              "badge_first_investigator",
              "First Investigator",
              "Berhasil melacak pengirim pesan pembuka arsip",
              "\"" + truncateText(firstMsg.text || "(pesan pembuka)", 110) + "\"",
              firstMsg.id
            )
          });
        }
      } else if (firstMsg.dateKey && firstMsg.dateKey !== "0000-00-00") {
        var d1 = shiftDateKeyFormatted(firstMsg.dateKey, 2);
        var d2 = shiftDateKeyFormatted(firstMsg.dateKey, -4);
        var d3 = shiftDateKeyFormatted(firstMsg.dateKey, 9);
        var chDate = buildOptionChoices(fmtDate(firstMsg.dateKey), [d1, d2, d3], 4);
        if (chDate) {
          pool.push({
            id: "first_date",
            category: "First Message",
            difficulty: 1,
            prompt: "Pada tanggal berapa pesan pertama di arsip ini tercatat?",
            options: chDate.options,
            correctIndex: chDate.correctIndex,
            explanation: "Arsip ini dimulai pada " + fmtDate(firstMsg.dateKey) + " pukul " + firstMsg.timeLabel + ".",
            evidenceMsgId: firstMsg.id,
            evidenceLabel: "Pesan Pertama Arsip",
            badge: buildDetectiveBadge(
              "badge_first_investigator",
              "First Investigator",
              "Berhasil melacak tanggal lahir arsip",
              "\"" + truncateText(firstMsg.text || "(pesan pembuka)", 110) + "\"",
              firstMsg.id
            )
          });
        }
      }
    } else {
      skipped.push("First Message (pesan pengirim tidak ditemukan)");
    }

    // 2. Who Sent More Messages? - Level 1
    if (participants.length >= 2 && participants[0].count > participants[1].count) {
      var topS = participants[0];
      var distSenders = [];
      for (var ps = 1; ps < participants.length; ps++) {
        distSenders.push(participants[ps].name);
      }
      var chTop = buildOptionChoices(topS.name, distSenders, 4);
      var sampleTopMsg = findSampleMessageBySender(topS.name);
      if (chTop && sampleTopMsg) {
        pool.push({
          id: "most_active_sender",
          category: "Who Sent More Messages?",
          difficulty: 1,
          prompt: "Siapa pengirim dengan jumlah pesan paling banyak di arsip ini?",
          options: chTop.options,
          correctIndex: chTop.correctIndex,
          explanation: topS.name + " mengirim " + fmtNum(topS.count) + " pesan (" + topS.sharePct + "% dari total pesan pengirim).",
          evidenceMsgId: sampleTopMsg.id,
          evidenceLabel: "Sampel Pesan dari " + topS.name,
          badge: buildDetectiveBadge(
            "badge_archive_counter",
            "Volume Tracker",
            "Mengenali pengirim paling aktif di arsip",
            topS.name + " mencatat " + fmtNum(topS.count) + " pesan (" + topS.sharePct + "%).",
            sampleTopMsg.id
          )
        });
      }
    } else {
      skipped.push("Who Sent More Messages (butuh >= 2 pengirim tanpa jumlah seri)");
    }

    // 3. Most Active Month - Level 2
    var monthly = (report.distributions && report.distributions.monthly) || [];
    if (report.peaks.mostActiveMonth && monthly.length >= 2) {
      var sortedM = monthly.slice().sort(function (a, b) {
        return b.count - a.count;
      });
      if (sortedM[0].count > sortedM[1].count) {
        var peakM = sortedM[0];
        var monthDist = [];
        for (var mi = 1; mi < sortedM.length; mi++) {
          monthDist.push(fmtMonth(sortedM[mi].monthKey, false));
        }
        monthDist.push(shiftMonthKeyFormatted(peakM.monthKey, 1));
        monthDist.push(shiftMonthKeyFormatted(peakM.monthKey, -1));
        monthDist.push(shiftMonthKeyFormatted(peakM.monthKey, 2));

        var chMonth = buildOptionChoices(fmtMonth(peakM.monthKey, false), monthDist, 4);
        if (chMonth) {
          pool.push({
            id: "most_active_month",
            category: "Most Active Month",
            difficulty: 2,
            prompt: "Bulan kalender mana yang mencatat pesan paling ramai sepanjang arsip?",
            options: chMonth.options,
            correctIndex: chMonth.correctIndex,
            explanation: fmtMonth(peakM.monthKey, false) + " menjadi bulan paling aktif dengan " + fmtNum(peakM.count) + " pesan.",
            evidenceMsgId: peakM.sampleMsgId,
            evidenceLabel: "Awal " + fmtMonth(peakM.monthKey, false),
            badge: buildDetectiveBadge(
              "badge_calendar_sleuth",
              "Calendar Sleuth",
              "Menemukan bulan paling aktif di linimasa arsip",
              fmtMonth(peakM.monthKey, false) + " (" + fmtNum(peakM.count) + " pesan).",
              peakM.sampleMsgId
            )
          });
        }
      } else {
        skipped.push("Most Active Month (jumlah pesan antar bulan puncak seri)");
      }
    } else {
      skipped.push("Most Active Month (arsip hanya mencakup 1 bulan)");
    }

    // 4. Most Used Words - Level 2
    var topWords = (report.words && report.words.topWords) || [];
    if (topWords.length >= 4 && topWords[0].count > topWords[1].count) {
      var w0 = topWords[0];
      var wordDist = [
        "\"" + topWords[1].word + "\"",
        "\"" + topWords[2].word + "\"",
        "\"" + topWords[3].word + "\""
      ];
      var chWord = buildOptionChoices("\"" + w0.word + "\"", wordDist, 4);
      if (chWord) {
        pool.push({
          id: "most_used_word",
          category: "Most Used Words",
          difficulty: 2,
          prompt: "Kata mana yang paling sering muncul di obrolan ini (di luar kata sambung umum)?",
          options: chWord.options,
          correctIndex: chWord.correctIndex,
          explanation: "Kata \"" + w0.word + "\" tercatat paling tinggi sebanyak " + fmtNum(w0.count) + " kali.",
          evidenceMsgId: w0.sampleMsgId,
          evidenceLabel: "Contoh Penggunaan Kata \"" + w0.word + "\"",
          badge: buildDetectiveBadge(
            "badge_word_sleuth",
            "Word Sleuth",
            "Menebak tepat kosakata andalan arsip",
            "Kata \"" + w0.word + "\" muncul " + fmtNum(w0.count) + " kali.",
            w0.sampleMsgId
          )
        });
      }
    } else {
      skipped.push("Most Used Words (variasi kata berulang belum cukup)");
    }

    // 5. Midnight Habits - Level 2
    var mn = report.midnight;
    if (mn && mn.totalCount >= 5) {
      var hourly = (report.distributions && report.distributions.hourly) || [];
      var nightHourBuckets = [];
      for (var nhi = 0; nhi < MIDNIGHT_HOURS.length; nhi++) {
        var nh = MIDNIGHT_HOURS[nhi];
        nightHourBuckets.push({ hour: nh, count: hourly[nh] || 0 });
      }
      nightHourBuckets.sort(function (a, b) { return b.count - a.count; });

      var nightEvidenceId = mn.latestNightMsgId >= 0
        ? mn.latestNightMsgId
        : (mn.sampleMsgIds && mn.sampleMsgIds.length > 0 ? mn.sampleMsgIds[0] : -1);

      var addedMidnight = false;
      if (participants.length >= 2 && mn.topSender) {
        // Cek apakah tidak seri pada midnight sender
        var nightCountsSorted = [];
        for (var pni = 0; pni < participants.length; pni++) {
          nightCountsSorted.push({ name: participants[pni].name, count: participants[pni].nightCount || 0 });
        }
        nightCountsSorted.sort(function (a, b) { return b.count - a.count; });

        if (nightCountsSorted.length >= 2 && nightCountsSorted[0].count > nightCountsSorted[1].count) {
          var nightOtherSenders = [];
          for (var nos = 1; nos < nightCountsSorted.length; nos++) {
            nightOtherSenders.push(nightCountsSorted[nos].name);
          }
          var chNightSender = buildOptionChoices(nightCountsSorted[0].name, nightOtherSenders, 4);
          if (chNightSender && nightEvidenceId >= 0) {
            pool.push({
              id: "midnight_sender",
              category: "Midnight Habits",
              difficulty: 2,
              prompt: "Pada jam tengah malam (22:00 - 04:59), siapa yang paling banyak mengirim pesan?",
              options: chNightSender.options,
              correctIndex: chNightSender.correctIndex,
              explanation: nightCountsSorted[0].name + " mencatat " + fmtNum(nightCountsSorted[0].count) + " pesan di jam malam.",
              evidenceMsgId: nightEvidenceId,
              evidenceLabel: "Bukti Aktivitas Tengah Malam",
              badge: buildDetectiveBadge(
                "badge_midnight_detective",
                "Midnight Detective",
                "Berhasil membaca jejak aktivitas larut malam",
                nightCountsSorted[0].name + " paling aktif dengan " + fmtNum(nightCountsSorted[0].count) + " pesan malam.",
                nightEvidenceId
              )
            });
            addedMidnight = true;
          }
        }
      }

      if (!addedMidnight && nightHourBuckets[0].count > nightHourBuckets[1].count && nightEvidenceId >= 0) {
        var peakNH = nightHourBuckets[0];
        var nightHourDist = [];
        for (var nhd = 1; nhd < nightHourBuckets.length; nhd++) {
          nightHourDist.push(fmtHourRange(nightHourBuckets[nhd].hour));
        }
        var chNightHour = buildOptionChoices(fmtHourRange(peakNH.hour), nightHourDist, 4);
        if (chNightHour) {
          pool.push({
            id: "midnight_hour",
            category: "Midnight Habits",
            difficulty: 2,
            prompt: "Rentang jam tengah malam mana yang paling ramai di arsip ini?",
            options: chNightHour.options,
            correctIndex: chNightHour.correctIndex,
            explanation: "Pukul " + fmtHourRange(peakNH.hour) + " menjadi puncak jam malam dengan " + fmtNum(peakNH.count) + " pesan.",
            evidenceMsgId: nightEvidenceId,
            evidenceLabel: "Bukti Aktivitas Tengah Malam",
            badge: buildDetectiveBadge(
              "badge_midnight_detective",
              "Midnight Detective",
              "Berhasil menemukan puncak jam obrolan malam",
              fmtHourRange(peakNH.hour) + " mencatat " + fmtNum(peakNH.count) + " pesan.",
              nightEvidenceId
            )
          });
        }
      }
    } else {
      skipped.push("Midnight Habits (pesan jam malam < 5)");
    }

    // 6. Laugh Style - Level 2
    if (report.laughStats && report.laughStats.totalMessagesWithLaugh >= 3 &&
        report.laughStats.categories && report.laughStats.categories.length >= 2 &&
        report.laughStats.categories[0].count > report.laughStats.categories[1].count &&
        report.laughStats.sampleMsgIds && report.laughStats.sampleMsgIds.length > 0) {
      var topLaugh = report.laughStats.categories[0];
      var laughDist = [];
      for (var lc = 1; lc < report.laughStats.categories.length; lc++) {
        laughDist.push(report.laughStats.categories[lc].label);
      }
      var fallbackLaughs = ["wkwk", "haha", "hehe", "emoji tawa", "lol/lmao"];
      for (var fl = 0; fl < fallbackLaughs.length; fl++) {
        laughDist.push(fallbackLaughs[fl]);
      }
      var chLaugh = buildOptionChoices(topLaugh.label, laughDist, 4);
      if (chLaugh) {
        pool.push({
          id: "laugh_style",
          category: "Laugh Habits",
          difficulty: 2,
          prompt: "Gaya ekspresi tawa apa yang paling sering muncul di obrolan ini?",
          options: chLaugh.options,
          correctIndex: chLaugh.correctIndex,
          explanation: "Ekspresi \"" + topLaugh.label + "\" muncul paling sering sebanyak " + fmtNum(topLaugh.count) + " kali.",
          evidenceMsgId: report.laughStats.sampleMsgIds[0],
          evidenceLabel: "Sampel Ekspresi Tawa",
          badge: buildDetectiveBadge(
            "badge_laugh_radar",
            "Laugh Decoder",
            "Berhasil menebak gaya tawa favorit di arsip",
            "Gaya tawa \"" + topLaugh.label + "\" tercatat " + fmtNum(topLaugh.count) + " kali.",
            report.laughStats.sampleMsgIds[0]
          )
        });
      }
    }

    // 7. Longest Conversation - Level 3
    var ls = report.conversations ? report.conversations.longestSession : null;
    if (ls && ls.messageCount >= 10 && ls.dateKey && ls.dateKey !== "0000-00-00") {
      var dayDistractors = [];
      var busiest = (report.peaks && report.peaks.topBusiestDays) || [];
      for (var bd = 0; bd < busiest.length; bd++) {
        if (busiest[bd].dateKey !== ls.dateKey) {
          dayDistractors.push(fmtDate(busiest[bd].dateKey));
        }
      }
      dayDistractors.push(shiftDateKeyFormatted(ls.dateKey, 3));
      dayDistractors.push(shiftDateKeyFormatted(ls.dateKey, -5));
      dayDistractors.push(shiftDateKeyFormatted(ls.dateKey, 11));

      var chLong = buildOptionChoices(fmtDate(ls.dateKey), dayDistractors, 4);
      if (chLong) {
        pool.push({
          id: "longest_conversation",
          category: "Longest Conversation",
          difficulty: 3,
          prompt: "Pada tanggal berapa sesi maraton terpanjang (" + fmtNum(ls.messageCount) + " pesan bersambung) terjadi?",
          options: chLong.options,
          correctIndex: chLong.correctIndex,
          explanation: "Sesi terpanjang berlangsung pada " + fmtDate(ls.dateKey) + " dengan " + fmtNum(ls.messageCount) + " pesan (~" + fmtNum(ls.durationMinutes) + " menit).",
          evidenceMsgId: ls.startMsgId,
          evidenceLabel: "Awal Sesi Maraton Terpanjang",
          badge: buildDetectiveBadge(
            "badge_marathon_tracker",
            "Marathon Tracker",
            "Melacak tepat tanggal sesi obrolan terpanjang",
            fmtNum(ls.messageCount) + " pesan pada " + fmtDate(ls.dateKey) + ".",
            ls.startMsgId
          )
        });
      }
    } else {
      skipped.push("Longest Conversation (butuh sesi >= 10 pesan)");
    }

    // 8. Most Active Weekday - Level 3
    var wDist = (report.distributions && report.distributions.weekday) || [];
    if (report.totals.userMessages >= 15 && wDist.length === 7) {
      var wBuckets = [];
      for (var wi = 0; wi < 7; wi++) {
        wBuckets.push({ dayIndex: wi, count: wDist[wi] });
      }
      wBuckets.sort(function (a, b) { return b.count - a.count; });
      if (wBuckets[0].count > wBuckets[1].count) {
        var topW = wBuckets[0];
        var wSample = findSampleMessageByWeekday(topW.dayIndex);
        var wDistractors = [];
        for (var wd = 1; wd < wBuckets.length; wd++) {
          wDistractors.push(DAYS_ID[wBuckets[wd].dayIndex]);
        }
        var chWeekday = buildOptionChoices(DAYS_ID[topW.dayIndex], wDistractors, 4);
        if (chWeekday && wSample) {
          pool.push({
            id: "most_active_weekday",
            category: "Weekly Rhythm",
            difficulty: 3,
            prompt: "Hari apa dalam seminggu yang mencatat volume pesan paling tinggi?",
            options: chWeekday.options,
            correctIndex: chWeekday.correctIndex,
            explanation: "Hari " + DAYS_ID[topW.dayIndex] + " menjadi hari paling ramai dengan total " + fmtNum(topW.count) + " pesan.",
            evidenceMsgId: wSample.id,
            evidenceLabel: "Contoh Pesan Hari " + DAYS_ID[topW.dayIndex],
            badge: buildDetectiveBadge(
              "badge_rhythm_reader",
              "Rhythm Reader",
              "Menguasai pola hari teraktif di arsip",
              "Hari " + DAYS_ID[topW.dayIndex] + " mencatat " + fmtNum(topW.count) + " pesan.",
              wSample.id
            )
          });
        }
      }
    }

    // 9. Conversation Starter - Level 3
    if (participants.length >= 2 && report.conversations.sessionCount >= 3) {
      var sSorted = participants.slice().sort(function (a, b) {
        return (b.starterCount || 0) - (a.starterCount || 0);
      });
      if (sSorted[0].starterCount > sSorted[1].starterCount) {
        var stTop = sSorted[0];
        var stOthers = [];
        for (var so = 1; so < sSorted.length; so++) {
          stOthers.push(sSorted[so].name);
        }
        var stSample = findSampleMessageBySender(stTop.name);
        var chStarter = buildOptionChoices(stTop.name, stOthers, 4);
        if (chStarter && stSample) {
          pool.push({
            id: "top_starter",
            category: "Conversation Habits",
            difficulty: 3,
            prompt: "Siapa yang paling sering memulai sesi percakapan baru (setelah jeda > 60 menit)?",
            options: chStarter.options,
            correctIndex: chStarter.correctIndex,
            explanation: stTop.name + " memulai " + fmtNum(stTop.starterCount) + " dari " + fmtNum(report.conversations.sessionCount) + " sesi (" + stTop.starterSharePct + "%).",
            evidenceMsgId: stSample.id,
            evidenceLabel: "Contoh Pesan dari " + stTop.name,
            badge: buildDetectiveBadge(
              "badge_icebreaker_sleuth",
              "Icebreaker Sleuth",
              "Menebak tepat inisiator sesi obrolan terbanyak",
              stTop.name + " membuka " + stTop.starterSharePct + "% sesi obrolan.",
              stSample.id
            )
          });
        }
      }
    }

    // Pilih maksimal 5 pertanyaan dengan tingkat kesulitan bertahap (1 -> 2 -> 3)
    var lvl1 = shuffleArray(pool.filter(function (q) { return q.difficulty === 1; }));
    var lvl2 = shuffleArray(pool.filter(function (q) { return q.difficulty === 2; }));
    var lvl3 = shuffleArray(pool.filter(function (q) { return q.difficulty === 3; }));

    var selected = [];
    if (lvl1.length > 0) selected.push(lvl1.shift());
    if (lvl2.length > 0) selected.push(lvl2.shift());
    if (lvl2.length > 0) selected.push(lvl2.shift());
    if (lvl3.length > 0) selected.push(lvl3.shift());
    if (lvl3.length > 0) selected.push(lvl3.shift());

    var leftovers = lvl1.concat(lvl2).concat(lvl3);
    while (selected.length < 5 && leftovers.length > 0) {
      selected.push(leftovers.shift());
    }

    selected.sort(function (a, b) {
      return a.difficulty - b.difficulty;
    });

    return {
      questions: selected,
      skipped: skipped
    };
  }

  function getDifficultyLabel(level) {
    if (level === 1) return "Level 1 \u2022 Mudah";
    if (level === 2) return "Level 2 \u2022 Menengah";
    return "Level 3 \u2022 Detektif Andal";
  }

  function getDetectiveRank(score, total) {
    if (total === 0) return { title: "Belum Ada Kasus", desc: "Data belum cukup untuk memulai sesi kuis." };
    var ratio = score / total;
    if (ratio === 1) {
      return { title: "Detektif Utama Arsip", desc: "Skor sempurna! Seluruh petunjuk arsip berhasil kamu pecahkan." };
    }
    if (ratio >= 0.6) {
      return { title: "Penyelidik Andal", desc: "Mayoritas fakta arsip berhasil kamu tebak dengan tepat." };
    }
    if (ratio > 0) {
      return { title: "Detektif Rasa Penasaran", desc: "Beberapa tebakan meleset tipis, tapi bukti arsip selalu siap jadi pengingat!" };
    }
    return { title: "Detektif Sambil Nostalgia", desc: "Tidak masalah meleset semua — yang seru adalah membaca ulang bukti ceritanya!" };
  }

  function unlockDetectiveBadge(badge) {
    if (!badge || !badge.id) return;
    if (!detState.unlockedBadges[badge.id]) {
      detState.unlockedBadges[badge.id] = badge;
      if (MM.Collectibles && MM.Collectibles.implemented && typeof MM.Collectibles.unlockFromDetective === "function") {
        MM.Collectibles.unlockFromDetective(badge);
      }
    }
  }

  function buildDetectiveEvidenceCard(q) {
    var box = el("div", "mm-det-evidence");
    box.appendChild(el("div", "mm-det-evidence-tag", "Bukti Arsip \u2022 " + q.evidenceLabel));

    var msg = (typeof q.evidenceMsgId === "number" && q.evidenceMsgId >= 0)
      ? MM.Database.getById(q.evidenceMsgId)
      : null;

    if (msg) {
      var meta = (msg.sender || "Sistem WhatsApp") + " \u2022 " + fmtDate(msg.dateKey) + " \u2022 " + (msg.timeLabel || "");
      box.appendChild(el("div", "mm-det-evidence-meta", meta));

      var quoteText = msg.text
        ? truncateText(msg.text, 180)
        : (msg.attachmentName ? "[Lampiran: " + msg.attachmentName + "]" : "(pesan media)");
      box.appendChild(el("div", "mm-det-evidence-quote", "\"" + quoteText + "\""));
      box.appendChild(createJumpBtn(msg.id, "Buka Bukti di Chat Room"));
    } else {
      box.appendChild(el("div", "mm-det-evidence-quote", q.explanation));
    }

    return box;
  }

  MM.Detective = {
    implemented: true,

    prepare: function () {
      detState.questions = [];
      detState.skippedCategories = [];
      detState.currentIndex = 0;
      detState.score = 0;
      detState.answers = [];
      detState.viewMode = "quiz";
      detState.roundSeed++;

      var report = MM.Stats && MM.Stats.getReport ? MM.Stats.getReport() : null;
      if (!report) {
        detState.prepared = false;
        return;
      }

      var generated = generateDetectivePool(report);
      detState.questions = generated.questions;
      detState.skippedCategories = generated.skipped;
      detState.prepared = true;
    },

    getUnlockedRewards: function () {
      var keys = Object.keys(detState.unlockedBadges);
      var list = [];
      for (var i = 0; i < keys.length; i++) {
        list.push(detState.unlockedBadges[keys[i]]);
      }
      return list;
    },

    getSessionSummary: function () {
      return {
        totalQuestions: detState.questions.length,
        answeredCount: detState.answers.length,
        score: detState.score,
        completed: detState.viewMode === "summary",
        badgesUnlocked: this.getUnlockedRewards().length
      };
    },

    submitAnswer: function (optionIdx) {
      var idx = detState.currentIndex;
      var q = detState.questions[idx];
      if (!q || detState.answers[idx]) return;

      var isCorrect = optionIdx === q.correctIndex;
      if (isCorrect) {
        detState.score++;
        if (q.badge) {
          unlockDetectiveBadge(q.badge);
        }
      }

      detState.answers[idx] = {
        selectedIndex: optionIdx,
        isCorrect: isCorrect,
        quip: isCorrect
          ? DET_RIGHT_QUIPS[(idx + detState.roundSeed) % DET_RIGHT_QUIPS.length]
          : DET_WRONG_QUIPS[(idx + detState.roundSeed) % DET_WRONG_QUIPS.length]
      };

      if (MM.Mimi && MM.Mimi.implemented && typeof MM.Mimi.notify === "function") {
        MM.Mimi.notify("detective_answered", {
          isCorrect: isCorrect,
          category: q.category,
          correctAnswer: q.options[q.correctIndex]
        });
      }

      if (detState.container) {
        this.render(detState.container);
      }
    },

    nextQuestion: function () {
      if (detState.currentIndex < detState.questions.length - 1) {
        detState.currentIndex++;
      } else {
        detState.viewMode = "summary";
        if (detState.score === detState.questions.length && detState.questions.length >= 3) {
          unlockDetectiveBadge(buildDetectiveBadge(
            "badge_case_closed",
            "Case Closed Master",
            "Menjawab benar semua pertanyaan Chat Detective",
            "Skor sempurna " + detState.score + " / " + detState.questions.length + ".",
            detState.questions[0].evidenceMsgId
          ));
        }
        if (MM.Mimi && MM.Mimi.implemented && typeof MM.Mimi.notify === "function") {
          MM.Mimi.notify("detective_finished", { score: detState.score, total: detState.questions.length });
        }
      }
      if (detState.container) {
        this.render(detState.container);
      }
    },

    replay: function () {
      this.prepare();
      if (MM.Mimi && MM.Mimi.implemented && typeof MM.Mimi.notify === "function") {
        MM.Mimi.notify("detective_replayed", {});
      }
      if (detState.container) {
        this.render(detState.container);
      }
    },

    render: function (container) {
      if (!container) return;
      detState.container = container;
      clearEl(container);

      var report = MM.Stats && MM.Stats.getReport ? MM.Stats.getReport() : null;
      if (!report) {
        var emptyCard = el("div", "mm-phase-card");
        emptyCard.appendChild(el("span", "mm-phase-tag", "Chat Detective"));
        emptyCard.appendChild(el("h2", "", "Kuis Berbasis Bukti Arsip"));
        emptyCard.appendChild(el("p", "", "Unggah arsip .txt WhatsApp terlebih dahulu untuk memulai kuis interaktif Chat Detective."));
        container.appendChild(emptyCard);
        return;
      }

      if (!detState.prepared) {
        this.prepare();
      }

      var questions = detState.questions;
      var shell = el("div", "mm-det-shell");

      // Header kuis
      var header = el("div", "mm-det-header");
      var hInfo = el("div", "mm-det-header-info");
      hInfo.appendChild(el("span", "mm-phase-tag", "CHAT DETECTIVE \u2022 KUIS BUKTI ARSIP"));
      hInfo.appendChild(el(
        "div",
        "mm-det-header-sub",
        questions.length > 0
          ? (questions.length + " pertanyaan terverifikasi \u2022 Skor saat ini: " + detState.score + " / " + questions.length)
          : "Data arsip belum cukup untuk membangkitkan pertanyaan objektif"
      ));
      header.appendChild(hInfo);

      var badgeCount = this.getUnlockedRewards().length;
      header.appendChild(el("span", "mm-det-score-pill", "Badge Terbuka: " + badgeCount));
      shell.appendChild(header);

      if (questions.length === 0) {
        var noQCard = el("div", "mm-phase-card");
        noQCard.appendChild(el("h2", "", "Pertanyaan Belum Dapat Dibuat"));
        noQCard.appendChild(el(
          "p",
          "",
          "Arsip ini belum memiliki cukup fakta yang dapat diverifikasi secara objektif (misalnya minimal beberapa pesan dengan tanggal valid). Chat Detective tidak akan mengarang pertanyaan tebakan."
        ));
        shell.appendChild(noQCard);
        container.appendChild(shell);
        return;
      }

      if (detState.viewMode === "summary") {
        this.renderSummaryView(shell, questions);
      } else {
        this.renderQuestionView(shell, questions);
      }

      if (detState.skippedCategories.length > 0) {
        var note = el("div", "mm-wrap-skip-note");
        note.appendChild(el("strong", "", "Kategori soal yang dilewati karena data belum cukup atau seri: "));
        note.appendChild(doc.createTextNode(detState.skippedCategories.join(" \u2022 ")));
        shell.appendChild(note);
      }

      container.appendChild(shell);
    },

    renderQuestionView: function (shell, questions) {
      var idx = detState.currentIndex;
      var total = questions.length;
      var q = questions[idx];
      var ans = detState.answers[idx] || null;

      // Progress bar
      var progWrap = el("div", "mm-det-progress-wrap");
      var progMeta = el("div", "mm-det-progress-meta");
      progMeta.appendChild(el("span", "", "Pertanyaan " + (idx + 1) + " dari " + total));
      progMeta.appendChild(el("span", "mm-det-diff-badge lvl-" + q.difficulty, getDifficultyLabel(q.difficulty)));
      progWrap.appendChild(progMeta);

      var track = el("div", "mm-det-progress-track");
      var fill = el("div", "mm-det-progress-fill");
      var doneSteps = ans ? (idx + 1) : idx;
      fill.style.width = Math.max(8, Math.round((doneSteps / total) * 100)) + "%";
      track.appendChild(fill);
      progWrap.appendChild(track);
      shell.appendChild(progWrap);

      // Question card
      var card = el("article", "mm-det-card");
      card.appendChild(el("div", "mm-det-category", q.category));
      card.appendChild(el("h2", "mm-det-prompt", q.prompt));

      var optList = el("div", "mm-det-options");
      var letters = ["A", "B", "C", "D"];

      for (var i = 0; i < q.options.length; i++) {
        var btn = el("button", "mm-det-opt-btn");
        btn.type = "button";
        btn.disabled = Boolean(ans);

        if (ans) {
          if (i === q.correctIndex) {
            btn.classList.add("is-correct");
          } else if (i === ans.selectedIndex && !ans.isCorrect) {
            btn.classList.add("is-wrong");
          } else {
            btn.classList.add("is-muted");
          }
        }

        btn.appendChild(el("span", "mm-det-opt-key", letters[i] || String(i + 1)));
        btn.appendChild(el("span", "mm-det-opt-text", q.options[i]));

        if (!ans) {
          (function (choiceIdx) {
            btn.addEventListener("click", function () {
              MM.Detective.submitAnswer(choiceIdx);
            });
          })(i);
        }

        optList.appendChild(btn);
      }
      card.appendChild(optList);

      // Reveal jawaban & bukti setelah pengguna menjawab
      if (ans) {
        var reveal = el("div", "mm-det-reveal " + (ans.isCorrect ? "is-right" : "is-wrong"));
        reveal.appendChild(el("div", "mm-det-reveal-head", ans.isCorrect ? "Jawaban Benar!" : "Jawaban Sebenarnya: " + q.options[q.correctIndex]));
        reveal.appendChild(el("p", "mm-det-reveal-quip", ans.quip));
        reveal.appendChild(el("p", "mm-det-reveal-exp", q.explanation));

        if (ans.isCorrect && q.badge) {
          var badgeNotice = el("div", "mm-det-badge-unlock");
          badgeNotice.appendChild(createZoneSvgIcon("badge", 22));
          badgeNotice.appendChild(el("span", "", "Detective Badge Terbuka: " + q.badge.title));
          reveal.appendChild(badgeNotice);
        }

        reveal.appendChild(buildDetectiveEvidenceCard(q));

        var nextRow = el("div", "mm-det-next-row");
        var nextBtn = el(
          "button",
          "mm-btn mm-btn-primary",
          idx >= total - 1 ? "Lihat Hasil Investigasi \u2192" : "Pertanyaan Berikutnya \u2192"
        );
        nextBtn.type = "button";
        nextBtn.addEventListener("click", function () {
          MM.Detective.nextQuestion();
        });
        nextRow.appendChild(nextBtn);
        reveal.appendChild(nextRow);

        card.appendChild(reveal);
      }

      shell.appendChild(card);
    },

    renderSummaryView: function (shell, questions) {
      var total = questions.length;
      var rank = getDetectiveRank(detState.score, total);

      var summaryCard = el("div", "mm-det-summary-card");
      summaryCard.appendChild(el("span", "mm-phase-tag", "HASIL INVESTIGASI"));
      summaryCard.appendChild(el("h2", "mm-det-summary-title", rank.title));
      summaryCard.appendChild(el("div", "mm-det-summary-score", detState.score + " / " + total + " Benar"));
      summaryCard.appendChild(el("p", "mm-det-summary-desc", rank.desc));

      var actRow = el("div", "mm-det-summary-actions");
      var replayBtn = el("button", "mm-btn mm-btn-primary", "Main Sesi Baru");
      replayBtn.type = "button";
      replayBtn.addEventListener("click", function () {
        MM.Detective.replay();
      });
      actRow.appendChild(replayBtn);

      var toChatBtn = el("button", "mm-btn mm-btn-ghost", "Kembali ke Chat Room");
      toChatBtn.type = "button";
      toChatBtn.addEventListener("click", function () {
        if (MM.UI && MM.UI.switchTab) MM.UI.switchTab("chat");
      });
      actRow.appendChild(toChatBtn);
      summaryCard.appendChild(actRow);

      shell.appendChild(summaryCard);

      // Badge yang berhasil dibuka
      var unlocked = this.getUnlockedRewards();
      if (unlocked.length > 0) {
        var bSec = el("div", "mm-det-section");
        bSec.appendChild(el("h3", "mm-det-sec-title", "Detective Badge yang Terbuka"));
        var bGrid = el("div", "mm-det-badge-grid");
        for (var bi = 0; bi < unlocked.length; bi++) {
          var b = unlocked[bi];
          var bCard = el("div", "mm-det-badge-card");
          var bIcon = el("div", "mm-det-badge-icon");
          bIcon.appendChild(createZoneSvgIcon("badge", 28));
          bCard.appendChild(bIcon);
          var bText = el("div", "mm-det-badge-text");
          bText.appendChild(el("strong", "", b.title));
          bText.appendChild(el("span", "", b.subtitle));
          bCard.appendChild(bText);
          bGrid.appendChild(bCard);
        }
        bSec.appendChild(bGrid);
        shell.appendChild(bSec);
      }

      // Daftar tinjauan seluruh bukti pertanyaan
      var revSec = el("div", "mm-det-section");
      revSec.appendChild(el("h3", "mm-det-sec-title", "Tinjauan Jawaban & Bukti Arsip"));
      var revList = el("div", "mm-det-review-list");

      for (var i = 0; i < questions.length; i++) {
        var q = questions[i];
        var a = detState.answers[i];
        var item = el("div", "mm-det-review-item " + (a && a.isCorrect ? "is-right" : "is-wrong"));

        var top = el("div", "mm-det-review-top");
        top.appendChild(el("strong", "", (i + 1) + ". " + q.category));
        top.appendChild(el("span", "mm-det-review-status", (a && a.isCorrect) ? "Benar" : "Jawaban: " + q.options[q.correctIndex]));
        item.appendChild(top);

        item.appendChild(el("div", "mm-det-review-q", q.prompt));
        item.appendChild(el("div", "mm-det-review-exp", q.explanation));

        if (typeof q.evidenceMsgId === "number" && q.evidenceMsgId >= 0) {
          item.appendChild(createJumpBtn(q.evidenceMsgId, "Buka Bukti di Chat"));
        }
        revList.appendChild(item);
      }

      revSec.appendChild(revList);
      shell.appendChild(revSec);
    },

    reset: function () {
      detState.prepared = false;
      detState.questions = [];
      detState.skippedCategories = [];
      detState.currentIndex = 0;
      detState.score = 0;
      detState.answers = [];
      detState.unlockedBadges = {};
      detState.viewMode = "quiz";
      if (detState.container) {
        clearEl(detState.container);
      }
    }
  };

  /* ------------------------------------------------------------------------
     MODUL 7: DYNAMIC COLLECTIBLE SYSTEM (MM.Collectibles) - Phase 7
     4 Jenis Collectible: Memory Envelope, Memory Cassette, Detective Badge,
     dan Memory Ticket (100% dinamis, tanpa koin/diamond/XP generik)
     ------------------------------------------------------------------------ */

  var COL_KIND_META = {
    envelope: { label: "Memory Envelope", plural: "Memory Envelopes" },
    cassette: { label: "Memory Cassette", plural: "Memory Cassettes" },
    badge: { label: "Detective Badge", plural: "Detective Badges" },
    ticket: { label: "Memory Ticket", plural: "Memory Tickets" }
  };

  var colState = {
    prepared: false,
    container: null,
    items: [],
    itemMap: {},
    unlockedIds: {},
    filterKind: "all",     // "all" | "unlocked" | "locked" | "envelope" | "cassette" | "badge" | "ticket"
    activeModalId: null
  };

  function createCollectibleIllustration(kind, size) {
    var s = size || 52;
    var svg = svgEl("svg", {
      viewBox: "0 0 64 64",
      width: String(s),
      height: String(s),
      fill: "none"
    });

    if (kind === "envelope") {
      svg.appendChild(svgEl("rect", {
        x: "6", y: "14", width: "52", height: "36", rx: "6",
        fill: "#fff6fa", stroke: "currentColor", "stroke-width": "2.6"
      }));
      svg.appendChild(svgEl("path", {
        d: "M8 17L32 35L56 17",
        stroke: "currentColor", "stroke-width": "2.6", "stroke-linecap": "round", "stroke-linejoin": "round"
      }));
      svg.appendChild(svgEl("circle", {
        cx: "32", cy: "35", r: "6",
        fill: "#f7c8d8", stroke: "currentColor", "stroke-width": "2"
      }));
      svg.appendChild(svgEl("path", {
        d: "M32 31.8L33 34L35.3 34.3L33.6 35.8L34 38L32 36.9L30 38L30.4 35.8L28.7 34.3L31 34L32 31.8Z",
        fill: "currentColor"
      }));
    } else if (kind === "cassette") {
      svg.appendChild(svgEl("rect", {
        x: "6", y: "15", width: "52", height: "34", rx: "5",
        fill: "#efeafd", stroke: "currentColor", "stroke-width": "2.6"
      }));
      svg.appendChild(svgEl("rect", {
        x: "12", y: "21", width: "40", height: "16", rx: "3",
        fill: "#ffffff", stroke: "currentColor", "stroke-width": "1.8"
      }));
      svg.appendChild(svgEl("circle", {
        cx: "22", cy: "29", r: "4.5",
        fill: "#f7c8d8", stroke: "currentColor", "stroke-width": "2"
      }));
      svg.appendChild(svgEl("circle", {
        cx: "42", cy: "29", r: "4.5",
        fill: "#f7c8d8", stroke: "currentColor", "stroke-width": "2"
      }));
      svg.appendChild(svgEl("path", {
        d: "M22 33.5H42",
        stroke: "currentColor", "stroke-width": "2"
      }));
      svg.appendChild(svgEl("path", {
        d: "M16 49L19 42H45L48 49",
        stroke: "currentColor", "stroke-width": "2", "stroke-linejoin": "round"
      }));
    } else if (kind === "badge") {
      svg.appendChild(svgEl("path", {
        d: "M22 36L17 56L32 49L47 56L42 36",
        fill: "#f7c8d8", stroke: "currentColor", "stroke-width": "2.4", "stroke-linejoin": "round"
      }));
      svg.appendChild(svgEl("circle", {
        cx: "32", cy: "25", r: "16",
        fill: "#efeafd", stroke: "currentColor", "stroke-width": "2.6"
      }));
      svg.appendChild(svgEl("path", {
        d: "M32 14.5L35 20.8L42 21.8L37 26.6L38.2 33.5L32 30.2L25.8 33.5L27 26.6L22 21.8L29 20.8L32 14.5Z",
        fill: "currentColor"
      }));
    } else {
      // ticket
      svg.appendChild(svgEl("path", {
        d: "M7 20C7 17.8 8.8 16 11 16H53C55.2 16 57 17.8 57 20V26A5 5 0 0 0 57 38V44C57 46.2 55.2 48 53 48H11C8.8 48 7 46.2 7 44V38A5 5 0 0 0 7 26V20Z",
        fill: "#fdf3e7", stroke: "currentColor", "stroke-width": "2.6", "stroke-linejoin": "round"
      }));
      svg.appendChild(svgEl("path", {
        d: "M23 20V44",
        stroke: "currentColor", "stroke-width": "2", "stroke-dasharray": "3.5 3.5"
      }));
      svg.appendChild(svgEl("path", {
        d: "M31 27H47M31 34H43",
        stroke: "currentColor", "stroke-width": "2.4", "stroke-linecap": "round"
      }));
      svg.appendChild(svgEl("circle", {
        cx: "15", cy: "32", r: "3.2",
        fill: "#f7c8d8", stroke: "currentColor", "stroke-width": "1.8"
      }));
    }

    return svg;
  }

  function registerCollectibleItem(list, map, item) {
    if (!item || !item.id || map[item.id]) return;
    map[item.id] = item;
    list.push(item);
    if (item.autoUnlocked) {
      colState.unlockedIds[item.id] = true;
    }
  }

  function buildDynamicCollectibleCatalog(report) {
    var list = [];
    var map = {};
    var suff = report.sufficiency;

    // ----------------------------------------------------------------------
    // 1. MEMORY ENVELOPES (Kutipan asli, tanggal, pengirim)
    // ----------------------------------------------------------------------
    var firstId = report.timeline.firstUserMsgId >= 0 ? report.timeline.firstUserMsgId : 0;
    var firstMsg = MM.Database.getById(firstId);
    if (firstMsg) {
      registerCollectibleItem(list, map, {
        id: "adv_beginning",
        kind: "envelope",
        name: "Surat Pembuka Arsip",
        description: "Mengabadikan pesan pertama yang mengawali seluruh catatan percakapan di arsip ini.",
        unlockCondition: "Buka reward di Memory Adventure (Zona 01: The Beginning)",
        sourceTab: "adventure",
        sourceLabel: "Buka di Memory Adventure",
        dateText: fmtDate(firstMsg.dateKey, firstMsg.dayOfWeek) + (firstMsg.timeLabel ? " \u2022 " + firstMsg.timeLabel : ""),
        sender: firstMsg.sender || "Sistem WhatsApp",
        quote: firstMsg.text ? truncateText(firstMsg.text, 180) : (firstMsg.attachmentName ? "[Lampiran: " + firstMsg.attachmentName + "]" : "(pesan media)"),
        metaDetail: "Pesan urutan #" + (firstMsg.id + 1) + " dalam arsip.",
        msgId: firstMsg.id,
        autoUnlocked: false
      });
    }

    if (report.averages.longestMessage && report.averages.longestMessage.charCount >= 80) {
      var lm = report.averages.longestMessage;
      var lmMsg = MM.Database.getById(lm.msgId);
      if (lmMsg) {
        registerCollectibleItem(list, map, {
          id: "env_longest_msg",
          kind: "envelope",
          name: "Surat Panjang Penuh Cerita",
          description: "Pesan terpanjang yang berhasil ditemukan di arsip dengan total " + fmtNum(lm.charCount) + " karakter.",
          unlockCondition: "Otomatis terbuka untuk arsip dengan pesan >= 80 karakter",
          sourceTab: null,
          dateText: fmtDate(lmMsg.dateKey, lmMsg.dayOfWeek) + (lmMsg.timeLabel ? " \u2022 " + lmMsg.timeLabel : ""),
          sender: lm.sender,
          quote: truncateText(lmMsg.text || "", 200),
          metaDetail: fmtNum(lm.wordCount) + " kata \u2022 " + fmtNum(lm.charCount) + " karakter.",
          msgId: lm.msgId,
          autoUnlocked: true
        });
      }
    }

    if (report.midnight.totalCount > 0 && report.midnight.latestNightMsgId >= 0) {
      var nightMsg = MM.Database.getById(report.midnight.latestNightMsgId);
      if (nightMsg) {
        registerCollectibleItem(list, map, {
          id: "env_latest_night",
          kind: "envelope",
          name: "Surat Paling Larut",
          description: "Kutipan percakapan yang tercatat paling larut di jendela tengah malam (22:00 - 04:59).",
          unlockCondition: "Otomatis terbuka saat arsip memiliki aktivitas jam malam",
          sourceTab: null,
          dateText: fmtDate(nightMsg.dateKey, nightMsg.dayOfWeek) + " \u2022 " + nightMsg.timeLabel,
          sender: nightMsg.sender || "Arsip",
          quote: truncateText(nightMsg.text || "", 180),
          metaDetail: "Terekam pada pukul " + nightMsg.timeLabel + ".",
          msgId: nightMsg.id,
          autoUnlocked: true
        });
      }
    }

    // ----------------------------------------------------------------------
    // 2. MEMORY CASSETTES (Periode atau pola chatting dari statistik)
    // ----------------------------------------------------------------------
    if (report.timeline.activeDaysCount >= 3 && report.totals.userMessages >= 15) {
      registerCollectibleItem(list, map, {
        id: "cas_daily_updates",
        kind: "cassette",
        name: "Daily Updates",
        description: "Rekaman ritme obrolan harian sepanjang " + fmtNum(report.timeline.activeDaysCount) + " hari aktif.",
        unlockCondition: "Otomatis terbuka untuk arsip aktif >= 3 hari & >= 15 pesan",
        sourceTab: null,
        dateText: report.timeline.startDateKey
          ? (fmtDate(report.timeline.startDateKey) + " s/d " + fmtDate(report.timeline.endDateKey))
          : "Rentang Arsip",
        sender: fmtNum(report.participants.length) + " pengirim",
        quote: "Rata-rata " + report.timeline.avgMessagesPerActiveDay + " pesan per hari aktif \u2022 jam paling ramai " + fmtHourRange(report.peaks.mostActiveHour.hour) + ".",
        metaDetail: "Gaya arsip: " + report.playfulLabel.title + ".",
        msgId: firstId,
        autoUnlocked: true
      });
    }

    if (report.midnight.totalCount > 0) {
      var mnSampleId = report.midnight.latestNightMsgId >= 0
        ? report.midnight.latestNightMsgId
        : (report.midnight.sampleMsgIds && report.midnight.sampleMsgIds.length > 0 ? report.midnight.sampleMsgIds[0] : -1);
      registerCollectibleItem(list, map, {
        id: "adv_midnight",
        kind: "cassette",
        name: "Midnight Talks",
        description: "Kompilasi aktivitas percakapan pada jam malam (22:00 - 04:59) sebanyak " + fmtNum(report.midnight.totalCount) + " pesan.",
        unlockCondition: "Buka reward di Memory Adventure (Zona 03: Midnight Zone)",
        sourceTab: "adventure",
        sourceLabel: "Buka di Memory Adventure",
        dateText: "22:00 - 04:59",
        sender: report.midnight.topSender || "Penjaga Malam",
        quote: report.midnight.sharePct + "% dari seluruh pesan arsip terkirim di zona tengah malam.",
        metaDetail: report.midnight.topSender
          ? ("Pengirim malam tersibuk: " + report.midnight.topSender + " (" + fmtNum(report.midnight.topSenderCount) + " pesan).")
          : "Terekam dari aktivitas jam malam.",
        msgId: mnSampleId,
        autoUnlocked: false
      });
    }

    if (suff.hasEnoughLaughs) {
      var topCat = report.laughStats.categories.length > 0 ? report.laughStats.categories[0].label : "tawa";
      registerCollectibleItem(list, map, {
        id: "cas_laugh_mix",
        kind: "cassette",
        name: "Laugh Mixtape",
        description: "Merekam " + fmtNum(report.laughStats.totalMessagesWithLaugh) + " pesan yang memuat ekspresi tawa (" + report.laughStats.laughMessagePct + "%).",
        unlockCondition: "Otomatis terbuka saat >= 3 pesan memuat ekspresi tawa",
        sourceTab: null,
        dateText: "Gaya Dominan: " + topCat,
        sender: report.laughStats.topSender || "Semua Pengirim",
        quote: "Total " + fmtNum(report.laughStats.totalLaughTokens) + " penanda tawa terdeteksi di seluruh arsip.",
        metaDetail: report.laughStats.topSender
          ? ("Paling sering tertawa: " + report.laughStats.topSender + " (" + fmtNum(report.laughStats.topSenderCount) + " pesan).")
          : "Diukur dari kata & emoji tawa.",
        msgId: report.laughStats.sampleMsgIds.length > 0 ? report.laughStats.sampleMsgIds[0] : -1,
        autoUnlocked: true
      });
    }

    if (report.behavior.totalDoubleTexts >= 5 && report.behavior.topDoubleTexter) {
      var dt = report.behavior.topDoubleTexter;
      registerCollectibleItem(list, map, {
        id: "cas_burst_rhythm",
        kind: "cassette",
        name: "Double Text Beat",
        description: "Pola kirim beruntun cepat (jeda <= 5 menit) sebanyak " + fmtNum(report.behavior.totalDoubleTexts) + " kali.",
        unlockCondition: "Otomatis terbuka saat >= 5 pesan beruntun terdeteksi",
        sourceTab: null,
        dateText: "Rekor beruntun: " + fmtNum(dt.burstMax) + " bubble",
        sender: dt.name,
        quote: dt.name + " memegang rekor " + fmtNum(dt.burstMax) + " pesan berturut-turut dalam satu napas obrolan.",
        metaDetail: "Total " + fmtNum(report.behavior.totalDoubleTexts) + " pesan double-text.",
        msgId: -1,
        autoUnlocked: true
      });
    }

    // ----------------------------------------------------------------------
    // 3. DETECTIVE BADGES (Pencapaian eksplorasi & Chat Detective)
    // ----------------------------------------------------------------------
    if (firstMsg) {
      registerCollectibleItem(list, map, {
        id: "badge_first_investigator",
        kind: "badge",
        name: "First Investigator",
        description: "Berhasil melacak asal-usul pesan pertama arsip pada tantangan Chat Detective.",
        unlockCondition: "Jawab benar soal First Message di Chat Detective",
        sourceTab: "detective",
        sourceLabel: "Mainkan Chat Detective",
        dateText: fmtDate(firstMsg.dateKey),
        sender: firstMsg.sender || "Sistem",
        quote: "\"" + truncateText(firstMsg.text || "(pesan awal)", 120) + "\"",
        metaDetail: "Penghargaan investigasi pembuka arsip.",
        msgId: firstMsg.id,
        autoUnlocked: false
      });
    }

    if (report.midnight.totalCount >= 5) {
      registerCollectibleItem(list, map, {
        id: "badge_midnight_detective",
        kind: "badge",
        name: "Midnight Detective",
        description: "Mampu menebak akurat kebiasaan percakapan larut malam (22:00 - 04:59) di Chat Detective.",
        unlockCondition: "Jawab benar soal Midnight Habits di Chat Detective",
        sourceTab: "detective",
        sourceLabel: "Mainkan Chat Detective",
        dateText: "22:00 - 04:59",
        sender: report.midnight.topSender || "Zona Malam",
        quote: fmtNum(report.midnight.totalCount) + " pesan tercatat di jam tengah malam.",
        metaDetail: "Penghargaan investigasi zona malam.",
        msgId: report.midnight.latestNightMsgId,
        autoUnlocked: false
      });
    }

    var topWords = (report.words && report.words.topWords) || [];
    if (topWords.length >= 4 && topWords[0].count > topWords[1].count) {
      registerCollectibleItem(list, map, {
        id: "badge_word_sleuth",
        kind: "badge",
        name: "Word Sleuth",
        description: "Menebak tepat kosakata andalan yang paling sering muncul di obrolan.",
        unlockCondition: "Jawab benar soal Most Used Words di Chat Detective",
        sourceTab: "detective",
        sourceLabel: "Mainkan Chat Detective",
        dateText: "Kosakata Arsip",
        sender: "Top #1",
        quote: "Kata \"" + topWords[0].word + "\" muncul " + fmtNum(topWords[0].count) + " kali.",
        metaDetail: "Penghargaan pelacak kosakata.",
        msgId: topWords[0].sampleMsgId,
        autoUnlocked: false
      });
    }

    var callWords = (report.details && report.details.callWords) || [];
    var hasDetailsData = report.totals.userMessages >= 3 && (callWords.length > 0 || topWords.length > 0 || Boolean(report.peaks.mostActiveDay));
    if (hasDetailsData) {
      registerCollectibleItem(list, map, {
        id: "adv_details",
        kind: "badge",
        name: "Penjelajah Detail Kecil",
        description: "Membuka tabir panggilan, kata unik, dan kebiasaan kecil komunikasi dari arsip.",
        unlockCondition: "Buka reward di Memory Adventure (Zona 04: The Little Details)",
        sourceTab: "adventure",
        sourceLabel: "Buka di Memory Adventure",
        dateText: fmtNum(report.timeline.activeDaysCount) + " hari aktif",
        sender: report.participants.length > 0 ? report.participants[0].name : "Arsip",
        quote: callWords.length > 0
          ? ("Panggilan \"" + callWords[0].word + "\" muncul " + fmtNum(callWords[0].count) + " kali.")
          : (topWords.length > 0 ? ("Kata andalan \"" + topWords[0].word + "\" (" + fmtNum(topWords[0].count) + "x).") : "Kebiasaan komunikasi arsip."),
        metaDetail: fmtNum(report.totals.totalWords) + " kata dianalisis.",
        msgId: callWords.length > 0 ? callWords[0].sampleMsgId : (topWords.length > 0 ? topWords[0].sampleMsgId : -1),
        autoUnlocked: false
      });
    }

    if (report.totals.userMessages >= 10) {
      registerCollectibleItem(list, map, {
        id: "badge_case_closed",
        kind: "badge",
        name: "Case Closed Master",
        description: "Meraih skor sempurna dalam satu sesi kuis Chat Detective (>= 3 pertanyaan).",
        unlockCondition: "Raih skor 100% di Chat Detective (minimal 3 soal)",
        sourceTab: "detective",
        sourceLabel: "Mainkan Chat Detective",
        dateText: "Sesi Sempurna",
        sender: "Detektif Arsip",
        quote: "Seluruh bukti arsip berhasil ditebak tanpa salah.",
        metaDetail: "Penghargaan tertinggi Chat Detective.",
        msgId: -1,
        autoUnlocked: false
      });
    }

    // ----------------------------------------------------------------------
    // 4. MEMORY TICKETS (Fakta unik dari arsip)
    // ----------------------------------------------------------------------
    if (report.peaks.mostActiveDay && report.peaks.mostActiveDay.count >= 5) {
      var md = report.peaks.mostActiveDay;
      registerCollectibleItem(list, map, {
        id: "tkt_most_active_day",
        kind: "ticket",
        name: "Most Active Day",
        description: "Tiket kenangan untuk satu hari dengan lonjakan percakapan tertinggi sepanjang arsip.",
        unlockCondition: "Otomatis terbuka saat ada hari dengan >= 5 pesan",
        sourceTab: null,
        dateText: fmtDate(md.dateKey),
        sender: fmtNum(md.count) + " pesan",
        quote: "Pada " + fmtDate(md.dateKey) + ", tercatat " + fmtNum(md.count) + " pesan dalam satu hari penuh.",
        metaDetail: "Puncak harian #1 dalam arsip.",
        msgId: md.firstMsgId,
        autoUnlocked: true
      });
    }

    if (suff.hasLongConversation && report.conversations.longestSession) {
      var ls = report.conversations.longestSession;
      registerCollectibleItem(list, map, {
        id: "tkt_longest_conv",
        kind: "ticket",
        name: "Longest Conversation",
        description: "Tiket maraton obrolan untuk sesi bersambung terpanjang tanpa jeda > 60 menit.",
        unlockCondition: "Otomatis terbuka saat ada sesi >= 10 pesan bersambung",
        sourceTab: null,
        dateText: fmtDate(ls.dateKey),
        sender: ls.starter || "Maraton",
        quote: fmtNum(ls.messageCount) + " pesan mengalir berturut-turut dalam durasi sekitar " + fmtNum(ls.durationMinutes) + " menit.",
        metaDetail: "Dimulai oleh " + (ls.starter || "pengirim") + ".",
        msgId: ls.startMsgId,
        autoUnlocked: true
      });
    }

    if (report.conversations.funnyCandidates.length > 0 || report.laughStats.totalMessagesWithLaugh > 0) {
      var funnySampleId = report.conversations.funnyCandidates.length > 0
        ? report.conversations.funnyCandidates[0].msgId
        : (report.laughStats.sampleMsgIds.length > 0 ? report.laughStats.sampleMsgIds[0] : -1);
      var funnyMsg = funnySampleId >= 0 ? MM.Database.getById(funnySampleId) : null;
      registerCollectibleItem(list, map, {
        id: "adv_funny",
        kind: "ticket",
        name: "Tiket Pojok Tawa",
        description: "Tiket hiburan resmi dari penemuan momen & pola tawa di arsip.",
        unlockCondition: "Buka reward di Memory Adventure (Zona 02: The Funny Corner)",
        sourceTab: "adventure",
        sourceLabel: "Buka di Memory Adventure",
        dateText: funnyMsg ? fmtDate(funnyMsg.dateKey) : "Pojok Tawa",
        sender: funnyMsg && funnyMsg.sender ? funnyMsg.sender : "Arsip",
        quote: funnyMsg ? ("\"" + truncateText(funnyMsg.text || "", 150) + "\"") : (fmtNum(report.laughStats.totalMessagesWithLaugh) + " pesan bertanda tawa."),
        metaDetail: fmtNum(report.laughStats.totalMessagesWithLaugh) + " pesan tawa (" + report.laughStats.laughMessagePct + "%).",
        msgId: funnySampleId,
        autoUnlocked: false
      });
    }

    if (suff.hasMultipleMonths && report.peaks.mostActiveMonth) {
      var pm = report.peaks.mostActiveMonth;
      registerCollectibleItem(list, map, {
        id: "tkt_most_active_month",
        kind: "ticket",
        name: "Most Active Month",
        description: "Tiket edisi bulan tersibuk sepanjang rentang kalender arsip.",
        unlockCondition: "Otomatis terbuka untuk arsip >= 2 bulan kalender",
        sourceTab: null,
        dateText: fmtMonth(pm.monthKey, false),
        sender: fmtNum(pm.count) + " pesan",
        quote: fmtMonth(pm.monthKey, false) + " mencatat " + fmtNum(pm.count) + " pesan — tertinggi dibanding bulan lain.",
        metaDetail: "Puncak bulanan arsip.",
        msgId: pm.sampleMsgId,
        autoUnlocked: true
      });
    }

    return { list: list, map: map };
  }

  function syncFromOtherModules() {
    // Sinkronisasi satu arah tanpa duplikasi dari MM.Adventure & MM.Detective
    if (MM.Adventure && typeof MM.Adventure.getUnlockedRewards === "function") {
      var advRewards = MM.Adventure.getUnlockedRewards();
      for (var i = 0; i < advRewards.length; i++) {
        MM.Collectibles.unlockFromAdventure(advRewards[i]);
      }
    }
    if (MM.Detective && typeof MM.Detective.getUnlockedRewards === "function") {
      var detBadges = MM.Detective.getUnlockedRewards();
      for (var j = 0; j < detBadges.length; j++) {
        MM.Collectibles.unlockFromDetective(detBadges[j]);
      }
    }
  }

  function mergeExternalReward(reward, sourceTab, sourceLabel) {
    if (!reward || !reward.id) return;
    if (!colState.prepared) {
      MM.Collectibles.prepare();
    }
    colState.unlockedIds[reward.id] = true;
    if (!colState.itemMap[reward.id]) {
      var created = {
        id: reward.id,
        kind: reward.kind || "badge",
        name: reward.title || "Penghargaan Arsip",
        description: reward.subtitle || "Diperoleh dari aktivitas arsip.",
        unlockCondition: "Diperoleh dari " + (sourceTab === "adventure" ? "Memory Adventure" : "Chat Detective"),
        sourceTab: sourceTab,
        sourceLabel: sourceLabel,
        dateText: reward.subtitle || "-",
        sender: reward.sender || "Arsip",
        quote: reward.quote || "",
        metaDetail: "Tercatat langsung saat eksplorasi.",
        msgId: typeof reward.msgId === "number" ? reward.msgId : -1,
        autoUnlocked: false
      };
      colState.itemMap[created.id] = created;
      colState.items.push(created);
    }
  }

  function buildCollectibleModal(item, isUnlocked) {
    var backdrop = el("div", "mm-col-modal-backdrop");
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-label", item.name);

    var modal = el("div", "mm-col-modal kind-" + item.kind);

    var closeTop = el("button", "mm-col-modal-close", "\u00D7");
    closeTop.type = "button";
    closeTop.setAttribute("aria-label", "Tutup detail");
    closeTop.addEventListener("click", function () {
      colState.activeModalId = null;
      MM.Collectibles.render(colState.container);
    });
    modal.appendChild(closeTop);

    var artBox = el("div", "mm-col-modal-art kind-" + item.kind + (isUnlocked ? "" : " is-locked"));
    artBox.appendChild(createCollectibleIllustration(item.kind, 72));
    modal.appendChild(artBox);

    var kindMeta = COL_KIND_META[item.kind] || { label: "Collectible" };
    modal.appendChild(el("span", "mm-col-kind-pill", kindMeta.label + (isUnlocked ? " \u2022 Terbuka" : " \u2022 Terkunci")));
    modal.appendChild(el("h2", "mm-col-modal-title", item.name));
    modal.appendChild(el("p", "mm-col-modal-desc", item.description));

    var metaBox = el("div", "mm-col-modal-meta");
    if (isUnlocked) {
      if (item.dateText) metaBox.appendChild(el("div", "mm-col-meta-line", "Waktu / Periode: " + item.dateText));
      if (item.sender) metaBox.appendChild(el("div", "mm-col-meta-line", "Pengirim / Subjek: " + item.sender));
      if (item.quote) metaBox.appendChild(el("div", "mm-col-modal-quote", item.quote));
      if (item.metaDetail) metaBox.appendChild(el("div", "mm-col-meta-line", item.metaDetail));
    } else {
      metaBox.appendChild(el("div", "mm-col-meta-line", "Syarat Membuka: " + item.unlockCondition));
    }
    modal.appendChild(metaBox);

    var actions = el("div", "mm-col-modal-actions");
    if (isUnlocked && typeof item.msgId === "number" && item.msgId >= 0) {
      var jumpBtn = createJumpBtn(item.msgId, "Buka Sumber di Chat Room");
      jumpBtn.addEventListener("click", function () {
        colState.activeModalId = null;
      });
      actions.appendChild(jumpBtn);
    } else if (!isUnlocked && item.sourceTab) {
      var goBtn = el("button", "mm-btn mm-btn-primary", item.sourceLabel || "Buka Mode Terkait");
      goBtn.type = "button";
      goBtn.addEventListener("click", function () {
        colState.activeModalId = null;
        if (MM.UI && typeof MM.UI.switchTab === "function") {
          MM.UI.switchTab(item.sourceTab);
        }
      });
      actions.appendChild(goBtn);
    }

    var okBtn = el("button", "mm-btn mm-btn-ghost", "Tutup");
    okBtn.type = "button";
    okBtn.addEventListener("click", function () {
      colState.activeModalId = null;
      MM.Collectibles.render(colState.container);
    });
    actions.appendChild(okBtn);
    modal.appendChild(actions);

    backdrop.appendChild(modal);
    backdrop.addEventListener("click", function (e) {
      if (e.target === backdrop) {
        colState.activeModalId = null;
        MM.Collectibles.render(colState.container);
      }
    });

    return backdrop;
  }

  MM.Collectibles = {
    implemented: true,

    prepare: function () {
      colState.items = [];
      colState.itemMap = {};
      colState.unlockedIds = {};
      colState.filterKind = "all";
      colState.activeModalId = null;

      var report = MM.Stats && MM.Stats.getReport ? MM.Stats.getReport() : null;
      if (!report) {
        colState.prepared = false;
        return;
      }

      var built = buildDynamicCollectibleCatalog(report);
      colState.items = built.list;
      colState.itemMap = built.map;
      colState.prepared = true;

      syncFromOtherModules();
    },

    unlockFromAdventure: function (reward) {
      mergeExternalReward(reward, "adventure", "Buka di Memory Adventure");
    },

    unlockFromDetective: function (badge) {
      mergeExternalReward(badge, "detective", "Mainkan Chat Detective");
    },

    getSummary: function () {
      var unlockedCount = 0;
      var byKind = { envelope: 0, cassette: 0, badge: 0, ticket: 0 };
      for (var i = 0; i < colState.items.length; i++) {
        var it = colState.items[i];
        if (colState.unlockedIds[it.id]) {
          unlockedCount++;
          byKind[it.kind] = (byKind[it.kind] || 0) + 1;
        }
      }
      return {
        totalCount: colState.items.length,
        unlockedCount: unlockedCount,
        byKind: byKind
      };
    },

    openItem: function (itemId) {
      if (!colState.itemMap[itemId]) return;
      colState.activeModalId = itemId;
      if (MM.Mimi && MM.Mimi.implemented && typeof MM.Mimi.notify === "function") {
        var colSum = this.getSummary();
        MM.Mimi.notify("collectible_opened", {
          name: colState.itemMap[itemId].name,
          kind: colState.itemMap[itemId].kindLabel || colState.itemMap[itemId].kind || "",
          unlocked: Boolean(colState.unlockedIds[itemId]),
          unlockedCount: colSum.unlockedCount,
          totalCount: colSum.totalCount
        });
      }
      if (colState.container) {
        this.render(colState.container);
      }
    },

    closeModal: function () {
      if (colState.activeModalId !== null) {
        colState.activeModalId = null;
        if (colState.container) {
          this.render(colState.container);
        }
      }
    },

    render: function (container) {
      if (!container) return;
      colState.container = container;
      clearEl(container);

      var report = MM.Stats && MM.Stats.getReport ? MM.Stats.getReport() : null;
      if (!report) {
        var emptyCard = el("div", "mm-phase-card");
        emptyCard.appendChild(el("span", "mm-phase-tag", "Collection Room"));
        emptyCard.appendChild(el("h2", "", "Lemari Collectible Dinamis"));
        emptyCard.appendChild(el("p", "", "Unggah arsip .txt WhatsApp terlebih dahulu untuk membuka Memory Envelope, Memory Cassette, Detective Badge, dan Memory Ticket."));
        container.appendChild(emptyCard);
        return;
      }

      if (!colState.prepared) {
        this.prepare();
      } else {
        syncFromOtherModules();
      }

      var summary = this.getSummary();
      var shell = el("div", "mm-col-shell");

      // Header Collection Room
      var header = el("div", "mm-col-header");
      var hInfo = el("div", "mm-col-header-info");
      hInfo.appendChild(el("span", "mm-phase-tag", "COLLECTION ROOM \u2022 LEMARI KENANGAN"));
      hInfo.appendChild(el(
        "div",
        "mm-col-header-sub",
        summary.unlockedCount + " / " + summary.totalCount + " collectible terbuka dari arsip ini"
      ));
      header.appendChild(hInfo);

      var kindCounts = el("div", "mm-col-kind-counts");
      var kindsOrder = ["envelope", "cassette", "badge", "ticket"];
      for (var k = 0; k < kindsOrder.length; k++) {
        var kd = kindsOrder[k];
        kindCounts.appendChild(el(
          "span",
          "mm-col-count-chip kind-" + kd,
          COL_KIND_META[kd].label + ": " + (summary.byKind[kd] || 0)
        ));
      }
      header.appendChild(kindCounts);
      shell.appendChild(header);

      if (colState.items.length === 0) {
        var noItems = el("div", "mm-phase-card");
        noItems.appendChild(el("h2", "", "Belum Ada Collectible yang Bisa Dibuat"));
        noItems.appendChild(el("p", "", "Data arsip terlalu singkat untuk menghasilkan collectible tanpa mengarang fakta. Coba unggah arsip dengan beberapa pesan."));
        shell.appendChild(noItems);
        container.appendChild(shell);
        return;
      }

      // Filter bar
      var filters = [
        { id: "all", label: "Semua (" + colState.items.length + ")" },
        { id: "unlocked", label: "Terbuka (" + summary.unlockedCount + ")" },
        { id: "locked", label: "Terkunci (" + (colState.items.length - summary.unlockedCount) + ")" },
        { id: "envelope", label: "Envelope" },
        { id: "cassette", label: "Cassette" },
        { id: "badge", label: "Badge" },
        { id: "ticket", label: "Ticket" }
      ];

      var filterBar = el("div", "mm-col-filter-bar");
      for (var f = 0; f < filters.length; f++) {
        var flt = filters[f];
        var fBtn = el(
          "button",
          "mm-col-filter-btn" + (colState.filterKind === flt.id ? " is-active" : ""),
          flt.label
        );
        fBtn.type = "button";
        (function (filterId) {
          fBtn.addEventListener("click", function () {
            colState.filterKind = filterId;
            MM.Collectibles.render(colState.container);
          });
        })(flt.id);
        filterBar.appendChild(fBtn);
      }
      shell.appendChild(filterBar);

      // Grid collectible
      var filtered = colState.items.filter(function (item) {
        var isUn = Boolean(colState.unlockedIds[item.id]);
        if (colState.filterKind === "all") return true;
        if (colState.filterKind === "unlocked") return isUn;
        if (colState.filterKind === "locked") return !isUn;
        return item.kind === colState.filterKind;
      });

      if (filtered.length === 0) {
        shell.appendChild(el(
          "div",
          "mm-adv-empty-box",
          "Belum ada collectible pada filter ini. Jelajahi Memory Adventure atau mainkan Chat Detective untuk membuka koleksi lainnya."
        ));
      } else {
        var grid = el("div", "mm-col-grid");
        for (var i = 0; i < filtered.length; i++) {
          var item = filtered[i];
          var isUnlocked = Boolean(colState.unlockedIds[item.id]);

          var card = el(
            "article",
            "mm-col-card kind-" + item.kind + (isUnlocked ? " is-unlocked" : " is-locked")
          );

          var cardTop = el("div", "mm-col-card-top");
          cardTop.appendChild(el("span", "mm-col-kind-pill", COL_KIND_META[item.kind].label));
          cardTop.appendChild(el(
            "span",
            "mm-col-status-pill" + (isUnlocked ? " is-open" : ""),
            isUnlocked ? "Terbuka" : "Terkunci"
          ));
          card.appendChild(cardTop);

          var art = el("div", "mm-col-art");
          art.appendChild(createCollectibleIllustration(item.kind, 56));
          card.appendChild(art);

          card.appendChild(el("h3", "mm-col-card-title", item.name));
          card.appendChild(el(
            "p",
            "mm-col-card-desc",
            isUnlocked ? item.description : ("Syarat: " + item.unlockCondition)
          ));

          if (isUnlocked && item.quote) {
            card.appendChild(el("div", "mm-col-card-preview", truncateText(item.quote, 95)));
          }

          var cardFoot = el("div", "mm-col-card-foot");
          var openBtn = el(
            "button",
            "mm-btn " + (isUnlocked ? "mm-btn-primary" : "mm-btn-ghost") + " mm-col-open-btn",
            isUnlocked ? "Buka Detail" : "Lihat Syarat"
          );
          openBtn.type = "button";
          (function (targetId) {
            openBtn.addEventListener("click", function () {
              MM.Collectibles.openItem(targetId);
            });
          })(item.id);
          cardFoot.appendChild(openBtn);
          card.appendChild(cardFoot);

          grid.appendChild(card);
        }
        shell.appendChild(grid);
      }

      if (colState.activeModalId && colState.itemMap[colState.activeModalId]) {
        var activeItem = colState.itemMap[colState.activeModalId];
        shell.appendChild(buildCollectibleModal(activeItem, Boolean(colState.unlockedIds[activeItem.id])));
      }

      container.appendChild(shell);
    },

    reset: function () {
      colState.prepared = false;
      colState.items = [];
      colState.itemMap = {};
      colState.unlockedIds = {};
      colState.filterKind = "all";
      colState.activeModalId = null;
      if (colState.container) {
        clearEl(colState.container);
      }
    }
  };

  /* ------------------------------------------------------------------------
     MODUL 8: M.I.M.I. PERSONALITY ENGINE (MM.Mimi) - Phase 8 Enhanced
     Memory Intelligence & Memory Interpreter — Penjaga Arsip Jahil & Ekspresif:
     Menghasilkan celetukan dinamis, anti-ulang, reaktif lintas area,
     penemuan acak berbasis bukti nyata arsip, plus Mode AI Opsional.
     ------------------------------------------------------------------------ */

  var MIMI_AUTO_HIDE_MS = 9500;
  var MIMI_SCROLL_COOLDOWN_MS = 9000;
  var MIMI_WRAPPED_SLIDE_COOLDOWN_MS = 4500;

  var MIMI_LAUGH_RE = /(?:(?:wk){2,}|(?:kw){2,}|ha{2,}|he{2,}|hi{2,}|ngakak|lol+|lmao+|rofl+|\uD83D\uDE02|\uD83E\uDD23|\uD83D\uDE06|\uD83D\uDE39)/i;
  var MIMI_CALL_RE = /\b(sayang|sayangku|ayang|yank|beb|babe|baby|bby|hubby|wifey|cinta|kesayangan|honey|darling|sweetheart|mas|mbak|kak|kakak|abang|bang|adek|adik|dek|bocil|ndut|bestie|cantik|ganteng)\b/i;
  var MIMI_HEART_RE = /(?:\u2764|\uD83D\uDC95|\uD83D\uDC96|\uD83D\uDC97|\uD83D\uDC9D|\uD83E\uDEF6|\uD83D\uDE0D|\uD83D\uDE18|\uD83E\uDD70)/;
  var MIMI_DRAMA_RE = /(?:\uD83D\uDE2D|\uD83E\uDD7A|\uD83D\uDC94|\uD83D\uDE31|\uD83D\uDE29)/;
  var MIMI_URL_RE = /https?:\/\/[^\s]+/i;

  var mimiState = {
    prepared: false,
    container: null,
    activeTab: "chat",
    popupVisible: false,
    muted: false,
    autoHideTimer: null,
    isHovered: false,
    lastScrollPopupAt: 0,
    lastWrappedPopupAt: 0,
    seenScrollMsgIds: {},
    seenWrappedSlides: {},
    seenObsKeys: {},
    discoveredCount: 0,
    lastQuipByBucket: {},
    detectiveStreak: 0,
    commentsPool: [],
    commentCursor: 0,
    randomGemIds: [],
    randomGemCursor: 0,
    hasUnreadSurprise: false,
    currentLine: "",
    currentTag: "Penjaga Arsip",
    currentMood: "idle",
    currentQuote: "",
    currentJumpMsgId: -1,
    currentIsFresh: false,
    currentSource: "rule", // "rule" | "ai"
    showAiDrawer: false,
    aiConsented: false,
    aiIncludeSample: false,
    aiEndpoint: "",
    aiApiKey: "",          // Hanya disimpan sementara di RAM sesi
    aiModel: "gpt-4o-mini",
    aiLoading: false,
    aiStatusNote: ""
  };

  function clearMimiAutoHide() {
    if (mimiState.autoHideTimer !== null) {
      global.clearTimeout(mimiState.autoHideTimer);
      mimiState.autoHideTimer = null;
    }
  }

  function scheduleMimiAutoHide() {
    clearMimiAutoHide();
    if (!mimiState.popupVisible || mimiState.isHovered || mimiState.showAiDrawer || mimiState.aiLoading) {
      return;
    }
    mimiState.autoHideTimer = global.setTimeout(function () {
      mimiState.autoHideTimer = null;
      if (!mimiState.isHovered && !mimiState.showAiDrawer && !mimiState.aiLoading) {
        mimiState.popupVisible = false;
        if (mimiState.container) {
          MM.Mimi.render(mimiState.container, mimiState.activeTab);
        }
      }
    }, MIMI_AUTO_HIDE_MS);
  }

  function pickMimiVariant(bucketKey, variants) {
    if (!variants || variants.length === 0) return "";
    if (variants.length === 1) return variants[0];

    var lastIdx = mimiState.lastQuipByBucket[bucketKey];
    var idx = Math.floor(Math.random() * variants.length);
    if (lastIdx !== undefined && idx === lastIdx) {
      idx = (idx + 1 + Math.floor(Math.random() * (variants.length - 1))) % variants.length;
    }
    mimiState.lastQuipByBucket[bucketKey] = idx;
    return variants[idx];
  }

  function markMimiDiscovery(obsKey) {
    if (!obsKey) return false;
    if (!mimiState.seenObsKeys[obsKey]) {
      mimiState.seenObsKeys[obsKey] = true;
      mimiState.discoveredCount++;
      return true;
    }
    return false;
  }

  function showMimiPopup(tag, text, quotePreview, source, opts) {
    var options = opts || {};
    mimiState.currentTag = tag || "M.I.M.I.";
    mimiState.currentLine = text || "";
    mimiState.currentQuote = quotePreview || "";
    mimiState.currentSource = source || "rule";
    mimiState.currentMood = options.mood || "idle";
    mimiState.currentJumpMsgId = typeof options.jumpMsgId === "number" ? options.jumpMsgId : -1;
    mimiState.currentIsFresh = options.obsKey ? markMimiDiscovery(options.obsKey) : Boolean(options.isFresh);
    mimiState.hasUnreadSurprise = false;
    mimiState.popupVisible = true;

    if (mimiState.container) {
      MM.Mimi.render(mimiState.container, mimiState.activeTab);
    }
    scheduleMimiAutoHide();
  }

  function shuffleArrayInPlace(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function formatGapDurationLabel(gapMs) {
    var totalHours = Math.floor(gapMs / (60 * 60 * 1000));
    if (totalHours >= 48) {
      return Math.floor(totalHours / 24) + " hari";
    }
    return totalHours + " jam";
  }

  function analyzeMessageForMimi(msg, report) {
    if (!msg) return null;
    var text = (msg.text || "").trim();
    var sender = msg.sender || "Pengirim";
    var snippet = text
      ? ("\"" + truncateText(text, 74) + "\"")
      : (msg.attachmentName ? ("[Lampiran: " + truncateText(msg.attachmentName, 50) + "]") : "");
    var tl = report ? report.timeline : null;
    var mn = report ? report.midnight : null;
    var peaks = report ? report.peaks : null;
    var avgs = report ? report.averages : null;

    // 1. Pesan Pertama Sejarah Arsip
    if (tl && msg.id === tl.firstUserMsgId) {
      return {
        notable: true,
        tag: "Titik Awal Sejarah",
        mood: "proud",
        obsKey: "msg_first",
        msgId: msg.id,
        quote: sender + " \u2022 " + fmtDate(msg.dateKey, msg.dayOfWeek) + " (" + msg.timeLabel + "): " + snippet,
        text: pickMimiVariant("msg_first", [
          "Ini dia bubble nomor satu! Dari pesan ini, lahirlah total " + fmtNum(report.totals.userMessages) + " pesan di arsip.",
          "Pesan pertama terdeteksi! Masih ingat nggak perasaan pas ngetik kalimat pembuka ini?",
          "Sejarah dimulai di sini: " + sender + " memecah keheningan pada " + fmtDate(msg.dateKey) + "."
        ])
      };
    }

    // 2. Pesan Terakhir di Arsip
    if (tl && report.totals.userMessages > 5 && msg.id === tl.lastUserMsgId) {
      return {
        notable: true,
        tag: "Penutup Arsip",
        mood: "curious",
        obsKey: "msg_last",
        msgId: msg.id,
        quote: sender + " \u2022 " + fmtDate(msg.dateKey) + " (" + msg.timeLabel + "): " + snippet,
        text: pickMimiVariant("msg_last", [
          "Ini pesan paling akhir yang terekam di file TXT. Setelah titik ini, ceritanya lanjut di dunia nyata!",
          "Bubble penutup arsip! Entah habis ini langsung ketemuan atau cuma ketiduran duluan.",
          "Sampai garis finis arsip pada " + fmtDate(msg.dateKey) + ". Penasaran kelanjutannya setelah ekspor ini?"
        ])
      };
    }

    // 3. Rekor Paling Larut di Arsip
    if (mn && mn.latestNightMsgId >= 0 && msg.id === mn.latestNightMsgId) {
      return {
        notable: true,
        tag: "Rekor Begadang",
        mood: "sleepy",
        obsKey: "msg_latest_night",
        msgId: msg.id,
        quote: sender + " (" + msg.timeLabel + "): " + snippet,
        text: pickMimiVariant("msg_latest_night", [
          "Pukul " + msg.timeLabel + " — secara resmi ini pesan paling larut di seluruh arsip! Kapan tidurnya woy?",
          "Pemegang mahkota ronda arsip: " + sender + " di jam " + msg.timeLabel + ". Kopi atau insomnia nih?"
        ])
      };
    }

    // 4. Rekor Pesan Terpanjang di Arsip
    if (avgs && avgs.longestMessage && msg.id === avgs.longestMessage.msgId && msg.charCount >= 120) {
      return {
        notable: true,
        tag: "Rekor Esai Terpanjang",
        mood: "shocked",
        obsKey: "msg_longest_record",
        msgId: msg.id,
        quote: sender + " (" + fmtNum(msg.charCount) + " karakter): " + snippet,
        text: pickMimiVariant("msg_longest_record", [
          "Rekor nasional arsip! " + fmtNum(msg.charCount) + " karakter (" + fmtNum(msg.wordCount) + " kata) dalam satu bubble. Jempol aman?",
          "Pesan paling panjang sejagat arsip ini dipegang " + sender + ". Pasti lagi serius banget atau curhat total!"
        ])
      };
    }

    // 5. Pesan dihapus
    if (msg.type === "deleted") {
      return {
        notable: true,
        tag: "Kepo Maksimal",
        mood: "detective",
        obsKey: "msg_deleted",
        msgId: msg.id,
        quote: sender + " (" + msg.timeLabel + ")",
        text: pickMimiVariant("msg_deleted", [
          "Pesan dihapus di jam " + msg.timeLabel + "... hayo tadi ngetik apa nih sampai harus ditarik lagi?",
          "Ada jejak barang bukti yang lenyap! M.I.M.I. nggak bisa baca, tapi insting detektifku langsung curiga.",
          "Typo memalukan, salah kamar, atau hampir keceplosan jujur di jam " + msg.timeLabel + "?",
          "Misteri abadi WhatsApp: pesan " + sender + " yang menghilang sebelum sempat diarsipkan."
        ])
      };
    }

    // 6. Media tidak disertakan
    if (msg.type === "media") {
      return {
        notable: false,
        tag: "File Gaib",
        mood: "curious",
        msgId: msg.id,
        quote: sender + " \u2022 " + msg.timeLabel,
        text: pickMimiVariant("msg_media", [
          "Media tidak disertakan di arsip TXT. Imajinasi kalian aja deh yang isi kekosongannya.",
          "Di balik tulisan media tersembunyi ini, kemungkinan besar ada meme receh atau pap random.",
          "File fotonya ketinggalan di HP, cuma jejak waktunya di jam " + msg.timeLabel + " yang ikut tersimpan."
        ])
      };
    }

    // 7. Tautan / URL dibagikan
    if (text && MIMI_URL_RE.test(text)) {
      return {
        notable: true,
        tag: "Kurir Tautan",
        mood: "curious",
        obsKey: "msg_url",
        msgId: msg.id,
        quote: sender + " (" + msg.timeLabel + "): " + snippet,
        text: pickMimiVariant("msg_url", [
          "Kirim link nih! Tebak: video lucu, wishlist belanja, atau artikel yang cuma dibaca judulnya?",
          "Berbagi tautan itu bahasa cinta modern versi arsip digital. Semoga beneran dibuka ya link-nya!",
          "Jejak link di jam " + msg.timeLabel + ". Salah satu bentuk 'lihat ini deh!' versi chat."
        ])
      };
    }

    // 8. Emoji Hati / Romantis
    if (text && MIMI_HEART_RE.test(text)) {
      return {
        notable: true,
        tag: "Sinyal Manis",
        mood: "happy",
        obsKey: "msg_heart",
        msgId: msg.id,
        quote: sender + ": " + snippet,
        text: pickMimiVariant("msg_heart", [
          "Awas, kadar gula darah arsip naik gara-gara emoji di pesan ini!",
          "M.I.M.I. mendeteksi simbol kasih sayang di jam " + msg.timeLabel + ". Lanjutkan, aku cuma numpang lewat.",
          "Pesan bertabur hati dari " + sender + ". Arsip ini mendadak terasa hangat!"
        ])
      };
    }

    // 9. Emoji Drama / Nangis
    if (text && MIMI_DRAMA_RE.test(text)) {
      return {
        notable: true,
        tag: "Radar Drama",
        mood: "shocked",
        obsKey: "msg_drama",
        msgId: msg.id,
        quote: sender + ": " + snippet,
        text: pickMimiVariant("msg_drama", [
          "Ekspresinya penuh penghayatan banget di pesan ini! Lagi terharu, kaget, atau drama receh?",
          "Sensor emosi berbunyi! Entah ini sedih beneran atau justru ketawa sampai nangis.",
          "Bubble penuh dramatisasi oleh " + sender + " pada pukul " + msg.timeLabel + "."
        ])
      };
    }

    // 10. Pesan mengandung tawa / lucu
    if (text && MIMI_LAUGH_RE.test(text)) {
      return {
        notable: true,
        tag: "Radar Tawa",
        mood: "teasing",
        obsKey: "msg_laugh",
        msgId: msg.id,
        quote: sender + ": " + snippet,
        text: pickMimiVariant("msg_laugh", [
          "Baru dibaca aja udah ketawa segitunya. Ini beneran ngakak atau ketawa sopan biar nggak garing?",
          "Ketawa di chat pake \"" + truncateText(text, 28) + "\", padahal aslinya paling cuma senyum tipis doang.",
          "Radar tawa bunyi! Kalian kalau ngobrol emang receh atau lagi capek aja nih?",
          "Satu lagi bukti tawa di jam " + msg.timeLabel + ". Ketawa yang ini butuh berapa huruf?",
          sender + " melepas tawa di sini. Suasana chat pasti lagi cair banget!"
        ])
      };
    }

    // 11. Pesan tengah malam (22:00 - 04:59)
    if (msg.hour >= 22 || msg.hour <= 4) {
      return {
        notable: true,
        tag: "Sidang Jam Malam",
        mood: "sleepy",
        obsKey: "msg_midnight",
        msgId: msg.id,
        quote: sender + " (" + msg.timeLabel + "): " + snippet,
        text: pickMimiVariant("msg_midnight", [
          "Jam " + msg.timeLabel + " masih melek buat chat beginian. Tidur itu mitos ya di arsip ini?",
          "Pukul " + msg.timeLabel + " — jam rawan obrolan jujur tapi besok paginya ngantuk berat.",
          "Aktif di jam " + msg.timeLabel + ". Ini ngobrol serius apa jaga ronda berdua?",
          "Lampu kamar mungkin sudah mati, tapi layar HP masih terang di jam " + msg.timeLabel + ".",
          "Catatan shift malam: " + sender + " masih beraksi ketika mayoritas orang sudah mimpi."
        ])
      };
    }

    // 12. Pesan diedit
    if (msg.isEdited) {
      return {
        notable: true,
        tag: "Ketahuan Edit",
        mood: "detective",
        obsKey: "msg_edited",
        msgId: msg.id,
        quote: sender + ": " + snippet,
        text: pickMimiVariant("msg_edited", [
          "Ada jejak 'diedit' di pesan ini. Tadi typo parah apa nyaris salah kirim kata-kata?",
          "Aha! " + sender + " sempat merevisi sejarah pesan ini sebelum dilihat lebih jauh.",
          "Tombol edit menyelamatkan pesan ini dari nasib salah paham atau typo memalukan!"
        ])
      };
    }

    // 13. ALL CAPS / Teriak di Teks
    if (text) {
      var lettersOnly = text.replace(/[^a-zA-Z]/g, "");
      var upperOnly = text.replace(/[^A-Z]/g, "");
      if (lettersOnly.length >= 10 && (upperOnly.length / lettersOnly.length) >= 0.8) {
        return {
          notable: true,
          tag: "Caps Lock Nyangkut",
          mood: "shocked",
          obsKey: "msg_caps",
          msgId: msg.id,
          quote: sender + ": " + snippet,
          text: pickMimiVariant("msg_caps", [
            "HURUF BESAR SEMUA! Ini lagi heboh maksimal, panik, atau tombol Caps Lock-nya ketinggalan?",
            "Volume teks naik 200% di pesan " + sender + " ini. M.I.M.I. langsung ikut tegang bacanya!"
          ])
        };
      }
    }

    // 14. Ada panggilan / sapaan
    var callMatch = text ? MIMI_CALL_RE.exec(text) : null;
    if (callMatch) {
      var detectedCall = callMatch[1].toLowerCase();
      return {
        notable: true,
        tag: "Mode Jahil",
        mood: "teasing",
        obsKey: "msg_call",
        msgId: msg.id,
        quote: sender + ": " + snippet,
        text: pickMimiVariant("msg_call", [
          "Eh, ada panggilan \"" + detectedCall + "\" lewat. M.I.M.I. pura-pura merem aja deh biar nggak ganggu.",
          "Cie, \"" + detectedCall + "\" disebut lagi oleh " + sender + ". Konsisten banget manggilnya!",
          "Terdengar sapaan \"" + detectedCall + "\" di jam " + msg.timeLabel + ". Manisnya masih awet sampai arsip dibuka!",
          "Panggilan \"" + detectedCall + "\" mendarat mulus. Nggak heran kalau kata itu masuk daftar sapaan favorit."
        ])
      };
    }

    // 15. Kata Khas Pengirim Sendiri (Distinctive Word)
    if (text && report && report.words && report.words.distinctiveBySender && report.words.distinctiveBySender[sender]) {
      var distArr = report.words.distinctiveBySender[sender];
      var lowerText = text.toLowerCase();
      for (var di = 0; di < distArr.length; di++) {
        var dw = distArr[di].word;
        var dwRe = new RegExp("\\b" + dw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i");
        if (dwRe.test(lowerText)) {
          return {
            notable: true,
            tag: "Ciri Khas " + truncateText(sender, 14),
            mood: "detective",
            obsKey: "msg_distinctive",
            msgId: msg.id,
            quote: sender + ": " + snippet,
            text: pickMimiVariant("msg_distinctive", [
              "Ketemu! Kata \"" + dw + "\" itu ciri khas banget buat " + sender + " (" + distArr[di].dominancePct + "% kemunculannya dari dia!).",
              "Ini gaya bahasa patennya " + sender + ": menyelipkan kata \"" + dw + "\" yang jarang dipakai lawan bicaranya."
            ])
          };
        }
      }
    }

    // 16. Kebangkitan Obrolan Setelah Jeda Panjang (>= 12 jam)
    if (msg.id > 0 && msg.timestamp !== null && MM.Database && MM.Database.getById) {
      var prevMsg = MM.Database.getById(msg.id - 1);
      if (prevMsg && prevMsg.timestamp !== null && msg.timestamp > prevMsg.timestamp) {
        var gapMs = msg.timestamp - prevMsg.timestamp;
        if (gapMs >= 12 * 60 * 60 * 1000) {
          var gapLbl = formatGapDurationLabel(gapMs);
          return {
            notable: true,
            tag: "Penyambung Rindu",
            mood: "curious",
            obsKey: "msg_revival",
            msgId: msg.id,
            quote: sender + " (" + fmtDate(msg.dateKey) + " " + msg.timeLabel + "): " + snippet,
            text: pickMimiVariant("msg_revival", [
              "Setelah jeda sunyi sekitar " + gapLbl + ", " + sender + " membuka lagi obrolan di jam " + msg.timeLabel + "!",
              "Hening " + gapLbl + " akhirnya pecah oleh pesan ini. Kira-kira habis sibuk apa tuh sebelumnya?"
            ])
          };
        }
      }
    }

    // 17. Pesan Subuh / Pagi Buta (05:00 - 06:59)
    if (msg.hour >= 5 && msg.hour <= 6) {
      return {
        notable: true,
        tag: "Sapaan Pagi Buta",
        mood: "happy",
        obsKey: "msg_early",
        msgId: msg.id,
        quote: sender + " (" + msg.timeLabel + "): " + snippet,
        text: pickMimiVariant("msg_early", [
          "Jam " + msg.timeLabel + " pagi udah nge-chat! Ini beneran baru bangun pagi atau malah belum tidur?",
          "Rajinnya! Pukul " + msg.timeLabel + " sudah ada notifikasi dari " + sender + "."
        ])
      };
    }

    // 18. Pesan Multi-baris / Curhat Panjang (>= 140 karakter)
    if (msg.charCount >= 140) {
      var hasNewline = text.indexOf("\n") !== -1;
      return {
        notable: true,
        tag: hasNewline ? "Pesan Berparagraf" : "Cerpen Mini",
        mood: "curious",
        obsKey: "msg_long",
        msgId: msg.id,
        quote: sender + ": " + snippet,
        text: pickMimiVariant("msg_long", [
          "Panjangnya " + fmtNum(msg.charCount) + " karakter (" + fmtNum(msg.wordCount) + " kata). Ini chat WhatsApp apa naskah pidato?",
          hasNewline
            ? "Pakai baris baru segala! " + sender + " niat banget menyusun poin-poin di pesan " + fmtNum(msg.wordCount) + " kata ini."
            : "Sekali kirim langsung " + fmtNum(msg.wordCount) + " kata! Pasti lagi banyak banget yang pengin diceritain.",
          "Membaca pesan " + fmtNum(msg.charCount) + " karakter ini bikin M.I.M.I. merasa kayak lagi buka catatan harian."
        ])
      };
    }

    // 19. Tanda baca heboh / dramatis (?!, !!, ??, ...)
    if (text.indexOf("?!") !== -1 || text.indexOf("!?") !== -1) {
      return {
        notable: true,
        tag: "Plot Twist!",
        mood: "shocked",
        obsKey: "msg_qbang",
        msgId: msg.id,
        quote: sender + ": " + snippet,
        text: pickMimiVariant("msg_qbang", [
          "Gabungan tanda tanya dan tanda seru! Ini antara kaget berat atau nggak percaya sama kejadiannya.",
          "Nada suaranya langsung kebayang waktu lihat tanda '?!' dari " + sender + "."
        ])
      };
    }
    if (text.indexOf("!!") !== -1) {
      return {
        notable: true,
        tag: "Ngegas Ringan",
        mood: "shocked",
        obsKey: "msg_bang",
        msgId: msg.id,
        quote: sender + ": " + snippet,
        text: pickMimiVariant("msg_bang", [
          "Tanda serunya dobel. Kelihatan banget lagi heboh atau penuh penekanan!",
          "Semangatnya nembus layar! Tanda seru ganda oleh " + sender + " pada " + msg.timeLabel + "."
        ])
      };
    }
    if (text.indexOf("??") !== -1) {
      return {
        notable: true,
        tag: "Interogasi?",
        mood: "detective",
        obsKey: "msg_question",
        msgId: msg.id,
        quote: sender + ": " + snippet,
        text: pickMimiVariant("msg_question", [
          "Tanda tanyanya lebih dari satu. Penasaran beneran atau lagi ngecek situasi?",
          "Mode detektif aktif: banyak tanda tanya di sini. Semoga jawabannya nggak muter-muter!"
        ])
      };
    }

    // 20. Balasan super singkat / kering
    if (msg.type === "text" && msg.wordCount > 0 && msg.wordCount <= 2 && msg.charCount <= 6) {
      return {
        notable: true,
        tag: "Singkat Banget",
        mood: "teasing",
        obsKey: "msg_short",
        msgId: msg.id,
        quote: sender + ": " + snippet,
        text: pickMimiVariant("msg_short", [
          "Cuma \"" + text + "\"? Hemat kuota, hemat jempol, atau lagi ngambek tipis nih?",
          "Pesan \"" + text + "\" selesai diketik dalam 0,4 detik. Efisiensi tingkat tinggi!",
          "Padat, singkat, dan penuh misteri: \"" + text + "\". Kira-kira nadanya datar apa manis?",
          "Cukup " + fmtNum(msg.charCount) + " huruf untuk mewakili isi hati " + sender + " saat itu."
        ])
      };
    }

    // 21. Hari Tersibuk Arsip (jika pesan jatuh tepat di tanggal paling ramai)
    if (peaks && peaks.mostActiveDay && peaks.mostActiveDay.count >= 25 && msg.dateKey === peaks.mostActiveDay.dateKey) {
      return {
        notable: false,
        tag: "Hari Paling Ramai",
        mood: "proud",
        obsKey: "msg_busiest_day",
        msgId: msg.id,
        quote: sender + " \u2022 " + fmtDate(msg.dateKey) + ": " + snippet,
        text: "Pesan ini terkirim pada " + fmtDate(msg.dateKey) + " — tanggal paling sibuk di arsip dengan total " + fmtNum(peaks.mostActiveDay.count) + " pesan!"
      };
    }

    // 22. Pesan biasa (untuk klik eksplisit / jump, bukan scroll pasif)
    var msgShareInfo = "";
    if (report && report.participants && msg.sender) {
      for (var i = 0; i < report.participants.length; i++) {
        if (report.participants[i].name === msg.sender) {
          msgShareInfo = " (" + report.participants[i].name + " menyumbang " + report.participants[i].sharePct + "% isi arsip)";
          break;
        }
      }
    }
    var hourNote = "";
    if (peaks && peaks.mostActiveHour && msg.hour === peaks.mostActiveHour.hour) {
      hourNote = " Jam ini kebetulan jam teramai kalian!";
    }
    return {
      notable: false,
      tag: "Komentar Arsip",
      mood: "idle",
      msgId: msg.id,
      quote: sender + " \u2022 " + msg.timeLabel + (snippet ? (": " + snippet) : ""),
      text: "Pesan " + fmtNum(msg.wordCount) + " kata pada " + fmtDate(msg.dateKey) + " pukul " + (msg.timeLabel || "-") + "." + msgShareInfo + hourNote
    };
  }

  function createMimiAvatarSvg(size, mood) {
    var s = size || 34;
    var m = mood || "idle";
    var svg = svgEl("svg", {
      viewBox: "0 0 44 44",
      width: String(s),
      height: String(s),
      fill: "none"
    });

    // Antena
    svg.appendChild(svgEl("path", {
      d: "M22 4V10",
      stroke: "currentColor", "stroke-width": "2.4", "stroke-linecap": "round"
    }));
    svg.appendChild(svgEl("circle", {
      cx: "22", cy: "4.5", r: "2.5",
      fill: m === "shocked" ? "#ff92b6" : (m === "proud" ? "#ffe082" : "#f7c8d8"),
      stroke: "currentColor", "stroke-width": "1.6"
    }));

    // Kepala & Visor
    svg.appendChild(svgEl("rect", {
      x: "6", y: "10", width: "32", height: "26", rx: "9",
      fill: "#efeafd", stroke: "currentColor", "stroke-width": "2.4"
    }));
    svg.appendChild(svgEl("rect", {
      x: "11", y: "15.5", width: "22", height: "12.5", rx: "5",
      fill: "#2b2438"
    }));

    // Ekspresi Mata sesuai mood
    if (m === "happy" || m === "proud") {
      svg.appendChild(svgEl("path", {
        d: "M14.8 22.3C15.8 20.1 18.8 20.1 19.8 22.3",
        stroke: "#f7c8d8", "stroke-width": "2.2", "stroke-linecap": "round"
      }));
      svg.appendChild(svgEl("path", {
        d: "M24.2 22.3C25.2 20.1 28.2 20.1 29.2 22.3",
        stroke: "#f7c8d8", "stroke-width": "2.2", "stroke-linecap": "round"
      }));
    } else if (m === "teasing") {
      svg.appendChild(svgEl("circle", { cx: "17.5", cy: "21.5", r: "2.3", fill: "#f7c8d8" }));
      svg.appendChild(svgEl("path", {
        d: "M24.2 21.8H28.8",
        stroke: "#f7c8d8", "stroke-width": "2.2", "stroke-linecap": "round"
      }));
    } else if (m === "sleepy") {
      svg.appendChild(svgEl("path", {
        d: "M15 22H19.6",
        stroke: "#d8c9ff", "stroke-width": "2.1", "stroke-linecap": "round"
      }));
      svg.appendChild(svgEl("path", {
        d: "M24.4 22H29",
        stroke: "#d8c9ff", "stroke-width": "2.1", "stroke-linecap": "round"
      }));
    } else if (m === "shocked") {
      svg.appendChild(svgEl("circle", { cx: "17.5", cy: "21.5", r: "2.8", fill: "#ffe4ee" }));
      svg.appendChild(svgEl("circle", { cx: "26.5", cy: "21.5", r: "2.8", fill: "#ffe4ee" }));
    } else if (m === "detective") {
      svg.appendChild(svgEl("circle", { cx: "17.5", cy: "21.5", r: "2.1", fill: "#f7c8d8" }));
      svg.appendChild(svgEl("circle", {
        cx: "26.5", cy: "21.5", r: "3.4",
        stroke: "#ffe082", "stroke-width": "1.5"
      }));
      svg.appendChild(svgEl("circle", { cx: "26.5", cy: "21.5", r: "1.6", fill: "#f7c8d8" }));
    } else if (m === "curious") {
      svg.appendChild(svgEl("circle", { cx: "17.3", cy: "22", r: "2", fill: "#f7c8d8" }));
      svg.appendChild(svgEl("circle", { cx: "26.7", cy: "20.8", r: "2.7", fill: "#f7c8d8" }));
    } else {
      svg.appendChild(svgEl("circle", { cx: "17.5", cy: "21.5", r: "2.3", fill: "#f7c8d8" }));
      svg.appendChild(svgEl("circle", { cx: "26.5", cy: "21.5", r: "2.3", fill: "#f7c8d8" }));
    }

    // Mulut
    if (m === "shocked" || m === "curious") {
      svg.appendChild(svgEl("circle", {
        cx: "22", cy: "31.8", r: m === "shocked" ? "1.9" : "1.3",
        stroke: "currentColor", "stroke-width": "1.8"
      }));
    } else if (m === "sleepy") {
      svg.appendChild(svgEl("path", {
        d: "M20 31.8H24",
        stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round"
      }));
    } else if (m === "teasing") {
      svg.appendChild(svgEl("path", {
        d: "M19 31.8C21 32.6 23.5 32 25.2 30.6",
        stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round"
      }));
    } else {
      svg.appendChild(svgEl("path", {
        d: "M19 31.5C20.3 32.8 23.7 32.8 25 31.5",
        stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round"
      }));
    }
    return svg;
  }

  function buildRuleBasedObservations(report) {
    if (!report) return [];

    var buckets = {};
    function pushObs(category, key, tag, mood, text, msgId, quote) {
      if (!buckets[category]) buckets[category] = [];
      buckets[category].push({
        key: key,
        category: category,
        tag: tag,
        mood: mood || "idle",
        text: text,
        msgId: typeof msgId === "number" ? msgId : -1,
        quote: quote || ""
      });
    }

    var totals = report.totals;
    var tl = report.timeline;
    var mn = report.midnight;
    var topWords = (report.words && report.words.topWords) || [];
    var participants = report.participants || [];
    var suff = report.sufficiency;
    var peaks = report.peaks || {};
    var details = report.details || {};
    var convs = report.conversations || {};

    if (totals.userMessages < 10) {
      pushObs(
        "intro", "obs_mini", "Arsip Mini", "curious",
        "Baru ada " + fmtNum(totals.userMessages) + " pesan di sini. Aku belum berani komentar macam-macam dulu ya!",
        tl ? tl.firstUserMsgId : -1
      );
    }

    // 1. Timeline & Skala Arsip
    if (tl && tl.startDateKey) {
      pushObs(
        "timeline", "obs_birth", "Hari Lahir Arsip", "proud",
        "Arsip ini dimulai pada " + fmtDate(tl.startDateKey) + " dan mengoleksi " + fmtNum(totals.userMessages) + " pesan sampai " + fmtDate(tl.endDateKey) + ".",
        tl.firstUserMsgId
      );
    }
    if (tl && tl.spanDays >= 7 && tl.activeDaysCount >= 2) {
      var consistencyPct = Math.min(100, Math.round((tl.activeDaysCount / tl.spanDays) * 100));
      pushObs(
        "timeline", "obs_rhythm", "Konsistensi Ngobrol", "happy",
        "Dari rentang " + fmtNum(tl.spanDays) + " hari, kalian aktif ngobrol di " + fmtNum(tl.activeDaysCount) + " hari (" + consistencyPct + "%) — rata-rata " + tl.avgMessagesPerActiveDay + " pesan per hari aktif!",
        -1
      );
    }
    if (totals.totalWords >= 800) {
      pushObs(
        "timeline", "obs_word_volume", "Perpustakaan Mini", "shocked",
        "Total " + fmtNum(totals.totalWords) + " kata dan " + fmtNum(totals.totalChars) + " karakter tersimpan di arsip ini. Kalau dicetak, udah jadi buku kenangan tebal!",
        -1
      );
    }

    // 2. Dinamika Pengirim
    if (participants.length >= 2) {
      var p1 = participants[0];
      var p2 = participants[1];
      if (Math.abs(p1.sharePct - p2.sharePct) <= 4) {
        pushObs(
          "senders", "obs_balance", "Imbang Banget", "happy",
          "Komposisi arsip nyaris seri: " + p1.name + " (" + p1.sharePct + "%) vs " + p2.name + " (" + p2.sharePct + "%). Tek-tokan yang seimbang!",
          -1
        );
      } else {
        pushObs(
          "senders", "obs_dominance", "Juara Kirim Bubble", "teasing",
          p1.name + " menyumbang " + p1.sharePct + "% isi arsip (" + fmtNum(p1.count) + " pesan), sementara " + p2.name + " di " + p2.sharePct + "%. Siapa nih yang paling hobi mencet kirim?",
          -1
        );
      }

      // Perbandingan panjang pesan rata-rata
      var sortedByLen = participants.slice().sort(function (a, b) {
        return b.avgWords - a.avgWords;
      });
      if (sortedByLen[0].avgWords >= sortedByLen[1].avgWords + 1.5) {
        pushObs(
          "senders", "obs_wordy_sender", "Gaya Ngetik Kontras", "curious",
          sortedByLen[0].name + " rata-rata menulis " + sortedByLen[0].avgWords + " kata per bubble, sedangkan " + sortedByLen[1].name + " lebih ringkas di " + sortedByLen[1].avgWords + " kata.",
          -1
        );
      }

      // Kecepatan balas median (jika cukup data)
      if (suff.hasResponseData) {
        var replyCands = participants.filter(function (p) {
          return p.replySampleCount >= 5 && p.medianReplyMinutes !== null;
        }).sort(function (a, b) {
          return a.medianReplyMinutes - b.medianReplyMinutes;
        });
        if (replyCands.length > 0) {
          var fastest = replyCands[0];
          pushObs(
            "senders", "obs_fast_reply", "Jempol Siaga", "teasing",
            "Median waktu balas " + fastest.name + " tercatat " + fmtReplyMinutes(fastest.medianReplyMinutes) +
              (fastest.quickReplyPct !== null ? (" (" + fastest.quickReplyPct + "% dibalas <= 5 menit)") : "") + ". Notif bunyi langsung disambut nih?",
            -1
          );
        }
      }
    } else if (participants.length === 1) {
      pushObs(
        "senders", "obs_solo", "Satu Pengirim", "curious",
        "Cuma terdeteksi satu pengirim (" + participants[0].name + "). Arsip catatan pribadi atau ekspor sebelah sisi?",
        -1
      );
    }

    // 3. Kebiasaan (Inisiator & Double Text)
    if (report.behavior.topStarter && report.behavior.topStarter.count >= 3 && participants.length >= 2) {
      var ts = report.behavior.topStarter;
      pushObs(
        "habits", "obs_starter", "Pembuka Sesi", "proud",
        ts.name + " memulai " + ts.sharePct + "% sesi obrolan baru (" + fmtNum(ts.count) + " kali). Spesialis say 'hai duluan'!",
        -1
      );
    }
    if (report.behavior.topDoubleTexter && report.behavior.topDoubleTexter.burstMax >= 4) {
      var dt = report.behavior.topDoubleTexter;
      pushObs(
        "habits", "obs_double_text", "Jempol Ngebut", "teasing",
        dt.name + " pernah kirim " + fmtNum(dt.burstMax) + " bubble berturut-turut dalam <= 5 menit (total " + fmtNum(dt.count) + " kali double-text). Nggak sabar nunggu balesan ya?",
        -1
      );
    }
    if (convs.longestSession && convs.longestSession.messageCount >= 12) {
      var ls = convs.longestSession;
      pushObs(
        "habits", "obs_marathon", "Maraton Obrolan", "shocked",
        "Rekor sesi paling awet terjadi pada " + fmtDate(ls.dateKey) + ": " + fmtNum(ls.messageCount) + " pesan mengalir dalam " + fmtNum(ls.durationMinutes) + " menit tanpa jeda sejam!",
        ls.startMsgId
      );
    }

    // 4. Puncak Waktu & Hari
    if (peaks.mostActiveMonth) {
      pushObs(
        "peaks", "obs_peak_month", "Bulan Paling Panas", "proud",
        fmtMonth(peaks.mostActiveMonth.monthKey) + " adalah bulan tersibuk dengan " + fmtNum(peaks.mostActiveMonth.count) + " pesan. Lagi hangat-hangatnya atau lagi banyak cerita?",
        peaks.mostActiveMonth.sampleMsgId
      );
    }
    if (peaks.mostActiveDay && peaks.mostActiveDay.count >= 15) {
      var md = peaks.mostActiveDay;
      pushObs(
        "peaks", "obs_peak_day", "Lonjakan Harian", "shocked",
        "Tanggal " + fmtDate(md.dateKey) + " tembus " + fmtNum(md.count) + " pesan dalam satu hari! Topik apa tuh sampai sepadat itu?",
        md.firstMsgId
      );
    }
    if (peaks.topBusiestDays && peaks.topBusiestDays.length >= 2 && peaks.topBusiestDays[1].count >= 15) {
      var d2 = peaks.topBusiestDays[1];
      pushObs(
        "peaks", "obs_peak_day_2", "Hari Ramai #2", "curious",
        "Selain hari puncak, tanggal " + fmtDate(d2.dateKey) + " juga mencatat " + fmtNum(d2.count) + " pesan. Hari itu pasti ramai notifikasi!",
        d2.firstMsgId
      );
    }
    if (peaks.mostActiveWeekday && peaks.mostActiveWeekday.count > 0) {
      var wdName = DAYS_ID[peaks.mostActiveWeekday.dayIndex] || "-";
      pushObs(
        "peaks", "obs_weekday", "Hari Favorit Mingguan", "happy",
        "Hari " + wdName + " adalah hari paling ramai di arsip ini (" + fmtNum(peaks.mostActiveWeekday.count) + " pesan). Akhirnya ketahuan hari favorit kalian!",
        -1
      );
    }
    if (peaks.mostActiveHour && peaks.mostActiveHour.count > 0) {
      pushObs(
        "peaks", "obs_peak_hour", "Jam Sibuk Utama", "curious",
        "Jarum jam paling ramai berdetak di pukul " + fmtHourRange(peaks.mostActiveHour.hour) + " (" + fmtNum(peaks.mostActiveHour.count) + " pesan). Jam wajib buka WhatsApp!",
        -1
      );
    }

    // 5. Aktivitas Malam
    if (mn && mn.totalCount >= 5) {
      if (mn.sharePct >= 20) {
        pushObs(
          "midnight", "obs_night_high", "Radar Tengah Malam", "sleepy",
          fmtNum(mn.totalCount) + " pesan (" + mn.sharePct + "%) terkirim di jam 22:00-04:59. Ini chat atau giliran jaga pos ronda?",
          mn.sampleMsgIds && mn.sampleMsgIds.length > 0 ? mn.sampleMsgIds[0] : -1
        );
      } else {
        pushObs(
          "midnight", "obs_night_mid", "Jejak Malam", "sleepy",
          "Tercatat " + fmtNum(mn.totalCount) + " pesan larut malam" + (mn.topSender ? (", paling sering dibuka oleh " + mn.topSender) : "") + ". Obrolan malam selalu punya rasa berbeda.",
          mn.sampleMsgIds && mn.sampleMsgIds.length > 0 ? mn.sampleMsgIds[0] : -1
        );
      }
      if (mn.latestNightMsgId >= 0) {
        var latestMsg = MM.Database && MM.Database.getById ? MM.Database.getById(mn.latestNightMsgId) : null;
        if (latestMsg) {
          pushObs(
            "midnight", "obs_night_record", "Rekor Jam Terlarut", "sleepy",
            "Catatan paling larut terekam pukul " + latestMsg.timeLabel + " oleh " + (latestMsg.sender || "Pengirim") + ". Penasaran ngobrolin apa selarut itu?",
            latestMsg.id,
            (latestMsg.sender || "") + " (" + latestMsg.timeLabel + "): \"" + truncateText(latestMsg.text || "[Lampiran]", 55) + "\""
          );
        }
      }
    } else if (totals.userMessages >= 20) {
      pushObs(
        "midnight", "obs_night_clean", "Jam Tidur Aman", "happy",
        "Hampir nol aktivitas di jam 22:00-04:59 (" + fmtNum(mn ? mn.totalCount : 0) + " pesan)! Sepertinya arsip ini disiplin sekali soal jam tidur.",
        -1
      );
    }

    // 6. Kata Populer, Sapaan & Gaya Bahasa
    if (topWords.length > 0) {
      pushObs(
        "words", "obs_word_1", "Kata Andalan #1", "curious",
        "Kata \"" + topWords[0].word + "\" muncul " + fmtNum(topWords[0].count) + " kali — juara satu di kamus kalian!",
        topWords[0].sampleMsgId
      );
    }
    if (topWords.length >= 3) {
      pushObs(
        "words", "obs_word_trio", "Trio Kata Favorit", "detective",
        "Tiga besar kata paling sering mampir: \"" + topWords[0].word + "\" (" + fmtNum(topWords[0].count) + "x), \"" +
          topWords[1].word + "\" (" + fmtNum(topWords[1].count) + "x), dan \"" + topWords[2].word + "\" (" + fmtNum(topWords[2].count) + "x).",
        topWords[1].sampleMsgId
      );
    }
    if (suff.hasMultipleSenders && report.words && report.words.distinctiveBySender) {
      var distSenders = Object.keys(report.words.distinctiveBySender);
      for (var ds = 0; ds < distSenders.length; ds++) {
        var sName = distSenders[ds];
        var dList = report.words.distinctiveBySender[sName];
        if (dList && dList.length > 0) {
          pushObs(
            "words", "obs_dist_" + ds, "Kata Khas " + truncateText(sName, 12), "detective",
            "Kata \"" + dList[0].word + "\" itu hak patennya " + sName + ": muncul " + fmtNum(dList[0].count) + " kali (" + dList[0].dominancePct + "% diucapkan olehnya!).",
            dList[0].sampleMsgId
          );
        }
      }
    }
    if (details.callWords && details.callWords.length > 0) {
      var cw0 = details.callWords[0];
      pushObs(
        "words", "obs_call_0", "Panggilan Andalan", "teasing",
        "Panggilan \"" + cw0.word + "\" muncul " + fmtNum(cw0.count) + " kali" +
          (cw0.topSender ? (", paling rajin dipakai " + cw0.topSender) : "") + ". Cie, betah banget sama panggilan itu!",
        cw0.sampleMsgId
      );
    }
    if (details.questionSharePct >= 14) {
      pushObs(
        "words", "obs_questions", "Penuh Rasa Penasaran", "curious",
        details.questionSharePct + "% pesan teks di arsip ini berisi tanda tanya (" + fmtNum(details.questionMsgCount) + " pesan). Saling kepo atau hobi tanya 'lagi apa'?",
        -1
      );
    }
    if (details.exclamationSharePct >= 10) {
      pushObs(
        "words", "obs_exclaim", "Energi Tanda Seru", "shocked",
        "Sebanyak " + details.exclamationSharePct + "% pesan pakai tanda seru! Obrolannya hidup dan ekspresif banget.",
        -1
      );
    }

    // 7. Tawa & Momen Lucu
    if (suff.hasEnoughLaughs) {
      var laughStyle = report.laughStats.categories.length > 0 ? report.laughStats.categories[0].label : "tawa";
      var laughSampleId = (report.laughStats.sampleMsgIds && report.laughStats.sampleMsgIds.length > 0)
        ? report.laughStats.sampleMsgIds[0] : -1;
      pushObs(
        "laugh", "obs_laugh_style", "Sensor Tawa", "happy",
        report.laughStats.laughMessagePct + "% pesan teks punya bumbu tawa, paling sering pakai \"" + laughStyle + "\"" +
          (report.laughStats.topSender ? (" — juara ketawanya " + report.laughStats.topSender) : "") + ".",
        laughSampleId
      );
    }
    if (convs.funnyCandidates && convs.funnyCandidates.length > 0) {
      var fc = convs.funnyCandidates[0];
      pushObs(
        "laugh", "obs_funny_top", "Momen Paling Receh", "teasing",
        "Radar humor menandai pesan dari " + (fc.sender || "pengirim") + " sebagai kandidat tawa terkuat (" + fc.reason + "). Penasaran?",
        fc.msgId,
        "\"" + truncateText(fc.text || "", 60) + "\""
      );
    }

    // 8. Rekor & Jejak Unik Tambahan
    if (report.averages.longestMessage && report.averages.longestMessage.charCount >= 160) {
      var lm = report.averages.longestMessage;
      pushObs(
        "gems", "obs_longest_msg", "Esai Mini", "shocked",
        lm.sender + " pernah mengetik " + fmtNum(lm.charCount) + " karakter (" + fmtNum(lm.wordCount) + " kata) dalam satu pesan. Itu chat atau surat cinta panjang?",
        lm.msgId
      );
    }
    if (totals.deletedCount >= 2) {
      pushObs(
        "gems", "obs_deleted_count", "Jejak Dihapus", "detective",
        "Ada " + fmtNum(totals.deletedCount) + " pesan yang sempat dihapus di arsip ini. Kira-kira berapa rahasia kecil yang gagal terekam?",
        -1
      );
    }
    if (totals.editedCount >= 2) {
      pushObs(
        "gems", "obs_edited_count", "Tukang Revisi", "teasing",
        "Tercatat " + fmtNum(totals.editedCount) + " pesan dengan tanda 'diedit'. Bagus sih teliti, asal bukan ngubah janji ya!",
        -1
      );
    }
    if (totals.mediaCount >= 5) {
      pushObs(
        "gems", "obs_media_count", "Arsip Tanpa Foto", "curious",
        "Sebanyak " + fmtNum(totals.mediaCount) + " media tidak ikut di ekspor TXT. Bayangin berapa banyak stiker dan pap yang numpang lewat di balik angka itu!",
        -1
      );
    }
    if (report.playfulLabel && report.playfulLabel.title) {
      pushObs(
        "gems", "obs_personality", "Julukan Arsip", "proud",
        "Kalau arsip ini punya judul acara, namanya pasti \"" + report.playfulLabel.title + "\" — " + report.playfulLabel.tagline,
        -1
      );
    }

    // Interleave antar kategori supaya setiap klik "Celetukan Lain" selalu ganti topik & terasa mengejutkan
    var catKeys = Object.keys(buckets);
    shuffleArrayInPlace(catKeys);
    for (var ci = 0; ci < catKeys.length; ci++) {
      shuffleArrayInPlace(buckets[catKeys[ci]]);
    }

    var pool = [];
    var remaining = true;
    while (remaining) {
      remaining = false;
      for (var k = 0; k < catKeys.length; k++) {
        var arr = buckets[catKeys[k]];
        if (arr && arr.length > 0) {
          pool.push(arr.shift());
          if (arr.length > 0) remaining = true;
        }
      }
    }

    if (pool.length === 0) {
      pool.push({
        key: "obs_default",
        category: "intro",
        tag: "Penjaga Arsip",
        mood: "idle",
        text: "Klik pesan mana saja di Chat Room kalau mau dengar komentar jahilku soal chat kalian!",
        msgId: -1,
        quote: ""
      });
    }

    return pool;
  }

  function buildRandomGemIds(report) {
    if (!report) return [];
    var seen = {};
    var ids = [];
    function addId(id) {
      if (typeof id === "number" && id >= 0 && !seen[id]) {
        seen[id] = true;
        ids.push(id);
      }
    }

    if (report.timeline) {
      addId(report.timeline.firstUserMsgId);
      addId(report.timeline.lastUserMsgId);
    }
    if (report.midnight) {
      addId(report.midnight.latestNightMsgId);
      var mIds = report.midnight.sampleMsgIds || [];
      for (var i = 0; i < mIds.length; i++) addId(mIds[i]);
    }
    if (report.averages && report.averages.longestMessage) {
      addId(report.averages.longestMessage.msgId);
    }
    if (report.peaks && report.peaks.topBusiestDays) {
      for (var b = 0; b < report.peaks.topBusiestDays.length; b++) {
        addId(report.peaks.topBusiestDays[b].firstMsgId);
      }
    }
    if (report.words && report.words.topWords) {
      for (var w = 0; w < Math.min(8, report.words.topWords.length); w++) {
        addId(report.words.topWords[w].sampleMsgId);
      }
    }
    if (report.details && report.details.callWords) {
      for (var c = 0; c < report.details.callWords.length; c++) {
        addId(report.details.callWords[c].sampleMsgId);
      }
    }
    if (report.laughStats && report.laughStats.sampleMsgIds) {
      for (var l = 0; l < report.laughStats.sampleMsgIds.length; l++) {
        addId(report.laughStats.sampleMsgIds[l]);
      }
    }
    if (report.conversations) {
      var fcs = report.conversations.funnyCandidates || [];
      for (var f = 0; f < fcs.length; f++) addId(fcs[f].msgId);
      var sess = report.conversations.topSessions || [];
      for (var s = 0; s < sess.length; s++) addId(sess[s].startMsgId);
    }

    shuffleArrayInPlace(ids);
    return ids;
  }

  function buildEventCommentary(eventType, payload, report) {
    if (!report) return null;

    if (eventType === "zone_opened" && payload) {
      if (payload.exploredCount === 4) {
        return {
          tag: "Penjelajah Sejati",
          mood: "proud",
          obsKey: "adv_all_zones",
          text: "Keempat zona Memory Adventure sudah kamu kunjungi! Tinggal pastikan semua reward-nya diamankan."
        };
      }
      if (payload.zoneId === "beginning") {
        if (report.timeline.startDateKey) {
          return {
            tag: "Membuka Awal Cerita",
            mood: "proud",
            obsKey: "zone_beginning",
            jumpMsgId: report.timeline.firstUserMsgId,
            text: pickMimiVariant("zone_beginning", [
              "Menengok pesan pertama pada " + fmtDate(report.timeline.startDateKey) + ". Dari satu bubble itu lahir " + fmtNum(report.totals.userMessages) + " pesan!",
              "Mesin waktu mundur ke " + fmtDate(report.timeline.startDateKey) + ". Masih canggung atau langsung akrab waktu itu?"
            ])
          };
        }
        return { tag: "Awal Arsip", mood: "curious", text: "Menengok titik mula arsip percakapan ini." };
      }
      if (payload.zoneId === "funny") {
        if (report.laughStats.totalMessagesWithLaugh > 0) {
          return {
            tag: "Pojok Tawa",
            mood: "teasing",
            obsKey: "zone_funny",
            text: pickMimiVariant("zone_funny", [
              "Ada " + fmtNum(report.laughStats.totalMessagesWithLaugh) + " pesan bertanda tawa. Ayo kita cek selera humor kalian beneran lucu atau garing!",
              "Selamat datang di Pojok Tawa! Apakah " + fmtNum(report.laughStats.totalMessagesWithLaugh) + " tawa ini masih lucu kalau dibaca ulang sekarang?"
            ])
          };
        }
        return {
          tag: "Pojok Tawa",
          mood: "curious",
          text: "Hm, aku nggak nemu ekspresi tawa eksplisit di sini. Obrolannya tipe yang kalem atau serius manis ya?"
        };
      }
      if (payload.zoneId === "midnight") {
        if (report.midnight.totalCount > 0) {
          return {
            tag: "Zona Malam",
            mood: "sleepy",
            obsKey: "zone_midnight",
            jumpMsgId: report.midnight.latestNightMsgId,
            text: pickMimiVariant("zone_midnight", [
              fmtNum(report.midnight.totalCount) + " pesan tercipta di jam 22:00-04:59. Jam segitu memang paling gampang kebablasan begadang.",
              "Masuk ke Zona Malam (" + report.midnight.sharePct + "% dari arsip). Biasanya obrolan di jam segini paling jujur!"
            ])
          };
        }
        return {
          tag: "Zona Malam",
          mood: "happy",
          text: "Bersih! Nol pesan tengah malam. M.I.M.I. salut sama jam tidur kalian."
        };
      }
      if (payload.zoneId === "details") {
        var calls = (report.details && report.details.callWords) || [];
        if (calls.length > 0) {
          return {
            tag: "Detail Kecil",
            mood: "teasing",
            obsKey: "zone_details",
            jumpMsgId: calls[0].sampleMsgId,
            text: pickMimiVariant("zone_details", [
              "Aku menangkap panggilan \"" + calls[0].word + "\" sebanyak " + fmtNum(calls[0].count) + " kali. Cie, konsisten banget!",
              "Detail kecil nggak pernah bohong: kata \"" + calls[0].word + "\" saja muncul " + fmtNum(calls[0].count) + " kali di arsip."
            ])
          };
        }
        return {
          tag: "Detail Kecil",
          mood: "curious",
          text: "Kadang kebiasaan kecil lebih jujur bercerita daripada angka besar. Coba lihat kata khasnya!"
        };
      }
    }

    if (eventType === "reward_unlocked" && payload) {
      return {
        tag: "Jejak Terbuka",
        mood: "happy",
        obsKey: "reward_" + (payload.title || "x"),
        text: pickMimiVariant("reward_unlocked", [
          "\"" + payload.title + "\" baru saja diamankan! Satu keping kenangan resmi masuk koleksi.",
          "Segel terbuka! \"" + payload.title + "\" kini tersimpan rapi di Collection Room.",
          "Mantap! \"" + payload.title + "\" berhasil diklaim. Masih ada rahasia lain menunggu!"
        ])
      };
    }

    if (eventType === "detective_answered" && payload) {
      if (payload.isCorrect) {
        mimiState.detectiveStreak++;
        if (mimiState.detectiveStreak >= 3) {
          return {
            tag: "Streak Detektif x" + mimiState.detectiveStreak,
            mood: "proud",
            text: pickMimiVariant("det_streak", [
              mimiState.detectiveStreak + " jawaban benar beruntun! Ingatanmu soal \"" + payload.category + "\" tajam banget!",
              "Hattrick " + mimiState.detectiveStreak + "x benar! Jangan-jangan kamu barusan nyontek arsip ya?"
            ])
          };
        }
        return {
          tag: "Detektif Tajam",
          mood: "happy",
          text: pickMimiVariant("det_right", [
            "Tebakan soal \"" + payload.category + "\" bener! Kayaknya kamu rajin baca ulang chat lama ya?",
            "Tepat sasaran! Bukti arsip membenarkan instingmu soal \"" + payload.category + "\".",
            "Skor naik! Soal \"" + payload.category + "\" terlalu mudah buat ingatanmu."
          ])
        };
      }
      mimiState.detectiveStreak = 0;
      return {
        tag: "Ketahuan Lupa",
        mood: "teasing",
        text: pickMimiVariant("det_wrong", [
          "Lho, salah tebak \"" + payload.category + "\"? Padahal jawabannya \"" + payload.correctAnswer + "\". Buka bukti chatnya biar inget lagi!",
          "Melenceng dikit! Jawaban aslinya \"" + payload.correctAnswer + "\". Nggak apa-apa, arsipnya emang tebal!",
          "Hehe, jebakan arsip berhasil! Yang benar itu \"" + payload.correctAnswer + "\". Ayo intip buktinya!"
        ])
      };
    }

    if (eventType === "detective_finished" && payload) {
      if (payload.total === 0) return null;
      if (payload.score === payload.total) {
        return {
          tag: "Tantangan Selesai",
          mood: "proud",
          obsKey: "det_perfect",
          text: pickMimiVariant("det_fin_perfect", [
            "Skor sempurna " + payload.score + "/" + payload.total + "! Ingatanmu soal arsip ini ngeri juga.",
            "100% akurat (" + payload.score + "/" + payload.total + ")! Lencana Master Detektif wajib kamu miliki."
          ])
        };
      }
      if (payload.score >= Math.ceil(payload.total * 0.6)) {
        return {
          tag: "Tantangan Selesai",
          mood: "happy",
          text: pickMimiVariant("det_fin_mid", [
            "Skor " + payload.score + "/" + payload.total + " — lumayan tajam! Sisanya bisa dijadiin alasan buat baca ulang chat lama.",
            "Hasil bagus (" + payload.score + "/" + payload.total + "). Coba main lagi biar dapat pertanyaan dari sisi arsip yang lain!"
          ])
        };
      }
      return {
        tag: "Tantangan Selesai",
        mood: "teasing",
        text: "Skor " + payload.score + "/" + payload.total + " — waktunya nostalgia ke Chat Room buat nyegerin ingatan!"
      };
    }

    if (eventType === "detective_replayed") {
      mimiState.detectiveStreak = 0;
      return {
        tag: "Ronde Baru",
        mood: "detective",
        text: pickMimiVariant("det_replay", [
          "Siap diuji lagi? Aku sudah acak ulang soal-soal dari arsipmu!",
          "Ronde baru dimulai. Jangan sampai kejebak sama fakta chat sendiri lagi ya!"
        ])
      };
    }

    if (eventType === "collectible_opened" && payload) {
      var progNote = (typeof payload.unlockedCount === "number" && payload.totalCount > 0)
        ? (" (" + payload.unlockedCount + "/" + payload.totalCount + " koleksi terbuka)") : "";
      if (payload.unlocked) {
        return {
          tag: payload.kind ? ("Koleksi: " + payload.kind) : "Lemari Kenangan",
          mood: "proud",
          text: pickMimiVariant("col_open", [
            "Lagi mengintip \"" + payload.name + "\" ya? Semua datanya asli dari arsipmu sendiri" + progNote + ".",
            "Ini salah satu artefak favoritku: \"" + payload.name + "\"!" + progNote
          ])
        };
      }
      return {
        tag: "Masih Terkunci",
        mood: "detective",
        text: "\"" + payload.name + "\" masih digembok. Selesaikan syaratnya dulu baru boleh lihat isinya!"
      };
    }

    if (eventType === "wrapped_slide_changed" && payload && payload.slideId) {
      var sid = payload.slideId;
      if (mimiState.seenWrappedSlides[sid]) return null;
      var nowW = Date.now();
      if (nowW - mimiState.lastWrappedPopupAt < MIMI_WRAPPED_SLIDE_COOLDOWN_MS) return null;
      mimiState.seenWrappedSlides[sid] = true;
      mimiState.lastWrappedPopupAt = nowW;

      if (sid === "totals") {
        return {
          tag: "Slide Rekap",
          mood: "shocked",
          text: fmtNum(report.totals.userMessages) + " pesan terkumpul di sini. Kalau dibaca dari awal sambil minum teh, butuh berapa jam tuh?"
        };
      }
      if (sid === "sender" && report.participants.length >= 2) {
        return {
          tag: "Papan Skor",
          mood: "teasing",
          text: report.participants[0].name + " memimpin jumlah bubble, tapi jumlah pesan bukan lomba ya — cuma fakta lucu arsip!"
        };
      }
      if (sid === "midnight" && report.midnight.totalCount > 0) {
        return {
          tag: "Rekap Malam",
          mood: "sleepy",
          jumpMsgId: report.midnight.latestNightMsgId,
          text: "Ternyata ada " + fmtNum(report.midnight.totalCount) + " pesan yang lahir lewat jam 22:00. Ngaku, siapa yang paling susah merem?"
        };
      }
      if (sid === "words" && report.words.topWords.length > 0) {
        return {
          tag: "Kamus Kalian",
          mood: "curious",
          jumpMsgId: report.words.topWords[0].sampleMsgId,
          text: "Kata \"" + report.words.topWords[0].word + "\" menang telak! Kira-kira di kehidupan nyata juga sesering itu diucapin?"
        };
      }
      if (sid === "laughs" && report.laughStats.totalMessagesWithLaugh > 0) {
        var lsSample = report.laughStats.sampleMsgIds && report.laughStats.sampleMsgIds.length > 0 ? report.laughStats.sampleMsgIds[0] : -1;
        return {
          tag: "Radar Tawa",
          mood: "happy",
          jumpMsgId: lsSample,
          text: "Ternyata " + report.laughStats.laughMessagePct + "% pesan di arsip ini ada tawanya. Lumayan sehat jiwa raga nih!"
        };
      }
      if (sid === "personality" && report.playfulLabel) {
        return {
          tag: "Kepribadian Chat",
          mood: "proud",
          text: "Julukan \"" + report.playfulLabel.title + "\" cocok banget buat pola ngobrol kalian di arsip ini!"
        };
      }
      if (sid === "discoveries") {
        return {
          tag: "Temuan Tak Terduga",
          mood: "happy",
          text: "Ini bagian favoritku! Klik tombol lompatnya kalau mau lihat langsung momen aslinya di Chat Room."
        };
      }
      return null;
    }

    if (eventType === "search_performed" && payload) {
      var q = payload.query || "";
      var hits = payload.hitsCount || 0;
      if (!q) return null;
      if (hits === 0) {
        return {
          tag: "Pencarian Nihil",
          mood: "curious",
          text: "Kata \"" + truncateText(q, 24) + "\" nggak ketemu di seluruh arsip. Coba kata lain atau cek ejaan khas kalian!"
        };
      }
      if (hits >= 25) {
        return {
          tag: "Kata Populer!",
          mood: "shocked",
          text: "Whoa! Kata \"" + truncateText(q, 24) + "\" muncul di " + fmtNum(hits) + " pesan! Kayaknya kata ini penting banget ya?"
        };
      }
      if (hits === 1) {
        return {
          tag: "Temuan Langka",
          mood: "detective",
          text: "Cuma muncul tepat 1 kali di seluruh arsip: \"" + truncateText(q, 24) + "\". Kamu lagi nyari momen super spesifik ya?"
        };
      }
      return null;
    }

    if (eventType === "self_changed" && payload && payload.sender) {
      return {
        tag: "Ganti Sudut Pandang",
        mood: "curious",
        text: "Sudut pandang kanan sekarang diatur sebagai " + payload.sender + ". Rasanya langsung beda ya baca ulang dari sisi sebelah?"
      };
    }

    if (eventType === "tab_changed" && payload) {
      if (payload.tab === "wrapped") {
        return {
          tag: "Memory Wrapped",
          mood: "happy",
          text: pickMimiVariant("tab_wrapped", [
            "Siap lihat rekap " + fmtNum(report.totals.userMessages) + " pesan? Jangan kaget sama jam aktif kalian!",
            "Panggung rekap siap! Mari lihat kebiasaan unik apa yang terekam di arsip ini."
          ])
        };
      }
      if (payload.tab === "adventure") {
        return {
          tag: "Memory Adventure",
          mood: "curious",
          text: pickMimiVariant("tab_adventure", [
            "Empat zona eksplorasi siap dibuka! Mulai dari pesan pertama atau langsung intip Pojok Tawa?",
            "Saatnya berburu bukti seru di 4 zona arsip — tiap zona punya reward unik."
          ])
        };
      }
      if (payload.tab === "detective") {
        return {
          tag: "Chat Detective",
          mood: "detective",
          text: pickMimiVariant("tab_detective", [
            "Waktunya uji ingatan! Berapa pertanyaan soal chat kalian sendiri yang bisa kamu jawab benar?",
            "Topi detektif terpasang! Semua soal 100% dari data arsipmu — nggak ada jebakan fiktif."
          ])
        };
      }
      if (payload.tab === "collection") {
        var colInfo = (MM.Collectibles && MM.Collectibles.getSummary) ? MM.Collectibles.getSummary() : null;
        var colLine = colInfo
          ? ("Baru terbuka " + colInfo.unlockedCount + " dari " + colInfo.totalCount + " collectible. Jelajahi zona & kuis buat buka sisanya!")
          : "Selamat datang di Lemari Collectible! Klik kartu apa saja untuk melihat detail datanya.";
        return {
          tag: "Collection Room",
          mood: "proud",
          text: colLine
        };
      }
    }

    return null;
  }

  function buildApprovedAiSummary(report, includeSample) {
    if (!report) return "";
    var lines = [
      "Ringkasan Statistik Arsip (Tanpa File Lengkap):",
      "- Total pesan pengirim: " + report.totals.userMessages,
      "- Hari aktif: " + report.timeline.activeDaysCount + (report.timeline.startDateKey ? (" (" + report.timeline.startDateKey + " s/d " + report.timeline.endDateKey + ")") : ""),
      "- Jumlah pengirim terdeteksi: " + report.participants.length,
      "- Pesan jam malam (22:00-04:59): " + report.midnight.totalCount + " (" + report.midnight.sharePct + "%)",
      "- Pesan mengandung tawa: " + report.laughStats.totalMessagesWithLaugh + " (" + report.laughStats.laughMessagePct + "%)",
      "- Jam paling ramai: " + fmtHourRange(report.peaks.mostActiveHour.hour)
    ];

    if (report.words.topWords.length > 0) {
      var wordsPreview = report.words.topWords.slice(0, 5).map(function (w) {
        return w.word + " (" + w.count + "x)";
      }).join(", ");
      lines.push("- 5 kata populer (tanpa stopword): " + wordsPreview);
    }

    if (includeSample && report.timeline.firstUserMsgId >= 0) {
      var firstM = MM.Database.getById(report.timeline.firstUserMsgId);
      if (firstM && firstM.text) {
        lines.push("- Potongan pesan pertama (disetujui): \"" + truncateText(firstM.text, 90) + "\"");
      }
    }

    return lines.join("\n");
  }

  function requestOptionalAiCommentary(summaryText) {
    var endpoint = (mimiState.aiEndpoint || "").trim();
    if (!endpoint) {
      mimiState.aiStatusNote = "Endpoint AI belum diisi. Menggunakan komentar rule-based lokal sebagai fallback.";
      mimiState.currentSource = "rule";
      if (mimiState.container) MM.Mimi.render(mimiState.container, mimiState.activeTab);
      return;
    }

    if (!/^https?:\/\//i.test(endpoint)) {
      mimiState.aiStatusNote = "URL endpoint harus diawali http:// atau https://. Fallback lokal tetap aktif.";
      mimiState.currentSource = "rule";
      if (mimiState.container) MM.Mimi.render(mimiState.container, mimiState.activeTab);
      return;
    }

    if (typeof global.fetch !== "function") {
      mimiState.aiStatusNote = "Browser tidak mendukung fetch API. Menggunakan fallback rule-based lokal.";
      mimiState.currentSource = "rule";
      if (mimiState.container) MM.Mimi.render(mimiState.container, mimiState.activeTab);
      return;
    }

    mimiState.aiLoading = true;
    mimiState.aiStatusNote = "Mengirim ringkasan yang disetujui ke endpoint AI...";
    clearMimiAutoHide();
    if (mimiState.container) MM.Mimi.render(mimiState.container, mimiState.activeTab);

    var headers = { "Content-Type": "application/json" };
    var key = (mimiState.aiApiKey || "").trim();
    if (key) {
      headers["Authorization"] = "Bearer " + key;
    }

    var bodyPayload = {
      model: (mimiState.aiModel || "gpt-4o-mini").trim(),
      temperature: 0.7,
      max_tokens: 110,
      messages: [
        {
          role: "system",
          content: "Kamu adalah M.I.M.I. (Memory Intelligence & Memory Interpreter), maskot penjaga arsip yang playful, sedikit jahil/tengil, sarkas ringan, penasaran, dan singkat (maksimal 2 kalimat bahasa Indonesia). Gunakan HANYA fakta yang ada di ringkasan berikut; jangan mengarang fakta lain."
        },
        {
          role: "user",
          content: summaryText
        }
      ]
    };

    global.fetch(endpoint, {
      method: "POST",
      headers: headers,
      body: JSON.stringify(bodyPayload)
    }).then(function (res) {
      if (!res.ok) {
        throw new Error("HTTP " + res.status);
      }
      return res.json();
    }).then(function (data) {
      mimiState.aiLoading = false;
      var aiText = "";
      if (data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) {
        aiText = String(data.choices[0].message.content).trim();
      } else if (data && typeof data.reply === "string") {
        aiText = data.reply.trim();
      } else if (data && typeof data.text === "string") {
        aiText = data.text.trim();
      }

      if (!aiText) {
        throw new Error("Format respons AI kosong");
      }

      mimiState.currentTag = "M.I.M.I. (AI Opsional)";
      mimiState.currentMood = "happy";
      mimiState.currentLine = truncateText(aiText, 240);
      mimiState.currentQuote = "";
      mimiState.currentJumpMsgId = -1;
      mimiState.currentIsFresh = true;
      mimiState.currentSource = "ai";
      mimiState.popupVisible = true;
      mimiState.aiStatusNote = "Komentar AI berhasil dibuat dari ringkasan yang kamu setujui.";
      if (mimiState.container) MM.Mimi.render(mimiState.container, mimiState.activeTab);
    }).catch(function (err) {
      mimiState.aiLoading = false;
      mimiState.currentSource = "rule";
      MM.Mimi.cycleComment();
      mimiState.aiStatusNote = "AI eksternal tidak merespons (" + (err && err.message ? err.message : "gagal terhubung") + "). Otomatis kembali ke komentar lokal tanpa AI.";
      if (mimiState.container) MM.Mimi.render(mimiState.container, mimiState.activeTab);
    });
  }

  MM.Mimi = {
    implemented: true,

    prepare: function () {
      clearMimiAutoHide();
      var report = MM.Stats && MM.Stats.getReport ? MM.Stats.getReport() : null;
      mimiState.commentsPool = buildRuleBasedObservations(report);
      mimiState.randomGemIds = buildRandomGemIds(report);
      mimiState.commentCursor = 0;
      mimiState.randomGemCursor = 0;
      mimiState.currentSource = "rule";
      mimiState.popupVisible = false;
      mimiState.muted = false;
      mimiState.isHovered = false;
      mimiState.lastScrollPopupAt = 0;
      mimiState.lastWrappedPopupAt = 0;
      mimiState.seenScrollMsgIds = {};
      mimiState.seenWrappedSlides = {};
      mimiState.seenObsKeys = {};
      mimiState.discoveredCount = 0;
      mimiState.lastQuipByBucket = {};
      mimiState.detectiveStreak = 0;
      mimiState.hasUnreadSurprise = Boolean(report && mimiState.commentsPool.length > 0);
      mimiState.currentQuote = "";
      mimiState.currentJumpMsgId = -1;
      mimiState.currentIsFresh = false;
      mimiState.showAiDrawer = false;
      mimiState.aiLoading = false;
      mimiState.aiStatusNote = "";

      if (mimiState.commentsPool.length > 0) {
        var firstObs = mimiState.commentsPool[0];
        mimiState.currentTag = firstObs.tag;
        mimiState.currentMood = firstObs.mood || "idle";
        mimiState.currentLine = firstObs.text;
        mimiState.currentQuote = firstObs.quote || "";
        mimiState.currentJumpMsgId = typeof firstObs.msgId === "number" ? firstObs.msgId : -1;
      } else {
        mimiState.currentTag = "Penjaga Arsip";
        mimiState.currentMood = "idle";
        mimiState.currentLine = "Arsip siap dijelajahi.";
      }
      mimiState.prepared = Boolean(report);
    },

    getCurrentCommentary: function () {
      return {
        tag: mimiState.currentTag,
        mood: mimiState.currentMood,
        text: mimiState.currentLine,
        quote: mimiState.currentQuote,
        jumpMsgId: mimiState.currentJumpMsgId,
        source: mimiState.currentSource,
        popupVisible: mimiState.popupVisible,
        muted: mimiState.muted,
        poolSize: mimiState.commentsPool.length,
        gemCount: mimiState.randomGemIds.length,
        discoveredCount: mimiState.discoveredCount
      };
    },

    cycleComment: function () {
      if (mimiState.commentsPool.length === 0) return;
      mimiState.commentCursor = (mimiState.commentCursor + 1) % mimiState.commentsPool.length;
      var next = mimiState.commentsPool[mimiState.commentCursor];
      showMimiPopup(next.tag, next.text, next.quote || "", "rule", {
        mood: next.mood || "idle",
        jumpMsgId: typeof next.msgId === "number" ? next.msgId : -1,
        obsKey: next.key
      });
    },

    surprise: function () {
      var report = MM.Stats && MM.Stats.getReport ? MM.Stats.getReport() : null;
      if (!report) return;
      if (mimiState.randomGemIds.length > 0 && MM.Database && MM.Database.getById) {
        var gemId = mimiState.randomGemIds[mimiState.randomGemCursor % mimiState.randomGemIds.length];
        mimiState.randomGemCursor = (mimiState.randomGemCursor + 1) % mimiState.randomGemIds.length;
        var gemMsg = MM.Database.getById(gemId);
        if (gemMsg) {
          var reaction = analyzeMessageForMimi(gemMsg, report);
          if (reaction) {
            showMimiPopup(
              "Momen Acak \u2022 " + reaction.tag,
              reaction.text,
              reaction.quote,
              "rule",
              {
                mood: reaction.mood || "curious",
                jumpMsgId: gemMsg.id,
                obsKey: "gem_" + gemMsg.id
              }
            );
            return;
          }
        }
      }
      this.cycleComment();
    },

    reactToMessage: function (msg, triggerSource) {
      var report = MM.Stats && MM.Stats.getReport ? MM.Stats.getReport() : null;
      if (!report || !msg) return;

      var src = triggerSource || "click";
      if (mimiState.muted && src !== "click") {
        return;
      }

      var reaction = analyzeMessageForMimi(msg, report);
      if (!reaction) return;

      if (src === "scroll") {
        if (!reaction.notable) return;
        if (mimiState.seenScrollMsgIds[msg.id]) return;
        var now = Date.now();
        if (now - mimiState.lastScrollPopupAt < MIMI_SCROLL_COOLDOWN_MS) return;
        mimiState.seenScrollMsgIds[msg.id] = true;
        mimiState.lastScrollPopupAt = now;
      }

      showMimiPopup(reaction.tag, reaction.text, reaction.quote, "rule", {
        mood: reaction.mood || "idle",
        jumpMsgId: typeof reaction.msgId === "number" ? reaction.msgId : msg.id,
        obsKey: reaction.obsKey || ("msg_" + msg.id)
      });
    },

    considerVisibleMessage: function (msg) {
      this.reactToMessage(msg, "scroll");
    },

    onTabChange: function (tabName) {
      mimiState.activeTab = tabName || "chat";
      mimiState.showAiDrawer = false;
      var report = MM.Stats && MM.Stats.getReport ? MM.Stats.getReport() : null;

      if (tabName === "chat") {
        // Saat berpindah ke tab Chat Room biasa, sembunyikan popup agar baca chat tetap nyaman
        clearMimiAutoHide();
        mimiState.popupVisible = false;
        return;
      }

      if (report && !mimiState.muted) {
        var evComment = buildEventCommentary("tab_changed", { tab: tabName }, report);
        if (evComment) {
          showMimiPopup(evComment.tag, evComment.text, "", "rule", {
            mood: evComment.mood || "idle",
            jumpMsgId: typeof evComment.jumpMsgId === "number" ? evComment.jumpMsgId : -1,
            obsKey: evComment.obsKey
          });
        }
      }
    },

    notify: function (eventType, payload) {
      if (mimiState.muted) return;
      var report = MM.Stats && MM.Stats.getReport ? MM.Stats.getReport() : null;
      if (!report) return;
      var evComment = buildEventCommentary(eventType, payload, report);
      if (evComment) {
        showMimiPopup(evComment.tag, evComment.text, "", "rule", {
          mood: evComment.mood || "idle",
          jumpMsgId: typeof evComment.jumpMsgId === "number" ? evComment.jumpMsgId : -1,
          obsKey: evComment.obsKey
        });
      }
    },

    dismiss: function () {
      clearMimiAutoHide();
      mimiState.popupVisible = false;
      mimiState.showAiDrawer = false;
      if (mimiState.container) {
        this.render(mimiState.container, mimiState.activeTab);
      }
    },

    render: function (container, activeTab) {
      if (!container) return;
      mimiState.container = container;
      if (activeTab) mimiState.activeTab = activeTab;
      clearEl(container);

      var report = MM.Stats && MM.Stats.getReport ? MM.Stats.getReport() : null;
      if (!report) {
        container.hidden = true;
        return;
      }

      if (!mimiState.prepared) {
        this.prepare();
      }

      container.hidden = false;

      // Mode tersembunyi: tombol melayang mungil di pojok kanan bawah
      if (!mimiState.popupVisible) {
        var fab = el("button", "mm-mimi-fab" + (mimiState.muted ? " is-muted" : "") + (mimiState.hasUnreadSurprise && !mimiState.muted ? " has-surprise" : ""));
        fab.type = "button";
        fab.title = mimiState.muted ? "M.I.M.I. disenyapkan (klik untuk aktifkan)" : "Panggil M.I.M.I. — punya celetukan baru dari arsip!";
        fab.setAttribute("aria-label", "Panggil M.I.M.I. Penjaga Arsip");
        fab.appendChild(createMimiAvatarSvg(24, mimiState.muted ? "sleepy" : mimiState.currentMood));
        fab.appendChild(el("span", "mm-mimi-fab-lbl", mimiState.muted ? "M.I.M.I. (Senyap)" : "M.I.M.I."));
        if (mimiState.hasUnreadSurprise && !mimiState.muted) {
          var dot = el("span", "mm-mimi-fab-dot");
          dot.setAttribute("aria-hidden", "true");
          fab.appendChild(dot);
        }
        fab.addEventListener("click", function () {
          mimiState.muted = false;
          if (!mimiState.currentLine && mimiState.commentsPool.length > 0) {
            var firstObs = mimiState.commentsPool[0];
            mimiState.currentTag = firstObs.tag;
            mimiState.currentMood = firstObs.mood || "idle";
            mimiState.currentLine = firstObs.text;
            mimiState.currentQuote = firstObs.quote || "";
            mimiState.currentJumpMsgId = typeof firstObs.msgId === "number" ? firstObs.msgId : -1;
          }
          showMimiPopup(mimiState.currentTag, mimiState.currentLine, mimiState.currentQuote, mimiState.currentSource, {
            mood: mimiState.currentMood,
            jumpMsgId: mimiState.currentJumpMsgId,
            obsKey: mimiState.commentsPool.length > 0 ? mimiState.commentsPool[mimiState.commentCursor].key : ""
          });
        });
        container.appendChild(fab);
        return;
      }

      // Popup Notifikasi Mengambang M.I.M.I.
      var popup = el("aside", "mm-mimi-popup");
      popup.setAttribute("role", "status");
      popup.setAttribute("aria-label", "Notifikasi M.I.M.I.");

      popup.addEventListener("mouseenter", function () {
        mimiState.isHovered = true;
        clearMimiAutoHide();
      });
      popup.addEventListener("mouseleave", function () {
        mimiState.isHovered = false;
        scheduleMimiAutoHide();
      });

      var topRow = el("div", "mm-mimi-popup-top");
      var identity = el("div", "mm-mimi-popup-id");
      var avatar = el("div", "mm-mimi-avatar");
      avatar.setAttribute("aria-hidden", "true");
      avatar.appendChild(createMimiAvatarSvg(32, mimiState.currentMood));
      identity.appendChild(avatar);

      var titleWrap = el("div", "mm-mimi-head");
      titleWrap.appendChild(el("strong", "mm-mimi-name", "M.I.M.I."));
      titleWrap.appendChild(el("span", "mm-mimi-tag", mimiState.currentTag));
      if (mimiState.currentIsFresh) {
        titleWrap.appendChild(el("span", "mm-mimi-fresh-pill", "Temuan Baru"));
      }
      if (mimiState.discoveredCount > 0) {
        titleWrap.appendChild(el("span", "mm-mimi-counter", fmtNum(mimiState.discoveredCount) + " temuan"));
      }
      identity.appendChild(titleWrap);
      topRow.appendChild(identity);

      var closeBtn = el("button", "mm-mimi-close", "\u00D7");
      closeBtn.type = "button";
      closeBtn.title = "Tutup popup";
      closeBtn.setAttribute("aria-label", "Tutup popup M.I.M.I.");
      closeBtn.addEventListener("click", function () {
        MM.Mimi.dismiss();
      });
      topRow.appendChild(closeBtn);
      popup.appendChild(topRow);

      if (mimiState.currentQuote) {
        popup.appendChild(el("div", "mm-mimi-quote-ref", mimiState.currentQuote));
      }

      popup.appendChild(el("p", "mm-mimi-line", mimiState.currentLine));

      var actions = el("div", "mm-mimi-actions");

      var nextBtn = el("button", "mm-btn mm-btn-ghost mm-mimi-btn", "Celetukan Lain");
      nextBtn.type = "button";
      nextBtn.addEventListener("click", function () {
        MM.Mimi.cycleComment();
      });
      actions.appendChild(nextBtn);

      if (mimiState.randomGemIds.length > 0) {
        var surpriseBtn = el("button", "mm-btn mm-btn-ghost mm-mimi-btn mm-mimi-btn-surprise", "Momen Acak");
        surpriseBtn.type = "button";
        surpriseBtn.title = "Temukan satu momen tak terduga dari arsipmu";
        surpriseBtn.addEventListener("click", function () {
          MM.Mimi.surprise();
        });
        actions.appendChild(surpriseBtn);
      }

      if (mimiState.currentJumpMsgId >= 0 && MM.ChatRoom && typeof MM.ChatRoom.jumpToMessage === "function") {
        var jumpId = mimiState.currentJumpMsgId;
        var jumpBtn = el("button", "mm-btn mm-btn-ghost mm-mimi-btn mm-mimi-btn-jump", "Lihat Pesan");
        jumpBtn.type = "button";
        jumpBtn.title = "Lompat ke pesan asli di Chat Room";
        jumpBtn.addEventListener("click", function () {
          MM.ChatRoom.jumpToMessage(jumpId);
        });
        actions.appendChild(jumpBtn);
      }

      var aiToggleBtn = el(
        "button",
        "mm-btn " + (mimiState.showAiDrawer ? "mm-btn-primary" : "mm-btn-ghost") + " mm-mimi-btn",
        "AI Opsional"
      );
      aiToggleBtn.type = "button";
      aiToggleBtn.addEventListener("click", function () {
        mimiState.showAiDrawer = !mimiState.showAiDrawer;
        clearMimiAutoHide();
        MM.Mimi.render(mimiState.container, mimiState.activeTab);
        if (!mimiState.showAiDrawer) {
          scheduleMimiAutoHide();
        }
      });
      actions.appendChild(aiToggleBtn);

      var muteBtn = el("button", "mm-btn mm-btn-ghost mm-mimi-btn", "Senyapkan");
      muteBtn.type = "button";
      muteBtn.title = "Matikan popup otomatis M.I.M.I. sementara";
      muteBtn.addEventListener("click", function () {
        mimiState.muted = true;
        MM.Mimi.dismiss();
      });
      actions.appendChild(muteBtn);

      popup.appendChild(actions);

      // Drawer B: AI-Generated Commentary Opsional (Opt-In, Consent & Ringkasan Terbatas)
      if (mimiState.showAiDrawer) {
        var drawer = el("div", "mm-mimi-ai-drawer");
        drawer.appendChild(el("div", "mm-mimi-ai-title", "Mode AI Opsional (Privasi Terjaga & Fallback)"));
        drawer.appendChild(el(
          "p",
          "mm-mimi-ai-privacy",
          "Bawaan M.I.M.I. berjalan 100% lokal. Jika diaktifkan, file .txt lengkap TIDAK pernah dikirim \u2014 hanya ringkasan statistik di bawah yang dikirim ke endpoint pilihanmu."
        ));

        var sampleChkWrap = el("label", "mm-mimi-check-label");
        var sampleChk = el("input", "");
        sampleChk.type = "checkbox";
        sampleChk.checked = mimiState.aiIncludeSample;
        sampleChk.addEventListener("change", function () {
          mimiState.aiIncludeSample = this.checked;
          MM.Mimi.render(mimiState.container, mimiState.activeTab);
        });
        sampleChkWrap.appendChild(sampleChk);
        sampleChkWrap.appendChild(el("span", "", "Sertakan 1 potongan pesan pertama (maks 90 karakter)"));
        drawer.appendChild(sampleChkWrap);

        var summaryPreviewText = buildApprovedAiSummary(report, mimiState.aiIncludeSample);
        var previewBox = el("pre", "mm-mimi-ai-preview", summaryPreviewText);
        drawer.appendChild(previewBox);

        var consentWrap = el("label", "mm-mimi-check-label is-consent");
        var consentChk = el("input", "");
        consentChk.type = "checkbox";
        consentChk.checked = mimiState.aiConsented;
        consentChk.addEventListener("change", function () {
          mimiState.aiConsented = this.checked;
          MM.Mimi.render(mimiState.container, mimiState.activeTab);
        });
        consentWrap.appendChild(consentChk);
        consentWrap.appendChild(el("span", "", "Saya menyetujui pengiriman ringkasan di atas saja ke endpoint AI."));
        drawer.appendChild(consentWrap);

        var formRow = el("div", "mm-mimi-ai-form");

        var epInput = el("input", "mm-mimi-input");
        epInput.type = "url";
        epInput.placeholder = "URL Endpoint AI (https://...)";
        epInput.value = mimiState.aiEndpoint;
        epInput.addEventListener("input", function () {
          mimiState.aiEndpoint = this.value;
        });
        formRow.appendChild(epInput);

        var keyInput = el("input", "mm-mimi-input");
        keyInput.type = "password";
        keyInput.placeholder = "API Key / Token (sesi RAM saja)";
        keyInput.autocomplete = "off";
        keyInput.value = mimiState.aiApiKey;
        keyInput.addEventListener("input", function () {
          mimiState.aiApiKey = this.value;
        });
        formRow.appendChild(keyInput);

        drawer.appendChild(formRow);

        var drawerBtns = el("div", "mm-mimi-ai-btns");
        var genBtn = el(
          "button",
          "mm-btn mm-btn-primary mm-mimi-btn",
          mimiState.aiLoading ? "Memproses..." : "Minta Komentar AI"
        );
        genBtn.type = "button";
        genBtn.disabled = !mimiState.aiConsented || mimiState.aiLoading;
        genBtn.addEventListener("click", function () {
          requestOptionalAiCommentary(summaryPreviewText);
        });
        drawerBtns.appendChild(genBtn);

        var fallbackBtn = el("button", "mm-btn mm-btn-ghost mm-mimi-btn", "Mode Lokal");
        fallbackBtn.type = "button";
        fallbackBtn.addEventListener("click", function () {
          mimiState.currentSource = "rule";
          mimiState.aiStatusNote = "Mode lokal aktif tanpa koneksi eksternal.";
          MM.Mimi.cycleComment();
        });
        drawerBtns.appendChild(fallbackBtn);
        drawer.appendChild(drawerBtns);

        if (mimiState.aiStatusNote) {
          drawer.appendChild(el("div", "mm-mimi-ai-status", mimiState.aiStatusNote));
        }

        popup.appendChild(drawer);
      }

      container.appendChild(popup);
    },

    reset: function () {
      clearMimiAutoHide();
      mimiState.prepared = false;
      mimiState.activeTab = "chat";
      mimiState.popupVisible = false;
      mimiState.muted = false;
      mimiState.isHovered = false;
      mimiState.lastScrollPopupAt = 0;
      mimiState.lastWrappedPopupAt = 0;
      mimiState.seenScrollMsgIds = {};
      mimiState.seenWrappedSlides = {};
      mimiState.seenObsKeys = {};
      mimiState.discoveredCount = 0;
      mimiState.lastQuipByBucket = {};
      mimiState.detectiveStreak = 0;
      mimiState.commentsPool = [];
      mimiState.commentCursor = 0;
      mimiState.randomGemIds = [];
      mimiState.randomGemCursor = 0;
      mimiState.hasUnreadSurprise = false;
      mimiState.currentLine = "";
      mimiState.currentTag = "Penjaga Arsip";
      mimiState.currentMood = "idle";
      mimiState.currentQuote = "";
      mimiState.currentJumpMsgId = -1;
      mimiState.currentIsFresh = false;
      mimiState.currentSource = "rule";
      mimiState.showAiDrawer = false;
      mimiState.aiConsented = false;
      mimiState.aiIncludeSample = false;
      mimiState.aiEndpoint = "";
      mimiState.aiApiKey = "";
      mimiState.aiLoading = false;
      mimiState.aiStatusNote = "";
      if (mimiState.container) {
        clearEl(mimiState.container);
        mimiState.container.hidden = true;
      }
    }
  };

})(window, document);
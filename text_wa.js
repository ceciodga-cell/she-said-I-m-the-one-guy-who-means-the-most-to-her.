/* ==========================================================================
   MEMORY MACHINE - UI CONTROLLER & CHAT ROOM RENDERER (text_wa.js)
   Modul 10: MM.ChatRoom & MM.UI
   Phase 8: Terhubung penuh ke MM.Wrapped, MM.Adventure, MM.Detective, MM.Collectibles & MM.Mimi (100% DOM API murni)
   ========================================================================== */

(function (global, doc) {
  "use strict";

  var MM = global.MemoryMachine = global.MemoryMachine || {};

  /* ------------------------------------------------------------------------
     HELPERS FORMAT & RENDER DOM AMAN (XSS-SAFE)
     ------------------------------------------------------------------------ */

  var INDONESIAN_DAYS = [
    "Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"
  ];

  var INDONESIAN_MONTHS = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];

  var SENDER_COLORS = [
    "#0b8457", "#9b51e0", "#d9534f", "#2f80ed",
    "#c26d1f", "#1b8a8f", "#b83280", "#5a67d8"
  ];

  function clearElement(el) {
    if (el) {
      el.textContent = "";
    }
  }

  function formatNumber(n) {
    if (typeof n !== "number" || isNaN(n)) return "0";
    return n.toLocaleString("id-ID");
  }

  function formatIndonesianDate(dateKey, dayOfWeek) {
    if (!dateKey || dateKey === "0000-00-00") {
      return "Tanggal Tidak Dikenal";
    }
    var parts = dateKey.split("-");
    var year = parseInt(parts[0], 10);
    var monthIdx = parseInt(parts[1], 10) - 1;
    var day = parseInt(parts[2], 10);
    var dayName = (dayOfWeek !== undefined && dayOfWeek !== null) ? (INDONESIAN_DAYS[dayOfWeek] || "") : "";
    var monthName = INDONESIAN_MONTHS[monthIdx] || parts[1];
    return (dayName ? dayName + ", " : "") + day + " " + monthName + " " + year;
  }

  function getSenderColor(name) {
    var hash = 0;
    for (var i = 0; i < name.length; i++) {
      hash = ((hash << 5) - hash) + name.charCodeAt(i);
      hash |= 0;
    }
    var idx = Math.abs(hash) % SENDER_COLORS.length;
    return SENDER_COLORS[idx];
  }

  function appendHighlightedText(parentEl, text, lowerQuery, queryLen) {
    if (!text) return;
    if (!lowerQuery) {
      parentEl.appendChild(doc.createTextNode(text));
      return;
    }

    var lowerText = text.toLowerCase();
    var pos = 0;
    var idx = lowerText.indexOf(lowerQuery, pos);

    while (idx !== -1) {
      if (idx > pos) {
        parentEl.appendChild(doc.createTextNode(text.slice(pos, idx)));
      }
      var mark = doc.createElement("mark");
      mark.textContent = text.slice(idx, idx + queryLen);
      parentEl.appendChild(mark);
      pos = idx + queryLen;
      idx = lowerText.indexOf(lowerQuery, pos);
    }

    if (pos < text.length) {
      parentEl.appendChild(doc.createTextNode(text.slice(pos)));
    }
  }

  function appendMessageContent(parentEl, rawText, searchQuery) {
    var text = (rawText === null || rawText === undefined) ? "" : String(rawText);
    var q = (searchQuery || "").trim();
    var lowerQ = q ? q.toLowerCase() : "";
    var qLen = lowerQ.length;

    var urlRe = /https?:\/\/[^\s]+/g;
    var trailingPunctRe = /[.,!?;:)\]]/;
    var lastIndex = 0;
    var match;

    while ((match = urlRe.exec(text)) !== null) {
      var matchStart = match.index;
      var rawUrl = match[0];
      var cleanUrl = rawUrl;
      var trailing = "";

      while (cleanUrl.length > 0 && trailingPunctRe.test(cleanUrl.charAt(cleanUrl.length - 1))) {
        trailing = cleanUrl.charAt(cleanUrl.length - 1) + trailing;
        cleanUrl = cleanUrl.slice(0, -1);
      }

      if (matchStart > lastIndex) {
        appendHighlightedText(parentEl, text.slice(lastIndex, matchStart), lowerQ, qLen);
      }

      if (cleanUrl.length > 8) {
        var link = doc.createElement("a");
        link.href = cleanUrl;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        appendHighlightedText(link, cleanUrl, lowerQ, qLen);
        parentEl.appendChild(link);
      } else {
        appendHighlightedText(parentEl, cleanUrl, lowerQ, qLen);
      }

      if (trailing) {
        appendHighlightedText(parentEl, trailing, lowerQ, qLen);
      }

      lastIndex = matchStart + rawUrl.length;
    }

    if (lastIndex < text.length) {
      appendHighlightedText(parentEl, text.slice(lastIndex), lowerQ, qLen);
    }
  }

  function createEl(tag, className, text) {
    var el = doc.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined && text !== null) el.textContent = text;
    return el;
  }

  /* ------------------------------------------------------------------------
     MODUL CHAT ROOM (MM.ChatRoom)
     ------------------------------------------------------------------------ */

  var CHUNK_SIZE = 300;

  var chatState = {
    selfSender: "",
    showSenderName: true,
    darkTheme: false,
    windowStart: 0,
    windowEnd: 0,
    searchQuery: "",
    searchHits: [],
    searchCursor: -1,
    jumpedMsgId: -1,
    searchTimer: null,
    scrollMimiTimer: null
  };

  var dom = {};

  function cacheDOM() {
    dom.app = doc.getElementById("mmApp");
    dom.fileInput = doc.getElementById("mmFileInput");
    dom.dropZone = doc.getElementById("mmDropZone");
    dom.emptyState = doc.getElementById("mmEmptyState");
    dom.alertBanner = doc.getElementById("mmAlertBanner");
    dom.progressPanel = doc.getElementById("mmProgressPanel");
    dom.progressText = doc.getElementById("mmProgressText");
    dom.progressPercent = doc.getElementById("mmProgressPercent");
    dom.progressFill = doc.getElementById("mmProgressFill");
    dom.perfToggle = doc.getElementById("mmPerfToggle");
    dom.clearSessionBtn = doc.getElementById("mmClearSessionBtn");
    dom.backToToyBoxBtn = doc.getElementById("mmBackToToyBoxBtn");
    dom.mimiDock = doc.getElementById("mmMimiDock");

    dom.navButtons = doc.querySelectorAll(".mm-nav-btn");
    dom.tabPanels = {
      chat: doc.getElementById("tab-chat"),
      wrapped: doc.getElementById("tab-wrapped"),
      adventure: doc.getElementById("tab-adventure"),
      detective: doc.getElementById("tab-detective"),
      collection: doc.getElementById("tab-collection")
    };

    dom.metaFileName = doc.getElementById("mmMetaFileName");
    dom.metaSummary = doc.getElementById("mmMetaSummary");
    dom.warningsToggle = doc.getElementById("mmWarningsToggle");
    dom.warningsBox = doc.getElementById("mmWarningsBox");
    dom.warningsList = doc.getElementById("mmWarningsList");

    dom.waRoom = doc.getElementById("waRoom");
    dom.selfSelect = doc.getElementById("waSelfSelect");
    dom.showSenderToggle = doc.getElementById("waShowSenderToggle");
    dom.themeToggle = doc.getElementById("waThemeToggle");
    dom.searchInput = doc.getElementById("waSearchInput");
    dom.searchClearBtn = doc.getElementById("waSearchClearBtn");
    dom.searchNav = doc.getElementById("waSearchNav");
    dom.searchCounter = doc.getElementById("waSearchCounter");
    dom.searchPrev = doc.getElementById("waSearchPrev");
    dom.searchNext = doc.getElementById("waSearchNext");

    dom.jumpStartBtn = doc.getElementById("waJumpStartBtn");
    dom.loadPrevBtn = doc.getElementById("waLoadPrevBtn");
    dom.windowInfo = doc.getElementById("waWindowInfo");
    dom.jumpEndBtn = doc.getElementById("waJumpEndBtn");
    dom.loadNextBtn = doc.getElementById("waLoadNextBtn");
    dom.canvas = doc.getElementById("waMessagesCanvas");

    dom.adventureStatus = doc.getElementById("mmAdventureStatus");
    dom.detectiveStatus = doc.getElementById("mmDetectiveStatus");
    dom.collectionStatus = doc.getElementById("mmCollectionStatus");
  }

  MM.ChatRoom = {
    initAfterLoad: function () {
      var participants = MM.Database.getParticipants();
      var total = MM.Database.getCount();

      clearElement(dom.selfSelect);

      if (participants.length === 0) {
        var noneOpt = doc.createElement("option");
        noneOpt.value = "";
        noneOpt.textContent = "Tidak ada pengirim";
        dom.selfSelect.appendChild(noneOpt);
        chatState.selfSender = "";
      } else {
        for (var i = 0; i < participants.length; i++) {
          var opt = doc.createElement("option");
          opt.value = participants[i].name;
          opt.textContent = participants[i].name + " (" + participants[i].count + ")";
          dom.selfSelect.appendChild(opt);
        }
        chatState.selfSender = participants[0].name;
        dom.selfSelect.value = chatState.selfSender;
      }

      chatState.searchQuery = "";
      chatState.searchHits = [];
      chatState.searchCursor = -1;
      chatState.jumpedMsgId = -1;
      dom.searchInput.value = "";
      dom.searchClearBtn.hidden = true;
      dom.searchNav.hidden = true;

      chatState.windowStart = 0;
      chatState.windowEnd = Math.min(total, CHUNK_SIZE);

      this.renderWindow();
      dom.canvas.scrollTop = 0;
    },

    renderWindow: function () {
      var total = MM.Database.getCount();
      clearElement(dom.canvas);

      if (total === 0) {
        var emptyEl = createEl("div", "wa-canvas-empty", "Belum ada pesan untuk ditampilkan.");
        dom.canvas.appendChild(emptyEl);
        this.updatePagerControls();
        return;
      }

      var slice = MM.Database.getSlice(chatState.windowStart, chatState.windowEnd);
      var frag = doc.createDocumentFragment();
      var lastDateKey = null;
      var lastSender = null;

      if (chatState.windowStart > 0) {
        var prevMsg = MM.Database.getById(chatState.windowStart - 1);
        if (prevMsg) {
          lastDateKey = prevMsg.dateKey;
          lastSender = prevMsg.type === "system" ? null : prevMsg.sender;
        }
      }

      for (var i = 0; i < slice.length; i++) {
        var msg = slice[i];

        if (msg.dateKey !== lastDateKey) {
          var dateEl = createEl("div", "wa-date-pill", formatIndonesianDate(msg.dateKey, msg.dayOfWeek));
          frag.appendChild(dateEl);
          lastDateKey = msg.dateKey;
          lastSender = null;
        }

        if (msg.type === "system") {
          var sysEl = createEl("div", "wa-system-pill");
          sysEl.setAttribute("data-msg-id", String(msg.id));
          appendMessageContent(sysEl, msg.text, chatState.searchQuery);
          frag.appendChild(sysEl);
          lastSender = null;
          continue;
        }

        var isOut = chatState.selfSender !== "" && msg.sender === chatState.selfSender;
        var isGrouped = lastSender !== null && lastSender === msg.sender;
        lastSender = msg.sender;

        var row = doc.createElement("div");
        row.className = "wa-row " + (isOut ? "is-out" : "is-in") + (isGrouped ? " is-grouped" : " has-tail");
        if (msg.id === chatState.jumpedMsgId) {
          row.className += " is-jumped";
        }
        row.setAttribute("data-msg-id", String(msg.id));

        var bubble = createEl("div", "wa-bubble");

        if (chatState.showSenderName && !isOut && !isGrouped && msg.sender) {
          var senderEl = createEl("div", "wa-sender", msg.sender);
          senderEl.style.color = getSenderColor(msg.sender);
          bubble.appendChild(senderEl);
        }

        if (msg.type === "media") {
          bubble.appendChild(createEl("div", "wa-media-tag", "[Media] " + msg.text));
        } else if (msg.type === "deleted") {
          bubble.appendChild(createEl("div", "wa-deleted-tag", "[Dihapus] " + msg.text));
        } else {
          if (msg.type === "attachment" && msg.attachmentName) {
            var attCard = createEl("div", "wa-attachment-card");
            attCard.appendChild(createEl("span", "wa-attachment-label", "Lampiran"));
            attCard.appendChild(createEl("strong", "", msg.attachmentName));
            bubble.appendChild(attCard);
          }

          if (msg.text !== "") {
            var textEl = createEl("div", "wa-text");
            appendMessageContent(textEl, msg.text, chatState.searchQuery);
            bubble.appendChild(textEl);
          } else if (msg.type === "text") {
            bubble.appendChild(createEl("div", "wa-media-tag", "(pesan kosong)"));
          }
        }

        var metaEl = createEl("div", "wa-meta");

        if (msg.isEdited) {
          metaEl.appendChild(createEl("span", "wa-edited-label", "diedit"));
        }

        metaEl.appendChild(createEl("span", "", msg.timeLabel));

        if (isOut) {
          var tickSpan = createEl("span", "wa-ticks", "\u2713\u2713");
          tickSpan.setAttribute("aria-hidden", "true");
          metaEl.appendChild(tickSpan);
        }

        bubble.appendChild(metaEl);
        row.appendChild(bubble);
        frag.appendChild(row);
      }

      dom.canvas.appendChild(frag);
      this.updatePagerControls();
    },

    updatePagerControls: function () {
      var total = MM.Database.getCount();
      if (total === 0) {
        dom.windowInfo.textContent = "0 pesan";
        dom.jumpStartBtn.disabled = true;
        dom.loadPrevBtn.disabled = true;
        dom.jumpEndBtn.disabled = true;
        dom.loadNextBtn.disabled = true;
        return;
      }

      var fromNum = chatState.windowStart + 1;
      var toNum = chatState.windowEnd;
      dom.windowInfo.textContent =
        "Menampilkan " +
        formatNumber(fromNum) +
        " - " +
        formatNumber(toNum) +
        " dari " +
        formatNumber(total);

      dom.jumpStartBtn.disabled = chatState.windowStart === 0;
      dom.loadPrevBtn.disabled = chatState.windowStart === 0;
      dom.jumpEndBtn.disabled = chatState.windowEnd >= total;
      dom.loadNextBtn.disabled = chatState.windowEnd >= total;
    },

    loadPrevChunk: function () {
      if (chatState.windowStart <= 0) return;
      var newStart = Math.max(0, chatState.windowStart - CHUNK_SIZE);
      var newEnd = Math.min(MM.Database.getCount(), newStart + CHUNK_SIZE * 2);
      chatState.windowStart = newStart;
      chatState.windowEnd = newEnd;
      this.renderWindow();
      dom.canvas.scrollTop = 0;
    },

    loadNextChunk: function () {
      var total = MM.Database.getCount();
      if (chatState.windowEnd >= total) return;
      var newEnd = Math.min(total, chatState.windowEnd + CHUNK_SIZE);
      var newStart = Math.max(0, newEnd - CHUNK_SIZE * 2);
      chatState.windowStart = newStart;
      chatState.windowEnd = newEnd;
      this.renderWindow();
      dom.canvas.scrollTop = dom.canvas.scrollHeight;
    },

    jumpToStart: function () {
      var total = MM.Database.getCount();
      chatState.windowStart = 0;
      chatState.windowEnd = Math.min(total, CHUNK_SIZE);
      this.renderWindow();
      dom.canvas.scrollTop = 0;
    },

    jumpToEnd: function () {
      var total = MM.Database.getCount();
      chatState.windowEnd = total;
      chatState.windowStart = Math.max(0, total - CHUNK_SIZE);
      this.renderWindow();
      dom.canvas.scrollTop = dom.canvas.scrollHeight;
    },

    jumpToMessage: function (msgId) {
      var total = MM.Database.getCount();
      if (msgId < 0 || msgId >= total) return;

      MM.UI.switchTab("chat");
      chatState.jumpedMsgId = msgId;

      if (msgId < chatState.windowStart || msgId >= chatState.windowEnd) {
        chatState.windowStart = Math.max(0, msgId - 60);
        chatState.windowEnd = Math.min(total, chatState.windowStart + CHUNK_SIZE);
      }

      this.renderWindow();

      var targetEl = dom.canvas.querySelector('[data-msg-id="' + msgId + '"]');
      if (targetEl && typeof targetEl.scrollIntoView === "function") {
        targetEl.scrollIntoView({ behavior: "auto", block: "center" });
      }

      if (MM.Mimi && MM.Mimi.implemented && typeof MM.Mimi.reactToMessage === "function") {
        var jumpedMsg = MM.Database.getById(msgId);
        if (jumpedMsg) {
          MM.Mimi.reactToMessage(jumpedMsg, "jump");
        }
      }
    },

    runSearch: function (query) {
      chatState.searchQuery = (query || "").trim();
      dom.searchClearBtn.hidden = !chatState.searchQuery;

      if (!chatState.searchQuery) {
        chatState.searchHits = [];
        chatState.searchCursor = -1;
        chatState.jumpedMsgId = -1;
        dom.searchNav.hidden = true;
        this.renderWindow();
        return;
      }

      chatState.searchHits = MM.Database.searchIds(chatState.searchQuery);
      dom.searchNav.hidden = false;

      if (chatState.searchHits.length === 0) {
        chatState.searchCursor = -1;
        chatState.jumpedMsgId = -1;
        dom.searchCounter.textContent = "0 cocok";
        dom.searchPrev.disabled = true;
        dom.searchNext.disabled = true;
        this.renderWindow();
        if (chatState.searchQuery.length >= 2 && MM.Mimi && MM.Mimi.implemented && typeof MM.Mimi.notify === "function") {
          MM.Mimi.notify("search_performed", { query: chatState.searchQuery, hitsCount: 0 });
        }
        return;
      }

      chatState.searchCursor = 0;
      dom.searchPrev.disabled = false;
      dom.searchNext.disabled = false;
      this.updateSearchCounter();
      this.jumpToMessage(chatState.searchHits[0]);
      if (chatState.searchQuery.length >= 2 && (chatState.searchHits.length === 1 || chatState.searchHits.length >= 25)) {
        if (MM.Mimi && MM.Mimi.implemented && typeof MM.Mimi.notify === "function") {
          MM.Mimi.notify("search_performed", {
            query: chatState.searchQuery,
            hitsCount: chatState.searchHits.length
          });
        }
      }
    },

    stepSearch: function (delta) {
      var len = chatState.searchHits.length;
      if (len === 0) return;
      chatState.searchCursor = (chatState.searchCursor + delta + len) % len;
      this.updateSearchCounter();
      this.jumpToMessage(chatState.searchHits[chatState.searchCursor]);
    },

    updateSearchCounter: function () {
      dom.searchCounter.textContent = (chatState.searchCursor + 1) + " / " + chatState.searchHits.length;
    },

    reset: function () {
      chatState.selfSender = "";
      chatState.windowStart = 0;
      chatState.windowEnd = 0;
      chatState.searchQuery = "";
      chatState.searchHits = [];
      chatState.searchCursor = -1;
      chatState.jumpedMsgId = -1;
      if (chatState.scrollMimiTimer) {
        global.clearTimeout(chatState.scrollMimiTimer);
        chatState.scrollMimiTimer = null;
      }
      clearElement(dom.selfSelect);
      dom.searchInput.value = "";
      dom.searchClearBtn.hidden = true;
      dom.searchNav.hidden = true;
      clearElement(dom.canvas);
    }
  };

  /* ------------------------------------------------------------------------
     MODUL UI CONTROLLER (MM.UI)
     ------------------------------------------------------------------------ */

  var uiState = {
    activeTab: "chat",
    lowPerf: false,
    renderedTabs: {}
  };

  MM.UI = {
    init: function () {
      cacheDOM();
      if (!MM.Parser || !MM.Database || !MM.Analyzer || !MM.Stats) {
        this.showAlert("File text_wa_engine.js belum termuat lengkap. Pastikan semua file berada di folder yang sama.", false);
        return;
      }
      this.bindEvents();
      this.setupToyBoxReturn();
      this.detectPreferredPerformance();
      this.syncLayoutState();
    },

    setupToyBoxReturn: function () {
      if (!dom.backToToyBoxBtn) return;
      var search = (global.location && global.location.search) ? global.location.search : "";
      var fromToyBox = /(?:^\?|&)from=toybox(?:&|$)/i.test(search);
      dom.backToToyBoxBtn.hidden = !fromToyBox;
      if (fromToyBox) {
        dom.backToToyBoxBtn.addEventListener("click", function () {
          try {
            if (global.sessionStorage) {
              global.sessionStorage.setItem("pendingOpenToyBox", "1");
            }
          } catch (err) {}
          global.location.href = "index.html";
        });
      }
    },

    detectPreferredPerformance: function () {
      if (global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        this.setLowPerf(true);
      }
    },

    setLowPerf: function (enabled) {
      uiState.lowPerf = Boolean(enabled);
      if (uiState.lowPerf) {
        doc.body.classList.add("mm-low-perf");
        dom.perfToggle.textContent = "Mode Hemat: Aktif";
      } else {
        doc.body.classList.remove("mm-low-perf");
        dom.perfToggle.textContent = "Mode Hemat: Mati";
      }
      if (MM.Wrapped && typeof MM.Wrapped.syncPerfMode === "function") {
        MM.Wrapped.syncPerfMode();
      }
    },

    showAlert: function (message, isInfo) {
      if (!dom.alertBanner) return;
      dom.alertBanner.textContent = message;
      dom.alertBanner.className = "mm-alert" + (isInfo ? " is-info" : "");
      dom.alertBanner.hidden = false;
    },

    hideAlert: function () {
      if (!dom.alertBanner) return;
      dom.alertBanner.hidden = true;
      dom.alertBanner.textContent = "";
    },

    setProgress: function (visible, text, percent) {
      dom.progressPanel.hidden = !visible;
      if (visible) {
        dom.progressText.textContent = text || "Memproses...";
        var pct = Math.max(0, Math.min(100, percent || 0));
        dom.progressPercent.textContent = pct + "%";
        dom.progressFill.style.width = pct + "%";
      }
    },

    syncLayoutState: function () {
      var loaded = MM.Database.isLoaded();
      dom.emptyState.hidden = loaded;
      dom.clearSessionBtn.hidden = !loaded;
      if (!loaded && dom.mimiDock) {
        dom.mimiDock.hidden = true;
      }

      var keys = Object.keys(dom.tabPanels);
      for (var i = 0; i < keys.length; i++) {
        var key = keys[i];
        if (dom.tabPanels[key]) {
          dom.tabPanels[key].hidden = !loaded || uiState.activeTab !== key;
        }
      }

      if (loaded) {
        this.renderArchiveMeta();
        if (uiState.activeTab === "wrapped") {
          if (!uiState.renderedTabs.wrapped) {
            if (MM.Wrapped && MM.Wrapped.implemented) {
              MM.Wrapped.render(dom.tabPanels.wrapped);
              uiState.renderedTabs.wrapped = true;
            }
          } else if (MM.Wrapped && typeof MM.Wrapped.resume === "function") {
            MM.Wrapped.resume();
          }
        } else if (MM.Wrapped && typeof MM.Wrapped.pause === "function") {
          MM.Wrapped.pause();
        }

        if (uiState.activeTab === "adventure") {
          if (!uiState.renderedTabs.adventure) {
            if (MM.Adventure && MM.Adventure.implemented) {
              MM.Adventure.render(dom.tabPanels.adventure);
              uiState.renderedTabs.adventure = true;
            }
          }
        }

        if (uiState.activeTab === "detective") {
          if (!uiState.renderedTabs.detective) {
            if (MM.Detective && MM.Detective.implemented) {
              MM.Detective.render(dom.tabPanels.detective);
              uiState.renderedTabs.detective = true;
            }
          }
        }

        if (uiState.activeTab === "collection") {
          if (MM.Collectibles && MM.Collectibles.implemented) {
            MM.Collectibles.render(dom.tabPanels.collection);
            uiState.renderedTabs.collection = true;
          }
        }

        if (dom.mimiDock && MM.Mimi && MM.Mimi.implemented) {
          MM.Mimi.render(dom.mimiDock, uiState.activeTab);
        }
      }
    },

    switchTab: function (tabName) {
      if (!dom.tabPanels[tabName]) return;
      if (uiState.activeTab === "collection" && tabName !== "collection") {
        if (MM.Collectibles && typeof MM.Collectibles.closeModal === "function") {
          MM.Collectibles.closeModal();
        }
      }
      uiState.activeTab = tabName;
      if (MM.Mimi && MM.Mimi.implemented && typeof MM.Mimi.onTabChange === "function") {
        MM.Mimi.onTabChange(tabName);
      }

      for (var i = 0; i < dom.navButtons.length; i++) {
        var btn = dom.navButtons[i];
        var isMatch = btn.getAttribute("data-tab") === tabName;
        if (isMatch) {
          btn.classList.add("is-active");
        } else {
          btn.classList.remove("is-active");
        }
      }

      this.syncLayoutState();
    },

    renderArchiveMeta: function () {
      var meta = MM.Database.getMeta();
      var participants = MM.Database.getParticipants();
      var warnings = MM.Database.getWarnings();
      var report = MM.Stats.getReport();
      if (!meta) return;

      var timingInfo = "parse " + meta.parseDurationMs + " md";
      if (report) {
        timingInfo += " + analisis " + report.analysisDurationMs + " md";
      }

      dom.metaFileName.textContent = meta.fileName;
      dom.metaSummary.textContent =
        formatNumber(meta.validMessageCount) + " pesan" +
        " \u2022 " + participants.length + " pengirim" +
        " \u2022 format " + meta.dateOrder +
        " \u2022 " + timingInfo;

      if (warnings.length > 0) {
        dom.warningsToggle.hidden = false;
        dom.warningsToggle.textContent = warnings.length + " catatan parser";
        clearElement(dom.warningsList);
        for (var i = 0; i < warnings.length; i++) {
          var li = doc.createElement("li");
          li.textContent = warnings[i];
          dom.warningsList.appendChild(li);
        }
      } else {
        dom.warningsToggle.hidden = true;
        dom.warningsBox.hidden = true;
      }

      if (report) {
        var readySummary =
          "Data siap (" +
          formatNumber(report.totals.userMessages) + " pesan, " +
          formatNumber(report.timeline.activeDaysCount) + " hari aktif). ";

        if (dom.adventureStatus) {
          dom.adventureStatus.textContent = readySummary + "Kandidat momen lucu: " + report.conversations.funnyCandidates.length + ", aktivitas malam: " + formatNumber(report.midnight.totalCount) + " pesan. Modul Memory Adventure akan aktif pada Phase 5.";
        }
        if (dom.detectiveStatus) {
          dom.detectiveStatus.textContent = readySummary + "Data terverifikasi siap membangkitkan kuis Chat Detective pada Phase 6.";
        }
        if (dom.collectionStatus) {
          dom.collectionStatus.textContent = readySummary + "Katalog collectible dinamis akan aktif pada Phase 7.";
        }
      }
    },

    handleFileUpload: function (file) {
      this.hideAlert();

      var validation = MM.Parser.validateFile(file);
      if (!validation.ok) {
        this.showAlert(validation.error, false);
        return;
      }

      if (validation.warning) {
        this.showAlert(validation.warning, true);
      }

      var self = this;
      self.setProgress(true, "Membaca file " + file.name + "...", 5);

      var reader = new FileReader();
      reader.onerror = function () {
        self.setProgress(false);
        self.showAlert("Gagal membaca file dari perangkat. Coba pilih ulang file .txt kamu.", false);
      };

      reader.onload = function (ev) {
        var rawText = ev.target.result;
        self.setProgress(true, "Mengurai pesan WhatsApp...", 15);

        MM.Parser.parseAsync(
          rawText,
          { name: file.name, size: file.size },
          function (pct) {
            var mapped = 15 + Math.round(pct * 0.65);
            self.setProgress(true, "Mengurai pesan WhatsApp...", mapped);
          },
          function (err, result) {
            if (err) {
              self.setProgress(false);
              self.showAlert(err.message, false);
              return;
            }

            MM.Database.load(result);
            self.setProgress(true, "Menganalisis pola & statistik arsip...", 82);

            MM.Analyzer.runAsync(
              function (anPct) {
                var mapped = 82 + Math.round(anPct * 0.18);
                self.setProgress(true, "Menganalisis pola & statistik arsip...", mapped);
              },
              function (anErr) {
                self.setProgress(false);
                if (anErr) {
                  self.showAlert("Arsip terbuka, namun analisis mengalami kendala: " + anErr.message, false);
                }
                uiState.renderedTabs = {};
                if (MM.Wrapped && MM.Wrapped.prepare) {
                  MM.Wrapped.prepare();
                }
                if (MM.Adventure && MM.Adventure.prepare) {
                  MM.Adventure.prepare();
                }
                if (MM.Detective && MM.Detective.prepare) {
                  MM.Detective.prepare();
                }
                if (MM.Collectibles && MM.Collectibles.prepare) {
                  MM.Collectibles.prepare();
                }
                if (MM.Mimi && MM.Mimi.prepare) {
                  MM.Mimi.prepare();
                }
                MM.ChatRoom.initAfterLoad();
                self.switchTab("chat");
                dom.fileInput.value = "";
              }
            );
          }
        );
      };

      reader.readAsText(file, "UTF-8");
    },

    clearSession: function () {
      var ok = global.confirm("Hapus arsip dan bersihkan seluruh data sesi dari memori browser?");
      if (!ok) return;

      MM.Database.clear();
      if (MM.Stats && MM.Stats.clear) MM.Stats.clear();
      if (MM.Wrapped && MM.Wrapped.reset) MM.Wrapped.reset();
      if (MM.Adventure && MM.Adventure.reset) MM.Adventure.reset();
      if (MM.Detective && MM.Detective.reset) MM.Detective.reset();
      if (MM.Collectibles && MM.Collectibles.reset) MM.Collectibles.reset();
      if (MM.Mimi && MM.Mimi.reset) MM.Mimi.reset();
      MM.ChatRoom.reset();

      uiState.renderedTabs = {};
      clearElement(dom.tabPanels.wrapped);
      clearElement(dom.tabPanels.adventure);
      clearElement(dom.tabPanels.detective);
      clearElement(dom.tabPanels.collection);
      dom.fileInput.value = "";
      dom.warningsBox.hidden = true;
      dom.warningsToggle.hidden = true;
      this.hideAlert();
      this.switchTab("chat");
      this.showAlert("Sesi dibersihkan. Seluruh data arsip dan hasil analisis telah dihapus dari memori.", true);
    },

    bindEvents: function () {
      var self = this;

      dom.fileInput.addEventListener("change", function (e) {
        var files = e.target.files;
        if (files && files.length > 0) {
          self.handleFileUpload(files[0]);
        }
      });

      dom.dropZone.addEventListener("click", function () {
        dom.fileInput.click();
      });

      dom.dropZone.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          dom.fileInput.click();
        }
      });

      ["dragenter", "dragover"].forEach(function (evtName) {
        dom.dropZone.addEventListener(evtName, function (e) {
          e.preventDefault();
          e.stopPropagation();
          dom.dropZone.classList.add("is-dragover");
        });
      });

      ["dragleave", "drop"].forEach(function (evtName) {
        dom.dropZone.addEventListener(evtName, function (e) {
          e.preventDefault();
          e.stopPropagation();
          dom.dropZone.classList.remove("is-dragover");
        });
      });

      dom.dropZone.addEventListener("drop", function (e) {
        var dt = e.dataTransfer;
        if (dt && dt.files && dt.files.length > 0) {
          self.handleFileUpload(dt.files[0]);
        }
      });

      for (var i = 0; i < dom.navButtons.length; i++) {
        dom.navButtons[i].addEventListener("click", function () {
          var targetTab = this.getAttribute("data-tab");
          self.switchTab(targetTab);
        });
      }

      // Keyboard navigation untuk Memory Wrapped & Escape untuk modal Collection Room
      doc.addEventListener("keydown", function (e) {
        if (!MM.Database.isLoaded()) return;
        if (uiState.activeTab === "collection" && e.key === "Escape") {
          if (MM.Collectibles && typeof MM.Collectibles.closeModal === "function") {
            MM.Collectibles.closeModal();
          }
          return;
        }
        if (uiState.activeTab !== "wrapped") return;
        var tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
        if (tag === "input" || tag === "textarea" || tag === "select") return;
        if (e.key === " " || e.key === "Spacebar" || e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
        }
        if (MM.Wrapped && typeof MM.Wrapped.handleKey === "function") {
          MM.Wrapped.handleKey(e.key);
        }
      });

      // Jeda otomatis saat tab browser diminimalkan / berpindah tab
      doc.addEventListener("visibilitychange", function () {
        if (!MM.Wrapped) return;
        if (doc.hidden) {
          if (typeof MM.Wrapped.pause === "function") MM.Wrapped.pause();
        } else if (uiState.activeTab === "wrapped" && MM.Database.isLoaded()) {
          if (typeof MM.Wrapped.resume === "function") MM.Wrapped.resume();
        }
      });

      dom.perfToggle.addEventListener("click", function () {
        self.setLowPerf(!uiState.lowPerf);
      });

      dom.clearSessionBtn.addEventListener("click", function () {
        self.clearSession();
      });

      dom.warningsToggle.addEventListener("click", function () {
        dom.warningsBox.hidden = !dom.warningsBox.hidden;
      });

      dom.selfSelect.addEventListener("change", function () {
        chatState.selfSender = this.value;
        MM.ChatRoom.renderWindow();
        if (MM.Mimi && MM.Mimi.implemented && typeof MM.Mimi.notify === "function") {
          MM.Mimi.notify("self_changed", { sender: this.value });
        }
      });

      dom.showSenderToggle.addEventListener("change", function () {
        chatState.showSenderName = this.checked;
        MM.ChatRoom.renderWindow();
      });

      dom.themeToggle.addEventListener("click", function () {
        chatState.darkTheme = !chatState.darkTheme;
        if (chatState.darkTheme) {
          dom.waRoom.classList.add("wa-dark");
          dom.themeToggle.textContent = "Tema: Gelap";
        } else {
          dom.waRoom.classList.remove("wa-dark");
          dom.themeToggle.textContent = "Tema: Terang";
        }
      });

      dom.searchInput.addEventListener("input", function () {
        var val = this.value;
        if (chatState.searchTimer) {
          global.clearTimeout(chatState.searchTimer);
        }
        chatState.searchTimer = global.setTimeout(function () {
          MM.ChatRoom.runSearch(val);
        }, 250);
      });

      dom.searchClearBtn.addEventListener("click", function () {
        dom.searchInput.value = "";
        MM.ChatRoom.runSearch("");
        dom.searchInput.focus();
      });

      dom.searchPrev.addEventListener("click", function () {
        MM.ChatRoom.stepSearch(-1);
      });

      dom.searchNext.addEventListener("click", function () {
        MM.ChatRoom.stepSearch(1);
      });

      dom.jumpStartBtn.addEventListener("click", function () {
        MM.ChatRoom.jumpToStart();
      });

      dom.loadPrevBtn.addEventListener("click", function () {
        MM.ChatRoom.loadPrevChunk();
      });

      dom.jumpEndBtn.addEventListener("click", function () {
        MM.ChatRoom.jumpToEnd();
      });

      dom.loadNextBtn.addEventListener("click", function () {
        MM.ChatRoom.loadNextChunk();
      });

      // Delegated click & throttled scroll di Chat Room agar M.I.M.I. bereaksi ke teks yang dibaca
      dom.canvas.addEventListener("click", function (e) {
        if (!MM.Database.isLoaded() || !MM.Mimi || !MM.Mimi.implemented) return;
        var target = e.target;
        if (target && target.closest && target.closest("a")) return;
        var row = target && target.closest ? target.closest(".wa-row[data-msg-id]") : null;
        if (!row) return;
        var msgId = parseInt(row.getAttribute("data-msg-id"), 10);
        if (!isNaN(msgId)) {
          var msg = MM.Database.getById(msgId);
          if (msg && typeof MM.Mimi.reactToMessage === "function") {
            MM.Mimi.reactToMessage(msg, "click");
          }
        }
      });

      dom.canvas.addEventListener("scroll", function () {
        if (!MM.Database.isLoaded() || !MM.Mimi || !MM.Mimi.implemented) return;
        if (chatState.scrollMimiTimer) {
          global.clearTimeout(chatState.scrollMimiTimer);
        }
        chatState.scrollMimiTimer = global.setTimeout(function () {
          chatState.scrollMimiTimer = null;
          var rect = dom.canvas.getBoundingClientRect();
          if (!rect || rect.height <= 0 || typeof doc.elementFromPoint !== "function") return;
          var probeY = rect.top + rect.height * 0.48;
          var elAtPoint = doc.elementFromPoint(rect.left + Math.min(rect.width * 0.35, 140), probeY);
          var row = elAtPoint && elAtPoint.closest ? elAtPoint.closest(".wa-row[data-msg-id]") : null;
          if (!row) {
            elAtPoint = doc.elementFromPoint(rect.right - Math.min(rect.width * 0.25, 110), probeY);
            row = elAtPoint && elAtPoint.closest ? elAtPoint.closest(".wa-row[data-msg-id]") : null;
          }
          if (row) {
            var msgId = parseInt(row.getAttribute("data-msg-id"), 10);
            if (!isNaN(msgId)) {
              var msg = MM.Database.getById(msgId);
              if (msg && typeof MM.Mimi.considerVisibleMessage === "function") {
                MM.Mimi.considerVisibleMessage(msg);
              }
            }
          }
        }, 450);
      }, { passive: true });
    }
  };

  doc.addEventListener("DOMContentLoaded", function () {
    MM.UI.init();
  });

})(window, document);
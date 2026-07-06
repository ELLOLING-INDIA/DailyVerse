/**
 * script.js
 * Created by Akash Bill Bright — https://instagram.com/akashbillbright
 * (YouTube: https://www.youtube.com/@akashbillbright)
 * ---------------------------------------------------------------------------
 * Application entry point. Runs after data.js, i18n.js, time-period.js,
 * dom-utils.js, and newsletter.js have loaded (script order in index.html
 * matters here, since these are classic scripts sharing the `DV` namespace
 * rather than ES modules). Using classic scripts — not `type="module"` —
 * means this page works correctly even when opened directly from disk
 * (file://), where browsers block ES module imports.
 * ---------------------------------------------------------------------------
 */

(function () {
  "use strict";

  const DV = window.DV;
  const dom = DV.dom;
  const data = DV.data;

  const STORAGE_KEYS = { lang: "dv_lang", theme: "dv_theme" };
  const SUPPORTED_LANGS = ["en", "ta", "hi"];
  const GREETING_KEY_BY_PERIOD = {
    morning: "greetMorning", afternoon: "greetAfternoon", evening: "greetEvening", night: "greetNight",
  };
  const SUBTITLE_KEY_BY_PERIOD = {
    morning: "heroSubMorning", afternoon: "heroSubAfternoon", evening: "heroSubEvening", night: "heroSubNight",
  };

  const state = {
    lang: localStorage.getItem(STORAGE_KEYS.lang) || "en",
    theme: localStorage.getItem(STORAGE_KEYS.theme) || "light",
    bookSlug: "john",
    chapter: 3,
    currentVerse: null,
    lastFetchedVerses: null,
  };

  function text() {
    return DV.i18n[state.lang];
  }

  function bookBySlug(slug) {
    return data.BIBLE_BOOKS.find(function (book) {
      return book.slug === slug;
    });
  }

  function triggerDownload(filename, content) {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  /* ----------------------------- Today section ----------------------------- */

  function renderTodayVerse() {
    const period = DV.time.getCurrentPeriod();
    const t = text();

    document.body.classList.remove("period-morning", "period-afternoon", "period-evening", "period-night");
    document.body.classList.add("period-" + period);

    document.getElementById("hero-greeting").textContent = t[GREETING_KEY_BY_PERIOD[period]];
    document.getElementById("hero-sub").textContent = t[SUBTITLE_KEY_BY_PERIOD[period]];
    document.getElementById("refresh-label").textContent = t.refresh;
    document.getElementById("scroll-hint").textContent = t.scrollHint;

    const verse = state.currentVerse || data.pickRandomVerse(period);
    state.currentVerse = verse;
    state.currentVerse.period = period;

    const card = document.getElementById("verse-card");
    dom.clearChildren(card);
    card.className = "verse-card verse-card--" + period;

    const verseText = dom.createEl("p", { className: "verse-text", text: "\u201C" + verse[state.lang] + "\u201D" });
    const verseRef = dom.createEl("p", { className: "verse-ref", text: verse.book + " " + verse.chapter + ":" + verse.verse });
    card.appendChild(verseText);
    card.appendChild(verseRef);

    const actions = dom.createEl("div", { className: "card-actions" });
    const copyBtn = dom.createEl("button", { className: "chip-btn", text: t.copy, attrs: { type: "button" } });
    const downloadBtn = dom.createEl("button", { className: "chip-btn chip-btn--accent", text: t.download, attrs: { type: "button" } });
    copyBtn.addEventListener("click", function () {
      copyCurrentVerse(copyBtn);
    });
    downloadBtn.addEventListener("click", downloadCurrentVerse);
    actions.appendChild(copyBtn);
    actions.appendChild(downloadBtn);
    card.appendChild(actions);
  }

  function rollNewVerse(animateBtn) {
    const period = DV.time.getCurrentPeriod();
    state.currentVerse = data.pickRandomVerse(period);
    renderTodayVerse();
    if (animateBtn) {
      animateBtn.classList.add("is-spinning");
      setTimeout(function () {
        animateBtn.classList.remove("is-spinning");
      }, 500);
    }
  }

  function copyCurrentVerse(btn) {
    const v = state.currentVerse;
    const t = text();
    const payload = '"' + v[state.lang] + '" \u2014 ' + v.book + " " + v.chapter + ":" + v.verse;
    navigator.clipboard.writeText(payload).then(function () {
      const original = btn.textContent;
      btn.textContent = t.copied;
      setTimeout(function () {
        btn.textContent = original;
      }, 1300);
    });
  }

  function downloadCurrentVerse() {
    const v = state.currentVerse;
    const content = '"' + v[state.lang] + '"\n\n\u2014 ' + v.book + " " + v.chapter + ":" + v.verse + " (" + data.BIBLE_VERSION[state.lang].label + ")";
    triggerDownload(v.period + "-verse-" + v.bookSlug + "-" + v.chapter + "-" + v.verse + ".txt", content);
  }

  /* ------------------------------ Read section ------------------------------ */

  function populateBookSelect() {
    const select = document.getElementById("book-select");
    dom.clearChildren(select);
    const t = text();
    const testamentLabel = { Old: t.testamentOld, New: t.testamentNew };

    ["Old", "New"].forEach(function (testament) {
      const group = document.createElement("optgroup");
      group.label = testamentLabel[testament];
      data.BIBLE_BOOKS.filter(function (book) {
        return book.testament === testament;
      }).forEach(function (book) {
        const option = dom.createEl("option", { text: book[state.lang], attrs: { value: book.slug } });
        if (book.slug === state.bookSlug) option.selected = true;
        group.appendChild(option);
      });
      select.appendChild(group);
    });
  }

  function populateChapterSelect() {
    const book = bookBySlug(state.bookSlug);
    const select = document.getElementById("chapter-select");
    dom.clearChildren(select);
    const t = text();
    for (let chapterNum = 1; chapterNum <= book.chapters; chapterNum += 1) {
      const option = dom.createEl("option", { text: t.chapterLabel + " " + chapterNum, attrs: { value: String(chapterNum) } });
      if (chapterNum === state.chapter) option.selected = true;
      select.appendChild(option);
    }
  }

  function renderLoadingState(container, message) {
    dom.clearChildren(container);
    const wrap = dom.createEl("div", { className: "state-msg" });
    wrap.appendChild(dom.createEl("span", { text: message }));
    container.appendChild(wrap);
  }

  function renderErrorState(container, message, retryLabel, onRetry) {
    dom.clearChildren(container);
    const wrap = dom.createEl("div", { className: "state-msg" });
    wrap.appendChild(dom.createEl("span", { text: message }));
    const retryBtn = dom.createEl("button", { className: "chip-btn chip-btn--inline", text: retryLabel, attrs: { type: "button" } });
    retryBtn.addEventListener("click", onRetry);
    wrap.appendChild(retryBtn);
    container.appendChild(wrap);
  }

  function renderChapterVerses(container, verses) {
    dom.clearChildren(container);
    verses.forEach(function (v) {
      const p = document.createElement("p");
      const numSpan = dom.createEl("span", { className: "verse-num", text: String(v.verse) });
      p.appendChild(numSpan);
      p.appendChild(document.createTextNode(v.text));
      container.appendChild(p);
    });
  }

  function loadChapter() {
    const t = text();
    const book = bookBySlug(state.bookSlug);
    document.getElementById("chapter-title").textContent = book[state.lang] + " " + state.chapter;

    const readerBox = document.getElementById("reader-box");
    const downloadBtn = document.getElementById("download-chapter-btn");
    downloadBtn.classList.add("is-hidden");

    renderLoadingState(readerBox, t.loading);

    data
      .fetchChapter(state.lang, state.bookSlug, state.chapter)
      .then(function (verses) {
        state.lastFetchedVerses = verses;
        renderChapterVerses(readerBox, verses);
        downloadBtn.classList.remove("is-hidden");
      })
      .catch(function () {
        state.lastFetchedVerses = null;
        renderErrorState(readerBox, t.loadError, t.retry, loadChapter);
      });
  }

  function downloadChapter() {
    if (!state.lastFetchedVerses) return;
    const book = bookBySlug(state.bookSlug);
    const body = state.lastFetchedVerses.map(function (v) {
      return v.verse + ". " + v.text;
    }).join("\n");
    const content = book[state.lang] + " " + state.chapter + "\n" + data.BIBLE_VERSION[state.lang].label + "\n\n" + body;
    triggerDownload(book.en.replace(/\s+/g, "") + "-" + state.chapter + "-" + state.lang + ".txt", content);
  }

  function openReaderAt(bookSlug, chapter) {
    state.bookSlug = bookSlug;
    state.chapter = chapter;
    populateBookSelect();
    populateChapterSelect();
    loadChapter();
    document.getElementById("read-section").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function goToReference() {
    const input = document.getElementById("ref-input");
    const match = input.value.trim().match(/^([1-3]?\s*[A-Za-z]+)\s*(\d+)(?:[:.]\d+)?$/);
    if (!match) return;

    const wantedSlug = match[1].replace(/\s+/g, "").toLowerCase();
    const found = data.BIBLE_BOOKS.find(function (book) {
      return book.en.replace(/\s+/g, "").toLowerCase() === wantedSlug || book.slug === wantedSlug;
    });
    if (!found) return;

    state.bookSlug = found.slug;
    state.chapter = Math.min(parseInt(match[2], 10), found.chapters);
    populateBookSelect();
    populateChapterSelect();
    loadChapter();
  }

  /* ----------------------------- Stories section ----------------------------- */

  function renderStories() {
    const container = document.getElementById("stories-grid");
    dom.clearChildren(container);
    const t = text();

    data.STORIES.forEach(function (story) {
      const card = dom.createEl("article", { className: "story-card" });

      const title = dom.createEl("h3", { className: "story-title", text: story.title[state.lang] || story.title.en });
      const ref = dom.createEl("p", { className: "story-ref", text: story.reference });
      const summary = dom.createEl("p", { className: "story-summary", text: story.summary.en });
      const readBtn = dom.createEl("button", {
        className: "chip-btn chip-btn--inline story-read-btn",
        text: t.readFull,
        attrs: { type: "button" },
      });
      readBtn.addEventListener("click", function () {
        openReaderAt(story.bookSlug, story.chapter);
      });

      card.appendChild(title);
      card.appendChild(ref);
      card.appendChild(summary);
      card.appendChild(readBtn);
      container.appendChild(card);
    });
  }

  /* ------------------------------ Settings/lang ------------------------------ */

  function applyLanguage(lang) {
    if (SUPPORTED_LANGS.indexOf(lang) === -1) return;
    state.lang = lang;
    localStorage.setItem(STORAGE_KEYS.lang, lang);
    document.documentElement.lang = lang;
    renderStaticText();
    renderTodayVerse();
    populateBookSelect();
    populateChapterSelect();
    renderStories();
    loadChapter();
  }

  function applyTheme(theme) {
    state.theme = theme;
    localStorage.setItem(STORAGE_KEYS.theme, theme);
    document.body.classList.toggle("theme-dark", theme === "dark");
    document.querySelectorAll("[data-theme]").forEach(function (btn) {
      const isActive = btn.dataset.theme === theme;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-pressed", String(isActive));
    });
  }

  function renderStaticText() {
    const t = text();
    document.title = t.appName;
    document.getElementById("brand-name").textContent = t.appName;

    document.querySelectorAll("[data-lang-btn]").forEach(function (btn) {
      const isActive = btn.dataset.langBtn === state.lang;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-pressed", String(isActive));
    });
    document.querySelectorAll("[data-lang-pill]").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.dataset.langPill === state.lang);
    });

    document.getElementById("nav-today").textContent = t.navToday;
    document.getElementById("nav-read").textContent = t.navRead;
    document.getElementById("nav-stories").textContent = t.navStories;
    document.getElementById("nav-settings").textContent = t.navSettings;

    document.getElementById("read-title").textContent = t.readTitle;
    document.getElementById("read-sub").textContent = t.readSub;
    const refInput = document.getElementById("ref-input");
    refInput.placeholder = t.searchPlaceholder;
    refInput.setAttribute("aria-label", t.searchLabel);
    document.getElementById("go-btn").textContent = t.go;
    document.getElementById("download-chapter-label").textContent = t.downloadChapter;

    document.getElementById("stories-title").textContent = t.storiesTitle;
    document.getElementById("stories-sub").textContent = t.storiesSub;

    document.getElementById("settings-lang-title").textContent = t.settingsLanguage;
    document.getElementById("settings-theme-title").textContent = t.settingsAppearance;
    document.getElementById("light-label").textContent = t.light;
    document.getElementById("dark-label").textContent = t.dark;
    document.getElementById("about-title").textContent = t.about;
    document.getElementById("about-body").textContent = t.aboutBody;
    document.getElementById("source-title").textContent = t.dataSource;

    document.getElementById("newsletter-eyebrow").textContent = t.newsletterEyebrow;
    document.getElementById("newsletter-title").textContent = t.newsletterTitle;
    document.getElementById("newsletter-body").textContent = t.newsletterBody;
    document.getElementById("newsletter-name-label").textContent = t.nameLabel;
    document.getElementById("newsletter-email-label").textContent = t.emailLabel;
    document.getElementById("newsletter-name").placeholder = t.namePlaceholder;
    document.getElementById("newsletter-email").placeholder = t.emailPlaceholder;
    document.getElementById("newsletter-submit").textContent = t.subscribeBtn;

    document.getElementById("footer-tagline").textContent = t.footerTagline;
    document.getElementById("footer-watermark").textContent = t.footerWatermark;
  }

  /* -------------------------------- Nav scroll -------------------------------- */

  function bindNavScroll() {
    document.querySelectorAll("[data-scroll-to]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const target = document.getElementById(btn.dataset.scrollTo);
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    // Highlight the nav link matching whichever section is currently in view.
    const sections = ["today-section", "read-section", "stories-section", "settings-section"]
      .map(function (id) {
        return document.getElementById(id);
      })
      .filter(Boolean);

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              document.querySelectorAll("[data-scroll-to]").forEach(function (btn) {
                btn.classList.toggle("is-active", btn.dataset.scrollTo === entry.target.id);
              });
            }
          });
        },
        { rootMargin: "-40% 0px -55% 0px" }
      );
      sections.forEach(function (section) {
        observer.observe(section);
      });
    }
  }

  /* -------------------------------- Init ------------------------------------ */

  function bindEvents() {
    document.querySelectorAll("[data-lang-btn], [data-lang-pill]").forEach(function (btn) {
      const lang = btn.dataset.langBtn || btn.dataset.langPill;
      btn.addEventListener("click", function () {
        applyLanguage(lang);
      });
    });

    document.querySelectorAll("[data-theme]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        applyTheme(btn.dataset.theme);
      });
    });

    document.getElementById("refresh-btn").addEventListener("click", function (event) {
      rollNewVerse(event.currentTarget);
    });

    document.getElementById("book-select").addEventListener("change", function (event) {
      state.bookSlug = event.target.value;
      state.chapter = 1;
      populateChapterSelect();
      loadChapter();
    });

    document.getElementById("chapter-select").addEventListener("change", function (event) {
      state.chapter = parseInt(event.target.value, 10);
      loadChapter();
    });

    document.getElementById("go-btn").addEventListener("click", goToReference);
    document.getElementById("ref-input").addEventListener("keydown", function (event) {
      if (event.key === "Enter") {
        event.preventDefault();
        goToReference();
      }
    });

    document.getElementById("prev-chapter").addEventListener("click", function () {
      if (state.chapter > 1) {
        state.chapter -= 1;
        populateChapterSelect();
        loadChapter();
      }
    });

    document.getElementById("next-chapter").addEventListener("click", function () {
      const book = bookBySlug(state.bookSlug);
      if (state.chapter < book.chapters) {
        state.chapter += 1;
        populateChapterSelect();
        loadChapter();
      }
    });

    document.getElementById("download-chapter-btn").addEventListener("click", downloadChapter);

    const newsletterForm = document.getElementById("newsletter-form");
    DV.newsletter.initNewsletterForm(newsletterForm, text);

    bindNavScroll();

    // Re-evaluate the greeting/verse period periodically in case a visitor
    // leaves the page open across a period boundary (e.g. 11:59am -> 12:00pm).
    setInterval(function () {
      const freshPeriod = DV.time.getCurrentPeriod();
      if (!state.currentVerse || state.currentVerse.period !== freshPeriod) {
        state.currentVerse = null;
        renderTodayVerse();
      }
    }, 60 * 1000);
  }

  function init() {
    document.documentElement.lang = state.lang;
    applyTheme(state.theme);
    renderTodayVerse();
    renderStaticText();
    populateBookSelect();
    populateChapterSelect();
    renderStories();
    bindEvents();
    loadChapter();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

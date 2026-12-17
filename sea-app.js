import * as THREE from "three";

/* =========================================
   SEA CHART PORTFOLIO v2 — app
   No sound. No autoplay media. No audio APIs.
   Modes: intro → tour / chart / helm / room / list
   ========================================= */
(() => {
  "use strict";

  const DATA = window.SEA_DATA;
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const isCoarse = window.matchMedia("(pointer: coarse)");
  const body = document.body;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* ---------- UTIL ---------- */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
  const rand = (a, b) => a + Math.random() * (b - a);
  const escapeHtml = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const stopById = (id) => DATA?.stops?.find((s) => s.id === id);
  const plainTitle = (s) => String(s?.title || s?.label || "").replace(/<[^>]+>/g, "");

  /* ---------- STATE ---------- */
  const state = {
    mode: "intro",
    activeStop: "home",
    visited: new Set(["home"]),
    webgl: true,
    ready: false,
    menuOpen: false,
    helmTarget: null,
    roomStop: null,
    clock: 0,
  };

  /* ---------- ELEMENTS ---------- */
  const loader = $("#loader");
  const deck = $("#deck");
  const loaderPct = $("#loader-pct");
  const where = $("#where");
  const tally = $("#tally");
  const menuToggle = $("#menu-toggle");
  const menuToggleLabel = $("#menu-toggle-label");
  const chartMenu = $("#chart-menu");
  const chartMenuList = $("#chart-menu-list");
  const marks = $("#marks");
  const pbar = $("#pbar");
  const chartRead = $("#chartRead");
  const arrive = $("#arrive");
  const hudVisited = $("#hud-visited");
  const hudTotal = $("#hud-total");
  const hudCompass = $("#hud-compass");
  const compassNeedle = $("#compass-needle");
  const dockBtns = $$(".dock__btn[data-mode]");
  const outBtn = $('.dock__btn[data-mode="out"]');
  const helmHint = $("#helm-hint");
  const helmLand = $("#helm-land");
  const steer = $("#steer");
  const regionEls = $$("#regions span");
  const stops = $$(".stop[data-stop]");
  const stopMap = new Map(stops.map((el) => [el.dataset.stop, el]));
  const course = DATA?.course?.length ? DATA.course : DATA.stops.map((s) => s.id);

  const sheet = $("#sheet");
  const sheetDynamic = $("#sheet-dynamic");
  const sheetCrumb = $("#sheet-crumb");
  const sheetClose = $("#sheet-close");
  const sheetCatalog = $("#sheet-catalog");
  const peek = $("#peek");
  const peekClose = $("#peek-close");

  const room = $("#room");
  const roomPlace = $("#room-place");
  const roomLine = $("#room-line");
  const roomTags = $("#roomTags");
  const roomOut = $("#room-out");
  const say = $("#say");
  const actTip = $("#actTip");

  /* =========================================
     LOADER — shuffling island cards
     ========================================= */
  let loaderTimer = 0;
  let sayTimer = 0;
  let arriveTimer = 0;

  function buildLoaderDeck() {
    if (!deck || !DATA?.stops) return [];
    const items = course.slice(0, 6).map((id, i) => {
      const s = stopById(id);
      return { index: String(i + 1).padStart(2, "0"), label: s?.label || id, season: ["summer", "autumn", "winter", "spring"][i % 4] };
    });
    deck.innerHTML = items.map((it, i) => `
      <div class="lc" data-i="${i}">
        <span class="ix">${it.index}</span>
        <svg class="su" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="4.4" fill="currentColor"/><path d="M10 0v4M10 16v4M0 10h4M16 10h4" stroke="currentColor" stroke-width="1.6"/></svg>
        <span class="art"></span>
        <b>${escapeHtml(it.label)}</b>
      </div>
      <div class="ls" data-i="${i}"></div>`).join("");
    const cards = $$(".lc, .ls", deck);
    cards.forEach((el) => {
      const w = el.classList.contains("ls") ? el.offsetWidth : el.offsetWidth;
      el.style.setProperty("--bw", (w * 1.62) + "px");
    });
    return cards;
  }

  function runLoader() {
    if (!loader) { boot(); return; }
    body.classList.add("loading");
    const cards = buildLoaderDeck();
    let p = 0;
    const tick = () => {
      p += rand(5, 13);
      if (p > 100) p = 100;
      if (loaderPct) loaderPct.textContent = String(Math.round(p));
      loader?.setAttribute("aria-valuenow", String(Math.round(p)));
      const w = window.innerWidth, h = window.innerHeight;
      cards.forEach((el, i) => {
        const t = (p / 100) * 2.4 + (i / Math.max(1, cards.length)) * 1.7;
        const spin = Math.sin(t) * 0.9 + (i % 2 ? 0.35 : -0.25);
        const spread = 0.25 + 0.2 * Math.sin(t * 0.6);
        const x = w * (0.5 + Math.sin(t + i) * spread);
        const y = h * (0.5 + Math.cos(t * 0.8 + i * 0.7) * 0.18);
        el.style.visibility = "visible";
        el.style.transform = `translate(-50%, -50%) rotate(${spin}rad)`;
        el.style.left = x + "px";
        el.style.top = y + "px";
        el.style.zIndex = String(i + 1);
        el.style.opacity = p > 86 ? String(clamp((100 - p) / 14, 0, 1)) : "1";
      });
      if (p < 100) {
        loaderTimer = setTimeout(tick, 95);
      } else {
        loaderTimer = setTimeout(() => {
          loader.classList.add("is-done");
          body.classList.remove("loading");
          boot();
        }, 260);
      }
    };
    tick();
  }

  /* ---------- NAV / MENU ---------- */
  function buildMenu() {
    if (!chartMenuList || !DATA) return;
    const items = course.map((id, i) => {
      const s = stopById(id);
      return { id, label: s?.label || id, meta: s?.kicker || "island", index: i };
    }).concat([{ id: "credits", label: "Credits", meta: "the list", index: course.length }]);
    chartMenuList.innerHTML = items.map((it) => `
      <li>
        <a href="#${it.id === "home" ? "top" : it.id}" data-goto="${it.id}">
          <span class="chart-menu__num">${String(it.index + 1).padStart(2, "0")}</span>
          <span class="chart-menu__label">${escapeHtml(it.label)}</span>
          <span class="chart-menu__meta">${escapeHtml(it.meta)}</span>
        </a>
      </li>`).join("");
  }

  function openMenu(open) {
    state.menuOpen = !!open;
    menuToggle?.setAttribute("aria-expanded", String(state.menuOpen));
    chartMenu?.classList.toggle("is-open", state.menuOpen);
    chartMenu?.setAttribute("aria-hidden", String(!state.menuOpen));
    body.classList.toggle("nav-open", state.menuOpen);
    if (menuToggleLabel) menuToggleLabel.textContent = state.menuOpen ? "Close" : "Index";
  }

  menuToggle?.addEventListener("click", () => openMenu(!state.menuOpen));
  chartMenu?.addEventListener("click", (e) => {
    if (e.target.closest("a[data-goto], a[href^='#']")) openMenu(false);
  });

  /* ---------- MARKS / MAP / HUD ---------- */
  function buildMarks() {
    if (!marks) return;
    marks.innerHTML = course.map((id) => {
      const s = stopById(id);
      return `<li><button type="button" data-goto="${id}" aria-label="${escapeHtml(s?.label || id)}"></button></li>`;
    }).join("");
  }

  function buildCreditMap() {
    const host = $("#credit-map");
    if (!host || !DATA?.stops) return;
    const xs = DATA.stops.map((s) => s.x), zs = DATA.stops.map((s) => s.z);
    const minX = Math.min(...xs) - 8, maxX = Math.max(...xs) + 8;
    const minZ = Math.min(...zs) - 8, maxZ = Math.max(...zs) + 8;
    const px = (x) => 20 + ((x - minX) / (maxX - minX)) * 260;
    const py = (z) => 14 + ((z - minZ) / (maxZ - minZ)) * 120;
    const path = course.map((id, i) => {
      const s = stopById(id);
      return `${i ? "L" : "M"}${px(s.x).toFixed(1)} ${py(s.z).toFixed(1)}`;
    }).join(" ");
    const dots = course.map((id, i) => {
      const s = stopById(id);
      return `<circle data-map="${id}" cx="${px(s.x).toFixed(1)}" cy="${py(s.z).toFixed(1)}" r="${i === 0 ? 4.5 : 3.6}"></circle><text x="${px(s.x).toFixed(1)}" y="${(py(s.z) - 8).toFixed(1)}" text-anchor="middle">${String(i + 1).padStart(2, "0")}</text>`;
    }).join("");
    host.innerHTML = `<svg viewBox="0 0 300 150" aria-hidden="true"><path d="${path}"></path>${dots}</svg>`;
  }

  function updateHud() {
    const total = course.length;
    if (hudTotal) hudTotal.textContent = String(total);
    if (hudVisited) hudVisited.textContent = String(state.visited.size);
    if (tally) tally.textContent = `Visited ${state.visited.size} of ${total} islands`;
    const creditTally = $("#credit-tally");
    if (creditTally) creditTally.textContent = `Visited ${state.visited.size} of ${total} islands`;
    if (pbar) {
      const fill = pbar.querySelector("i");
      if (fill) fill.style.width = `${((state.visited.size / total) * 100).toFixed(1)}%`;
    }
    if (marks) {
      $$("button", marks).forEach((b) => {
        b.classList.toggle("seen", state.visited.has(b.dataset.goto));
        b.classList.toggle("active", b.dataset.goto === state.activeStop);
      });
    }
    if ($("#credit-map")) {
      $$("#credit-map circle[data-map]").forEach((c) => c.classList.toggle("seen", state.visited.has(c.dataset.map)));
    }
  }

  function updateRegion(id) {
    const s = stopById(id);
    const text = s?.region || "Home waters";
    if (where) where.textContent = text;
    if (chartRead) {
      const n = $(".cr-n", chartRead), d = $(".cr-d", chartRead);
      if (n) n.textContent = String(course.indexOf(id) + 1).padStart(2, "0");
      if (d) d.textContent = text;
    }
    regionEls.forEach((el, i) => el.classList.toggle("active", (DATA.regions || []).indexOf(text) === i || (s && DATA.stops[i]?.id === id)));
  }

  function showArrive(id) {
    if (!arrive) return;
    const s = stopById(id);
    const t = $(".t", arrive);
    if (t) t.textContent = s?.label || id;
    arrive.classList.add("show");
    clearTimeout(arriveTimer);
    arriveTimer = setTimeout(() => arrive.classList.remove("show"), 1300);
  }

  /* ---------- MODE ---------- */
  const MODES = ["intro", "tour", "chart", "helm", "list", "room"];
  const DOCK_LABELS = {
    intro: { tour: "Tour", chart: "Chart", helm: null, list: "List", out: null },
    tour: { tour: "Tour", chart: "Chart", helm: "Helm", list: "List", out: null },
    chart: { tour: "Tour", chart: "Chart", helm: "Helm", list: "List", out: null },
    helm: { tour: "Tour", chart: "Chart", helm: "Helm", list: "List", out: null },
    list: { tour: "Tour", chart: "Chart", helm: "Helm", list: "List", out: null },
    room: { tour: null, chart: "Chart", helm: null, list: "List", out: "Outside" },
  };

  function updateDock(mode) {
    const labels = DOCK_LABELS[mode] || DOCK_LABELS.intro;
    dockBtns.forEach((btn) => {
      const key = btn.dataset.mode;
      const label = labels[key];
      btn.hidden = label === null || label === undefined;
      if (label) btn.textContent = label;
      const active = key === mode || (mode === "room" && key === "out");
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  function setMode(mode, opts = {}) {
    const next = MODES.includes(mode) ? mode : "intro";
    state.mode = next;
    body.dataset.mode = next;
    body.classList.remove("mode-intro", "mode-tour", "mode-chart", "mode-helm", "mode-list", "mode-room");
    body.classList.add("mode-" + next);
    body.classList.toggle("locked", next === "chart" || next === "helm" || next === "room");
    updateDock(next);

    helmHint?.classList.toggle("is-visible", next === "helm");
    hudCompass?.classList.toggle("is-visible", next === "helm" || next === "chart");
    if (chartRead) chartRead.hidden = next !== "chart";
    if (room) room.hidden = next !== "room";
    if (next !== "helm") hideHelmLand();
    if (next !== "room") hideSay();

    if (next === "list") {
      openMenu(false);
      closeSheet();
      if (!opts.keepScroll) scrollToEl($("#credits") || $("#top"), true);
    } else if (next === "chart") {
      openMenu(false);
      closeSheet();
    } else if (next === "helm") {
      openMenu(false);
      closeSheet();
    } else if (next === "room") {
      openMenu(false);
      closeSheet();
    } else if (next === "tour") {
      if (state.roomStop) state.roomStop = null;
      if (opts.scrollTo) scrollToEl(stopMap.get(opts.scrollTo) || $("#top"), true);
    } else {
      // intro
      openMenu(false);
      closeSheet();
    }
    setSceneMode(next);
  }

  dockBtns.forEach((btn) => btn.addEventListener("click", () => {
    const mode = btn.dataset.mode;
    if (mode === "out") { exitRoom(); return; }
    if (mode === "tour") setMode("tour", { scrollTo: state.activeStop });
    else setMode(mode);
  }));

  /* ---------- NAV ACTIONS ---------- */
  function scrollToEl(el, smooth) {
    if (!el) return;
    el.scrollIntoView({ behavior: (smooth && !prefersReduced.matches) ? "smooth" : "auto", block: "start" });
  }

  function goToStop(id, userInitiated) {
    let norm = id === "top" ? "home" : (id === "catalog-stop" ? "catalog" : id);
    if (norm === "credits") { setMode("list", { keepScroll: !userInitiated }); return; }
    const el = stopMap.get(norm) || document.getElementById(norm);
    if (state.mode === "room" && state.roomStop !== norm) exitRoom(false);
    if (state.mode === "list" && userInitiated) setMode("tour", { keepScroll: true });
    if (state.mode === "chart") {
      setActiveStop(norm, { announce: !!userInitiated });
      return;
    }
    if (state.mode === "helm") {
      sailToIsland(norm);
      return;
    }
    if (el && state.mode !== "room") scrollToEl(el, !!userInitiated);
    setActiveStop(norm, { announce: !!userInitiated });
  }

  function setActiveStop(id, opts = {}) {
    if (!id || id === "credits") return;
    const s = stopById(id);
    if (!s) return;
    state.activeStop = id;
    state.visited.add(id);
    stops.forEach((el) => el.classList.toggle("is-active", el.dataset.stop === id));
    updateHud();
    updateRegion(id);
    focusSceneOnStop(id);
    if (opts.announce) showArrive(id);
  }

  function observeStops() {
    if (!("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((entries) => {
      const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      const id = visible.target.dataset.stop;
      if (id === "credits") {
        stops.forEach((el) => el.classList.remove("is-active"));
        return;
      }
      if (state.mode === "tour" || state.mode === "intro") setActiveStop(id);
    }, { threshold: [0.25, 0.55, 0.8], rootMargin: "-8% 0px -12% 0px" });
    stops.forEach((el) => io.observe(el));
  }

  /* ---------- REVEAL / COUNTERS ---------- */
  function initReveal() {
    const els = $$(".reveal");
    if (prefersReduced.matches || !("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("is-visible"); io.unobserve(e.target); }
      });
    }, { threshold: 0.1, rootMargin: "0px 0px -8% 0px" });
    els.forEach((el) => io.observe(el));
  }

  function initCounters() {
    const format = (n, fmt) => fmt === "comma" ? n.toLocaleString("en-US") : String(n);
    const setVal = (el, v) => { el.textContent = format(Math.round(v), el.dataset.countFormat); };
    $$("[data-count]").forEach((el) => {
      if (el.dataset.countBound) return;
      const target = Number(el.dataset.count || "0");
      if (!target) return;
      el.dataset.countBound = "1";
      if (prefersReduced.matches || !("IntersectionObserver" in window)) { setVal(el, target); return; }
      let done = false;
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting || done) return;
          done = true; io.unobserve(el);
          const start = performance.now(), dur = 1200;
          const step = (now) => {
            const t = Math.min(1, (now - start) / dur);
            setVal(el, target * (1 - Math.pow(1 - t, 3)));
            if (t < 1) requestAnimationFrame(step); else setVal(el, target);
          };
          requestAnimationFrame(step);
        });
      }, { threshold: 0.25 });
      io.observe(el);
    });
  }
  window.refreshCounters = initCounters;
  window.refreshReveals = initReveal;

  /* =========================================
     VIDEO DIALOG (Blob MP4s, user-played only)
     ========================================= */
  const VIDEO_PROJECTS = {
    teaser: { meta: "Featured \u00b7 Conference teaser", title: "Teaser Presimposium", description: "A featured teaser for a dental-industry conference, built to carry the event\u2019s energy in a short, watchable cut.", videos: ["https://bae6uxmcmapaqoni.public.blob.vercel-storage.com/video/teaser.mp4"] },
    teaserAbout1: { meta: "Conference teaser \u00b7 Cut 01", title: "Teaser Presimposium / 01", description: "A short conference teaser cut shaped for fast attention and a clear event message.", videos: ["https://bae6uxmcmapaqoni.public.blob.vercel-storage.com/video/teaser-about-1.mp4"] },
    teaserAbout2: { meta: "Conference teaser \u00b7 Cut 02", title: "Teaser Presimposium / 02", description: "A second teaser cut with a different pacing and opening beat.", videos: ["https://bae6uxmcmapaqoni.public.blob.vercel-storage.com/video/teaser-about-2.mp4"] },
    teaser2: { meta: "Cinematic teaser", title: "Teaser Presimposium 2", description: "A slower, moodier teaser built around atmosphere, pacing, and room energy.", videos: ["https://bae6uxmcmapaqoni.public.blob.vercel-storage.com/video/teaser2.mp4"] },
    recap1: { meta: "Event recap \u00b7 Short-form", title: "Video Recap 01", description: "A short-form recap cut from event footage, built for quick viewing on social.", videos: ["https://bae6uxmcmapaqoni.public.blob.vercel-storage.com/video/recap-1.mp4"] },
    recap2: { meta: "Event recap \u00b7 Short-form", title: "Video Recap 02", description: "A punchy recap edit focused on crowd energy and key moments.", videos: ["https://bae6uxmcmapaqoni.public.blob.vercel-storage.com/video/recap-2.mp4"] },
    recap3: { meta: "Event recap \u00b7 Short-form", title: "Video Recap 03", description: "A fast recap built to hold attention through tight cuts and rhythm.", videos: ["https://bae6uxmcmapaqoni.public.blob.vercel-storage.com/video/recap-3.mp4"] },
    vid5: { meta: "AI promo \u00b7 Short-form", title: "AI Promotion Video 01", description: "A short AI-assisted promo cut for social distribution.", videos: ["https://bae6uxmcmapaqoni.public.blob.vercel-storage.com/video/video-05.mp4"] },
    vid6: { meta: "AI promo \u00b7 Short-form", title: "AI Promotion Video 02", description: "A short AI-assisted promo cut with a different hook and pacing.", videos: ["https://bae6uxmcmapaqoni.public.blob.vercel-storage.com/video/video-06.mp4"] },
    vid7: { meta: "AI promo \u00b7 Short-form", title: "AI Promotion Video 03", description: "A short AI-assisted promo cut designed for scroll-stopping impact.", videos: ["https://bae6uxmcmapaqoni.public.blob.vercel-storage.com/video/video-07.mp4"] },
  };

  const dialog = $("#project-dialog");
  const dialogMeta = $("#dialog-meta");
  const dialogTitle = $("#dialog-title");
  const dialogDesc = $("#dialog-description");
  const dialogList = $("#dialog-list");
  const dialogGallery = $("#dialog-gallery");
  let dialogReturnFocus = null;

  function openProject(key, opener) {
    const project = VIDEO_PROJECTS[key];
    if (!project || !dialog) return;
    dialogReturnFocus = opener || document.activeElement;
    if (dialogMeta) dialogMeta.textContent = project.meta;
    if (dialogTitle) dialogTitle.textContent = project.title;
    if (dialogDesc) dialogDesc.textContent = project.description;
    if (dialogList) { dialogList.innerHTML = ""; dialogList.hidden = true; }
    if (dialogGallery) {
      dialogGallery.innerHTML = "";
      project.videos.forEach((src) => {
        const figure = document.createElement("figure");
        figure.className = "dialog-video";
        const video = document.createElement("video");
        video.controls = true;
        video.playsInline = true;
        video.preload = "metadata";
        video.src = src;
        figure.appendChild(video);
        dialogGallery.appendChild(figure);
      });
    }
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    body.classList.add("modal-open");
  }

  function closeProject() {
    if (!dialog) return;
    dialogGallery?.querySelectorAll("video").forEach((v) => { try { v.pause(); } catch {} });
    if (dialog.open) dialog.close();
  }

  dialog?.querySelector("[data-dialog-close]")?.addEventListener("click", closeProject);
  dialog?.addEventListener("click", (e) => { if (e.target === dialog) closeProject(); });
  dialog?.addEventListener("close", () => {
    body.classList.remove("modal-open");
    dialogGallery?.querySelectorAll("video").forEach((v) => { try { v.pause(); v.removeAttribute("src"); v.load(); } catch {} });
    if (dialogReturnFocus?.focus) dialogReturnFocus.focus();
  });

  /* ---------- IMAGE ZOOM ---------- */
  const zoom = $("#image-zoom");
  const zoomImg = $("#image-zoom-img");
  const zoomTitle = $("#image-zoom-title");
  let zoomReturn = null;
  function openZoom(src, alt, opener) {
    if (!zoom || !zoomImg) return;
    zoomReturn = opener || document.activeElement;
    zoomImg.src = src; zoomImg.alt = alt || "";
    if (zoomTitle) zoomTitle.textContent = alt || "Preview";
    if (typeof zoom.showModal === "function") zoom.showModal();
    else zoom.setAttribute("open", "");
    body.classList.add("modal-open");
  }
  function closeZoom() { if (zoom?.open) zoom.close(); }
  zoom?.querySelector("[data-zoom-close]")?.addEventListener("click", closeZoom);
  zoom?.addEventListener("click", (e) => { if (e.target === zoom) closeZoom(); });
  zoom?.addEventListener("close", () => { body.classList.remove("modal-open"); if (zoomImg) zoomImg.src = ""; if (zoomReturn?.focus) zoomReturn.focus(); });

  /* =========================================
     CATALOG — same 12-page flipbook, now in a sheet
     ========================================= */
  const catalogBook = $("[data-catalog-book]");
  const catalogStatus = $("[data-catalog-status]");
  const catalogDots = $("[data-catalog-dots]");
  const catalogPrev = $("[data-catalog-prev]");
  const catalogNext = $("[data-catalog-next]");
  const catalogZoom = $("#catalog-zoom");
  const catalogZoomImg = $("[data-catalog-zoom-image]");
  const catalogZoomLabel = $("[data-catalog-zoom-label]");
  const catalogZoomPrev = $("[data-catalog-zoom-prev]");
  const catalogZoomNext = $("[data-catalog-zoom-next]");
  const catalogZoomClose = $("[data-catalog-zoom-close]");
  const CATALOG_TOTAL = 12;
  let pageFlip = null;
  let catalogIndex = 0;
  let catalogBuilt = false;
  let catalogFlipReady = false;

  function catalogPageSrc(n) { return "assets/catalog/page-" + String(n).padStart(2, "0") + ".webp"; }
  function catalogLabel(index) {
    const s = index * 2 + 1, e = Math.min(s + 1, CATALOG_TOTAL);
    return s === e ? "Page " + s + " of " + CATALOG_TOTAL : "Pages " + s + "\u2013" + e + " of " + CATALOG_TOTAL;
  }
  function setCatalogStatus() {
    if (catalogStatus) catalogStatus.textContent = catalogLabel(catalogIndex);
    $$(".catalog-dot", catalogDots || document).forEach((d, i) => d.classList.toggle("is-active", i === catalogIndex));
  }
  function updateCatalogZoom() {
    if (!catalogZoomImg) return;
    catalogZoomImg.src = catalogPageSrc(catalogIndex * 2 + 1);
    catalogZoomImg.alt = "Maklon catalog " + catalogLabel(catalogIndex).toLowerCase();
    if (catalogZoomLabel) catalogZoomLabel.textContent = catalogLabel(catalogIndex);
  }
  function openCatalogZoom() {
    if (!catalogZoom) return;
    updateCatalogZoom();
    if (typeof catalogZoom.showModal === "function") catalogZoom.showModal();
    else catalogZoom.setAttribute("open", "");
    body.classList.add("modal-open");
  }
  function closeCatalogZoom() { if (catalogZoom?.open) catalogZoom.close(); }

  function buildCatalog() {
    if (catalogBuilt || !catalogBook) return;
    catalogBuilt = true;
    for (let i = 1; i <= CATALOG_TOTAL; i++) {
      const page = document.createElement("div");
      page.className = "catalog-page";
      const img = document.createElement("img");
      img.src = catalogPageSrc(i);
      img.alt = "Maklon catalog page " + i;
      img.loading = i <= 2 ? "eager" : "lazy";
      img.decoding = "async";
      page.appendChild(img);
      catalogBook.appendChild(page);
    }
    if (catalogDots) {
      catalogDots.innerHTML = "";
      for (let i = 0; i < Math.ceil(CATALOG_TOTAL / 2); i++) {
        const b = document.createElement("button");
        b.className = "catalog-dot" + (i === 0 ? " is-active" : "");
        b.type = "button";
        b.setAttribute("aria-label", "Go to " + catalogLabel(i));
        b.addEventListener("click", () => {
          if (pageFlip) pageFlip.turnToPage(i * 2);
          else { catalogIndex = i; setCatalogStatus(); updateCatalogZoom(); }
        });
        catalogDots.appendChild(b);
      }
    }
    catalogBook.classList.add("is-ready");
    setCatalogStatus();
  }

  function ensurePageFlip() {
    buildCatalog();
    if (catalogFlipReady || !catalogBook) return;
    const PageFlip = window.St && window.St.PageFlip;
    if (!PageFlip) {
      catalogBook.style.display = "grid";
      catalogBook.style.gridTemplateColumns = "1fr 1fr";
      catalogBook.style.gap = "2px";
      catalogFlipReady = true;
      return;
    }
    const w = catalogBook.parentElement?.clientWidth || 800;
    if (w < 40) { requestAnimationFrame(ensurePageFlip); return; }
    const pageW = Math.min(520, Math.floor((w - 8) / 2));
    const pageH = Math.round(pageW * 1.414);
    pageFlip = new PageFlip(catalogBook, {
      width: pageW, height: pageH,
      size: "stretch", minWidth: 280, maxWidth: 900,
      minHeight: 400, maxHeight: 1273,
      maxShadowOpacity: 0.25, showCover: true,
      mobileScrollSupport: true, usePortrait: window.innerWidth < 800,
      startPage: catalogIndex * 2, drawShadow: true, flippingTime: 650,
    });
    pageFlip.loadFromHTML($$(".catalog-page", catalogBook));
    pageFlip.on("flip", (e) => { catalogIndex = Math.floor(e.data / 2); setCatalogStatus(); updateCatalogZoom(); });
    catalogFlipReady = true;
    setCatalogStatus();
  }

  catalogPrev?.addEventListener("click", () => {
    if (pageFlip) pageFlip.flipPrev();
    else { catalogIndex = Math.max(0, catalogIndex - 1); setCatalogStatus(); updateCatalogZoom(); }
  });
  catalogNext?.addEventListener("click", () => {
    if (pageFlip) pageFlip.flipNext();
    else { catalogIndex = Math.min(Math.ceil(CATALOG_TOTAL / 2) - 1, catalogIndex + 1); setCatalogStatus(); updateCatalogZoom(); }
  });
  catalogBook?.addEventListener("click", (e) => {
    if (e.target.closest(".stf__corner") || e.target.closest(".catalog-arrow")) return;
    openCatalogZoom();
  });
  catalogZoomClose?.addEventListener("click", closeCatalogZoom);
  catalogZoom?.addEventListener("click", (e) => { if (e.target === catalogZoom) closeCatalogZoom(); });
  catalogZoom?.addEventListener("close", () => body.classList.remove("modal-open"));
  catalogZoomPrev?.addEventListener("click", () => {
    if (pageFlip) pageFlip.flipPrev();
    else { catalogIndex = Math.max(0, catalogIndex - 1); setCatalogStatus(); updateCatalogZoom(); }
  });
  catalogZoomNext?.addEventListener("click", () => {
    if (pageFlip) pageFlip.flipNext();
    else { catalogIndex = Math.min(Math.ceil(CATALOG_TOTAL / 2) - 1, catalogIndex + 1); setCatalogStatus(); updateCatalogZoom(); }
  });

  /* =========================================
     SHEET — all detail media/actions leave the cards
     ========================================= */
  let sheetReturnFocus = null;

  function mediaHtml(items = []) {
    const blocks = items.map((m) => {
      if (m.kind === "video") {
        const p = VIDEO_PROJECTS[m.key];
        return `<button class="sheet-video-btn" type="button" data-project="${escapeHtml(m.key)}"><span>${escapeHtml(m.label || p?.title || "Play video")}</span></button>`;
      }
      if (m.kind === "link") {
        return `<a class="sheet-video-btn" href="${escapeHtml(m.href)}" target="_blank" rel="noopener"><span>${escapeHtml(m.label || "Open link")} &#8599;</span></a>`;
      }
      return "";
    }).join("");
    return blocks ? `<div class="sheet-grid">${blocks}</div>` : "";
  }

  function thumbsHtml(items = [], attr = "zoom") {
    if (!items.length) return "";
    return `<div class="sheet-thumbs">${items.map((im) => {
      const data = attr === "zoom"
        ? `data-zoom="${escapeHtml(im.src || im.image)}" data-zoom-alt="${escapeHtml(im.alt || "")}"`
        : `data-peek-image="${escapeHtml(im.image || "")}" data-peek-title="${escapeHtml(im.title || im.alt || "")}"`;
      return `<button class="sheet-thumb" type="button" ${data}><img src="${escapeHtml(im.src || im.image)}" alt="${escapeHtml(im.alt || "")}" loading="lazy" decoding="async"><span>${escapeHtml(im.title || im.alt || "Open")}</span></button>`;
    }).join("")}</div>`;
  }

  function sheetContent(id) {
    const s = stopById(id);
    if (!s) return "<h2>Not found</h2>";
    let html = `<h2>${escapeHtml(plainTitle(s))}</h2><p class="sheet__intro">${escapeHtml(s.body || "")}</p>`;
    if (s.formula) html += `<p class="sheet__intro">${escapeHtml(s.formula)}</p>`;
    if (s.stat) html += `<div class="sheet-metric"><strong>${escapeHtml(s.stat)}</strong><span>${escapeHtml(s.statLabel || "")}</span></div><div class="sheet__rule"></div>`;

    if (id === "home") {
      html += thumbsHtml([{ src: s.image, alt: s.imageAlt }]);
      html += `<div class="sheet-actions"><button class="card-btn" type="button" data-goto="contact">Start a project</button><a class="card-btn" href="${escapeHtml(s.actions?.[1]?.href || "")}" target="_blank" rel="noopener">Open CV</a></div>`;
    } else if (s.media) {
      html += mediaHtml(s.media);
    }
    if (s.cases) {
      html += `<div class="sheet-grid">${s.cases.map((c) => `<article class="sheet-card"><h3>${escapeHtml(c.title)}</h3><p>${escapeHtml(c.meta || "")}</p><p>${escapeHtml(c.desc || "")}</p>${thumbsHtml(c.images)}</article>`).join("")}</div>`;
    }
    if (s.catalog) {
      html += `<p class="sheet__intro">${escapeHtml(s.statSource || "")} Drag the corner or use the arrows.</p>`;
    }
    if (s.metrics) {
      html += `<div class="sheet-metrics">${s.metrics.map((m) => `<div class="sheet-metric"><strong data-count="${m.value}" data-count-format="${escapeHtml(m.format || "")}">${Number(m.value).toLocaleString("en-US")}</strong><span>${escapeHtml(m.label)}${m.note ? ` <em>${escapeHtml(m.note)}</em>` : ""}</span></div>`).join("")}</div>`;
      html += `<div class="sheet-actions">${(s.actions || []).map((a) => `<a class="card-btn" href="${escapeHtml(a.href)}" ${a.external ? 'target="_blank" rel="noopener"' : ""}>${escapeHtml(a.label)}</a>`).join("")}</div>`;
    }
    if (s.experience) {
      html += `<div class="sheet-list">${s.experience.map((x) => `<div class="sheet-list-row"><span><b>${escapeHtml(x.role)}</b><br>${escapeHtml(x.place)}</span><span>${escapeHtml(x.year)}<br>${escapeHtml(x.note || "")}</span></div>`).join("")}</div>`;
      html += `<div class="sheet__rule"></div><h3>Tools</h3><div class="sheet-tags">${(s.tools || []).map((t) => `<span>${escapeHtml(t)}</span>`).join("")}</div>`;
      html += `<div class="sheet__rule"></div><h3>Certificates</h3>${thumbsHtml((s.certs || []).map((c) => ({ src: c.src, alt: c.alt, title: `${c.label} · ${c.year}` })))}`;
    }
    if (s.links) {
      html += `<div class="sheet-links">${s.links.map((l) => `<a class="sheet-link" href="${escapeHtml(l.href)}" ${l.href.startsWith("http") ? 'target="_blank" rel="noopener"' : ""}><span>${escapeHtml(l.label)}</span><span>${escapeHtml(l.value)} &#8599;</span></a>`).join("")}</div>`;
      html += `<p class="sheet__intro">${escapeHtml(s.statSource || "")}</p>`;
    }
    if (s.statSource && !s.metrics && !s.links && !s.catalog) html += `<p class="sheet__intro">${escapeHtml(s.statSource)}</p>`;

    const idx = course.indexOf(id);
    const nextId = course[idx + 1];
    const actions = [`<button class="card-btn card-btn--ghost" type="button" data-room="${escapeHtml(id)}">Step inside</button>`];
    if (nextId) actions.push(`<button class="card-btn card-btn--ghost" type="button" data-goto="${escapeHtml(nextId)}">Next island</button>`);
    actions.push(`<button class="card-btn card-btn--ghost" type="button" data-mode-switch="chart">Open the chart</button>`);
    html += `<div class="sheet__rule"></div><div class="sheet-actions">${actions.join("")}</div>`;
    return html;
  }

  function openSheet(id, opener) {
    if (!sheet || !sheetDynamic) return;
    closePeek();
    sheetReturnFocus = opener || document.activeElement;
    const s = stopById(id);
    sheet.dataset.sheet = id;
    if (sheetCrumb) sheetCrumb.textContent = s?.label || id;
    sheetDynamic.innerHTML = sheetContent(id);
    sheet.hidden = false;
    if (sheetCatalog) sheetCatalog.hidden = id !== "catalog";
    if (id === "catalog") requestAnimationFrame(ensurePageFlip);
    initCounters();
    sheetClose?.focus({ preventScroll: true });
  }

  function closeSheet() {
    if (!sheet || sheet.hidden) return;
    sheet.hidden = true;
    sheet.dataset.sheet = "";
    if (sheetReturnFocus?.focus) sheetReturnFocus.focus({ preventScroll: true });
    sheetReturnFocus = null;
  }

  sheetClose?.addEventListener("click", closeSheet);
  sheet?.addEventListener("click", (e) => { if (e.target === sheet) closeSheet(); });

  /* ---------- PEEK ---------- */
  function closePeek() {
    if (!peek || peek.hidden) return;
    peek.hidden = true;
  }
  function openPeek(obj, opener) {
    if (!peek) return;
    const thing = $("#peek-thing"), title = $("#peek-title"), line = $("#peek-line"), media = $("#peek-media");
    const go = $("#peek-go"), modeBtn = $("#peek-mode");
    if (thing) thing.textContent = obj.thing || "From the room";
    if (title) title.textContent = obj.title || "A closer look";
    if (line) line.textContent = obj.line || "";
    if (media) media.innerHTML = obj.image ? `<img src="${escapeHtml(obj.image)}" alt="${escapeHtml(obj.alt || "")}">` : "";
    if (go) {
      go.hidden = !obj.href;
      if (obj.href) { go.href = obj.href; go.textContent = obj.action || "Open link \u2197"; }
    }
    if (modeBtn) {
      modeBtn.hidden = !obj.mode;
      if (obj.mode) { modeBtn.textContent = obj.action || "Go"; modeBtn.dataset.modeTarget = obj.mode; }
    }
    peek.hidden = false;
    opener?.focus?.({ preventScroll: true });
  }
  peekClose?.addEventListener("click", closePeek);

  /* ---------- CONTACT FORM (same fields + attribution + consent) ---------- */
  function initContactForm() {
    const form = $("#contact-form");
    if (!form) return;
    const status = form.querySelector("[data-form-status]");
    const submit = form.querySelector("button[type='submit']");
    const note = form.querySelector(".contact-form__head p");
    const names = ["pagePath", "referrer", "landingPath", "utmSource", "utmMedium", "utmCampaign", "utmContent", "utmTerm", "deviceType", "language"];
    const fields = Object.fromEntries(names.map((n) => [n, form.querySelector(`[name='${n}']`)]));

    const readAttribution = () => {
      const params = new URLSearchParams(window.location.search);
      const device = window.matchMedia("(max-width: 767px)").matches ? "mobile" : window.matchMedia("(max-width: 1100px)").matches ? "tablet" : "desktop";
      return {
        pagePath: window.location.pathname + window.location.search,
        referrer: document.referrer || "",
        landingPath: window.location.pathname + window.location.search,
        utmSource: params.get("utm_source") || "",
        utmMedium: params.get("utm_medium") || "",
        utmCampaign: params.get("utm_campaign") || "",
        utmContent: params.get("utm_content") || "",
        utmTerm: params.get("utm_term") || "",
        deviceType: device,
        language: navigator.language || "",
      };
    };
    const fillMeta = () => {
      const a = readAttribution();
      names.forEach((n) => { if (fields[n]) fields[n].value = a[n]; });
    };
    fillMeta();

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      fillMeta();
      if (status) { status.textContent = "Mengirim pesan..."; status.className = "wf-form__status"; }
      if (submit) submit.disabled = true;
      try {
        const formData = new FormData(form);
        const payload = Object.fromEntries(formData.entries());
        payload.consentFollowUp = form.querySelector("[name='consentFollowUp']")?.checked || false;
        payload.consentPortfolio = form.querySelector("[name='consentPortfolio']")?.checked || false;
        const res = await fetch(form.action, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
        const result = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(result.error || "Gagal mengirim pesan.");
        form.reset();
        fillMeta();
        if (note) note.textContent = "Kalau kamu isi email, saya bisa balas. Kalau tidak, pesanmu tetap masuk.";
        if (status) { status.textContent = "Pesan berhasil dikirim."; status.className = "wf-form__status is-success"; }
      } catch (err) {
        if (status) { status.textContent = err.message || "Terjadi kesalahan."; status.className = "wf-form__status is-error"; }
      } finally {
        if (submit) submit.disabled = false;
      }
    });
  }

  /* =========================================
     3D SEA SCENE
     ========================================= */
  const canvas = $("#sea-canvas");
  let renderer, scene, camera, raycaster, pointerNdc;
  let ocean, boat, boatWake, islandsGroup, sunLight;
  let sceneReady = false;
  let rafId = 0;
  let lastT = 0;
  let resizeTimer = 0;

  const cam = {
    pos: new THREE.Vector3(0, 54, 62),
    target: new THREE.Vector3(0, 0, 4),
    posGoal: new THREE.Vector3(0, 54, 62),
    targetGoal: new THREE.Vector3(0, 0, 4),
    fov: 50, fovGoal: 50,
  };
  const helm = {
    active: false, dragging: false, heading: Math.PI, speed: 0,
    pos: new THREE.Vector3(0, 0, 34),
    posGoal: new THREE.Vector3(0, 0, 34),
    targetStopId: null,
  };
  const islandMeshes = [];
  const keys = new Set();

  function canUseWebGL() {
    try {
      const c = document.createElement("canvas");
      return !!(window.WebGLRenderingContext && (c.getContext("webgl") || c.getContext("experimental-webgl")));
    } catch { return false; }
  }

  function initScene() {
    if (!canvas || !canUseWebGL()) {
      state.webgl = false; body.classList.add("webgl-off"); return;
    }
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: !isCoarse.matches, alpha: true, powerPreference: "high-performance" });
    } catch { state.webgl = false; body.classList.add("webgl-off"); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.setClearColor(0x000000, 0);
    if ("outputColorSpace" in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
    else if ("outputEncoding" in renderer) renderer.outputEncoding = THREE.sRGBEncoding;

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xD7E7EE, 0.0065);
    camera = new THREE.PerspectiveCamera(cam.fov, window.innerWidth / window.innerHeight, 0.1, 300);
    camera.position.copy(cam.pos);
    camera.lookAt(cam.target);
    raycaster = new THREE.Raycaster();
    pointerNdc = new THREE.Vector2();

    scene.add(new THREE.AmbientLight(0xffffff, 0.95));
    sunLight = new THREE.DirectionalLight(0xfff5dd, 1.05);
    sunLight.position.set(30, 60, 20);
    scene.add(sunLight);
    const fill = new THREE.DirectionalLight(0x9ec3d8, 0.45);
    fill.position.set(-40, 30, -20);
    scene.add(fill);

    buildOcean();
    buildIslands();
    buildBoat();
    buildLabels();
    buildRoomScene();

    sceneReady = true;
    onResize();
    setSceneMode(state.mode);
    requestAnimationFrame(loop);
  }

  function buildOcean() {
    const geo = new THREE.PlaneGeometry(420, 420, 140, 140);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: 0x9FC2D2, roughness: 0.55, metalness: 0.02, flatShading: true, transparent: true, opacity: 0.98 });
    ocean = new THREE.Mesh(geo, mat);
    ocean.position.y = -0.25;
    ocean.userData.base = geo.attributes.position.array.slice();
    scene.add(ocean);
    const ringGeo = new THREE.RingGeometry(120, 210, 80);
    ringGeo.rotateX(-Math.PI / 2);
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xE7EFEA, transparent: true, opacity: 0.45 }));
    ring.position.y = -0.22;
    scene.add(ring);
  }

  function animateOcean(t) {
    if (!ocean) return;
    const pos = ocean.geometry.attributes.position, base = ocean.userData.base;
    for (let i = 0; i < pos.count; i++) {
      const ix = i * 3, x = base[ix], z = base[ix + 2];
      pos.array[ix + 1] = base[ix + 1] + Math.sin(x * 0.12 + t * 0.7) * 0.18 + Math.sin(z * 0.16 + t * 0.9) * 0.16 + Math.sin((x + z) * 0.08 + t * 0.5) * 0.12;
    }
    pos.needsUpdate = true;
    ocean.geometry.computeVertexNormals();
  }

  function buildIslands() {
    islandsGroup = new THREE.Group();
    scene.add(islandsGroup);
    DATA.stops.forEach((s) => {
      const def = { id: s.id, x: s.x, z: s.z, r: s.r || 4.8, type: s.type };
      const g = new THREE.Group();
      g.position.set(def.x, 0, def.z);
      g.userData.id = def.id;
      g.userData.radius = def.r;
      g.add(makeIslandBase(def.r, def.id));

      const rimGeo = new THREE.CylinderGeometry(def.r * 0.98, def.r * 1.12, 0.36, 20, 1, false);
      jitterTop(rimGeo, def.r * 0.08);
      const rim = new THREE.Mesh(rimGeo, new THREE.MeshStandardMaterial({ color: 0xE8DCC2, flatShading: true, roughness: 0.95 }));
      rim.position.y = 0.02; g.add(rim);

      const topGeo = new THREE.CylinderGeometry(def.r * 0.82, def.r * 0.98, 0.28, 20, 1, false);
      jitterTop(topGeo, def.r * 0.06);
      const top = new THREE.Mesh(topGeo, new THREE.MeshStandardMaterial({ color: 0x9CB59A, flatShading: true, roughness: 1 }));
      top.position.y = 0.28; g.add(top);

      addIslandFeature(g, def);
      const treeCount = def.type === "reef" ? 2 : def.type === "pier" ? 1 : 3;
      for (let i = 0; i < treeCount; i++) {
        const a = rand(0, Math.PI * 2), d = rand(def.r * 0.2, def.r * 0.58);
        const t = makeTree(rand(0.7, 1.15));
        t.position.set(Math.cos(a) * d, 0.42, Math.sin(a) * d);
        g.add(t);
      }
      for (let i = 0; i < 2; i++) {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rand(0.18, 0.34), 0), new THREE.MeshStandardMaterial({ color: 0xB8B2A5, flatShading: true, roughness: 1 }));
        rock.position.set(rand(-def.r * 0.6, def.r * 0.6), 0.42, rand(-def.r * 0.6, def.r * 0.6));
        rock.rotation.set(rand(0, 1), rand(0, 1), rand(0, 1));
        g.add(rock);
      }
      islandsGroup.add(g);
      islandMeshes.push({ id: def.id, group: g, pos: new THREE.Vector3(def.x, 0, def.z), radius: def.r, def });
    });
  }

  function makeIslandBase(r, seedStr) {
    const geo = new THREE.CylinderGeometry(r * 0.85, r * 1.25, 0.95, 24, 2, false);
    const pos = geo.attributes.position;
    let seed = 0;
    for (let i = 0; i < seedStr.length; i++) seed += seedStr.charCodeAt(i);
    const srand = (n) => { const x = Math.sin(seed + n * 999) * 10000; return x - Math.floor(x); };
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), n = Math.sqrt(x * x + z * z);
      if (n > 0.1) { const wobble = 1 + (srand(i) - 0.5) * 0.22; pos.setX(i, x * wobble); pos.setZ(i, z * wobble); }
      if (y < -0.2) pos.setY(i, y + (srand(i + 77) - 0.5) * 0.12);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xCDBA95, flatShading: true, roughness: 1 }));
    m.position.y = -0.2;
    return m;
  }

  function jitterTop(geo, amt) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) > 0) { pos.setX(i, pos.getX(i) + (Math.random() - 0.5) * amt); pos.setZ(i, pos.getZ(i) + (Math.random() - 0.5) * amt); }
    }
    geo.computeVertexNormals();
  }

  function makeTree(scale = 1) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * scale, 0.12 * scale, 0.9 * scale, 6), new THREE.MeshStandardMaterial({ color: 0x7A5A3A, flatShading: true, roughness: 1 }));
    trunk.position.y = 0.45 * scale; g.add(trunk);
    const leavesMat = new THREE.MeshStandardMaterial({ color: 0x6E9A72, flatShading: true, roughness: 1 });
    [ [0.55, 0.9, 1.0], [0.42, 0.7, 1.45], [0.28, 0.55, 1.82] ].forEach(([r, h, y]) => {
      const l = new THREE.Mesh(new THREE.ConeGeometry(r * scale, h * scale, 7), leavesMat);
      l.position.y = y * scale; g.add(l);
    });
    g.userData.sway = rand(0, Math.PI * 2);
    g.userData.swayAmp = rand(0.015, 0.035);
    return g;
  }

  function addIslandFeature(g, def) {
    switch (def.type) {
      case "home":
        g.add(makeHouse(0xF2EEE8, 0xD86A4A)); addFlag(g, 0.9, 1.9, 0.2); break;
      case "cinema": g.add(makeCinema()); break;
      case "reef": {
        [[-1.2, -0.4], [0.9, -0.8], [0.1, 1.1]].forEach((p, i) => {
          const hut = makeHut(i === 1 ? 0xE8DCC2 : 0xF2EEE8);
          hut.position.set(p[0], 0.42, p[1]); hut.scale.setScalar(0.85 + i * 0.05); g.add(hut);
        });
        addSign(g, "SHORTS"); break;
      }
      case "cinematic": {
        const hut = makeHut(0xF2EEE8); hut.position.set(-0.2, 0.42, 0); g.add(hut);
        const screen = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 0.08), new THREE.MeshStandardMaterial({ color: 0x1D2748, roughness: 0.4, flatShading: true }));
        screen.position.set(1.2, 1.0, 0.3); screen.rotation.y = -0.35; g.add(screen);
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.9, 6), new THREE.MeshStandardMaterial({ color: 0x7A6A58, flatShading: true }));
        stand.position.set(1.2, 0.55, 0.3); g.add(stand); break;
      }
      case "design": {
        [makeHut(0xF6F1E7), makeHouse(0xEFEAE2, 0xBFA98A), makeHut(0xF0E8D8)].forEach((h, i) => {
          const pos = [[-1.6, 0.6], [0.2, -0.8], [1.7, 0.8]];
          h.position.set(pos[i][0], 0.42, pos[i][1]); h.scale.setScalar(0.78); g.add(h);
        });
        addSign(g, "DESIGN"); break;
      }
      case "catalog": {
        const h = makeHouse(0xF2EEE8, 0x8B7662); h.position.set(-0.6, 0.42, 0); g.add(h);
        const table = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.9), new THREE.MeshStandardMaterial({ color: 0xA68D6F, flatShading: true, roughness: 1 }));
        table.position.set(1.2, 0.72, 0.5); g.add(table);
        const book = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.72), new THREE.MeshStandardMaterial({ color: 0xF6F2E8, flatShading: true }));
        book.position.set(1.2, 0.8, 0.5); book.rotation.y = -0.2; g.add(book); break;
      }
      case "lighthouse": g.add(makeLighthouse(g)); break;
      case "house": {
        const h = makeHouse(0xF2EEE8, 0xC87456); h.position.set(-0.5, 0.42, 0.2); h.scale.setScalar(1.05); g.add(h);
        const h2 = makeHut(0xEFEAE2); h2.position.set(1.5, 0.42, -0.8); h2.scale.setScalar(0.72); g.add(h2);
        addSign(g, "ABOUT"); break;
      }
      case "pier": g.add(makePier()); break;
      default: g.add(makeHut()); break;
    }
  }

  function makeHouse(wallColor = 0xF2EEE8, roofColor = 0xD86A4A) {
    const g = new THREE.Group();
    const walls = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.1, 1.4), new THREE.MeshStandardMaterial({ color: wallColor, flatShading: true, roughness: 0.95 }));
    walls.position.y = 0.55; g.add(walls);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.9, 4), new THREE.MeshStandardMaterial({ color: roofColor, flatShading: true, roughness: 0.9 }));
    roof.position.y = 1.55; roof.rotation.y = Math.PI / 4; g.add(roof);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.55, 0.06), new THREE.MeshStandardMaterial({ color: 0x6B5648, flatShading: true }));
    door.position.set(0, 0.28, 0.71); g.add(door);
    [[-0.42, 0.65, 0.71], [0.42, 0.65, 0.71]].forEach(([x, y, z]) => {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.06), new THREE.MeshStandardMaterial({ color: 0xD7EDF7, flatShading: true, roughness: 0.3 }));
      w.position.set(x, y, z); g.add(w);
    });
    return g;
  }

  function makeHut(wallColor = 0xF2EEE8) {
    const g = new THREE.Group();
    const walls = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 1.1), new THREE.MeshStandardMaterial({ color: wallColor, flatShading: true, roughness: 0.95 }));
    walls.position.y = 0.45; g.add(walls);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.8, 4), new THREE.MeshStandardMaterial({ color: 0xBE7A62, flatShading: true, roughness: 0.9 }));
    roof.position.y = 1.25; roof.rotation.y = Math.PI / 4; g.add(roof);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.48, 0.05), new THREE.MeshStandardMaterial({ color: 0x6B5648, flatShading: true }));
    door.position.set(0, 0.24, 0.56); g.add(door);
    return g;
  }

  function makeCinema() {
    const g = new THREE.Group();
    g.add(makeHouse(0xF2EEE8, 0xB86B58));
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.95, 0.1), new THREE.MeshStandardMaterial({ color: 0x2A345C, flatShading: true, roughness: 0.5 }));
    frame.position.set(0, 0.72, 0.76); g.add(frame);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.68), new THREE.MeshBasicMaterial({ color: 0xF0D9CF }));
    screen.position.set(0, 0.72, 0.82); g.add(screen);
    addFlag(g, -1.1, 1.5, -0.2);
    return g;
  }

  function makeLighthouse(parentGroup) {
    const g = new THREE.Group();
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.7, 2.8, 12), new THREE.MeshStandardMaterial({ color: 0xF2EEE8, flatShading: true, roughness: 0.9 }));
    tower.position.y = 1.4; g.add(tower);
    for (let i = 0; i < 3; i++) {
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.47 - i * 0.03, 0.56 - i * 0.03, 0.28, 12), new THREE.MeshStandardMaterial({ color: 0xD86A4A, flatShading: true }));
      stripe.position.y = 0.75 + i * 0.8; g.add(stripe);
    }
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.55, 10), new THREE.MeshStandardMaterial({ color: 0x2A345C, flatShading: true }));
    cap.position.y = 3.05; g.add(cap);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: 0xFFF4C2 }));
    lamp.position.y = 2.6; g.add(lamp);
    const beamGeo = new THREE.ConeGeometry(2.2, 6.5, 20, 1, true);
    beamGeo.translate(0, -3.25, 0); beamGeo.rotateX(-Math.PI / 2);
    const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xFFF6C9, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }));
    beam.position.y = 2.6; g.add(beam);
    parentGroup.userData.beam = beam;
    return g;
  }

  function makePier() {
    const g = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.16, 1.6), new THREE.MeshStandardMaterial({ color: 0xB79774, flatShading: true, roughness: 1 }));
    deck.position.set(0.4, 0.5, 0); g.add(deck);
    for (let x = -1.1; x <= 1.9; x += 0.75) {
      for (let z = -0.55; z <= 0.55; z += 1.1) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 6), new THREE.MeshStandardMaterial({ color: 0x8B6F59, flatShading: true }));
        post.position.set(x, 0, z); g.add(post);
      }
    }
    addSign(g, "CONTACT");
    return g;
  }

  function addFlag(g, x, y, z) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.2, 6), new THREE.MeshStandardMaterial({ color: 0xD8D2C8, flatShading: true }));
    pole.position.set(x, y, z); g.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.32), new THREE.MeshStandardMaterial({ color: 0xE0582B, side: THREE.DoubleSide, flatShading: true }));
    flag.position.set(x + 0.28, y + 0.35, z); flag.rotation.y = 0.2; g.add(flag);
  }

  function addSign(g, text) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), new THREE.MeshStandardMaterial({ color: 0x8B6F59, flatShading: true }));
    pole.position.set(-1.4, 0.85, 1.1); g.add(pole);
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.36, 0.06), new THREE.MeshStandardMaterial({ color: 0xF2EEE8, flatShading: true }));
    board.position.set(-1.4, 1.32, 1.1); g.add(board);
    const c = document.createElement("canvas"); c.width = 256; c.height = 96;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#F2EEE8"; ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = "#14204F"; ctx.lineWidth = 6; ctx.strokeRect(6, 6, 244, 84);
    ctx.fillStyle = "#14204F"; ctx.font = "bold 34px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(text, 128, 50);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.3), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
    label.position.set(-1.4, 1.32, 1.14); g.add(label);
  }

  function buildBoat() {
    boat = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.35, 2.2), new THREE.MeshStandardMaterial({ color: 0xF2EEE8, flatShading: true, roughness: 0.8 }));
    hull.position.y = 0.28; boat.add(hull);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.1, 4), new THREE.MeshStandardMaterial({ color: 0xF2EEE8, flatShading: true, roughness: 0.8 }));
    bow.rotation.x = Math.PI / 2; bow.rotation.y = Math.PI / 4;
    bow.position.set(0, 0.28, -1.35); bow.scale.set(1, 0.55, 1); boat.add(bow);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.08, 2.25), new THREE.MeshStandardMaterial({ color: 0xD86A4A, flatShading: true }));
    trim.position.y = 0.43; boat.add(trim);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.0, 6), new THREE.MeshStandardMaterial({ color: 0xD8D2C8, flatShading: true }));
    mast.position.set(0, 1.25, -0.1); boat.add(mast);
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.3), new THREE.MeshStandardMaterial({ color: 0xFBF8F2, side: THREE.DoubleSide, flatShading: true }));
    sail.position.set(0.48, 1.25, -0.05); sail.rotation.y = 0.1; boat.add(sail);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.2), new THREE.MeshStandardMaterial({ color: 0xE0582B, side: THREE.DoubleSide }));
    flag.position.set(0.18, 2.2, -0.1); boat.add(flag);
    boat.position.copy(helm.pos); boat.position.y = 0.15; scene.add(boat);
    const wakeGeo = new THREE.RingGeometry(0.3, 0.7, 20, 1, 0, Math.PI);
    wakeGeo.rotateX(-Math.PI / 2); wakeGeo.rotateY(Math.PI / 2);
    boatWake = new THREE.Mesh(wakeGeo, new THREE.MeshBasicMaterial({ color: 0xF5FBFD, transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
    boatWake.position.set(0, 0.02, 1.1); boatWake.visible = false; boat.add(boatWake);
  }

  function buildLabels() {
    const host = document.createElement("div");
    host.className = "sea-labels";
    host.style.pointerEvents = "none";
    document.body.appendChild(host);
    islandMeshes.forEach((isl) => {
      const el = document.createElement("button");
      el.className = "sea-label";
      el.type = "button";
      el.dataset.labelFor = isl.id;
      el.textContent = stopById(isl.id)?.label || isl.id;
      el.addEventListener("click", (e) => {
        e.preventDefault();
        if (state.mode === "helm") sailToIsland(isl.id);
        else goToStop(isl.id, true);
      });
      host.appendChild(el);
      isl.labelEl = el;
    });
  }

  function updateLabels() {
    if (!sceneReady) return;
    const show = state.mode === "chart" || state.mode === "helm" || state.mode === "tour";
    islandMeshes.forEach((isl) => {
      const el = isl.labelEl; if (!el) return;
      const v = isl.pos.clone(); v.y = 3.2; v.project(camera);
      const onScreen = v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2;
      el.style.left = ((v.x * 0.5 + 0.5) * window.innerWidth) + "px";
      el.style.top = ((-v.y * 0.5 + 0.5) * window.innerHeight) + "px";
      const active = state.activeStop === isl.id;
      const near = state.mode === "helm" && helm.pos.distanceTo(isl.pos) < isl.radius + 12;
      const dim = (state.mode === "chart" || state.mode === "helm") && !active && !near;
      el.style.opacity = (show && onScreen) ? (active ? "1" : (dim ? "0.4" : "0.78")) : "0";
      el.style.pointerEvents = (show && onScreen) ? "auto" : "none";
      el.classList.toggle("active", active);
    });
  }

  function getIsland(id) { return islandMeshes.find((i) => i.id === id); }

  function setSceneMode(mode) {
    if (!sceneReady) return;
    helm.active = mode === "helm";
    if (mode === "chart") {
      cam.posGoal.set(0, 78, 42); cam.targetGoal.set(0, 0, 4); cam.fovGoal = 52;
    } else if (mode === "intro") {
      cam.posGoal.set(0, 54, 62); cam.targetGoal.set(0, 0, 4); cam.fovGoal = 50;
    } else if (mode === "helm") {
      syncHelmCameraGoal(); cam.fovGoal = 55;
    } else if (mode === "list") {
      cam.posGoal.set(0, 86, 50); cam.targetGoal.set(0, 0, 6); cam.fovGoal = 54;
    } else if (mode === "tour") {
      cam.fovGoal = window.innerWidth > 900 ? 46 : 52;
      focusSceneOnStop(state.activeStop || "home");
    }
  }

  function focusSceneOnStop(id) {
    if (!sceneReady) return;
    const isl = getIsland(id);
    if (!isl) { cam.posGoal.set(0, 54, 62); cam.targetGoal.set(0, 0, 4); return; }
    const s = stopById(id);
    const isWide = window.innerWidth > 900;
    const offsetX = isWide ? (s?.side === "l" ? -7 : 7) : 0;
    const offsetZ = isWide ? 18 : 20;
    const height = isWide ? 13 : 16;
    cam.targetGoal.set(isl.pos.x + offsetX * 0.2, 0.8, isl.pos.z);
    cam.posGoal.set(isl.pos.x + offsetX, height, isl.pos.z + offsetZ);
    cam.fovGoal = isWide ? 46 : 52;
    if (!helm.active) {
      const angle = Math.atan2(offsetZ, offsetX);
      helm.posGoal.set(isl.pos.x + Math.cos(angle + 1.8) * (isl.radius + 4.5), 0, isl.pos.z + Math.sin(angle + 1.8) * (isl.radius + 4.5));
      helm.heading = Math.atan2(isl.pos.x - helm.posGoal.x, isl.pos.z - helm.posGoal.z) + Math.PI;
    }
  }

  function syncHelmCameraGoal() {
    const behind = new THREE.Vector3(Math.sin(helm.heading), 0, Math.cos(helm.heading)).multiplyScalar(14);
    cam.posGoal.copy(helm.pos).add(behind).add(new THREE.Vector3(0, 9, 0));
    cam.targetGoal.copy(helm.pos).add(new THREE.Vector3(0, 0.8, 0));
  }

  function sailToIsland(id) {
    if (!getIsland(id)) return;
    helm.targetStopId = id;
    state.helmTarget = id;
  }

  function hideHelmLand() {
    if (!helmLand) return;
    helmLand.hidden = true;
    helmLand.classList.remove("is-visible");
    helmLand.onclick = null;
  }

  function showHelmLand(id) {
    if (!helmLand) return;
    const s = stopById(id);
    helmLand.hidden = false;
    helmLand.textContent = "Step ashore \u2014 " + (s?.label || id);
    helmLand.classList.add("is-visible");
    helmLand.onclick = () => enterRoom(id);
  }

  function nearestIsland(maxDist = 9) {
    let best = null, bestD = maxDist;
    islandMeshes.forEach((isl) => {
      const d = helm.pos.distanceTo(isl.pos);
      if (d < isl.radius + 5.5 && d < bestD) { best = isl; bestD = d; }
    });
    return best;
  }

  /* =========================================
     ROOM SCENE + AVATAR
     ========================================= */
  let roomScene, roomCamera, roomAvatar, roomObjectsGroup;
  const roomObjects = [];
  const roomPositions = [[-3, -3], [-1, -4], [1.6, -4], [3.2, -2.5], [0, -1.4]];

  function buildRoomScene() {
    roomScene = new THREE.Scene();
    roomScene.background = new THREE.Color(0xE8E6DC);
    roomScene.fog = new THREE.Fog(0xE8E6DC, 12, 32);
    roomCamera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 100);
    roomCamera.position.set(0, 5.6, 9.5);
    roomCamera.lookAt(0, 1.1, -1);
    roomScene.add(new THREE.AmbientLight(0xffffff, 1.1));
    const key = new THREE.DirectionalLight(0xfff3d8, 1.0);
    key.position.set(5, 9, 6); roomScene.add(key);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 14), new THREE.MeshStandardMaterial({ color: 0xD7CBB4, roughness: 1, flatShading: true }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -0.02; roomScene.add(floor);
    const back = new THREE.Mesh(new THREE.BoxGeometry(16, 6, 0.2), new THREE.MeshStandardMaterial({ color: 0xF2EEE8, roughness: 1 }));
    back.position.set(0, 3, -6); roomScene.add(back);
    const left = new THREE.Mesh(new THREE.BoxGeometry(0.2, 6, 14), new THREE.MeshStandardMaterial({ color: 0xE8E0D2, roughness: 1 }));
    left.position.set(-8, 3, 0); roomScene.add(left);
    const right = left.clone(); right.position.x = 8; roomScene.add(right);
    const rug = new THREE.Mesh(new THREE.CircleGeometry(3.4, 24), new THREE.MeshStandardMaterial({ color: 0x8FB6C9, roughness: 1, flatShading: true, transparent: true, opacity: 0.65 }));
    rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.01, 0); roomScene.add(rug);

    roomAvatar = new THREE.Group();
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.9, 8), new THREE.MeshStandardMaterial({ color: 0x14204F, flatShading: true }));
    legs.position.y = 0.45; roomAvatar.add(legs);
    const coat = new THREE.Mesh(new THREE.ConeGeometry(0.52, 1.2, 8), new THREE.MeshStandardMaterial({ color: 0xE0582B, flatShading: true }));
    coat.position.y = 1.25; roomAvatar.add(coat);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), new THREE.MeshStandardMaterial({ color: 0xE8C6A6, flatShading: true }));
    head.position.y = 2.0; roomAvatar.add(head);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.35, 8), new THREE.MeshStandardMaterial({ color: 0x14204F, flatShading: true }));
    cap.position.y = 2.28; roomAvatar.add(cap);
    roomAvatar.position.set(0, 0, 1.5);
    roomScene.add(roomAvatar);

    roomObjectsGroup = new THREE.Group();
    roomScene.add(roomObjectsGroup);
  }

  function populateRoom(id) {
    if (!roomObjectsGroup || !roomTags) return;
    while (roomObjectsGroup.children.length) roomObjectsGroup.remove(roomObjectsGroup.children[0]);
    roomObjects.length = 0;
    roomTags.innerHTML = "";
    const s = stopById(id);
    const objects = s?.room?.objects || [];
    objects.forEach((obj, i) => {
      const [x, z] = roomPositions[i % roomPositions.length];
      const color = obj.kind === "video" ? 0x14204F : obj.kind === "zoom" || obj.kind === "peek" ? 0x8FB6C9 : 0xE0582B;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 1.15), new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9 }));
      mesh.position.set(x, 0.62, z);
      mesh.rotation.y = i * 0.4;
      mesh.userData.roomObject = obj;
      roomObjectsGroup.add(mesh);
      roomObjects.push(mesh);

      const tag = document.createElement("button");
      tag.type = "button";
      tag.className = "room-tag";
      tag.textContent = obj.label || obj.title || "Look";
      tag.dataset.roomObjectIndex = String(i);
      tag.addEventListener("click", (e) => { e.stopPropagation(); activateRoomObject(obj); });
      roomTags.appendChild(tag);
    });
  }

  function updateRoomTags() {
    if (!roomCamera || !roomTags || state.mode !== "room") return;
    const tags = $$(".room-tag", roomTags);
    roomObjects.forEach((obj, i) => {
      const tag = tags[i]; if (!tag) return;
      const v = obj.position.clone(); v.y = 1.8; v.project(roomCamera);
      tag.style.left = ((v.x * 0.5 + 0.5) * window.innerWidth) + "px";
      tag.style.top = ((-v.y * 0.5 + 0.5) * window.innerHeight) + "px";
    });
  }

  function hideSay() {
    if (say) say.hidden = true;
    if (actTip) actTip.hidden = true;
    clearTimeout(sayTimer);
  }

  function showSay(title, line, actionLabel, onAction) {
    if (!say) return;
    const p = $("p", say), acts = $(".say-acts", say);
    if (p) p.innerHTML = `<b>${escapeHtml(title)}</b><br>${escapeHtml(line)}`;
    if (acts) {
      acts.innerHTML = actionLabel ? `<button class="card-btn" type="button">${escapeHtml(actionLabel)}</button>` : "";
      acts.hidden = !actionLabel;
      if (actionLabel) acts.querySelector("button")?.addEventListener("click", onAction);
    }
    say.hidden = false;
    clearTimeout(sayTimer);
    sayTimer = setTimeout(() => { say.hidden = true; }, 4200);
  }

  function activateRoomObject(obj) {
    if (!obj) return;
    const actionLabel = obj.action || (obj.kind === "video" ? "Play" : obj.kind === "catalog" ? "Open the book" : "Open");
    showSay(obj.title || obj.label || "A closer look", obj.line || "", actionLabel, () => {});
    switch (obj.kind) {
      case "video": openProject(obj.video); break;
      case "zoom": openZoom(obj.image, obj.alt || obj.title); break;
      case "catalog": openSheet("catalog"); break;
      case "sheet": openSheet(state.roomStop || "home"); break;
      case "peek": openPeek(obj); break;
      case "goto": goToStop(obj.goto, true); break;
      case "mode": setMode(obj.mode); break;
      default: break;
    }
  }

  function enterRoom(id) {
    const s = stopById(id);
    if (!s) return;
    setActiveStop(id, { announce: true });
    if (!sceneReady || !roomScene) { openSheet(id); return; }
    state.roomStop = id;
    populateRoom(id);
    roomAvatar.position.set(0, 0, 1.5);
    if (roomPlace) roomPlace.textContent = s.room?.title || s.label;
    if (roomLine) roomLine.textContent = s.room?.line || s.body || "";
    hideSay();
    setMode("room");
  }

  function exitRoom(scroll = true) {
    const id = state.roomStop || state.activeStop;
    state.roomStop = null;
    hideSay();
    setMode("tour", scroll ? { scrollTo: id } : { keepScroll: true });
  }

  roomOut?.addEventListener("click", () => exitRoom(true));

  function updateRoom(dt) {
    if (!roomAvatar) return;
    const fast = keys.has("shift") ? 1.7 : 1;
    const step = 5.2 * fast * dt;
    let dx = 0, dz = 0;
    if (keys.has("arrowleft") || keys.has("a")) dx -= step;
    if (keys.has("arrowright") || keys.has("d")) dx += step;
    if (keys.has("arrowup") || keys.has("w")) dz -= step;
    if (keys.has("arrowdown") || keys.has("s")) dz += step;
    if (dx || dz) {
      roomAvatar.position.x = clamp(roomAvatar.position.x + dx, -5.5, 5.5);
      roomAvatar.position.z = clamp(roomAvatar.position.z + dz, -4.5, 4.5);
      roomAvatar.rotation.y = Math.atan2(dx, dz);
    }
    if (roomCamera) {
      roomCamera.position.x = damp(roomCamera.position.x, roomAvatar.position.x * 0.25, 2, dt);
      roomCamera.position.z = damp(roomCamera.position.z, 9.5 + roomAvatar.position.z * 0.12, 2, dt);
      roomCamera.lookAt(roomAvatar.position.x * 0.2, 1.1, roomAvatar.position.z - 2);
    }
    let nearest = null, best = 2.4;
    roomObjects.forEach((mesh) => {
      const d = mesh.position.distanceTo(roomAvatar.position);
      if (d < best) { best = d; nearest = mesh; }
    });
    if (actTip) {
      actTip.hidden = !nearest;
      if (nearest) actTip.onclick = () => activateRoomObject(nearest.userData.roomObject);
    }
  }

  /* ---------- INPUT ---------- */
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (state.menuOpen) openMenu(false);
      else if (!peek?.hidden) closePeek();
      else if (!sheet?.hidden) closeSheet();
      else if (state.mode === "room") exitRoom(true);
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (document.activeElement?.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || document.activeElement?.isContentEditable) return;
    const key = e.key.toLowerCase();
    keys.add(key);
    if ((state.mode === "helm" || state.mode === "room") && ["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d", "shift"].includes(key)) e.preventDefault();
  });
  window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener("blur", () => keys.clear());

  let dragState = null;
  function isUiTarget(target) {
    return !!target?.closest?.("button,a,input,textarea,select,.dock,.mast,.chart-menu,.stop__card,.sheet,.peek,.room,.project-dialog,.image-zoom,.catalog-zoom,.sea-label,.helm-land");
  }
  function onPointerDown(e) {
    if (!sceneReady || (state.mode !== "helm" && state.mode !== "room")) return;
    if (isUiTarget(e.target)) return;
    dragState = { x: e.clientX, y: e.clientY, heading0: helm.heading, active: true };
    canvas?.setPointerCapture?.(e.pointerId);
  }
  function onPointerMove(e) {
    if (!dragState?.active) return;
    const dx = e.clientX - dragState.x, dy = e.clientY - dragState.y;
    if (state.mode === "helm") helm.heading = dragState.heading0 - dx * 0.008;
    if (state.mode === "room" && roomAvatar) {
      roomAvatar.position.x = clamp(roomAvatar.position.x + dx * 0.018, -5.5, 5.5);
      roomAvatar.position.z = clamp(roomAvatar.position.z + dy * 0.018, -4.5, 4.5);
    }
    dragState.x = e.clientX; dragState.y = e.clientY;
  }
  function onPointerUp() { dragState = null; }
  window.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);

  function onCanvasClick(e) {
    if (!sceneReady || isUiTarget(e.target)) return;
    const rect = canvas.getBoundingClientRect();
    pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, state.mode === "room" ? roomCamera : camera);
    if (state.mode === "room") {
      const hits = raycaster.intersectObjects(roomObjects, false);
      if (hits.length) activateRoomObject(hits[0].object.userData.roomObject);
      return;
    }
    if (state.mode !== "chart" && state.mode !== "helm") return;
    const hits = raycaster.intersectObjects(islandsGroup.children, true);
    if (!hits.length) return;
    let g = hits[0].object, id = null;
    while (g) { if (g.userData?.id) { id = g.userData.id; break; } g = g.parent; }
    if (!id) return;
    if (state.mode === "helm") sailToIsland(id);
    else goToStop(id, true);
  }
  window.addEventListener("click", onCanvasClick);

  /* ---------- SCENE ANIMATION ---------- */
  function updateBoat(dt, t) {
    if (!boat) return;
    if (helm.active) {
      const fast = keys.has("shift") ? 1.8 : 1;
      const turnSpeed = 1.8 * dt;
      if (keys.has("arrowleft") || keys.has("a")) helm.heading += turnSpeed;
      if (keys.has("arrowright") || keys.has("d")) helm.heading -= turnSpeed;
      let accel = 0;
      if (keys.has("arrowup") || keys.has("w")) accel = 5.5 * fast;
      if (keys.has("arrowdown") || keys.has("s")) accel = -2.5;
      if (accel !== 0) helm.speed = clamp(helm.speed + accel * dt, -2, 8 * fast);
      else { helm.speed *= Math.pow(0.35, dt); if (Math.abs(helm.speed) < 0.02) helm.speed = 0; }

      if (helm.targetStopId) {
        const isl = getIsland(helm.targetStopId);
        if (isl) {
          const dx = isl.pos.x - helm.pos.x, dz = isl.pos.z - helm.pos.z;
          const dist = Math.sqrt(dx * dx + dz * dz);
          const desired = Math.atan2(dx, dz);
          let diff = desired - helm.heading;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          helm.heading += clamp(diff, -1.5 * dt, 1.5 * dt);
          const targetSpeed = dist > isl.radius + 6 ? 5.5 : dist > isl.radius + 3 ? 2 : 0;
          helm.speed = damp(helm.speed, targetSpeed, 2.5, dt);
          if (dist < isl.radius + 4.5) {
            helm.speed *= Math.pow(0.1, dt);
            state.helmTarget = null;
            helm.targetStopId = null;
            setActiveStop(isl.id, { announce: true });
          }
        }
      }

      const forward = new THREE.Vector3(Math.sin(helm.heading), 0, Math.cos(helm.heading));
      helm.pos.addScaledVector(forward, helm.speed * dt);
      helm.pos.x = clamp(helm.pos.x, -75, 75);
      helm.pos.z = clamp(helm.pos.z, -60, 75);
      syncHelmCameraGoal();
      const near = nearestIsland();
      if (near && Math.abs(helm.speed) < 3.5) showHelmLand(near.id);
      else hideHelmLand();
    } else {
      helm.pos.x = damp(helm.pos.x, helm.posGoal.x, 1.8, dt);
      helm.pos.z = damp(helm.pos.z, helm.posGoal.z, 1.8, dt);
      helm.speed = damp(helm.speed, 0, 2.5, dt);
    }

    const bob = Math.sin(t * 1.6) * 0.06 + Math.sin(t * 0.9) * 0.03;
    const roll = Math.sin(t * 1.2) * 0.025 + helm.speed * 0.01;
    const pitch = Math.sin(t * 1.7 + 0.5) * 0.015 - helm.speed * 0.008;
    boat.position.set(helm.pos.x, 0.18 + bob, helm.pos.z);
    boat.rotation.set(pitch, helm.heading, roll);
    if (boatWake) {
      boatWake.visible = Math.abs(helm.speed) > 0.6;
      boatWake.material.opacity = clamp(Math.abs(helm.speed) / 10, 0, 0.45);
      boatWake.scale.set(1, 1, 0.8 + Math.abs(helm.speed) * 0.12);
    }
  }

  function updateCamera(dt) {
    if (!camera) return;
    const k = helm.active ? 4.5 : 2.8;
    cam.pos.x = damp(cam.pos.x, cam.posGoal.x, k, dt);
    cam.pos.y = damp(cam.pos.y, cam.posGoal.y, k, dt);
    cam.pos.z = damp(cam.pos.z, cam.posGoal.z, k, dt);
    cam.target.x = damp(cam.target.x, cam.targetGoal.x, k, dt);
    cam.target.y = damp(cam.target.y, cam.targetGoal.y, k, dt);
    cam.target.z = damp(cam.target.z, cam.targetGoal.z, k, dt);
    cam.fov = damp(cam.fov, cam.fovGoal, 3, dt);
    camera.fov = cam.fov;
    camera.updateProjectionMatrix();
    camera.position.copy(cam.pos);
    camera.lookAt(cam.target);
  }

  function animateIslands(t) {
    islandMeshes.forEach((isl) => {
      isl.group.traverse((obj) => {
        if (obj.userData?.swayAmp) {
          obj.rotation.z = Math.sin(t * 1.1 + obj.userData.sway) * obj.userData.swayAmp;
          obj.rotation.x = Math.cos(t * 0.8 + obj.userData.sway) * obj.userData.swayAmp * 0.5;
        }
      });
      if (isl.group.userData.beam) isl.group.userData.beam.rotation.y = t * 0.35;
    });
  }

  function updateCompass() {
    if (!compassNeedle) return;
    const dx = cam.target.x - cam.pos.x, dz = cam.target.z - cam.pos.z;
    compassNeedle.style.transform = `rotate(${(-Math.atan2(dx, dz) * 180 / Math.PI).toFixed(1)}deg)`;
    if (steer) {
      const dot = $(".dot", steer);
      if (dot) dot.setAttribute("cx", String((Math.sin(helm.heading) * 16).toFixed(1)));
      if (dot) dot.setAttribute("cy", String((-Math.cos(helm.heading) * 16).toFixed(1)));
    }
  }

  function loop(ts) {
    rafId = requestAnimationFrame(loop);
    if (!sceneReady || !renderer) return;
    const t = ts * 0.001;
    const dt = Math.min(0.05, lastT ? t - lastT : 0.016);
    lastT = t;
    state.clock = t;

    if (state.mode === "room" && roomScene && roomCamera) {
      updateRoom(dt);
      updateRoomTags();
      renderer.render(roomScene, roomCamera);
      return;
    }

    if (!(state.mode === "list" && prefersReduced.matches)) {
      animateOcean(t);
      animateIslands(t);
    }
    updateBoat(dt, t);
    updateCamera(dt);
    updateLabels();
    updateCompass();
    renderer.render(scene, camera);
  }

  function onResize() {
    if (!sceneReady || !renderer) return;
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (roomCamera) { roomCamera.aspect = w / h; roomCamera.updateProjectionMatrix(); }
    if (state.mode === "tour") focusSceneOnStop(state.activeStop);
    if (state.mode === "chart" || state.mode === "intro" || state.mode === "list") setSceneMode(state.mode);
  }
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(onResize, 120);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { if (rafId) cancelAnimationFrame(rafId); rafId = 0; }
    else if (sceneReady && !rafId) { lastT = 0; rafId = requestAnimationFrame(loop); }
  });

  /* ---------- GLOBAL CLICK ROUTER ---------- */
  document.addEventListener("click", (e) => {
    // The sheet container itself carries data-sheet for CSS; only explicit buttons open it.
    const sheetBtn = e.target.closest("button[data-sheet], a[data-sheet]");
    if (sheetBtn) { e.preventDefault(); openSheet(sheetBtn.dataset.sheet, sheetBtn); return; }
    const roomBtn = e.target.closest("[data-room]");
    if (roomBtn) { e.preventDefault(); enterRoom(roomBtn.dataset.room); return; }
    const projectBtn = e.target.closest("[data-project]");
    if (projectBtn) { e.preventDefault(); openProject(projectBtn.dataset.project, projectBtn); return; }
    const zoomBtn = e.target.closest("[data-zoom]");
    if (zoomBtn) { e.preventDefault(); openZoom(zoomBtn.dataset.zoom, zoomBtn.dataset.zoomAlt || zoomBtn.getAttribute("aria-label") || "", zoomBtn); return; }
    const peekBtn = e.target.closest("[data-peek-image]");
    if (peekBtn) {
      e.preventDefault();
      openPeek({ image: peekBtn.dataset.peekImage, title: peekBtn.dataset.peekTitle || "Preview", alt: peekBtn.dataset.peekTitle || "" }, peekBtn);
      return;
    }
    const modeBtn = e.target.closest("[data-mode-target]");
    if (modeBtn) { e.preventDefault(); setMode(modeBtn.dataset.modeTarget); return; }
    const sw = e.target.closest("[data-mode-switch]");
    if (sw) { e.preventDefault(); setMode(sw.dataset.modeSwitch); return; }
    const goto = e.target.closest("[data-goto]");
    if (goto) { e.preventDefault(); goToStop(goto.dataset.goto, true); openMenu(false); return; }
    const next = e.target.closest("[data-tour-next]");
    if (next && state.mode !== "tour") setMode("tour", { keepScroll: true });
  });

  /* ---------- HASH / DEEP LINKS ---------- */
  const HASH_MAP = {
    "#video-work": "cinema", "#work": "cinema", "#home": "home", "#top": "home", "#about": "home",
    "#design": "design", "#catalog": "catalog", "#results": "results", "#experience": "experience",
    "#contact": "contact", "#cinema": "cinema", "#shorts": "shorts", "#cinematic": "cinematic",
  };

  function handleHash(hash) {
    if (!hash) return false;
    const mapped = HASH_MAP[hash];
    if (mapped) { setTimeout(() => goToStop(mapped, false), 60); return true; }
    const el = document.querySelector(hash);
    if (el && el.classList?.contains("stop")) {
      setTimeout(() => goToStop(el.dataset.stop || el.id, false), 60);
      return true;
    }
    if (hash === "#credits") { setTimeout(() => setMode("list", { keepScroll: true }), 60); return true; }
    return false;
  }
  window.addEventListener("hashchange", () => handleHash(window.location.hash));

  window.openProject = openProject;
  window.openZoom = openZoom;

  /* ---------- BOOT ---------- */
  function boot() {
    if (state.ready) return;
    state.ready = true;
    buildMenu();
    buildMarks();
    buildCreditMap();
    initReveal();
    initCounters();
    buildCatalog();
    initContactForm();
    observeStops();
    setActiveStop("home");
    initScene();

    body.classList.add("mode-intro");
    setMode("intro", { keepScroll: true });
    if (!state.webgl || prefersReduced.matches) {
      body.classList.add("webgl-off");
      setMode("list", { keepScroll: true });
    }
    if (window.location.hash) handleHash(window.location.hash);
  }

  if (prefersReduced.matches) {
    loader?.classList.add("is-done");
    body.classList.remove("loading");
    boot();
  } else {
    runLoader();
  }
})();

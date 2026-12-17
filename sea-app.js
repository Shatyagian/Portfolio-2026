import * as THREE from "three";

/* =========================================
   SEA CHART PORTFOLIO â€” app
   No sound. No autoplay media. No audio APIs.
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
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const escapeHtml = (s) => String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");

  /* ---------- STATE ---------- */
  const state = {
    mode: "tour",           // tour | chart | helm | list
    activeStop: "home",
    visited: new Set(["home"]),
    webgl: true,
    ready: false,
    menuOpen: false,
    helmTarget: null,       // stop id
    clock: 0,
  };

  /* ---------- ELEMENTS ---------- */
  const loader = $("#loader");
  const loaderFill = $("#loader-fill");
  const loaderPct = $("#loader-pct");
  const menuToggle = $("#menu-toggle");
  const menuToggleLabel = $("#menu-toggle-label");
  const chartMenu = $("#chart-menu");
  const chartMenuList = $("#chart-menu-list");
  const dockBtns = $$(".dock__btn[data-mode]");
  const helmHint = $("#helm-hint");
  const helmLand = $("#helm-land");
  const hudVisited = $("#hud-visited");
  const hudTotal = $("#hud-total");
  const hudCompass = $("#hud-compass");
  const compassNeedle = $("#compass-needle");
  const stops = $$(".stop[data-stop]");
  const stopMap = new Map(stops.map((el) => [el.dataset.stop, el]));

  /* ---------- LOADER ---------- */
  function runLoader() {
    if (!loader) { boot(); return; }
    let p = 0;
    const tick = () => {
      p += rand(8, 22);
      if (p > 100) p = 100;
      if (loaderFill) loaderFill.style.width = p + "%";
      if (loaderPct) loaderPct.textContent = String(Math.round(p));
      if (p < 100) {
        setTimeout(tick, rand(120, 260));
      } else {
        setTimeout(() => {
          loader.classList.add("is-done");
          body.classList.remove("loading");
          boot();
        }, 350);
      }
    };
    body.classList.add("loading");
    setTimeout(tick, 120);
  }

  /* ---------- NAV / MENU ---------- */
  function buildMenu() {
    if (!chartMenuList || !DATA) return;
    const items = [
      { id: "home", label: "Home island", meta: "intro" },
      ...DATA.stops.filter(s => s.id !== "home" && s.id !== "contact").map((s) => ({
        id: s.id,
        label: s.title.replace(/<[^>]+>/g, ""),
        meta: s.kicker
      })),
      { id: "contact", label: "The shore", meta: "contact" }
    ];
    chartMenuList.innerHTML = items.map((it, i) => `
      <li>
        <a href="#${it.id === "home" ? "top" : it.id}" data-goto="${it.id}">
          <span class="chart-menu__num">${String(i).padStart(2, "0")}</span>
          <span class="chart-menu__label">${escapeHtml(it.label)}</span>
          <span class="chart-menu__meta">${escapeHtml(it.meta || "")}</span>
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
    const a = e.target.closest("a[data-goto], a[href^='#']");
    if (a) openMenu(false);
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state.menuOpen) { openMenu(false); menuToggle?.focus(); }
  });

  /* ---------- MODE ---------- */
  function setMode(mode, opts = {}) {
    const next = ["tour", "chart", "helm", "list"].includes(mode) ? mode : "tour";
    state.mode = next;
    body.classList.remove("mode-tour", "mode-chart", "mode-helm", "mode-list");
    body.classList.add("mode-" + next);
    dockBtns.forEach((btn) => {
      const on = btn.dataset.mode === next;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", String(on));
    });
    helmHint?.classList.toggle("is-visible", next === "helm");
    hudCompass?.classList.toggle("is-visible", next === "helm" || next === "chart");
    if (next !== "helm") hideHelmLand();

    if (next === "list") {
      openMenu(false);
      if (!opts.keepScroll) scrollToEl($("#credits") || $("#contact"), true);
      setSceneMode("list");
    } else if (next === "chart") {
      openMenu(false);
      if (!opts.keepScroll) scrollToEl(stopMap.get(state.activeStop) || $("#top"), true);
      setSceneMode("chart");
    } else if (next === "helm") {
      openMenu(false);
      setSceneMode("helm");
    } else {
      setSceneMode("tour");
      if (opts.scrollTo) scrollToEl(stopMap.get(opts.scrollTo) || stopMap.get(state.activeStop), true);
    }
  }

  dockBtns.forEach((btn) => btn.addEventListener("click", () => {
    const mode = btn.dataset.mode;
    if (mode === "list") { setMode("list"); return; }
    setMode(mode);
  }));

  // data-mode-switch buttons (hero "see all in a list")
  document.addEventListener("click", (e) => {
    const sw = e.target.closest("[data-mode-switch]");
    if (sw) { e.preventDefault(); setMode(sw.dataset.modeSwitch); return; }
    const goto = e.target.closest("[data-goto]");
    if (goto) {
      const id = goto.dataset.goto;
      e.preventDefault();
      goToStop(id, true);
      openMenu(false);
      return;
    }
    const next = e.target.closest("[data-tour-next]");
    if (next) {
      // let native anchor work but ensure tour mode
      if (state.mode !== "tour") setMode("tour", { keepScroll: true });
    }
  });

  /* ---------- SCROLL / TOUR ---------- */
  function scrollToEl(el, smooth) {
    if (!el) return;
    const reduced = prefersReduced.matches;
    el.scrollIntoView({ behavior: (smooth && !reduced) ? "smooth" : "auto", block: "start" });
  }

  function goToStop(id, userInitiated) {
    const norm = id === "top" ? "home" : (id === "catalog-stop" ? "catalog" : id);
    const el = stopMap.get(norm) || (norm === "home" ? $("#top") : null) || document.getElementById(id);
    if (state.mode === "list") setMode("tour", { keepScroll: true });
    if (el) {
      if (state.mode === "chart") {
        // In chart mode, reveal this island's card as an overlay without leaving the map.
        setActiveStop(norm);
        return;
      }
      if (state.mode === "helm") {
        // From helm, jump into tour and scroll to the island card.
        setMode("tour", { keepScroll: true, scrollTo: norm });
      } else {
        scrollToEl(el, !!userInitiated);
      }
    }
    setActiveStop(norm);
  }

  function setActiveStop(id) {
    const norm = id === "catalog-stop" ? "catalog" : id;
    if (!norm) return;
    state.activeStop = norm;
    state.visited.add(norm);
    stops.forEach((el) => el.classList.toggle("is-active", el.dataset.stop === norm));
    updateHud();
    focusSceneOnStop(norm);
  }

  function updateHud() {
    const total = (DATA?.stops?.length || 9) - 1; // exclude home from "islands" count label like ming? keep simple
    if (hudTotal) hudTotal.textContent = String(DATA?.stops?.length || stops.length);
    if (hudVisited) hudVisited.textContent = String(state.visited.size);
  }

  function observeStops() {
    if (!("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((entries) => {
      // pick most visible intersecting stop
      const visible = entries.filter(e => e.isIntersecting).sort((a,b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) setActiveStop(visible.target.dataset.stop);
    }, { threshold: [0.2, 0.45, 0.7], rootMargin: "-10% 0px -25% 0px" });
    stops.forEach((el) => io.observe(el));
  }

  /* ---------- REVEAL ---------- */
  function initReveal() {
    const els = $$(".reveal");
    if (prefersReduced.matches || !("IntersectionObserver" in window)) {
      els.forEach(el => el.classList.add("is-visible"));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-visible"); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
    els.forEach(el => io.observe(el));
  }

  /* ---------- COUNTERS ---------- */
  function initCounters() {
    const counters = $$("[data-count]");
    const format = (n, fmt) => fmt === "comma" ? n.toLocaleString("en-US") : String(n);
    const setVal = (el, v) => { el.textContent = format(Math.round(v), el.dataset.countFormat); };
    counters.forEach(el => {
      const target = Number(el.dataset.count || "0");
      if (!target) return;
      if (prefersReduced.matches || !("IntersectionObserver" in window)) { setVal(el, target); return; }
      let done = false;
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting || done) return;
          done = true; io.unobserve(el);
          const start = performance.now(); const dur = 1400;
          const step = (now) => {
            const t = Math.min(1, (now - start) / dur);
            const ease = 1 - Math.pow(1 - t, 3);
            setVal(el, target * ease);
            if (t < 1) requestAnimationFrame(step); else setVal(el, target);
          };
          requestAnimationFrame(step);
        });
      }, { threshold: 0.35 });
      io.observe(el);
    });
  }
  window.refreshCounters = initCounters;
  window.refreshReveals = initReveal;

  /* ---------- VIDEO DIALOG ---------- */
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
    vid7: { meta: "AI promo \u00b7 Short-form", title: "AI Promotion Video 03", description: "A short AI-assisted promo cut designed for scroll-stopping impact.", videos: ["https://bae6uxmcmapaqoni.public.blob.vercel-storage.com/video/video-07.mp4"] }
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

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-project]");
    if (btn) { e.preventDefault(); openProject(btn.dataset.project, btn); }
  });
  dialog?.querySelector("[data-dialog-close]")?.addEventListener("click", closeProject);
  dialog?.addEventListener("click", (e) => { if (e.target === dialog) closeProject(); });
  dialog?.addEventListener("close", () => {
    body.classList.remove("modal-open");
    dialogGallery?.querySelectorAll("video").forEach((v) => { try { v.pause(); v.removeAttribute("src"); v.load(); } catch {} });
    if (dialogReturnFocus && typeof dialogReturnFocus.focus === "function") dialogReturnFocus.focus();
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
  function closeZoom() {
    if (!zoom) return;
    if (zoom.open) zoom.close();
  }
  document.addEventListener("click", (e) => {
    const z = e.target.closest("[data-zoom]");
    if (z) { e.preventDefault(); openZoom(z.dataset.zoom, z.dataset.zoomAlt || z.getAttribute("aria-label") || "", z); }
  });
  zoom?.querySelector("[data-zoom-close]")?.addEventListener("click", closeZoom);
  zoom?.addEventListener("click", (e) => { if (e.target === zoom) closeZoom(); });
  zoom?.addEventListener("close", () => { body.classList.remove("modal-open"); if (zoomImg) zoomImg.src = ""; if (zoomReturn?.focus) zoomReturn.focus(); });

  /* ---------- CATALOG ---------- */
  const catalogBook = $("[data-catalog-book]");
  const catalogStatus = $("[data-catalog-status]");
  const catalogDots = $("[data-catalog-dots]");
  const catalogPrev = $("[data-catalog-prev]");
  const catalogNext = $("[data-catalog-next]");
  const catalogZoom = $("[data-catalog-zoom]");
  const catalogZoomImg = $("[data-catalog-zoom-image]");
  const catalogZoomLabel = $("[data-catalog-zoom-label]");
  const catalogZoomPrev = $("[data-catalog-zoom-prev]");
  const catalogZoomNext = $("[data-catalog-zoom-next]");
  const catalogZoomClose = $("[data-catalog-zoom-close]");
  let pageFlip = null;
  let catalogIndex = 0;
  const CATALOG_TOTAL = 12;

  function catalogPageSrc(n) { return "assets/catalog/page-" + String(n).padStart(2, "0") + ".webp"; }
  function catalogLabel(index) {
    const s = index * 2 + 1;
    const e = Math.min(s + 1, CATALOG_TOTAL);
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
  function initCatalog() {
    if (!catalogBook) return;
    // build pages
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
    // dots
    if (catalogDots) {
      catalogDots.innerHTML = "";
      const spreads = Math.ceil(CATALOG_TOTAL / 2);
      for (let i = 0; i < spreads; i++) {
        const b = document.createElement("button");
        b.className = "catalog-dot" + (i === 0 ? " is-active" : "");
        b.type = "button";
        b.setAttribute("aria-label", "Go to " + catalogLabel(i));
        b.addEventListener("click", () => { if (pageFlip) pageFlip.turnToPage(i * 2); });
        catalogDots.appendChild(b);
      }
    }
    // page-flip
    const PageFlip = window.St && window.St.PageFlip;
    if (PageFlip) {
      const initFlip = () => {
        const w = catalogBook.parentElement?.clientWidth || 800;
        const pageW = Math.min(520, Math.floor((w - 8) / 2));
        const pageH = Math.round(pageW * 1.414);
        pageFlip = new PageFlip(catalogBook, {
          width: pageW, height: pageH,
          size: "stretch",
          minWidth: 280, maxWidth: 900,
          minHeight: 400, maxHeight: 1273,
          maxShadowOpacity: 0.25,
          showCover: true,
          mobileScrollSupport: true,
          usePortrait: window.innerWidth < 800,
          startPage: 0,
          drawShadow: true,
          flippingTime: 700,
        });
        pageFlip.loadFromHTML($$(".catalog-page", catalogBook));
        pageFlip.on("flip", (e) => { catalogIndex = Math.floor(e.data / 2); setCatalogStatus(); updateCatalogZoom(); });
        catalogBook.classList.add("is-ready");
        setCatalogStatus();
      };
      // wait a tick for layout
      requestAnimationFrame(initFlip);
    } else {
      // fallback: just show images
      catalogBook.classList.add("is-ready");
      catalogBook.style.display = "grid";
      catalogBook.style.gridTemplateColumns = "1fr 1fr";
      catalogBook.style.gap = "2px";
      setCatalogStatus();
    }

    catalogPrev?.addEventListener("click", () => { if (pageFlip) pageFlip.flipPrev(); });
    catalogNext?.addEventListener("click", () => { if (pageFlip) pageFlip.flipNext(); });
    catalogBook.addEventListener("click", (e) => {
      if (e.target.closest(".stf__corner") || e.target.closest(".catalog-arrow")) return;
      openCatalogZoom();
    });
  }

  catalogZoomClose?.addEventListener("click", closeCatalogZoom);
  catalogZoom?.addEventListener("click", (e) => { if (e.target === catalogZoom) closeCatalogZoom(); });
  catalogZoom?.addEventListener("close", () => { body.classList.remove("modal-open"); });
  catalogZoomPrev?.addEventListener("click", () => { if (pageFlip) pageFlip.flipPrev(); else { catalogIndex = Math.max(0, catalogIndex - 1); setCatalogStatus(); updateCatalogZoom(); } });
  catalogZoomNext?.addEventListener("click", () => { if (pageFlip) pageFlip.flipNext(); else { catalogIndex = Math.min(Math.ceil(CATALOG_TOTAL/2)-1, catalogIndex + 1); setCatalogStatus(); updateCatalogZoom(); } });

  /* ---------- CONTACT FORM (keep existing API contract) ---------- */
  function initContactForm() {
    const form = $("#contact-form");
    if (!form) return;
    const status = form.querySelector("[data-form-status]");
    const submit = form.querySelector("button[type='submit']");
    const note = form.querySelector(".contact-form__head p");
    const pagePath = form.querySelector("[name='pagePath']");
    const referrer = form.querySelector("[name='referrer']");
    const landingPath = form.querySelector("[name='landingPath']");
    const utmSource = form.querySelector("[name='utmSource']");
    const utmMedium = form.querySelector("[name='utmMedium']");
    const utmCampaign = form.querySelector("[name='utmCampaign']");
    const utmContent = form.querySelector("[name='utmContent']");
    const utmTerm = form.querySelector("[name='utmTerm']");
    const deviceType = form.querySelector("[name='deviceType']");
    const language = form.querySelector("[name='language']");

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
        language: navigator.language || ""
      };
    };

    const fillMeta = () => {
      const a = readAttribution();
      if (pagePath) pagePath.value = a.pagePath;
      if (referrer) referrer.value = a.referrer;
      if (landingPath) landingPath.value = a.landingPath;
      if (utmSource) utmSource.value = a.utmSource;
      if (utmMedium) utmMedium.value = a.utmMedium;
      if (utmCampaign) utmCampaign.value = a.utmCampaign;
      if (utmContent) utmContent.value = a.utmContent;
      if (utmTerm) utmTerm.value = a.utmTerm;
      if (deviceType) deviceType.value = a.deviceType;
      if (language) language.value = a.language;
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
        const res = await fetch(form.action, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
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

  /* ==========================================================
     3D SEA SCENE (Three.js) — procedural, no sound, no models
     ========================================================== */
  const canvas = $("#sea-canvas");
  let renderer, scene, camera, raycaster, pointerNdc;
  let ocean, boat, boatWake, islandsGroup, labelsGroup, sunLight;
  let sceneReady = false;
  let rafId = 0;
  let lastT = 0;
  let resizeTimer = 0;

  // camera targets
  const cam = {
    pos: new THREE.Vector3(0, 28, 42),
    target: new THREE.Vector3(0, 0, 0),
    posGoal: new THREE.Vector3(0, 28, 42),
    targetGoal: new THREE.Vector3(0, 0, 0),
    fov: 48, fovGoal: 48,
  };

  // helm state
  const helm = {
    active: false,
    dragging: false,
    pointerX: 0, pointerY: 0,
    heading: Math.PI, // facing toward -z
    speed: 0,
    pos: new THREE.Vector3(0, 0, 34),
    posGoal: new THREE.Vector3(0, 0, 34),
    vel: new THREE.Vector3(),
    targetStopId: null,
  };

  const islandMeshes = []; // {id, group, pos, radius, labelEl}
  const pointer = { x: 0, y: 0, dx: 0, dy: 0, down: false, moved: false };

  function canUseWebGL() {
    try {
      const c = document.createElement("canvas");
      return !!(window.WebGLRenderingContext && (c.getContext("webgl") || c.getContext("experimental-webgl")));
    } catch { return false; }
  }

  function initScene() {
    if (!canvas || !canUseWebGL()) {
      state.webgl = false;
      body.classList.add("webgl-off");
      return;
    }
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: !isCoarse.matches, alpha: true, powerPreference: "high-performance" });
    } catch (e) {
      state.webgl = false; body.classList.add("webgl-off"); return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.setClearColor(0x000000, 0);
    // outputColorSpace exists in r152+; guard
    if ("outputColorSpace" in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
    else if ("outputEncoding" in renderer) renderer.outputEncoding = THREE.sRGBEncoding;

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xD7E7EE, 0.0065);

    camera = new THREE.PerspectiveCamera(cam.fov, window.innerWidth / window.innerHeight, 0.1, 260);
    camera.position.copy(cam.pos);
    camera.lookAt(cam.target);

    raycaster = new THREE.Raycaster();
    pointerNdc = new THREE.Vector2();

    // lights
    const amb = new THREE.AmbientLight(0xffffff, 0.95);
    scene.add(amb);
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

    sceneReady = true;
    onResize();
    setSceneMode(state.mode);
    focusSceneOnStop(state.activeStop || "home");
    requestAnimationFrame(loop);
  }

  function makeNoiseTexture() {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(128,128);
    for (let i=0;i<img.data.length;i+=4){
      const v = 228 + Math.floor(Math.random()*24);
      img.data[i]=v; img.data[i+1]=v-2; img.data[i+2]=v-10; img.data[i+3]=255;
    }
    ctx.putImageData(img,0,0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(8,8);
    return t;
  }

  function buildOcean() {
    const geo = new THREE.PlaneGeometry(420, 420, 140, 140);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x9FC2D2,
      roughness: 0.55,
      metalness: 0.02,
      flatShading: true,
      transparent: true,
      opacity: 0.98,
    });
    ocean = new THREE.Mesh(geo, mat);
    ocean.position.y = -0.25;
    ocean.userData.base = geo.attributes.position.array.slice();
    scene.add(ocean);

    // distant shore haze ring
    const ringGeo = new THREE.RingGeometry(120, 210, 80);
    ringGeo.rotateX(-Math.PI/2);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xE7EFEA, transparent: true, opacity: 0.45 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = -0.22;
    scene.add(ring);
  }

  function animateOcean(t) {
    if (!ocean) return;
    const pos = ocean.geometry.attributes.position;
    const base = ocean.userData.base;
    for (let i = 0; i < pos.count; i++) {
      const ix = i * 3;
      const x = base[ix];
      const z = base[ix + 2];
      const y =
        Math.sin(x * 0.12 + t * 0.7) * 0.18 +
        Math.sin(z * 0.16 + t * 0.9) * 0.16 +
        Math.sin((x + z) * 0.08 + t * 0.5) * 0.12;
      pos.array[ix + 1] = base[ix + 1] + y;
    }
    pos.needsUpdate = true;
    ocean.geometry.computeVertexNormals();
  }

  function buildIslands() {
    islandsGroup = new THREE.Group();
    scene.add(islandsGroup);

    const defs = [
      { id: "home", x: 0, z: 0, r: 5.2, type: "home" },
      { id: "cinema", x: 26, z: -12, r: 4.6, type: "cinema" },
      { id: "shorts", x: 48, z: 10, r: 5.8, type: "reef" },
      { id: "cinematic", x: 18, z: 30, r: 4.2, type: "cinematic" },
      { id: "design", x: -28, z: 18, r: 5.6, type: "design" },
      { id: "catalog", x: -48, z: -8, r: 4.8, type: "catalog" },
      { id: "results", x: -18, z: -34, r: 4.4, type: "lighthouse" },
      { id: "experience", x: 46, z: -34, r: 5.0, type: "house" },
      { id: "contact", x: 8, z: 48, r: 4.6, type: "pier" },
    ];

    defs.forEach((def) => {
      const g = new THREE.Group();
      g.position.set(def.x, 0, def.z);
      g.userData.id = def.id;
      g.userData.radius = def.r;

      // island base
      const base = makeIslandBase(def.r, def.id);
      g.add(base);

      // sand rim
      const rimGeo = new THREE.CylinderGeometry(def.r * 0.98, def.r * 1.12, 0.36, 20, 1, false);
      jitterTop(rimGeo, def.r * 0.08);
      const rimMat = new THREE.MeshStandardMaterial({ color: 0xE8DCC2, flatShading: true, roughness: 0.95 });
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.position.y = 0.02;
      g.add(rim);

      // top grass
      const topGeo = new THREE.CylinderGeometry(def.r * 0.82, def.r * 0.98, 0.28, 20, 1, false);
      jitterTop(topGeo, def.r * 0.06);
      const topMat = new THREE.MeshStandardMaterial({ color: 0x9CB59A, flatShading: true, roughness: 1 });
      const top = new THREE.Mesh(topGeo, topMat);
      top.position.y = 0.28;
      g.add(top);

      // features
      addIslandFeature(g, def);

      // trees
      const treeCount = def.type === "reef" ? 2 : def.type === "pier" ? 1 : 3;
      for (let i=0;i<treeCount;i++) {
        const a = rand(0, Math.PI*2);
        const d = rand(def.r*0.2, def.r*0.58);
        const t = makeTree(rand(0.7,1.15));
        t.position.set(Math.cos(a)*d, 0.42, Math.sin(a)*d);
        g.add(t);
      }

      // small rocks
      for (let i=0;i<2;i++){
        const rock = new THREE.Mesh(
          new THREE.DodecahedronGeometry(rand(0.18,0.34), 0),
          new THREE.MeshStandardMaterial({ color: 0xB8B2A5, flatShading: true, roughness: 1 })
        );
        rock.position.set(rand(-def.r*0.6, def.r*0.6), 0.42, rand(-def.r*0.6, def.r*0.6));
        rock.rotation.set(rand(0,1),rand(0,1),rand(0,1));
        g.add(rock);
      }

      islandsGroup.add(g);
      islandMeshes.push({ id: def.id, group: g, pos: new THREE.Vector3(def.x, 0, def.z), radius: def.r, def });
    });
  }

  function makeIslandBase(r, seedStr) {
    const geo = new THREE.CylinderGeometry(r * 0.85, r * 1.25, 0.95, 24, 2, false);
    // jitter vertices to make organic
    const pos = geo.attributes.position;
    let seed = 0; for (let i=0;i<seedStr.length;i++) seed += seedStr.charCodeAt(i);
    const srand = (n) => { const x = Math.sin(seed + n*999) * 10000; return x - Math.floor(x); };
    for (let i=0;i<pos.count;i++){
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const n = Math.sqrt(x*x+z*z);
      if (n > 0.1) {
        const wobble = 1 + (srand(i) - 0.5) * 0.22;
        pos.setX(i, x * wobble);
        pos.setZ(i, z * wobble);
      }
      if (y < -0.2) pos.setY(i, y + (srand(i+77)-0.5)*0.12);
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: 0xCDBA95, flatShading: true, roughness: 1 });
    const m = new THREE.Mesh(geo, mat);
    m.position.y = -0.2;
    return m;
  }

  function jitterTop(geo, amt) {
    const pos = geo.attributes.position;
    for (let i=0;i<pos.count;i++){
      const y = pos.getY(i);
      if (y > 0) {
        pos.setX(i, pos.getX(i) + (Math.random()-0.5)*amt);
        pos.setZ(i, pos.getZ(i) + (Math.random()-0.5)*amt);
      }
    }
    geo.computeVertexNormals();
  }

  function makeTree(scale=1) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08*scale, 0.12*scale, 0.9*scale, 6),
      new THREE.MeshStandardMaterial({ color: 0x7A5A3A, flatShading: true, roughness: 1 })
    );
    trunk.position.y = 0.45*scale;
    g.add(trunk);
    const leavesMat = new THREE.MeshStandardMaterial({ color: 0x6E9A72, flatShading: true, roughness: 1 });
    const l1 = new THREE.Mesh(new THREE.ConeGeometry(0.55*scale, 0.9*scale, 7), leavesMat);
    l1.position.y = 1.0*scale; g.add(l1);
    const l2 = new THREE.Mesh(new THREE.ConeGeometry(0.42*scale, 0.7*scale, 7), leavesMat);
    l2.position.y = 1.45*scale; g.add(l2);
    const l3 = new THREE.Mesh(new THREE.ConeGeometry(0.28*scale, 0.55*scale, 7), leavesMat);
    l3.position.y = 1.82*scale; g.add(l3);
    g.userData.sway = rand(0, Math.PI*2);
    g.userData.swayAmp = rand(0.015, 0.035);
    return g;
  }

  function addIslandFeature(g, def) {
    const type = def.type;
    if (type === "home") {
      g.add(makeHouse(0xF2EEE8, 0xD86A4A));
      addFlag(g, 0.9, 1.9, 0.2);
    } else if (type === "cinema") {
      g.add(makeCinema());
    } else if (type === "reef") {
      // cluster of 3 small huts
      const positions = [[-1.2, -0.4], [0.9, -0.8], [0.1, 1.1]];
      positions.forEach((p, i) => {
        const hut = makeHut(i === 1 ? 0xE8DCC2 : 0xF2EEE8);
        hut.position.set(p[0], 0.42, p[1]);
        hut.scale.setScalar(0.85 + i*0.05);
        g.add(hut);
      });
      addSign(g, "SHORTS");
    } else if (type === "cinematic") {
      const hut = makeHut(0xF2EEE8);
      hut.position.set(-0.2, 0.42, 0);
      g.add(hut);
      // camera/screen prop
      const screen = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 0.08), new THREE.MeshStandardMaterial({color:0x1D2748, roughness:0.4, flatShading:true}));
      screen.position.set(1.2, 1.0, 0.3);
      screen.rotation.y = -0.35;
      g.add(screen);
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.04,0.05,0.9,6), new THREE.MeshStandardMaterial({color:0x7A6A58, flatShading:true}));
      stand.position.set(1.2,0.55,0.3); g.add(stand);
    } else if (type === "design") {
      // three small structures
      const huts = [makeHut(0xF6F1E7), makeHouse(0xEFEAE2,0xBFA98A), makeHut(0xF0E8D8)];
      const pos = [[-1.6, 0.6],[0.2,-0.8],[1.7,0.8]];
      huts.forEach((h,i)=>{ h.position.set(pos[i][0],0.42,pos[i][1]); h.scale.setScalar(0.78); g.add(h); });
      addSign(g, "DESIGN");
    } else if (type === "catalog") {
      // house + book/table
      const h = makeHouse(0xF2EEE8, 0x8B7662); h.position.set(-0.6,0.42,0); g.add(h);
      const table = new THREE.Mesh(new THREE.BoxGeometry(1.2,0.08,0.9), new THREE.MeshStandardMaterial({color:0xA68D6F, flatShading:true, roughness:1}));
      table.position.set(1.2,0.72,0.5); g.add(table);
      const legGeo = new THREE.CylinderGeometry(0.04,0.04,0.35,6);
      [[0.45,0.35],[ -0.45,0.35],[0.45,-0.35],[-0.45,-0.35]].forEach(([x,z])=>{
        const leg = new THREE.Mesh(legGeo, new THREE.MeshStandardMaterial({color:0x7A6A58, flatShading:true}));
        leg.position.set(1.2+x,0.55,0.5+z); g.add(leg);
      });
      const book = new THREE.Mesh(new THREE.BoxGeometry(0.55,0.08,0.72), new THREE.MeshStandardMaterial({color:0xF6F2E8, flatShading:true}));
      book.position.set(1.2,0.8,0.5); book.rotation.y = -0.2; g.add(book);
    } else if (type === "lighthouse") {
      g.add(makeLighthouse(g));
    } else if (type === "house") {
      const h = makeHouse(0xF2EEE8, 0xC87456); h.position.set(-0.5,0.42,0.2); h.scale.setScalar(1.05); g.add(h);
      const h2 = makeHut(0xEFEAE2); h2.position.set(1.5,0.42,-0.8); h2.scale.setScalar(0.72); g.add(h2);
      addSign(g, "ABOUT");
    } else if (type === "pier") {
      g.add(makePier());
    }
  }

  function makeHouse(wallColor=0xF2EEE8, roofColor=0xD86A4A) {
    const g = new THREE.Group();
    const walls = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.1, 1.4), new THREE.MeshStandardMaterial({ color: wallColor, flatShading: true, roughness: 0.95 }));
    walls.position.y = 0.55; g.add(walls);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.9, 4), new THREE.MeshStandardMaterial({ color: roofColor, flatShading: true, roughness: 0.9 }));
    roof.position.y = 1.55; roof.rotation.y = Math.PI/4; g.add(roof);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.55, 0.06), new THREE.MeshStandardMaterial({ color: 0x6B5648, flatShading: true }));
    door.position.set(0, 0.28, 0.71); g.add(door);
    const winMat = new THREE.MeshStandardMaterial({ color: 0xD7EDF7, flatShading: true, roughness: 0.3 });
    [[-0.42,0.65,0.71],[0.42,0.65,0.71]].forEach(([x,y,z])=>{
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.28,0.24,0.06), winMat);
      w.position.set(x,y,z); g.add(w);
    });
    return g;
  }

  function makeHut(wallColor=0xF2EEE8) {
    const g = new THREE.Group();
    const walls = new THREE.Mesh(new THREE.BoxGeometry(1.2,0.9,1.1), new THREE.MeshStandardMaterial({color:wallColor, flatShading:true, roughness:.95}));
    walls.position.y = 0.45; g.add(walls);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.1,0.8,4), new THREE.MeshStandardMaterial({color:0xBE7A62, flatShading:true, roughness:.9}));
    roof.position.y = 1.25; roof.rotation.y = Math.PI/4; g.add(roof);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.26,0.48,0.05), new THREE.MeshStandardMaterial({color:0x6B5648, flatShading:true}));
    door.position.set(0,0.24,0.56); g.add(door);
    return g;
  }

  function makeCinema() {
    const g = new THREE.Group();
    const base = makeHouse(0xF2EEE8, 0xB86B58);
    g.add(base);
    // screen on front
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.45,0.95,0.1), new THREE.MeshStandardMaterial({color:0x2A345C, flatShading:true, roughness:.5}));
    frame.position.set(0, 0.72, 0.76); g.add(frame);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.2,0.68), new THREE.MeshBasicMaterial({color:0xF0D9CF}));
    screen.position.set(0, 0.72, 0.82); g.add(screen);
    // little reels sign
    addFlag(g, -1.1, 1.5, -0.2);
    g.userData.screen = screen;
    return g;
  }

  function makeLighthouse(parentGroup) {
    const g = new THREE.Group();
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.45,0.7,2.8,12), new THREE.MeshStandardMaterial({color:0xF2EEE8, flatShading:true, roughness:.9}));
    tower.position.y = 1.4; g.add(tower);
    // stripes
    for (let i=0;i<3;i++){
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.47 - i*0.03, 0.56 - i*0.03, 0.28, 12), new THREE.MeshStandardMaterial({color:0xD86A4A, flatShading:true}));
      stripe.position.y = 0.75 + i*0.8; g.add(stripe);
    }
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.62,0.55,10), new THREE.MeshStandardMaterial({color:0x2A345C, flatShading:true}));
    cap.position.y = 3.05; g.add(cap);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16,8,8), new THREE.MeshBasicMaterial({color:0xFFF4C2}));
    lamp.position.y = 2.6; g.add(lamp);
    // beam
    const beamGeo = new THREE.ConeGeometry(2.2, 6.5, 20, 1, true);
    beamGeo.translate(0, -3.25, 0);
    beamGeo.rotateX(-Math.PI/2);
    const beamMat = new THREE.MeshBasicMaterial({color:0xFFF6C9, transparent:true, opacity:0.12, side:THREE.DoubleSide, depthWrite:false});
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = 2.6;
    g.add(beam);
    g.userData.beam = beam;
    parentGroup.userData.beam = beam;
    return g;
  }

  function makePier() {
    const g = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.6,0.16,1.6), new THREE.MeshStandardMaterial({color:0xB79774, flatShading:true, roughness:1}));
    deck.position.set(0.4,0.5,0); g.add(deck);
    for (let x=-1.1;x<=1.9;x+=0.75){
      for (let z=-0.55; z<=0.55; z+=1.1){
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,1.0,6), new THREE.MeshStandardMaterial({color:0x8B6F59, flatShading:true}));
        post.position.set(x,0.0,z); g.add(post);
      }
    }
    // small sign
    addSign(g, "CONTACT");
    g.position.y = 0.05;
    return g;
  }

  function addFlag(g, x,y,z) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025,0.025,1.2,6), new THREE.MeshStandardMaterial({color:0xD8D2C8, flatShading:true}));
    pole.position.set(x,y,z); g.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.55,0.32), new THREE.MeshStandardMaterial({color:0xE0582B, side:THREE.DoubleSide, flatShading:true}));
    flag.position.set(x+0.28,y+0.35,z); flag.rotation.y = 0.2; g.add(flag);
  }

  function addSign(g, text) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.03,0.9,6), new THREE.MeshStandardMaterial({color:0x8B6F59, flatShading:true}));
    pole.position.set(-1.4,0.85,1.1); g.add(pole);
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.0,0.36,0.06), new THREE.MeshStandardMaterial({color:0xF2EEE8, flatShading:true}));
    board.position.set(-1.4,1.32,1.1); g.add(board);
    // texture text
    const c = document.createElement("canvas"); c.width = 256; c.height = 96;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#F2EEE8"; ctx.fillRect(0,0,256,96);
    ctx.strokeStyle = "#14204F"; ctx.lineWidth = 6; ctx.strokeRect(6,6,244,84);
    ctx.fillStyle = "#14204F"; ctx.font = "bold 34px sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.fillText(text, 128, 50);
    const tex = new THREE.CanvasTexture(c);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.92,0.3), new THREE.MeshBasicMaterial({map:tex, transparent:true}));
    label.position.set(-1.4,1.32,1.14); g.add(label);
  }

  function buildBoat() {
    boat = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.35, 2.2),
      new THREE.MeshStandardMaterial({ color: 0xF2EEE8, flatShading: true, roughness: 0.8 })
    );
    hull.position.y = 0.28;
    // taper bow by scaling a second mesh
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.1, 4), new THREE.MeshStandardMaterial({ color: 0xF2EEE8, flatShading: true, roughness: 0.8 }));
    bow.rotation.x = Math.PI/2;
    bow.rotation.y = Math.PI/4;
    bow.position.set(0, 0.28, -1.35);
    bow.scale.set(1, 0.55, 1);
    boat.add(bow);
    boat.add(hull);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.08, 2.25), new THREE.MeshStandardMaterial({ color: 0xD86A4A, flatShading: true }));
    trim.position.y = 0.43; boat.add(trim);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04,0.05,2.0,6), new THREE.MeshStandardMaterial({ color: 0xD8D2C8, flatShading: true }));
    mast.position.set(0,1.25,-0.1); boat.add(mast);
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.0,1.3), new THREE.MeshStandardMaterial({ color: 0xFBF8F2, side: THREE.DoubleSide, flatShading: true }));
    sail.position.set(0.48,1.25,-0.05); sail.rotation.y = 0.1; boat.add(sail);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.35,0.2), new THREE.MeshStandardMaterial({ color: 0xE0582B, side: THREE.DoubleSide }));
    flag.position.set(0.18,2.2,-0.1); boat.add(flag);

    boat.position.copy(helm.pos);
    boat.position.y = 0.15;
    scene.add(boat);

    // wake
    const wakeGeo = new THREE.RingGeometry(0.3, 0.7, 20, 1, 0, Math.PI);
    wakeGeo.rotateX(-Math.PI/2);
    wakeGeo.rotateY(Math.PI/2);
    const wakeMat = new THREE.MeshBasicMaterial({ color: 0xF5FBFD, transparent: true, opacity: 0.45, side: THREE.DoubleSide });
    boatWake = new THREE.Mesh(wakeGeo, wakeMat);
    boatWake.position.set(0, 0.02, 1.1);
    boatWake.visible = false;
    boat.add(boatWake);
  }

  function buildLabels() {
    labelsGroup = document.createElement("div");
    labelsGroup.className = "sea-labels";
    labelsGroup.style.cssText = "position:fixed;inset:0;z-index:5;pointer-events:none;overflow:hidden;";
    document.body.appendChild(labelsGroup);

    islandMeshes.forEach((isl) => {
      const el = document.createElement("button");
      el.className = "sea-label";
      el.type = "button";
      el.dataset.labelFor = isl.id;
      el.style.cssText = "position:absolute;transform:translate(-50%,-50%);pointer-events:auto;font-family:'DM Mono',monospace;font-size:9px;letter-spacing:.14em;text-transform:uppercase;color:#14204F;background:rgba(251,250,247,.9);border:1px solid rgba(20,32,79,.25);padding:7px 10px;border-radius:3px;white-space:nowrap;box-shadow:2px 2px 0 rgba(20,32,79,.06);cursor:pointer;opacity:0;transition:opacity .25s ease,transform .2s ease;";
      const def = DATA?.stops?.find(s => s.id === isl.id);
      el.textContent = def?.label || isl.id;
      el.addEventListener("click", (e) => {
        e.preventDefault();
        if (state.mode === "helm") {
          sailToIsland(isl.id);
        } else {
          goToStop(isl.id, true);
        }
      });
      labelsGroup.appendChild(el);
      isl.labelEl = el;
    });
  }

  function updateLabels() {
    if (!sceneReady || !labelsGroup) return;
    const show = state.mode === "chart" || state.mode === "helm" || (state.mode === "tour" && window.innerWidth > 900);
    islandMeshes.forEach((isl) => {
      const el = isl.labelEl; if (!el) return;
      const v = isl.pos.clone();
      v.y = 3.2;
      v.project(camera);
      const onScreen = v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2;
      const x = (v.x * 0.5 + 0.5) * window.innerWidth;
      const y = (-v.y * 0.5 + 0.5) * window.innerHeight;
      el.style.left = x + "px";
      el.style.top = y + "px";
      const active = state.activeStop === isl.id;
      const near = (state.mode === "helm") && helm.pos.distanceTo(isl.pos) < (isl.radius + 12);
      const dim = (state.mode === "chart" || state.mode === "helm") && !active && !near;
      el.style.opacity = (show && onScreen) ? (active ? "1" : (dim ? "0.42" : "0.78")) : "0";
      el.style.background = active ? "#14204F" : "rgba(251,250,247,.9)";
      el.style.color = active ? "#F4F5F6" : "#14204F";
      el.style.pointerEvents = (show && onScreen) ? "auto" : "none";
    });
  }

  function getIsland(id) { return islandMeshes.find(i => i.id === id); }

  function setSceneMode(mode) {
    if (!sceneReady) return;
    if (mode === "chart") {
      cam.posGoal.set(0, 78, 42);
      cam.targetGoal.set(0, 0, 4);
      cam.fovGoal = 52;
      helm.active = false;
    } else if (mode === "helm") {
      helm.active = true;
      // place camera behind boat
      syncHelmCameraGoal();
      cam.fovGoal = 55;
    } else if (mode === "list") {
      cam.posGoal.set(0, 86, 50);
      cam.targetGoal.set(0, 0, 6);
      cam.fovGoal = 54;
      helm.active = false;
    } else { // tour
      helm.active = false;
      cam.fovGoal = 48;
      focusSceneOnStop(state.activeStop || "home");
    }
  }

  function focusSceneOnStop(id) {
    if (!sceneReady) return;
    const isl = getIsland(id);
    if (!isl) {
      cam.posGoal.set(0, 28, 42);
      cam.targetGoal.set(0,0,0);
      helm.posGoal.set(0, 0, 34);
      return;
    }
    const p = isl.pos;
    // Offset camera so island appears slightly left/center; card overlays right
    const isWide = window.innerWidth > 900;
    const offsetX = isWide ? -7 : 0;
    const offsetZ = isWide ? 18 : 20;
    const height = isWide ? 13 : 16;
    cam.targetGoal.set(p.x + offsetX * 0.2, 0.8, p.z);
    cam.posGoal.set(p.x + offsetX, height, p.z + offsetZ);
    cam.fovGoal = isWide ? 46 : 52;

    // move boat near the island (idle) unless helming
    if (!helm.active) {
      const angle = Math.atan2( (p.z + offsetZ) - p.z, (p.x + offsetX) - p.x );
      const bx = p.x + Math.cos(angle + 1.8) * (isl.radius + 4.5);
      const bz = p.z + Math.sin(angle + 1.8) * (isl.radius + 4.5);
      helm.posGoal.set(bx, 0, bz);
      helm.heading = Math.atan2(p.x - bx, p.z - bz) + Math.PI; // face generally toward island
    }
  }

  function syncHelmCameraGoal() {
    const behind = new THREE.Vector3(Math.sin(helm.heading), 0, Math.cos(helm.heading)).multiplyScalar(14);
    cam.posGoal.copy(helm.pos).add(behind).add(new THREE.Vector3(0, 9, 0));
    cam.targetGoal.copy(helm.pos).add(new THREE.Vector3(0, 0.8, 0));
  }

  function sailToIsland(id) {
    const isl = getIsland(id);
    if (!isl) return;
    helm.targetStopId = id;
    state.helmTarget = id;
  }

  function hideHelmLand() {
    helmLand?.classList.remove("is-visible");
    helmLand && (helmLand.hidden = true);
  }

  function showHelmLand(id) {
    if (!helmLand) return;
    const isl = getIsland(id);
    const def = DATA?.stops?.find(s => s.id === id);
    helmLand.hidden = false;
    helmLand.textContent = "Step ashore \u2014 " + (def?.label || id);
    helmLand.classList.add("is-visible");
    helmLand.onclick = () => { goToStop(id, true); };
  }

  function nearestIsland(maxDist = 9) {
    let best = null, bestD = maxDist;
    islandMeshes.forEach((isl) => {
      const d = helm.pos.distanceTo(isl.pos);
      const threshold = isl.radius + 5.5;
      if (d < threshold && d < bestD) { best = isl; bestD = d; }
    });
    return best;
  }

  /* ---------- INPUT / HELM CONTROLS ---------- */
  const keys = new Set();
  window.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (document.activeElement?.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || document.activeElement?.isContentEditable) return;
    keys.add(e.key.toLowerCase());
    if (state.mode === "helm") {
      if (["arrowup","arrowdown","arrowleft","arrowright","w","a","s","d","shift"].includes(e.key.toLowerCase())) e.preventDefault();
    }
    if (e.key === "Escape") { if (state.menuOpen) openMenu(false); }
  });
  window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));

  function handleHelmKeys(dt) {
    if (!helm.active) return;
    const fast = keys.has("shift") ? 1.8 : 1;
    const turnSpeed = 1.8 * dt;
    if (keys.has("arrowleft") || keys.has("a")) helm.heading += turnSpeed;
    if (keys.has("arrowright") || keys.has("d")) helm.heading -= turnSpeed;
    let accel = 0;
    if (keys.has("arrowup") || keys.has("w")) accel = 5.5 * fast;
    if (keys.has("arrowdown") || keys.has("s")) accel = -2.5;
    if (accel !== 0) {
      helm.speed = clamp(helm.speed + accel * dt, -2, 8 * fast);
    } else {
      // natural drag
      helm.speed *= Math.pow(0.35, dt);
      if (Math.abs(helm.speed) < 0.02) helm.speed = 0;
    }
  }

  // drag steering
  let dragState = null;
  function onPointerDown(e) {
    if (state.mode !== "helm") return;
    if (e.target.closest("button,a,input,textarea,select,.dock,.mast,.chart-menu,.project-dialog,.image-zoom,.catalog-zoom")) return;
    dragState = { x: e.clientX, y: e.clientY, heading0: helm.heading, active: true };
    canvas?.setPointerCapture?.(e.pointerId);
  }
  function onPointerMove(e) {
    if (!dragState?.active || state.mode !== "helm") return;
    const dx = e.clientX - dragState.x;
    helm.heading = dragState.heading0 - dx * 0.008;
  }
  function onPointerUp() { dragState = null; }

  window.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);

  // click island in chart mode (raycast)
  function onCanvasClick(e) {
    if (!sceneReady) return;
    // ignore if clicking over UI
    if (e.target.closest("button,a,input,textarea,select,.dock,.mast,.chart-menu,.stop__card,.sea-label")) return;
    const rect = canvas.getBoundingClientRect();
    pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(islandsGroup.children, true);
    if (hits.length) {
      let g = hits[0].object;
      let id = null;
      while (g) { if (g.userData?.id) { id = g.userData.id; break; } g = g.parent; }
      if (id) {
        if (state.mode === "helm") sailToIsland(id);
        else goToStop(id, true);
      }
    }
  }
  window.addEventListener("click", onCanvasClick);

  /* ---------- SCENE ANIMATION ---------- */
  function updateBoat(dt, t) {
    if (!boat) return;
    if (helm.active) {
      handleHelmKeys(dt);

      // auto-sail toward target
      if (helm.targetStopId) {
        const isl = getIsland(helm.targetStopId);
        if (isl) {
          const dx = isl.pos.x - helm.pos.x;
          const dz = isl.pos.z - helm.pos.z;
          const dist = Math.sqrt(dx*dx+dz*dz);
          const desired = Math.atan2(dx, dz);
          // shortest angle
          let diff = desired - helm.heading;
          while (diff > Math.PI) diff -= Math.PI*2;
          while (diff < -Math.PI) diff += Math.PI*2;
          helm.heading += clamp(diff, -1.5*dt, 1.5*dt);
          const targetSpeed = dist > isl.radius + 6 ? 5.5 : dist > isl.radius + 3 ? 2.0 : 0;
          helm.speed = damp(helm.speed, targetSpeed, 2.5, dt);
          if (dist < isl.radius + 4.5) {
            helm.speed *= Math.pow(0.1, dt);
            helm.targetStopId = null;
            state.helmTarget = null;
          }
        }
      }

      // move
      const forward = new THREE.Vector3(Math.sin(helm.heading), 0, Math.cos(helm.heading));
      helm.pos.addScaledVector(forward, helm.speed * dt);
      // bounds
      helm.pos.x = clamp(helm.pos.x, -75, 75);
      helm.pos.z = clamp(helm.pos.z, -60, 75);
      syncHelmCameraGoal();

      // nearest island prompt
      const near = nearestIsland();
      if (near && Math.abs(helm.speed) < 3.5) showHelmLand(near.id);
      else hideHelmLand();
    } else {
      // drift to target position when tour/chart mode focuses an island
      helm.pos.x = damp(helm.pos.x, helm.posGoal.x, 1.8, dt);
      helm.pos.z = damp(helm.pos.z, helm.posGoal.z, 1.8, dt);
      helm.speed = damp(helm.speed, 0, 2.5, dt);
    }

    // apply to mesh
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
    if (!sceneReady) return;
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
      // sway trees
      isl.group.traverse((obj) => {
        if (obj.userData?.swayAmp) {
          obj.rotation.z = Math.sin(t * 1.1 + obj.userData.sway) * obj.userData.swayAmp;
          obj.rotation.x = Math.cos(t * 0.8 + obj.userData.sway) * obj.userData.swayAmp * 0.5;
        }
      });
      // lighthouse beam
      if (isl.group.userData.beam) {
        isl.group.userData.beam.rotation.y = t * 0.35;
      }
    });
  }

  function loop(ts) {
    rafId = requestAnimationFrame(loop);
    if (!sceneReady) return;
    const t = ts * 0.001;
    const dt = Math.min(0.05, lastT ? (t - lastT) : 0.016);
    lastT = t;
    state.clock = t;

    if (state.mode !== "list" || !prefersReduced.matches) {
      animateOcean(t);
      animateIslands(t);
    }
    updateBoat(dt, t);
    updateCamera(dt);
    updateLabels();
    updateCompass();

    renderer.render(scene, camera);
  }

  function updateCompass() {
    if (!compassNeedle) return;
    // needle points toward "north" (-z) relative to camera
    const dx = cam.target.x - cam.pos.x;
    const dz = cam.target.z - cam.pos.z;
    const camAngle = Math.atan2(dx, dz); // 0 = looking +z
    const deg = (-camAngle * 180 / Math.PI);
    compassNeedle.style.transform = "rotate(" + deg + "deg)";
  }

  function onResize() {
    if (!sceneReady) return;
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // re-apply focus for responsive offset
    if (state.mode === "tour") focusSceneOnStop(state.activeStop);
    if (state.mode === "chart") setSceneMode("chart");
  }
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(onResize, 120);
  });

  // pause rendering when tab hidden
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { if (rafId) cancelAnimationFrame(rafId); rafId = 0; }
    else if (sceneReady && !rafId) { lastT = 0; rafId = requestAnimationFrame(loop); }
  });

  /* ---------- HASH / DEEP LINKS ---------- */
  const HASH_MAP = {
    "#video-work": "cinema",
    "#work": "cinema",
    "#design": "design",
    "#catalog": "catalog",
    "#results": "results",
    "#experience": "experience",
    "#contact": "contact",
    "#about": "home",
    "#top": "home",
    "#cinema": "cinema",
    "#shorts": "shorts",
    "#cinematic": "cinematic",
  };

  function handleHash(hash) {
    if (!hash) return false;
    const mapped = HASH_MAP[hash];
    if (mapped) {
      setTimeout(() => goToStop(mapped, false), 60);
      return true;
    }
    // direct element id
    const el = document.querySelector(hash);
    if (el && el.classList.contains("stop")) {
      const id = el.dataset.stop || el.id;
      setTimeout(() => goToStop(id, false), 60);
      return true;
    }
    if (hash === "#credits") {
      setTimeout(() => setMode("list"), 60);
      return true;
    }
    return false;
  }

  window.addEventListener("hashchange", () => handleHash(window.location.hash));

  /* ---------- EXPOSE ---------- */
  window.openProject = openProject;
  window.openZoom = openZoom;

  /* ---------- BOOT ---------- */
  function boot() {
    if (state.ready) return;
    state.ready = true;
    buildMenu();
    initReveal();
    initCounters();
    initCatalog();
    initContactForm();
    observeStops();
    updateHud();
    initScene();

    // initial mode
    body.classList.add("mode-tour");
    if (!state.webgl || prefersReduced.matches) {
      setMode("list", { keepScroll: true });
      body.classList.add("webgl-off");
    } else {
      setMode("tour", { keepScroll: true });
    }

    // deep link
    if (window.location.hash) {
      handleHash(window.location.hash);
    } else {
      setActiveStop("home");
    }

    // If reduced motion, prefer list-like readability but keep scene static
    if (prefersReduced.matches) {
      // keep tour mode, but scene/counters/reveals already respect reduced
    }
  }

  // Start
  if (prefersReduced.matches) {
    // skip loader
    loader?.classList.add("is-done");
    boot();
    // static readable mode for reduced motion
    setMode("list", { keepScroll: true });
    body.classList.add("webgl-off");
  } else {
    runLoader();
  }

})();










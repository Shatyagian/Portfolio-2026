(() => {
  "use strict";

  const DATA = window.STUDIO_DATA;
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(pointer: fine)");
  const body = document.body;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const escapeHtml = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const pad2 = (n) => String(n).padStart(2, "0");

  if (!DATA) { document.documentElement.classList.add("no-js"); }

  /* ================= LOADER ================= */
  const loader = $("#loader");
  const loaderCount = $("#loader-count");
  const loaderFill = $("#loader-fill");
  let loaderDone = false;

  function finishLoader() {
    if (loaderDone) return;
    loaderDone = true;
    loader?.classList.add("is-done");
    body.classList.remove("loading");
    if (loaderCount) loaderCount.textContent = "100";
    if (loaderFill) loaderFill.style.transform = "scaleX(1)";
  }

  function runLoader() {
    if (!loader) return;
    let navType = "";
    try { navType = (performance.getEntriesByType("navigation")[0] || {}).type || ""; } catch {}
    if (prefersReduced.matches || navType === "back_forward") { finishLoader(); return; }
    body.classList.add("loading");
    let p = 0;
    const stepUp = navType === "reload" ? 22 : 9;
    const tick = () => {
      p += stepUp + Math.random() * 9;
      if (p >= 100) { p = 100; }
      if (loaderCount) loaderCount.textContent = String(Math.round(p)).padStart(3, "0");
      if (loaderFill) loaderFill.style.transform = `scaleX(${p / 100})`;
      if (p < 100) setTimeout(tick, 85);
      else setTimeout(finishLoader, 220);
    };
    tick();
    setTimeout(finishLoader, 3500); // failsafe
  }

  /* ================= BUILD FROM DATA ================= */
  function buildClients() {
    const names = (DATA?.clients || []).map((c) => `<span>${escapeHtml(c.name)}</span>`).join("");
    const track = $("#logos-track");
    if (track) track.innerHTML = names + names;
    const menuClients = $("#menu-clients");
    if (menuClients) menuClients.innerHTML = (DATA?.clients || []).map((c) => `<span>${escapeHtml(c.name)}</span>`).join("");
    const footerClients = $("#footer-clients");
    if (footerClients) footerClients.innerHTML = (DATA?.clients || []).map((c) => `<span>${escapeHtml(c.name)}</span>`).join("");
  }

  function buildServices() {
    const host = $("#services-list");
    if (!host) return;
    host.innerHTML = (DATA?.services || []).map((s, i) => `${escapeHtml(s)}<sup>${pad2(i + 1)}</sup>`).join("/");
  }

  function buildProcess() {
    const host = $("#process-list");
    if (!host) return;
    host.innerHTML = (DATA?.process || []).map((p, i) => `
      <li><span class="process__num">${pad2(i + 1)}</span><h4>${escapeHtml(p.title)}</h4><p>${escapeHtml(p.text)}</p></li>`).join("");
  }

  function buildExperience() {
    const host = $("#experience-list");
    if (host) {
      host.innerHTML = (DATA?.experience || []).map((x) => `
        <div class="exp-row">
          <span><b>${escapeHtml(x.role)}</b><span class="muted">${escapeHtml(x.place)}</span></span>
          <span class="right">${escapeHtml(x.year)}<br>${escapeHtml(x.note || "")}</span>
        </div>`).join("");
    }
    const tools = $("#tools-list");
    if (tools) tools.innerHTML = (DATA?.tools || []).map((t) => `<span>${escapeHtml(t)}</span>`).join("");
    const certs = $("#certs-list");
    if (certs) {
      certs.innerHTML = (DATA?.certs || []).map((c) => `
        <button class="cert-thumb" type="button" data-zoom="${escapeHtml(c.src)}" data-zoom-alt="${escapeHtml(c.alt)}">
          <img src="${escapeHtml(c.src)}" alt="${escapeHtml(c.alt)}" loading="lazy" decoding="async">
          <span>${escapeHtml(c.label)} · ${escapeHtml(String(c.year))}</span>
        </button>`).join("");
    }
  }

  function metricHtml(m) {
    const formatted = Number(m.value).toLocaleString("en-US");
    return `<div class="metric"><strong data-count="${m.value}" data-count-format="${escapeHtml(m.format || "")}">${formatted}</strong><span>${escapeHtml(m.label)}${m.note ? ` <em>${escapeHtml(m.note)}</em>` : ""}</span></div>`;
  }

  function buildMetrics() {
    const grid = $("#metrics-grid");
    if (grid) grid.innerHTML = (DATA?.metrics || []).map(metricHtml).join("");
    const src = $("#metrics-source");
    if (src) src.textContent = DATA?.metricsSource || "";
  }

  const ARROW = `<svg viewBox="0 0 35 12" aria-hidden="true"><path d="M1 6h30M27 1.5L33.5 6 27 10.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  function buildWork() {
    const grid = $("#work-grid");
    if (!grid || !DATA?.projects) return;
    // Row rhythm mirroring the reference: feature/normal and large/normal pairs.
    const SIZES = ["is-feature", "", "", "is-large", "is-large", "", "", "is-large", "is-feature", ""];
    const cardHtml = (p, i) => `
      <button class="work-card ${SIZES[i] || ""} rv" type="button" data-ratio="${escapeHtml(p.ratio || "landscape")}" data-case="${escapeHtml(p.slug)}" aria-label="View case: ${escapeHtml(p.title)}">
        <span class="work-card__media"><img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.alt || p.title)}" loading="lazy" decoding="async"></span>
        <span class="work-card__caption">
          <span class="work-card__title">${escapeHtml(p.title)}</span>
          <span class="work-card__line">${escapeHtml(p.oneliner)}</span>
          <span class="work-card__arrow" aria-hidden="true">${ARROW}</span>
        </span>
      </button>`;
    let html = "";
    for (let i = 0; i < DATA.projects.length; i += 2) {
      html += `<div class="work-row">${cardHtml(DATA.projects[i], i)}${DATA.projects[i + 1] ? cardHtml(DATA.projects[i + 1], i + 1) : ""}</div>`;
    }
    grid.innerHTML = html;
  }

  function buildStudio() {
    const grid = $("#studio-grid");
    if (!grid || !DATA?.studioGallery) return;
    const slots = 4;
    grid.innerHTML = Array.from({ length: slots }, (_, s) => {
      const imgs = DATA.studioGallery.filter((_, i) => i % slots === s);
      return `<figure class="studio-slot is-cycling">${imgs.map((im, i) => `<img src="${escapeHtml(im.src)}" alt="${escapeHtml(im.caption || "Studio")}" class="${i === 0 ? "is-active" : ""}" loading="lazy" decoding="async">`).join("")}<figcaption>${escapeHtml(imgs[0]?.caption || "Studio")}</figcaption></figure>`;
    }).join("");
  }

  /* ================= NAV + MENU ================= */
  const nav = $("#nav");
  const burger = $("#menu-toggle");
  const menu = $("#menu");
  let menuOpen = false;
  let lastFocus = null;

  function setMenu(open) {
    menuOpen = !!open;
    burger?.setAttribute("aria-expanded", String(menuOpen));
    burger?.setAttribute("aria-label", menuOpen ? "Close menu" : "Open menu");
    menu?.setAttribute("aria-hidden", String(!menuOpen));
    body.classList.toggle("menu-open", menuOpen);
    if (menuOpen) {
      lastFocus = document.activeElement;
      menu?.querySelector(".menu__item a")?.focus({ preventScroll: true });
    } else if (lastFocus?.focus) {
      lastFocus.focus({ preventScroll: true });
    }
  }
  burger?.addEventListener("click", () => setMenu(!menuOpen));
  menu?.addEventListener("click", (e) => {
    if (e.target.closest(".menu__item a")) setMenu(false);
  });

  /* ================= SCROLL: NAV SWAP + HIDE + SCRUB ================= */
  const heroFrame = $("#hero-frame");
  const heroFrameImg = $("#hero-frame-img");
  const heroMedia = $("#hero-media");
  const heroBgMark = $("#hero-bg-mark");
  const orbA = $("#orb-a");
  const orbB = $("#orb-b");
  const scrollArrow = $("#scroll-arrow");
  let ticking = false;
  let lastY = window.scrollY;

  function scrub() {
    const y = window.scrollY;
    const vh = window.innerHeight;
    nav?.classList.toggle("is-scrolled", y > vh * 0.55);
    // Hide nav on scroll down, show on scroll up (never while menu/case open).
    if (!menuOpen && !body.classList.contains("case-open")) {
      if (y > 160 && y > lastY + 4) nav?.classList.add("is-hidden");
      else if (y < lastY - 2) nav?.classList.remove("is-hidden");
    } else {
      nav?.classList.remove("is-hidden");
    }
    lastY = y;
    scrollArrow?.classList.toggle("is-hidden", y > vh * 0.9);

    if (prefersReduced.matches || window.innerWidth < 768) return;

    // Hero media: frame clip + image zoom scrubbed over the sticky section.
    if (heroMedia && heroFrame) {
      const rect = heroMedia.getBoundingClientRect();
      const total = Math.max(1, rect.height - vh);
      const p = clamp(-rect.top / total, 0, 1);
      const insetY = (12 * (1 - p)).toFixed(2);
      heroFrame.style.clipPath = `inset(${insetY}% 9.0625%)`;
      if (heroFrameImg) {
        const s = lerp(1.12, 1.02, p);
        heroFrameImg.style.transform = `scale(${s.toFixed(4)}) translateY(${((p - 0.5) * -3).toFixed(2)}%)`;
      }
    }
    // Background mark + orbs drift with scroll.
    if (heroBgMark) {
      const p = clamp(y / (vh * 1.2), 0, 1);
      heroBgMark.style.transform = `translateY(${(p * 90).toFixed(1)}px)`;
    }
    if (orbA) orbA.style.transform = `translateY(${(y * 0.12).toFixed(1)}px)`;
    if (orbB) orbB.style.transform = `translateY(${(-y * 0.09).toFixed(1)}px)`;

    // Work image parallax (only cards near the viewport).
    $$(".work-card__media").forEach((media) => {
      const r = media.getBoundingClientRect();
      if (r.bottom < -160 || r.top > vh + 160) return;
      const img = media.querySelector("img");
      if (!img) return;
      const centerOffset = (r.top + r.height / 2 - vh / 2) / vh; // -0.5..0.5ish
      const ty = clamp(centerOffset * -26, -16, 16);
      img.style.transform = `translateY(${ty.toFixed(1)}px) scale(1.1)`;
    });
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; scrub(); });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);

  /* ================= WORDMARK STRETCH ================= */
  function initWordmark() {
    const wm = $("#wordmark");
    if (!wm || prefersReduced.matches || !finePointer.matches) return;
    const letters = $$("span", wm).filter((el) => !el.classList.contains("wm-space"));
    // Flex items: widening a letter's box pushes its neighbours because the
    // row uses justify-content: space-between (mirrors the reference stretch).
    const state = letters.map(() => ({ wght: 780, tw: 780, w: 0, twd: 0, nat: 0 }));
    let raf = 0;
    let lastTs = 0;
    let hovering = false;

    function measure() {
      letters.forEach((el, i) => {
        el.style.width = "";
        el.style.fontVariationSettings = `"wght" 780`;
      });
      letters.forEach((el, i) => {
        state[i].nat = el.offsetWidth || 0;
        state[i].w = state[i].nat;
        state[i].twd = state[i].nat;
      });
    }

    function loop(ts) {
      const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
      lastTs = ts;
      let moving = false;
      letters.forEach((el, i) => {
        const st = state[i];
        const k = 1 - Math.exp(-11 * dt);
        st.wght = lerp(st.wght, st.tw, k);
        st.w = lerp(st.w, st.twd, k);
        if (Math.abs(st.wght - st.tw) > 0.6 || Math.abs(st.w - st.twd) > 0.4) moving = true;
        el.style.fontVariationSettings = `"wght" ${Math.round(st.wght)}`;
        if (st.nat) el.style.width = st.w.toFixed(1) + "px";
      });
      if (hovering || moving) { raf = requestAnimationFrame(loop); }
      else { raf = 0; lastTs = 0; }
    }
    function kick() { if (!raf) { lastTs = 0; raf = requestAnimationFrame(loop); } }

    wm.addEventListener("pointerenter", () => { if (!state[0].nat) measure(); });
    wm.addEventListener("pointermove", (e) => {
      hovering = true;
      const rects = letters.map((el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; });
      letters.forEach((el, i) => {
        const dx = rects[i] - e.clientX;
        const f = Math.exp(-((dx / 210) ** 2));
        state[i].tw = 540 + f * 360;
        if (state[i].nat) state[i].twd = state[i].nat * (0.9 + f * 0.5);
      });
      kick();
    });
    wm.addEventListener("pointerleave", () => {
      hovering = false;
      state.forEach((st) => { st.tw = 780; st.twd = st.nat; });
      kick();
    });
    window.addEventListener("resize", () => { measure(); }, { passive: true });
    letters.forEach((el) => { el.style.fontVariationSettings = `"wght" 780`; });
    if (document.fonts?.ready) document.fonts.ready.then(() => measure()).catch(() => {});
  }

  /* ================= REVEAL + COUNTERS ================= */
  function initReveal() {
    // Wrap section titles so they rise from behind an overflow mask.
    $$(".section-title.rv").forEach((title) => {
      if (title.querySelector(".rv-line")) return;
      const span = document.createElement("span");
      span.className = "rv-line";
      span.textContent = title.textContent.trim();
      title.textContent = "";
      title.appendChild(span);
    });
    const els = $$(".rv");
    if (prefersReduced.matches || !("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("in"));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { threshold: 0.1, rootMargin: "0px 0px -6% 0px" });
    els.forEach((el) => io.observe(el));
  }

  function initCounters(scope = document) {
    const format = (n, fmt) => fmt === "comma" ? n.toLocaleString("en-US") : String(n);
    $$("[data-count]", scope).forEach((el) => {
      if (el.dataset.countBound) return;
      const target = Number(el.dataset.count || "0");
      if (!target) return;
      el.dataset.countBound = "1";
      const setVal = (v) => { el.textContent = format(Math.round(v), el.dataset.countFormat); };
      if (prefersReduced.matches || !("IntersectionObserver" in window)) { setVal(target); return; }
      let done = false;
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting || done) return;
          done = true; io.unobserve(el);
          const start = performance.now(), dur = 1300;
          const step = (now) => {
            const t = Math.min(1, (now - start) / dur);
            setVal(target * (1 - Math.pow(1 - t, 3)));
            if (t < 1) requestAnimationFrame(step); else setVal(target);
          };
          requestAnimationFrame(step);
        });
      }, { threshold: 0.25 });
      io.observe(el);
    });
  }

  /* ================= STUDIO CYCLER ================= */
  function startCycler() {
    if (prefersReduced.matches) return;
    const slots = $$(".studio-slot");
    if (!slots.length) return;
    let round = 0;
    setInterval(() => {
      if (document.hidden) return;
      round++;
      slots.forEach((slot, slotIdx) => {
        const imgs = $$("img", slot);
        if (!imgs.length) return;
        const activeIdx = ((round + slotIdx) % imgs.length);
        imgs.forEach((im, i) => im.classList.toggle("is-active", i === activeIdx));
        const cap = $("figcaption", slot);
        if (cap && imgs[activeIdx]) cap.textContent = imgs[activeIdx].alt || "";
      });
    }, 2800);
  }

  /* ================= CURSOR PILL ================= */
  function initCursor() {
    const pill = $("#cursor-pill");
    if (!pill || !finePointer.matches || prefersReduced.matches) return;
    window.addEventListener("pointermove", (e) => {
      const card = e.target.closest?.(".work-card");
      if (card) {
        pill.classList.add("is-view");
        pill.style.left = e.clientX + "px";
        pill.style.top = e.clientY + "px";
      } else {
        pill.classList.remove("is-view");
      }
    }, { passive: true });
  }

  /* ================= VIDEO DIALOG ================= */
  const VIDEO_PROJECTS = {
    teaser: { meta: "Featured · Conference teaser", title: "Teaser Presimposium", description: "A featured teaser for a dental-industry conference, built to carry the event’s energy in a short, watchable cut.", videos: ["https://bae6uxmcmapaqoni.public.blob.vercel-storage.com/video/teaser.mp4"] },
    teaserAbout1: { meta: "Conference teaser · Cut 01", title: "Teaser Presimposium / 01", description: "A short conference teaser cut shaped for fast attention and a clear event message.", videos: ["https://bae6uxmcmapaqoni.public.blob.vercel-storage.com/video/teaser-about-1.mp4"] },
    teaserAbout2: { meta: "Conference teaser · Cut 02", title: "Teaser Presimposium / 02", description: "A second teaser cut with a different pacing and opening beat.", videos: ["https://bae6uxmcmapaqoni.public.blob.vercel-storage.com/video/teaser-about-2.mp4"] },
    teaser2: { meta: "Cinematic teaser", title: "Teaser Presimposium 2", description: "A slower, moodier teaser built around atmosphere, pacing, and room energy.", videos: ["https://bae6uxmcmapaqoni.public.blob.vercel-storage.com/video/teaser2.mp4"] },
    recap1: { meta: "Event recap · Short-form", title: "Video Recap 01", description: "A short-form recap cut from event footage, built for quick viewing on social.", videos: ["https://bae6uxmcmapaqoni.public.blob.vercel-storage.com/video/recap-1.mp4"] },
    recap2: { meta: "Event recap · Short-form", title: "Video Recap 02", description: "A punchy recap edit focused on crowd energy and key moments.", videos: ["https://bae6uxmcmapaqoni.public.blob.vercel-storage.com/video/recap-2.mp4"] },
    recap3: { meta: "Event recap · Short-form", title: "Video Recap 03", description: "A fast recap built to hold attention through tight cuts and rhythm.", videos: ["https://bae6uxmcmapaqoni.public.blob.vercel-storage.com/video/recap-3.mp4"] },
    vid5: { meta: "AI promo · Short-form", title: "AI Promotion Video 01", description: "A short AI-assisted promo cut for social distribution.", videos: ["https://bae6uxmcmapaqoni.public.blob.vercel-storage.com/video/video-05.mp4"] },
    vid6: { meta: "AI promo · Short-form", title: "AI Promotion Video 02", description: "A short AI-assisted promo cut with a different hook and pacing.", videos: ["https://bae6uxmcmapaqoni.public.blob.vercel-storage.com/video/video-06.mp4"] },
    vid7: { meta: "AI promo · Short-form", title: "AI Promotion Video 03", description: "A short AI-assisted promo cut designed for scroll-stopping impact.", videos: ["https://bae6uxmcmapaqoni.public.blob.vercel-storage.com/video/video-07.mp4"] },
  };

  const dialog = $("#project-dialog");
  let dialogReturn = null;
  function openProject(key, opener) {
    const project = VIDEO_PROJECTS[key];
    if (!project || !dialog) return;
    dialogReturn = opener || document.activeElement;
    $("#dialog-meta").textContent = project.meta;
    $("#dialog-title").textContent = project.title;
    $("#dialog-description").textContent = project.description;
    const gallery = $("#dialog-gallery");
    gallery.innerHTML = "";
    project.videos.forEach((src) => {
      const figure = document.createElement("figure");
      figure.className = "dialog-video";
      const video = document.createElement("video");
      video.controls = true;
      video.playsInline = true;
      video.preload = "metadata";
      video.src = src;
      figure.appendChild(video);
      gallery.appendChild(figure);
    });
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    body.classList.add("modal-open");
  }
  function closeProject() {
    if (!dialog) return;
    dialog.querySelectorAll("video").forEach((v) => { try { v.pause(); } catch {} });
    if (dialog.open) dialog.close();
  }
  dialog?.querySelector("[data-dialog-close]")?.addEventListener("click", closeProject);
  dialog?.addEventListener("click", (e) => { if (e.target === dialog) closeProject(); });
  dialog?.addEventListener("close", () => {
    body.classList.remove("modal-open");
    dialog.querySelectorAll("video").forEach((v) => { try { v.pause(); v.removeAttribute("src"); v.load(); } catch {} });
    if (dialogReturn?.focus) dialogReturn.focus({ preventScroll: true });
  });

  /* ================= IMAGE ZOOM ================= */
  const zoom = $("#image-zoom");
  let zoomReturn = null;
  function openZoom(src, alt, opener) {
    if (!zoom) return;
    zoomReturn = opener || document.activeElement;
    const img = $("#image-zoom-img");
    img.src = src; img.alt = alt || "";
    $("#image-zoom-title").textContent = alt || "Preview";
    if (typeof zoom.showModal === "function") zoom.showModal();
    else zoom.setAttribute("open", "");
    body.classList.add("modal-open");
  }
  function closeZoom() { if (zoom?.open) zoom.close(); }
  zoom?.querySelector("[data-zoom-close]")?.addEventListener("click", closeZoom);
  zoom?.addEventListener("click", (e) => { if (e.target === zoom) closeZoom(); });
  zoom?.addEventListener("close", () => {
    body.classList.remove("modal-open");
    const img = $("#image-zoom-img"); if (img) img.src = "";
    if (zoomReturn?.focus) zoomReturn.focus({ preventScroll: true });
  });

  /* ================= CATALOG FLIPBOOK ================= */
  const catalogBook = $("[data-catalog-book]");
  const catalogStatus = $("[data-catalog-status]");
  const catalogDots = $("[data-catalog-dots]");
  const catalogZoom = $("#catalog-zoom");
  const CATALOG_TOTAL = 12;
  let pageFlip = null;
  let catalogIndex = 0;
  let catalogBuilt = false;
  let catalogFlipReady = false;

  const catalogPageSrc = (n) => "assets/catalog/page-" + String(n).padStart(2, "0") + ".webp";
  function catalogLabel(index) {
    const s = index * 2 + 1, e = Math.min(s + 1, CATALOG_TOTAL);
    return s === e ? "Page " + s + " of " + CATALOG_TOTAL : "Pages " + s + "–" + e + " of " + CATALOG_TOTAL;
  }
  function setCatalogStatus() {
    if (catalogStatus) catalogStatus.textContent = catalogLabel(catalogIndex);
    $$(".catalog-dot", catalogDots || document).forEach((d, i) => d.classList.toggle("is-active", i === catalogIndex));
  }
  function updateCatalogZoom() {
    const img = $("[data-catalog-zoom-image]");
    if (!img) return;
    img.src = catalogPageSrc(catalogIndex * 2 + 1);
    img.alt = "Maklon catalog " + catalogLabel(catalogIndex).toLowerCase();
    const label = $("[data-catalog-zoom-label]");
    if (label) label.textContent = catalogLabel(catalogIndex);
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
    const w = catalogBook.parentElement?.clientWidth || 0;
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
    pageFlip.on("flip", (e) => {
      // With showCover the flip index does not map cleanly to spreads, so
      // sync the status from the pages PageFlip actually has visible.
      const syncFromDom = () => {
        const visible = $$(".catalog-page", catalogBook)
          .filter((p) => p.style.display !== "none")
          .map((p) => {
            const src = p.querySelector("img")?.getAttribute("src") || "";
            const m = src.match(/page-(\d+)\.webp/);
            return m ? Number(m[1]) : null;
          })
          .filter((n) => Number.isFinite(n));
        if (visible.length) {
          const first = Math.min(...visible), last = Math.max(...visible);
          catalogIndex = clamp(Math.floor((first - 1) / 2), 0, Math.ceil(CATALOG_TOTAL / 2) - 1);
          if (catalogStatus) catalogStatus.textContent = first === last ? `Page ${first} of ${CATALOG_TOTAL}` : `Pages ${first}–${last} of ${CATALOG_TOTAL}`;
          $$(".catalog-dot", catalogDots || document).forEach((d, i) => d.classList.toggle("is-active", i === catalogIndex));
          updateCatalogZoom();
        } else {
          catalogIndex = clamp(Math.floor((e.data || 0) / 2), 0, Math.ceil(CATALOG_TOTAL / 2) - 1);
          setCatalogStatus();
          updateCatalogZoom();
        }
      };
      requestAnimationFrame(() => requestAnimationFrame(syncFromDom));
      setTimeout(syncFromDom, 750);
    });
    catalogFlipReady = true;
    setCatalogStatus();
  }

  $("[data-catalog-prev]")?.addEventListener("click", () => {
    if (pageFlip) pageFlip.flipPrev();
    else { catalogIndex = Math.max(0, catalogIndex - 1); setCatalogStatus(); updateCatalogZoom(); }
  });
  $("[data-catalog-next]")?.addEventListener("click", () => {
    if (pageFlip) pageFlip.flipNext();
    else { catalogIndex = Math.min(Math.ceil(CATALOG_TOTAL / 2) - 1, catalogIndex + 1); setCatalogStatus(); updateCatalogZoom(); }
  });
  catalogBook?.addEventListener("click", (e) => {
    if (e.target.closest(".stf__corner") || e.target.closest(".catalog-arrow")) return;
    openCatalogZoom();
  });
  $("[data-catalog-zoom-close]")?.addEventListener("click", closeCatalogZoom);
  catalogZoom?.addEventListener("click", (e) => { if (e.target === catalogZoom) closeCatalogZoom(); });
  catalogZoom?.addEventListener("close", () => body.classList.remove("modal-open"));
  $("[data-catalog-zoom-prev]")?.addEventListener("click", () => {
    if (pageFlip) pageFlip.flipPrev();
    else { catalogIndex = Math.max(0, catalogIndex - 1); setCatalogStatus(); updateCatalogZoom(); }
  });
  $("[data-catalog-zoom-next]")?.addEventListener("click", () => {
    if (pageFlip) pageFlip.flipNext();
    else { catalogIndex = Math.min(Math.ceil(CATALOG_TOTAL / 2) - 1, catalogIndex + 1); setCatalogStatus(); updateCatalogZoom(); }
  });

  /* ================= CASE OVERLAY ================= */
  const caseEl = $("#case");
  const caseBody = $("#case-body");
  const caseCatalog = $("#case-catalog");
  const caseMore = $("#case-more");
  const caseCrumb = $("#case-crumb");
  let caseReturn = null;

  function projectBySlug(slug) { return (DATA?.projects || []).find((p) => p.slug === slug); }

  function caseHtml(p) {
    let html = `<ul class="case__tags">${(p.tags || []).map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul>`;
    html += `<h2 class="case__title" id="case-title">${escapeHtml(p.title)}</h2>`;
    html += `<p class="case__intro">${escapeHtml(p.oneliner)}. ${escapeHtml(p.body || "")}</p>`;
    if (p.image) html += `<img class="case__hero-img" src="${escapeHtml(p.image)}" alt="${escapeHtml(p.alt || p.title)}" loading="lazy">`;
    if (p.quote?.text) html += `<blockquote class="case__quote">“${escapeHtml(p.quote.text)}”</blockquote>`;
    if (p.videos?.length) {
      html += `<div class="case__videos">${p.videos.map((v) => `<button class="btn-outline" type="button" data-project="${escapeHtml(v.key)}"><span>${escapeHtml(v.label || "Play video")}</span><svg class="btn-arrow" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 5l12 7-12 7z" fill="currentColor"/></svg></button>`).join("")}</div>`;
    }
    if (p.gallery?.length) {
      html += `<div class="case__gallery">${p.gallery.map((g) => `<button class="case__thumb" type="button" data-zoom="${escapeHtml(g.src)}" data-zoom-alt="${escapeHtml(g.alt || "")}"><img src="${escapeHtml(g.src)}" alt="${escapeHtml(g.alt || "")}" loading="lazy" decoding="async"><span>${escapeHtml(g.alt || "Open image")}</span></button>`).join("")}</div>`;
    }
    if (p.metrics) {
      html += `<div class="metrics">${(DATA.metrics || []).map(metricHtml).join("")}</div><p class="results__src">${escapeHtml(DATA.metricsSource || "")}</p>`;
    }
    if (p.links?.length) {
      html += `<div class="case__links">${p.links.map((l) => `<a class="case__link" href="${escapeHtml(l.href)}" ${l.href.startsWith("http") ? 'target="_blank" rel="noopener"' : ""}><span>${escapeHtml(l.label)}</span><span>${escapeHtml(l.meta || "")} &#8599;</span></a>`).join("")}</div>`;
    }
    return html;
  }

  function moreHtml(currentSlug) {
    const projects = DATA?.projects || [];
    const idx = projects.findIndex((p) => p.slug === currentSlug);
    const next = [1, 2, 3].map((n) => projects[(idx + n) % projects.length]).filter(Boolean);
    return next.map((p) => `
      <button class="more-row" type="button" data-case="${escapeHtml(p.slug)}">
        <span><span class="more-title">${escapeHtml(p.title)}</span><br><span class="more-desc">${escapeHtml(p.oneliner)}</span></span>
        <span aria-hidden="true">${ARROW}</span>
      </button>`).join("") + `<a class="link-arrow" href="#work" data-close-case>View all work <span aria-hidden="true">&rarr;</span></a>`;
  }

  function openCase(slug, opener) {
    const p = projectBySlug(slug);
    if (!p || !caseEl) return;
    if (caseEl.hidden) caseReturn = opener || document.activeElement;
    if (caseCrumb) caseCrumb.textContent = "Work · " + p.title;
    caseBody.innerHTML = caseHtml(p);
    if (caseMore) caseMore.innerHTML = moreHtml(slug);
    if (caseCatalog) {
      caseCatalog.hidden = !p.catalog;
      if (p.catalog) requestAnimationFrame(ensurePageFlip);
    }
    caseEl.hidden = false;
    caseEl.scrollTop = 0;
    body.classList.add("case-open");
    initCounters(caseBody);
    $("#case-close")?.focus({ preventScroll: true });
  }

  function closeCase() {
    if (!caseEl || caseEl.hidden) return;
    caseEl.hidden = true;
    body.classList.remove("case-open");
    if (caseReturn?.focus) caseReturn.focus({ preventScroll: true });
    caseReturn = null;
  }
  $("#case-close")?.addEventListener("click", closeCase);

  /* ================= CONTACT FORM ================= */
  function initContactForm() {
    const form = $("#contact-form");
    if (!form) return;
    const status = form.querySelector("[data-form-status]");
    const submit = form.querySelector("button[type='submit']");
    const names = ["pagePath", "referrer", "landingPath", "utmSource", "utmMedium", "utmCampaign", "utmContent", "utmTerm", "deviceType", "language"];
    const fields = Object.fromEntries(names.map((n) => [n, form.querySelector(`[name='${n}']`)]));
    const fillMeta = () => {
      const params = new URLSearchParams(window.location.search);
      const device = window.matchMedia("(max-width: 767px)").matches ? "mobile" : window.matchMedia("(max-width: 1100px)").matches ? "tablet" : "desktop";
      const values = {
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
      names.forEach((n) => { if (fields[n]) fields[n].value = values[n]; });
    };
    fillMeta();
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      fillMeta();
      if (status) { status.textContent = "Mengirim pesan..."; status.className = "wf-form__status"; }
      if (submit) submit.disabled = true;
      try {
        const payload = Object.fromEntries(new FormData(form).entries());
        payload.consentFollowUp = form.querySelector("[name='consentFollowUp']")?.checked || false;
        payload.consentPortfolio = form.querySelector("[name='consentPortfolio']")?.checked || false;
        const res = await fetch(form.action, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
        const result = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(result.error || "Gagal mengirim pesan.");
        form.reset();
        fillMeta();
        if (status) { status.textContent = "Pesan berhasil dikirim. Terima kasih — saya akan hubungi balik bila ada email yang diisi."; status.className = "wf-form__status is-success"; }
      } catch (err) {
        if (status) { status.textContent = err.message || "Terjadi kesalahan."; status.className = "wf-form__status is-error"; }
      } finally {
        if (submit) submit.disabled = false;
      }
    });
  }

  /* ================= GLOBAL CLICKS / KEYS ================= */
  document.addEventListener("click", (e) => {
    const proj = e.target.closest("[data-project]");
    if (proj) { e.preventDefault(); openProject(proj.dataset.project, proj); return; }
    const zoomBtn = e.target.closest("[data-zoom]");
    if (zoomBtn) { e.preventDefault(); openZoom(zoomBtn.dataset.zoom, zoomBtn.dataset.zoomAlt || "", zoomBtn); return; }
    const closeLink = e.target.closest("[data-close-case]");
    if (closeLink) { closeCase(); return; }
    const caseBtn = e.target.closest("[data-case]");
    if (caseBtn) { e.preventDefault(); openCase(caseBtn.dataset.case, caseBtn); return; }
  });

  window.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!caseEl?.hidden) { closeCase(); return; }
    if (menuOpen) setMenu(false);
  });

  window.openProject = openProject;
  window.openZoom = openZoom;

  /* ================= TEASER DUO: autoplay when visible ================= */
  const duoAutoplay = [...document.querySelectorAll("[data-autoplay-when-visible]")];
  if (duoAutoplay.length && "IntersectionObserver" in window && !prefersReduced.matches) {
    const pausedByUser = new WeakSet();
    duoAutoplay.forEach((video) => {
      video.addEventListener("pause", () => { if (!video.ended) pausedByUser.add(video); });
      video.addEventListener("play", () => pausedByUser.delete(video));
    });
    const duoObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const video = entry.target;
        if (entry.isIntersecting) {
          if (!pausedByUser.has(video)) video.play().catch(() => {});
        } else {
          video.pause();
        }
      });
    }, { threshold: 0.35 });
    duoAutoplay.forEach((video) => duoObserver.observe(video));
  }

  /* ================= BOOT ================= */
  buildClients();
  buildServices();
  buildProcess();
  buildExperience();
  buildMetrics();
  buildWork();
  buildStudio();
  initReveal();
  initCounters();
  initContactForm();
  initWordmark();
  initCursor();
  startCycler();
  onScroll();
  runLoader();
})();

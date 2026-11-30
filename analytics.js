(function () {
  "use strict";

  /*
   * fetchLater polyfill (Chrome/Edge 135+ mendukung native).
   * Menjaga pengiriman analytics tetap andal saat tab ditutup tanpa memakai
   * unload/image beacon yang merusak bfcache.
   */
  globalThis.fetchLater ??= function fetchLater(url, init = {}) {
    let timeoutHandle;
    let activated = false;

    function sendNow() {
      if (!(init.signal && init.signal.aborted)) {
        if (
          "keepalive" in Request.prototype ||
          init.method !== "POST" ||
          init.headers
        ) {
          fetch(url, Object.assign({}, init, { keepalive: true }));
          activated = true;
        } else {
          activated = navigator.sendBeacon(url, init.body);
        }
      }
      destroy();
    }

    function destroy() {
      document.removeEventListener("visibilitychange", sendNow);
      clearTimeout(timeoutHandle);
    }

    if (document.visibilityState === "hidden") {
      queueMicrotask(sendNow);
    } else {
      document.addEventListener("visibilitychange", sendNow);
      if (typeof init.activateAfter === "number" && init.activateAfter >= 0) {
        timeoutHandle = setTimeout(sendNow, init.activateAfter);
      }
    }

    if (init.signal) {
      init.signal.addEventListener("abort", destroy);
    }

    return {
      get activated() {
        return activated;
      }
    };
  };

  var ENDPOINT = "/api/track";
  var CONTACT_ENDPOINT = "/api/contact";
  var BATCH_WINDOW = 5000;
  var MAX_QUEUE_SIZE = 60;

  var queue = [];
  var controller = null;
  var scheduled = null;

  function randomId() {
    if (globalThis.crypto && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return "v" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }

  function getId(key, create, useSessionStorage) {
    var store = null;
    try {
      store = useSessionStorage ? sessionStorage : localStorage;
      var existing = store.getItem(key);
      if (existing) return existing;
    } catch (_) {}

    var fresh = create();
    try {
      if (store) store.setItem(key, fresh);
    } catch (_) {}
    return fresh;
  }

  var visitorId = getId("sg_vid", randomId, false);
  var sessionId = getId("sg_sid", function () {
    return "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }, true);

  var hiddenVid = document.querySelector("[data-analytics-vid]");
  var hiddenSession = document.querySelector("[data-analytics-session]");
  if (hiddenVid) hiddenVid.value = visitorId;
  if (hiddenSession) hiddenSession.value = sessionId;

  var params = new URLSearchParams(window.location.search);
  var context = {
    device: window.matchMedia("(max-width: 760px)").matches ? "Mobile" : "Desktop",
    browser: "",
    os: "",
    screen: String(window.screen.width || "") + "x" + String(window.screen.height || ""),
    language: navigator.language || ""
  };

  function schedule() {
    if (controller) controller.abort();
    controller = new AbortController();

    try {
      scheduled = fetchLater(ENDPOINT, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ events: queue.slice() }),
        signal: controller.signal,
        activateAfter: BATCH_WINDOW
      });
    } catch (_) {
      scheduled = null;
    }
  }

  function track(payload) {
    if (scheduled && scheduled.activated) {
      scheduled = null;
      controller = null;
      queue.length = 0;
    }
    if (queue.length > MAX_QUEUE_SIZE) queue.length = 0;

    queue.push(
      Object.assign(
        {
          vid: visitorId,
          session: sessionId,
          path: window.location.pathname,
          ts: Date.now()
        },
        payload
      )
    );

    schedule();
  }

  function pageview() {
    track({
      type: "pageview",
      title: document.title,
      referrer: document.referrer || "",
      utm: {
        source: params.get("utm_source") || "",
        medium: params.get("utm_medium") || "",
        campaign: params.get("utm_campaign") || ""
      },
      context: context
    });
  }

  function cleanLabel(value, max) {
    return String(value || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, max || 100);
  }

  function clickInfo(target) {
    var explicit = target.getAttribute("data-track");
    var label =
      target.getAttribute("data-track-label") ||
      target.getAttribute("aria-label") ||
      cleanLabel(target.textContent, 100) ||
      target.getAttribute("href") ||
      "";

    if (explicit) return { name: explicit, label: cleanLabel(label, 120) };
    if (target.hasAttribute("data-project")) {
      return {
        name: "project_open",
        label: cleanLabel(target.getAttribute("data-project"), 80)
      };
    }
    if (target.closest(".primary-nav")) return { name: "nav_click", label: cleanLabel(label) };
    if (target.closest(".wf-nav__socials")) {
      return { name: "social_click", label: cleanLabel(label, 80) };
    }
    if (target.closest(".wf-contact__grid")) {
      return { name: "contact_link_click", label: cleanLabel(label, 80) };
    }
    if (target.matches(".wf-contact__email, .wf-nav__mail")) {
      return { name: "email_click", label: cleanLabel(label, 80) };
    }
    if (target.hasAttribute("data-catalog-cover")) {
      return { name: "catalog_open", label: "catalog cover" };
    }
    if (target.hasAttribute("data-reel-next") || target.hasAttribute("data-reel-prev") || target.hasAttribute("data-reel-dot")) {
      return { name: "reel_navigate", label: cleanLabel(label, 80) };
    }
    if (target.hasAttribute("data-teaser-next") || target.hasAttribute("data-teaser-prev")) {
      return { name: "teaser_navigate", label: cleanLabel(label, 80) };
    }
    if (target.hasAttribute("data-catalog-zoom-open") || target.hasAttribute("data-catalog-zoom")) {
      return { name: "catalog_zoom", label: cleanLabel(label, 80) };
    }
    if (target.tagName === "A" && /\.(pdf|docx?)$/i.test(target.getAttribute("href") || "")) {
      return { name: "document_open", label: cleanLabel(label, 80) };
    }
    if (target.tagName === "A" && target.target === "_blank") {
      return { name: "external_click", label: cleanLabel(label, 80) };
    }
    if (target.tagName === "BUTTON") return { name: "button_click", label: cleanLabel(label, 80) };
    if (target.tagName === "A") return { name: "link_click", label: cleanLabel(label, 80) };
    return { name: "click", label: cleanLabel(label, 80) };
  }

  document.addEventListener(
    "click",
    function (event) {
      var target = event.target;
      if (!(target instanceof Element)) return;
      var interactive = target.closest("a[href], button, [data-track], [role='button']");
      if (!interactive) return;
      if (interactive.closest("[data-analytics-form]")) return;

      var info = clickInfo(interactive);
      if (!info.name) return;

      track({
        type: "event",
        name: info.name,
        label: info.label,
        context: context
      });
    },
    { passive: true }
  );

  function setStatus(element, message, isError) {
    if (!element) return;
    element.textContent = message;
    element.dataset.state = isError ? "error" : "ok";
  }

  function initContactForm() {
    var form = document.querySelector("[data-analytics-form]");
    if (!form) return;

    var status = document.getElementById("contact-status");
    var button = form.querySelector("[data-contact-submit]");
    var consent = form.querySelector("[name='consent']");
    var nameInput = form.querySelector("[name='name']");
    var emailInput = form.querySelector("[name='email']");
    var consentHint = document.getElementById("consent-hint");

    function syncConsent() {
      var granted = Boolean(consent && consent.checked);
      [nameInput, emailInput].forEach(function (input) {
        if (!input) return;
        if (granted) input.setAttribute("required", "");
        else input.removeAttribute("required");
      });
      if (consentHint) {
        consentHint.textContent = granted
          ? "Nama dan email ikut tersimpan di dashboard privat."
          : "Tanpa centangan, pesan tetap tersimpan tanpa nama dan email.";
      }
    }

    if (consent) consent.addEventListener("change", syncConsent);
    syncConsent();

    var queryStatus = params.get("contact");
    if (queryStatus === "sent") setStatus(status, "Pesan tersimpan. Terima kasih.", false);
    if (queryStatus === "error") setStatus(status, "Pesan gagal disimpan. Coba lagi.", true);

    form.addEventListener("submit", async function (event) {
      event.preventDefault();

      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      var fields = new FormData(form);
      var payload = {
        name: String(fields.get("name") || ""),
        email: String(fields.get("email") || ""),
        message: String(fields.get("message") || ""),
        consent: fields.has("consent"),
        website: String(fields.get("website") || ""),
        vid: visitorId,
        session: sessionId,
        path: window.location.pathname
      };

      if (button) button.disabled = true;
      setStatus(status, "Menyimpan pesan…", false);
      if (status) status.dataset.state = "pending";

      try {
        var response = await fetch(CONTACT_ENDPOINT, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload)
        });
        var result = await response.json().catch(function () {
          return {};
        });

        if (!response.ok) throw new Error(result.error || "Gagal menyimpan pesan.");

        setStatus(
          status,
          payload.consent
            ? "Pesan tersimpan. Nama kamu ikut tercatat di dashboard privat."
            : "Pesan tersimpan sebagai kunjungan anonim.",
          false
        );
        form.reset();
        syncConsent();
        if (button) button.disabled = false;
      } catch (error) {
        setStatus(status, error.message || "Pesan gagal disimpan. Coba lagi.", true);
        if (button) button.disabled = false;
      }
    });
  }

  pageview();
  initContactForm();
})();

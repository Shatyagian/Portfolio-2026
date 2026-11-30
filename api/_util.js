export const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store"
};

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders }
  });
}

export function empty(status = 204) {
  return new Response(null, {
    status,
    headers: { "cache-control": "no-store" }
  });
}

export async function readJson(request, maxBytes = 24576) {
  const type = request.headers.get("content-type") || "";
  if (!type.includes("application/json")) return null;

  const buffer = await request.arrayBuffer();
  if (buffer.byteLength > maxBytes) return null;

  try {
    return JSON.parse(new TextDecoder().decode(buffer));
  } catch {
    return null;
  }
}

export function text(value, max = 160) {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

export function identifier(value, fallback = "") {
  const valueText = text(value, 80);
  return /^[A-Za-z0-9_-]{8,80}$/.test(valueText) ? valueText : fallback;
}

export function eventName(value) {
  const valueText = text(value, 64);
  return /^[a-z0-9_.-]{1,64}$/.test(valueText) ? valueText : "";
}

export function pathname(value) {
  const valueText = text(value, 240);
  if (!valueText.startsWith("/")) return "/";
  return valueText.split("?")[0] || "/";
}

export function boolean(value) {
  return value === true || value === "1" || value === "true" || value === "yes" || value === "on";
}

export function parseUserAgent(header = "") {
  const ua = String(header || "");
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Chrome\//.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : "Other";

  const os = /Windows NT/.test(ua)
    ? "Windows"
    : /Android/.test(ua)
      ? "Android"
      : /iPhone|iPad|iPod/.test(ua)
        ? "iOS"
        : /Mac OS X/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "Other";

  const device = /iPad|Tablet/.test(ua)
    ? "Tablet"
    : /Mobi|Android|iPhone|iPod/.test(ua)
      ? "Mobile"
      : "Desktop";

  return { browser, os, device };
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i += 1) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

export function requireAdmin(request) {
  // Lokal (node server biasa) boleh diakses tanpa prompt.
  // Di Vercel, middleware + pengecekan ini memaksa Basic Auth.
  const deployed = Boolean(process.env.VERCEL) || process.env.NODE_ENV === "production";
  if (!deployed) return true;

  const user = process.env.ADMIN_USER;
  const pass = process.env.ADMIN_PASS;
  if (!user || !pass) return false;

  const header = request.headers.get("authorization") || "";
  if (!header.startsWith("Basic ")) return false;

  let decoded = "";
  try {
    decoded = atob(header.slice(6));
  } catch {
    return false;
  }

  const split = decoded.indexOf(":");
  if (split < 0) return false;

  return safeEqual(decoded.slice(0, split), user) && safeEqual(decoded.slice(split + 1), pass);
}

export function unauthorized() {
  return json({ error: "Unauthorized" }, 401, {
    "www-authenticate": 'Basic realm="Shatya Gian Analytics", charset="UTF-8"'
  });
}

export function notConfigured() {
  return json(
    { error: "Admin belum dikonfigurasi. Set ADMIN_USER dan ADMIN_PASS di Vercel." },
    503
  );
}

export function allowedRange(value) {
  const number = Number(value);
  return [7, 30, 90].includes(number) ? number : 30;
}

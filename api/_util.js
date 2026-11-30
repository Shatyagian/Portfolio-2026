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

export function requestUrl(request, fallback = "http://localhost") {
  const raw = request && request.url;
  if (!raw) return new URL(fallback);
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) return new URL(raw);

  const host = header(request, "host") || "localhost";
  const protocol = header(request, "x-forwarded-proto") || "https";
  return new URL(raw, `${protocol}://${host}`);
}

export function header(request, name) {
  const headers = request && request.headers;
  if (!headers) return "";

  if (typeof headers.get === "function") return headers.get(name) || "";

  const key = String(name).toLowerCase();
  const value =
    headers[key] ??
    headers[String(name)] ??
    headers[key.replace(/-/g, "")];

  return Array.isArray(value)
    ? value[0] == null ? "" : String(value[0])
    : value == null ? "" : String(value);
}

export async function readBytes(request, maxBytes = 24576) {
  if (typeof request.arrayBuffer === "function") {
    const buffer = await request.arrayBuffer();
    return buffer.byteLength > maxBytes ? null : new Uint8Array(buffer);
  }

  if (typeof request[Symbol.asyncIterator] === "function") {
    const chunks = [];
    let total = 0;

    for await (const chunk of request) {
      const bytes =
        chunk instanceof Uint8Array
          ? chunk
          : typeof chunk === "string"
            ? new TextEncoder().encode(chunk)
            : new Uint8Array(chunk.buffer || chunk, chunk.byteOffset || 0, chunk.byteLength);

      total += bytes.byteLength;
      if (total > maxBytes) return null;
      chunks.push(bytes);
    }

    const merged = new Uint8Array(total);
    let offset = 0;
    for (const bytes of chunks) {
      merged.set(bytes, offset);
      offset += bytes.byteLength;
    }
    return merged;
  }

  const raw = request && request.rawBody;
  if (typeof raw === "string") {
    const bytes = new TextEncoder().encode(raw);
    return bytes.byteLength > maxBytes ? null : bytes;
  }
  if (raw instanceof Uint8Array) {
    return raw.byteLength > maxBytes ? null : raw;
  }

  return new Uint8Array();
}

export async function readJson(request, maxBytes = 24576) {
  const type = header(request, "content-type");
  if (!type.includes("application/json")) return null;

  const bytes = await readBytes(request, maxBytes);
  if (!bytes) return null;

  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

export async function readFormFields(request, maxBytes = 24576) {
  if (typeof request.formData === "function") {
    try {
      const form = await request.formData();
      return Object.fromEntries(form.entries());
    } catch {
      // Fall through to the manual parsers below.
    }
  }

  const bytes = await readBytes(request, maxBytes);
  if (!bytes) return {};

  const type = header(request, "content-type");
  const body = new TextDecoder().decode(bytes);

  if (type.includes("application/x-www-form-urlencoded")) {
    return Object.fromEntries(new URLSearchParams(body).entries());
  }

  if (type.includes("multipart/form-data")) {
    const match = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(type);
    const boundary = match && (match[1] || match[2] || "").trim();
    if (!boundary) return {};

    const fields = {};
    body.split(`--${boundary}`).forEach((part) => {
      const clean = part.replace(/^\r?\n/, "").replace(/\r?\n$/, "");
      const split = clean.indexOf("\r\n\r\n");
      if (split < 0) return;

      const head = clean.slice(0, split);
      const value = clean.slice(split + 4);
      const name = /name="([^"]+)"/i.exec(head);
      if (name && !head.includes("filename=")) fields[name[1]] = value;
    });
    return fields;
  }

  return {};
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

  const auth = header(request, "authorization");
  if (!auth.startsWith("Basic ")) return false;

  let decoded = "";
  try {
    decoded = atob(auth.slice(6));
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

import { insertContact } from "./_store.js";
import {
  boolean,
  empty,
  identifier,
  json,
  pathname,
  readJson,
  text
} from "./_util.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function contactPayload(fields) {
  const consent = boolean(fields.consent);
  const name = consent ? text(fields.name, 80) : "";
  const email = consent ? text(fields.email, 120) : "";
  const message = text(fields.message, 2000);

  if (consent && name.length < 2) return { error: "Nama minimal 2 karakter saat izin diberikan." };
  if (consent && !EMAIL_RE.test(email)) return { error: "Alamat email tidak valid saat izin diberikan." };
  if (message.length < 10) return { error: "Pesan minimal 10 karakter." };

  return {
    vid: identifier(fields.vid),
    session: identifier(fields.session, identifier(fields.vid)),
    path: pathname(fields.path),
    country: "",
    name,
    email,
    message,
    consent,
    ts: Date.now()
  };
}

export default async function handler(request) {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, 405, { allow: "POST" });
  }

  const type = request.headers.get("content-type") || "";

  let fields;
  let wantsJson = true;

  if (type.includes("application/json")) {
    fields = (await readJson(request)) || {};
  } else if (type.includes("application/x-www-form-urlencoded") || type.includes("multipart/form-data")) {
    const form = await request.formData();
    fields = Object.fromEntries(form.entries());
    wantsJson = false;
  } else {
    return json({ error: "Unsupported content type" }, 415);
  }

  // Honeypot: ramah untuk pengguna, tidak ramah untuk bot.
  if (text(fields.website, 120)) return wantsJson ? empty() : redirect("sent");

  const validation = contactPayload(fields);
  if (validation.error) {
    return wantsJson
      ? json({ error: validation.error }, 422)
      : redirect("error");
  }

  const payload = validation;
  payload.country = text(request.headers.get("x-vercel-ip-country"), 8).toUpperCase();

  if (!payload.vid) {
    return wantsJson
      ? json({ error: "Sesi tidak valid. Muat ulang halaman." }, 422)
      : redirect("error");
  }

  try {
    await insertContact(payload);
    return wantsJson ? json({ ok: true }) : redirect("sent");
  } catch (error) {
    console.error("contact error", error);
    return wantsJson
      ? json({ error: "Pesan gagal disimpan. Coba lagi." }, 500)
      : redirect("error");
  }
}

function redirect(status) {
  return new Response(null, {
    status: 303,
    headers: { location: `/?contact=${status}#contact`, "cache-control": "no-store" }
  });
}

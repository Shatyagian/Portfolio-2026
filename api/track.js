import { insertEvents, insertVisit } from "./_store.js";
import {
  empty,
  eventName,
  header,
  identifier,
  json,
  parseUserAgent,
  pathname,
  readJson,
  text
} from "./_util.js";

const MAX_EVENTS = 60;

function normalize(context) {
  return context && typeof context === "object" ? context : {};
}

export async function POST(request) {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, 405, { allow: "POST" });
  }

  const body = await readJson(request);
  if (!body) return json({ error: "Invalid JSON" }, 400);

  const rawEvents = Array.isArray(body.events)
    ? body.events
    : Array.isArray(body)
      ? body
      : [body];

  if (!rawEvents.length || rawEvents.length > MAX_EVENTS) {
    return json({ error: "Event batch kosong atau terlalu besar" }, 400);
  }

  const country = text(header(request, "x-vercel-ip-country"), 8).toUpperCase();
  const ua = parseUserAgent(header(request, "user-agent"));
  const visits = [];
  const events = [];

  for (const raw of rawEvents) {
    if (!raw || typeof raw !== "object") continue;

    const vid = identifier(raw.vid);
    if (!vid) continue;

    const session = identifier(raw.session, vid);
    const path = pathname(raw.path);
    const ts = Number.isFinite(Number(raw.ts)) ? Number(raw.ts) : Date.now();
    const ctx = normalize(raw.context);
    const device = text(ctx.device, 24) || ua.device;
    const browser = text(ctx.browser, 24) || ua.browser;
    const os = text(ctx.os, 24) || ua.os;
    const screen = text(ctx.screen, 24);
    const language = text(ctx.language, 16);

    if (raw.type === "pageview") {
      const utm = normalize(raw.utm);
      visits.push({
        vid,
        session,
        path,
        title: text(raw.title, 160),
        referrer: text(raw.referrer, 240),
        utmSource: text(utm.source, 80),
        utmMedium: text(utm.medium, 80),
        utmCampaign: text(utm.campaign, 120),
        device,
        browser,
        os,
        screen,
        language,
        country,
        ts
      });
      continue;
    }

    if (raw.type === "event") {
      const name = eventName(raw.name);
      if (!name) continue;

      const props = normalize(raw.props);
      const safeProps = {};
      Object.keys(props).slice(0, 8).forEach((key) => {
        const cleanKey = key.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32);
        if (cleanKey) safeProps[cleanKey] = text(String(props[key]), 80);
      });

      events.push({
        vid,
        session,
        name,
        label: text(raw.label, 120),
        path,
        props: safeProps,
        ts
      });
    }
  }

  if (!visits.length && !events.length) return empty();

  try {
    await Promise.all([visits.length ? insertVisit(visits[0]) : null, insertEvents(events)].filter(Boolean));
    // Simpan pageview tambahan bila satu batch berisi lebih dari satu halaman.
    for (const visit of visits.slice(1)) await insertVisit(visit);
    return empty();
  } catch (error) {
    console.error("track error", error);
    return json({ error: "Gagal menyimpan analytics" }, 500);
  }
}

export default POST;

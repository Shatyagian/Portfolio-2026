import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const DATA_FILE = path.join(os.tmpdir(), "opencode", "analytics-dev.json");

let sqlPromise;
let schemaPromise;

function usePostgres() {
  return Boolean(process.env.DATABASE_URL);
}

async function getSql() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL belum diset");
  if (!sqlPromise) {
    sqlPromise = import("@neondatabase/serverless").then(({ neon }) =>
      neon(process.env.DATABASE_URL)
    );
  }
  return sqlPromise;
}

export async function ensureSchema() {
  if (!usePostgres()) return;
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const sql = await getSql();

      await sql`
        CREATE TABLE IF NOT EXISTS sg_visits (
          id BIGSERIAL PRIMARY KEY,
          vid TEXT NOT NULL,
          session_id TEXT NOT NULL,
          path TEXT NOT NULL,
          title TEXT,
          referrer TEXT,
          utm_source TEXT,
          utm_medium TEXT,
          utm_campaign TEXT,
          device TEXT,
          browser TEXT,
          os TEXT,
          screen TEXT,
          language TEXT,
          country TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS sg_events (
          id BIGSERIAL PRIMARY KEY,
          vid TEXT NOT NULL,
          session_id TEXT NOT NULL,
          name TEXT NOT NULL,
          label TEXT,
          path TEXT NOT NULL,
          props JSONB NOT NULL DEFAULT '{}'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS sg_contacts (
          id BIGSERIAL PRIMARY KEY,
          vid TEXT NOT NULL,
          session_id TEXT NOT NULL,
          name TEXT,
          email TEXT,
          message TEXT,
          consent BOOLEAN NOT NULL DEFAULT false,
          consent_at TIMESTAMPTZ,
          path TEXT NOT NULL,
          country TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;

      await sql`CREATE INDEX IF NOT EXISTS sg_visits_created_idx ON sg_visits (created_at DESC)`;
      await sql`CREATE INDEX IF NOT EXISTS sg_visits_vid_idx ON sg_visits (vid)`;
      await sql`CREATE INDEX IF NOT EXISTS sg_events_created_idx ON sg_events (created_at DESC)`;
      await sql`CREATE INDEX IF NOT EXISTS sg_events_name_idx ON sg_events (name)`;
      await sql`CREATE INDEX IF NOT EXISTS sg_contacts_created_idx ON sg_contacts (created_at DESC)`;
    })().catch((error) => {
      schemaPromise = undefined;
      throw error;
    });
  }
  return schemaPromise;
}

/* ----------------------------- lokal (dev) ------------------------------- */

async function readLocal() {
  try {
    const raw = await readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return {
      visits: Array.isArray(parsed.visits) ? parsed.visits : [],
      events: Array.isArray(parsed.events) ? parsed.events : [],
      contacts: Array.isArray(parsed.contacts) ? parsed.contacts : []
    };
  } catch {
    return { visits: [], events: [], contacts: [] };
  }
}

let localLock = Promise.resolve();

async function withLocal(mutator) {
  const run = localLock.then(async () => {
    const data = await readLocal();
    const result = await mutator(data);
    await mkdir(path.dirname(DATA_FILE), { recursive: true });
    await writeFile(DATA_FILE, JSON.stringify(data), "utf8");
    return result;
  });
  localLock = run.catch(() => {});
  return run;
}

function iso(value) {
  const date = value ? new Date(value) : new Date();
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

/* --------------------------------- write --------------------------------- */

export async function insertVisit(record) {
  await ensureSchema();

  if (!usePostgres()) {
    return withLocal((data) => {
      data.visits.push({ id: data.visits.length + 1, ...record, created_at: iso(record.ts) });
    });
  }

  const sql = await getSql();
  await sql`
    INSERT INTO sg_visits
      (vid, session_id, path, title, referrer, utm_source, utm_medium, utm_campaign,
       device, browser, os, screen, language, country, created_at)
    VALUES
      (${record.vid}, ${record.session}, ${record.path}, ${record.title}, ${record.referrer},
       ${record.utmSource}, ${record.utmMedium}, ${record.utmCampaign}, ${record.device},
       ${record.browser}, ${record.os}, ${record.screen}, ${record.language}, ${record.country},
       ${iso(record.ts)})
  `;
}

export async function insertEvents(records) {
  if (!records.length) return;
  await ensureSchema();

  if (!usePostgres()) {
    return withLocal((data) => {
      records.forEach((record) => {
        data.events.push({ id: data.events.length + 1, ...record, created_at: iso(record.ts) });
      });
    });
  }

  const sql = await getSql();
  for (const record of records) {
    await sql`
      INSERT INTO sg_events
        (vid, session_id, name, label, path, props, created_at)
      VALUES
        (${record.vid}, ${record.session}, ${record.name}, ${record.label}, ${record.path},
         ${JSON.stringify(record.props || {})}::jsonb, ${iso(record.ts)})
    `;
  }
}

export async function insertContact(record) {
  await ensureSchema();

  if (!usePostgres()) {
    return withLocal((data) => {
      data.contacts.push({ id: data.contacts.length + 1, ...record, created_at: iso(record.ts) });
      data.events.push({
        id: data.events.length + 1,
        vid: record.vid,
        session: record.session,
        name: "contact_submit",
        label: record.consent ? "consent" : "anonymous",
        path: record.path,
        props: {},
        created_at: iso(record.ts)
      });
    });
  }

  const sql = await getSql();
  await sql`
    INSERT INTO sg_contacts
      (vid, session_id, name, email, message, consent, consent_at, path, country, created_at)
    VALUES
      (${record.vid}, ${record.session}, ${record.name}, ${record.email}, ${record.message},
       ${record.consent}, ${record.consent ? iso(record.ts) : null}, ${record.path},
       ${record.country}, ${iso(record.ts)})
  `;

  await sql`
    INSERT INTO sg_events
      (vid, session_id, name, label, path, props, created_at)
    VALUES
      (${record.vid}, ${record.session}, ${"contact_submit"},
       ${record.consent ? "consent" : "anonymous"}, ${record.path},
       ${"{}"}::jsonb, ${iso(record.ts)})
  `;
}

/* ---------------------------------- read --------------------------------- */

function countBy(items, pick, limit = 8) {
  const counts = new Map();
  items.forEach((item) => {
    const key = pick(item) || "(direct)";
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

function localStats(days) {
  return withLocal(async (data) => {
    const since = Date.now() - days * 86400000;
    const inRange = (item) => {
      const time = Date.parse(item.created_at);
      return Number.isFinite(time) && time >= since;
    };

    const visits = data.visits.filter(inRange);
    const events = data.events.filter(inRange);
    const contacts = data.contacts.filter(inRange);

    const dayKeys = [];
    for (let i = days - 1; i >= 0; i -= 1) {
      dayKeys.push(new Date(Date.now() - i * 86400000).toISOString().slice(0, 10));
    }

    const buckets = new Map(dayKeys.map((day) => [day, { day, visitors: 0, pageviews: 0, events: 0 }]));
    const visitorsPerDay = new Map(dayKeys.map((day) => [day, new Set()]));

    visits.forEach((visit) => {
      const day = visit.created_at.slice(0, 10);
      const bucket = buckets.get(day);
      if (!bucket) return;
      bucket.pageviews += 1;
      visitorsPerDay.get(day).add(visit.vid);
    });
    events.forEach((event) => {
      const bucket = buckets.get(event.created_at.slice(0, 10));
      if (bucket) bucket.events += 1;
    });
    visitorsPerDay.forEach((set, day) => {
      buckets.get(day).visitors = set.size;
    });

    return {
      generatedAt: new Date().toISOString(),
      range: days,
      totals: {
        visitors: new Set(visits.map((visit) => visit.vid)).size,
        pageviews: visits.length,
        events: events.length,
        contacts: contacts.filter((contact) => contact.consent).length
      },
      timeseries: [...buckets.values()],
      topPages: countBy(visits, (visit) => visit.path, 10),
      topEvents: countBy(events, (event) => event.name, 10),
      referrers: countBy(visits, (visit) => visit.referrer || "(direct)", 8),
      devices: countBy(visits, (visit) => visit.device, 6),
      browsers: countBy(visits, (visit) => visit.browser, 6),
      countries: countBy(visits, (visit) => visit.country || "Unknown", 8),
      contacts: contacts
        .filter((contact) => contact.consent)
        .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
        .slice(0, 20)
        .map((contact) => ({
          name: contact.name,
          email: contact.email,
          message: String(contact.message || "").slice(0, 180),
          createdAt: contact.created_at
        }))
    };
  });
}

async function postgresStats(days) {
  const sql = await getSql();
  const interval = `${days} days`;

  const [totalsRows, seriesRows, pageRows, eventRows, refRows, deviceRows, browserRows, countryRows, contactRows] =
    await Promise.all([
      sql`
        SELECT
          (SELECT count(DISTINCT vid) FROM sg_visits WHERE created_at >= now() - ${interval}::interval)::int AS visitors,
          (SELECT count(*) FROM sg_visits WHERE created_at >= now() - ${interval}::interval)::int AS pageviews,
          (SELECT count(*) FROM sg_events WHERE created_at >= now() - ${interval}::interval)::int AS events,
          (SELECT count(*) FROM sg_contacts WHERE consent = true AND created_at >= now() - ${interval}::interval)::int AS contacts
      `,
      sql`
        WITH grouped AS (
          SELECT
            to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day,
            vid,
            'visit' AS kind
          FROM sg_visits
          WHERE created_at >= now() - ${interval}::interval
          UNION ALL
          SELECT
            to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day,
            vid,
            'event' AS kind
          FROM sg_events
          WHERE created_at >= now() - ${interval}::interval
        )
        SELECT
          day,
          count(DISTINCT vid) FILTER (WHERE kind = 'visit')::int AS visitors,
          count(*) FILTER (WHERE kind = 'visit')::int AS pageviews,
          count(*) FILTER (WHERE kind = 'event')::int AS events
        FROM grouped
        GROUP BY day
        ORDER BY day
      `,
      sql`
        SELECT path AS label, count(*)::int AS count
        FROM sg_visits
        WHERE created_at >= now() - ${interval}::interval
        GROUP BY path
        ORDER BY count DESC
        LIMIT 10
      `,
      sql`
        SELECT name AS label, count(*)::int AS count
        FROM sg_events
        WHERE created_at >= now() - ${interval}::interval
        GROUP BY name
        ORDER BY count DESC
        LIMIT 10
      `,
      sql`
        SELECT COALESCE(NULLIF(referrer, ''), '(direct)') AS label, count(*)::int AS count
        FROM sg_visits
        WHERE created_at >= now() - ${interval}::interval
        GROUP BY label
        ORDER BY count DESC
        LIMIT 8
      `,
      sql`
        SELECT COALESCE(device, 'Other') AS label, count(*)::int AS count
        FROM sg_visits
        WHERE created_at >= now() - ${interval}::interval
        GROUP BY label
        ORDER BY count DESC
        LIMIT 6
      `,
      sql`
        SELECT COALESCE(browser, 'Other') AS label, count(*)::int AS count
        FROM sg_visits
        WHERE created_at >= now() - ${interval}::interval
        GROUP BY label
        ORDER BY count DESC
        LIMIT 6
      `,
      sql`
        SELECT COALESCE(country, 'Unknown') AS label, count(*)::int AS count
        FROM sg_visits
        WHERE created_at >= now() - ${interval}::interval
        GROUP BY label
        ORDER BY count DESC
        LIMIT 8
      `,
      sql`
        SELECT name, email, left(message, 180) AS message, created_at AS "createdAt"
        FROM sg_contacts
        WHERE consent = true AND created_at >= now() - ${interval}::interval
        ORDER BY created_at DESC
        LIMIT 20
      `
    ]);

  const totals = totalsRows[0] || { visitors: 0, pageviews: 0, events: 0, contacts: 0 };
  const seriesMap = new Map(seriesRows.map((row) => [row.day, row]));

  const series = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const day = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    const row = seriesMap.get(day);
    series.push({
      day,
      visitors: Number(row?.visitors || 0),
      pageviews: Number(row?.pageviews || 0),
      events: Number(row?.events || 0)
    });
  }

  return {
    generatedAt: new Date().toISOString(),
    range: days,
    totals: {
      visitors: Number(totals.visitors || 0),
      pageviews: Number(totals.pageviews || 0),
      events: Number(totals.events || 0),
      contacts: Number(totals.contacts || 0)
    },
    timeseries: series,
    topPages: pageRows,
    topEvents: eventRows,
    referrers: refRows,
    devices: deviceRows,
    browsers: browserRows,
    countries: countryRows,
    contacts: contactRows.map((row) => ({
      name: row.name,
      email: row.email,
      message: row.message,
      createdAt: row.createdAt
    }))
  };
}

export async function getStats(days) {
  await ensureSchema();
  return usePostgres() ? postgresStats(days) : localStats(days);
}

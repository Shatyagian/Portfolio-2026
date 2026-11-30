import { getStats } from "./_store.js";
import {
  allowedRange,
  json,
  notConfigured,
  requestUrl,
  requireAdmin,
  unauthorized
} from "./_util.js";

export async function GET(request) {
  if (request.method !== "GET") {
    return json({ error: "Method not allowed" }, 405, { allow: "GET" });
  }

  if (!requireAdmin(request)) {
    const missing = !process.env.ADMIN_USER || !process.env.ADMIN_PASS;
    return missing ? notConfigured() : unauthorized();
  }

  const url = requestUrl(request);
  const days = allowedRange(url.searchParams.get("range"));

  try {
    const data = await getStats(days);
    return json(data);
  } catch (error) {
    console.error("stats error", error);
    return json({ error: "Statistik belum tersedia. Cek koneksi database." }, 500);
  }
}

export default GET;

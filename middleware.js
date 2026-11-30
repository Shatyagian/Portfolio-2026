import { next } from "@vercel/functions";

export const config = {
  matcher: ["/admin", "/admin/:path*", "/api/stats"]
};

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i += 1) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

function authorized(header, user, pass) {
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

export default function middleware(request) {
  const user = process.env.ADMIN_USER;
  const pass = process.env.ADMIN_PASS;

  if (!user || !pass) {
    return new Response("Admin belum dikonfigurasi. Set ADMIN_USER dan ADMIN_PASS di Vercel.", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" }
    });
  }

  const header = request.headers.get("authorization") || "";
  if (!authorized(header, user, pass)) {
    return new Response("Autentikasi diperlukan.", {
      status: 401,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
        "www-authenticate": 'Basic realm="Shatya Gian Analytics", charset="UTF-8"'
      }
    });
  }

  return next();
}

const TARGET = "https://us-central1-eventorastudio-d6d95.cloudfunctions.net/submitWebsiteRequest";
const ALLOWED_ORIGINS = new Set(["https://eventorastudio.com", "https://www.eventorastudio.com"]);
const MAX_BODY_BYTES = 20_000;
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 10;
const buckets = new Map();

function corsHeaders(origin) {
  const headers = new Headers({
    "Cache-Control": "no-store",
    "Vary": "Origin"
  });
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type, X-Firebase-AppCheck");
  }
  return headers;
}

function reject(status, message, origin) {
  const headers = corsHeaders(origin);
  headers.set("Content-Type", "application/json; charset=utf-8");
  return new Response(JSON.stringify({ ok: false, message }), { status, headers });
}

function allowedOrigin(request) {
  const origin = request.headers.get("Origin");
  return !origin || ALLOWED_ORIGINS.has(origin);
}

function rateLimited(request) {
  const now = Date.now();
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const current = buckets.get(ip);
  if (!current || now - current.startedAt >= WINDOW_MS) {
    buckets.set(ip, { startedAt: now, count: 1 });
    return false;
  }
  current.count += 1;
  return current.count > MAX_REQUESTS;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");

    if (url.pathname !== "/api/submit-website-request") return new Response("Not Found", { status: 404 });
    if (!allowedOrigin(request)) return reject(403, "Origen no permitido.", origin);
    if (request.method === "OPTIONS") {
      if (!origin || !ALLOWED_ORIGINS.has(origin)) return reject(403, "Origen no permitido.", origin);
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    if (request.method !== "POST") return reject(405, "Método no permitido.", origin);
    if (!String(request.headers.get("Content-Type") || "").toLowerCase().includes("application/json")) {
      return reject(415, "Formato no permitido.", origin);
    }
    if (Number(request.headers.get("Content-Length") || 0) > MAX_BODY_BYTES) {
      return reject(413, "Solicitud demasiado grande.", origin);
    }
    if (rateLimited(request)) {
      const response = reject(429, "Demasiadas solicitudes. Intenta de nuevo más tarde.", origin);
      response.headers.set("Retry-After", "60");
      return response;
    }

    const body = await request.arrayBuffer();
    if (body.byteLength > MAX_BODY_BYTES) return reject(413, "Solicitud demasiado grande.", origin);

    const headers = new Headers(request.headers);
    headers.set("X-Eventora-Proxy", env.REQUEST_PROXY_SECRET || "");
    headers.delete("Host");

    const upstream = await fetch(TARGET, { method: "POST", headers, body });
    const responseHeaders = corsHeaders(origin);
    responseHeaders.set("Content-Type", upstream.headers.get("Content-Type") || "application/json; charset=utf-8");
    if (upstream.headers.has("Retry-After")) responseHeaders.set("Retry-After", upstream.headers.get("Retry-After"));
    return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
  }
};

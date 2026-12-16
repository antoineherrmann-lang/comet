/* comet-sync — coffre chiffré de Comet (Cloudflare Worker + KV, liaison "VAULTS").
   Le Worker ne voit que du chiffré : la clé reste sur les appareils.
   GET    /v/<id>  -> le coffre (404 s'il n'existe pas)
   PUT    /v/<id>  -> écrit le coffre (en-tête X-Write-Key ; le premier qui écrit en devient propriétaire)
   DELETE /v/<id>  -> supprime le coffre (même clé d'écriture) */
const ORIGINS = ["https://antoineherrmann-lang.github.io"];
const MAX_BYTES = 8 * 1024 * 1024;
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowed = ORIGINS.includes(origin) || LOCAL.test(origin);
    const cors = {
      "Access-Control-Allow-Origin": allowed ? origin : ORIGINS[0],
      "Access-Control-Allow-Methods": "GET, PUT, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, X-Write-Key",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin",
      "Cache-Control": "no-store"
    };
    const reply = (status, body) => new Response(body == null ? null : typeof body === "string" ? body : JSON.stringify(body),
      { status, headers: Object.assign({ "Content-Type": "application/json; charset=utf-8" }, cors) });

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const url = new URL(request.url);
    if (url.pathname === "/") return reply(200, { app: "comet-sync", ok: true });
    const m = /^\/v\/([0-9a-f]{64})$/.exec(url.pathname);
    if (!m) return reply(404, { error: "introuvable" });
    if (origin && !allowed) return reply(403, { error: "origine refusée" });
    const key = "vault:" + m[1];

    if (request.method === "GET") {
      const body = await env.VAULTS.get(key);
      return body == null ? reply(404, { error: "aucun coffre" }) : reply(200, body);
    }

    if (request.method === "PUT" || request.method === "DELETE") {
      const writeKey = request.headers.get("X-Write-Key") || "";
      if (!/^[0-9a-f]{64}$/.test(writeKey)) return reply(401, { error: "clé d'écriture manquante" });
      const owner = await sha256Hex(writeKey);
      const cur = await env.VAULTS.getWithMetadata(key);
      if (cur.value != null && (!cur.metadata || cur.metadata.owner !== owner)) return reply(403, { error: "clé d'écriture refusée" });

      if (request.method === "DELETE") { await env.VAULTS.delete(key); return reply(200, { ok: true }); }

      const body = await request.text();
      if (body.length > MAX_BYTES) return reply(413, { error: "coffre trop volumineux" });
      let env2;
      try { env2 = JSON.parse(body); } catch (e) { return reply(400, { error: "JSON invalide" }); }
      if (!env2 || env2.app !== "comet" || !env2.iv || !env2.data) return reply(400, { error: "coffre invalide" });
      await env.VAULTS.put(key, body, { metadata: { owner, updated: Date.now() } });
      return reply(200, { ok: true });
    }
    return reply(405, { error: "méthode non prise en charge" });
  }
};

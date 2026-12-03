// Utilidades compartidas del panel VO (los archivos que empiezan con _ no son rutas en Vercel)
const crypto = require("crypto");

const DB_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const DB_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const PIN = process.env.ADMIN_PIN || "";
const COOKIE = "vo_s";
const DIAS = 30;

// Un comando de Redis por la API REST de Upstash (sin dependencias)
async function redis(...cmd) {
  if (!DB_URL || !DB_TOKEN) throw new Error("NO_DB");
  const r = await fetch(DB_URL, {
    method: "POST",
    headers: { Authorization: "Bearer " + DB_TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify(cmd.map(String)),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(j.error || "DB_ERROR");
  return j.result;
}

const key = () => crypto.createHash("sha256").update("vo-panel:" + PIN).digest();
const sign = (s) => crypto.createHmac("sha256", key()).update(s).digest("base64url");

function makeToken() {
  const exp = String(Date.now() + DIAS * 864e5);
  return exp + "." + sign(exp);
}
function validToken(t) {
  if (!PIN || !t || typeof t !== "string") return false;
  const [exp, sig] = t.split(".");
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const a = Buffer.from(sig), b = Buffer.from(sign(exp));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function pinOk(intento) {
  if (!PIN) return false;
  const a = crypto.createHash("sha256").update(String(intento || "")).digest();
  const b = crypto.createHash("sha256").update(PIN).digest();
  return crypto.timingSafeEqual(a, b);
}

function cookies(req) {
  const out = {};
  String(req.headers.cookie || "").split(";").forEach((p) => {
    const i = p.indexOf("=");
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}
function setSession(res, token) {
  const age = token ? DIAS * 86400 : 0;
  res.setHeader("Set-Cookie", `${COOKIE}=${token || ""}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`);
}
const authed = (req) => validToken(cookies(req)[COOKIE]);

function ip(req) {
  return String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "x").split(",")[0].trim();
}

function send(res, code, body) {
  res.statusCode = code;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

async function body(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch { return {}; } }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"); } catch { return {}; }
}

module.exports = { redis, makeToken, pinOk, setSession, authed, ip, send, body, PIN };

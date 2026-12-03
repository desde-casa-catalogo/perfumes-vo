// POST /api/login  {pin}  → abre sesión por 30 días.  GET /api/login → ¿hay sesión?
const { redis, makeToken, pinOk, setSession, authed, ip, send, body, PIN } = require("./_lib");

const MAX_FALLOS = 8;      // intentos fallidos permitidos…
const VENTANA = 15 * 60;   // …cada 15 minutos por conexión

module.exports = async (req, res) => {
  if (req.method === "GET") return send(res, 200, { ok: authed(req) });
  if (req.method !== "POST") return send(res, 405, { error: "Método no permitido" });
  if (!PIN) return send(res, 500, { error: "Falta configurar ADMIN_PIN en Vercel" });

  const k = "vo:fallos:" + ip(req);
  let fallos = 0;
  try { fallos = Number(await redis("GET", k)) || 0; } catch (e) {
    if (e.message === "NO_DB") return send(res, 500, { error: "Falta conectar la base de datos en Vercel" });
  }
  if (fallos >= MAX_FALLOS) return send(res, 429, { error: "Demasiados intentos. Esperá 15 minutos." });

  const { pin } = await body(req);
  if (!pinOk(pin)) {
    try { await redis("INCR", k); await redis("EXPIRE", k, VENTANA); } catch {}
    await new Promise((r) => setTimeout(r, 600));
    return send(res, 401, { error: "PIN incorrecto" });
  }
  try { await redis("DEL", k); } catch {}
  setSession(res, makeToken());
  send(res, 200, { ok: true });
};

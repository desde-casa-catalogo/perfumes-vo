// Datos del panel (solo con sesión iniciada)
// GET    /api/data                       → {encargues, ventas, perfumes, precios}
// POST   /api/data  {col, id, data}      → guarda un registro (col "config" + id "precios" = precios)
// DELETE /api/data  {col, id}            → borra un registro
const { redis, authed, send, body } = require("./_lib");

const COLS = ["encargues", "ventas", "perfumes"];
const ID = /^[A-Za-z0-9_.:-]{1,80}$/;
const PRECIOS = { contado: 35000, c3: 45000, c6: 51000 };

async function lista(col) {
  const flat = (await redis("HGETALL", "vo:" + col)) || [];
  const out = [];
  for (let i = 0; i < flat.length; i += 2) {
    try { out.push({ ...JSON.parse(flat[i + 1]), id: flat[i] }); } catch {}
  }
  return out;
}

module.exports = async (req, res) => {
  if (!authed(req)) return send(res, 401, { error: "Sesión vencida" });
  try {
    if (req.method === "GET") {
      const [encargues, ventas, perfumes, p] = await Promise.all([
        lista("encargues"), lista("ventas"), lista("perfumes"), redis("GET", "vo:precios"),
      ]);
      let precios = PRECIOS;
      try { if (p) precios = { ...PRECIOS, ...JSON.parse(p) }; } catch {}
      return send(res, 200, { encargues, ventas, perfumes, precios });
    }

    // pequeña protección extra contra envíos desde otros sitios
    if (req.headers["x-vo"] !== "1") return send(res, 403, { error: "Solicitud no válida" });
    const b = await body(req);
    const { col, id } = b;

    if (req.method === "POST") {
      if (col === "config" && id === "precios") {
        const d = b.data || {};
        const n = (v, def) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v)) : def);
        const precios = { contado: n(d.contado, PRECIOS.contado), c3: n(d.c3, PRECIOS.c3), c6: n(d.c6, PRECIOS.c6), costo: n(d.costo, 0) };
        await redis("SET", "vo:precios", JSON.stringify(precios));
        return send(res, 200, { ok: true });
      }
      if (!COLS.includes(col) || !ID.test(String(id || ""))) return send(res, 400, { error: "Datos no válidos" });
      const data = { ...(b.data || {}) };
      delete data.id;
      const json = JSON.stringify(data);
      if (json.length > 20000) return send(res, 400, { error: "Registro demasiado grande" });
      await redis("HSET", "vo:" + col, id, json);
      return send(res, 200, { ok: true });
    }

    if (req.method === "DELETE") {
      if (!COLS.includes(col) || !ID.test(String(id || ""))) return send(res, 400, { error: "Datos no válidos" });
      await redis("HDEL", "vo:" + col, id);
      return send(res, 200, { ok: true });
    }

    send(res, 405, { error: "Método no permitido" });
  } catch (e) {
    send(res, 500, { error: e.message === "NO_DB" ? "Falta conectar la base de datos en Vercel" : "Error de la base de datos" });
  }
};

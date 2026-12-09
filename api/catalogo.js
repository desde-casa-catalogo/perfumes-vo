// GET /api/catalogo → lo que ve la clienta: perfumes disponibles y precios (público, sin datos privados)
const { redis, send } = require("./_lib");

const PRECIOS = { contado: 35000, c3: 45000, c6: 51000 };

module.exports = async (req, res) => {
  try {
    const [flat, p] = await Promise.all([redis("HGETALL", "vo:perfumes"), redis("GET", "vo:precios")]);
    const perfumes = [];
    for (let i = 0; i < (flat || []).length; i += 2) {
      try {
        const d = JSON.parse(flat[i + 1]);
        if (d.disponible === false || !d.nombre) continue;
        perfumes.push({ nombre: String(d.nombre), marca: String(d.marca || ""), genero: String(d.genero || "Unisex") });
      } catch {}
    }
    perfumes.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    let precios = PRECIOS;
    try { if (p) { const d = JSON.parse(p); precios = { contado: Number(d.contado) || PRECIOS.contado, c3: Number(d.c3) || PRECIOS.c3, c6: Number(d.c6) || PRECIOS.c6 }; } } catch {}
    // el costo es privado: nunca se envía a la página pública
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=30, stale-while-revalidate=300");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.end(JSON.stringify({ perfumes, precios }));
  } catch (e) {
    send(res, 500, { perfumes: [], precios: PRECIOS, error: "No disponible" });
  }
};

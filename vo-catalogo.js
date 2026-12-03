/* Catálogo VO conectado al panel.
   Uso en la página de clientas: poné <div id="vo-catalogo"></div> donde quieras la lista
   y antes de </body>:  <script src="/vo-catalogo.js" defer></script>
   Opcional: elementos con data-vo-precio="contado" | "c3" | "c6" | "cuota3" | "cuota6" muestran los precios del panel. */
(function () {
  var WA = "5493416019832";
  var money = function (n) { return "$" + Math.round(Number(n) || 0).toLocaleString("es-AR"); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var norm = function (s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); };

  var css = ".voc{font-family:Inter,system-ui,sans-serif;color:#b4b8bf}" +
    ".voc-q{width:100%;min-height:50px;padding:0 16px;border:1px solid rgba(255,255,255,.12);border-radius:2px;background:#0d0f12;color:#e4e5e8;font-size:16px;margin-bottom:24px}" +
    ".voc-q:focus{outline:none;border-color:rgba(232,211,185,.6)}" +
    ".voc-g{display:flex;flex-wrap:wrap;gap:16px}" +
    ".voc-c{flex:1 1 300px;border:1px solid rgba(255,255,255,.09);background:rgba(255,255,255,.02);padding:28px 24px;border-radius:2px}" +
    ".voc-h{font-size:12px;letter-spacing:.26em;text-transform:uppercase;color:#e8d3b9;margin:0 0 14px}" +
    ".voc-l{list-style:none;margin:0;padding:0}" +
    ".voc-l li{border-top:1px solid rgba(255,255,255,.06)}" +
    ".voc-l a{display:flex;justify-content:space-between;gap:12px;align-items:center;min-height:48px;padding:8px 0;color:#e4e5e8;text-decoration:none}" +
    ".voc-l a span{font-size:13px;color:#7c8087}" +
    ".voc-l a b{font-weight:500}" +
    ".voc-l a:hover b{color:#e8d3b9}" +
    ".voc-e{color:#7c8087;line-height:1.7;margin:0}";

  function render(box, data) {
    var grupos = [["Femeninos", "Femenino"], ["Masculinos", "Masculino"], ["Unisex", "Unisex"]];
    var q = norm(box.querySelector(".voc-q") ? box.querySelector(".voc-q").value : "");
    var list = data.perfumes.filter(function (p) { return !q || norm(p.nombre + " " + p.marca).indexOf(q) >= 0; });
    var html = grupos.map(function (g) {
      var items = list.filter(function (p) { return p.genero === g[1]; });
      if (!items.length && g[1] === "Unisex") return "";
      return '<div class="voc-c"><p class="voc-h">' + g[0] + "</p>" + (items.length ? '<ul class="voc-l">' + items.map(function (p) {
        var msg = "¡Hola! Quiero encargar el perfume " + p.nombre + (p.marca ? " (" + p.marca + ")" : "") + " de 120 ml.";
        return '<li><a href="https://wa.me/' + WA + "?text=" + encodeURIComponent(msg) + '" target="_blank" rel="noopener"><b>' + esc(p.nombre) + "</b><span>" + esc(p.marca) + "</span></a></li>";
      }).join("") + "</ul>" : '<p class="voc-e">' + (q ? "Sin resultados." : "Consultanos por WhatsApp.") + "</p>") + "</div>";
    }).join("");
    box.querySelector(".voc-g").innerHTML = html;
  }

  function precios(p) {
    var v = { contado: p.contado, c3: p.c3, c6: p.c6, cuota3: p.c3 / 3, cuota6: p.c6 / 6 };
    document.querySelectorAll("[data-vo-precio]").forEach(function (el) {
      var k = el.getAttribute("data-vo-precio");
      if (v[k]) el.textContent = money(v[k]);
    });
  }

  function init() {
    var box = document.getElementById("vo-catalogo");
    if (box) {
      var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
      box.classList.add("voc");
      box.innerHTML = '<input class="voc-q" type="search" placeholder="Buscar por nombre o marca" aria-label="Buscar fragancia"><div class="voc-g"><p class="voc-e">Cargando fragancias…</p></div>';
    }
    fetch("/api/catalogo").then(function (r) { return r.json(); }).then(function (data) {
      data.perfumes = data.perfumes || [];
      if (data.precios) precios(data.precios);
      if (!box) return;
      render(box, data);
      box.querySelector(".voc-q").addEventListener("input", function () { render(box, data); });
    }).catch(function () {
      if (box) box.querySelector(".voc-g").innerHTML = '<p class="voc-e">No pudimos cargar la lista. Consultanos por WhatsApp.</p>';
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

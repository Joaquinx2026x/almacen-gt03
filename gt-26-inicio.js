// ═══════════════════════════════════════════════════════════════════════
//  INICIO, BARRA INFERIOR Y LOGO  (v3.11.0)  —  archivo NUEVO: gt-26-inicio.js
//  • Pantalla de INICIO con resumen del día (asistencia y resguardos) y accesos rápidos.
//  • Barra inferior: Inicio · Préstamo · Asistencia · Resguardos · Más.
//  • Logo de SOLTECING, pequeño y discreto, en el encabezado y en el acceso.
//  No cambia ninguna función: cada botón ejecuta EXACTAMENTE lo mismo que el menú ☰ y las pestañas de siempre,
//  y solo se muestra lo que el rol del usuario ya podía ver. Para quitarlo: borra la línea <script> de este archivo en index.html.
//  Usa de la app: gasPost, goTab, toggleMenuMas, navLimpiarTodo (si existe) y los elementos #appContent, #menuMas, #sesionBar.
// ═══════════════════════════════════════════════════════════════════════
(function () {
  var ICON = {
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    tool: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.77 3.77z"/>',
    back: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    pack: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3.3 7L12 12l8.7-5"/><path d="M12 22V12"/>',
    list: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
    helmet: '<path d="M2 18v-1a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v1z"/><path d="M4 15a8 8 0 0 1 16 0"/><path d="M12 7v4"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
    gauge: '<path d="M3.3 18a10 10 0 1 1 17.4 0"/><path d="M12 14l4-5"/>',
    nut: '<path d="M12 2l8 4.5v9L12 20l-8-4.5v-9z"/><circle cx="12" cy="11" r="2.6"/>',
    hist: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    box: '<path d="M3 7h18v13H3z"/><path d="M3 7l3-4h12l3 4"/><path d="M10 12h4"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><path d="M14 4v4M8 10v4M16 16v4"/>',
    chev: '<path d="M9 6l6 6-6 6"/>'
  };
  function svg(n) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[n] + '</svg>'; }
  function $(id) { return document.getElementById(id); }
  function h(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function visible(el) { return !!el && getComputedStyle(el).display !== "none"; }
  function menuItem(fn) { return document.querySelector('#menuMas [onclick*="' + fn + '("]'); }
  function tabEl(n) { return document.querySelectorAll(".tabs .tab")[n] || null; }
  var G = { activo: false, sel: "inicio", kpi: null };

  // ── navegación: igual que el menú y las pestañas de siempre ──
  function cerrarInicio() { var o = $("gtInicio"); if (o) o.classList.remove("on"); }
  function usar(fn) { var el = menuItem(fn); if (el) el.click(); else if (typeof window[fn] === "function") window[fn](); }
  function usarTab(n) {
    if (typeof navLimpiarTodo === "function") navLimpiarTodo();
    var tb = document.querySelector(".tabs"); if (tb) tb.style.display = "";
    document.querySelectorAll("#appContent > .scr").forEach(function (s) { s.style.display = ""; });
    var t = tabEl(n); if (t) t.click(); else if (typeof goTab === "function") goTab(n);
  }
  var DESTINOS = {
    prestamo: { t: "Préstamo", i: "tool", ok: function () { return visible(tabEl(0)); }, go: function () { usarTab(0); } },
    devolucion: { t: "Devolución", i: "back", ok: function () { return visible(tabEl(1)); }, go: function () { usarTab(1); } },
    asistencia: { t: "Asistencia", i: "clock", ok: function () { return visible(menuItem("abrirAsistencia")); }, go: function () { usar("abrirAsistencia"); } },
    resguardos: { t: "Resguardos y kits", n: "Resguardos", i: "pack", ok: function () { return visible(menuItem("abrirResguardos")); }, go: function () { usar("abrirResguardos"); } },
    abiertos: { t: "Préstamos abiertos", i: "list", ok: function () { return visible(menuItem("abrirPendientes")); }, go: function () { usar("abrirPendientes"); } },
    epp: { t: "Control de EPP", i: "helmet", ok: function () { return visible(menuItem("abrirEPP")); }, go: function () { usar("abrirEPP"); } },
    salud: { t: "Salud del trabajador", i: "heart", ok: function () { return visible(menuItem("abrirSalud")); }, go: function () { usar("abrirSalud"); } },
    horometro: { t: "Horómetro", i: "gauge", ok: function () { return visible(menuItem("abrirHorometro")); }, go: function () { usar("abrirHorometro"); } },
    pernos: { t: "Armado de pernos", i: "nut", ok: function () { return visible(menuItem("abrirArmadoPernos")); }, go: function () { usar("abrirArmadoPernos"); } },
    historial: { t: "Historial", i: "hist", ok: function () { return visible(tabEl(2)); }, go: function () { usarTab(2); } },
    reportes: { t: "Reportes", i: "chart", ok: function () { return visible(tabEl(3)); }, go: function () { usarTab(3); } },
    inventario: { t: "Inventario", i: "box", ok: function () { return visible(tabEl(4)); }, go: function () { usarTab(4); } }
  };
  window.gtIr = function (k) {
    var d = DESTINOS[k]; if (!d) return;
    cerrarInicio(); G.sel = k; marcarNav(); d.go();
  };
  window.gtInicio = function () { G.sel = "inicio"; marcarNav(); var o = $("gtInicio"); if (o) { o.classList.add("on"); o.scrollTop = 0; } pintarInicio(); };
  window.gtMas = function () { if (typeof toggleMenuMas === "function") toggleMenuMas(); };
  window.gtAdmin = function () { var m = $("menuMas"); if (m && m.style.display === "none") window.gtMas(); };

  // ── barra inferior ──
  function marcarNav() { document.querySelectorAll("#gtNav button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-k") === G.sel); }); }
  function pintarNav() {
    var nav = $("gtNav"); if (!nav) return;
    var items = [["inicio", "Inicio", "home", "gtInicio()"]];
    ["prestamo", "asistencia", "resguardos"].forEach(function (k) { if (DESTINOS[k].ok()) items.push([k, DESTINOS[k].n || DESTINOS[k].t, DESTINOS[k].i, "gtIr('" + k + "')"]); });
    items.push(["mas", "Más", "menu", "gtMas()"]);
    nav.innerHTML = items.map(function (x) { return '<button data-k="' + x[0] + '" onclick="' + x[3] + '"><span class="gt-pill">' + svg(x[2]) + '</span>' + h(x[1]) + '</button>'; }).join("");
    marcarNav();
  }

  // ── pantalla de inicio ──
  function saludo() {
    var f = new Date(), n = ($("sesionNombre") || {}).textContent || "";
    var fecha = f.toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" }); fecha = fecha.charAt(0).toUpperCase() + fecha.slice(1);
    var t = ($("appTitulo") || {}).textContent || "Almacén";
    return { hola: fecha, titulo: "Hola" + (n ? ", " + n.split(" ")[0] : ""), sub: t.replace(/^[^A-Za-zÁ-ú0-9]+/, "").trim() + (($("appSub") || {}).textContent ? " · " + $("appSub").textContent : "") };
  }
  function tile(k) { var d = DESTINOS[k]; return d.ok() ? '<button class="gt-tile" onclick="gtIr(\'' + k + '\')">' + svg(d.i) + '<span>' + h(d.t) + '</span></button>' : ""; }
  function kpiHtml() {
    var K = G.kpi || {}, out = [], a = DESTINOS.asistencia.ok(), r = DESTINOS.resguardos.ok();
    if (a) {
      var c = K.asis;
      out.push('<button class="gt-kpi" onclick="gtIr(\'asistencia\')"><div class="l">Asistencia hoy</div><div class="n">' + (c ? (c.presente + c.tarde) : "—") + '</div><div class="s">' + (c ? "de " + c.esperados + (c.tarde ? " · " + c.tarde + " tarde" : "") : "cargando…") + '</div></button>');
      out.push('<button class="gt-kpi" onclick="gtIr(\'asistencia\')"><div class="l">Sin marcar</div><div class="n">' + (c ? c.sinRegistro : "—") + '</div><div class="s">' + (c && c.permiso ? c.permiso + " con permiso" : "&nbsp;") + '</div></button>');
    }
    if (r) {
      var s = K.res;
      out.push('<button class="gt-kpi" onclick="gtIr(\'resguardos\')"><div class="l">Resguardos abiertos</div><div class="n">' + (s ? s.abiertos : "—") + '</div><div class="s">' + (s ? (s.porVencer ? s.porVencer + " por vencer" : "&nbsp;") : "cargando…") + '</div></button>');
      out.push('<button class="gt-kpi' + (s && s.vencidos > 0 ? " alerta" : "") + '" onclick="gtIr(\'resguardos\')"><div class="l">Devoluciones vencidas</div><div class="n">' + (s ? s.vencidos : "—") + '</div><div class="s">' + (s && s.vencidos > 0 ? "revisar hoy" : "&nbsp;") + '</div></button>');
    }
    return out.length ? '<div class="gt-kpis">' + out.join("") + '</div>' : "";
  }
  function pintarInicio() {
    var o = $("gtInicio"); if (!o) return;
    var s = saludo(), diaria = ["prestamo", "devolucion", "asistencia", "resguardos", "abiertos", "epp"].map(tile).join(""), mas = ["salud", "horometro", "pernos", "historial", "reportes", "inventario"].map(tile).join("");
    var ver = ($("verApp") || {}).textContent;
    o.innerHTML = '<div class="gt-ini-hd">' + (window.gtLogoHtml && window.GT_LOGO ? '<div class="gt-chip">' + window.gtLogoHtml(27) + '</div>' : '')
      + '<div class="hola">' + h(s.hola) + '</div><h2>' + h(s.titulo) + '</h2><div class="sub">' + h(s.sub) + '</div></div>'
      + kpiHtml()
      + (diaria ? '<div class="gt-sec">Operación diaria</div><div class="gt-grid">' + diaria + '</div>' : "")
      + (mas ? '<div class="gt-sec">Control y consulta</div><div class="gt-grid">' + mas + '</div>' : "")
      + (visible($("menuAdmin")) ? '<button class="gt-fila" onclick="gtAdmin()">' + svg("sliders") + '<span>Administración y catálogos</span><span class="flecha">' + svg("chev") + '</span></button>' : "")
      + '<div class="gt-pie">' + (ver ? "Versión " + h(ver) : "") + '</div>';
  }
  function cargarKpis() {
    if (typeof gasPost !== "function") return;
    G.kpi = G.kpi || {};
    if (DESTINOS.asistencia.ok()) gasPost("asistenciaDia", {}).then(function (r) {
      if (r && r.ok && r.cuenta) { G.kpi.asis = { presente: r.cuenta.presente || 0, tarde: r.cuenta.tarde || 0, sinRegistro: r.cuenta.sinRegistro || 0, permiso: r.cuenta.permiso || 0, esperados: r.esperados || 0 }; refrescarKpis(); }
    }).catch(function () { });
    if (DESTINOS.resguardos.ok()) gasPost("resguardoLista", {}).then(function (r) {
      if (r && r.ok && r.resumen) { G.kpi.res = { abiertos: r.resumen.abiertos || 0, vencidos: r.resumen.vencidos || 0, porVencer: r.resumen.porVencer || 0 }; refrescarKpis(); }
    }).catch(function () { });
  }
  function refrescarKpis() { var o = $("gtInicio"); if (o && o.classList.contains("on")) pintarInicio(); }

  // ── logo (encabezado y acceso) ──
  function ponerLogo() {
    if (!window.GT_LOGO) return;
    var hd = document.querySelector("#appContent .hdr"); if (hd && !hd.querySelector(".gt-chip")) hd.insertAdjacentHTML("beforeend", '<div class="gt-chip">' + window.gtLogoHtml(27) + '</div>');
    var lt = $("loginTitulo"); if (lt && !document.querySelector(".gt-login-logo")) lt.insertAdjacentHTML("beforebegin", '<img class="gt-login-logo" alt="SOLTECING" src="' + window.GT_LOGO + '">');
  }

  // ── ciclo: aparece al iniciar sesión y desaparece al cerrarla ──
  function medirTop() { var b = $("sesionBar"); if (b) document.documentElement.style.setProperty("--gt-top", b.getBoundingClientRect().bottom + "px"); }
  function activar() {
    var ac = $("appContent"); if (!ac || !$("sesionBar")) return;
    if (!$("gtInicio")) ac.insertAdjacentHTML("beforeend", '<div id="gtInicio"></div>');
    if (!$("gtNav")) document.body.insertAdjacentHTML("beforeend", '<div id="gtNav"></div>');
    document.body.classList.add("gt-nav"); $("gtNav").classList.add("on");
    ponerLogo(); pintarNav(); medirTop(); window.gtInicio(); cargarKpis(); G.activo = true;
    setTimeout(function () { if (G.activo) { pintarNav(); refrescarKpis(); medirTop(); } }, 1500);   // por si el rol termina de aplicarse un instante después
  }
  function desactivar() {
    G.activo = false; G.kpi = null; document.body.classList.remove("gt-nav");
    var n = $("gtNav"); if (n) n.classList.remove("on"); cerrarInicio();
  }
  function vigilar() {
    var ac = $("appContent"), dentro = !!ac && getComputedStyle(ac).display !== "none";
    if (dentro && !G.activo) activar();
    else if (!dentro && G.activo) desactivar();
    else if (dentro) medirTop();
  }
  function arrancar() { ponerLogo(); setInterval(vigilar, 700); window.addEventListener("resize", medirTop); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", arrancar); else arrancar();
})();

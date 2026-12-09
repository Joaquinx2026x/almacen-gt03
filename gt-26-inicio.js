// ═══════════════════════════════════════════════════════════════════════
//  INICIO, BARRA INFERIOR, MENÚ Y LOGO  (v3.11.1)  —  archivo NUEVO: gt-26-inicio.js
//  • Pantalla de INICIO con resumen del día (asistencia y resguardos) y accesos rápidos.
//  • Barra inferior: Inicio · Préstamo · Asistencia · Resguardos · Más.
//  • MENÚ nuevo (hoja desplegable con íconos, agrupado). Lo abren el botón ☰ de arriba y «Más» de abajo; hacen lo mismo.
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
    chev: '<path d="M9 6l6 6-6 6"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14.2c2.9.2 5 2.5 5 5.8"/>',
    user: '<circle cx="12" cy="8" r="3.6"/><path d="M5 21c0-3.9 3.1-7 7-7s7 3.1 7 7"/>',
    door: '<path d="M6 21V4a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v17"/><path d="M3 21h18"/><circle cx="13" cy="12.5" r=".7"/>',
    pill: '<path d="M10.5 20.5l-7-7a4.9 4.9 0 0 1 7-7l7 7a4.9 4.9 0 0 1-7 7z"/><path d="M8.5 8.5l7 7"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M10.8 12.2L20 3"/><path d="M17 6l3 3"/><path d="M14 9l2 2"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.7-1.7H17a4 4 0 0 0 4-4c0-4.4-4-8.2-9-8.2z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10.5" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3M21 14v.01M14 21h3M21 17v4"/>',
    swap: '<path d="M7 7h13l-3-3M17 17H4l3 3"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    truck: '<path d="M3 17V6h11v11"/><path d="M14 9h4l3 3v5h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>'
  };
  function svg(n) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON[n] || ICON.list) + '</svg>'; }
  function $(id) { return document.getElementById(id); }
  function h(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function visible(el) { return !!el && getComputedStyle(el).display !== "none"; }
  // un elemento del menú ☰ se ve para este rol si ni él ni sus contenedores (hasta #menuMas) están ocultos
  function visEnMenu(el) { for (var n = el; n && n.id !== "menuMas"; n = n.parentElement) if (getComputedStyle(n).display === "none") return false; return !!el; }
  function menuItem(fn) { return document.querySelector('#menuMas [onclick*="' + fn + '("]'); }
  function tabEl(n) { return document.querySelectorAll(".tabs .tab")[n] || null; }
  var G = { activo: false, sel: "inicio", kpi: null, items: [], navSig: "" };

  // ── navegación: igual que el menú y las pestañas de siempre ──
  function modoInicio(si) { document.body.classList.toggle("gt-home", !!si); var o = $("gtInicio"); if (o) o.classList.toggle("on", !!si); }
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
    asistencia: { t: "Asistencia", i: "clock", ok: function () { return visEnMenu(menuItem("abrirAsistencia")); }, go: function () { usar("abrirAsistencia"); } },
    resguardos: { t: "Resguardos y kits", n: "Resguardos", i: "pack", ok: function () { return visEnMenu(menuItem("abrirResguardos")); }, go: function () { usar("abrirResguardos"); } },
    abiertos: { t: "Préstamos abiertos", i: "list", ok: function () { return visEnMenu(menuItem("abrirPendientes")); }, go: function () { usar("abrirPendientes"); } },
    epp: { t: "Control de EPP", i: "helmet", ok: function () { return visEnMenu(menuItem("abrirEPP")); }, go: function () { usar("abrirEPP"); } },
    salud: { t: "Salud del trabajador", i: "heart", ok: function () { return visEnMenu(menuItem("abrirSalud")); }, go: function () { usar("abrirSalud"); } },
    horometro: { t: "Horómetro", i: "gauge", ok: function () { return visEnMenu(menuItem("abrirHorometro")); }, go: function () { usar("abrirHorometro"); } },
    pernos: { t: "Armado de pernos", i: "nut", ok: function () { return visEnMenu(menuItem("abrirArmadoPernos")); }, go: function () { usar("abrirArmadoPernos"); } },
    historial: { t: "Historial", i: "hist", ok: function () { return visible(tabEl(2)); }, go: function () { usarTab(2); } },
    reportes: { t: "Reportes", i: "chart", ok: function () { return visible(tabEl(3)); }, go: function () { usarTab(3); } },
    inventario: { t: "Inventario", i: "box", ok: function () { return visible(tabEl(4)); }, go: function () { usarTab(4); } }
  };
  window.gtIr = function (k) { var d = DESTINOS[k]; if (!d) return; modoInicio(false); G.sel = k; marcarNav(); d.go(); };
  window.gtInicio = function () { cerrarMenu(); G.sel = "inicio"; marcarNav(); modoInicio(true); var o = $("gtInicio"); if (o) o.scrollTop = 0; pintarInicio(); };
  window.gtMas = function () { abrirMenu(); };
  window.gtAdmin = function () { abrirMenu(); };

  // ── barra inferior ──
  function marcarNav() { document.querySelectorAll("#gtNav button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-k") === G.sel); }); }
  function pintarNav() {
    var nav = $("gtNav"); if (!nav) return;
    var items = [["inicio", "Inicio", "home", "gtInicio()"]];
    ["prestamo", "asistencia", "resguardos"].forEach(function (k) { if (DESTINOS[k].ok()) items.push([k, DESTINOS[k].n || DESTINOS[k].t, DESTINOS[k].i, "gtIr('" + k + "')"]); });
    items.push(["mas", "Más", "menu", "gtMas()"]);
    var sig = items.map(function (x) { return x[0]; }).join("|");
    if (sig !== G.navSig) {          // solo se redibuja si cambió algo (así no parpadea)
      G.navSig = sig;
      nav.innerHTML = items.map(function (x) { return '<button data-k="' + x[0] + '" onclick="' + x[3] + '"><span class="gt-pill">' + svg(x[2]) + '</span>' + h(x[1]) + '</button>'; }).join("");
    }
    marcarNav();
  }

  // ── menú nuevo (hoja desplegable) ──
  function iconoDe(t) {
    t = t.toLowerCase();
    var m = [["horómetro", "gauge"], ["pernos", "nut"], ["medicamento", "pill"], ["epp", "helmet"], ["salud", "heart"], ["asistencia", "clock"], ["resguardo", "pack"], ["abiertos", "list"], ["accesos", "key"], ["usuarios", "users"], ["trabajador", "user"], ["cierre", "door"], ["máquina", "truck"], ["ajustes", "sliders"], ["apariencia", "palette"], ["qr", "qr"], ["proyecto", "swap"]];
    for (var i = 0; i < m.length; i++) if (t.indexOf(m[i][0]) >= 0) return m[i][1];
    return "list";
  }
  function itemsMenu() {
    var r = { ops: [], adm: [], cuenta: [] };
    document.querySelectorAll("#menuMas .menu-item").forEach(function (el) {
      if (!visEnMenu(el)) return;
      var label = el.textContent.trim().replace(/^[^A-Za-zÁ-úÑñ0-9]+/, "").trim(); if (!label) return;
      var it = { el: el, label: label, i: iconoDe(label) };
      if (/cambiar de proyecto/i.test(label)) r.cuenta.push(it); else if (el.closest("#menuAdmin")) r.adm.push(it); else r.ops.push(it);
    });
    return r;
  }
  function fila(it, idx, cls) { return '<button class="gt-row ' + (cls || "") + '" onclick="gtMenuIr(' + idx + ')"><span class="gt-ic">' + svg(it.i) + '</span><span class="tx">' + h(it.label) + '</span><span class="fl">' + svg("chev") + '</span></button>'; }
  function cerrarMenu() { var m = $("gtMenu"); if (m) m.parentNode.removeChild(m); }
  function abrirMenu() {
    cerrarMenu();
    var orig = $("menuMas"); if (orig) orig.style.display = "none";
    var r = itemsMenu(); G.items = [];
    function add(arr, cls) { return arr.map(function (it) { G.items.push(it); return fila(it, G.items.length - 1, cls); }).join(""); }
    var nom = (($("sesionNombre") || {}).textContent || "").trim(), proy = (($("appTitulo") || {}).textContent || "").replace(/^[^A-Za-zÁ-ú0-9]+/, "").trim();
    var html = '<div class="gt-sheet" role="dialog" aria-label="Menú"><div class="gt-sheet-hd"><div class="gt-av">' + h((nom.charAt(0) || "?").toUpperCase()) + '</div><div class="gt-sheet-t"><div class="nom">' + h(nom || "Menú") + '</div><div class="sub">' + h(proy) + '</div></div><button class="gt-x" onclick="gtMenuCerrar()" aria-label="Cerrar">' + svg("x") + '</button></div><div class="gt-sheet-body">'
      + (r.ops.length ? '<div class="gt-sec2">Módulos</div>' + add(r.ops) : "")
      + (r.adm.length ? '<div class="gt-sec2">Administración y catálogos</div>' + add(r.adm, "adm") : "")
      + '<div class="gt-sec2">Cuenta</div>' + add(r.cuenta)
      + '<button class="gt-row salir" onclick="gtMenuSalir()"><span class="gt-ic">' + svg("logout") + '</span><span class="tx">Cerrar sesión</span></button></div></div>';
    document.body.insertAdjacentHTML("beforeend", '<div id="gtMenu" onclick="if(event.target===this)gtMenuCerrar()">' + html + '</div>');
  }
  window.gtMenuCerrar = cerrarMenu;
  window.gtMenuIr = function (i) { var it = G.items[i]; cerrarMenu(); if (it) { modoInicio(false); G.sel = ""; marcarNav(); it.el.click(); } };
  window.gtMenuSalir = function () {
    cerrarMenu();
    var b = null; document.querySelectorAll("#sesionBar button").forEach(function (x) { if (/cerrar sesi/i.test(x.textContent)) b = x; });
    if (b) b.click();
  };
  // el botón ☰ de arriba abre el MISMO menú nuevo (se intercepta antes de que actúe el menú viejo)
  function enlazarMenuSuperior() {
    var sb = $("sesionBar"); if (!sb || sb.getAttribute("data-gtm")) return; sb.setAttribute("data-gtm", "1");
    sb.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("button"); if (!b || !/toggleMenuMas/.test(b.getAttribute("onclick") || "")) return;
      e.stopPropagation(); e.preventDefault(); if ($("gtMenu")) cerrarMenu(); else abrirMenu();
    }, true);
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") cerrarMenu(); });

  // ── pantalla de inicio ──
  function saludo() {
    var f = new Date(), n = ($("sesionNombre") || {}).textContent || "";
    var fecha = f.toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" }); fecha = fecha.charAt(0).toUpperCase() + fecha.slice(1);
    var t = ($("appTitulo") || {}).textContent || "Almacén";
    return { hola: fecha, titulo: "Hola" + (n.trim() ? ", " + n.trim().split(" ")[0] : ""), sub: t.replace(/^[^A-Za-zÁ-ú0-9]+/, "").trim() + (($("appSub") || {}).textContent ? " · " + $("appSub").textContent : "") };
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
    return '<div class="gt-kpis" id="gtKpis">' + out.join("") + '</div>';
  }
  function pintarInicio() {
    var o = $("gtInicio"); if (!o) return;
    var s = saludo(), diaria = ["prestamo", "devolucion", "asistencia", "resguardos", "abiertos", "epp"].map(tile).join(""), mas = ["salud", "horometro", "pernos", "historial", "reportes", "inventario"].map(tile).join("");
    var ver = ($("verApp") || {}).textContent, top = o.scrollTop;
    o.innerHTML = '<div class="gt-ini-hd"><div class="gt-wrap">' + (window.gtLogoHtml && window.GT_LOGO ? '<div class="gt-chip">' + window.gtLogoHtml(27) + '</div>' : '')
      + '<div class="hola">' + h(s.hola) + '</div><h2>' + h(s.titulo) + '</h2><div class="sub">' + h(s.sub) + '</div></div></div><div class="gt-wrap">'
      + kpiHtml()
      + (diaria ? '<div class="gt-sec">Operación diaria</div><div class="gt-grid">' + diaria + '</div>' : "")
      + (mas ? '<div class="gt-sec">Control y consulta</div><div class="gt-grid">' + mas + '</div>' : "")
      + '<button class="gt-fila" onclick="gtMas()">' + svg("sliders") + '<span>Menú completo, administración y catálogos</span><span class="flecha">' + svg("chev") + '</span></button>'
      + '<div class="gt-pie">' + (ver ? "Versión " + h(ver) : "") + '</div></div>';
    o.scrollTop = top;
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
  function refrescarKpis() { var k = $("gtKpis"); if (k) k.outerHTML = kpiHtml(); }   // solo se cambian las tarjetas: la pantalla no se mueve

  // ── logo (encabezado y acceso) ──
  function ponerLogo() {
    if (!window.GT_LOGO) return;
    var hd = document.querySelector("#appContent .hdr"); if (hd && !hd.querySelector(".gt-chip")) hd.insertAdjacentHTML("beforeend", '<div class="gt-chip">' + window.gtLogoHtml(27) + '</div>');
    var lt = $("loginTitulo"); if (lt && !document.querySelector(".gt-login-logo")) lt.insertAdjacentHTML("beforebegin", '<img class="gt-login-logo" alt="SOLTECING" src="' + window.GT_LOGO + '">');
  }

  // ── ciclo: aparece al iniciar sesión (sin parpadeo) y desaparece al cerrarla ──
  function medirTop() { var b = $("sesionBar"); if (b) document.documentElement.style.setProperty("--gt-top", b.getBoundingClientRect().bottom + "px"); }
  function activar() {
    var ac = $("appContent"); if (!ac || !$("sesionBar")) return;
    if (!$("gtInicio")) ac.insertAdjacentHTML("beforeend", '<div id="gtInicio"></div>');
    if (!$("gtNav")) document.body.insertAdjacentHTML("beforeend", '<div id="gtNav"></div>');
    G.activo = true; G.navSig = "";
    document.body.classList.add("gt-nav"); $("gtNav").classList.add("on");
    enlazarMenuSuperior(); ponerLogo(); medirTop(); pintarNav(); window.gtInicio(); cargarKpis();
    setTimeout(function () { if (G.activo) { pintarNav(); medirTop(); if (G.sel === "inicio") pintarInicio(); } }, 1500);   // por si el nombre o el rol terminan de aplicarse un instante después
  }
  function desactivar() {
    G.activo = false; G.kpi = null; G.navSig = ""; cerrarMenu(); modoInicio(false);
    document.body.classList.remove("gt-nav"); var n = $("gtNav"); if (n) n.classList.remove("on");
  }
  function vigilar() {
    var ac = $("appContent"), dentro = !!ac && getComputedStyle(ac).display !== "none";
    if (dentro && !G.activo) activar();
    else if (!dentro && G.activo) desactivar();
    else if (dentro) medirTop();
  }
  function arrancar() {
    ponerLogo();
    var ac = $("appContent");
    if (ac && window.MutationObserver) new MutationObserver(vigilar).observe(ac, { attributes: true, attributeFilter: ["style", "class"] });   // reacciona al instante, antes de que se pinte la pantalla vieja
    setInterval(vigilar, 1000); window.addEventListener("resize", medirTop);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", arrancar); else arrancar();
})();

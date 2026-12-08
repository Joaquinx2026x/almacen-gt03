// ══════════════════════════════════════════════════════════════
//  MÓDULO DE RESGUARDOS Y KITS (v3.9.0 · Sesiones 1 a 5) — archivo: gt-23-resguardos.js
//  Despachar un set (kit) a un líder, ver kits en campo, devolver (todo completo o con excepciones),
//  agregar herramientas, anular, alertas de vencimiento, administrar kits e imprimir el acta.
//  Sesión 5: pestaña 👥 Cuadrillas, elegir cuadrilla/líder al despachar, resumen de kits en campo para WhatsApp
//  y ficha del líder. Sesión 3: pestaña 🔎 Folios (todos los préstamos, individuales y colectivos, con filtros),
//  comprobante de préstamo individual y buscador por folio en la pantalla de Devolución.
//  Depende de gt-01/gt-02 (gasPost, navLimpiarTodo, goTab, SESION, esc).
// ══════════════════════════════════════════════════════════════
var RG = { cat: null, tab: 0, lider: null, kits: [], extras: [], idem: "", lista: null, kitEdit: null, kitItems: [], ultimoFolio: null, construido: false, construidoPara: "" };

if (typeof NAV_PANTALLAS_MODULO !== "undefined" && NAV_PANTALLAS_MODULO.indexOf("resguardoScreen") < 0) NAV_PANTALLAS_MODULO.push("resguardoScreen");

function rgH(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
function rgTxt(s) { return String(s == null ? "" : s).replace(/%/g, "﹪").replace(/\s+/g, " ").trim(); }   // el servidor actual no tolera "%"
function rgEl(id) { return document.getElementById(id); }
function rgRol() {
  var r = ((typeof SESION !== "undefined" && SESION && SESION.rol) || "").toString().trim().toLowerCase();
  if (r === "admin" || r === "administrador") return "admin"; if (r === "supervisor") return "supervisor";
  if (r === "solo lectura" || r === "sololectura" || r === "lectura") return "lectura"; return "operador";
}
function rgGestion() { var r = rgRol(); return r === "admin" || r === "supervisor"; }
function rgToast(msg, tipo) {
  var t = rgEl("rgToast"); if (!t) return;
  t.textContent = msg; t.style.background = tipo === "err" ? "#C00000" : (tipo === "warn" ? "#B26A00" : "#375623"); t.style.display = "block";
  clearTimeout(t._h); t._h = setTimeout(function () { t.style.display = "none"; }, tipo === "err" ? 6000 : 3500);
}
function rgBloq(id, txt) { var b = rgEl(id); return (typeof _bloquearBoton === "function") ? { btn: b, ok: _bloquearBoton(b, id, txt) } : { btn: b, ok: true }; }
function rgLibera(o, id) { if (typeof _liberarBoton === "function") _liberarBoton(o.btn, id); }
function rgFechaLeg(iso) { if (!iso) return ""; var p = iso.split("-"); return p[2] + "/" + p[1] + "/" + p[0]; }
function rgSumarDias(iso, n) { var p = iso.split("-"), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n)); return d.getUTCFullYear() + "-" + ("0" + (d.getUTCMonth() + 1)).slice(-2) + "-" + ("0" + d.getUTCDate()).slice(-2); }

function abrirResguardos() {
  navLimpiarTodo();
  var mm = rgEl("menuMas"); if (mm) mm.style.display = "none";
  var tabs = document.querySelector(".tabs"); if (tabs) tabs.style.display = "none";
  document.querySelectorAll("#appContent > .scr").forEach(function (s) { s.style.display = "none"; });
  rgConstruir();
  rgEl("resguardoScreen").style.display = "block";
  rgGoTab(0);
  rgCargarCatalogo();
}
function cerrarResguardos() {
  rgCerrarActa();
  var e = rgEl("resguardoScreen"); if (e) e.style.display = "none";
  var tabs = document.querySelector(".tabs"); if (tabs) tabs.style.display = "flex";
  document.querySelectorAll("#appContent > .scr").forEach(function (s) { s.style.display = ""; });
  goTab(NAV_TAB_ACTUAL);
}

function rgConstruir() {
  var viejo = rgEl("resguardoScreen");
  var quien = ((typeof SESION !== "undefined" && SESION && SESION.usuario) || "") + "|" + rgRol();
  if (viejo && RG.construido && RG.construidoPara === quien) return;
  RG.cat = null; RG.lider = null; RG.kits = []; RG.extras = []; RG.idem = ""; RG.lista = null; RG.ultimoFolio = null;
  if (viejo) viejo.parentNode.removeChild(viejo);
  var g = rgGestion();
  var estilo = "<style>"
    + "#resguardoScreen .rg-sub{font-size:11px;color:#666;margin-top:3px}#resguardoScreen .rg-lbl{font-size:11px;color:#555;margin:3px 0 2px;font-weight:bold}"
    + "#resguardoScreen .rg-card{border:1px solid #eee;border-left:5px solid #2D6A4F;border-radius:6px;padding:9px;margin-bottom:7px;background:#fff}"
    + "#resguardoScreen .rg-card.venc{border-left-color:#C00000;background:#FFF5F5}#resguardoScreen .rg-card.cerr{border-left-color:#999}"
    + "#resguardoScreen .rg-folio{font-size:20px;font-weight:bold;color:#1B4332}"
    + "#resguardoScreen .rg-chip{display:inline-block;padding:3px 9px;border-radius:12px;font-size:11px;font-weight:bold;margin:2px 3px 2px 0;background:#EBF7ED;color:#1B4332}"
    + "#resguardoScreen .rg-sug{border:1px solid #eee;border-radius:8px;max-height:190px;overflow-y:auto;margin-bottom:7px;display:none}"
    + "#resguardoScreen .rg-sug div{padding:8px;border-bottom:1px solid #eee;cursor:pointer;font-size:13px}"
    + "#resguardoScreen .rg-fila{display:flex;align-items:center;gap:6px;border-bottom:1px solid #eee;padding:5px 0;font-size:12px}"
    + "#resguardoScreen .rg-fila input{width:64px;margin:0;padding:4px;text-align:center}"
    + "#rgModal{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:999;display:none;align-items:center;justify-content:center;padding:12px}"
    + "#rgModal .rg-caja{background:#fff;border-radius:10px;padding:14px;max-width:480px;width:100%;max-height:92vh;overflow:auto}"
    + "#rgActaOverlay{position:fixed;inset:0;background:#fff;z-index:1000;overflow:auto;display:none;padding:12px}"
    + "#rgActaOverlay table{width:100%;border-collapse:collapse;font-size:12px;margin-bottom:10px}#rgActaOverlay th,#rgActaOverlay td{border:1px solid #333;padding:5px 6px;text-align:left}"
    + "#rgActaOverlay th{background:#D9EAD3}#rgActaOverlay .firmas{display:flex;gap:30px;margin-top:46px}#rgActaOverlay .firmas div{flex:1;border-top:1px solid #000;text-align:center;font-size:11px;padding-top:3px}"
    + "@media print{body.imp-rg>*:not(#rgActaOverlay){display:none!important}body.imp-rg #rgActaOverlay{position:static!important;display:block!important;padding:0}#rgActaOverlay .noprint{display:none!important}.pagina2{page-break-before:always}}"
    + "</style>";
  var html = estilo
    + "<div id=\"rgToast\" style=\"display:none;position:fixed;left:12px;right:12px;bottom:14px;z-index:1001;color:#fff;padding:10px 12px;border-radius:8px;font-size:13px;font-weight:bold;text-align:center\"></div>"
    + "<div style=\"display:flex;justify-content:space-between;align-items:center;margin-bottom:10px\"><div class=\"ctit\" style=\"margin:0\">📦 Resguardos y kits</div><button class=\"btn b-sec\" style=\"padding:6px 12px;font-size:12px;width:auto\" onclick=\"cerrarResguardos()\">← Volver</button></div>"
    + "<div style=\"display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap\"><button class=\"btn b-ok b-sm\" id=\"rgB0\" style=\"flex:1\" onclick=\"rgGoTab(0)\">🚚 Despachar</button><button class=\"btn b-sec b-sm\" id=\"rgB1\" style=\"flex:1\" onclick=\"rgGoTab(1)\">📦 En campo</button>"
    + (g ? "<button class=\"btn b-sec b-sm\" id=\"rgB2\" style=\"flex:1\" onclick=\"rgGoTab(2)\">🧰 Kits</button>" : "") + "<button class=\"btn b-sec b-sm\" id=\"rgB3\" style=\"flex:1\" onclick=\"rgGoTab(3)\">🔎 Folios</button><button class=\"btn b-sec b-sm\" id=\"rgB4\" style=\"flex:1\" onclick=\"rgGoTab(4)\">👥 Cuadrillas</button></div>"

    // ── Despachar ──
    + "<div id=\"rgT0\"><div id=\"rgAlerta\"></div><div class=\"card\"><div class=\"ctit\">Líder responsable</div>"
    + "<input type=\"text\" id=\"rgLiderBuscar\" placeholder=\"Escribe el nombre, el código o el número (ej: 2)\" autocomplete=\"off\" oninput=\"rgLiderBuscar()\">"
    + "<div class=\"rg-sug\" id=\"rgLiderSug\"></div><div id=\"rgLiderSel\" class=\"rg-sub\" style=\"margin-bottom:6px\"></div>"
    + "<div class=\"rg-lbl\">Cuadrilla o actividad</div><select id=\"rgCuadrillaSel\" style=\"display:none\" onchange=\"rgCuadrillaElegida(this.value)\"><option value=\"\">Elegir una cuadrilla…</option></select><input type=\"text\" id=\"rgCuadrilla\" maxlength=\"60\" placeholder=\"O escribe la actividad (ej: Torqueo 1)\">"
    + "<div class=\"rg-lbl\">Devolución prevista</div><input type=\"date\" id=\"rgPrevista\">"
    + "<div style=\"display:flex;gap:5px;margin-bottom:4px\"><button class=\"btn b-sec b-sm\" style=\"flex:1\" onclick=\"rgDias(3)\">+3 d</button><button class=\"btn b-sec b-sm\" style=\"flex:1\" onclick=\"rgDias(7)\">+1 sem</button><button class=\"btn b-sec b-sm\" style=\"flex:1\" onclick=\"rgDias(14)\">+2 sem</button><button class=\"btn b-sec b-sm\" style=\"flex:1\" onclick=\"rgDias(21)\">+3 sem</button></div></div>"
    + "<div class=\"card\"><div class=\"ctit\">Kits a entregar</div><div id=\"rgKitsLista\"><div class=\"empty\"><p>Cargando…</p></div></div></div>"
    + "<div class=\"card\"><div class=\"ctit\">Herramientas sueltas (opcional)</div>"
    + "<input type=\"text\" id=\"rgExtraBuscar\" placeholder=\"Buscar herramienta por nombre o código…\" autocomplete=\"off\" oninput=\"rgExtraBuscar()\"><div class=\"rg-sug\" id=\"rgExtraSug\"></div><div id=\"rgExtras\"></div></div>"
    + "<div class=\"card\"><div class=\"rg-lbl\">Observaciones (opcional)</div><input type=\"text\" id=\"rgObs\" maxlength=\"300\" placeholder=\"Ej: Torqueo de estructuras, sector norte\">"
    + "<div id=\"rgResumen\" style=\"margin:8px 0\"></div><button class=\"btn b-ok\" id=\"rgBtnDespachar\" onclick=\"rgDespachar()\">🚚 Despachar y generar folio</button></div>"
    + "<div id=\"rgResultado\"></div></div>"

    // ── En campo ──
    + "<div id=\"rgT1\" style=\"display:none\"><div class=\"card\"><div class=\"ctit\">Abrir un acta por folio</div><div style=\"display:flex;gap:6px\"><input type=\"text\" id=\"rgFolioDirecto\" placeholder=\"Ej: A1 (de hoy) o 23/11 A1\" style=\"margin:0\" onkeydown=\"if(event.key==='Enter'){rgActaDirecta();}\"><button class=\"btn b-blue\" style=\"width:auto;margin:0;padding:0 14px\" onclick=\"rgActaDirecta()\">🖨</button></div></div>"
    + "<div class=\"card\"><select id=\"rgFiltroEstado\" onchange=\"rgCargarLista()\"><option value=\"Abierto\">Ver: en campo (abiertos)</option><option value=\"\">Ver: todos</option><option value=\"Cerrado\">Ver: cerrados</option></select>"
    + "<input type=\"text\" id=\"rgFiltroQ\" placeholder=\"Buscar por líder, cuadrilla, kit o folio…\" oninput=\"rgFiltrarLista()\"><div id=\"rgResumenLista\"></div><button class=\"btn b-sec b-sm\" style=\"margin-top:6px\" onclick=\"rgCopiarCampo()\">📲 Copiar resumen para WhatsApp</button></div><div id=\"rgLista\"></div></div>"

    // ── Folios ──
    + "<div id=\"rgT3\" style=\"display:none\"><div class=\"card\"><div class=\"ctit\">Abrir por folio</div><div style=\"display:flex;gap:6px\"><input type=\"text\" id=\"rgFolioRapido\" placeholder=\"Ej: A1 (de hoy), 23/11 A1\" style=\"margin:0\" onkeydown=\"if(event.key==='Enter'){rgFolioRapido();}\"><button class=\"btn b-blue\" style=\"width:auto;margin:0;padding:0 14px\" onclick=\"rgFolioRapido()\">🖨</button></div></div>"
    + "<div class=\"card\"><div class=\"ctit\">Buscar préstamos y resguardos</div><div style=\"display:flex;gap:6px\"><div style=\"flex:1\"><div class=\"rg-lbl\">Desde</div><input type=\"date\" id=\"rgFolDesde\"></div><div style=\"flex:1\"><div class=\"rg-lbl\">Hasta</div><input type=\"date\" id=\"rgFolHasta\"></div></div>"
    + "<div style=\"display:flex;gap:6px\"><select id=\"rgFolTipo\"><option value=\"\">Tipo: todos</option><option value=\"Individual\">Individuales</option><option value=\"Colectivo\">Colectivos (kits)</option></select><select id=\"rgFolEstado\"><option value=\"\">Estado: todos</option><option>Abierto</option><option>Cerrado</option><option>Anulado</option></select></div>"
    + "<input type=\"text\" id=\"rgFolQ\" placeholder=\"Trabajador, líder, cuadrilla, kit o folio…\" onkeydown=\"if(event.key==='Enter'){rgCargarFolios();}\"><button class=\"btn b-blue\" id=\"rgBtnFol\" onclick=\"rgCargarFolios()\">🔎 Buscar</button><div id=\"rgFolResumen\"></div></div><div id=\"rgFolLista\"></div></div>"
    // ── Cuadrillas ──
    + "<div id=\"rgT4\" style=\"display:none\">" + (g ? "<div class=\"card\"><button class=\"btn b-ok\" onclick=\"rgCuadrillaEditar(null)\">➕ Nueva cuadrilla</button></div>" : "") + "<div id=\"rgCuadrillas\"></div></div>"
    // ── Kits ──
    + (g ? "<div id=\"rgT2\" style=\"display:none\"><div class=\"card\"><button class=\"btn b-ok\" onclick=\"rgKitEditar(null)\">➕ Nuevo kit</button></div><div id=\"rgKitsAdmin\"></div></div>" : "")
    + "<div id=\"rgModal\"><div class=\"rg-caja\" id=\"rgModalCaja\"></div></div>";
  var div = document.createElement("div"); div.id = "resguardoScreen"; div.style.cssText = "display:none;padding:10px"; div.innerHTML = html;
  rgEl("appContent").appendChild(div);
  var ov = rgEl("rgActaOverlay"); if (!ov) { ov = document.createElement("div"); ov.id = "rgActaOverlay"; document.body.appendChild(ov); }
  RG.construido = true; RG.construidoPara = quien;
}

function rgGoTab(n) {
  if (n === 2 && !rgGestion()) n = 0;
  RG.tab = n;
  for (var i = 0; i <= 4; i++) { var p = rgEl("rgT" + i), b = rgEl("rgB" + i); if (p) p.style.display = (i === n) ? "block" : "none"; if (b) b.className = "btn " + (i === n ? "b-ok" : "b-sec") + " b-sm"; }
  if (n === 1) rgCargarLista();
  if (n === 2) rgRenderKitsAdmin();
  if (n === 3) rgFoliosInit();
  if (n === 4) rgCargarCuadrillas();
}

// ── catálogo (herramientas, personal, kits) ──
function rgCargarCatalogo() {
  return gasPost("resguardoCatalogo", {}).then(function (r) {
    RG.cat = r;
    if (!rgEl("rgPrevista").value) rgEl("rgPrevista").value = rgSumarDias(r.hoy, 7);
    rgRenderKits(); rgRenderKitsAdmin(); rgRenderExtras(); rgRenderResumen(); rgCargarAlerta();
    gasPost("cuadrillaLista", {}).then(function (c) { RG.cua = c; rgRenderCuadrillaSel(); rgRenderCuadrillas(); }).catch(function () {});
    return r;
  }).catch(function (e) { rgToast(e.message, "err"); });
}
function rgDias(n) { if (RG.cat) rgEl("rgPrevista").value = rgSumarDias(RG.cat.hoy, n); }
function rgDisp(codigo) { var h = RG.cat && RG.cat.herramientas.filter(function (x) { return x.codigo === codigo; })[0]; return h ? h : null; }

// ── líder ──
function rgLiderBuscar() {
  var q = rgTxt(rgEl("rgLiderBuscar").value).toLowerCase(), box = rgEl("rgLiderSug");
  if (!q || !RG.cat) { box.style.display = "none"; return; }
  var r = RG.cat.personal.filter(function (p) { return p.nombre.toLowerCase().indexOf(q) >= 0 || p.codigo.toLowerCase().indexOf(q) >= 0 || (/^\d{1,4}$/.test(q) && p.codigo.toLowerCase().slice(-Math.max(3, q.length)) === ("000" + parseInt(q, 10)).slice(-Math.max(3, q.length))); }).slice(0, 8);
  box.innerHTML = r.map(function (p) { return "<div onclick=\"rgLiderElegir('" + rgH(esc(p.codigo)) + "')\"><b>" + rgH(p.nombre) + "</b> <span class=\"rg-sub\">" + rgH(p.codigo) + " · " + rgH(p.cargo) + "</span></div>"; }).join("") || "<div class=\"rg-sub\">Sin resultados</div>";
  box.style.display = "block";
}
function rgLiderElegir(codigo) {
  var p = RG.cat.personal.filter(function (x) { return x.codigo === codigo; })[0]; if (!p) return;
  RG.lider = p; rgEl("rgLiderSug").style.display = "none"; rgEl("rgLiderBuscar").value = "";
  rgEl("rgLiderSel").innerHTML = "✔ Líder: <b>" + rgH(p.nombre) + "</b> (" + rgH(p.codigo) + ")"; rgRenderResumen();
}

// ── kits y herramientas sueltas ──
function rgNecesidad() {   // { codigo: cantidadNecesaria } entre kits elegidos y sueltas
  var need = {};
  RG.kits.forEach(function (kc) { var k = RG.cat.kits.filter(function (x) { return x.codigo === kc; })[0]; if (k) k.items.forEach(function (it) { need[it.c] = (need[it.c] || 0) + it.q; }); });
  RG.extras.forEach(function (e) { need[e.codigo] = (need[e.codigo] || 0) + e.cantidad; });
  return need;
}
function rgFaltantes() {
  var need = rgNecesidad(), out = [];
  for (var c in need) { var h = rgDisp(c); if (h && h.disponible !== null && h.disponible < need[c]) out.push(h.descripcion + ": necesita " + need[c] + ", hay " + h.disponible); }
  return out;
}
function rgRenderKits() {
  var e = rgEl("rgKitsLista"); if (!e || !RG.cat) return;
  var kits = RG.cat.kits.filter(function (k) { return k.estado === "Activo"; });
  if (!kits.length) { e.innerHTML = "<div class=\"empty\"><p>Todavía no hay kits." + (rgGestion() ? " Crea uno en la pestaña 🧰 Kits." : " Pídele a un supervisor que los cree.") + "</p></div>"; return; }
  e.innerHTML = kits.map(function (k) {
    var marcado = RG.kits.indexOf(k.codigo) >= 0;
    var faltan = []; k.items.forEach(function (it) { var h = rgDisp(it.c); if (h && h.disponible !== null && h.disponible < it.q) faltan.push(h.descripcion + " (hay " + h.disponible + ")"); });
    return "<label class=\"rg-card\" style=\"display:block;cursor:pointer;" + (marcado ? "background:#EBF7ED" : "") + "\"><input type=\"checkbox\" style=\"width:auto;margin-right:8px\" " + (marcado ? "checked" : "") + " onchange=\"rgToggleKit('" + rgH(esc(k.codigo)) + "',this.checked)\">"
      + "<b>" + rgH(k.nombre) + "</b> <span class=\"rg-sub\">" + rgH(k.codigo) + " · " + rgH(k.contenedor) + " · " + k.items.length + " herramientas</span>"
      + (faltan.length ? "<div class=\"rg-sub\" style=\"color:#C00000\">⚠ No disponible completo: " + rgH(faltan.join("; ")) + "</div>" : "<div class=\"rg-sub\" style=\"color:#375623\">✔ Disponible completo</div>") + "</label>";
  }).join("");
}
function rgToggleKit(codigo, on) { var i = RG.kits.indexOf(codigo); if (on && i < 0) RG.kits.push(codigo); if (!on && i >= 0) RG.kits.splice(i, 1); rgRenderResumen(); }
function rgBuscarHerr(q) {
  q = rgTxt(q).toLowerCase(); if (!q || !RG.cat) return [];
  return RG.cat.herramientas.filter(function (h) { return h.descripcion.toLowerCase().indexOf(q) >= 0 || h.codigo.toLowerCase().indexOf(q) >= 0; }).slice(0, 8);
}
function rgSugHerr(boxId, q, fn) {
  var box = rgEl(boxId), r = rgBuscarHerr(q);
  if (!q) { box.style.display = "none"; return; }
  box.innerHTML = r.map(function (h) { return "<div onclick=\"" + fn + "('" + rgH(esc(h.codigo)) + "')\"><b>" + rgH(h.descripcion) + "</b> <span class=\"rg-sub\">" + rgH(h.codigo) + " · disp. " + (h.disponible === null ? "—" : h.disponible) + "</span></div>"; }).join("") || "<div class=\"rg-sub\">Sin resultados</div>";
  box.style.display = "block";
}
function rgExtraBuscar() { rgSugHerr("rgExtraSug", rgEl("rgExtraBuscar").value, "rgExtraAgregar"); }
function rgExtraAgregar(codigo) {
  var h = rgDisp(codigo); if (!h) return;
  var ex = RG.extras.filter(function (x) { return x.codigo === codigo; })[0];
  if (ex) ex.cantidad += 1; else RG.extras.push({ codigo: codigo, descripcion: h.descripcion, cantidad: 1 });
  rgEl("rgExtraSug").style.display = "none"; rgEl("rgExtraBuscar").value = ""; rgRenderExtras(); rgRenderResumen();
}
function rgExtraCant(i, v) { var n = parseInt(v, 10); if (!(n >= 1)) n = 1; RG.extras[i].cantidad = n; rgRenderResumen(); rgRenderKits(); }
function rgExtraQuitar(i) { RG.extras.splice(i, 1); rgRenderExtras(); rgRenderResumen(); rgRenderKits(); }
function rgRenderExtras() {
  var e = rgEl("rgExtras"); if (!e) return;
  e.innerHTML = RG.extras.map(function (x, i) { return "<div class=\"rg-fila\"><div style=\"flex:1\"><b>" + rgH(x.descripcion) + "</b><div class=\"rg-sub\">" + rgH(x.codigo) + "</div></div><input type=\"number\" min=\"1\" value=\"" + x.cantidad + "\" onchange=\"rgExtraCant(" + i + ",this.value)\"><button class=\"btn b-danger b-sm\" style=\"width:auto\" onclick=\"rgExtraQuitar(" + i + ")\">✖</button></div>"; }).join("");
}
function rgRenderResumen() {
  var e = rgEl("rgResumen"); if (!e || !RG.cat) return;
  var need = rgNecesidad(), piezas = 0, lineas = 0; for (var c in need) { piezas += need[c]; lineas++; }
  var f = rgFaltantes();
  e.innerHTML = "<span class=\"rg-chip\">" + RG.kits.length + " kit(s)</span><span class=\"rg-chip\">" + RG.extras.length + " suelta(s)</span><span class=\"rg-chip\">" + lineas + " herramientas distintas · " + piezas + " piezas</span>"
    + (RG.lider ? "<span class=\"rg-chip\">Líder: " + rgH(RG.lider.nombre) + "</span>" : "<span class=\"rg-chip\" style=\"background:#FFF2CC\">Falta elegir al líder</span>")
    + (f.length ? "<div class=\"rg-sub\" style=\"color:#C00000;margin-top:4px\">⚠ Sin unidades suficientes: " + rgH(f.join("; ")) + "</div>" : "");
}

// ── despachar ──
function rgDespachar() {
  if (!RG.lider) { rgToast("Elige primero al líder responsable.", "warn"); return; }
  if (!RG.kits.length && !RG.extras.length) { rgToast("Elige al menos un kit o una herramienta.", "warn"); return; }
  var f = rgFaltantes(); if (f.length && !confirm("Hay herramientas sin unidades suficientes:\n\n" + f.join("\n") + "\n\n¿Intentar de todos modos? (el sistema lo rechazará si no hay)")) return;
  if (!RG.idem) RG.idem = "rg" + Date.now() + Math.random().toString(36).slice(2, 7);
  var p = { lider: RG.lider.codigo, cuadrilla: rgTxt(rgEl("rgCuadrilla").value), kits: RG.kits.slice(), extras: RG.extras.map(function (x) { return { codigo: x.codigo, cantidad: x.cantidad }; }),
    fechaPrevista: rgEl("rgPrevista").value, observaciones: rgTxt(rgEl("rgObs").value), idemKey: RG.idem };
  var o = rgBloq("rgBtnDespachar", "⏳ Despachando…"); if (!o.ok) return;
  gasPost("resguardoCrear", p).then(function (r) {
    RG.ultimoFolio = r.folio; RG.idem = "";
    rgEl("rgResultado").innerHTML = "<div class=\"card\" style=\"border-left:6px solid #375623\"><div class=\"rg-sub\">" + (r.duplicadoBloqueado ? "Ya estaba registrado (no se duplicó)" : "✔ Resguardo registrado") + "</div><div class=\"rg-folio\">" + rgH(r.folioCorto) + "</div>"
      + "<div class=\"rg-sub\">" + rgH(r.lider) + " · " + r.lineas + " líneas · " + r.piezas + " piezas · préstamo " + rgH(r.idPrestamo) + "</div>"
      + "<button class=\"btn b-blue\" style=\"margin-top:8px\" onclick=\"rgVerActa('" + rgH(esc(r.folio)) + "')\">🖨 Imprimir acta de resguardo</button><button class=\"btn b-sec\" onclick=\"rgNuevoDespacho()\">➕ Nuevo despacho</button></div>";
    rgToast("Folio " + r.folioCorto + " registrado", "ok");
    return rgCargarCatalogo();
  }).catch(function (e) { rgToast(e.message, "err"); }).then(function () { rgLibera(o, "rgBtnDespachar"); });
}
function rgNuevoDespacho() {
  RG.lider = null; RG.kits = []; RG.extras = []; RG.idem = "";
  rgEl("rgLiderSel").innerHTML = ""; rgEl("rgCuadrilla").value = ""; if (rgEl("rgCuadrillaSel")) rgEl("rgCuadrillaSel").value = ""; rgEl("rgObs").value = ""; rgEl("rgResultado").innerHTML = ""; rgEl("rgPrevista").value = RG.cat ? rgSumarDias(RG.cat.hoy, 7) : "";
  rgRenderKits(); rgRenderExtras(); rgRenderResumen(); window.scrollTo(0, 0);
}

// ── en campo ──
function rgCargarLista() {
  var p = { estado: rgEl("rgFiltroEstado").value };
  return gasPost("resguardoLista", p).then(function (r) { RG.lista = r; rgFiltrarLista(); }).catch(function (e) { rgToast(e.message, "err"); });
}
function rgCargarAlerta() {
  return gasPost("resguardoLista", { estado: "Abierto" }).then(function (r) {
    var e = rgEl("rgAlerta"); if (!e) return;
    var v = r.resumen.vencidos, p = r.resumen.porVencer;
    e.innerHTML = (v || p) ? "<div onclick=\"rgGoTab(1)\" style=\"cursor:pointer;background:" + (v ? "#FDECEA" : "#FFF7E0") + ";border-left:5px solid " + (v ? "#C00000" : "#E69500") + ";border-radius:6px;padding:9px;margin-bottom:8px;font-size:13px\"><b>" + (v ? "⚠ " + v + " resguardo(s) VENCIDO(S)" : "") + (v && p ? " · " : "") + (p ? "⏰ " + p + " por vencer (2 días o menos)" : "") + "</b><div class=\"rg-sub\">Toca para verlos en 📦 En campo</div></div>" : "";
  }).catch(function () {});
}
function rgFiltrarLista() {
  var r = RG.lista, e = rgEl("rgLista"); if (!r || !e) return;
  var q = rgTxt(rgEl("rgFiltroQ").value).toLowerCase();
  var lista = r.resguardos.filter(function (x) { return !q || (x.folioCorto + " " + x.folio + " " + x.lider + " " + x.codigoLider + " " + x.cuadrilla + " " + x.kits).toLowerCase().indexOf(q) >= 0; });
  rgEl("rgResumenLista").innerHTML = "<span class=\"rg-chip\">En campo " + r.resumen.abiertos + "</span>" + (r.resumen.vencidos ? "<span class=\"rg-chip\" style=\"background:#F8CBAD\">Vencidos " + r.resumen.vencidos + "</span>" : "") + (r.resumen.porVencer ? "<span class=\"rg-chip\" style=\"background:#FFE699\">Por vencer " + r.resumen.porVencer + "</span>" : "");
  if (!lista.length) { e.innerHTML = "<div class=\"empty\"><div class=\"ei\">📦</div><p>No hay resguardos con ese filtro</p></div>"; return; }
  e.innerHTML = lista.map(function (x) {
    var abierto = x.estado !== "Cerrado", f = rgH(esc(x.folio));
    var dev = !abierto ? "Cerrado" : (x.fechaPrevista ? (x.vencido ? "<b style=\"color:#C00000\">VENCIDO hace " + Math.abs(x.diasRestantes) + " día(s)</b> (" + rgH(x.fechaPrevista) + ")" : (x.porVencer ? "<b style=\"color:#B26A00\">Por vencer: " + (x.diasRestantes === 0 ? "vence hoy" : "faltan " + x.diasRestantes + " día(s)") + "</b> (" + rgH(x.fechaPrevista) + ")" : "Devolución: " + rgH(x.fechaPrevista) + " (faltan " + x.diasRestantes + " día(s))")) : "Sin fecha de devolución");
    var botones = "<div style=\"margin-top:6px;display:flex;gap:5px;flex-wrap:wrap\">"
      + (abierto ? "<button class=\"btn b-ok b-sm\" style=\"width:auto\" onclick=\"rgDevolverTodo('" + f + "')\">✅ Devolver todo</button><button class=\"btn b-warn b-sm\" style=\"width:auto\" onclick=\"rgDevolverExcep('" + f + "')\">↩ Con excepciones</button>" : "")
      + (abierto && rgGestion() ? "<button class=\"btn b-sec b-sm\" style=\"width:auto\" onclick=\"rgAgregarAbrir('" + f + "')\">➕ Agregar</button>" : "")
      + "<button class=\"btn b-blue b-sm\" style=\"width:auto\" onclick=\"rgVerActa('" + f + "')\">🖨 Acta</button>"
      + (rgGestion() && typeof asisFicha === "function" ? "<button class=\"btn b-sec b-sm\" style=\"width:auto\" onclick=\"asisFicha('" + rgH(esc(x.codigoLider)) + "')\">👤 Ficha del líder</button>" : "")
      + (abierto && rgGestion() ? "<button class=\"btn b-danger b-sm\" style=\"width:auto\" onclick=\"rgAnular('" + f + "')\">🚫 Anular</button>" : "") + "</div>";
    return "<div class=\"rg-card " + (!abierto ? "cerr" : (x.vencido ? "venc" : "")) + "\"><div class=\"rg-folio\">" + rgH(x.folioCorto) + " <span class=\"rg-sub\">" + rgH(x.parcial ? "Parcial" : x.estado) + "</span></div>"
      + "<div><b>" + rgH(x.lider) + "</b> <span class=\"rg-sub\">" + rgH(x.codigoLider) + "</span></div>"
      + "<div class=\"rg-sub\">" + rgH(x.cuadrilla || "Sin cuadrilla") + (x.kits ? " · Kit: " + rgH(x.kits) : "") + " · salió " + rgH(x.fechaSalida) + " " + rgH(x.horaSalida) + "</div>"
      + "<div class=\"rg-sub\">" + dev + " · pendientes " + x.pendientes + " de " + x.piezas + " piezas</div>" + botones + "</div>";
  }).join("");
}
function rgActaDirecta() { var v = rgTxt(rgEl("rgFolioDirecto").value); if (!v) { rgToast("Escribe el folio (ej: A1 o 23/11 A1).", "warn"); return; } rgVerActa(v); }

// ── acta imprimible ──
function rgLogo(h) { return typeof gtLogoHtml === "function" ? gtLogoHtml(h) : ""; }
function rgVerActa(folio) {
  gasPost("resguardoActa", { folio: folio }).then(function (a) {
    var porKit = {}, orden = [], ind = a.tipo === "Individual";
    a.lineas.forEach(function (l) { var k = ind ? (l.tipoItem === "Herramienta" ? "Herramientas" : (l.tipoItem || "Otros") + "s") : (l.kit ? "Kit " + l.kit : "Herramientas sueltas / agregadas"); if (!porKit[k]) { porKit[k] = []; orden.push(k); } porKit[k].push(l); });
    var filas = "", n = 0;
    orden.forEach(function (k) {
      filas += "<tr><td colspan=\"7\" style=\"background:#EBF7ED\"><b>" + rgH(k) + "</b></td></tr>";
      porKit[k].forEach(function (l) { n++; filas += "<tr><td>" + n + "</td><td>" + rgH(l.codigo) + "</td><td>" + rgH(l.descripcion) + "</td><td style=\"text-align:center\">" + l.cantidad + "</td><td></td><td style=\"text-align:center\">" + (l.pendiente ? "☐" : "✔ " + rgH(l.resultado || "")) + "</td><td>" + rgH(l.obs || "") + "</td></tr>"; });
    });
    var vacias = ""; for (var i = 0; i < 4; i++) vacias += "<tr><td>&nbsp;</td><td></td><td></td><td></td><td></td><td></td><td></td></tr>";
    var movs = (a.movimientos || []).filter(function (m) { return m.tipo === "Alta" || m.tipo === "Devolución" || m.tipo === "Anulación"; });
    var mov = movs.map(function (m) { return "<tr><td>" + rgH((m.fecha || "").slice(0, 16)) + "</td><td>" + (m.tipo === "Alta" ? "Agrega" : (m.tipo === "Devolución" ? "Retira / devuelve (" + rgH(m.resultado) + ")" : "Anulación")) + "</td><td>" + rgH(m.codigo) + "</td><td>" + rgH(m.descripcion) + "</td><td style=\"text-align:center\">" + rgH(m.cantidad) + "</td><td>" + rgH(m.motivo) + "</td><td>" + rgH(m.autoriza || m.por) + "</td></tr>"; }).join("");
    for (var j = Math.max(0, 10 - movs.length); j > 0; j--) mov += "<tr><td>&nbsp;</td><td></td><td></td><td></td><td></td><td></td><td></td></tr>";
    var proy = a.proyecto || {}, estadoTxt = a.estado === "Cerrado" ? "Cerrado (todo devuelto)" : (a.parcial ? "Abierto · devolución parcial" : "Abierto");
    rgEl("rgActaOverlay").innerHTML = "<div class=\"noprint\" style=\"display:flex;gap:8px;margin-bottom:10px;position:sticky;top:0;background:#fff;padding:6px 0\"><button class=\"btn b-blue\" onclick=\"window.print()\" style=\"flex:1\">🖨 Imprimir / guardar PDF</button><button class=\"btn b-sec\" onclick=\"rgCerrarActa()\" style=\"flex:1\">✖ Cerrar</button></div>"
      + "<div style=\"display:flex;justify-content:space-between;align-items:center\"><div style=\"font-size:11px;color:#555\">" + rgH(proy.nombre || "") + (proy.ubicacion ? " · " + rgH(proy.ubicacion) : "") + (proy.empresa ? " · " + rgH(proy.empresa) : "") + "</div>" + rgLogo(34) + "</div>"
      + "<div style=\"display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:8px\"><div style=\"font-size:18px;font-weight:bold;color:#1B4332\">" + (ind ? "COMPROBANTE DE PRÉSTAMO" : "ACTA DE RESGUARDO DE HERRAMIENTAS") + "</div><div style=\"font-size:22px;font-weight:bold\">" + rgH(a.folioCorto) + "</div></div>"
      + "<table><tr><th>Folio (llave)</th><td>" + rgH(a.folio) + "</td><th>Fecha y hora de entrega</th><td>" + rgH(a.fechaSalida) + " " + rgH(a.horaSalida) + "</td></tr>"
      + "<tr><th>" + (ind ? "Trabajador" : "Líder responsable") + "</th><td>" + rgH(a.lider) + "</td><th>" + (ind ? "Código del trabajador" : "Código del líder") + "</th><td>" + rgH(a.codigoLider) + "</td></tr>"
      + (ind ? "<tr><th>Préstamo</th><td>" + rgH(a.idPrestamo) + "</td><th>Entregado por</th><td>" + rgH(a.entregadoPor) + "</td></tr>"
             : "<tr><th>Cuadrilla / actividad</th><td>" + rgH(a.cuadrilla) + "</td><th>Devolución prevista</th><td>" + rgH(a.fechaPrevista || "—") + "</td></tr><tr><th>Kit(s)</th><td>" + rgH(a.kits || "—") + "</td><th>Entregado por</th><td>" + rgH(a.entregadoPor) + "</td></tr>")
      + "<tr><th>Estado actual</th><td colspan=\"3\">" + rgH(estadoTxt) + "</td></tr>"
      + (a.obs ? "<tr><th>Observaciones</th><td colspan=\"3\">" + rgH(a.obs) + "</td></tr>" : "") + "</table>"
      + "<div style=\"font-weight:bold;margin:4px 0\">" + (ind ? "Artículos entregados" : "Herramientas entregadas") + "</div>"
      + "<table><tr><th style=\"width:28px\">N.°</th><th>Código</th><th>Descripción</th><th style=\"width:42px\">Cant.</th><th style=\"width:90px\">Estado al entregar</th><th style=\"width:90px\">Devuelta</th><th style=\"width:90px\">Obs.</th></tr>" + filas + vacias + "</table>"
      + "<div style=\"font-size:11px\"><b>Declaración:</b> " + (ind ? "Recibo lo listado, en el estado indicado, y me responsabilizo de su uso adecuado y de su devolución. Reportaré de inmediato cualquier daño o pérdida." : "Recibo las herramientas listadas, en el estado indicado, y me responsabilizo de su custodia, uso adecuado y devolución en la fecha prevista. Reportaré de inmediato cualquier daño, pérdida o cambio.") + "</div>"
      + "<div class=\"firmas\"><div><b>ENTREGA · Almacén</b><br>Nombre, firma y fecha</div><div><b>RECIBE · " + (ind ? "Trabajador" : "Líder responsable") + "</b><br>Nombre, firma, código o DUI/DPI</div></div>"
      + (ind ? "" : "<div class=\"pagina2\"><div style=\"font-size:16px;font-weight:bold;color:#1B4332;margin:14px 0 6px\">MOVIMIENTOS DURANTE EL RESGUARDO — " + rgH(a.folioCorto) + "</div>"
      + "<table><tr><th>Fecha</th><th>Agrega / Retira</th><th>Código</th><th>Descripción</th><th>Cant.</th><th>Motivo</th><th>Autoriza (firma)</th></tr>" + mov + "</table>"
      + "<div style=\"font-weight:bold;margin:8px 0 4px\">Devolución final</div><table><tr><th>Fecha de devolución</th><td></td><th>Recibido por</th><td></td></tr><tr><th>Estado del set</th><td>☐ Completo &nbsp; ☐ Incompleto &nbsp; ☐ Con daños</td><th>Faltantes / daños</th><td></td></tr></table>"
      + "<div class=\"firmas\"><div><b>RECIBE · Almacén</b><br>Nombre, firma y fecha</div><div><b>DEVUELVE · Líder responsable</b><br>Nombre, firma, código o DUI/DPI</div></div></div>");
    rgEl("rgActaOverlay").style.display = "block"; rgEl("rgActaOverlay").scrollTop = 0; document.body.classList.add("imp-rg");
  }).catch(function (e) { rgToast(e.message, "err"); });
}
function rgCerrarActa() { var o = rgEl("rgActaOverlay"); if (o) o.style.display = "none"; document.body.classList.remove("imp-rg"); }

// ── administrar kits (Supervisor / Admin) ──
function rgRenderKitsAdmin() {
  var e = rgEl("rgKitsAdmin"); if (!e || !RG.cat) return;
  if (!RG.cat.kits.length) { e.innerHTML = "<div class=\"empty\"><div class=\"ei\">🧰</div><p>Aún no hay kits</p></div>"; return; }
  e.innerHTML = RG.cat.kits.map(function (k) {
    return "<div class=\"rg-card " + (k.estado === "Activo" ? "" : "cerr") + "\"><b>" + rgH(k.nombre) + "</b> <span class=\"rg-sub\">" + rgH(k.codigo) + " · " + rgH(k.contenedor) + " · " + rgH(k.estado) + "</span>"
      + "<div class=\"rg-sub\">" + k.items.map(function (it) { var h = rgDisp(it.c); return rgH((h ? h.descripcion : it.c) + " ×" + it.q); }).join(" · ") + "</div>"
      + "<button class=\"btn b-sec b-sm\" style=\"margin-top:6px\" onclick=\"rgKitEditar('" + rgH(esc(k.codigo)) + "')\">✏️ Editar</button></div>";
  }).join("");
}
function rgKitEditar(codigo) {
  var k = codigo ? RG.cat.kits.filter(function (x) { return x.codigo === codigo; })[0] : null;
  RG.kitEdit = k || { codigo: "", nombre: "", contenedor: "Cubeta", estado: "Activo", obs: "", items: [] };
  RG.kitNuevo = !k; RG.kitItems = RG.kitEdit.items.map(function (it) { var h = rgDisp(it.c); return { codigo: it.c, descripcion: h ? h.descripcion : it.c, cantidad: it.q }; });
  var opts = RG.cat.contenedores.map(function (c) { return "<option" + (c === RG.kitEdit.contenedor ? " selected" : "") + ">" + rgH(c) + "</option>"; }).join("");
  rgEl("rgModalCaja").innerHTML = "<div class=\"ctit\">" + (k ? "✏️ Editar kit " + rgH(k.codigo) : "➕ Nuevo kit") + "</div>"
    + "<div class=\"rg-lbl\">Código corto (para llamarlo fácil, ej. TORQ-1)</div><input type=\"text\" id=\"rgK_cod\" maxlength=\"24\" value=\"" + rgH(RG.kitEdit.codigo) + "\" " + (k ? "disabled" : "") + " style=\"text-transform:uppercase\">"
    + "<div class=\"rg-lbl\">Nombre descriptivo</div><input type=\"text\" id=\"rgK_nom\" maxlength=\"60\" value=\"" + rgH(RG.kitEdit.nombre) + "\" placeholder=\"Ej: Kit de torqueo 1 (cubeta)\">"
    + "<div class=\"rg-lbl\">Contenedor</div><select id=\"rgK_cont\">" + opts + "</select>"
    + (k ? "<div class=\"rg-lbl\">Estado</div><select id=\"rgK_est\"><option" + (k.estado === "Activo" ? " selected" : "") + ">Activo</option><option" + (k.estado === "Inactivo" ? " selected" : "") + ">Inactivo</option></select>" : "")
    + "<div class=\"rg-lbl\">Observaciones</div><input type=\"text\" id=\"rgK_obs\" maxlength=\"300\" value=\"" + rgH(RG.kitEdit.obs) + "\">"
    + "<div class=\"rg-lbl\">Herramientas del kit</div><input type=\"text\" id=\"rgK_buscar\" placeholder=\"Buscar herramienta para agregar…\" autocomplete=\"off\" oninput=\"rgSugHerr('rgK_sug',this.value,'rgKitAgregar')\"><div class=\"rg-sug\" id=\"rgK_sug\"></div><div id=\"rgK_items\"></div>"
    + "<button class=\"btn b-ok\" id=\"rgBtnKit\" onclick=\"rgKitGuardar()\">💾 Guardar kit</button><button class=\"btn b-sec\" onclick=\"rgKitCerrar()\">Cancelar</button>";
  rgEl("rgModal").style.display = "flex"; rgKitRenderItems();
}
function rgKitCerrar() { rgEl("rgModal").style.display = "none"; }
function rgKitAgregar(codigo) {
  var h = rgDisp(codigo); if (!h) return;
  var ex = RG.kitItems.filter(function (x) { return x.codigo === codigo; })[0];
  if (ex) ex.cantidad += 1; else RG.kitItems.push({ codigo: codigo, descripcion: h.descripcion, cantidad: 1 });
  rgEl("rgK_sug").style.display = "none"; rgEl("rgK_buscar").value = ""; rgKitRenderItems();
}
function rgKitCant(i, v) { var n = parseInt(v, 10); RG.kitItems[i].cantidad = n >= 1 ? n : 1; }
function rgKitQuitar(i) { RG.kitItems.splice(i, 1); rgKitRenderItems(); }
function rgKitRenderItems() {
  rgEl("rgK_items").innerHTML = RG.kitItems.length ? RG.kitItems.map(function (x, i) { return "<div class=\"rg-fila\"><div style=\"flex:1\"><b>" + rgH(x.descripcion) + "</b><div class=\"rg-sub\">" + rgH(x.codigo) + "</div></div><input type=\"number\" min=\"1\" value=\"" + x.cantidad + "\" onchange=\"rgKitCant(" + i + ",this.value)\"><button class=\"btn b-danger b-sm\" style=\"width:auto\" onclick=\"rgKitQuitar(" + i + ")\">✖</button></div>"; }).join("") : "<div class=\"rg-sub\">Aún no hay herramientas en el kit.</div>";
}
function rgKitGuardar() {
  var p = { codigo: rgTxt(rgEl("rgK_cod").value).toUpperCase(), nombre: rgTxt(rgEl("rgK_nom").value), contenedor: rgEl("rgK_cont").value, observaciones: rgTxt(rgEl("rgK_obs").value),
    items: RG.kitItems.map(function (x) { return { codigo: x.codigo, cantidad: x.cantidad }; }), nuevo: RG.kitNuevo };
  if (rgEl("rgK_est")) p.estado = rgEl("rgK_est").value;
  var o = rgBloq("rgBtnKit", "⏳ Guardando…"); if (!o.ok) return;
  gasPost("kitGuardar", p).then(function (r) { rgToast("Kit " + r.codigo + (r.nuevo ? " creado" : " actualizado"), "ok"); rgKitCerrar(); return rgCargarCatalogo(); })
    .catch(function (e) { rgToast(e.message, "err"); }).then(function () { rgLibera(o, "rgBtnKit"); });
}

// ══════════ SESIÓN 2: devolver, agregar, anular ══════════
function rgRefrescarTodo() { rgCargarLista(); rgCargarCatalogo(); }
function rgDevolverTodo(folio) {
  if (!confirm("¿Recibir TODAS las herramientas pendientes de este folio, completas y en buen estado?")) return;
  gasPost("resguardoDevolver", { folio: folio, modo: "todo" }).then(function (r) {
    rgToast("Recibido " + r.folioCorto + ": " + r.devueltas + " renglón(es)" + (r.cerrado ? " · resguardo CERRADO" : ""), "ok"); rgRefrescarTodo();
  }).catch(function (e) { rgToast(e.message, "err"); });
}
function rgDevolverExcep(folio) {
  gasPost("resguardoActa", { folio: folio }).then(function (a) {
    RG.excFolio = folio;
    RG.excLineas = a.lineas.filter(function (l) { return l.pendiente; }).map(function (l) { return { idDetalle: l.idDetalle, descripcion: l.descripcion, codigo: l.codigo, cantidad: l.cantidad, kit: l.kit, resultado: "Devuelta", afectada: l.cantidad, obs: "" }; });
    if (!RG.excLineas.length) { rgToast("No quedan herramientas pendientes.", "warn"); return; }
    rgEl("rgModalCaja").innerHTML = "<div class=\"ctit\">↩ Devolución con excepciones · " + rgH(a.folioCorto) + "</div><div class=\"rg-sub\">Líder: " + rgH(a.lider) + ". Por defecto todo vuelve completo; cambia solo lo que no.</div>"
      + "<button class=\"btn b-sec b-sm\" style=\"margin:6px 0\" onclick=\"rgExcTodoDevuelto()\">✔ Marcar todo como devuelto</button><div id=\"rgExcLista\"></div>"
      + "<button class=\"btn b-ok\" id=\"rgBtnExc\" onclick=\"rgExcGuardar()\">💾 Registrar devolución</button><button class=\"btn b-sec\" onclick=\"rgKitCerrar()\">Cancelar</button>";
    rgEl("rgModal").style.display = "flex"; rgExcRender();
  }).catch(function (e) { rgToast(e.message, "err"); });
}
function rgExcRender() {
  rgEl("rgExcLista").innerHTML = RG.excLineas.map(function (l, i) {
    var malo = l.resultado === "Con daño" || l.resultado === "Pérdida";
    return "<div style=\"border-bottom:1px solid #eee;padding:6px 0\"><div style=\"font-size:13px\"><b>" + rgH(l.descripcion) + "</b> ×" + l.cantidad + " <span class=\"rg-sub\">" + rgH(l.kit ? "Kit " + l.kit : "Suelta") + "</span></div>"
      + "<select onchange=\"rgExcCambio(" + i + ",this.value)\" style=\"margin:4px 0\"><option" + (l.resultado === "Devuelta" ? " selected" : "") + " value=\"Devuelta\">✔ Devuelta en buen estado</option><option" + (l.resultado === "Sigue" ? " selected" : "") + " value=\"Sigue\">⏳ Sigue en campo</option><option" + (l.resultado === "Con daño" ? " selected" : "") + " value=\"Con daño\">⚠ Devuelta con daño</option><option" + (l.resultado === "Pérdida" ? " selected" : "") + " value=\"Pérdida\">✖ Pérdida</option></select>"
      + (malo ? "<div style=\"display:flex;gap:6px\">" + (l.cantidad > 1 ? "<input type=\"number\" min=\"1\" max=\"" + l.cantidad + "\" value=\"" + l.afectada + "\" style=\"width:70px\" onchange=\"RG.excLineas[" + i + "].afectada=parseInt(this.value,10)||1\" title=\"Unidades afectadas\">" : "") + "<input type=\"text\" maxlength=\"200\" placeholder=\"¿Qué pasó? (obligatorio)\" value=\"" + rgH(l.obs) + "\" oninput=\"RG.excLineas[" + i + "].obs=this.value\"></div>" : "") + "</div>";
  }).join("");
}
function rgExcCambio(i, v) { RG.excLineas[i].resultado = v; rgExcRender(); }
function rgExcTodoDevuelto() { RG.excLineas.forEach(function (l) { l.resultado = "Devuelta"; }); rgExcRender(); }
function rgExcGuardar() {
  for (var i = 0; i < RG.excLineas.length; i++) { var l = RG.excLineas[i]; if ((l.resultado === "Con daño" || l.resultado === "Pérdida") && rgTxt(l.obs).length < 3) { rgToast("Explica qué pasó con «" + l.descripcion + "».", "warn"); return; } }
  var p = { folio: RG.excFolio, modo: "excepciones", lineas: RG.excLineas.map(function (l) { return { idDetalle: l.idDetalle, resultado: l.resultado, cantidadAfectada: l.afectada, obs: rgTxt(l.obs) }; }) };
  var o = rgBloq("rgBtnExc", "⏳ Guardando…"); if (!o.ok) return;
  gasPost("resguardoDevolver", p).then(function (r) {
    rgToast("Devolución registrada " + r.folioCorto + (r.cerrado ? " · resguardo CERRADO" : " · quedan " + r.pendientes + " renglón(es) en campo") + (r.bajasCreadas ? " · " + r.bajasCreadas + " baja(s) por daño/pérdida" : ""), "ok");
    rgKitCerrar(); rgRefrescarTodo();
  }).catch(function (e) { rgToast(e.message, "err"); }).then(function () { rgLibera(o, "rgBtnExc"); });
}
function rgAgregarAbrir(folio) {
  RG.agFolio = folio; RG.agItems = [];
  rgEl("rgModalCaja").innerHTML = "<div class=\"ctit\">➕ Agregar herramientas al resguardo</div><div class=\"rg-sub\">Queda registrado con el motivo y quién autoriza.</div>"
    + "<input type=\"text\" id=\"rgAg_buscar\" placeholder=\"Buscar herramienta…\" autocomplete=\"off\" oninput=\"rgSugHerr('rgAg_sug',this.value,'rgAgElegir')\"><div class=\"rg-sug\" id=\"rgAg_sug\"></div><div id=\"rgAg_items\"></div>"
    + "<div class=\"rg-lbl\">Motivo (obligatorio)</div><input type=\"text\" id=\"rgAg_mot\" maxlength=\"200\" placeholder=\"Ej: Se necesita medir el tramo norte\">"
    + "<div class=\"rg-lbl\">Autorizado por</div><input type=\"text\" id=\"rgAg_aut\" maxlength=\"60\" value=\"" + rgH((typeof SESION !== "undefined" && SESION && SESION.nombre) || "") + "\">"
    + "<button class=\"btn b-ok\" id=\"rgBtnAg\" onclick=\"rgAgGuardar()\">💾 Agregar</button><button class=\"btn b-sec\" onclick=\"rgKitCerrar()\">Cancelar</button>";
  rgEl("rgModal").style.display = "flex"; rgAgRender();
}
function rgAgElegir(codigo) {
  var h = rgDisp(codigo); if (!h) return;
  var ex = RG.agItems.filter(function (x) { return x.codigo === codigo; })[0];
  if (ex) ex.cantidad += 1; else RG.agItems.push({ codigo: codigo, descripcion: h.descripcion, cantidad: 1 });
  rgEl("rgAg_sug").style.display = "none"; rgEl("rgAg_buscar").value = ""; rgAgRender();
}
function rgAgRender() {
  rgEl("rgAg_items").innerHTML = RG.agItems.length ? RG.agItems.map(function (x, i) { return "<div class=\"rg-fila\"><div style=\"flex:1\"><b>" + rgH(x.descripcion) + "</b><div class=\"rg-sub\">" + rgH(x.codigo) + "</div></div><input type=\"number\" min=\"1\" value=\"" + x.cantidad + "\" onchange=\"RG.agItems[" + i + "].cantidad=Math.max(1,parseInt(this.value,10)||1)\"><button class=\"btn b-danger b-sm\" style=\"width:auto\" onclick=\"RG.agItems.splice(" + i + ",1);rgAgRender()\">✖</button></div>"; }).join("") : "<div class=\"rg-sub\">Busca y elige las herramientas a agregar.</div>";
}
function rgAgGuardar() {
  if (!RG.agItems.length) { rgToast("Elige al menos una herramienta.", "warn"); return; }
  var mot = rgTxt(rgEl("rgAg_mot").value); if (mot.length < 3) { rgToast("Escribe el motivo.", "warn"); return; }
  var o = rgBloq("rgBtnAg", "⏳ Guardando…"); if (!o.ok) return;
  gasPost("resguardoAgregar", { folio: RG.agFolio, items: RG.agItems.map(function (x) { return { codigo: x.codigo, cantidad: x.cantidad }; }), motivo: mot, autorizadoPor: rgTxt(rgEl("rgAg_aut").value) }).then(function (r) {
    rgToast("Agregado a " + r.folioCorto + ": " + r.piezas + " pieza(s)", "ok"); rgKitCerrar(); rgRefrescarTodo();
  }).catch(function (e) { rgToast(e.message, "err"); }).then(function () { rgLibera(o, "rgBtnAg"); });
}
function rgAnular(folio) {
  var mot = prompt("Anular el resguardo " + folio + ".\nSolo se puede si no se ha devuelto nada. Escribe el motivo:"); if (mot === null) return;
  mot = rgTxt(mot); if (mot.length < 3) { rgToast("Escribe el motivo de la anulación.", "warn"); return; }
  gasPost("resguardoAnular", { folio: folio, motivo: mot }).then(function (r) { rgToast("Resguardo " + r.folioCorto + " anulado. Las herramientas vuelven a estar disponibles.", "ok"); rgRefrescarTodo(); })
    .catch(function (e) { rgToast(e.message, "err"); });
}

// ══════════ SESIÓN 3: folios (individuales y colectivos) ══════════
function rgFolioRapido() { var v = rgTxt(rgEl("rgFolioRapido").value); if (!v) { rgToast("Escribe el folio (ej: A1 o 23/11 A1).", "warn"); return; } rgVerActa(v); }
function rgFoliosInit() {
  var hoy = (RG.cat && RG.cat.hoy) || null;
  var poner = function (hoyIso) { if (!rgEl("rgFolDesde").value) rgEl("rgFolDesde").value = hoyIso; if (!rgEl("rgFolHasta").value) rgEl("rgFolHasta").value = hoyIso; rgCargarFolios(); };
  if (hoy) poner(hoy); else gasPost("resguardoCatalogo", {}).then(function (r) { RG.cat = r; poner(r.hoy); }).catch(function (e) { rgToast(e.message, "err"); });
}
function rgCargarFolios() {
  var p = { desde: rgEl("rgFolDesde").value, hasta: rgEl("rgFolHasta").value, tipo: rgEl("rgFolTipo").value, estado: rgEl("rgFolEstado").value, q: rgTxt(rgEl("rgFolQ").value) };
  var o = rgBloq("rgBtnFol", "⏳ Buscando…"); if (!o.ok) return;
  gasPost("folioLista", p).then(function (r) { RG.folios = r; rgRenderFolios(); })
    .catch(function (e) { rgToast(e.message, "err"); }).then(function () { rgLibera(o, "rgBtnFol"); });
}
function rgRenderFolios() {
  var r = RG.folios, e = rgEl("rgFolLista"); if (!r || !e) return;
  rgEl("rgFolResumen").innerHTML = "<span class=\"rg-chip\">" + r.resumen.total + " folio(s)</span><span class=\"rg-chip\" style=\"background:#DDEBF7\">Individuales " + r.resumen.individuales + "</span><span class=\"rg-chip\" style=\"background:#E2F0D9\">Colectivos " + r.resumen.colectivos + "</span><span class=\"rg-chip\" style=\"background:#FFF2CC\">Abiertos " + r.resumen.abiertos + "</span>";
  if (!r.folios.length) { e.innerHTML = "<div class=\"empty\"><div class=\"ei\">🔎</div><p>No hay folios con ese filtro</p></div>"; return; }
  e.innerHTML = r.folios.map(function (x) {
    var col = x.estado === "Anulado" ? "#C00000" : (x.estado === "Cerrado" ? "#777" : "#2D6A4F");
    var tipoCol = x.tipo === "Individual" ? "#DDEBF7" : "#E2F0D9";
    return "<div class=\"rg-card " + (x.estado === "Cerrado" || x.estado === "Anulado" ? "cerr" : "") + "\"><div class=\"rg-folio\">" + rgH(x.folioCorto) + " <span class=\"rg-chip\" style=\"background:" + tipoCol + "\">" + rgH(x.tipo) + "</span> <span class=\"rg-sub\" style=\"color:" + col + ";font-weight:bold\">" + rgH(x.estado) + "</span></div>"
      + "<div><b>" + rgH(x.nombre || "—") + "</b> <span class=\"rg-sub\">" + rgH(x.codigoTrabajador) + "</span></div>"
      + "<div class=\"rg-sub\">" + rgH(x.fecha) + " " + rgH(x.hora) + " · " + rgH(x.idPrestamo) + (x.cuadrilla ? " · " + rgH(x.cuadrilla) : "") + (x.kits ? " · Kit: " + rgH(x.kits) : "") + (x.piezas ? " · pendientes " + x.pendientes + " de " + x.piezas + " herramientas" : "") + (x.nota ? " · " + rgH(x.nota) : "") + "</div>"
      + (x.estado === "Anulado" ? "" : "<button class=\"btn b-blue b-sm\" style=\"margin-top:6px;width:auto\" onclick=\"rgVerActa('" + rgH(esc(x.folio)) + "')\">🖨 " + (x.tipo === "Individual" ? "Comprobante" : "Acta") + "</button>") + "</div>";
  }).join("");
}

// ── buscador por folio dentro de la pantalla de Devolución (la de siempre) ──
function rgInyectarBuscadorFolio() {
  try {
    var b = document.getElementById("btd"); if (!b || document.getElementById("rgBuscaFolioDev")) return;
    var div = document.createElement("div"); div.id = "rgBuscaFolioDev"; div.style.cssText = "margin-bottom:8px";
    div.innerHTML = "<div style=\"font-size:11px;color:#555;font-weight:bold;margin-bottom:2px\">🔎 O busca por folio (A1 de hoy, 23/11 A1…)</div><div style=\"display:flex;gap:6px\"><input type=\"text\" id=\"rgFolioDev\" placeholder=\"Ej: A1 o 23/11 A1\" autocomplete=\"off\" style=\"margin:0\" onkeydown=\"if(event.key==='Enter'){rgBuscarFolioDev();}\"><button class=\"btn b-blue\" style=\"width:auto;margin:0;padding:0 14px\" onclick=\"rgBuscarFolioDev()\">Buscar</button></div>";
    b.parentNode.insertBefore(div, b);
  } catch (e) {}
}
function rgBuscarFolioDev() {
  var v = rgTxt(rgEl("rgFolioDev").value); if (!v) return;
  var msg = document.getElementById("rd");
  gasPost("folioBuscar", { texto: v }).then(function (r) {
    if (typeof cargarPA === "function") cargarPA(r.codigoTrabajador, r.nombre);
    if (msg) { msg.innerHTML = "<div class=\"msg-ok\">🔎 Folio " + rgH(r.folioCorto) + " (" + rgH(r.tipo) + ") · " + rgH(r.nombre) + "</div>"; setTimeout(function () { msg.innerHTML = ""; }, 6000); }
  }).catch(function (e) { if (msg) msg.innerHTML = "<div class=\"msg-err\">❌ " + rgH(e.message) + "</div>"; });
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", rgInyectarBuscadorFolio); else rgInyectarBuscadorFolio();

// ══════════ SESIÓN 5: cuadrillas ══════════
function rgRenderCuadrillaSel() {
  var sel = rgEl("rgCuadrillaSel"); if (!sel) return;
  var c = RG.cua && RG.cua.cuadrillas || [];
  sel.style.display = c.length ? "" : "none";
  sel.innerHTML = "<option value=\"\">Elegir una cuadrilla…</option>" + c.map(function (x) { return "<option value=\"" + rgH(x.codigo) + "\">" + rgH(x.nombre) + " — líder " + rgH(x.liderNombre) + " (" + x.miembros.length + " personas)</option>"; }).join("");
}
function rgCuadrillaElegida(codigo) {
  var c = RG.cua && RG.cua.cuadrillas.filter(function (x) { return x.codigo === codigo; })[0]; if (!c) return;
  rgEl("rgCuadrilla").value = c.nombre;
  if (RG.cat && RG.cat.personal.some(function (p) { return p.codigo === c.liderCodigo; })) rgLiderElegir(c.liderCodigo);
}
function rgCargarCuadrillas() {
  return gasPost("cuadrillaLista", {}).then(function (r) { RG.cua = r; rgRenderCuadrillaSel(); rgRenderCuadrillas(); }).catch(function (e) { rgToast(e.message, "err"); });
}
function rgRenderCuadrillas() {
  var e = rgEl("rgCuadrillas"); if (!e || !RG.cua) return;
  if (!RG.cua.cuadrillas.length) { e.innerHTML = "<div class=\"empty\"><div class=\"ei\">👥</div><p>Todavía no hay cuadrillas" + (rgGestion() ? ". Crea la primera con ➕" : "") + "</p></div>"; return; }
  e.innerHTML = RG.cua.cuadrillas.map(function (c) {
    return "<div class=\"rg-card " + (c.estado === "Cerrada" ? "cerr" : "") + "\"><div class=\"rg-folio\" style=\"font-size:16px\">" + rgH(c.nombre) + " <span class=\"rg-sub\">" + rgH(c.codigo) + " · " + rgH(c.estado) + "</span></div>"
      + "<div class=\"rg-sub\">Líder: <b>" + rgH(c.liderNombre) + "</b>" + (c.actividad ? " · " + rgH(c.actividad) : "") + " · desde " + rgH(rgFechaLeg(c.inicio)) + " · " + c.miembros.length + " persona(s)</div>"
      + "<div class=\"rg-sub\" style=\"margin-top:4px\">" + c.miembros.map(function (m) { return (rgGestion() && typeof asisFicha === "function") ? "<a href=\"#\" onclick=\"asisFicha('" + rgH(esc(m.codigo)) + "');return false\">" + rgH(m.nombre) + "</a>" : rgH(m.nombre); }).join(" · ") + "</div>"
      + (rgGestion() ? "<button class=\"btn b-sec b-sm\" style=\"margin-top:6px;width:auto\" onclick=\"rgCuadrillaEditar('" + rgH(esc(c.codigo)) + "')\">✏️ Editar</button>" : "") + "</div>";
  }).join("");
}
function rgCuadrillaEditar(codigo) {
  var c = codigo ? RG.cua.cuadrillas.filter(function (x) { return x.codigo === codigo; })[0] : null;
  RG.cuaNueva = !c; RG.cuaSel = {}; (c ? c.miembros : []).forEach(function (m) { RG.cuaSel[m.codigo] = true; });
  var personal = RG.cua.personal, optLider = personal.map(function (p) { return "<option value=\"" + rgH(p.codigo) + "\"" + (c && c.liderCodigo === p.codigo ? " selected" : "") + ">" + rgH(p.nombre) + " (" + rgH(p.codigo) + ")</option>"; }).join("");
  rgEl("rgModalCaja").innerHTML = "<div class=\"ctit\">" + (c ? "✏️ Editar cuadrilla " + rgH(c.codigo) : "➕ Nueva cuadrilla") + "</div>"
    + "<div class=\"rg-lbl\">Código corto (ej. TORQ-1)</div><input type=\"text\" id=\"rgC_cod\" maxlength=\"24\" value=\"" + rgH(c ? c.codigo : "") + "\" " + (c ? "disabled" : "") + " style=\"text-transform:uppercase\">"
    + "<div class=\"rg-lbl\">Nombre</div><input type=\"text\" id=\"rgC_nom\" maxlength=\"60\" value=\"" + rgH(c ? c.nombre : "") + "\" placeholder=\"Ej: Torqueo 1\">"
    + "<div class=\"rg-lbl\">Líder</div><select id=\"rgC_lid\">" + optLider + "</select>"
    + "<div class=\"rg-lbl\">Actividad</div><input type=\"text\" id=\"rgC_act\" maxlength=\"100\" value=\"" + rgH(c ? c.actividad : "") + "\" placeholder=\"Ej: Torqueo de estructuras\">"
    + (c ? "<div class=\"rg-lbl\">Estado</div><select id=\"rgC_est\"><option" + (c.estado === "Activa" ? " selected" : "") + ">Activa</option><option" + (c.estado === "Cerrada" ? " selected" : "") + ">Cerrada</option></select>" : "")
    + "<div class=\"rg-lbl\">Integrantes (la persona que está en otra cuadrilla pasa a esta desde hoy)</div><input type=\"text\" id=\"rgC_buscar\" placeholder=\"Buscar persona…\" oninput=\"rgCuaRenderMiembros()\"><div id=\"rgC_lista\" style=\"max-height:230px;overflow-y:auto\"></div>"
    + "<button class=\"btn b-ok\" id=\"rgBtnCua\" onclick=\"rgCuaGuardar()\">💾 Guardar cuadrilla</button><button class=\"btn b-sec\" onclick=\"rgKitCerrar()\">Cancelar</button>";
  rgEl("rgModal").style.display = "flex"; rgCuaRenderMiembros();
}
function rgCuaRenderMiembros() {
  var q = rgTxt(rgEl("rgC_buscar").value).toLowerCase(), codigoEdit = RG.cuaNueva ? "" : rgEl("rgC_cod").value;
  rgEl("rgC_lista").innerHTML = RG.cua.personal.filter(function (p) { return !q || p.nombre.toLowerCase().indexOf(q) >= 0 || p.codigo.toLowerCase().indexOf(q) >= 0; }).map(function (p) {
    var otra = p.cuadrilla && p.cuadrilla !== codigoEdit ? " <span class=\"rg-sub\" style=\"color:#B26A00\">(ahora en " + rgH(p.cuadrillaNombre || p.cuadrilla) + ")</span>" : "";
    return "<label class=\"rg-fila\" style=\"cursor:pointer\"><input type=\"checkbox\" style=\"width:auto;margin:0\" " + (RG.cuaSel[p.codigo] ? "checked" : "") + " onchange=\"RG.cuaSel['" + rgH(esc(p.codigo)) + "']=this.checked\"><div style=\"flex:1\">" + rgH(p.nombre) + " <span class=\"rg-sub\">" + rgH(p.codigo) + "</span>" + otra + "</div></label>";
  }).join("") || "<div class=\"rg-sub\">Sin resultados</div>";
}
function rgCuaGuardar() {
  var p = { codigo: rgTxt(rgEl("rgC_cod").value).toUpperCase(), nombre: rgTxt(rgEl("rgC_nom").value), liderCodigo: rgEl("rgC_lid").value, actividad: rgTxt(rgEl("rgC_act").value), nuevo: RG.cuaNueva,
    miembros: Object.keys(RG.cuaSel).filter(function (k) { return RG.cuaSel[k]; }) };
  if (rgEl("rgC_est")) p.estado = rgEl("rgC_est").value;
  var o = rgBloq("rgBtnCua", "⏳ Guardando…"); if (!o.ok) return;
  gasPost("cuadrillaGuardar", p).then(function (r) {
    rgToast("Cuadrilla " + r.codigo + (r.nuevo ? " creada" : " actualizada") + " · " + r.miembros + " persona(s)" + (r.movidos.length ? " · pasaron de otra cuadrilla: " + r.movidos.join(", ") : ""), "ok");
    rgKitCerrar(); return rgCargarCuadrillas();
  }).catch(function (e) { rgToast(e.message, "err"); }).then(function () { rgLibera(o, "rgBtnCua"); });
}
// Resumen de kits en campo para WhatsApp
function rgTextoCampo() {
  var r = RG.lista; if (!r) return "";
  var proy = (typeof CONFIG !== "undefined" && CONFIG.nombreProyecto) ? CONFIG.nombreProyecto : "", abiertos = r.resguardos.filter(function (x) { return x.estado !== "Cerrado"; }), l = [];
  l.push("📦 *KITS EN CAMPO" + (proy ? " — " + proy : "") + "*"); l.push("📅 " + rgFechaLeg(r.hoy) + " · " + abiertos.length + " resguardo(s)"); 
  var linea = function (x) { return "• " + x.folioCorto + " — *" + x.lider + "*" + (x.cuadrilla ? " (" + x.cuadrilla + ")" : "") + (x.kits ? " · " + x.kits : "") + " · pendientes " + x.pendientes + "/" + x.piezas + (x.fechaPrevista ? " · devuelve " + x.fechaPrevista : ""); };
  var venc = abiertos.filter(function (x) { return x.vencido; }), pv = abiertos.filter(function (x) { return x.porVencer; }), resto = abiertos.filter(function (x) { return !x.vencido && !x.porVencer; });
  if (venc.length) { l.push(""); l.push("🔴 *VENCIDOS*"); venc.forEach(function (x) { l.push(linea(x) + " ⚠ hace " + Math.abs(x.diasRestantes) + " día(s)"); }); }
  if (pv.length) { l.push(""); l.push("🟠 *POR VENCER*"); pv.forEach(function (x) { l.push(linea(x) + " ⏰ " + (x.diasRestantes === 0 ? "hoy" : "en " + x.diasRestantes + " día(s)")); }); }
  if (resto.length) { l.push(""); l.push("🟢 *EN CAMPO*"); resto.forEach(function (x) { l.push(linea(x)); }); }
  if (!abiertos.length) { l.push(""); l.push("No hay resguardos abiertos."); }
  return l.join("\n");
}
function rgCopiarCampo() {
  var t = rgTextoCampo(); if (!t) { rgToast("Primero abre 📦 En campo.", "warn"); return; }
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { rgToast("Copiado. Pégalo en WhatsApp.", "ok"); }).catch(function () { rgToast("No se pudo copiar.", "err"); });
  else { var ta = document.createElement("textarea"); ta.value = t; ta.style.cssText = "position:fixed;left:-9999px"; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); rgToast("Copiado. Pégalo en WhatsApp.", "ok"); } catch (e) { rgToast("No se pudo copiar.", "err"); } document.body.removeChild(ta); }
}

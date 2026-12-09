// ══════════════════════════════════════════════════════════════
//  MÓDULO DE ASISTENCIA (v3.9.0 · Sesiones 4 y 5) — archivo: gt-22-asistencia.js
//  Marcar entrada/salida por QR (DUI/DPI) o tecleado, vista del día,
//  corte, permisos, reporte y parámetros. Todo pasa por el servidor
//  con la sesión (nada de asistencia se lee del Excel público).
//  Depende de: gt-01/gt-02 (gasPost, navLimpiarTodo, goTab, beep, SESION)
//  y de la librería ZXing que ya carga index.html.
// ══════════════════════════════════════════════════════════════
var ASIS = { dia: null, fecha: null, tab: 0, lector: null, cola: [], procesando: false, ultimo: { codigo: "", ts: 0 }, feed: [], modo: "auto", filtro: "", permCodigo: "", construido: false, timerRefresco: null, modoElegido: false, timerBanner: null, buscaHoy: "", permLista: null, filtroCua: "" };

if (typeof NAV_PANTALLAS_MODULO !== "undefined" && NAV_PANTALLAS_MODULO.indexOf("asistenciaScreen") < 0) NAV_PANTALLAS_MODULO.push("asistenciaScreen");
// Si otro módulo cierra la cámara (stopQR), también se cierra la de asistencia.
(function () {
  var orig = window.stopQR;
  if (typeof orig === "function") window.stopQR = function () { try { orig(); } catch (e) {} try { asisDetenerCamara(); } catch (e) {} };
})();

// ── utilidades ──
function asisH(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
// El servidor actual no tolera el signo "%" en los textos (rompe la petición): se cambia por "﹪".
function asisTxt(s) { return String(s == null ? "" : s).replace(/%/g, "﹪").replace(/\s+/g, " ").trim(); }
function asisRol() {
  var r = ((typeof SESION !== "undefined" && SESION && SESION.rol) || "").toString().trim().toLowerCase();
  if (r === "admin" || r === "administrador") return "admin";
  if (r === "supervisor") return "supervisor";
  if (r === "solo lectura" || r === "sololectura" || r === "lectura") return "lectura";
  return "operador";
}
function asisEsAdmin() { return asisRol() === "admin"; }
function asisEsGestion() { var r = asisRol(); return r === "admin" || r === "supervisor"; }
function asisFechaLeg(iso) { if (!iso) return ""; var p = iso.split("-"); return p[2] + "/" + p[1] + "/" + p[0]; }
function asisEl(id) { return document.getElementById(id); }
function asisToast(msg, tipo) {
  var t = asisEl("asisToast"); if (!t) return;
  t.textContent = msg; t.style.background = tipo === "err" ? "#C00000" : (tipo === "warn" ? "#B26A00" : "#375623");
  t.style.display = "block"; clearTimeout(t._h); t._h = setTimeout(function () { t.style.display = "none"; }, tipo === "err" ? 6000 : 3500);
}
function asisBloq(id, txt) { var b = asisEl(id); return (typeof _bloquearBoton === "function") ? { btn: b, ok: _bloquearBoton(b, id, txt) } : { btn: b, ok: true }; }
function asisLibera(o, id) { if (typeof _liberarBoton === "function") _liberarBoton(o.btn, id); }

// ── sonido, vibración y aviso grande ──
// Los celulares solo dejan sonar el audio si se "despierta" con un toque del usuario. Por eso el audio
// se activa al abrir el módulo / abrir la cámara / tocar ✅, y se reutiliza el mismo para todos los pitidos.
var ASIS_AUDIO = null;
function asisDesbloquearAudio() {
  try {
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    if (!ASIS_AUDIO) ASIS_AUDIO = new AC();
    if (ASIS_AUDIO.state === "suspended" && ASIS_AUDIO.resume) ASIS_AUDIO.resume();
    var o = ASIS_AUDIO.createOscillator(), g = ASIS_AUDIO.createGain(); g.gain.value = 0; o.connect(g); g.connect(ASIS_AUDIO.destination); o.start(); o.stop(ASIS_AUDIO.currentTime + 0.01);
  } catch (e) {}
}
function asisTonos(lista) {
  try {
    if (!ASIS_AUDIO) asisDesbloquearAudio();
    if (!ASIS_AUDIO) return;
    if (ASIS_AUDIO.state === "suspended" && ASIS_AUDIO.resume) ASIS_AUDIO.resume();
    var t0 = ASIS_AUDIO.currentTime;
    lista.forEach(function (n) {
      var o = ASIS_AUDIO.createOscillator(), g = ASIS_AUDIO.createGain();
      o.type = n[3] || "sine"; o.frequency.value = n[0];
      g.gain.setValueAtTime(0.0001, t0 + n[1]); g.gain.exponentialRampToValueAtTime(0.4, t0 + n[1] + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + n[1] + n[2]);
      o.connect(g); g.connect(ASIS_AUDIO.destination); o.start(t0 + n[1]); o.stop(t0 + n[1] + n[2] + 0.03);
    });
  } catch (e) {}
}
// 1 pitido agudo = entrada · 2 pitidos = salida · agudo+grave = entrada tarde · 2 graves = ya marcó (no se repitió) · zumbido largo = error
function asisSonar(tipo) {
  var T = { entrada: [[1100, 0, 0.16]], tarde: [[1100, 0, 0.14], [750, 0.2, 0.22]], salida: [[800, 0, 0.13], [800, 0.2, 0.13]], aviso: [[420, 0, 0.2, "triangle"], [420, 0.3, 0.2, "triangle"]], error: [[170, 0, 0.6, "sawtooth"]] };
  var V = { entrada: [90], tarde: [90, 60, 160], salida: [90, 60, 90], aviso: [200, 80, 200], error: [500] };
  asisTonos(T[tipo] || T.entrada);
  try { if (navigator.vibrate) navigator.vibrate(V[tipo] || [90]); } catch (e) {}
}
function asisBanner(color, linea1, linea2) {
  var b = asisEl("asisBanner"); if (!b) return;
  var fondo = { ok: "#2E7D32", warn: "#E69500", info: "#1565C0", err: "#C62828" }[color] || "#2E7D32";
  b.style.background = fondo;
  b.innerHTML = "<div style=\"font-size:19px;font-weight:bold\">" + asisH(linea1) + "</div><div style=\"font-size:15px;margin-top:3px\">" + asisH(linea2 || "") + "</div>";
  b.style.display = "block";
  clearTimeout(ASIS.timerBanner); ASIS.timerBanner = setTimeout(function () { b.style.display = "none"; }, color === "err" ? 4500 : 2500);
}

// ── abrir / cerrar ──
function abrirAsistencia() {
  asisDesbloquearAudio();
  navLimpiarTodo();
  var mm = asisEl("menuMas"); if (mm) mm.style.display = "none";
  var tabs = document.querySelector(".tabs"); if (tabs) tabs.style.display = "none";
  document.querySelectorAll("#appContent > .scr").forEach(function (s) { s.style.display = "none"; });
  asisConstruir();
  asisEl("asistenciaScreen").style.display = "block";
  asisGoTab(0);
  asisCargarDia(null);
}
function cerrarAsistencia() {
  asisDetenerCamara();
  var e = asisEl("asistenciaScreen"); if (e) e.style.display = "none";
  var tabs = document.querySelector(".tabs"); if (tabs) tabs.style.display = "flex";
  document.querySelectorAll("#appContent > .scr").forEach(function (s) { s.style.display = ""; });
  goTab(NAV_TAB_ACTUAL);
}

// ── construcción de la pantalla (una sola vez) ──
function asisConstruir() {
  var viejo = asisEl("asistenciaScreen");
  var quien = ((typeof SESION !== "undefined" && SESION && SESION.usuario) || "") + "|" + asisRol();
  if (viejo && ASIS.construido && ASIS.construidoPara === quien) return;   // misma persona y mismo rol: se reutiliza
  // otra persona o rol distinto (o primera vez): se reconstruye y se limpia lo anterior
  asisDetenerCamara();
  ASIS.dia = null; ASIS.fecha = null; ASIS.feed = []; ASIS.cola = []; ASIS.procesando = false; ASIS.permCodigo = ""; ASIS.rep = null; ASIS.filtro = ""; ASIS.modo = "auto"; ASIS.modoElegido = false;
  if (viejo) viejo.parentNode.removeChild(viejo);
  var g = asisEsGestion(), a = asisEsAdmin();
  var estilo = "<style>"
    + "#asistenciaScreen .asis-chip{display:inline-block;padding:4px 9px;border-radius:12px;font-size:11px;font-weight:bold;margin:2px 3px 2px 0;background:#EBF7ED;color:#1B4332}"
    + "#asistenciaScreen .asis-fila{border:1px solid #eee;border-left:5px solid #bbb;border-radius:6px;padding:8px 9px;margin-bottom:6px;background:#fff}"
    + "#asistenciaScreen .asis-Presente{border-left-color:#375623}#asistenciaScreen .asis-Tarde{border-left-color:#F4B942}#asistenciaScreen .asis-Falta{border-left-color:#C00000}"
    + "#asistenciaScreen .asis-Permiso{border-left-color:#2F75B5}#asistenciaScreen .asis-SinRegistro{border-left-color:#bbb}"
    + "#asistenciaScreen .asis-sub{font-size:11px;color:#666;margin-top:3px}#asistenciaScreen .asis-al{font-size:11px;color:#9C5700;margin-top:3px}"
    + "#asistenciaScreen .asis-feed{border-radius:6px;padding:8px 9px;margin-bottom:5px;font-size:12px;border-left:5px solid #375623;background:#EBF7ED}"
    + "#asistenciaScreen .asis-feed.warn{border-left-color:#F4B942;background:#FFF7E0}#asistenciaScreen .asis-feed.err{border-left-color:#C00000;background:#FCE4E4}#asistenciaScreen .asis-feed.info{border-left-color:#2F75B5;background:#EAF2FA}"
    + "#asistenciaScreen table{width:100%;border-collapse:collapse;font-size:11px}#asistenciaScreen th,#asistenciaScreen td{border-bottom:1px solid #eee;padding:5px 3px;text-align:center}"
    + "#asistenciaScreen th{background:#EBF7ED;color:#1B4332}#asistenciaScreen td:first-child,#asistenciaScreen th:first-child{text-align:left}"
    + "#asistenciaScreen .asis-lbl{font-size:11px;color:#555;margin:2px 0 2px;font-weight:bold}"
    + "#asisDocOverlay{position:fixed;inset:0;background:#fff;z-index:1002;overflow:auto;display:none;padding:12px}"
    + "#asisDocOverlay table{width:100%;border-collapse:collapse;font-size:12px;margin-bottom:10px}#asisDocOverlay th,#asisDocOverlay td{border:1px solid #333;padding:5px 6px;text-align:left}#asisDocOverlay th{background:#D9EAD3}"
    + "#asisDocOverlay .firmas{display:flex;gap:26px;margin-top:50px}#asisDocOverlay .firmas div{flex:1;border-top:1px solid #000;text-align:center;font-size:11px;padding-top:3px}"
    + "@media print{body.imp-asis>*:not(#asisDocOverlay){display:none!important}body.imp-asis #asisDocOverlay{position:static!important;display:block!important;padding:0}#asisDocOverlay .noprint{display:none!important}}"
    + "#asisModal{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:999;display:none;align-items:center;justify-content:center;padding:14px}"
    + "#asisModal .asis-caja{background:#fff;border-radius:10px;padding:14px;max-width:420px;width:100%;max-height:90vh;overflow:auto}"
    + "</style>";
  var html = estilo
    + "<div id=\"asisBanner\" style=\"display:none;position:fixed;top:0;left:0;right:0;z-index:1001;color:#fff;padding:14px 12px;text-align:center;box-shadow:0 3px 10px rgba(0,0,0,.35)\"></div>"
    + "<div id=\"asisToast\" style=\"display:none;position:fixed;left:12px;right:12px;bottom:14px;z-index:1000;color:#fff;padding:10px 12px;border-radius:8px;font-size:13px;font-weight:bold;text-align:center\"></div>"
    + "<div style=\"display:flex;justify-content:space-between;align-items:center;margin-bottom:10px\"><div class=\"ctit\" style=\"margin:0\">🕐 Asistencia</div>"
    + "<button class=\"btn b-sec\" style=\"padding:6px 12px;font-size:12px;width:auto\" onclick=\"cerrarAsistencia()\">← Volver</button></div>"
    + "<div style=\"display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap\">"
    + "<button class=\"btn b-ok b-sm\" id=\"asisB0\" style=\"flex:1\" onclick=\"asisGoTab(0)\">📷 Marcar</button>"
    + "<button class=\"btn b-sec b-sm\" id=\"asisB1\" style=\"flex:1\" onclick=\"asisGoTab(1)\">📋 Hoy</button>"
    + (g ? "<button class=\"btn b-sec b-sm\" id=\"asisB2\" style=\"flex:1\" onclick=\"asisGoTab(2)\">📝 Permisos</button><button class=\"btn b-sec b-sm\" id=\"asisB3\" style=\"flex:1\" onclick=\"asisGoTab(3)\">📊 Reporte</button>" : "")
    + (a ? "<button class=\"btn b-sec b-sm\" id=\"asisB4\" style=\"flex:1\" onclick=\"asisGoTab(4)\">⚙️ Ajustes</button>" : "")
    + "</div>"

    // ── Tab 0: marcar ──
    + "<div id=\"asisT0\">"
    + "<div class=\"card\"><div class=\"ctit\">¿Qué se registra?</div><div style=\"display:flex;gap:6px\">"
    + "<button class=\"btn b-ok b-sm\" id=\"asisM_auto\" style=\"flex:1\" onclick=\"asisSetModo('auto')\">⚡ Automático</button>"
    + "<button class=\"btn b-sec b-sm\" id=\"asisM_entrada\" style=\"flex:1\" onclick=\"asisSetModo('entrada')\">🟢 Entrada</button>"
    + "<button class=\"btn b-sec b-sm\" id=\"asisM_salida\" style=\"flex:1\" onclick=\"asisSetModo('salida')\">🔴 Salida</button></div>"
    + "<div id=\"asisModoTxt\" style=\"margin-top:7px;font-size:13px;font-weight:bold;color:#1B4332\"></div>"
    + "<div class=\"asis-sub\">Entrada: si ya tiene entrada, AVISA y no la repite. Salida: registra la salida. Automático: la 1.ª lectura es entrada; la 2.ª cuenta como salida solo si pasaron " + "varios minutos (ver Ajustes); antes solo avisa.</div></div>"
    + "<div class=\"card\"><div class=\"ctit\">Escanear QR del carnet (varias personas seguidas)</div>"
    + "<button class=\"btn b-blue\" id=\"asisBtnCam\" onclick=\"asisToggleCamara()\">📷 Abrir cámara</button>"
    + "<div class=\"qr-wrap\" id=\"asisQW\"><video id=\"asisQV\" autoplay playsinline muted></video><div class=\"qr-guide\"><span></span></div><div class=\"qr-lbl\">La cámara sigue abierta: pasa un carnet tras otro</div><div class=\"qr-flash\" id=\"asisQF\"></div></div>"
    + "<div class=\"ctit\" style=\"margin-top:6px\">O escribe el código, el DUI/DPI o el número</div>"
    + "<div style=\"display:flex;gap:6px\"><input type=\"text\" id=\"asisCodigo\" placeholder=\"Ej: 14, GT03/RECPER-014 o DUI/DPI\" autocomplete=\"off\" style=\"margin:0\" onkeydown=\"if(event.key==='Enter'){asisMarcarManual();}\">"
    + "<button class=\"btn b-ok\" id=\"asisBtnMarcar\" style=\"width:auto;margin:0;padding:0 16px\" onclick=\"asisMarcarManual()\">✅</button></div>"
    + (a ? "<details style=\"margin-top:10px\"><summary style=\"font-size:12px;font-weight:bold;color:#1B4332\">Ajuste del administrador (solo la próxima entrada)</summary>"
      + "<div class=\"asis-lbl\">Hora de inicio que cuenta (opcional)</div><input type=\"time\" id=\"asisHoraManual\">"
      + "<div class=\"asis-lbl\">Motivo del ajuste (obligatorio si pones hora)</div><input type=\"text\" id=\"asisMotivoManual\" maxlength=\"200\" placeholder=\"Ej: Esperó la charla de seguridad\"></details>" : "")
    + "</div>"
    + "<div class=\"card\"><div class=\"ctit\">Últimos registros</div><div id=\"asisFeed\"><div class=\"empty\"><div class=\"ei\">🕐</div><p>Aquí aparecen las lecturas</p></div></div></div>"
    + "<div class=\"card\"><div class=\"ctit\">Hoy</div><div id=\"asisMini\">Cargando…</div></div>"
    + "</div>"

    // ── Tab 1: hoy ──
    + "<div id=\"asisT1\" style=\"display:none\"><div class=\"card\">"
    + "<div class=\"asis-lbl\">Fecha</div><input type=\"date\" id=\"asisFecha\" onchange=\"asisCargarDia(this.value)\">"
    + "<div id=\"asisResumen\"></div>"
    + "<input type=\"text\" id=\"asisBuscarHoy\" placeholder=\"Buscar por nombre o código…\" autocomplete=\"off\" oninput=\"ASIS.buscaHoy=this.value;asisRenderHoy()\">"
    + "<select id=\"asisFiltroCua\" onchange=\"ASIS.filtroCua=this.value;asisRenderHoy()\"><option value=\"\">Cuadrilla: todas</option></select>"
    + "<select id=\"asisFiltro\" onchange=\"ASIS.filtro=this.value;asisRenderHoy()\"><option value=\"\">Ver: todos</option><option>Presente</option><option>Tarde</option><option>Falta</option><option>Permiso</option><option>Sin registro</option><option value=\"__sinsalida\">Sin hora de salida</option></select>"
    + "<div style=\"display:flex;gap:6px;flex-wrap:wrap\">"
    + "<button class=\"btn b-sec b-sm\" onclick=\"asisCargarDia(ASIS.fecha)\">🔄 Actualizar</button>"
    + (g ? "<button class=\"btn b-warn b-sm\" id=\"asisBtnCorte\" onclick=\"asisCorte()\">✂️ Cerrar asistencia (corte)</button>" : "")
    + "<button class=\"btn b-sec b-sm\" onclick=\"asisPDFDia()\">📄 PDF</button>"
    + (typeof asisCompartir === "function" ? "<button class=\"btn b-sec b-sm\" onclick=\"asisCompartir()\">📤 Compartir con fotos</button>" : "")
    + "<button class=\"btn b-sec b-sm\" onclick=\"asisCopiarDia('corto')\">📲 WhatsApp corto</button><button class=\"btn b-sec b-sm\" onclick=\"asisCopiarDia('detallado')\">📲 WhatsApp detallado</button></div></div>"
    + "<div id=\"asisLista\"></div></div>"

    // ── Tab 2: permisos ──
    + (g ? "<div id=\"asisT2\" style=\"display:none\"><div class=\"card\"><div class=\"ctit\">Registrar permiso (aunque la persona ya figure como falta)</div>"
      + "<div class=\"asis-lbl\">Trabajador</div><input type=\"text\" id=\"asisPermBuscar\" placeholder=\"Buscar por nombre o código…\" autocomplete=\"off\" oninput=\"asisPermBuscar()\">"
      + "<div id=\"asisPermSug\" style=\"display:none;border:1px solid #eee;border-radius:8px;max-height:180px;overflow-y:auto;margin-bottom:7px\"></div>"
      + "<div id=\"asisPermSel\" class=\"asis-sub\" style=\"margin-bottom:6px\"></div>"
      + "<div style=\"display:flex;gap:6px\"><div style=\"flex:1\"><div class=\"asis-lbl\">Desde</div><input type=\"date\" id=\"asisPermDesde\"></div><div style=\"flex:1\"><div class=\"asis-lbl\">Hasta (si son varios días)</div><input type=\"date\" id=\"asisPermHasta\"></div></div>"
      + "<div class=\"asis-lbl\">Tipo</div><select id=\"asisPermTipo\" onchange=\"asisPermTipoCambio()\"></select>"
      + "<div id=\"asisPermBoxSal\" style=\"display:none\"><div class=\"asis-lbl\">Hora a la que se retira</div><input type=\"time\" id=\"asisPermHoraSal\"></div>"
      + "<div id=\"asisPermBoxLleg\" style=\"display:none\"><div class=\"asis-lbl\">Hora a la que llegará (autorizada)</div><input type=\"time\" id=\"asisPermHoraLleg\"></div>"
      + "<div class=\"asis-lbl\">Motivo</div><textarea id=\"asisPermMotivo\" rows=\"2\" maxlength=\"300\" placeholder=\"Ej: Cita médica\"></textarea>"
      + "<div class=\"asis-lbl\">Detalle adicional (opcional; sale en la constancia)</div><textarea id=\"asisPermDetalle\" rows=\"2\" maxlength=\"300\" placeholder=\"Ej: Regresa mañana a su horario normal\"></textarea>"
      + "<div style=\"display:flex;gap:6px\"><div style=\"flex:1\"><div class=\"asis-lbl\">¿Cómo avisó?</div><select id=\"asisPermComo\"></select></div><div style=\"flex:1\"><div class=\"asis-lbl\">Hora del aviso</div><input type=\"time\" id=\"asisPermHora\"></div></div>"
      + "<div style=\"display:flex;gap:6px\"><div style=\"flex:1\"><div class=\"asis-lbl\">Goce</div><select id=\"asisPermGoce\"></select></div><div style=\"flex:1\"><div class=\"asis-lbl\">Autorizado por</div><input type=\"text\" id=\"asisPermAut\" maxlength=\"60\"></div></div>"
      + "<button class=\"btn b-ok\" id=\"asisBtnPerm\" onclick=\"asisRegistrarPermiso()\">✅ Registrar permiso</button></div>"
      + "<div class=\"card\"><div class=\"ctit\">Permisos registrados</div>"
      + "<div style=\"display:flex;gap:6px\"><div style=\"flex:1\"><div class=\"asis-lbl\">Desde</div><input type=\"date\" id=\"asisPLDesde\"></div><div style=\"flex:1\"><div class=\"asis-lbl\">Hasta</div><input type=\"date\" id=\"asisPLHasta\"></div></div>"
      + "<div style=\"display:flex;gap:6px\"><select id=\"asisPLTipo\"><option value=\"\">Tipo: todos</option></select><select id=\"asisPLEstado\"><option value=\"\">Estado: todos</option><option>Vigente</option><option>Anulado</option></select></div>"
      + "<input type=\"text\" id=\"asisPLQ\" placeholder=\"Trabajador, motivo o folio del permiso…\" onkeydown=\"if(event.key==='Enter'){asisCargarPermisos();}\"><button class=\"btn b-blue\" id=\"asisBtnPL\" onclick=\"asisCargarPermisos()\">🔎 Buscar</button><div id=\"asisPLResumen\"></div><div id=\"asisPermLista\"></div></div></div>" : "")

    // ── Tab 3: reporte ──
    + (g ? "<div id=\"asisT3\" style=\"display:none\"><div class=\"card\"><div class=\"ctit\">Reporte por rango</div>"
      + "<div style=\"display:flex;gap:6px\"><div style=\"flex:1\"><div class=\"asis-lbl\">Desde</div><input type=\"date\" id=\"asisRepDesde\"></div><div style=\"flex:1\"><div class=\"asis-lbl\">Hasta</div><input type=\"date\" id=\"asisRepHasta\"></div></div>"
      + "<input type=\"text\" id=\"asisRepQ\" placeholder=\"Filtrar por trabajador (opcional)\"><select id=\"asisRepCua\"><option value=\"\">Cuadrilla: todas</option></select>"
      + (typeof asisGenerarSemanal === "function" ? "<button class=\"btn b-blue\" id=\"asisBtnSem\" onclick=\"asisGenerarSemanal()\">📅 Vista semanal (día por día)</button>" : "")
      + "<button class=\"btn " + (typeof asisGenerarSemanal === "function" ? "b-sec" : "b-blue") + "\" id=\"asisBtnRep\" onclick=\"asisGenerarReporte()\">📊 Resumen por rango</button>"
      + "<div style=\"display:flex;gap:6px\"><button class=\"btn b-sec b-sm\" onclick=\"asisPDFReporte()\">📄 PDF</button><button class=\"btn b-sec b-sm\" onclick=\"asisCopiarReporte()\">📲 Copiar</button></div>"
      + "<div id=\"asisRepOut\"></div></div></div>" : "")

    // ── Tab 4: ajustes ──
    + (a ? "<div id=\"asisT4\" style=\"display:none\"><div class=\"card\"><div class=\"ctit\">Parámetros de asistencia</div>"
      + "<div class=\"asis-lbl\">Hora oficial de entrada</div><input type=\"time\" id=\"asisC_asisHoraEntrada\">"
      + "<div class=\"asis-lbl\">Tolerancia de entrada (minutos). Hasta aquí NO es tarde</div><input type=\"number\" min=\"1\" max=\"600\" id=\"asisC_asisTolEntrada\">"
      + "<div class=\"asis-lbl\">Hora del corte (solo informativa)</div><input type=\"time\" id=\"asisC_asisHoraCorte\">"
      + "<div class=\"asis-lbl\">Hora oficial de salida</div><input type=\"time\" id=\"asisC_asisHoraSalida\">"
      + "<div class=\"asis-lbl\">La hora extra empieza a contar desde (hora de salida real)</div><input type=\"time\" id=\"asisC_asisExtraDesde\">"
      + "<div class=\"asis-lbl\">Bloque de hora extra (minutos)</div><input type=\"number\" min=\"1\" max=\"600\" id=\"asisC_asisExtraBloque\">"
      + "<div class=\"asis-lbl\">Salida anticipada: antes de</div><input type=\"time\" id=\"asisC_asisSalidaAnticipada\">"
      + "<div class=\"asis-lbl\">Modo automático: minutos mínimos entre la entrada y la salida (antes de eso, una 2.ª lectura solo avisa)</div><input type=\"number\" min=\"1\" max=\"600\" id=\"asisC_asisMinSalida\">"
      + "<div class=\"asis-sub\" style=\"margin-bottom:8px\">Tarde: llegada posterior a la hora de entrada + tolerancia (los minutos se cuentan desde la hora oficial). Extra: solo si la salida llega a la hora indicada; se cuenta desde la hora oficial de salida en bloques completos y vale para pago cuando el Admin la autoriza.</div>"
      + "<button class=\"btn b-ok\" id=\"asisBtnCfg\" onclick=\"asisGuardarCfg()\">💾 Guardar parámetros</button></div></div>" : "")

    + "<div id=\"asisModal\"><div class=\"asis-caja\" id=\"asisModalCaja\"></div></div>";
  var div = document.createElement("div");
  div.id = "asistenciaScreen"; div.style.cssText = "display:none;padding:10px"; div.innerHTML = html;
  asisEl("appContent").appendChild(div);
  ASIS.construido = true; ASIS.construidoPara = quien;
}

function asisGoTab(n) {
  if (n === 2 && !asisEsGestion()) n = 0; if (n === 3 && !asisEsGestion()) n = 0; if (n === 4 && !asisEsAdmin()) n = 0;
  ASIS.tab = n;
  for (var i = 0; i <= 4; i++) {
    var p = asisEl("asisT" + i), b = asisEl("asisB" + i);
    if (p) p.style.display = (i === n) ? "block" : "none";
    if (b) b.className = "btn " + (i === n ? "b-ok" : "b-sec") + " b-sm";
  }
  if (n !== 0) asisDetenerCamara();
  if (n === 1) { asisRenderHoy(); if (ASIS.dia) asisCargarDia(ASIS.fecha); }   // se muestra lo que hay y se refresca con el servidor
  if (n === 2) { asisPermPrepararForm(); asisCargarPermisos(); }
  if (n === 3) asisRepPrepararFechas();
  if (n === 4) asisLlenarCfg();
}

// ── carga del día ──
function asisCargarDia(fecha) {
  var payload = {}; if (fecha) payload.fecha = fecha;
  return gasPost("asistenciaDia", payload).then(function (r) {
    ASIS.dia = r; ASIS.fecha = r.fecha;
    if (!ASIS.modoElegido) asisSetModo((r.horaServidor || "00:00") < "13:00" ? "entrada" : "salida", true);   // antes de la 1 p. m. = entrada; después = salida
    var f = asisEl("asisFecha"); if (f) f.value = r.fecha;
    asisRenderMini(); asisRenderHoy(); asisRenderPermisos(); asisLlenarCfg();
    return r;
  }).catch(function (e) { asisToast(e.message, "err"); });
}
function asisChips(c, esperados) {
  return "<span class=\"asis-chip\">Esperados " + esperados + "</span><span class=\"asis-chip\" style=\"background:#E2F0D9\">Presentes " + c.presente + "</span>"
    + "<span class=\"asis-chip\" style=\"background:#FFF2CC\">Tarde " + c.tarde + "</span><span class=\"asis-chip\" style=\"background:#F8CBAD\">Faltas " + c.falta + "</span>"
    + "<span class=\"asis-chip\" style=\"background:#DDEBF7\">Permisos " + c.permiso + "</span><span class=\"asis-chip\" style=\"background:#EEE\">Sin registro " + c.sinRegistro + "</span>"
    + (c.sinSalida ? "<span class=\"asis-chip\" style=\"background:#EEE\">Sin salida " + c.sinSalida + "</span>" : "");
}
function asisRenderMini() {
  var d = ASIS.dia, e = asisEl("asisMini"); if (!e || !d) return;
  e.innerHTML = asisChips(d.cuenta, d.esperados) + "<div class=\"asis-sub\">" + asisFechaLeg(d.fecha) + (d.corte ? " · corte hecho a las " + asisH(d.corte.hora) : " · sin corte todavía") + "</div>";
}

// ── marcar ──
function asisSetModo(m, porHora) {
  asisDesbloquearAudio();
  ASIS.modo = m; if (!porHora) ASIS.modoElegido = true;
  ["auto", "entrada", "salida"].forEach(function (k) { var b = asisEl("asisM_" + k); if (b) b.className = "btn " + (k === m ? "b-ok" : "b-sec") + " b-sm"; });
  var t = asisEl("asisModoTxt");
  if (t) t.textContent = "Modo actual: " + ({ auto: "⚡ AUTOMÁTICO", entrada: "🟢 ENTRADA", salida: "🔴 SALIDA" })[m] + (porHora ? " (elegido según la hora; puedes cambiarlo)" : "");
}
function asisMarcarManual() {
  asisDesbloquearAudio();
  var inp = asisEl("asisCodigo"); var v = asisTxt(inp.value);
  if (!v) { asisToast("Escribe un código, DUI/DPI o número.", "warn"); return; }
  inp.value = ""; asisEncolar(v, "manual"); inp.focus();
}
function asisEncolar(codigo, origen) { ASIS.cola.push({ codigo: codigo, origen: origen }); asisProcesarCola(); }
function asisProcesarCola() {
  if (ASIS.procesando || !ASIS.cola.length) return;
  ASIS.procesando = true;
  var it = ASIS.cola.shift();
  var payload = { codigo: asisTxt(it.codigo).slice(0, 60), tipo: ASIS.modo };
  if (asisEsAdmin() && ASIS.modo !== "salida") {
    var h = asisEl("asisHoraManual"), m = asisEl("asisMotivoManual");
    if (h && h.value) { payload.horaInicio = h.value; payload.motivo = asisTxt(m ? m.value : ""); h.value = ""; if (m) m.value = ""; }
  }
  gasPost("asistenciaMarcar", payload).then(function (r) { asisFeed(r, it); })
    .catch(function (e) { asisFeed({ ok: false, error: e.message }, it); })
    .then(function () { ASIS.procesando = false; asisProcesarCola(); asisRefrescoDiferido(); });
}
function asisFeed(r, it) {
  var cls = "", txt = "", hora = new Date().toTimeString().slice(0, 5);
  if (!r.ok) {
    cls = "err"; txt = "❌ <b>" + asisH(r.error || "Error") + "</b>";
    asisSonar("error"); asisBanner("err", "NO SE REGISTRÓ", r.error || "Error");
  } else if (r.duplicado) {
    cls = "info"; txt = "ℹ️ <b>" + asisH(r.nombre) + "</b><br>" + asisH(r.aviso);
    asisSonar("aviso"); asisBanner("info", "YA MARCÓ · no se registró otra vez", r.nombre + " — " + (r.aviso || ""));
  } else if (r.accion === "entrada") {
    var tarde = r.estado === "Tarde";
    cls = (tarde || (r.alertas && r.alertas.length)) ? "warn" : "";
    txt = "🟢 <b>" + asisH(r.nombre) + "</b> · Entrada " + asisH(r.horaCaptura) + (r.horaInicio !== r.horaCaptura ? " (inicio " + asisH(r.horaInicio) + ")" : "")
      + "<br>" + asisH(r.estado) + (r.minutosTarde ? " · " + r.minutosTarde + " min tarde" : "");
    asisSonar(tarde ? "tarde" : "entrada");
    asisBanner(tarde ? "warn" : "ok", tarde ? "ENTRADA REGISTRADA · TARDE " + r.minutosTarde + " min" : "✔ ENTRADA REGISTRADA", r.nombre + " · " + r.horaCaptura);
  } else {
    var anticipada = !!(r.alertas && r.alertas.indexOf("Salida anticipada") >= 0);
    cls = (r.alertas && r.alertas.length) ? "warn" : "";
    txt = "🔴 <b>" + asisH(r.nombre) + "</b> · Salida " + asisH(r.horaFin) + (r.minutosExtra ? "<br>Extra calculado: " + r.minutosExtra + " min" : "");
    asisSonar("salida");
    asisBanner(anticipada ? "warn" : "ok", anticipada ? "SALIDA REGISTRADA · ANTICIPADA" : "✔ SALIDA REGISTRADA", r.nombre + " · " + r.horaFin);
  }
  if (r.ok && !r.duplicado && r.alertas && r.alertas.length) txt += "<br><span style=\"color:#9C5700\">⚠ " + r.alertas.map(asisH).join(" · ") + "</span>";
  if (r.ok && !r.duplicado && r.aviso) txt += "<br><span style=\"color:#9C5700\">⚠ " + asisH(r.aviso) + "</span>";
  ASIS.feed.unshift({ cls: cls, html: txt, hora: hora });
  if (ASIS.feed.length > 12) ASIS.feed.pop();
  var e = asisEl("asisFeed"); if (!e) return;
  e.innerHTML = ASIS.feed.map(function (f) { return "<div class=\"asis-feed " + f.cls + "\"><span style=\"float:right;color:#888\">" + f.hora + "</span>" + f.html + "</div>"; }).join("");
}
function asisRefrescoDiferido() {
  clearTimeout(ASIS.timerRefresco);
  ASIS.timerRefresco = setTimeout(function () { if (!ASIS.cola.length && !ASIS.procesando) asisCargarDia(ASIS.dia && ASIS.dia.hoy === ASIS.fecha ? null : ASIS.fecha); }, 1500);
}

// ── cámara continua ──
function asisToggleCamara() {
  asisDesbloquearAudio();
  if (ASIS.lector) { asisDetenerCamara(); return; }
  if (typeof ZXing === "undefined") { asisToast("La cámara no está disponible (falta cargar la librería de QR).", "err"); return; }
  var wrap = asisEl("asisQW"), vid = asisEl("asisQV"), btn = asisEl("asisBtnCam");
  wrap.style.display = "block"; btn.textContent = "⏹ Cerrar cámara";
  var hints = new Map();
  hints.set(ZXing.DecodeHintType.POSSIBLE_FORMATS, [ZXing.BarcodeFormat.QR_CODE]);
  hints.set(ZXing.DecodeHintType.TRY_HARDER, true);
  ASIS.lector = new ZXing.BrowserQRCodeReader(hints);
  ASIS.lector.decodeFromVideoDevice(undefined, vid, function (result) {
    if (!result) return;
    var val = (result.getText() || "").trim(); if (!val) return;
    var ahora = Date.now();
    if (val === ASIS.ultimo.codigo && ahora - ASIS.ultimo.ts < 4000) return; // la misma lectura repetida
    ASIS.ultimo = { codigo: val, ts: ahora };
    var fl = asisEl("asisQF"); if (fl) { fl.classList.add("show"); setTimeout(function () { fl.classList.remove("show"); }, 250); }
    asisEncolar(val, "qr");
  });
}
function asisDetenerCamara() {
  if (ASIS.lector) { try { ASIS.lector.reset(); } catch (e) {} ASIS.lector = null; }
  var w = asisEl("asisQW"), v = asisEl("asisQV"), b = asisEl("asisBtnCam");
  if (w) w.style.display = "none"; if (v) { try { v.srcObject = null; } catch (e) {} } if (b) b.textContent = "📷 Abrir cámara";
}

// ── vista del día ──
function asisBadge(est) {
  var col = { Presente: "#375623", Tarde: "#B26A00", Falta: "#C00000", Permiso: "#2F75B5", "Sin registro": "#777" }[est] || "#777";
  return "<span class=\"badge\" style=\"background:" + col + ";color:#fff\">" + asisH(est) + "</span>";
}
function asisRenderHoy() {
  var d = ASIS.dia, cont = asisEl("asisLista"), res = asisEl("asisResumen"); if (!cont || !d) return;
  res.innerHTML = asisChips(d.cuenta, d.esperados) + "<div class=\"asis-sub\" style=\"margin-bottom:6px\">" + asisFechaLeg(d.fecha) + (d.corte ? " · corte a las " + asisH(d.corte.hora) + " (" + asisH(d.corte.por) + ")" : " · sin corte todavía") + "</div>";
  var selC = asisEl("asisFiltroCua");
  if (selC && d.porCuadrilla) {
    var hay = d.porCuadrilla.filter(function (g) { return g.codigo; });
    selC.style.display = hay.length ? "" : "none";
    selC.innerHTML = "<option value=\"\">Cuadrilla: todas</option>" + hay.map(function (g) { return "<option value=\"" + asisH(g.codigo) + "\"" + (ASIS.filtroCua === g.codigo ? " selected" : "") + ">" + asisH(g.nombre) + "</option>"; }).join("") + (d.porCuadrilla.some(function (g) { return !g.codigo; }) ? "<option value=\"__none\"" + (ASIS.filtroCua === "__none" ? " selected" : "") + ">Sin cuadrilla</option>" : "");
  }
  res.innerHTML += (d.porCuadrilla && d.porCuadrilla.some(function (g) { return g.codigo; }) ? "<div class=\"asis-sub\" style=\"margin-bottom:4px\">" + d.porCuadrilla.map(function (g) { return "<b>" + asisH(g.nombre) + "</b>: " + (g.presente + g.tarde) + "/" + g.esperados + (g.falta ? " · " + g.falta + " falta(s)" : "") + (g.permiso ? " · " + g.permiso + " perm." : ""); }).join("  |  ") + "</div>" : "");
  var qh = asisTxt(ASIS.buscaHoy || "").toLowerCase();
  var lista = d.trabajadores.filter(function (t) {
    if (qh && (t.nombre + " " + t.codigo + " " + (t.cargo || "") + " " + (t.cuadrillaNombre || "")).toLowerCase().indexOf(qh) < 0) return false;
    if (ASIS.filtroCua === "__none" && t.cuadrilla) return false;
    if (ASIS.filtroCua && ASIS.filtroCua !== "__none" && t.cuadrilla !== ASIS.filtroCua) return false;
    if (!ASIS.filtro) return true;
    if (ASIS.filtro === "__sinsalida") return t.sinSalida;
    return t.estado === ASIS.filtro;
  });
  if (!lista.length) { cont.innerHTML = "<div class=\"empty\"><div class=\"ei\">📋</div><p>No hay registros con ese filtro</p></div>"; return; }
  cont.innerHTML = lista.map(function (t, i) {
    var clase = "asis-" + t.estado.replace(" ", "");
    var horas = t.horaInicio ? ("Entrada: captura " + asisH((t.capEntrada || "").slice(0, 5)) + (t.horaInicio !== (t.capEntrada || "").slice(0, 5) ? " · <b>inicio " + asisH(t.horaInicio) + "</b>" : "")) : "";
    if (t.horaFin) horas += " &nbsp;|&nbsp; Salida: " + asisH(t.horaFin);
    var extras = [];
    if (t.minTarde) extras.push(t.minTarde + " min tarde");
    if (t.minExtra) extras.push("extra " + t.minExtra + " min" + (t.extraAut === "Sí" ? " ✔ autorizada (" + t.horasExtraRec + " h)" : " (sin autorizar)"));
    var al = t.alertas.slice(); if (t.sinSalida && d.fecha < d.hoy) al.push("Sin hora de salida");
    var permiso = t.permiso ? "<div class=\"asis-sub\">📝 " + asisH(t.permiso.tipo) + ": " + asisH(t.permiso.motivo) + " (" + asisH(t.permiso.goce) + ")</div>" : "";
    var parciales = (t.parciales || []).map(function (p) { return "<div class=\"asis-sub\">📝 " + asisH(p.tipo) + " " + asisH(p.horaSalida || p.horaLlegada || "") + " — " + asisH(p.motivo) + (asisEsGestion() ? " <a href=\"#\" onclick=\"asisConstancia('" + asisH(esc(p.id)) + "');return false\">🖨 Constancia</a>" : "") + "</div>"; }).join("");
    permiso += parciales;
    if (t.permiso && asisEsGestion()) permiso += "<div class=\"asis-sub\"><a href=\"#\" onclick=\"asisConstancia('" + asisH(esc(t.permiso.id)) + "');return false\">🖨 Constancia del permiso</a></div>";
    var btns = "";
    if (asisEsGestion() && (t.estado === "Falta" || t.estado === "Sin registro")) btns += "<button class=\"btn b-warn b-sm\" onclick=\"asisPermisoPara('" + asisH(esc(t.codigo)) + "')\">📝 Justificar con permiso</button>";
    else if (asisEsGestion()) btns += "<button class=\"btn b-sec b-sm\" onclick=\"asisPermisoPara('" + asisH(esc(t.codigo)) + "')\">📝 Permiso / salida anticipada</button>";
    if (asisEsGestion()) btns += "<button class=\"btn b-sec b-sm\" onclick=\"asisFicha('" + asisH(esc(t.codigo)) + "')\">👤 Historial</button>";
    if (asisEsAdmin() && t.tieneFila) btns += "<button class=\"btn b-sec b-sm\" onclick=\"asisEditar(" + i + ")\">✏️ Editar horas</button>";
    ASIS._lista = lista;
    return "<div class=\"asis-fila " + clase + "\"><div style=\"display:flex;justify-content:space-between;gap:6px\"><div><b>" + asisH(t.nombre) + "</b><div class=\"asis-sub\">" + asisH(t.codigo) + (t.cuadrillaNombre ? " · 👥 " + asisH(t.cuadrillaNombre) : "") + "</div></div><div>" + asisBadge(t.estado) + "</div></div>"
      + (horas ? "<div class=\"asis-sub\">" + horas + "</div>" : "") + (extras.length ? "<div class=\"asis-sub\">" + extras.join(" · ") + "</div>" : "")
      + (al.length ? "<div class=\"asis-al\">⚠ " + al.map(asisH).join(" · ") + "</div>" : "") + permiso + (t.obs ? "<div class=\"asis-sub\">" + asisH(t.obs) + "</div>" : "")
      + (btns ? "<div style=\"margin-top:5px\">" + btns + "</div>" : "") + "</div>";
  }).join("");
}

// ── corte ──
function asisCorte() {
  var d = ASIS.dia; if (!d) return;
  if (!confirm("¿Cerrar la asistencia del " + asisFechaLeg(d.fecha) + "?\n\nQuienes no hayan marcado quedarán como FALTA (después puedes justificarlas con un permiso).")) return;
  var o = asisBloq("asisBtnCorte", "⏳ Cerrando…"); if (!o.ok) return;
  gasPost("asistenciaCorte", { fecha: d.fecha }).then(function (r) {
    var msg = "Corte hecho (" + r.horaCorte + "): " + r.presentes + " presentes, " + r.tarde + " tarde, " + r.faltas + " faltas, " + r.permisos + " con permiso.";
    if (r.nuevasFaltas && r.nuevasFaltas.length) msg += "\nFaltas: " + r.nuevasFaltas.join(", ");
    asisToast("Corte hecho: " + r.faltas + " falta(s)", "ok"); alert(msg);
    return asisCargarDia(d.fecha);
  }).catch(function (e) { asisToast(e.message, "err"); }).then(function () { asisLibera(o, "asisBtnCorte"); });
}

// ── editar (Admin) ──
function asisEditar(i) {
  var t = (ASIS._lista || [])[i]; if (!t) return;
  var cap = asisEl("asisModalCaja");
  cap.innerHTML = "<div class=\"ctit\">✏️ Editar: " + asisH(t.nombre) + " · " + asisFechaLeg(ASIS.fecha) + "</div>"
    + "<div class=\"asis-sub\">La hora de captura (" + asisH((t.capEntrada || "—").slice(0, 8)) + ") no se puede cambiar. Todo cambio queda en la bitácora.</div>"
    + "<div class=\"asis-lbl\">Hora de inicio</div><input type=\"time\" id=\"asisE_ini\" value=\"" + asisH(t.horaInicio) + "\">"
    + "<div class=\"asis-lbl\">Hora fin</div><input type=\"time\" id=\"asisE_fin\" value=\"" + asisH(t.horaFin) + "\">"
    + "<div class=\"asis-lbl\">Estado</div><select id=\"asisE_est\"><option value=\"\">(sin cambio: " + asisH(t.estado) + ")</option><option>Presente</option><option>Tarde</option><option>Falta</option></select>"
    + "<div class=\"asis-lbl\">Hora extra</div><select id=\"asisE_ext\"><option value=\"\">(sin cambio: " + (t.extraAut === "Sí" ? "autorizada" : "sin autorizar") + ")</option><option value=\"Sí\">Autorizar</option><option value=\"No\">No autorizar</option></select>"
    + "<div class=\"asis-lbl\">Observaciones (opcional)</div><input type=\"text\" id=\"asisE_obs\" maxlength=\"300\" value=\"" + asisH(t.obs) + "\">"
    + "<div class=\"asis-lbl\">Motivo del cambio (obligatorio)</div><input type=\"text\" id=\"asisE_mot\" maxlength=\"200\" placeholder=\"Ej: Esperó la charla de seguridad\">"
    + "<button class=\"btn b-ok\" id=\"asisBtnEd\" onclick=\"asisGuardarEdicion(" + i + ")\">💾 Guardar</button>"
    + "<button class=\"btn b-sec\" onclick=\"asisCerrarModal()\">Cancelar</button>";
  asisEl("asisModal").style.display = "flex";
}
function asisCerrarModal() { var m = asisEl("asisModal"); if (m) m.style.display = "none"; }
function asisGuardarEdicion(i) {
  var t = (ASIS._lista || [])[i]; if (!t) return;
  var mot = asisTxt(asisEl("asisE_mot").value);
  if (mot.length < 3) { asisToast("Escribe el motivo del cambio.", "warn"); return; }
  var p = { fecha: ASIS.fecha, codigo: t.codigo, motivo: mot };
  var ini = asisEl("asisE_ini").value, fin = asisEl("asisE_fin").value;
  if (ini && ini !== t.horaInicio) p.horaInicio = ini;
  if (fin && fin !== t.horaFin) p.horaFin = fin;
  if (asisEl("asisE_est").value) p.estado = asisEl("asisE_est").value;
  if (asisEl("asisE_ext").value) p.extraAutorizada = asisEl("asisE_ext").value;
  var obs = asisTxt(asisEl("asisE_obs").value); if (obs !== (t.obs || "")) p.observaciones = obs;
  var o = asisBloq("asisBtnEd", "⏳ Guardando…"); if (!o.ok) return;
  gasPost("asistenciaEditar", p).then(function (r) {
    asisToast("Guardado: " + r.nombre + " → " + r.estado + (r.minutosTarde ? " (" + r.minutosTarde + " min tarde)" : ""), "ok");
    asisCerrarModal(); return asisCargarDia(ASIS.fecha);
  }).catch(function (e) { asisToast(e.message, "err"); }).then(function () { asisLibera(o, "asisBtnEd"); });
}

// ── permisos ──
function asisPermPrepararForm() {
  var d = ASIS.dia; if (!d) return;
  var llenar = function (id, arr) { var s = asisEl(id); if (s && !s.options.length) s.innerHTML = arr.map(function (x) { return "<option>" + asisH(x) + "</option>"; }).join(""); };
  llenar("asisPermTipo", d.catalogos.tiposPermiso); llenar("asisPermComo", d.catalogos.formasAviso); llenar("asisPermGoce", d.catalogos.goce);
  if (!asisEl("asisPermDesde").value) asisEl("asisPermDesde").value = d.fecha;
  if (!asisEl("asisPermHora").value) asisEl("asisPermHora").value = d.horaServidor;
  if (!asisEl("asisPermAut").value) asisEl("asisPermAut").value = (SESION && SESION.nombre) || "";
  var pt = asisEl("asisPLTipo"); if (pt && pt.options.length <= 1) pt.innerHTML = "<option value=\"\">Tipo: todos</option>" + d.catalogos.tiposPermiso.map(function (x) { return "<option>" + asisH(x) + "</option>"; }).join("");
  if (!asisEl("asisPLDesde").value) asisEl("asisPLDesde").value = asisSumar(d.hoy, -30);
  if (!asisEl("asisPLHasta").value) asisEl("asisPLHasta").value = asisSumar(d.hoy, 30);
  asisPermTipoCambio();
}
function asisSumar(iso, n) { var p = iso.split("-"), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n)); return d.getUTCFullYear() + "-" + ("0" + (d.getUTCMonth() + 1)).slice(-2) + "-" + ("0" + d.getUTCDate()).slice(-2); }
var ASIS_PARCIALES = ["Salida anticipada", "Entrada tardía"];
function asisPermTipoCambio() {
  var t = asisEl("asisPermTipo").value;
  asisEl("asisPermBoxSal").style.display = t === "Salida anticipada" ? "block" : "none";
  asisEl("asisPermBoxLleg").style.display = t === "Entrada tardía" ? "block" : "none";
  if (ASIS_PARCIALES.indexOf(t) >= 0) asisEl("asisPermHasta").value = "";
  asisEl("asisPermHasta").disabled = ASIS_PARCIALES.indexOf(t) >= 0;
}
function asisPermBuscar() {
  var q = asisTxt(asisEl("asisPermBuscar").value).toLowerCase(), box = asisEl("asisPermSug"), d = ASIS.dia;
  if (!q || !d) { box.style.display = "none"; return; }
  var r = d.trabajadores.filter(function (t) { return t.nombre.toLowerCase().indexOf(q) >= 0 || t.codigo.toLowerCase().indexOf(q) >= 0; }).slice(0, 8);
  box.innerHTML = r.map(function (t) { return "<div style=\"padding:8px;border-bottom:1px solid #eee;cursor:pointer\" onclick=\"asisPermElegir('" + asisH(esc(t.codigo)) + "')\"><b>" + asisH(t.nombre) + "</b> <span class=\"asis-sub\">" + asisH(t.codigo) + " · " + asisH(t.estado) + "</span></div>"; }).join("") || "<div class=\"asis-sub\" style=\"padding:8px\">Sin resultados</div>";
  box.style.display = "block";
}
function asisPermElegir(codigo) {
  var d = ASIS.dia, t = d && d.trabajadores.filter(function (x) { return x.codigo === codigo; })[0];
  ASIS.permCodigo = codigo;
  asisEl("asisPermSel").innerHTML = t ? "✔ Seleccionado: <b>" + asisH(t.nombre) + "</b> (" + asisH(t.codigo) + ") · hoy: " + asisH(t.estado) : "";
  asisEl("asisPermSug").style.display = "none"; asisEl("asisPermBuscar").value = "";
}
function asisPermisoPara(codigo) { asisGoTab(2); asisPermElegir(codigo); window.scrollTo(0, 0); }
function asisRegistrarPermiso() {
  if (!ASIS.permCodigo) { asisToast("Elige primero al trabajador.", "warn"); return; }
  var p = { codigo: ASIS.permCodigo, fecha: asisEl("asisPermDesde").value, tipo: asisEl("asisPermTipo").value, motivo: asisTxt(asisEl("asisPermMotivo").value),
    comoAviso: asisEl("asisPermComo").value, horaAviso: asisEl("asisPermHora").value, goce: asisEl("asisPermGoce").value, autorizadoPor: asisTxt(asisEl("asisPermAut").value) };
  var h = asisEl("asisPermHasta").value; if (h) p.fechaHasta = h;
  p.detalle = asisTxt(asisEl("asisPermDetalle").value);
  if (p.tipo === "Salida anticipada") { p.horaSalida = asisEl("asisPermHoraSal").value; if (!p.horaSalida) { asisToast("Pon la hora a la que se retira.", "warn"); return; } }
  if (p.tipo === "Entrada tardía") { p.horaLlegada = asisEl("asisPermHoraLleg").value; if (!p.horaLlegada) { asisToast("Pon la hora a la que llegará.", "warn"); return; } }
  if (p.motivo.length < 3) { asisToast("Escribe el motivo del permiso.", "warn"); return; }
  var o = asisBloq("asisBtnPerm", "⏳ Guardando…"); if (!o.ok) return;
  gasPost("permisoRegistrar", p).then(function (r) {
    asisToast("Permiso registrado: " + r.nombre + (r.parcial ? " (parcial)" : (r.actualizados.length ? " · " + r.actualizados.length + " falta(s) pasaron a Permiso" : "")), "ok");
    if (r.aviso) alert(r.aviso);
    ASIS.permCodigo = ""; asisEl("asisPermSel").innerHTML = ""; asisEl("asisPermMotivo").value = ""; asisEl("asisPermDetalle").value = ""; asisEl("asisPermHasta").value = "";
    asisCargarPermisos(true);
    return asisCargarDia(ASIS.fecha);
  }).catch(function (e) { asisToast(e.message, "err"); }).then(function () { asisLibera(o, "asisBtnPerm"); });
}
function asisRenderPermisos() { asisRenderPermLista(); }
function asisCargarPermisos(sinBloqueo) {   // sinBloqueo = refresco automático tras guardar/editar/anular: nunca se ignora
  if (!asisEl("asisPLDesde")) return;
  var p = { desde: asisEl("asisPLDesde").value, hasta: asisEl("asisPLHasta").value, tipo: asisEl("asisPLTipo").value, estado: asisEl("asisPLEstado").value, q: asisTxt(asisEl("asisPLQ").value) };
  var o = sinBloqueo ? { btn: null, ok: true } : asisBloq("asisBtnPL", "⏳ Buscando…"); if (!o.ok) return;
  gasPost("permisoLista", p).then(function (r) { ASIS.permLista = r; asisRenderPermLista(); })
    .catch(function (e) { asisToast(e.message, "err"); }).then(function () { if (!sinBloqueo) asisLibera(o, "asisBtnPL"); });
}
function asisRenderPermLista() {
  var r = ASIS.permLista, e = asisEl("asisPermLista"); if (!e || !r) return;
  asisEl("asisPLResumen").innerHTML = "<span class=\"asis-chip\">" + r.resumen.total + " permiso(s)</span><span class=\"asis-chip\" style=\"background:#DDEBF7\">Vigentes " + r.resumen.vigentes + "</span>" + (r.resumen.anulados ? "<span class=\"asis-chip\" style=\"background:#EEE\">Anulados " + r.resumen.anulados + "</span>" : "");
  if (!r.permisos.length) { e.innerHTML = "<div class=\"empty\"><p>No hay permisos con ese filtro</p></div>"; return; }
  e.innerHTML = r.permisos.map(function (p, i) {
    var anulado = p.estado === "Anulado", hora = p.horaSalida ? " · sale " + p.horaSalida : (p.horaLlegada ? " · llega " + p.horaLlegada : "");
    return "<div class=\"asis-fila " + (anulado ? "" : "asis-Permiso") + "\" style=\"" + (anulado ? "opacity:.6" : "") + "\"><b>" + asisH(p.nombre) + "</b> <span class=\"asis-sub\">" + asisH(p.codigo) + " · " + asisH(p.id) + (anulado ? " · ANULADO" : "") + "</span>"
      + "<div class=\"asis-sub\">" + asisH(p.tipo) + hora + " · " + asisH(p.goce) + " · " + asisFechaLeg(p.desde) + (p.hasta !== p.desde ? " al " + asisFechaLeg(p.hasta) : "") + "</div>"
      + "<div class=\"asis-sub\">" + asisH(p.motivo) + (p.detalle ? " — " + asisH(p.detalle) : "") + " · avisó por " + asisH(p.como) + " · autorizó " + asisH(p.autorizadoPor) + "</div>"
      + "<div style=\"margin-top:5px\"><button class=\"btn b-blue b-sm\" style=\"width:auto\" onclick=\"asisConstancia('" + asisH(esc(p.id)) + "')\">🖨 Constancia</button>"
      + (anulado ? "" : "<button class=\"btn b-sec b-sm\" style=\"width:auto\" onclick=\"asisPermEditar(" + i + ")\">✏️ Editar</button><button class=\"btn b-danger b-sm\" style=\"width:auto\" onclick=\"asisAnularPermiso('" + asisH(esc(p.id)) + "')\">Anular</button>") + "</div></div>";
  }).join("");
}
function asisPermEditar(i) {
  var p = ASIS.permLista && ASIS.permLista.permisos[i]; if (!p) return;
  var cat = ASIS.permLista.catalogos, parcial = p.parcial;
  var tipos = cat.tiposPermiso.filter(function (t) { return (cat.parciales.indexOf(t) >= 0) === parcial; });
  var sel = function (arr, v) { return arr.map(function (x) { return "<option" + (x === v ? " selected" : "") + ">" + asisH(x) + "</option>"; }).join(""); };
  asisEl("asisModalCaja").innerHTML = "<div class=\"ctit\">✏️ Editar permiso " + asisH(p.id) + "</div><div class=\"asis-sub\">" + asisH(p.nombre) + " · " + asisFechaLeg(p.desde) + (p.hasta !== p.desde ? " al " + asisFechaLeg(p.hasta) : "") + ". Las fechas no se editan: si cambian, anula y registra uno nuevo.</div>"
    + "<div class=\"asis-lbl\">Tipo</div><select id=\"asisPE_tipo\">" + sel(tipos, p.tipo) + "</select>"
    + (parcial ? "<div class=\"asis-lbl\">Hora a la que se retira</div><input type=\"time\" id=\"asisPE_sal\" value=\"" + asisH(p.horaSalida) + "\"><div class=\"asis-lbl\">Hora a la que llegará</div><input type=\"time\" id=\"asisPE_lleg\" value=\"" + asisH(p.horaLlegada) + "\">" : "")
    + "<div class=\"asis-lbl\">Motivo</div><textarea id=\"asisPE_mot\" rows=\"2\" maxlength=\"300\">" + asisH(p.motivo) + "</textarea>"
    + "<div class=\"asis-lbl\">Detalle adicional</div><textarea id=\"asisPE_det\" rows=\"2\" maxlength=\"300\">" + asisH(p.detalle) + "</textarea>"
    + "<div style=\"display:flex;gap:6px\"><div style=\"flex:1\"><div class=\"asis-lbl\">¿Cómo avisó?</div><select id=\"asisPE_como\">" + sel(cat.formasAviso, p.como) + "</select></div><div style=\"flex:1\"><div class=\"asis-lbl\">Goce</div><select id=\"asisPE_goce\">" + sel(cat.goce, p.goce) + "</select></div></div>"
    + "<div class=\"asis-lbl\">Autorizado por</div><input type=\"text\" id=\"asisPE_aut\" maxlength=\"60\" value=\"" + asisH(p.autorizadoPor) + "\">"
    + "<div class=\"asis-lbl\">Motivo del cambio (obligatorio; queda en la bitácora)</div><input type=\"text\" id=\"asisPE_mc\" maxlength=\"200\" placeholder=\"Ej: Corrección de la hora\">"
    + "<button class=\"btn b-ok\" id=\"asisBtnPE\" onclick=\"asisPermEditarGuardar(" + i + ")\">💾 Guardar cambios</button><button class=\"btn b-sec\" onclick=\"asisCerrarModal()\">Cancelar</button>";
  asisEl("asisModal").style.display = "flex";
}
function asisPermEditarGuardar(i) {
  var p = ASIS.permLista.permisos[i], mc = asisTxt(asisEl("asisPE_mc").value);
  if (mc.length < 3) { asisToast("Escribe el motivo del cambio.", "warn"); return; }
  var d = { idPermiso: p.id, tipo: asisEl("asisPE_tipo").value, motivo: asisTxt(asisEl("asisPE_mot").value), detalle: asisTxt(asisEl("asisPE_det").value), comoAviso: asisEl("asisPE_como").value, goce: asisEl("asisPE_goce").value, autorizadoPor: asisTxt(asisEl("asisPE_aut").value), motivoCambio: mc };
  if (p.parcial) { d.horaSalida = asisEl("asisPE_sal").value; d.horaLlegada = asisEl("asisPE_lleg").value; }
  var o = asisBloq("asisBtnPE", "⏳ Guardando…"); if (!o.ok) return;
  gasPost("permisoEditar", d).then(function (r) { asisToast("Permiso actualizado (" + r.cambios + " cambio(s))", "ok"); asisCerrarModal(); asisCargarPermisos(true); return asisCargarDia(ASIS.fecha); })
    .catch(function (e) { asisToast(e.message, "err"); }).then(function () { asisLibera(o, "asisBtnPE"); });
}

// ── documentos imprimibles: constancia de permiso e historial por persona ──
function asisDocAbrir(html) {
  var ov = asisEl("asisDocOverlay"); if (!ov) { ov = document.createElement("div"); ov.id = "asisDocOverlay"; document.body.appendChild(ov); }
  ov.innerHTML = "<div class=\"noprint\" style=\"display:flex;gap:8px;margin-bottom:10px;position:sticky;top:0;background:#fff;padding:6px 0\"><button class=\"btn b-blue\" onclick=\"window.print()\" style=\"flex:1\">🖨 Imprimir / guardar PDF</button><button class=\"btn b-sec\" onclick=\"asisDocCerrar()\" style=\"flex:1\">✖ Cerrar</button></div>" + html;
  ov.style.display = "block"; ov.scrollTop = 0; document.body.classList.add("imp-asis");
}
function asisDocCerrar() { var ov = asisEl("asisDocOverlay"); if (ov) ov.style.display = "none"; document.body.classList.remove("imp-asis"); }
function asisConstancia(id) {
  gasPost("permisoObtener", { idPermiso: id }).then(function (r) {
    var p = r.permiso, pr = r.proyecto || {}, a = r.asistencia;
    var fechas = asisFechaLeg(p.desde) + (p.hasta !== p.desde ? " al " + asisFechaLeg(p.hasta) : "");
    asisDocAbrir("<div style=\"display:flex;justify-content:space-between;align-items:center\"><div style=\"font-size:11px;color:#555\">" + asisH(pr.nombre || "") + (pr.ubicacion ? " · " + asisH(pr.ubicacion) : "") + (pr.empresa ? " · " + asisH(pr.empresa) : "") + "</div>" + asisLogo(34) + "</div>"
      + "<div style=\"display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:8px\"><div style=\"font-size:18px;font-weight:bold;color:#1B4332\">CONSTANCIA DE " + (p.parcial ? (p.tipo === "Salida anticipada" ? "SALIDA ANTICIPADA" : "ENTRADA TARDÍA") : "PERMISO") + "</div><div style=\"font-size:13px;font-weight:bold\">" + asisH(p.id) + "</div></div>"
      + "<table><tr><th style=\"width:30%\">Trabajador</th><td>" + asisH(r.trabajador.nombre) + "</td></tr><tr><th>Código</th><td>" + asisH(r.trabajador.codigo) + "</td></tr><tr><th>Cargo</th><td>" + asisH(r.trabajador.cargo || "—") + "</td></tr>"
      + "<tr><th>Tipo</th><td>" + asisH(p.tipo) + "</td></tr><tr><th>Fecha(s)</th><td>" + fechas + "</td></tr>"
      + (p.horaSalida ? "<tr><th>Hora de salida autorizada</th><td>" + asisH(p.horaSalida) + "</td></tr>" : "") + (p.horaLlegada ? "<tr><th>Hora de llegada autorizada</th><td>" + asisH(p.horaLlegada) + "</td></tr>" : "")
      + "<tr><th>Motivo</th><td>" + asisH(p.motivo) + "</td></tr>" + (p.detalle ? "<tr><th>Detalle</th><td>" + asisH(p.detalle) + "</td></tr>" : "")
      + "<tr><th>Cómo y cuándo avisó</th><td>" + asisH(p.como) + (p.horaAviso ? " · " + asisH(p.horaAviso) : "") + "</td></tr><tr><th>Goce</th><td>" + asisH(p.goce) + "</td></tr>"
      + "<tr><th>Autorizado por</th><td>" + asisH(p.autorizadoPor) + "</td></tr><tr><th>Registrado por</th><td>" + asisH(p.registradoPor) + "</td></tr>"
      + "<tr><th>Estado del permiso</th><td>" + asisH(p.estado) + "</td></tr>"
      + (a ? "<tr><th>Asistencia de ese día</th><td>" + asisH(a.estado) + " · entrada " + asisH(a.entrada || "—") + " · salida " + asisH(a.salida || "—") + (a.alertas ? " · " + asisH(a.alertas) : "") + "</td></tr>" : "") + "</table>"
      + "<div class=\"firmas\"><div><b>TRABAJADOR</b><br>Nombre y firma</div><div><b>AUTORIZA</b><br>Nombre y firma</div><div><b>RECURSOS HUMANOS / JEFATURA</b><br>Nombre y firma</div></div>");
  }).catch(function (e) { asisToast(e.message, "err"); });
}
function asisFicha(codigo, desde, hasta) {
  var p = { codigo: codigo }; if (desde) p.desde = desde; if (hasta) p.hasta = hasta;
  gasPost("trabajadorFicha", p).then(function (r) {
    var t = r.trabajador, rs = r.resumen;
    var cuaTxt = "<div style=\"margin-bottom:6px\">👥 <b>Cuadrilla actual:</b> " + (r.cuadrilla ? asisH(r.cuadrilla.nombre) + " (desde " + asisFechaLeg(r.cuadrilla.desde) + ")" : "ninguna") + (r.lidera && r.lidera.length ? " · <b>Lidera:</b> " + r.lidera.map(function (c) { return asisH(c.nombre); }).join(", ") : "") + (r.cuadrillasHistorial && r.cuadrillasHistorial.length > 1 ? "<br><span style=\"font-size:11px;color:#555\">Historial: " + r.cuadrillasHistorial.map(function (h) { return asisH(h.nombre) + " (" + asisFechaLeg(h.desde) + (h.hasta ? " al " + asisFechaLeg(h.hasta) : " a hoy") + ")"; }).join(" · ") + "</span>" : "") + "</div>";
    var cargoHtml = "<div style=\"font-weight:bold;margin:6px 0 4px\">Herramientas a su cargo hoy (" + r.resumenCargo.piezas + " pieza(s) en " + r.resumenCargo.prestamos + " préstamo(s)" + (r.resumenCargo.vencidos ? ", " + r.resumenCargo.vencidos + " vencido(s)" : "") + ")</div>" + (r.herramientasACargo.length ? "<table><tr><th>Folio</th><th>Tipo</th><th>Desde</th><th>Devolución</th><th>Herramientas pendientes</th></tr>" + r.herramientasACargo.map(function (c) { return "<tr><td>" + asisH(c.folioCorto || c.idPrestamo) + "</td><td>" + asisH(c.tipo) + (c.kits ? " · " + asisH(c.kits) : "") + "</td><td>" + asisH(c.fecha) + "</td><td>" + asisH(c.fechaPrevista || "—") + (c.vencido ? " ⚠ VENCIDO" : "") + "</td><td>" + c.lineas.map(function (l) { return asisH(l.descripcion) + " ×" + l.cantidad; }).join("; ") + "</td></tr>"; }).join("") + "</table>" : "<div class=\"asis-sub\" style=\"margin-bottom:6px\">No tiene herramientas pendientes.</div>");
    var filas = r.dias.map(function (x) { return "<tr><td>" + asisFechaLeg(x.fecha) + "</td><td>" + asisH(x.estado) + "</td><td>" + asisH((x.capEntrada || "").slice(0, 5)) + "</td><td>" + asisH(x.horaInicio) + "</td><td>" + asisH(x.horaFin) + "</td><td>" + (x.minTarde || "") + "</td><td>" + asisH(x.alertas.join(" | ")) + "</td></tr>"; }).join("") || "<tr><td colspan=\"7\">Sin registros en este rango</td></tr>";
    var perms = r.permisos.map(function (x) { return "<tr><td>" + asisFechaLeg(x.desde) + (x.hasta !== x.desde ? " al " + asisFechaLeg(x.hasta) : "") + "</td><td>" + asisH(x.tipo) + (x.horaSalida ? " " + asisH(x.horaSalida) : "") + (x.horaLlegada ? " " + asisH(x.horaLlegada) : "") + "</td><td>" + asisH(x.motivo) + "</td><td>" + asisH(x.goce) + "</td><td>" + asisH(x.estado) + "</td></tr>"; }).join("") || "<tr><td colspan=\"5\">Sin permisos en este rango</td></tr>";
    asisDocAbrir("<div class=\"noprint\" style=\"display:flex;gap:6px;margin-bottom:8px\"><input type=\"date\" id=\"asisFi_d\" value=\"" + r.desde + "\" style=\"margin:0\"><input type=\"date\" id=\"asisFi_h\" value=\"" + r.hasta + "\" style=\"margin:0\"><button class=\"btn b-sec b-sm\" style=\"width:auto\" onclick=\"asisFicha('" + asisH(esc(t.codigo)) + "',asisEl('asisFi_d').value,asisEl('asisFi_h').value)\">Actualizar</button></div>"
      + "<div style=\"display:flex;justify-content:space-between;align-items:center\"><div style=\"font-size:18px;font-weight:bold;color:#1B4332\">HISTORIAL DE ASISTENCIA</div>" + asisLogo(34) + "</div><div style=\"margin:4px 0 8px\"><b>" + asisH(t.nombre) + "</b> · " + asisH(t.codigo) + " · " + asisH(t.cargo || "") + " · " + asisH(t.estado) + "<br>Del " + asisFechaLeg(r.desde) + " al " + asisFechaLeg(r.hasta) + "</div>"
      + cuaTxt + "<table><tr><th>Presente</th><th>Tarde</th><th>Falta</th><th>Permiso</th><th>Min. tarde</th><th>Sin salida</th></tr><tr><td>" + rs.presente + "</td><td>" + rs.tarde + "</td><td>" + rs.falta + "</td><td>" + rs.permiso + "</td><td>" + rs.minTarde + "</td><td>" + rs.sinSalida + "</td></tr></table>"
      + "<div style=\"font-weight:bold;margin:4px 0\">Detalle por día</div><table><tr><th>Fecha</th><th>Estado</th><th>Captura</th><th>Inicio</th><th>Fin</th><th>Min. tarde</th><th>Alertas</th></tr>" + filas + "</table>"
      + "<div style=\"font-weight:bold;margin:4px 0\">Permisos del período</div><table><tr><th>Fecha(s)</th><th>Tipo</th><th>Motivo</th><th>Goce</th><th>Estado</th></tr>" + perms + "</table>"
      + cargoHtml + "<div class=\"firmas\"><div><b>Elaboró</b><br>Nombre y firma</div><div><b>Revisó</b><br>Nombre y firma</div></div>");
  }).catch(function (e) { asisToast(e.message, "err"); });
}
function asisAnularPermiso(id) {
  var mot = prompt("Motivo de la anulación del permiso " + id + ":"); if (mot === null) return;
  mot = asisTxt(mot); if (mot.length < 3) { asisToast("Escribe el motivo de la anulación.", "warn"); return; }
  gasPost("permisoAnular", { idPermiso: id, motivo: mot }).then(function (r) {
    asisToast("Permiso anulado" + (r.revertidos.length ? " · " + r.revertidos.length + " día(s) vuelven a Falta" : ""), "ok"); asisCargarPermisos(true); return asisCargarDia(ASIS.fecha);
  }).catch(function (e) { asisToast(e.message, "err"); });
}

// ── reporte ──
function asisRepPrepararFechas() {
  var d = ASIS.dia; if (!d) return;
  var rc = asisEl("asisRepCua"); if (rc && rc.options.length <= 1 && d.porCuadrilla) rc.innerHTML = "<option value=\"\">Cuadrilla: todas</option>" + d.porCuadrilla.filter(function (g) { return g.codigo; }).map(function (g) { return "<option value=\"" + asisH(g.codigo) + "\">" + asisH(g.nombre) + "</option>"; }).join("");
  if (!asisEl("asisRepHasta").value) asisEl("asisRepHasta").value = d.hoy;
  if (!asisEl("asisRepDesde").value) asisEl("asisRepDesde").value = d.hoy.slice(0, 8) + "01";
}
function asisGenerarReporte() {
  var o = asisBloq("asisBtnRep", "⏳ Generando…"); if (!o.ok) return;
  gasPost("asistenciaReporte", { desde: asisEl("asisRepDesde").value, hasta: asisEl("asisRepHasta").value, q: asisTxt(asisEl("asisRepQ").value), cuadrilla: asisEl("asisRepCua").value }).then(function (r) {
    ASIS.rep = r;
    var th = "<tr><th>Trabajador</th><th>P</th><th>T</th><th>F</th><th>Perm</th><th>Min tarde</th></tr>";
    var filas = r.trabajadores.map(function (t) { return "<tr><td><a href=\"#\" onclick=\"asisFicha('" + asisH(esc(t.codigo)) + "');return false\">" + asisH(t.nombre) + "</a></td><td>" + t.presente + "</td><td>" + t.tarde + "</td><td>" + t.falta + "</td><td>" + t.permiso + "</td><td>" + t.minTarde + "</td></tr>"; }).join("");
    asisEl("asisRepOut").innerHTML = "<div class=\"asis-sub\" style=\"margin:6px 0\">" + asisFechaLeg(r.desde) + " al " + asisFechaLeg(r.hasta) + " · P=presente, T=tarde, F=falta.</div><div style=\"overflow-x:auto\"><table>" + th + filas + "</table></div>"
      + "<div class=\"asis-sub\" style=\"margin-top:6px\"><b>Totales:</b> presentes " + r.total.presente + " · tarde " + r.total.tarde + " · faltas " + r.total.falta + " · permisos " + r.total.permiso + "</div>";
  }).catch(function (e) { asisToast(e.message, "err"); }).then(function () { asisLibera(o, "asisBtnRep"); });
}

// ── parámetros ──
var ASIS_CFG_CLAVES = ["asisHoraEntrada", "asisTolEntrada", "asisHoraCorte", "asisHoraSalida", "asisExtraDesde", "asisExtraBloque", "asisSalidaAnticipada", "asisMinSalida"];
function asisLlenarCfg() {
  var d = ASIS.dia; if (!d || !asisEsAdmin()) return;
  ASIS_CFG_CLAVES.forEach(function (k) { var e = asisEl("asisC_" + k); if (e && document.activeElement !== e) e.value = d.cfg[k]; });
}
function asisGuardarCfg() {
  var p = {}; ASIS_CFG_CLAVES.forEach(function (k) { var e = asisEl("asisC_" + k); if (e && e.value !== "") p[k] = e.value; });
  var o = asisBloq("asisBtnCfg", "⏳ Guardando…"); if (!o.ok) return;
  gasPost("asistenciaGuardarConfig", p).then(function () { asisToast("Parámetros guardados", "ok"); return asisCargarDia(ASIS.fecha); })
    .catch(function (e) { asisToast(e.message, "err"); }).then(function () { asisLibera(o, "asisBtnCfg"); });
}

// ── salidas de texto: copiar y PDF ──
function asisCopiar(texto) {
  if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(texto).then(function () { asisToast("Copiado. Pégalo en WhatsApp.", "ok"); }).catch(function () { asisCopiarViejo(texto); }); }
  else asisCopiarViejo(texto);
}
function asisCopiarViejo(texto) {
  var ta = document.createElement("textarea"); ta.value = texto; ta.style.cssText = "position:fixed;left:-9999px"; document.body.appendChild(ta); ta.select();
  try { document.execCommand("copy"); asisToast("Copiado. Pégalo en WhatsApp.", "ok"); } catch (e) { asisToast("No se pudo copiar.", "err"); }
  document.body.removeChild(ta);
}
// Mensaje para WhatsApp (usa *negritas*). modo: "corto" (solo números y novedades) o "detallado" (por cuadrilla, con minutos y motivos)
function asisTextoDia(modo) {
  var d = ASIS.dia; if (!d) return "";
  var det = modo === "detallado", T = d.trabajadores, proy = (typeof CONFIG !== "undefined" && CONFIG.nombreProyecto) ? CONFIG.nombreProyecto : "";
  var trabajando = d.cuenta.presente + d.cuenta.tarde, l = [];
  l.push("📋 *ASISTENCIA" + (proy ? " — " + proy : "") + "*");
  l.push("📅 " + asisFechaLeg(d.fecha) + (d.corte ? " · corte " + d.corte.hora : " · (sin corte todavía)"));
  l.push("");
  l.push("✅ *Arrancamos con " + trabajando + " de " + d.esperados + "*");
  l.push("Presentes " + d.cuenta.presente + " · Tarde " + d.cuenta.tarde + " · Faltas " + d.cuenta.falta + " · Permisos " + d.cuenta.permiso + (d.cuenta.sinRegistro ? " · Sin registro " + d.cuenta.sinRegistro : ""));
  var linea = function (t) {
    if (t.estado === "Tarde") return "⏰ " + t.nombre + (det ? " — " + t.minTarde + " min tarde" + (t.alertas.some(function (a) { return /con permiso/.test(a); }) ? " (con permiso)" : "") : "");
    if (t.estado === "Falta") return "❌ " + t.nombre + (det ? " — falta" : "");
    if (t.estado === "Permiso") return "📝 " + t.nombre + (t.permiso ? " — " + t.permiso.tipo + (det ? " (" + t.permiso.goce + ")" : "") : "");
    if (t.estado === "Sin registro") return "❔ " + t.nombre + (det ? " — sin registro" : "");
    var par = (t.parciales || []).map(function (p) { return p.tipo + " " + (p.horaSalida || p.horaLlegada || ""); }).join(", ");
    return par ? "🕑 " + t.nombre + " — " + par : "";
  };
  var novedades = function (lista) { return lista.map(linea).filter(function (x) { return x && (det || x.charAt(0) !== "🕑" || true); }); };
  var grupos = d.porCuadrilla && d.porCuadrilla.some(function (g) { return g.codigo; }) ? d.porCuadrilla : null;
  if (grupos) {
    grupos.forEach(function (g) {
      var m = T.filter(function (t) { return (t.cuadrilla || "") === g.codigo; });
      l.push(""); l.push("👥 *" + g.nombre + "* (" + (g.presente + g.tarde) + "/" + g.esperados + ")");
      var nov = det ? m.map(linea).filter(Boolean) : m.filter(function (t) { return t.estado !== "Presente"; }).map(linea).filter(Boolean);
      nov.forEach(function (x) { l.push(x); });
      if (det) m.filter(function (t) { return t.estado === "Presente" && !linea(t); }).forEach(function (t) { l.push("✅ " + t.nombre + (t.horaInicio ? " — " + t.horaInicio : "")); });
    });
  } else {
    var nov2 = det ? T.map(linea).filter(Boolean) : T.filter(function (t) { return t.estado !== "Presente"; }).map(linea).filter(Boolean);
    if (nov2.length) { l.push(""); nov2.forEach(function (x) { l.push(x); }); }
  }
  var ss = T.filter(function (x) { return x.sinSalida; });
  if (ss.length && d.fecha < d.hoy) { l.push(""); l.push("⚠️ *Sin hora de salida:* " + ss.map(function (x) { return x.nombre; }).join(", ")); }
  return l.join("\n");
}
function asisCopiarDia(modo) { asisCopiar(asisTextoDia(modo || "corto")); }
function asisCopiarReporte() {
  var r = ASIS.rep; if (!r) { asisToast("Primero genera el reporte.", "warn"); return; }
  var l = ["REPORTE DE ASISTENCIA " + asisFechaLeg(r.desde) + " al " + asisFechaLeg(r.hasta), ""];
  r.trabajadores.forEach(function (t) { l.push(t.nombre + ": P " + t.presente + " · T " + t.tarde + " (" + t.minTarde + " min) · F " + t.falta + " · Perm " + t.permiso); });
  l.push("", "Totales: presentes " + r.total.presente + " · tarde " + r.total.tarde + " · faltas " + r.total.falta + " · permisos " + r.total.permiso);
  asisCopiar(l.join("\n"));
}
function asisLogo(h) { return typeof gtLogoHtml === "function" ? gtLogoHtml(h) : ""; }
function asisPDF(titulo, cabeza, cuerpo, nombreArchivo, ext) {
  try {
    var J = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF; var doc = new J({ orientation: "landscape" });
    doc.setFontSize(14); doc.text(titulo, 14, 14);
    try { if (window.GT_LOGO) { var pw = doc.internal.pageSize.getWidth(), lw = 15; doc.addImage(window.GT_LOGO, "PNG", pw - 14 - lw, 5, lw, lw * (window.GT_LOGO_RATIO || 0.75)); } } catch (e) { }
    doc.setFontSize(9); doc.text((typeof CONFIG !== "undefined" ? (CONFIG.nombreProyecto || "") : "") + " · generado " + new Date().toLocaleString(), 14, 20);
    var opt = { head: [cabeza], body: cuerpo, startY: 25, styles: { fontSize: 8 }, headStyles: { fillColor: [27, 67, 50] } };
    if (ext) for (var kx in ext) opt[kx] = ext[kx];
    doc.autoTable(opt);
    doc.save(nombreArchivo);
  } catch (e) { asisToast("No se pudo crear el PDF: " + e.message, "err"); }
}
// Lista del día con los MISMOS filtros que se ven en pantalla (estado, cuadrilla y búsqueda)
function asisListaFiltrada() {
  var d = ASIS.dia; if (!d) return [];
  var qh = asisTxt(ASIS.buscaHoy || "").toLowerCase();
  return d.trabajadores.filter(function (t) {
    if (qh && (t.nombre + " " + t.codigo + " " + (t.cargo || "") + " " + (t.cuadrillaNombre || "")).toLowerCase().indexOf(qh) < 0) return false;
    if (ASIS.filtroCua === "__none" && t.cuadrilla) return false;
    if (ASIS.filtroCua && ASIS.filtroCua !== "__none" && t.cuadrilla !== ASIS.filtroCua) return false;
    if (!ASIS.filtro) return true;
    if (ASIS.filtro === "__sinsalida") return t.sinSalida;
    return t.estado === ASIS.filtro;
  });
}
function asisPDFDia() {
  var d = ASIS.dia; if (!d) return;
  var lista = asisListaFiltrada();
  if (!lista.length) { asisToast("No hay registros con ese filtro para el PDF.", "warn"); return; }
  var f = ASIS.filtro || "", partes = [];
  partes.push(f === "__sinsalida" ? "Sin hora de salida" : (f || "Todos"));
  if (ASIS.filtroCua === "__none") partes.push("Sin cuadrilla");
  else if (ASIS.filtroCua) { var nc = ""; lista.forEach(function (t) { if (!nc && t.cuadrilla === ASIS.filtroCua) nc = t.cuadrillaNombre || t.cuadrilla; }); partes.push("Cuadrilla " + (nc || ASIS.filtroCua)); }
  if (ASIS.buscaHoy) partes.push("Búsqueda «" + asisTxt(ASIS.buscaHoy) + "»");
  var titulo = "Asistencia " + asisFechaLeg(d.fecha) + " · " + partes.join(" · ") + " · " + lista.length + (lista.length === 1 ? " persona" : " personas");
  var hayCua = lista.some(function (t) { return t.cuadrilla; });
  var obs = function (t) { return t.alertas.join(" | ") + (t.permiso ? (t.alertas.length ? " | " : "") + "Permiso: " + t.permiso.tipo : ""); };
  var cab, filas;
  if (f === "Falta" || f === "Sin registro") {
    cab = ["Trabajador", "Código"].concat(hayCua ? ["Cuadrilla"] : []).concat(["Permiso / observación"]);
    filas = lista.map(function (t) { return [t.nombre, t.codigo].concat(hayCua ? [t.cuadrillaNombre || ""] : []).concat([t.permiso ? "Permiso: " + t.permiso.tipo + (t.permiso.motivo ? " (" + t.permiso.motivo + ")" : "") : ""]); });
  } else if (f === "Permiso") {
    cab = ["Trabajador", "Código"].concat(hayCua ? ["Cuadrilla"] : []).concat(["Tipo de permiso", "Motivo"]);
    filas = lista.map(function (t) { return [t.nombre, t.codigo].concat(hayCua ? [t.cuadrillaNombre || ""] : []).concat([t.permiso ? t.permiso.tipo : "", t.permiso ? (t.permiso.motivo || "") : ""]); });
  } else {
    var conEstado = !f || f === "__sinsalida";
    cab = ["Trabajador", "Código"].concat(hayCua ? ["Cuadrilla"] : []).concat(conEstado ? ["Estado"] : []).concat(["Entrada", "Salida", "Sale a las", "Min tarde", "Alertas / permiso"]);
    filas = lista.map(function (t) {
      return [t.nombre, t.codigo].concat(hayCua ? [t.cuadrillaNombre || ""] : []).concat(conEstado ? [t.estado] : [])
        .concat([t.horaInicio || (t.capEntrada || "").slice(0, 5), t.horaFin, t.salidaEsperada || "", t.minTarde || "", obs(t)]);
    });
  }
  asisPDF(titulo, cab, filas, "Asistencia_" + d.fecha + "_" + (f === "__sinsalida" ? "SinSalida" : (f || "Todos")).replace(/\s+/g, "") + ".pdf");
}
function asisPDFReporte() {
  var r = ASIS.rep; if (!r) { asisToast("Primero genera el reporte.", "warn"); return; }
  asisPDF("Reporte de asistencia " + asisFechaLeg(r.desde) + " al " + asisFechaLeg(r.hasta), ["Trabajador", "Presente", "Tarde", "Falta", "Permiso", "Min tarde", "Sin salida"],
    r.trabajadores.map(function (t) { return [t.nombre, t.presente, t.tarde, t.falta, t.permiso, t.minTarde, t.sinSalida]; }), "Reporte_asistencia_" + r.desde + "_" + r.hasta + ".pdf");
}

// ═══════════════════════════════════════════════════════════════════════
//  KIOSKO DE ASISTENCIA  (v3.10.0)  —  archivo NUEVO: gt-24-kiosko.js
//  Pantalla completa para una tablet o celular fijo en la entrada.
//  El trabajador muestra su QR a la cámara o escribe su código / DUI.
//  Modo AUTOMÁTICO: la 1.ª lectura del día es ENTRADA y la 2.ª es SALIDA.
//  Usa el mismo servidor de la asistencia (acción asistenciaMarcar). No cambia nada más.
//  Para salir del kiosko: mantener presionado el reloj (3 s; en kiosko.html 5 s y pide clave).
// ═══════════════════════════════════════════════════════════════════════
var KIO = { activo: false, lector: null, camaras: [], camIdx: 0, cola: [], procesando: false, ultimo: { codigo: "", ts: 0 },
  tReloj: null, tReset: null, tSalir: null, wake: null, audio: false };

function kioLogo() { return window.GT_LOGO ? "<div style=\"background:#fff;border-radius:8px;padding:4px 7px;display:flex;align-items:center\"><img src=\"" + window.GT_LOGO + "\" alt=\"\" style=\"height:30px;width:auto\"></div>" : ""; }
function kioEl(id) { return document.getElementById(id); }
function kioH(s) { return (s === null || s === undefined ? "" : String(s)).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function kioSonar(t) { try { if (typeof asisDesbloquearAudio === "function" && !KIO.audio) { asisDesbloquearAudio(); KIO.audio = true; } if (typeof asisSonar === "function") asisSonar(t); } catch (e) {} }

function abrirKiosko() {
  var mm = kioEl("menuMas"); if (mm) mm.style.display = "none";
  if (kioEl("kioskoScreen")) kioEl("kioskoScreen").parentNode.removeChild(kioEl("kioskoScreen"));
  var d = document.createElement("div");
  d.id = "kioskoScreen";
  d.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;z-index:99999;background:#0B2E1F;color:#fff;display:flex;flex-direction:column;font-family:Arial,Helvetica,sans-serif;overflow:hidden";
  d.innerHTML = "<style>"
    + "#kioskoScreen .k-top{display:flex;justify-content:space-between;align-items:center;padding:10px 16px;background:#081F15}"
    + "#kioskoScreen .k-reloj{font-size:34px;font-weight:bold;user-select:none;-webkit-user-select:none;cursor:default}"
    + "#kioskoScreen .k-fecha{font-size:14px;opacity:.8;text-align:right}"
    + "#kioskoScreen .k-cuerpo{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:10px;position:relative;min-height:0}"
    + "#kioskoScreen .k-cam{position:relative;width:min(88vw,46vh,420px);aspect-ratio:1/1;border:4px solid #2D6A4F;border-radius:16px;overflow:hidden;background:#000}"
    + "#kioskoScreen video{width:100%;height:100%;object-fit:cover}"
    + "#kioskoScreen .k-msg{font-size:20px;margin:12px 0 4px;text-align:center}"
    + "#kioskoScreen .k-sub{font-size:14px;opacity:.75;text-align:center}"
    + "#kioskoScreen .k-pie{padding:10px 14px;background:#081F15;display:flex;gap:8px;align-items:center}"
    + "#kioskoScreen input{flex:1;font-size:22px;padding:12px;border-radius:10px;border:2px solid #2D6A4F;background:#fff;color:#000;min-width:0}"
    + "#kioskoScreen .k-btn{font-size:18px;padding:12px 16px;border:0;border-radius:10px;background:#2D6A4F;color:#fff;font-weight:bold}"
    + "#kioskoScreen .k-btn2{background:#37474F;font-size:15px;padding:10px 12px}"
    + "#kioskoScreen .k-res{position:absolute;left:0;top:0;right:0;bottom:0;display:none;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:20px}"
    + "#kioskoScreen .k-res .k1{font-size:clamp(28px,7vw,54px);font-weight:bold}"
    + "#kioskoScreen .k-res .k2{font-size:clamp(34px,9vw,72px);font-weight:bold;margin:10px 0;line-height:1.1}"
    + "#kioskoScreen .k-res .k3{font-size:clamp(20px,5vw,34px)}"
    + "#kioskoScreen .k-res .k4{font-size:clamp(15px,3.6vw,22px);margin-top:12px;background:rgba(0,0,0,.25);padding:8px 14px;border-radius:10px}"
    + "</style>"
    + "<div class=\"k-top\"><div style=\"display:flex;align-items:center;gap:10px\">" + kioLogo() + "<div><div style=\"font-size:18px;font-weight:bold\">🕐 Control de asistencia</div><div class=\"k-fecha\" style=\"text-align:left\" id=\"kioProy\"></div></div></div>"
    + "<div><div class=\"k-reloj\" id=\"kioReloj\">--:--:--</div><div class=\"k-fecha\" id=\"kioFecha\"></div></div></div>"
    + "<div class=\"k-cuerpo\"><div class=\"k-cam\"><video id=\"kioVideo\" muted playsinline></video></div>"
    + "<div class=\"k-msg\" id=\"kioMsg\">Muestra tu QR a la cámara</div><div class=\"k-sub\">o escribe tu código / DUI abajo</div>"
    + "<div class=\"k-res\" id=\"kioRes\"></div></div>"
    + "<div class=\"k-pie\"><input id=\"kioCodigo\" type=\"text\" inputmode=\"text\" autocomplete=\"off\" placeholder=\"Código o DUI\"><button class=\"k-btn\" id=\"kioOk\">MARCAR</button><button class=\"k-btn k-btn2\" id=\"kioCam\">🔄 Cámara</button></div>";
  document.body.appendChild(d);
  var pr = kioEl("kioProy"); if (pr) pr.textContent = ((typeof PROYECTO_NOMBRE !== "undefined" && PROYECTO_NOMBRE) || (document.title || "")).toString();
  kioEl("kioOk").onclick = kioMarcarManual;
  kioEl("kioCam").onclick = kioCambiarCamara;
  kioEl("kioCodigo").onkeydown = function (e) { if (e.key === "Enter") kioMarcarManual(); };
  // salir: mantener presionado el reloj 3 segundos
  var rj = kioEl("kioReloj");
  var ini = function () { clearTimeout(KIO.tSalir); KIO.tSalir = setTimeout(kioPedirSalida, window.KIOSKO_SOLO ? 5000 : 3000); }, fin = function () { clearTimeout(KIO.tSalir); };
  rj.addEventListener("touchstart", ini); rj.addEventListener("touchend", fin); rj.addEventListener("touchcancel", fin);
  rj.addEventListener("mousedown", ini); rj.addEventListener("mouseup", fin); rj.addEventListener("mouseleave", fin);
  KIO.activo = true; KIO.cola = []; KIO.procesando = false;
  kioReloj(); clearInterval(KIO.tReloj); KIO.tReloj = setInterval(kioReloj, 1000);
  try { if (navigator.wakeLock) navigator.wakeLock.request("screen").then(function (w) { KIO.wake = w; }).catch(function () {}); } catch (e) {}
  try { document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(function () {}); } catch (e) {}
  kioIniciarCamara();
}

function kioReloj() {
  var n = new Date(), p = function (x) { return ("0" + x).slice(-2); };
  var r = kioEl("kioReloj"), f = kioEl("kioFecha"); if (!r) return;
  r.textContent = p(n.getHours()) + ":" + p(n.getMinutes()) + ":" + p(n.getSeconds());
  var dias = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  if (f) f.textContent = dias[n.getDay()] + " " + p(n.getDate()) + "/" + p(n.getMonth() + 1) + "/" + n.getFullYear();
}

function kioPedirSalida() {
  if (window.KIOSKO_SOLO) {
    var c = window.prompt("Clave para salir del kiosko:");
    if (c === null || String(c) !== String(window.KIOSKO_CLAVE_SALIDA || "")) { if (c !== null) alert("Clave incorrecta."); return; }
    window.KIOSKO_SOLO = false;
  }
  kioSalir();
}
function kioSalir() {
  KIO.activo = false; kioDetenerCamara(); clearInterval(KIO.tReloj); clearTimeout(KIO.tReset);
  try { if (KIO.wake) { KIO.wake.release(); KIO.wake = null; } } catch (e) {}
  try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen(); } catch (e) {}
  var d = kioEl("kioskoScreen"); if (d) d.parentNode.removeChild(d);
}

// ── cámara ──
function kioIniciarCamara() {
  if (typeof ZXing === "undefined") { var m = kioEl("kioMsg"); if (m) m.textContent = "La cámara no está disponible: escribe tu código o DUI"; return; }
  kioDetenerCamara();
  var hints = new Map();
  hints.set(ZXing.DecodeHintType.POSSIBLE_FORMATS, [ZXing.BarcodeFormat.QR_CODE]);
  hints.set(ZXing.DecodeHintType.TRY_HARDER, true);
  KIO.lector = new ZXing.BrowserQRCodeReader(hints);
  var devId = KIO.camaras.length ? KIO.camaras[KIO.camIdx % KIO.camaras.length].deviceId : undefined;
  KIO.lector.decodeFromVideoDevice(devId, "kioVideo", function (result) {
    if (!result || !KIO.activo) return;
    var val = (result.getText() || "").trim(); if (!val) return;
    var ahora = Date.now();
    if (val === KIO.ultimo.codigo && ahora - KIO.ultimo.ts < 5000) return;
    KIO.ultimo = { codigo: val, ts: ahora };
    kioEncolar(val);
  }).catch(function () { var m = kioEl("kioMsg"); if (m) m.textContent = "No se pudo abrir la cámara: escribe tu código o DUI"; });
  if (!KIO.camaras.length) {
    try { KIO.lector.listVideoInputDevices().then(function (l) { KIO.camaras = l || []; }).catch(function () {}); } catch (e) {}
  }
}
function kioDetenerCamara() { if (KIO.lector) { try { KIO.lector.reset(); } catch (e) {} KIO.lector = null; } }
function kioCambiarCamara() {
  if (KIO.camaras.length < 2) { var m = kioEl("kioMsg"); if (m) m.textContent = "Este equipo solo tiene una cámara"; return; }
  KIO.camIdx = (KIO.camIdx + 1) % KIO.camaras.length; kioIniciarCamara();
}

// ── marcar ──
function kioMarcarManual() {
  var i = kioEl("kioCodigo"); if (!i) return;
  var v = (i.value || "").toString().trim();
  if (!v) return;
  i.value = ""; kioEncolar(v); i.focus();
}
function kioEncolar(codigo) {
  for (var i = 0; i < KIO.cola.length; i++) if (KIO.cola[i] === codigo) return;
  KIO.cola.push(codigo); kioProcesar();
}
function kioProcesar() {
  if (KIO.procesando || !KIO.cola.length) return;
  KIO.procesando = true;
  var cod = KIO.cola.shift();
  gasPost("asistenciaMarcar", { codigo: cod.slice(0, 60), tipo: "auto" })
    .then(function (r) { kioMostrar(r); })
    .catch(function (e) { kioMostrar({ ok: false, error: (e && e.message) || "Sin conexión. Intenta de nuevo." }); })
    .then(function () { KIO.procesando = false; setTimeout(kioProcesar, 400); });
}
function kioMostrar(r) {
  var cont = kioEl("kioRes"); if (!cont) return;
  var fondo = "#2E7D32", l1 = "", l2 = "", l3 = "", l4 = "", sonido = "entrada";
  if (!r.ok) {
    fondo = "#C62828"; l1 = "❌ NO SE REGISTRÓ"; l2 = ""; l3 = r.error || "Error"; sonido = "error";
  } else if (r.duplicado) {
    fondo = "#1565C0"; l1 = "ℹ️ YA MARCÓ SU ENTRADA"; l2 = r.nombre || ""; l3 = (r.entrada && r.habilitaSalida) ? "Entrada " + r.entrada + " · la salida se habilita a las " + r.habilitaSalida : (r.aviso || ""); sonido = "aviso";
  } else if (r.accion === "entrada") {
    var tarde = r.estado === "Tarde";
    fondo = tarde ? "#E69500" : "#2E7D32"; l1 = tarde ? "🟠 ENTRADA · TARDE" : "🟢 ENTRADA REGISTRADA"; l2 = r.nombre || "";
    l3 = (r.horaCaptura || "") + (tarde && r.minutosTarde ? " · " + r.minutosTarde + " min tarde" : ""); sonido = tarde ? "tarde" : "entrada";
  } else {
    var ant = !!(r.alertas && r.alertas.join(" ").indexOf("Salida anticipada") >= 0);
    fondo = ant ? "#E69500" : "#1B5E8A"; l1 = ant ? "🔴 SALIDA · ANTICIPADA" : "🔴 SALIDA REGISTRADA"; l2 = r.nombre || ""; l3 = r.horaFin || ""; sonido = "salida";
  }
  if (r.ok && !r.duplicado) {
    var av = []; if (r.alertas && r.alertas.length) av = av.concat(r.alertas); if (r.aviso) av.push(r.aviso);
    l4 = av.join(" · ");
  }
  kioSonar(sonido);
  cont.style.background = fondo;
  cont.innerHTML = "<div class=\"k1\">" + kioH(l1) + "</div>" + (l2 ? "<div class=\"k2\">" + kioH(l2) + "</div>" : "") + "<div class=\"k3\">" + kioH(l3) + "</div>" + (l4 ? "<div class=\"k4\">⚠ " + kioH(l4) + "</div>" : "");
  cont.style.display = "flex";
  clearTimeout(KIO.tReset);
  KIO.tReset = setTimeout(function () { var c = kioEl("kioRes"); if (c) c.style.display = "none"; var i = kioEl("kioCodigo"); if (i) i.focus(); }, r.ok && !r.duplicado ? 3500 : 4500);
}

// ── Modo solo-asistencia (kiosko.html): abre el kiosko apenas hay sesión y lo mantiene abierto ──
function kioVigilar() {
  if (!window.KIOSKO_SOLO) return;
  setInterval(function () {
    var hay = (typeof SESION !== "undefined" && SESION && SESION.usuario);
    var abierto = !!kioEl("kioskoScreen");
    if (hay && !abierto) abrirKiosko();
    else if (!hay && abierto) kioSalir();
  }, 1500);
}
if (window.KIOSKO_SOLO) kioVigilar();

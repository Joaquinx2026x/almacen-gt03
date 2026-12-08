// ═══════════════════════════════════════════════════════════════════════
//  COMPARTIR ASISTENCIA CON FOTOS  (v3.11.0)  —  archivo NUEVO: gt-25-compartir.js
//  Toma la lista que ves en pantalla (respeta el filtro: Falta, Presente, Tarde, Permiso, cuadrilla, búsqueda),
//  le agrega la foto de cada persona y arma una IMAGEN lista para mandar al grupo de WhatsApp.
//  Las fotos las entrega el servidor (columna J de Personal): el enlace nunca llega al celular.
//  Usa de gt-22: ASIS, asisListaFiltrada, asisToast, asisFechaLeg, gasPost.
// ═══════════════════════════════════════════════════════════════════════
var SHR = { fotos: {}, imgs: {}, blobs: [], lista: [], cab: null, listo: false, texto: "", logo: null, logoCargado: false };
var SHR_FILAS_POR_IMAGEN = 12;
var SHR_COLOR = { Presente: ["#1B5E20", "#E8F5E9"], Tarde: ["#E65100", "#FFF3E0"], Falta: ["#B71C1C", "#FDECEA"], Permiso: ["#0D47A1", "#E3F2FD"], "Sin registro": ["#455A64", "#ECEFF1"] };

function shrH(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function shrEl(id) { return document.getElementById(id); }

function shrCabecera(lista) {
  var f = ASIS.filtro || "", d = ASIS.dia;
  var titulo = { Falta: "Inasistencias del día", Presente: "Asistentes del día", Tarde: "Llegadas tarde del día", Permiso: "Personal con permiso", "Sin registro": "Sin registro del día", "__sinsalida": "Sin hora de salida" }[f] || "Asistencia del día";
  var dias = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"], p = d.fecha.split("-");
  var dia = dias[new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay()];
  var sub = dia + " " + asisFechaLeg(d.fecha) + " · " + lista.length + (d.esperados ? " de " + d.esperados : (lista.length === 1 ? " persona" : " personas"));
  var extra = [];
  if (ASIS.filtroCua === "__none") extra.push("Sin cuadrilla");
  else if (ASIS.filtroCua) { var nc = ""; lista.forEach(function (t) { if (!nc && t.cuadrilla === ASIS.filtroCua) nc = t.cuadrillaNombre || t.cuadrilla; }); extra.push("Cuadrilla " + (nc || ASIS.filtroCua)); }
  if (ASIS.buscaHoy) extra.push("Búsqueda «" + ASIS.buscaHoy + "»");
  return { proyecto: (document.title || "Asistencia").trim(), titulo: titulo, sub: sub, extra: extra.join(" · "), fecha: d.fecha };
}
function shrDetalle(t) {
  if (t.estado === "Falta" || t.estado === "Sin registro") return t.permiso ? "Permiso: " + t.permiso.tipo : "Sin registro";
  if (t.estado === "Permiso") return t.permiso ? t.permiso.tipo : "Permiso";
  var x = t.horaInicio ? "Entrada " + t.horaInicio : "";
  if (t.minTarde) x += " · " + t.minTarde + " min tarde";
  if (t.sinSalida) x += " · sin salida";
  return x || "—";
}

// ── fotos ──
function shrPedirFotos(codigos, intento) {
  if (!codigos.length || intento > 5) return Promise.resolve();
  var chunk = codigos.slice(0, 30), resto = codigos.slice(30);
  return gasPost("asistenciaDia", { fecha: ASIS.dia.fecha, fotos: chunk }).then(function (r) {
    var pend = [];
    if (r && r.ok) {
      var f = r.fotos || {}, pp = r.fotosPendientes || [];
      chunk.forEach(function (c) { if (f[c]) SHR.fotos[c] = f[c]; else if (pp.indexOf(c) < 0) SHR.fotos[c] = ""; });
      pend = pp;
    }
    return shrPedirFotos(pend.concat(resto), pend.length ? intento + 1 : intento);
  }).catch(function () { });
}
function shrImagen(codigo) {
  var uri = SHR.fotos[codigo];
  if (!uri) return Promise.resolve(null);
  if (SHR.imgs[codigo] !== undefined) return Promise.resolve(SHR.imgs[codigo]);
  return new Promise(function (res) {
    var im = new Image(), fin = false, listo = function (v) { if (fin) return; fin = true; SHR.imgs[codigo] = v; res(v); };
    im.onload = function () { listo(im); };
    im.onerror = function () { listo(null); };
    setTimeout(function () { listo(null); }, 4000);          // si una foto no responde, se sigue sin ella
    im.src = uri;
  });
}

function shrLogo() {
  if (SHR.logoCargado || !window.GT_LOGO) return Promise.resolve();
  return new Promise(function (res) {
    var im = new Image(), fin = false, listo = function (v) { if (fin) return; fin = true; SHR.logo = v; SHR.logoCargado = true; res(); };
    im.onload = function () { listo(im); }; im.onerror = function () { listo(null); }; setTimeout(function () { listo(null); }, 3000);
    im.src = window.GT_LOGO;
  });
}
// ── dibujo de la imagen ──
function shrRecorta(ctx, txt, ancho) {
  if (ctx.measureText(txt).width <= ancho) return txt;
  while (txt.length > 1 && ctx.measureText(txt + "…").width > ancho) txt = txt.slice(0, -1);
  return txt + "…";
}
function shrRedond(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}
function shrPagina(lista, desde, cab, pagN, pagTot) {
  var W = 1080, PAD = 40, FH = 150, GAP = 18, HEAD = cab.extra ? 230 : 200, PIE = 70;
  var n = Math.min(SHR_FILAS_POR_IMAGEN, lista.length - desde);
  var c = document.createElement("canvas"); c.width = W; c.height = HEAD + n * (FH + GAP) + PIE;
  var x = c.getContext("2d");
  x.fillStyle = "#FFFFFF"; x.fillRect(0, 0, W, c.height);
  x.fillStyle = "#2D6A4F"; x.fillRect(0, 0, W, HEAD);
  if (SHR.logo) { var lw = 92, lh = Math.round(lw * SHR.logo.height / SHR.logo.width), cw = lw + 26, ch = lh + 22, cx = W - PAD - cw, cy = 26;
    x.fillStyle = "#FFFFFF"; shrRedond(x, cx, cy, cw, ch, 16); x.fill(); x.drawImage(SHR.logo, cx + 13, cy + 11, lw, lh); }
  x.fillStyle = "#B7E4C7"; x.font = "28px Arial, sans-serif"; x.textBaseline = "alphabetic"; x.fillText(cab.proyecto, PAD, 56);
  x.fillStyle = "#FFFFFF"; x.font = "bold 54px Arial, sans-serif"; x.fillText(cab.titulo, PAD, 122);
  x.font = "32px Arial, sans-serif"; x.fillText(cab.sub + (pagTot > 1 ? "  ·  " + pagN + "/" + pagTot : ""), PAD, 172);
  if (cab.extra) { x.fillStyle = "#D8F3DC"; x.font = "26px Arial, sans-serif"; x.fillText(cab.extra, PAD, 208); }
  for (var i = 0; i < n; i++) {
    var t = lista[desde + i], y = HEAD + GAP + i * (FH + GAP), col = SHR_COLOR[t.estado] || SHR_COLOR["Sin registro"];
    x.fillStyle = "#FFFFFF"; shrRedond(x, PAD, y, W - 2 * PAD, FH, 20); x.fill(); x.lineWidth = 2; x.strokeStyle = "#D5DED8"; x.stroke();
    var fx = PAD + 20, fy = y + 20, fs = FH - 40, im = SHR.imgs[t.codigo];
    x.save(); shrRedond(x, fx, fy, fs, fs, 16); x.clip();
    if (im) { var r = Math.max(fs / im.width, fs / im.height), w = im.width * r, h = im.height * r; x.drawImage(im, fx + (fs - w) / 2, fy + (fs - h) / 2, w, h); }
    else {
      x.fillStyle = "#E3E9E5"; x.fillRect(fx, fy, fs, fs); x.fillStyle = "#9AA9A0";
      x.beginPath(); x.arc(fx + fs / 2, fy + fs * 0.38, fs * 0.17, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.arc(fx + fs / 2, fy + fs * 0.98, fs * 0.36, Math.PI, 0); x.fill();
    }
    x.restore();
    var tx = fx + fs + 24, chipW = 190, maxW = W - PAD - 20 - chipW - 20 - tx;
    x.fillStyle = "#1B2A22"; x.font = "bold 36px Arial, sans-serif"; x.fillText(shrRecorta(x, t.nombre, maxW), tx, y + 62);
    x.fillStyle = "#5F6B66"; x.font = "28px Arial, sans-serif";
    x.fillText(shrRecorta(x, (t.cuadrillaNombre ? t.cuadrillaNombre + " · " : "") + shrDetalle(t), maxW), tx, y + 108);
    x.fillStyle = col[1]; shrRedond(x, W - PAD - 20 - chipW, y + FH / 2 - 26, chipW, 52, 26); x.fill();
    x.fillStyle = col[0]; x.font = "bold 26px Arial, sans-serif"; x.textAlign = "center"; x.fillText(t.estado, W - PAD - 20 - chipW / 2, y + FH / 2 + 9); x.textAlign = "left";
  }
  x.fillStyle = "#8A968F"; x.font = "24px Arial, sans-serif";
  var ahora = new Date(), p2 = function (v) { return ("0" + v).slice(-2); };
  x.fillText("Generado " + p2(ahora.getDate()) + "/" + p2(ahora.getMonth() + 1) + "/" + ahora.getFullYear() + " " + p2(ahora.getHours()) + ":" + p2(ahora.getMinutes()), PAD, c.height - 26);
  return c;
}
function shrBlob(canvas) { return new Promise(function (res) { canvas.toBlob(function (b) { res(b); }, "image/png"); }); }
function shrGenerar(lista, cab) {
  var n = Math.ceil(lista.length / SHR_FILAS_POR_IMAGEN), cs = [];
  for (var p = 0; p < n; p++) cs.push(shrPagina(lista, p * SHR_FILAS_POR_IMAGEN, cab, p + 1, n));
  return Promise.all(cs.map(shrBlob));
}

// ── texto de respaldo ──
function shrTexto(lista, cab) {
  var t = cab.titulo + "\n" + cab.sub + (cab.extra ? "\n" + cab.extra : "") + "\nProyecto: " + cab.proyecto + "\n";
  lista.forEach(function (p, i) { t += "\n" + (i + 1) + ". " + p.nombre + " — " + (p.cuadrillaNombre ? p.cuadrillaNombre + " · " : "") + shrDetalle(p); });
  return t;
}

// ── pantalla ──
function asisCompartir() {
  if (typeof ASIS === "undefined" || !ASIS.dia) { asisToast("Primero carga el día.", "warn"); return; }
  var lista = asisListaFiltrada();
  if (!lista.length) { asisToast("No hay registros con ese filtro para compartir.", "warn"); return; }
  var viejo = shrEl("shrModal"); if (viejo) viejo.parentNode.removeChild(viejo);
  var cab = shrCabecera(lista);
  SHR.lista = lista; SHR.cab = cab; SHR.blobs = []; SHR.listo = false; SHR.texto = shrTexto(lista, cab);
  var m = document.createElement("div"); m.id = "shrModal";
  m.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;z-index:9998;background:rgba(10,30,20,.72);display:flex;align-items:flex-end;justify-content:center";
  m.innerHTML = "<div style=\"background:#fff;width:100%;max-width:520px;max-height:92vh;border-radius:18px 18px 0 0;display:flex;flex-direction:column;overflow:hidden\">"
    + "<div style=\"background:#2D6A4F;color:#fff;padding:14px 16px\"><div style=\"font-size:12px;opacity:.85\">" + shrH(cab.proyecto) + "</div><div style=\"font-size:19px;font-weight:bold\">" + shrH(cab.titulo) + "</div><div style=\"font-size:13px;opacity:.9\">" + shrH(cab.sub) + "</div>" + (cab.extra ? "<div style=\"font-size:12px;opacity:.8\">" + shrH(cab.extra) + "</div>" : "") + "</div>"
    + "<div id=\"shrCuerpo\" style=\"overflow:auto;padding:10px 12px;flex:1;min-height:80px\"><div style=\"text-align:center;color:#5F6B66;padding:20px\">Cargando fotos…</div></div>"
    + "<div style=\"padding:10px 12px;border-top:1px solid #E3E9E5;display:flex;gap:8px;flex-wrap:wrap\">"
    + "<button id=\"shrBtnImg\" class=\"btn b-sm\" style=\"flex:2;min-width:150px;padding:12px;font-size:15px\" disabled>📤 Compartir imagen</button>"
    + "<button id=\"shrBtnTxt\" class=\"btn b-sec b-sm\" style=\"flex:1;min-width:90px;padding:12px;font-size:14px\">📋 Texto</button>"
    + "<button id=\"shrBtnCerrar\" class=\"btn b-sec b-sm\" style=\"flex:1;min-width:90px;padding:12px;font-size:14px\">Cerrar</button></div></div>";
  document.body.appendChild(m);
  shrEl("shrBtnCerrar").onclick = function () { var e = shrEl("shrModal"); if (e) e.parentNode.removeChild(e); };
  shrEl("shrBtnTxt").onclick = shrCopiarTexto;
  shrEl("shrBtnImg").onclick = shrCompartirImagen;
  var faltan = lista.map(function (t) { return t.codigo; }).filter(function (c) { return SHR.fotos[c] === undefined; });
  shrPedirFotos(faltan, 1).then(function () {
    return Promise.all(lista.map(function (t) { return shrImagen(t.codigo); }).concat([shrLogo()]));
  }).then(function () {
    if (!shrEl("shrModal")) return;
    shrDibujarLista(lista);
    return shrGenerar(lista, cab).then(function (bl) {
      SHR.blobs = bl.filter(function (b) { return !!b; }); SHR.listo = SHR.blobs.length > 0;
      var b = shrEl("shrBtnImg"); if (b) b.disabled = !SHR.listo;
    });
  }).catch(function () { asisToast("No se pudo preparar la imagen. Usa «Texto».", "warn"); shrDibujarLista(lista); });
}
function shrDibujarLista(lista) {
  var c = shrEl("shrCuerpo"); if (!c) return;
  c.innerHTML = lista.map(function (t) {
    var col = SHR_COLOR[t.estado] || SHR_COLOR["Sin registro"], im = SHR.fotos[t.codigo];
    return "<div style=\"display:flex;align-items:center;gap:10px;border:1px solid #D5DED8;border-radius:12px;padding:8px;margin-bottom:8px\">"
      + (im ? "<img src=\"" + im + "\" style=\"width:48px;height:48px;border-radius:8px;object-fit:cover\">" : "<div style=\"width:48px;height:48px;border-radius:8px;background:#E3E9E5;color:#9AA9A0;display:flex;align-items:center;justify-content:center;font-size:22px\">👤</div>")
      + "<div style=\"flex:1;min-width:0\"><div style=\"font-size:14px;font-weight:bold;color:#1B2A22\">" + shrH(t.nombre) + "</div><div style=\"font-size:12px;color:#5F6B66\">" + shrH((t.cuadrillaNombre ? t.cuadrillaNombre + " · " : "") + shrDetalle(t)) + "</div></div>"
      + "<span style=\"background:" + col[1] + ";color:" + col[0] + ";font-size:12px;font-weight:bold;padding:4px 10px;border-radius:999px\">" + shrH(t.estado) + "</span></div>";
  }).join("");
}
function shrCopiarTexto() {
  var t = SHR.texto;
  var ok = function () { asisToast("Texto copiado. Pégalo en WhatsApp.", "ok"); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok).catch(function () { shrCopiarViejo(t, ok); });
  else shrCopiarViejo(t, ok);
}
function shrCopiarViejo(t, ok) {
  var a = document.createElement("textarea"); a.value = t; a.style.cssText = "position:fixed;left:-9999px"; document.body.appendChild(a); a.select();
  try { document.execCommand("copy"); ok(); } catch (e) { asisToast("No se pudo copiar el texto.", "err"); }
  document.body.removeChild(a);
}
function shrCompartirImagen() {
  if (!SHR.listo) return;
  var nombre = "Asistencia_" + SHR.cab.fecha, files = [];
  try { SHR.blobs.forEach(function (b, i) { files.push(new File([b], nombre + (SHR.blobs.length > 1 ? "_" + (i + 1) : "") + ".png", { type: "image/png" })); }); } catch (e) { files = []; }
  if (files.length && navigator.canShare && navigator.canShare({ files: files }) && navigator.share) {
    navigator.share({ files: files, title: SHR.cab.titulo, text: SHR.cab.titulo + " · " + SHR.cab.sub }).catch(function (e) { if (e && e.name !== "AbortError") shrDescargar(nombre); });
  } else shrDescargar(nombre);
}
function shrDescargar(nombre) {
  SHR.blobs.forEach(function (b, i) {
    var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = nombre + (SHR.blobs.length > 1 ? "_" + (i + 1) : "") + ".png";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  });
  asisToast("Imagen descargada. Envíala desde tu galería.", "ok");
}

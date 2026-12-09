// ═══════════════════════════════════════════════════════════════════════
//  VISTA SEMANAL DE ASISTENCIA  (v3.11.1)  —  archivo NUEVO: gt-27-semanal.js
//  En Asistencia → Reportes: botón «📅 Vista semanal». Muestra, para la semana elegida, a cada trabajador día por día
//  (P presente · T tarde · F falta · Perm permiso · – sin registro), con resumen, filtros, PDF y texto para WhatsApp.
//  Usa de gt-22: ASIS, asisEl, asisH, asisToast, asisFechaLeg, asisFicha, asisPDF, asisCopiar, asisBloq, asisLibera, gasPost.
//  Usa del servidor: asistenciaReporte con matriz:true (no hay que tocar Code.gs).
// ═══════════════════════════════════════════════════════════════════════
var SEM = { r: null, filtro: "todos", dias: [] };
var SEM_DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
var SEM_COL = { Presente: ["#1B5E20", "#E8F5E9", "P"], Tarde: ["#E65100", "#FFF3E0", "T"], Falta: ["#B71C1C", "#FDECEA", "F"], Permiso: ["#0D47A1", "#E3F2FD", "Perm"] };

function semMasDias(iso, n) { var p = iso.split("-"), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n)); return d.getUTCFullYear() + "-" + ("0" + (d.getUTCMonth() + 1)).slice(-2) + "-" + ("0" + d.getUTCDate()).slice(-2); }
function semDow(iso) { var p = iso.split("-"); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay(); }
function semLunes(iso) { var d = semDow(iso); return semMasDias(iso, d === 0 ? -6 : 1 - d); }
function semHoy() { var n = new Date(), p = function (v) { return ("0" + v).slice(-2); }; return n.getFullYear() + "-" + p(n.getMonth() + 1) + "-" + p(n.getDate()); }

function asisGenerarSemanal(desdeIso) {
  var d = desdeIso || asisEl("asisRepDesde").value || semHoy();
  var lunes = semLunes(d), domingo = semMasDias(lunes, 6);
  asisEl("asisRepDesde").value = lunes; asisEl("asisRepHasta").value = domingo;
  var o = asisBloq("asisBtnSem", "⏳ Cargando…"); if (!o.ok) return;
  gasPost("asistenciaReporte", { desde: lunes, hasta: domingo, q: "", cuadrilla: asisEl("asisRepCua").value, matriz: true }).then(function (r) {
    if (!r || !r.ok) { asisToast((r && r.error) || "No se pudo generar la vista semanal.", "err"); return; }
    SEM.r = r; SEM.filtro = "todos"; semDias(r); semPintar();
  }).catch(function (e) { asisToast(e.message, "err"); }).then(function () { asisLibera(o, "asisBtnSem"); });
}
function asisSemanaMover(n) { if (!SEM.r) return; asisGenerarSemanal(semMasDias(SEM.r.desde, n)); }
function asisSemFiltro(f) { SEM.filtro = f; semPintar(); }

// Días que se muestran: lunes a viernes siempre, y sábado o domingo solo si alguien tuvo registro
function semDias(r) {
  var dias = [];
  for (var i = 0; i < 7; i++) {
    var iso = semMasDias(r.desde, i), hay = r.trabajadores.some(function (t) { return t.celdas && t.celdas[iso]; });
    if (i < 5 || hay) dias.push(iso);
  }
  SEM.dias = dias;
}
function semResumen(r) {
  var asis = 0, tardes = 0, faltas = 0, perm = 0;
  r.trabajadores.forEach(function (t) { if (t.presente + t.tarde > 0) asis++; tardes += t.tarde; faltas += t.falta; perm += t.permiso; });
  return { asis: asis, total: r.trabajadores.length, tardes: tardes, faltas: faltas, perm: perm };
}
function semPasa(t, f) {
  if (f === "faltas") return t.falta > 0;
  if (f === "tardes") return t.tarde > 0;
  if (f === "permisos") return t.permiso > 0;
  if (f === "perfectos") return t.falta === 0 && t.tarde === 0 && t.presente > 0;
  if (f === "sin") return t.presente + t.tarde + t.falta + t.permiso === 0;
  return true;
}
function semLista() { return SEM.r.trabajadores.filter(function (t) { return semPasa(t, SEM.filtro); }); }
function semCeldaTxt(c) {
  if (!c) return "–";
  var k = SEM_COL[c.e]; if (!k) return "–";
  return k[2] + (c.e === "Tarde" && c.m ? " " + c.m + "m" : "");
}
function semFiltroEtiqueta() { return { todos: "Todos", faltas: "Con faltas", tardes: "Con tardanzas", permisos: "Con permiso", perfectos: "Sin faltas ni tardanzas", sin: "Sin ningún registro" }[SEM.filtro]; }

function semPintar() {
  var r = SEM.r, sm = semResumen(r), lista = semLista(), out = asisEl("asisRepOut");
  var chip = function (k, txt, n) { return "<button onclick=\"asisSemFiltro('" + k + "')\" style=\"border:1.5px solid " + (SEM.filtro === k ? "#2D6A4F" : "#D3DED7") + ";background:" + (SEM.filtro === k ? "#D8F3DC" : "#fff") + ";color:#1D2B24;border-radius:999px;padding:7px 12px;font-size:12.5px;font-weight:600;white-space:nowrap\">" + txt + (n !== undefined ? " " + n : "") + "</button>"; };
  var th = "<tr><th style=\"position:sticky;left:0;background:#EBF7ED;text-align:left;min-width:120px\">Trabajador</th>" + SEM.dias.map(function (iso) { var p = iso.split("-"); return "<th style=\"text-align:center;min-width:54px\">" + SEM_DIAS[semDow(iso)] + "<br><span style=\"font-weight:400\">" + p[2] + "/" + p[1] + "</span></th>"; }).join("") + "<th style=\"text-align:center\">Asist.</th><th style=\"text-align:center\">Tarde</th><th style=\"text-align:center\">Falta</th></tr>";
  var filas = lista.map(function (t) {
    var celdas = SEM.dias.map(function (iso) {
      var c = t.celdas && t.celdas[iso], k = c && SEM_COL[c.e];
      return "<td style=\"text-align:center;padding:5px 3px\">" + (k ? "<div style=\"background:" + k[1] + ";color:" + k[0] + ";border-radius:8px;padding:4px 2px;font-weight:700;font-size:12px;line-height:1.15\">" + k[2] + (c.e === "Tarde" && c.m ? " " + c.m + "m" : "") + (c.h && (c.e === "Presente" || c.e === "Tarde") ? "<div style=\"font-weight:400;font-size:10.5px\">" + asisH(c.h) + "</div>" : "") + "</div>" : "<span style=\"color:#B7C2BB\">–</span>") + "</td>";
    }).join("");
    return "<tr><td style=\"position:sticky;left:0;background:#fff;min-width:120px;font-size:12.5px\"><a href=\"#\" onclick=\"asisFicha('" + asisH(String(t.codigo).replace(/'/g, "\\'")) + "');return false\">" + asisH(t.nombre) + "</a></td>" + celdas
      + "<td style=\"text-align:center;font-weight:700\">" + (t.presente + t.tarde) + "</td><td style=\"text-align:center;color:#E65100;font-weight:700\">" + (t.tarde || "") + "</td><td style=\"text-align:center;color:#B71C1C;font-weight:700\">" + (t.falta || "") + "</td></tr>";
  }).join("");
  var p1 = r.desde.split("-"), p2 = r.hasta.split("-");
  out.innerHTML = "<div style=\"display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0\"><button class=\"btn b-sec b-sm\" onclick=\"asisSemanaMover(-7)\">◀ Anterior</button><div style=\"text-align:center;font-weight:700;font-size:14px\">Semana " + p1[2] + "/" + p1[1] + " al " + p2[2] + "/" + p2[1] + "/" + p2[0] + "</div><button class=\"btn b-sec b-sm\" onclick=\"asisSemanaMover(7)\">Siguiente ▶</button></div>"
    + "<div style=\"display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:8px 0\">"
    + "<div style=\"background:#E8F5E9;border-radius:12px;padding:10px 12px\"><div style=\"font-size:11.5px;color:#1B5E20\">Asistieron</div><div style=\"font-size:22px;font-weight:700;color:#1B5E20\">" + sm.asis + "<span style=\"font-size:13px;font-weight:400\"> de " + sm.total + "</span></div></div>"
    + "<div style=\"background:#FFF3E0;border-radius:12px;padding:10px 12px\"><div style=\"font-size:11.5px;color:#E65100\">Llegadas tarde</div><div style=\"font-size:22px;font-weight:700;color:#E65100\">" + sm.tardes + "</div></div>"
    + "<div style=\"background:#FDECEA;border-radius:12px;padding:10px 12px\"><div style=\"font-size:11.5px;color:#B71C1C\">Faltas</div><div style=\"font-size:22px;font-weight:700;color:#B71C1C\">" + sm.faltas + "</div></div>"
    + "<div style=\"background:#E3F2FD;border-radius:12px;padding:10px 12px\"><div style=\"font-size:11.5px;color:#0D47A1\">Permisos</div><div style=\"font-size:22px;font-weight:700;color:#0D47A1\">" + sm.perm + "</div></div></div>"
    + "<div style=\"display:flex;gap:6px;overflow-x:auto;padding:4px 0 8px\">" + chip("todos", "Todos", r.trabajadores.length) + chip("faltas", "Con faltas", r.trabajadores.filter(function (t) { return semPasa(t, "faltas"); }).length) + chip("tardes", "Con tardanzas", r.trabajadores.filter(function (t) { return semPasa(t, "tardes"); }).length) + chip("permisos", "Con permiso", r.trabajadores.filter(function (t) { return semPasa(t, "permisos"); }).length) + chip("perfectos", "Sin faltas ni tardanzas", r.trabajadores.filter(function (t) { return semPasa(t, "perfectos"); }).length) + chip("sin", "Sin registro", r.trabajadores.filter(function (t) { return semPasa(t, "sin"); }).length) + "</div>"
    + (lista.length ? "<div style=\"overflow-x:auto;border:1px solid #E1E8E3;border-radius:12px\"><table style=\"margin:0\">" + th + filas + "</table></div>" : "<div class=\"empty\">Nadie cumple ese filtro esta semana.</div>")
    + "<div style=\"display:flex;gap:6px;margin-top:10px\"><button class=\"btn b-sec b-sm\" onclick=\"asisPDFSemana()\">📄 PDF</button><button class=\"btn b-sec b-sm\" onclick=\"asisCopiarSemana()\">📲 Copiar texto</button></div>"
    + "<div class=\"asis-sub\" style=\"margin-top:8px\">P presente · T tarde (minutos) · F falta · Perm permiso · – sin registro. Toca un nombre para ver su historial.</div>";
}

// ── PDF de la semana (con colores) ──
function asisPDFSemana() {
  if (!SEM.r) { asisToast("Primero genera la vista semanal.", "warn"); return; }
  var r = SEM.r, lista = semLista(); if (!lista.length) { asisToast("No hay registros con ese filtro para el PDF.", "warn"); return; }
  var cab = ["Trabajador"].concat(SEM.dias.map(function (iso) { var p = iso.split("-"); return SEM_DIAS[semDow(iso)] + " " + p[2]; })).concat(["Asist.", "Tarde", "Falta"]);
  var cuerpo = lista.map(function (t) {
    return [t.nombre].concat(SEM.dias.map(function (iso) { var c = t.celdas && t.celdas[iso]; return c && SEM_COL[c.e] ? semCeldaTxt(c) + ((c.e === "Presente" || c.e === "Tarde") && c.h ? " " + c.h : "") : "–"; })).concat([t.presente + t.tarde, t.tarde || "", t.falta || ""]);
  });
  var rgb = function (h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; };
  var n = SEM.dias.length, p1 = r.desde.split("-"), p2 = r.hasta.split("-");
  asisPDF("Asistencia semanal " + p1[2] + "/" + p1[1] + " al " + p2[2] + "/" + p2[1] + "/" + p2[0] + " · " + semFiltroEtiqueta() + " · " + lista.length + (lista.length === 1 ? " persona" : " personas"), cab, cuerpo, "Asistencia_semana_" + r.desde + ".pdf", {
    columnStyles: (function () { var o = { 0: { cellWidth: 62 } }; for (var i = 1; i <= n + 3; i++) o[i] = { halign: "center" }; return o; })(),
    didParseCell: function (data) {
      if (data.section !== "body" || data.column.index < 1 || data.column.index > n) return;
      var t = String(data.cell.raw || ""), k = t.indexOf("Perm") === 0 ? SEM_COL.Permiso : t.charAt(0) === "P" ? SEM_COL.Presente : t.charAt(0) === "T" ? SEM_COL.Tarde : t.charAt(0) === "F" ? SEM_COL.Falta : null;
      if (k) { data.cell.styles.fillColor = rgb(k[1]); data.cell.styles.textColor = rgb(k[0]); data.cell.styles.fontStyle = "bold"; }
    }
  });
}

// ── texto para WhatsApp ──
function asisCopiarSemana() {
  if (!SEM.r) { asisToast("Primero genera la vista semanal.", "warn"); return; }
  var r = SEM.r, sm = semResumen(r), p1 = r.desde.split("-"), p2 = r.hasta.split("-");
  var nom = function (arr) { return arr.length ? arr.map(function (t) { return "• " + t.nombre; }).join("\n") : "• ninguno"; };
  var tarde = r.trabajadores.filter(function (t) { return t.tarde > 0; }).map(function (t) { return { nombre: t.nombre + " (" + t.tarde + (t.tarde === 1 ? " vez" : " veces") + ")" }; });
  var falta = r.trabajadores.filter(function (t) { return t.falta > 0; }).map(function (t) { return { nombre: t.nombre + " (" + t.falta + (t.falta === 1 ? " día" : " días") + ")" }; });
  var perm = r.trabajadores.filter(function (t) { return t.permiso > 0; }).map(function (t) { return { nombre: t.nombre + " (" + t.permiso + (t.permiso === 1 ? " día" : " días") + ")" }; });
  var l = ["ASISTENCIA SEMANAL " + p1[2] + "/" + p1[1] + " al " + p2[2] + "/" + p2[1] + "/" + p2[0], "Asistieron " + sm.asis + " de " + sm.total + " · tardanzas " + sm.tardes + " · faltas " + sm.faltas + " · permisos " + sm.perm, "", "LLEGARON TARDE", nom(tarde), "", "FALTAS", nom(falta), "", "PERMISOS", nom(perm)];
  asisCopiar(l.join("\n"));
}

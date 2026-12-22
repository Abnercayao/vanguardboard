/* VanguardBoard - lógica (sin dependencias). Se usa en el navegador y en Node. */
(function (root) {
  const COLUMNAS = ["fecha", "pc", "cliente", "hora_inicio", "hora_fin", "tarifa_hora", "extras"];

  function parseCSV(texto) {
    const lineas = String(texto || "").replace(/\r/g, "").split("\n").filter(l => l.trim() !== "");
    if (lineas.length === 0) return { encabezado: [], filas: [] };
    const sep = lineas[0].includes(";") && !lineas[0].includes(",") ? ";" : ",";
    const encabezado = lineas[0].split(sep).map(s => s.trim().toLowerCase());
    const filas = lineas.slice(1).map((l, i) => {
      const celdas = l.split(sep).map(s => s.trim());
      const obj = { _linea: i + 2 };
      encabezado.forEach((c, j) => { obj[c] = celdas[j] === undefined ? "" : celdas[j]; });
      return obj;
    });
    return { encabezado, filas };
  }

  function aMinutos(h) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(h || "");
    if (!m) return null;
    const hh = +m[1], mm = +m[2];
    if (mm > 59 || hh > 24 || (hh === 24 && mm !== 0)) return null;
    return hh * 60 + mm;
  }

  function fechaValida(f) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f || "");
    if (!m) return false;
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
  }

  function validar(parsed, cfg) {
    const numPCs = (cfg && cfg.numPCs) || 10;
    const errores = [], validas = [];
    if (!parsed.encabezado.length) {
      return { validas, errores, errorGeneral: "El archivo está vacío. Carga un CSV con encabezado y al menos una sesión." };
    }
    const faltan = COLUMNAS.filter(c => c !== "extras" && !parsed.encabezado.includes(c));
    if (faltan.length) {
      return { validas, errores, errorGeneral: "Faltan columnas: " + faltan.join(", ") + ". Columnas esperadas: " + COLUMNAS.join(", ") + "." };
    }
    if (!parsed.filas.length) {
      return { validas, errores, errorGeneral: "El archivo solo tiene encabezado: no hay sesiones que analizar." };
    }
    parsed.filas.forEach(f => {
      const motivos = [];
      if (!fechaValida(f.fecha)) motivos.push("fecha inválida (use AAAA-MM-DD)");
      const pcm = /^PC(\d{2})$/i.exec(f.pc || "");
      if (!pcm || +pcm[1] < 1 || +pcm[1] > numPCs) motivos.push("PC fuera de rango (PC01–PC" + String(numPCs).padStart(2, "0") + ")");
      const ini = aMinutos(f.hora_inicio), fin = aMinutos(f.hora_fin);
      if (ini === null) motivos.push("hora de inicio inválida");
      if (fin === null) motivos.push("hora de fin inválida");
      if (ini !== null && fin !== null && fin <= ini) motivos.push("la hora de fin no es posterior al inicio");
      const tarifa = Number(String(f.tarifa_hora).replace(",", "."));
      if (f.tarifa_hora === "" || !isFinite(tarifa)) motivos.push("tarifa no numérica");
      else if (tarifa < 0) motivos.push("tarifa negativa");
      const extrasTxt = f.extras === undefined || f.extras === "" ? "0" : String(f.extras).replace(",", ".");
      const extras = Number(extrasTxt);
      if (!isFinite(extras) || extras < 0) motivos.push("extras inválido");
      if (motivos.length) errores.push({ linea: f._linea, motivo: motivos.join("; ") });
      else validas.push({ fecha: f.fecha, pc: f.pc.toUpperCase(), cliente: f.cliente || "(sin alias)", ini, fin, tarifa, extras });
    });
    return { validas, errores, errorGeneral: null };
  }

  function analizar(validas, cfg) {
    const numPCs = cfg.numPCs, apertura = cfg.apertura, cierre = cfg.cierre;
    const dias = new Set(validas.map(s => s.fecha));
    const porPC = {}, minutosHora = {};
    for (let h = apertura; h < cierre; h++) minutosHora[h] = 0;
    let ingresos = 0, minutos = 0;
    validas.forEach(s => {
      const dur = s.fin - s.ini;
      const monto = (dur / 60) * s.tarifa + s.extras;
      ingresos += monto; minutos += dur;
      porPC[s.pc] = porPC[s.pc] || { pc: s.pc, sesiones: 0, horas: 0, ingresos: 0 };
      porPC[s.pc].sesiones++; porPC[s.pc].horas += dur / 60; porPC[s.pc].ingresos += monto;
      for (let h = apertura; h < cierre; h++) {
        const a = Math.max(s.ini, h * 60), b = Math.min(s.fin, (h + 1) * 60);
        if (b > a) minutosHora[h] += b - a;
      }
    });
    const capacidadHora = numPCs * 60 * dias.size;
    const ocupacionHora = Object.keys(minutosHora).map(h => ({
      hora: +h, ocupacion: capacidadHora ? minutosHora[h] / capacidadHora : 0
    }));
    const horasAtencion = cierre - apertura;
    return {
      dias: dias.size,
      sesiones: validas.length,
      ingresos,
      horasVendidas: minutos / 60,
      ocupacion: dias.size ? (minutos / 60) / (numPCs * horasAtencion * dias.size) : 0,
      ticketPromedio: validas.length ? ingresos / validas.length : 0,
      porPC: Object.values(porPC).sort((a, b) => a.pc.localeCompare(b.pc)),
      ocupacionHora
    };
  }

  /* Mejora v2: clasificación de horas y recomendaciones */
  function clasificar(ocupacionHora, umbrales) {
    const pico = umbrales.pico, valle = umbrales.valle;
    return ocupacionHora.map(o => ({ ...o, tipo: o.ocupacion >= pico ? "pico" : (o.ocupacion <= valle ? "valle" : "normal") }));
  }

  function rangos(horas) {
    const out = []; let ini = null, prev = null;
    horas.forEach(h => { if (ini === null) { ini = h; prev = h; } else if (h === prev + 1) prev = h; else { out.push([ini, prev + 1]); ini = h; prev = h; } });
    if (ini !== null) out.push([ini, prev + 1]);
    return out.map(([a, b]) => `${a}:00–${b}:00`).join(", ");
  }

  function recomendar(validas, r, cfg) {
    const horas = clasificar(r.ocupacionHora, cfg.umbrales);
    const valle = horas.filter(h => h.tipo === "valle").map(h => h.hora);
    const pico = horas.filter(h => h.tipo === "pico").map(h => h.hora);
    const enValle = validas.filter(s => valle.includes(Math.floor(s.ini / 60)));
    const base = enValle.length ? enValle : validas;
    const tarifaRef = base.length ? base.reduce((a, s) => a + s.tarifa, 0) / base.length : 0;
    const pcsExtra = cfg.pcsExtra || 2;
    const ingresoExtraSemana = valle.length * pcsExtra * tarifaRef * r.dias;
    const recs = [];
    if (valle.length) recs.push({ tipo: "valle", texto: `Horas valle (${rangos(valle)}): lanzar una promoción (ej. 2×1 o tarifa reducida). Si llenas ${pcsExtra} PCs más por hora valle a S/ ${tarifaRef.toFixed(2)}/h, ganarías unos S/ ${ingresoExtraSemana.toFixed(2)} adicionales en ${r.dias} día(s).` });
    if (pico.length) recs.push({ tipo: "pico", texto: `Horas pico (${rangos(pico)}): reforzar la atención en caja y evitar mantenimiento de PCs en ese horario; considerar reservas con anticipación.` });
    if (!valle.length && !pico.length) recs.push({ tipo: "normal", texto: "La ocupación es pareja: no hay horas pico ni valle con los umbrales elegidos." });
    return { horas, valle, pico, tarifaRef, ingresoExtraSemana, recs };
  }

  function resumenCSV(horas) {
    return "hora,ocupacion_pct,tipo\n" + horas.map(h => `${h.hora}:00,${(h.ocupacion * 100).toFixed(1)},${h.tipo}`).join("\n") + "\n";
  }

  const api = { COLUMNAS, parseCSV, validar, analizar, aMinutos, fechaValida, clasificar, recomendar, resumenCSV };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.VanguardLogic = api;
})(this);

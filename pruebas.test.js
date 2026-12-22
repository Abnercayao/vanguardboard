// Pruebas automáticas de VanguardBoard. Ejecutar: node pruebas.test.js
const fs = require("fs"), path = require("path"), assert = require("assert");
const L = require(path.join(__dirname, "logic.js"));
const cfg = { numPCs: 10, apertura: 10, cierre: 24, umbrales: { pico: 0.7, valle: 0.3 }, pcsExtra: 2 };
const leer = f => fs.readFileSync(path.join(__dirname, f), "utf8");
let ok = 0;
function prueba(nombre, fn) { fn(); ok++; console.log("OK  " + nombre); }

prueba("P1 Caso normal: CSV de ejemplo", () => {
  const v = L.validar(L.parseCSV(leer("sesiones_ejemplo.csv")), cfg);
  assert.strictEqual(v.errorGeneral, null); assert.strictEqual(v.errores.length, 0);
  const r = L.analizar(v.validas, cfg);
  assert.strictEqual(r.dias, 7); assert.strictEqual(r.porPC.length, 10);
  assert.ok(r.ingresos > 0 && r.ocupacion > 0 && r.ocupacion < 1);
  console.log(`    ${v.validas.length} sesiones, S/ ${r.ingresos.toFixed(2)}, ocupación ${(r.ocupacion * 100).toFixed(1)} %`);
});

prueba("P2a Datos vacíos: mensaje claro, sin romperse", () => {
  const v = L.validar(L.parseCSV(""), cfg);
  assert.ok(/vacío/.test(v.errorGeneral));
  const v2 = L.validar(L.parseCSV("fecha,pc,cliente,hora_inicio,hora_fin,tarifa_hora,extras\n"), cfg);
  assert.ok(/solo tiene encabezado/.test(v2.errorGeneral));
  const v3 = L.validar(L.parseCSV("a,b,c\n1,2,3"), cfg);
  assert.ok(/Faltan columnas/.test(v3.errorGeneral));
});

prueba("P2b Datos inválidos: 6 filas descartadas con motivo, 2 válidas", () => {
  const v = L.validar(L.parseCSV(leer("sesiones_con_errores.csv")), cfg);
  assert.strictEqual(v.validas.length, 2); assert.strictEqual(v.errores.length, 6);
  v.errores.forEach(e => console.log(`    línea ${e.linea}: ${e.motivo}`));
});

prueba("P3 Mejora: clasifica pico/valle y recomienda", () => {
  const v = L.validar(L.parseCSV(leer("sesiones_ejemplo.csv")), cfg);
  const r = L.analizar(v.validas, cfg);
  const rec = L.recomendar(v.validas, r, cfg);
  assert.deepStrictEqual(rec.valle, [10, 11, 12, 13]);
  assert.deepStrictEqual(rec.pico, [17, 18, 19, 20, 21]);
  assert.strictEqual(rec.recs.length, 2); assert.ok(rec.ingresoExtraSemana > 0);
  assert.ok(L.resumenCSV(rec.horas).startsWith("hora,ocupacion_pct,tipo"));
  rec.recs.forEach(x => console.log("    " + x.texto));
});

console.log(`\n${ok} pruebas aprobadas`);

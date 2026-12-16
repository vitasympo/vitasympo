// Pruebas del validador. Ejecutar: node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import { validar, fechaReal, problemaEnlace, problemaTexto, compararVersiones } from "../scripts/lib/validacion.mjs";

const HOY = "2026-12-16";
const base = () => ({
  actualizado: "2026-12-16",
  ciudades: { Lima: [-12.05, -77.04, "Perú"], Cusco: [-13.53, -71.97, "Perú"] },
  regiones: { "España": "Europa" },
  congresos: [{ n: "Congreso Peruano de Prueba 2027", o: "Sociedad de Prueba", p: ["med"], e: ["Cardiología"], c: "Lima", a: "2027-05-10", b: "2027-05-12", w: "https://ejemplo.org/congreso", f: "https://ejemplo.org/eventos" }],
});
const errores = (d) => validar(d, { hoy: HOY }).errores;

test("los datos reales del repositorio pasan la validación", () => {
  const d = JSON.parse(fs.readFileSync(new URL("../datos.json", import.meta.url), "utf8"));
  assert.deepEqual(validar(d).errores, []);
});
test("un congreso correcto no da errores", () => assert.deepEqual(errores(base()), []));

test("fechas que no existen se rechazan", () => {
  assert.equal(fechaReal("2027-02-31"), false);
  assert.equal(fechaReal("2027-13-01"), false);
  assert.equal(fechaReal("2028-02-29"), true);
  const d = base(); d.congresos[0].b = "2027-02-31";
  assert.match(errores(d).join(), /fecha de fin/);
});
test("fin antes del inicio o duración absurda", () => {
  const d = base(); d.congresos[0].b = "2027-05-01";
  assert.match(errores(d).join(), /antes de empezar/);
  d.congresos[0].b = "2027-09-01";
  assert.match(errores(d).join(), /dura más/);
});
test("enlaces: solo https, sin credenciales, sin javascript:, sin dominios dudosos", () => {
  assert.equal(problemaEnlace("https://sociedad.org/x"), "");
  assert.match(problemaEnlace("http://sociedad.org"), /https/);
  assert.match(problemaEnlace("javascript:alert(1)"), /https/);
  assert.match(problemaEnlace("https://usuario:clave@sociedad.org"), /usuario/);
  assert.match(problemaEnlace("https://192.168.0.1/"), /dominio/);
  assert.match(problemaEnlace("https://waset.org/medical-conference"), /dudosos/);
  assert.match(problemaEnlace("https://www.conferenceseries.com/x"), /dudosos/);
});
test("se revisan también los enlaces del temario y de los artículos", () => {
  const d = base(); d.congresos[0].tm = { u: "javascript:alert(1)" }; d.congresos[0].r = [{ t: "Nota", s: "Diario", u: "http://x.org" }];
  const e = errores(d).join("\n");
  assert.match(e, /tm\.u/); assert.match(e, /artículo 1/);
});
test("texto con HTML se rechaza", () => {
  assert.match(problemaTexto('<img src=x onerror="alert(1)">'), /</);
  const d = base(); d.congresos[0].n = "Congreso <script>alert(1)</script>";
  assert.match(errores(d).join(), /nombre/);
  const d2 = base(); d2.ciudades['Lima"><b>'] = [0, 0, "Perú"];
  assert.match(errores(d2).join(), /ciudad/);
});
test("claves desconocidas, profesiones inválidas y ciudades inexistentes", () => {
  const d = base(); Object.assign(d.congresos[0], { web: "https://x.org", p: ["medicina"], c: "Arequipa" });
  const e = errores(d).join("\n");
  assert.match(e, /clave desconocida "web"/); assert.match(e, /profesión desconocida/); assert.match(e, /Arequipa/);
});
test("videos con id inválido", () => {
  const d = base(); d.congresos[0].v = [{ id: "abc", t: "Video", c: "Canal" }];
  assert.match(errores(d).join(), /YouTube/);
});
test("duplicados exactos son error y los probables son aviso", () => {
  const d = base(); d.congresos.push({ ...d.congresos[0], n: "Congreso Peruano de Prueba (2027)" });
  assert.match(errores(d).join(), /duplicado/);
  const d2 = base(); d2.congresos.push({ ...d2.congresos[0], n: "Congreso Peruano de Prueba", a: "2027-05-11", w: "https://otra.org/" });
  assert.equal(errores(d2).length, 0);
  assert.match(validar(d2, { hoy: HOY }).avisos.join(), /posible duplicado/);
});
test("compararVersiones detecta cambios de fecha, nuevos y retirados", () => {
  const a = base(), b = base();
  b.congresos[0].a = "2027-06-01"; b.congresos[0].b = "2027-06-03";
  b.congresos.push({ ...a.congresos[0], n: "Otro congreso distinto", w: "https://otro.org/" });
  const r = compararVersiones(a, b);
  assert.equal(r.cambios.length, 1); assert.match(r.cambios[0].cambios[0], /fechas/);
  assert.equal(r.nuevos.length, 1);
  assert.equal(compararVersiones(b, a).retirados.length, 1);
});

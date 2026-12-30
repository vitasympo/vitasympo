// Monitoreo diario: revisa que los enlaces de cada congreso respondan y arma un informe.
// No cambia datos.json. Uso: node scripts/revisar-enlaces.mjs [--salida=informe] [--limite=N]
// Genera informe.json y informe.md. Siempre termina con código 0: el informe avisa, no bloquea.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { validar } from "./lib/validacion.mjs";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opcion = (n, d) => { const a = args.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : d; };
const base = opcion("salida", "informe");
const limite = Number(opcion("limite", "0")) || Infinity;
const datos = JSON.parse(fs.readFileSync(path.join(raiz, "datos.json"), "utf8"));
const hoy = new Date().toISOString().slice(0, 10);
const AGENTE = "Mozilla/5.0 (compatible; VitaSympoLinkCheck/1.0; +https://vitasympo.github.io/vitasympo/)";

// Qué enlaces revisar: de los próximos, todos; de los pasados, videos y artículos (lo que se muestra).
const tareas = [];
const vistos = new Map();
const agregar = (e, campo, url) => {
  if (!url) return;
  if (vistos.has(url)) { vistos.get(url).usos.push({ n: e.n, campo }); return; }
  const t = { url, usos: [{ n: e.n, campo }] };
  vistos.set(url, t); tareas.push(t);
};
for (const e of datos.congresos) {
  const proximo = e.b >= hoy;
  if (proximo) { agregar(e, "sitio oficial", e.w); agregar(e, "fuente", e.f); if (e.tm?.u) agregar(e, "programa", e.tm.u); }
  for (const r of e.r || []) agregar(e, "artículo", r.u);
  for (const v of e.v || []) agregar(e, "video", `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent("https://www.youtube.com/watch?v=" + v.id)}`);
}

async function probar(url) {
  const intentar = async (metodo) => {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 20000);
    try {
      const r = await fetch(url, { method: metodo, redirect: "follow", signal: ctl.signal, headers: { "user-agent": AGENTE, "accept-language": "es,en;q=0.8" } });
      try { await r.body?.cancel(); } catch {}
      return { estado: r.status, final: r.url };
    } finally { clearTimeout(t); }
  };
  try {
    let r = await intentar("HEAD");
    if (r.estado >= 400) r = await intentar("GET"); // muchos sitios no aceptan HEAD
    return r;
  } catch (err) {
    const causa = err?.cause?.code || err?.name || "error";
    return { estado: 0, error: causa };
  }
}
// Clasificación: 404/410 o dominio inexistente = roto. 401/403/429/5xx o tiempo agotado = no se pudo comprobar
// (muchos sitios bloquean revisiones automáticas; conviene mirarlos a mano si se repiten).
const clasificar = (r) => {
  if (r.estado >= 200 && r.estado < 400) return "ok";
  if (r.estado === 404 || r.estado === 410 || ["ENOTFOUND", "ERR_INVALID_URL", "CERT_HAS_EXPIRED", "ERR_TLS_CERT_ALTNAME_INVALID"].includes(r.error)) return "roto";
  return "dudoso";
};

const lista = tareas.slice(0, limite);
let i = 0;
async function trabajador() { while (i < lista.length) { const t = lista[i++]; t.resultado = await probar(t.url); t.tipo = clasificar(t.resultado); } }
await Promise.all(Array.from({ length: 8 }, trabajador));

const { errores, avisos, resumen } = validar(datos, { hoy });
const hace7 = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
const recienPasados = datos.congresos.filter((e) => e.b < hoy && e.b >= hace7);
const enCurso = datos.congresos.filter((e) => e.a <= hoy && e.b >= hoy);
const desactualizado = Math.round((Date.parse(hoy) - Date.parse(datos.actualizado)) / 864e5);
const rotos = lista.filter((t) => t.tipo === "roto");
const dudosos = lista.filter((t) => t.tipo === "dudoso");
const mostrarUrl = (u) => u.startsWith("https://www.youtube.com/oembed") ? decodeURIComponent(u.split("url=")[1]) : u;

const informe = {
  fecha: new Date().toISOString(),
  resumen: { revisados: lista.length, ok: lista.length - rotos.length - dudosos.length, rotos: rotos.length, sinComprobar: dudosos.length, diasSinActualizar: desactualizado },
  rotos: rotos.map((t) => ({ url: mostrarUrl(t.url), usos: t.usos, ...t.resultado })),
  sinComprobar: dudosos.map((t) => ({ url: mostrarUrl(t.url), usos: t.usos, ...t.resultado })),
  validacion: { errores, avisos, resumen },
  recienPasados: recienPasados.map((e) => ({ n: e.n, b: e.b, videos: (e.v || []).length })),
  enCurso: enCurso.map((e) => e.n),
};
fs.writeFileSync(`${base}.json`, JSON.stringify(informe, null, 2) + "\n");

const usos = (t) => t.usos.map((u) => `${u.n} (${u.campo})`).join("; ");
const md = [
  `## Informe diario de VitaSympo: ${hoy}`,
  "",
  `- Datos actualizados por última vez el **${datos.actualizado}**${desactualizado > 2 ? ` ⚠️ hace ${desactualizado} días: revisa que la actualización diaria esté funcionando` : ""}.`,
  `- Validación: ${errores.length ? `❌ ${errores.length} errores (la página no se publicará hasta corregirlos)` : "✅ sin errores"}; ${avisos.length} avisos.`,
  `- Enlaces revisados: ${lista.length}. ✅ ${informe.resumen.ok} responden, ❌ ${rotos.length} rotos, ⚠️ ${dudosos.length} no se pudieron comprobar.`,
  `- Congresos: ${resumen.proximos} próximos, ${enCurso.length} en curso hoy, ${recienPasados.length} terminaron en los últimos 7 días.`,
  "",
  ...(errores.length ? ["### Errores de datos", ...errores.map((x) => `- ${x}`), ""] : []),
  ...(rotos.length ? ["### Enlaces rotos (corregir o retirar)", ...rotos.map((t) => `- ${mostrarUrl(t.url)} (${t.resultado.estado || t.resultado.error}): ${usos(t)}`), ""] : []),
  ...(dudosos.length ? ["<details><summary>Enlaces que no se pudieron comprobar (el sitio bloquea revisiones automáticas o tardó demasiado)</summary>", "", ...dudosos.map((t) => `- ${mostrarUrl(t.url)} (${t.resultado.estado || t.resultado.error}): ${usos(t)}`), "", "</details>", ""] : []),
  ...(avisos.length ? ["### Avisos de calidad", ...avisos.map((x) => `- ${x}`), ""] : []),
  ...(recienPasados.length ? ["### Terminaron hace poco (buscar videos y artículos)", ...recienPasados.map((e) => `- ${e.n} (terminó el ${e.b}; ${(e.v || []).length} videos)`), ""] : []),
].join("\n");
fs.writeFileSync(`${base}.md`, md + "\n");
console.log(md);

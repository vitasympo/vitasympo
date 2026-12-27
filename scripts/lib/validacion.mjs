// Reglas que deben cumplir los datos de VitaSympo (datos.json).
// Se usa en scripts/validar.mjs, en las pruebas y en GitHub Actions antes de publicar.
// Los datos se leen con JSON.parse: nunca se ejecutan como código.

export const PROFESIONES = ["med", "odo", "enf", "tm", "obs", "kin", "bio", "nut", "vet"];
export const REGIONES = ["Latinoamérica", "Norteamérica", "Europa", "Asia", "África", "Oceanía"];

// Organizadores o agregadores de congresos de dudosa reputación ("depredadores").
// No se aceptan como sitio oficial ni como fuente.
export const DOMINIOS_BLOQUEADOS = [
  "waset.org", "conferenceindex.org", "omicsonline.org", "omicsgroup.org", "conferenceseries.com",
  "allconferencealert.com", "allconferencealert.net", "conferenceineurope.org", "conferencealerts.co.in",
  "globalsciencesociety.org", "iser.co", "iresearchers.org", "theires.org", "theiier.org",
];

const CLAVES_CONGRESO = {
  n: "nombre", o: "organiza", p: "profesiones", e: "especialidades", c: "ciudad",
  a: "fecha de inicio", b: "fecha de fin", w: "sitio oficial", f: "fuente",
  vf: "fecha de última verificación", x: "nota", tm: "temario", v: "videos", r: "artículos",
};
const OBLIGATORIAS = ["n", "o", "p", "e", "c", "a", "b", "w", "f"];
const DURACION_MAXIMA_DIAS = 31;

const esObjeto = (x) => x !== null && typeof x === "object" && !Array.isArray(x);

/** Fecha AAAA-MM-DD que existe de verdad en el calendario (rechaza 2027-02-31). */
export function fechaReal(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  if (y < 2000 || y > 2100) return false;
  const f = new Date(Date.UTC(y, m - 1, d));
  return f.getUTCFullYear() === y && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}

export const diasEntre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

/** Texto simple: sin etiquetas HTML ni caracteres de control. Devuelve el problema o "". */
export function problemaTexto(s, max = 300) {
  if (typeof s !== "string") return "no es texto";
  if (!s.trim()) return "está vacío";
  if (s.length > max) return `es demasiado largo (más de ${max} caracteres)`;
  if (/[\u0000-\u001f\u007f]/.test(s)) return "tiene caracteres de control";
  if (/[<>]/.test(s)) return "tiene los signos < o > (no se permite HTML)";
  if (/javascript:|data:|vbscript:/i.test(s)) return "tiene un esquema de enlace peligroso";
  return "";
}

/** Enlace seguro: https, sin usuario/contraseña, con dominio real y no bloqueado. */
export function problemaEnlace(u) {
  if (typeof u !== "string" || !u) return "falta";
  if (u.length > 2000) return "es demasiado largo";
  if (/\s/.test(u)) return "tiene espacios";
  let url;
  try { url = new URL(u); } catch { return "no es una dirección válida"; }
  if (url.protocol !== "https:") return "debe empezar con https://";
  if (url.username || url.password) return "no puede llevar usuario ni contraseña";
  const host = url.hostname.toLowerCase();
  if (!host.includes(".") || /^[\d.]+$/.test(host) || host.startsWith("[") || host === "localhost")
    return "el dominio no es válido";
  if (DOMINIOS_BLOQUEADOS.some((d) => host === d || host.endsWith("." + d)))
    return `el dominio ${host} está en la lista de organizadores dudosos`;
  return "";
}

/** Nombre sin tildes, años, números ni palabras vacías: sirve para encontrar duplicados. */
export function nombreBase(n) {
  const vacias = new Set(["de", "del", "la", "el", "los", "las", "y", "en", "of", "the", "and", "for", "on", "congreso", "congress", "annual", "anual", "international", "internacional", "world", "mundial", "meeting", "reunion", "o", "th", "st", "nd", "rd"]);
  return String(n)
    .toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ").split(" ")
    .filter((w) => w && !/^\d+$/.test(w) && !vacias.has(w));
}
function parecido(a, b) {
  const A = new Set(nombreBase(a)), B = new Set(nombreBase(b));
  if (!A.size || !B.size) return 0;
  let comun = 0;
  for (const w of A) if (B.has(w)) comun++;
  return comun / Math.min(A.size, B.size);
}

/**
 * Revisa todos los datos. Devuelve { errores, avisos, resumen }.
 * errores: impiden publicar. avisos: conviene revisarlos, pero no bloquean.
 */
export function validar(datos, { hoy = new Date().toISOString().slice(0, 10) } = {}) {
  const errores = [], avisos = [];
  if (!esObjeto(datos)) return { errores: ["datos.json no contiene un objeto"], avisos, resumen: null };

  for (const k of Object.keys(datos))
    if (!["actualizado", "ciudades", "regiones", "congresos"].includes(k)) errores.push(`clave desconocida en datos.json: "${k}"`);
  if (!fechaReal(datos.actualizado)) errores.push(`"actualizado" no es una fecha real (AAAA-MM-DD): ${datos.actualizado}`);
  else if (datos.actualizado > hoy && diasEntre(hoy, datos.actualizado) > 1) errores.push(`"actualizado" está en el futuro: ${datos.actualizado}`);

  const C = datos.ciudades, RG = datos.regiones, E = datos.congresos;
  if (!esObjeto(C)) errores.push('"ciudades" debe ser un objeto');
  if (!esObjeto(RG)) errores.push('"regiones" debe ser un objeto');
  if (!Array.isArray(E)) errores.push('"congresos" debe ser una lista');
  if (!esObjeto(C) || !esObjeto(RG) || !Array.isArray(E)) return { errores, avisos, resumen: null };

  for (const [ciudad, v] of Object.entries(C)) {
    const pt = problemaTexto(ciudad, 80);
    if (pt) errores.push(`ciudad "${ciudad}": el nombre ${pt}`);
    if (!(Array.isArray(v) && v.length === 3)) { errores.push(`ciudad "${ciudad}": debe ser [latitud, longitud, "País"]`); continue; }
    const [lat, lng, pais] = v;
    if (typeof lat !== "number" || lat < -90 || lat > 90) errores.push(`ciudad "${ciudad}": latitud fuera de rango`);
    if (typeof lng !== "number" || lng < -180 || lng > 180) errores.push(`ciudad "${ciudad}": longitud fuera de rango`);
    const pp = problemaTexto(pais, 60);
    if (pp) errores.push(`ciudad "${ciudad}": el país ${pp}`);
  }
  for (const [pais, r] of Object.entries(RG)) {
    if (problemaTexto(pais, 60)) errores.push(`regiones: nombre de país inválido "${pais}"`);
    if (!REGIONES.includes(r)) errores.push(`regiones: "${pais}" tiene una región desconocida "${r}" (usa: ${REGIONES.join(", ")})`);
  }

  const exactos = new Map();
  E.forEach((e, i) => {
    const id = `#${i + 1} ${esObjeto(e) && typeof e.n === "string" ? e.n : "(sin nombre)"}`;
    if (!esObjeto(e)) { errores.push(`${id}: no es un objeto`); return; }
    for (const k of Object.keys(e)) if (!(k in CLAVES_CONGRESO)) errores.push(`${id}: clave desconocida "${k}"`);
    for (const k of OBLIGATORIAS) if (e[k] === undefined || e[k] === "" || (Array.isArray(e[k]) && !e[k].length))
      errores.push(`${id}: falta ${CLAVES_CONGRESO[k]} (${k})`);

    for (const [k, max] of [["n", 300], ["o", 200], ["x", 200]]) {
      if (e[k] === undefined) continue;
      const p = problemaTexto(e[k], max);
      if (p) errores.push(`${id}: ${CLAVES_CONGRESO[k]} (${k}) ${p}`);
    }
    if (e.p !== undefined) {
      if (!Array.isArray(e.p)) errores.push(`${id}: profesiones (p) debe ser una lista`);
      else {
        e.p.forEach((p) => { if (!PROFESIONES.includes(p)) errores.push(`${id}: profesión desconocida "${p}" (usa: ${PROFESIONES.join(" ")})`); });
        if (new Set(e.p).size !== e.p.length) errores.push(`${id}: profesión repetida`);
      }
    }
    if (e.e !== undefined) {
      if (!Array.isArray(e.e)) errores.push(`${id}: especialidades (e) debe ser una lista`);
      else e.e.forEach((s) => { const p = problemaTexto(s, 80); if (p) errores.push(`${id}: especialidad "${s}" ${p}`); });
    }
    if (typeof e.c === "string") {
      if (!C[e.c]) errores.push(`${id}: la ciudad "${e.c}" no está en "ciudades"`);
    } else if (e.c !== undefined) errores.push(`${id}: ciudad (c) debe ser texto`);

    const fa = fechaReal(e.a), fb = fechaReal(e.b);
    if (e.a !== undefined && !fa) errores.push(`${id}: fecha de inicio (a) no existe o no es AAAA-MM-DD: ${e.a}`);
    if (e.b !== undefined && !fb) errores.push(`${id}: fecha de fin (b) no existe o no es AAAA-MM-DD: ${e.b}`);
    if (fa && fb) {
      if (e.b < e.a) errores.push(`${id}: termina (${e.b}) antes de empezar (${e.a})`);
      else if (diasEntre(e.a, e.b) > DURACION_MAXIMA_DIAS) errores.push(`${id}: dura más de ${DURACION_MAXIMA_DIAS} días (${e.a} a ${e.b}); revisa las fechas`);
    }
    if (e.vf !== undefined) {
      if (!fechaReal(e.vf)) errores.push(`${id}: fecha de verificación (vf) no es una fecha real: ${e.vf}`);
      else if (e.vf > hoy && diasEntre(hoy, e.vf) > 1) errores.push(`${id}: fecha de verificación (vf) está en el futuro`);
    }

    for (const k of ["w", "f"]) if (e[k] !== undefined) {
      const p = problemaEnlace(e[k]);
      if (p) errores.push(`${id}: ${CLAVES_CONGRESO[k]} (${k}) ${p}: ${e[k]}`);
    }

    if (e.tm !== undefined) {
      if (!esObjeto(e.tm)) errores.push(`${id}: temario (tm) debe ser un objeto {ej, u, l}`);
      else {
        for (const k of Object.keys(e.tm)) if (!["ej", "u", "l"].includes(k)) errores.push(`${id}: temario con clave desconocida "${k}"`);
        if (e.tm.ej !== undefined) {
          if (!Array.isArray(e.tm.ej)) errores.push(`${id}: temario.ej debe ser una lista`);
          else e.tm.ej.forEach((s) => { const p = problemaTexto(s, 200); if (p) errores.push(`${id}: eje del temario ${p}`); });
        }
        if (e.tm.u !== undefined) { const p = problemaEnlace(e.tm.u); if (p) errores.push(`${id}: enlace del programa (tm.u) ${p}: ${e.tm.u}`); }
        if (e.tm.l !== undefined) { const p = problemaTexto(e.tm.l, 120); if (p) errores.push(`${id}: texto del enlace del programa (tm.l) ${p}`); }
      }
    }
    if (e.v !== undefined) {
      if (!Array.isArray(e.v)) errores.push(`${id}: videos (v) debe ser una lista`);
      else e.v.forEach((v, j) => {
        if (!esObjeto(v)) { errores.push(`${id}: video ${j + 1} no es un objeto`); return; }
        for (const k of Object.keys(v)) if (!["id", "t", "c"].includes(k)) errores.push(`${id}: video ${j + 1} con clave desconocida "${k}"`);
        if (typeof v.id !== "string" || !/^[\w-]{11}$/.test(v.id)) errores.push(`${id}: video ${j + 1} tiene un id de YouTube inválido`);
        for (const k of ["t", "c"]) { const p = problemaTexto(v[k], 200); if (p) errores.push(`${id}: video ${j + 1} (${k}) ${p}`); }
      });
    }
    if (e.r !== undefined) {
      if (!Array.isArray(e.r)) errores.push(`${id}: artículos (r) debe ser una lista`);
      else e.r.forEach((r, j) => {
        if (!esObjeto(r)) { errores.push(`${id}: artículo ${j + 1} no es un objeto`); return; }
        for (const k of Object.keys(r)) if (!["t", "s", "u"].includes(k)) errores.push(`${id}: artículo ${j + 1} con clave desconocida "${k}"`);
        for (const k of ["t", "s"]) { const p = problemaTexto(r[k], 300); if (p) errores.push(`${id}: artículo ${j + 1} (${k}) ${p}`); }
        const p = problemaEnlace(r.u); if (p) errores.push(`${id}: artículo ${j + 1}, enlace (u) ${p}`);
      });
    }

    // Duplicado exacto: mismo nombre base e igual fecha de inicio.
    if (typeof e.n === "string" && fa) {
      const clave = nombreBase(e.n).join(" ") + "|" + e.a;
      if (exactos.has(clave)) errores.push(`${id}: duplicado de #${exactos.get(clave) + 1} (mismo nombre y misma fecha)`);
      else exactos.set(clave, i);
    }
  });

  // Duplicados probables: fechas que se cruzan y nombre parecido o mismo sitio oficial.
  for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) {
    const x = E[i], y = E[j];
    if (!esObjeto(x) || !esObjeto(y) || !fechaReal(x.a) || !fechaReal(y.a) || !fechaReal(x.b) || !fechaReal(y.b)) continue;
    if (!(x.a <= y.b && y.a <= x.b)) continue;
    const mismaWeb = x.w && x.w === y.w;
    if (mismaWeb || (x.c === y.c && parecido(x.n, y.n) >= 0.6) || parecido(x.n, y.n) >= 0.85)
      avisos.push(`posible duplicado: #${i + 1} "${x.n}" y #${j + 1} "${y.n}" (fechas que se cruzan${mismaWeb ? ", mismo sitio oficial" : ""})`);
  }

  const proximos = E.filter((e) => esObjeto(e) && typeof e.b === "string" && e.b >= hoy);
  const resumen = {
    congresos: E.length,
    proximos: proximos.length,
    pasados: E.length - proximos.length,
    ciudades: Object.keys(C).length,
    paises: new Set(Object.values(C).map((v) => (Array.isArray(v) ? v[2] : ""))).size,
    conVideo: E.filter((e) => esObjeto(e) && Array.isArray(e.v) && e.v.length).length,
    sinVerificar: proximos.filter((e) => !e.vf).length,
    actualizado: datos.actualizado,
  };
  return { errores, avisos, resumen };
}

/** Compara dos versiones de los datos: congresos nuevos, retirados y cambios de fecha, ciudad o enlace. */
export function compararVersiones(antes, despues) {
  const lista = (d) => (d && Array.isArray(d.congresos) ? d.congresos.filter(esObjeto) : []);
  const clave = (e) => nombreBase(e.n).join(" ") + "|" + String(e.a || "").slice(0, 4);
  const A = new Map(lista(antes).map((e) => [clave(e), e]));
  const porWeb = new Map(lista(antes).map((e) => [e.w, e]));
  const nuevos = [], retirados = [], cambios = [];
  const emparejados = new Set();
  for (const e of lista(despues)) {
    let previo = A.get(clave(e));
    if (!previo || emparejados.has(previo)) previo = porWeb.get(e.w);
    if (!previo || emparejados.has(previo)) { nuevos.push(e); continue; }
    emparejados.add(previo);
    const dif = [];
    if (previo.a !== e.a || previo.b !== e.b) dif.push(`fechas ${previo.a} a ${previo.b} pasan a ${e.a} a ${e.b}`);
    if (previo.c !== e.c) dif.push(`ciudad ${previo.c} pasa a ${e.c}`);
    if (previo.w !== e.w) dif.push("cambia el sitio oficial");
    if (dif.length) cambios.push({ n: e.n, cambios: dif });
  }
  for (const e of lista(antes)) if (!emparejados.has(e)) retirados.push(e);
  return { nuevos, retirados, cambios };
}

// Arma la carpeta _site que GitHub Actions publica en GitHub Pages.
// Si los datos tienen errores, se detiene y NO se publica nada: queda en línea la versión anterior.
// Uso: node scripts/construir.mjs [--informe=informe.json]
import fs from "fs";
import path from "path";
import { validar } from "./lib/validacion.mjs";

const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const salida = path.join(raiz, "_site");
const SITIO = "https://vitasympo.github.io/vitasympo/";
const args = process.argv.slice(2);
const opcion = (n) => { const a = args.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : null; };

const datos = JSON.parse(fs.readFileSync(path.join(raiz, "datos.json"), "utf8"));
const hoy = new Date().toISOString().slice(0, 10);
const { errores, resumen } = validar(datos, { hoy });
if (errores.length) {
  console.error("No se publica: datos.json tiene errores.\n  " + errores.join("\n  "));
  process.exit(1);
}

fs.rmSync(salida, { recursive: true, force: true });
fs.mkdirSync(salida);
const ARCHIVOS = ["index.html", "terminos.html", "app.js", "datos.json", "land.txt", "favicon.svg", "favicon-32.png", "apple-touch-icon.png", "icon-512.png", ".nojekyll", "sitemap.xml", "fuentes"];
for (const f of ARCHIVOS) fs.cpSync(path.join(raiz, f), path.join(salida, f), { recursive: true });

const C = datos.ciudades;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const proximos = datos.congresos.filter((e) => e.b >= hoy).sort((a, b) => a.a.localeCompare(b.a));

// 1. Datos estructurados Schema.org (Event) para buscadores.
const PROF = { med: "Medicina", odo: "Odontología", enf: "Enfermería", tm: "Tecnología médica", obs: "Obstetricia", kin: "Kinesiología y fisioterapia", bio: "Biología", nut: "Nutrición", vet: "Veterinaria" };
const eventos = proximos.map((e) => ({
  "@type": "Event",
  name: e.n,
  startDate: e.a,
  endDate: e.b,
  eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
  eventStatus: "https://schema.org/EventScheduled",
  location: { "@type": "Place", name: e.c, address: { "@type": "PostalAddress", addressLocality: e.c, addressCountry: C[e.c][2] } },
  organizer: { "@type": "Organization", name: e.o },
  url: e.w,
  about: [...e.p.map((p) => PROF[p]), ...e.e].join(", "),
}));
const jsonld = { "@context": "https://schema.org", "@graph": [{ "@type": "WebSite", name: "VitaSympo", url: SITIO, inLanguage: "es" }, ...eventos] };
// En JSON dentro de <script>, "<" se escribe como \u003c para que ningún texto pueda cerrar la etiqueta.
const bloqueJsonld = `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, "\\u003c")}</script>`;

// 2. Lista sin JavaScript (dentro de <noscript>): los próximos congresos con su enlace oficial.
const fechaLarga = (s) => new Date(s + "T12:00:00Z").toLocaleDateString("es", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const listaSinJs = `<ul class="list">${proximos.map((e) => `<li class="ev"><div><h3>${esc(e.n)}</h3><p class="meta">${esc(fechaLarga(e.a))} al ${esc(fechaLarga(e.b))} · ${esc(e.c)}, ${esc(C[e.c][2])} · ${esc(e.o)}${e.vf ? "" : " · Por confirmar"} · <a href="${esc(e.w)}" rel="noopener noreferrer">Sitio oficial</a></p></div></li>`).join("")}</ul>`;

let index = fs.readFileSync(path.join(salida, "index.html"), "utf8");
for (const marca of ["<!--DATOS-ESTRUCTURADOS-->", "<!--LISTA-SIN-JS-->"]) if (!index.includes(marca)) { console.error(`Falta la marca ${marca} en index.html`); process.exit(1); }
index = index.replace("<!--DATOS-ESTRUCTURADOS-->", () => bloqueJsonld).replace("<!--LISTA-SIN-JS-->", () => listaSinJs);
fs.writeFileSync(path.join(salida, "index.html"), index);

// 3. Calendario completo para suscribirse (Google Calendar, Outlook, Apple): calendario.ics
const gd = (s) => s.replace(/-/g, "");
const siguiente = (s) => { const d = new Date(s + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10).replace(/-/g, ""); };
const txt = (s) => String(s).replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");
const plegar = (l) => { const out = []; let x = l; while (x.length > 74) { out.push(x.slice(0, 74)); x = " " + x.slice(74); } out.push(x); return out.join("\r\n"); };
const sello = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
const vevent = proximos.map((e) => ["BEGIN:VEVENT", `UID:${gd(e.a)}-${e.n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").slice(0, 60)}@vitasympo.github.io`, `DTSTAMP:${sello}`, `DTSTART;VALUE=DATE:${gd(e.a)}`, `DTEND;VALUE=DATE:${siguiente(e.b)}`, `SUMMARY:${txt(e.n)}`, `LOCATION:${txt(e.c + ", " + C[e.c][2])}`, `DESCRIPTION:${txt(`Organiza: ${e.o}\nSitio oficial: ${e.w}\nConfirma fechas en el sitio oficial. Visto en VitaSympo.`)}`, `URL:${e.w}`, "END:VEVENT"].map(plegar).join("\r\n"));
fs.writeFileSync(path.join(salida, "calendario.ics"), ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//VitaSympo//Congresos//ES", "CALSCALE:GREGORIAN", "X-WR-CALNAME:VitaSympo: congresos de salud", "X-PUBLISHED-TTL:PT12H", ...vevent, "END:VCALENDAR"].join("\r\n") + "\r\n");

// 4. Sitemap con la fecha de la última actualización.
fs.writeFileSync(path.join(salida, "sitemap.xml"), fs.readFileSync(path.join(salida, "sitemap.xml"), "utf8").replace(/<\/loc>/g, `</loc><lastmod>${datos.actualizado}</lastmod>`));

// 5. Registro de la ejecución: estado.json (la página muestra la fecha y hora de publicación).
const repo = process.env.GITHUB_REPOSITORY, run = process.env.GITHUB_RUN_ID;
let enlaces = null;
const inf = opcion("informe");
if (inf && fs.existsSync(inf)) { try { enlaces = JSON.parse(fs.readFileSync(inf, "utf8")).resumen || null; } catch { enlaces = null; } }
const estado = {
  publicado: new Date().toISOString(),
  commit: (process.env.GITHUB_SHA || "").slice(0, 7) || null,
  ejecucion: repo && run ? `https://github.com/${repo}/actions/runs/${run}` : null,
  datos: resumen,
  enlaces,
};
fs.writeFileSync(path.join(salida, "estado.json"), JSON.stringify(estado, null, 2) + "\n");

console.log(`Sitio armado en _site: ${resumen.congresos} congresos (${proximos.length} próximos), ${eventos.length} eventos para buscadores, calendario.ics listo.`);

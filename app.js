// VitaSympo: lógica de la página. Lee datos.json (JSON puro, nunca se ejecuta como código).
// Regla de seguridad: todo texto que viene de los datos pasa por la plantilla html``, que lo escapa
// siempre, y todo enlace pasa por enlace(), que solo deja pasar direcciones https.
"use strict";
(() => {
const $ = (s) => document.getElementById(s);

// ---------- Plantillas seguras ----------
class Crudo { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const mostrar = (v) => v instanceof Crudo ? v.s : Array.isArray(v) ? v.map(mostrar).join("") : v == null || v === false ? "" : esc(v);
/** Plantilla HTML: cada ${valor} se escapa salvo que ya sea otra plantilla html``. */
const html = (partes, ...valores) => new Crudo(partes.reduce((o, p, i) => o + p + (i < valores.length ? mostrar(valores[i]) : ""), ""));
/** Solo enlaces https sin usuario ni contraseña; cualquier otra cosa se cambia por "#". */
const enlace = (u) => {
  try { const x = new URL(u); return x.protocol === "https:" && !x.username && !x.password ? x.href : "#"; } catch { return "#"; }
};
const poner = (el, h) => { el.innerHTML = h instanceof Crudo ? h.s : esc(h); };

function iniciar(VS) {
const C = VS.ciudades; // ciudad: [lat, lng, país]
const RG = VS.regiones;
const region = (p) => RG[p] || "Latinoamérica";
const VB = { "Mundo": [-170, -75, 345, 135], "Latinoamérica": [-120, -34, 90, 92], "Norteamérica": [-135, -63, 85, 45], "Europa": [-14, -66, 52, 32], "Asia": [60, -58, 95, 62], "África": [-22, -40, 78, 78], "Oceanía": [108, 6, 74, 46] };

const PROFS = [["", "Todas"], ["med", "Medicina"], ["odo", "Odontología"], ["enf", "Enfermería"], ["tm", "Tecnología médica"], ["obs", "Obstetricia"], ["kin", "Kinesiología y fisioterapia"], ["bio", "Biología"], ["nut", "Nutrición"], ["vet", "Veterinaria"]];
const PN = Object.fromEntries(PROFS);
// Solo se muestran congresos cuya ciudad existe (el validador ya lo exige; esto evita que la página falle).
const E = VS.congresos.filter((x) => C[x.c]).map((x, i) => ({ ...x, i, p: Array.isArray(x.p) && x.p.length ? x.p : ["med"], e: Array.isArray(x.e) ? x.e : [], pais: C[x.c][2], rg: region(C[x.c][2]), lat: C[x.c][0], lng: C[x.c][1], v: Array.isArray(x.v) ? x.v : [], r: Array.isArray(x.r) ? x.r : [] }));

const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const pd = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const t0 = new Date(); const today = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate());
const days = (s) => Math.round((pd(s) - today) / 864e5);
const km = (a, b, c, d) => { const R = 6371, r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return Math.round(2 * R * Math.asin(Math.sqrt(x))); };
const rng = (e) => { const A = pd(e.a), B = pd(e.b); return A.getMonth() == B.getMonth() ? `${A.getDate()}–${B.getDate()}` : `${A.getDate()} ${MES[A.getMonth()]}–${B.getDate()}`; };
const store = { get(k, d) { try { return localStorage.getItem("crs-" + k) ?? d; } catch (_) { return d; } }, set(k, v) { try { localStorage.setItem("crs-" + k, v); } catch (_) {} } };
const isPast = (e) => pd(e.b) < today;
const fecha = (s) => pd(s).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" });

const S = { view: "proximos", prof: store.get("prof", ""), city: store.get("city", "Lima"), esp: store.get("esp", ""), rg: store.get("rg", "Mundo"), pais: "", q: "", sort: store.get("sort", "fecha"), vid: false };
if (!Object.prototype.hasOwnProperty.call(PN, S.prof)) S.prof = ""; if (!C[S.city]) S.city = C.Lima ? "Lima" : Object.keys(C)[0]; if (!VB[S.rg]) S.rg = "Mundo";
if (!["fecha", "dist", "video"].includes(S.sort)) S.sort = "fecha";

const byProf = (e) => !S.prof || e.p.includes(S.prof);
const byRg = (e) => S.rg === "Mundo" || e.rg === S.rg;
const dist = (e) => km(C[S.city][0], C[S.city][1], e.lat, e.lng);
const match = (e) => byProf(e) && byRg(e) && (!S.esp || e.e.includes(S.esp)) && (!S.pais || e.pais === S.pais) && (!S.vid || e.v.length > 0) && (!S.q || norm(e.n + " " + e.o + " " + e.c + " " + e.pais).includes(S.q));

// Listas desplegables: se arman con elementos del DOM y textContent (nunca con HTML).
function opciones(sel, primera, lista, valor) {
  const f = document.createDocumentFragment();
  const o0 = document.createElement("option"); o0.value = ""; o0.textContent = primera; f.append(o0);
  for (const s of lista) { const o = document.createElement("option"); o.value = s; o.textContent = s; f.append(o); }
  sel.replaceChildren(f); sel.value = valor;
}
function fillProfs() {
  poner($("profs"), html`${PROFS.map(([k, l]) => { const n = E.filter((e) => !k || e.p.includes(k)).length; return html`<li><button type="button" data-k="${k}" aria-pressed="${String(k === S.prof)}">${l} <small>${n}</small></button></li>`; })}`);
}
function fillEsp() {
  const list = [...new Set(E.filter(byProf).flatMap((e) => e.e))].sort((a, b) => a.localeCompare(b, "es"));
  if (!list.includes(S.esp)) S.esp = "";
  opciones($("esp"), "Todas las áreas", list, S.esp);
}
function fillPais() {
  const list = [...new Set(E.filter((e) => byProf(e) && byRg(e)).map((e) => e.pais))].sort((a, b) => a.localeCompare(b, "es"));
  if (!list.includes(S.pais)) S.pais = "";
  opciones($("pais"), S.rg === "Mundo" ? "Todos los países" : "Todos los países de " + S.rg, list, S.pais);
}
poner($("regions"), html`${Object.keys(VB).map((r) => html`<button type="button" data-r="${r}" aria-pressed="${String(r === S.rg)}">${r === "Mundo" ? "Todo el mundo" : r}</button>`)}`);
{
  const cities = Object.keys(C).sort((a, b) => region(C[a][2]).localeCompare(region(C[b][2]), "es") || C[a][2].localeCompare(C[b][2], "es") || a.localeCompare(b, "es"));
  const f = document.createDocumentFragment(); let grupo = null;
  for (const c of cities) {
    if (!grupo || grupo.label !== C[c][2]) { grupo = document.createElement("optgroup"); grupo.label = C[c][2]; f.append(grupo); }
    const o = document.createElement("option"); o.value = c; o.textContent = c; grupo.append(o);
  }
  $("city").replaceChildren(f);
}
$("city").value = S.city; $("sort").value = S.sort;

function temario(e) {
  const t = e.tm; if (!t) return html`<p class="none">El organizador aún no publica el temario. Revisa el sitio oficial más cerca de la fecha.</p>`;
  return html`${t.ej && t.ej.length ? html`<ul class="ej">${t.ej.map((x) => html`<li>${x}</li>`)}</ul>` : ""}${t.u ? html`<a href="${enlace(t.u)}" target="_blank" rel="noopener noreferrer">${t.l || "Ver programa oficial"}</a>` : html`<p class="none">Programa detallado aún no publicado.</p>`}`;
}
const gd = (s) => s.replace(/-/g, "");
const nextDay = (s) => { const d = pd(s); d.setDate(d.getDate() + 1); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`; };
const outlook = (e) => "https://outlook.live.com/calendar/0/deeplink/compose?" + new URLSearchParams({ path: "/calendar/action/compose", rru: "addevent", allday: "true", startdt: e.a, enddt: nextDay(e.b).replace(/(\d{4})(\d{2})(\d{2})/, "$1-$2-$3"), subject: e.n, location: e.c + ", " + e.pais, body: `Organiza: ${e.o}\nSitio oficial: ${enlace(e.w)}\nVisto en VitaSympo` }).toString();
// Archivo iCalendar (.ics): sirve para Apple Calendar, Outlook de escritorio, Google Calendar y otros.
const icsTexto = (s) => String(s).replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");
// Las líneas de un .ics miden como máximo 75 bytes (no letras: "ó" ocupa 2). Igual que scripts/lib/ics.mjs.
const icsLinea = (l) => {
  const enc = new TextEncoder(); let out = "", n = 0;
  for (const c of l) { const b = enc.encode(c).length; if (n + b > 75) { out += "\r\n "; n = 1; } out += c; n += b; }
  return out;
};
function ics(lista) {
  const ahora = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const ev = lista.map((e) => ["BEGIN:VEVENT", `UID:${gd(e.a)}-${e.i}@vitasympo.github.io`, `DTSTAMP:${ahora}`, `DTSTART;VALUE=DATE:${gd(e.a)}`, `DTEND;VALUE=DATE:${nextDay(e.b)}`, `SUMMARY:${icsTexto(e.n)}`, `LOCATION:${icsTexto(e.c + ", " + e.pais)}`, `DESCRIPTION:${icsTexto(`Organiza: ${e.o}\nSitio oficial: ${enlace(e.w)}\nConfirma fechas en el sitio oficial. Visto en VitaSympo.`)}`, `URL:${enlace(e.w)}`, "END:VEVENT"].map(icsLinea).join("\r\n"));
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//VitaSympo//Congresos//ES", "CALSCALE:GREGORIAN", "X-WR-CALNAME:VitaSympo", ...ev, "END:VCALENDAR"].join("\r\n") + "\r\n";
}
function descargar(nombre, texto) {
  const url = URL.createObjectURL(new Blob([texto], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = nombre; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const gcal = (e) => "https://calendar.google.com/calendar/render?" + new URLSearchParams({ action: "TEMPLATE", text: e.n, dates: gd(e.a) + "/" + nextDay(e.b), location: e.c + ", " + e.pais, details: `Organiza: ${e.o}\nSitio oficial: ${enlace(e.w)}\nVisto en VitaSympo` }).toString();
function card(e) {
  const A = pd(e.a), past = isPast(e), d = days(e.a), k = dist(e);
  const when = past ? `Fue en ${MES[A.getMonth()]} ${A.getFullYear()}` : (d <= 0 ? "En curso" : d === 1 ? "Mañana" : `En ${d.toLocaleString("es")} días`);
  const vids = e.v.filter((v) => /^[\w-]{11}$/.test(v.id)).map((v) => html`<li><a class="vid" href="https://www.youtube.com/watch?v=${v.id}" target="_blank" rel="noopener noreferrer"><i class="play" aria-hidden="true"></i><span>${v.t}<small>${v.c} · YouTube</small></span></a></li>`);
  const arts = e.r.map((r) => html`<li><a href="${enlace(r.u)}" target="_blank" rel="noopener noreferrer">${r.t}</a><small>${r.s}</small></li>`);
  const media = past ? html`<div class="media">
  <div class="mcol"><h4>Videos</h4>${vids.length ? html`<ul>${vids}</ul>` : html`<p class="none">Sin video público todavía.</p>`}</div>
  <div class="mcol"><h4>Artículos</h4>${arts.length ? html`<ul>${arts}</ul>` : html`<p class="none">Sin artículos enlazados todavía.</p>`}</div>
  <div class="mcol"><h4>Temario</h4>${temario(e)}</div></div>` : html`<details class="tmr"><summary>Temario${e.tm && e.tm.u ? " y programa" : ""}</summary><div class="box">${temario(e)}</div></details>`;
  return html`<li class="ev">
  <div class="dt"><div class="d">${rng(e)}</div><div class="m">${MES[pd(e.b).getMonth()]} ${pd(e.b).getFullYear()}</div></div>
  <div><h3>${e.n}</h3><p class="meta">${e.c}, ${e.pais} · ${e.o}</p>
   <div class="tags">${!past && !e.vf ? html`<span class="tag c">Por confirmar</span>` : ""}${e.v.length ? html`<span class="tag v">${e.v.length === 1 ? "1 video" : e.v.length + " videos"}</span>` : ""}${e.p.map((p) => html`<span class="tag p">${PN[p] || p}</span>`)}${e.e.map((s) => html`<span class="tag">${s}</span>`)}${e.x ? html`<span class="tag">${e.x}</span>` : ""}</div></div>
  <div class="side"><span class="when">${when}</span><span class="src">${k < 15 ? "En tu ciudad" : "A " + k.toLocaleString("es") + " km de " + S.city}</span><a class="go" href="${enlace(e.w)}" target="_blank" rel="noopener noreferrer">Sitio oficial<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.5l5-5M4.5 3.5h4v4"/></svg></a>${past ? "" : html`<details class="calm"><summary class="cal" aria-label="Añadir ${e.n} a tu calendario">+ Calendario</summary><div class="calmenu"><a href="${gcal(e)}" target="_blank" rel="noopener noreferrer">Google Calendar</a><a href="${outlook(e)}" target="_blank" rel="noopener noreferrer">Outlook</a><button type="button" data-ics="${e.i}">Apple / iCalendar (.ics)</button></div></details>`}<span class="src"><a href="${enlace(e.f)}" target="_blank" rel="noopener noreferrer">fuente</a>${e.vf ? html` · verificado ${fecha(e.vf)}` : past ? "" : " · fecha y sede por confirmar"}</span></div>
  ${media}</li>`;
}

function render() {
  const past = S.view === "pasados";
  $("t-prox").classList.toggle("on", !past); $("t-pas").classList.toggle("on", past);
  $("t-prox").setAttribute("aria-current", past ? "false" : "page"); $("t-pas").setAttribute("aria-current", past ? "page" : "false");
  document.querySelectorAll("#profs button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === S.prof));
  document.querySelectorAll("#regions button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.r === S.rg));
  let L = E.filter((e) => isPast(e) === past && match(e));
  const byDate = past ? (a, b) => b.a.localeCompare(a.a) : (a, b) => a.a.localeCompare(b.a);
  L.sort(S.sort === "dist" ? (a, b) => dist(a) - dist(b) || byDate(a, b) : S.sort === "video" ? (a, b) => b.v.length - a.v.length || byDate(a, b) : byDate);
  VISIBLES = L; $("ics").hidden = past || !L.length;
  const nv = L.filter((e) => e.v.length).length;
  $("count").textContent = `${L.length} ${L.length === 1 ? "congreso" : "congresos"}${S.pais ? " en " + S.pais : S.rg !== "Mundo" ? " en " + S.rg : ""} · ${nv} con video`;
  const hint = !past && S.vid ? "Los videos aparecen cuando el congreso ya se realizó. Mira la pestaña “Pasados y grabaciones”." : "Prueba con otra área, otra región o todos los países.";
  poner($("list"), L.length ? html`${L.map(card)}` : html`<li class="empty">No hay congresos con estos filtros. ${hint}</li>`);
  const P = E.filter(byProf), up = P.filter((e) => !isPast(e));
  poner($("stats"), html`<li><b>${up.length}</b>próximos</li><li><b>${new Set(P.map((e) => e.pais)).size}</b>países</li><li><b>${P.filter((e) => e.v.length).length}</b>con video</li>`);
  const cand = up.filter((e) => (!S.esp || e.e.includes(S.esp))).sort((a, b) => a.a.localeCompare(b.a));
  const near = cand.filter((e) => dist(e) < 1500); const n = near[0] || cand[0];
  poner($("next"), n ? html`<div class="big">${rng(n)} ${MES[pd(n.b).getMonth()]}</div><div><b>${n.n}</b><p>${n.c}, ${n.pais} · ${near[0] ? "el más próximo cerca de " + S.city : "el más próximo para tu selección"}. <a class="nextlink" href="${enlace(n.w)}" target="_blank" rel="noopener noreferrer">Sitio oficial</a></p></div>` : html`<p>No hay congresos próximos para esta selección.</p>`);
  draw();
}

// ---------- Mapa ----------
let LAND = "", LANDS = "";
// trazo sin las uniones que cruzan el antimeridiano (Fiyi, Chukotka)
const unwrap = (d) => { let px = null; return d.replace(/([ML])\s*(-?[\d.]+)[ ,]+(-?[\d.]+)|Z/g, (m, c, x, y) => { if (!c) { px = null; return m; } x = +x; const cmd = c === "L" && px !== null && Math.abs(x - px) > 90 ? "M" : c; px = x; return cmd + x + " " + y; }); };
const svg = $("map"), tip = $("tip"), box = $("mapbox");
let VBNOW = null, VBRAF = 0; const RM = matchMedia("(prefers-reduced-motion: reduce)");
function zoomTo(v) {
  cancelAnimationFrame(VBRAF);
  const from = VBNOW; const same = from && from.every((n, i) => Math.abs(n - v[i]) < 1e-6);
  if (!from || same || RM.matches) { VBNOW = v.slice(); svg.setAttribute("viewBox", v.join(" ")); return; }
  const t0 = performance.now(), D = 560, ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const step = (now) => { const t = Math.min(1, (now - t0) / D), k = ease(t); VBNOW = from.map((n, i) => n + (v[i] - n) * k); svg.setAttribute("viewBox", VBNOW.join(" ")); if (t < 1) VBRAF = requestAnimationFrame(step); };
  VBRAF = requestAnimationFrame(step);
}
const num = (n) => Number(n).toFixed(3);
function draw() {
  const W = svg.clientWidth, H = svg.clientHeight; if (!W || !H) return;
  const v = VB[S.rg]; svg.setAttribute("preserveAspectRatio", "xMidYMid meet"); zoomTo(v);
  const k = Math.min(W / v[2], H / v[3]); const px = (n) => num(n / k);
  const up = E.filter((e) => !isPast(e) && byProf(e) && (!S.esp || e.e.includes(S.esp)));
  const by = {}; up.forEach((e) => { (by[e.c] = by[e.c] || []).push(e); });
  const me = C[S.city];
  const clave = [S.rg, W, H, LAND.length].join("|");
  if (clave !== BASEKEY) { BASEKEY = clave; poner($("mbase"), html`${base(px)}`); }
  const partes = [];
  partes.push(html`<circle cx="${num(me[1])}" cy="${num(-me[0])}" r="${px(9)}" fill="none" stroke="#fff" stroke-width="${px(2)}"/><circle cx="${num(me[1])}" cy="${num(-me[0])}" r="${px(3)}" fill="#fff"/>`);
  for (const [c, l] of Object.entries(by).sort((a, b) => b[1].length - a[1].length)) {
    const r = 4 + Math.sqrt(l.length) * 3.4; const on = S.pais === C[c][2];
    partes.push(html`<g class="dot${on ? " on" : ""}" data-c="${c}" tabindex="0" role="button" aria-label="${c}, ${C[c][2]}: ${l.length} ${l.length === 1 ? "congreso" : "congresos"}"><circle cx="${num(C[c][1])}" cy="${num(-C[c][0])}" r="${px(r)}" fill="#f0692a" stroke="#0a2c60" stroke-width="${px(1.5)}"/></g>`);
  }
  partes.push(html`<text x="${num(me[1] + 12 / k)}" y="${num(-me[0] + 5 / k)}" fill="#fff" font-size="${px(14)}" font-weight="600" stroke="#0a2c60" stroke-width="${px(4)}" paint-order="stroke" aria-hidden="true">${S.city}</text>`);
  poner($("mdots"), html`${partes}`);
}
// Capa fija del mapa (cuadrícula y continentes): se redibuja solo cuando cambia la región o el tamaño.
let BASEKEY = "";
function base(px) {
  const partes = [];
  for (let x = -150; x <= 150; x += 30) partes.push(html`<line x1="${x}" y1="-75" x2="${x}" y2="75" stroke="#8fb0e0" stroke-opacity=".09" stroke-width="${px(1)}"/>`);
  for (let y = -60; y <= 60; y += 30) partes.push(html`<line x1="-180" y1="${y}" x2="180" y2="${y}" stroke="#8fb0e0" stroke-opacity="${y ? .09 : .16}" stroke-width="${px(1)}"/>`);
  if (LAND) partes.push(html`<g aria-hidden="true"><path d="${LANDS}" transform="translate(${px(4)},${px(5)})" fill="#051a3d" opacity=".65"/><path d="${LANDS}" fill="#245aa6"/><path d="${LANDS}" fill="none" stroke="#8fb0e0" stroke-width="${px(1)}" stroke-linejoin="round"/></g>`);
  return partes;
}
const ro = new ResizeObserver(draw); ro.observe(svg);
fetch("land.txt").then((r) => r.ok ? r.text() : "").then((t) => { if (/^[MLZ0-9 .\-]*$/.test(t)) { LAND = t; LANDS = unwrap(t); draw(); } }).catch(() => {});

const pick = (c) => { if (!C[c]) return; const p = C[c][2]; S.pais = S.pais === p ? "" : p; $("pais").value = S.pais; if (S.view !== "proximos") location.hash = "proximos"; render(); document.querySelector("nav.tabs").scrollIntoView({ behavior: RM.matches ? "auto" : "smooth" }); };
svg.addEventListener("click", (ev) => { const g = ev.target.closest(".dot"); if (g) pick(g.dataset.c); });
svg.addEventListener("keydown", (ev) => { const g = ev.target.closest(".dot"); if (g && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); pick(g.dataset.c); } });
svg.addEventListener("mousemove", (ev) => { const g = ev.target.closest(".dot"); if (!g) { tip.style.display = "none"; return; } const c = g.dataset.c; if (!C[c]) return; const n = E.filter((e) => !isPast(e) && e.c === c && byProf(e) && (!S.esp || e.e.includes(S.esp))).length; tip.textContent = `${c}, ${C[c][2]} · ${n} ${n === 1 ? "congreso" : "congresos"}`; const b = box.getBoundingClientRect(); tip.style.display = "block"; tip.style.left = Math.max(0, Math.min(ev.clientX - b.left + 12, b.width - tip.offsetWidth)) + "px"; tip.style.top = Math.max(0, ev.clientY - b.top - 34) + "px"; });
svg.addEventListener("mouseleave", () => tip.style.display = "none");

let VISIBLES = [];
$("list").addEventListener("click", (ev) => { const b = ev.target.closest("button[data-ics]"); if (!b) return; const e = E.find((x) => String(x.i) === b.dataset.ics); if (e) descargar("congreso-vitasympo.ics", ics([e])); });
$("ics").addEventListener("click", () => { const L = VISIBLES.filter((e) => !isPast(e)); if (L.length) descargar("congresos-vitasympo.ics", ics(L)); });
$("profs").addEventListener("click", (ev) => { const b = ev.target.closest("button"); if (!b) return; S.prof = b.dataset.k; store.set("prof", S.prof); fillEsp(); fillPais(); store.set("esp", S.esp); render(); });
$("regions").addEventListener("click", (ev) => { const b = ev.target.closest("button"); if (!b) return; S.rg = b.dataset.r; store.set("rg", S.rg); fillPais(); render(); });
$("city").addEventListener("change", (e) => { S.city = e.target.value; store.set("city", S.city); render(); });
$("esp").addEventListener("change", (e) => { S.esp = e.target.value; store.set("esp", S.esp); render(); });
$("pais").addEventListener("change", (e) => { S.pais = e.target.value; render(); });
$("sort").addEventListener("change", (e) => { S.sort = e.target.value; store.set("sort", S.sort); render(); });
$("vid").addEventListener("change", (e) => { S.vid = e.target.checked; render(); });
$("q").addEventListener("input", (e) => { S.q = norm(e.target.value.trim()); render(); });
// Limpia todos los filtros; la ciudad ("Estoy en") se mantiene porque es tu ubicación, no un filtro.
$("reset").addEventListener("click", () => { S.prof = ""; S.esp = ""; S.pais = ""; S.q = ""; S.vid = false; S.rg = "Mundo"; S.sort = "fecha"; $("q").value = ""; $("vid").checked = false; $("sort").value = "fecha"; for (const k of ["prof", "esp"]) store.set(k, ""); store.set("rg", "Mundo"); store.set("sort", "fecha"); fillEsp(); fillPais(); render(); });
const route = () => { S.view = location.hash === "#pasados" ? "pasados" : "proximos"; render(); };
window.addEventListener("hashchange", route);
{ const [y, m, d] = VS.actualizado.split("-").map(Number); $("upd").textContent = new Date(y, m - 1, d).toLocaleDateString("es", { day: "numeric", month: "long", year: "numeric" }); }
fillProfs(); fillEsp(); fillPais(); route();
// Fecha y hora reales de la última publicación (la escribe GitHub Actions en estado.json).
fetch("estado.json", { cache: "no-cache" }).then((r) => r.ok ? r.json() : null).then((st) => {
  if (!st || !st.publicado) return; const d = new Date(st.publicado); if (isNaN(d)) return;
  $("pub").textContent = ` · publicado el ${d.toLocaleString("es", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })} (tu hora local)`;
}).catch(() => {});
}

fetch("datos.json", { cache: "no-cache" })
  .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
  .then(iniciar)
  .catch(() => {
    poner($("list"), html`<li class="empty">No se pudieron cargar los congresos. Revisa tu conexión y vuelve a cargar la página.</li>`);
  });
})();

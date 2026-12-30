// Prueba de la página en un navegador real (Chromium con Playwright).
// Uso: node scripts/construir.mjs && node tests/pagina.cjs _site
// Comprueba que la lista y el mapa cargan sin errores y que un dato malicioso NO se ejecuta.
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const raiz = path.resolve(process.argv[2] || "_site");
const tipos = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".txt": "text/plain", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".ics": "text/calendar", ".css": "text/css", ".xml": "application/xml" };
const fallas = [];
const comprobar = (cond, msg) => { if (!cond) fallas.push(msg); console.log(`${cond ? "✓" : "✗"} ${msg}`); };

const servidor = http.createServer((q, r) => {
  let f = path.join(raiz, decodeURIComponent(q.url.split("?")[0]));
  if (!f.startsWith(raiz)) { r.writeHead(403); return r.end(); }
  if (f.endsWith(path.sep)) f += "index.html";
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": tipos[path.extname(f)] || "application/octet-stream" }); r.end(d); });
});

servidor.listen(0, async () => {
  const url = `http://localhost:${servidor.address().port}/`;
  const nav = await chromium.launch();
  try {
    // 1. Página normal
    const p = await nav.newPage({ viewport: { width: 1280, height: 900 } });
    const errores = [];
    p.on("pageerror", (e) => errores.push(e.message));
    p.on("console", (m) => { if (m.type() === "error" && !/sibforms|ERR_|net::/.test(m.text())) errores.push(m.text()); });
    await p.route(/sibforms\.com/, (r) => r.abort());
    await p.goto(url);
    await p.waitForSelector(".ev", { timeout: 15000 });
    const n = await p.locator("#list .ev").count();
    comprobar(n > 0, `la lista muestra congresos próximos (${n})`);
    const crudos = JSON.parse(fs.readFileSync(path.join(raiz, "datos.json"), "utf8")).congresos;
    const sinVerificar = new Set(crudos.filter((e) => !e.vf).map((e) => e.n));
    const mal = await p.$$eval("#list .ev", (f, nombres) => f.filter((x) => nombres.includes(x.querySelector("h3").textContent) !== !!x.querySelector(".tag.c")).length, [...sinVerificar]);
    comprobar(mal === 0, "“Por confirmar” aparece solo en los congresos sin verificar");
    comprobar((await p.locator("#mdots .dot").count()) > 0, "el mapa muestra puntos");
    comprobar((await p.locator("#city option").count()) > 10, "la lista de ciudades se llenó");
    comprobar(/\d/.test(await p.textContent("#upd")), "se muestra la fecha de actualización");
    await p.waitForTimeout(500);
    comprobar(/publicado/.test(await p.textContent("#pub")), "se muestra la hora de publicación (estado.json)");
    comprobar((await p.locator('script[type="application/ld+json"]').count()) === 1, "hay datos estructurados para buscadores");
    // Calendario: el menú ofrece Google, Outlook y .ics
    await p.locator("#list .calm summary").first().click();
    comprobar(await p.locator("#list .calm[open] .calmenu a", { hasText: "Outlook" }).isVisible(), "el menú de calendario ofrece Outlook");
    const [descarga] = await Promise.all([p.waitForEvent("download"), p.locator("#list .calm[open] button[data-ics]").click()]);
    const ics = fs.readFileSync(await descarga.path(), "utf8");
    comprobar(ics.startsWith("BEGIN:VCALENDAR") && ics.includes("BEGIN:VEVENT"), "se descarga un archivo .ics válido");
    comprobar(ics.split("\r\n").every((l) => Buffer.byteLength(l) <= 75), "las líneas del .ics respetan el largo máximo");
    // Limpiar filtros restablece profesión y orden
    await p.locator('#profs button[data-k="odo"]').click();
    await p.selectOption("#sort", "dist");
    await p.click("#reset");
    comprobar((await p.locator('#profs button[aria-pressed="true"]').getAttribute("data-k")) === "" && (await p.inputValue("#sort")) === "fecha", "“Limpiar filtros” restablece profesión y orden");
    await p.click("#t-pas"); await p.waitForTimeout(200);
    comprobar((await p.locator("#list .ev").count()) > 0, "la pestaña de pasados muestra congresos");
    comprobar(errores.length === 0, `sin errores de JavaScript ${errores.join(" | ")}`);
    await p.close();

    // 2. Datos maliciosos: aunque se saltaran el validador, la página no debe ejecutarlos.
    const datos = JSON.parse(fs.readFileSync(path.join(raiz, "datos.json"), "utf8"));
    const malo = { ...datos.congresos.find((e) => e.b >= new Date().toISOString().slice(0, 10)) };
    malo.n = '<img src=x onerror="window.__xss=1">Congreso malicioso';
    malo.o = '"><svg onload="window.__xss=2">';
    malo.w = "javascript:window.__xss=3";
    malo.f = "https://usuario:clave@ejemplo.org/";
    malo.e = ['<b onmouseover="window.__xss=4">x</b>'];
    datos.ciudades['Lima"><img src=x onerror="window.__xss=5">'] = [-12, -77, '<img src=x onerror="window.__xss=6">'];
    datos.congresos.unshift(malo);
    const p2 = await nav.newPage();
    await p2.route(/datos\.json/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify(datos) }));
    await p2.route(/sibforms\.com/, (r) => r.abort());
    await p2.goto(url);
    await p2.waitForSelector(".ev");
    await p2.fill("#q", "malicioso"); await p2.waitForTimeout(200);
    await p2.locator("#list a.go").first().click({ trial: true }).catch(() => {});
    comprobar(await p2.evaluate(() => window.__xss === undefined), "el código malicioso en los datos no se ejecuta");
    comprobar((await p2.locator("#list img, #list svg[onload], #list b").count()) === 0, "no se crean etiquetas HTML desde los datos");
    comprobar((await p2.locator("#list a.go").first().getAttribute("href")) === "#", "un enlace javascript: se reemplaza por #");
    comprobar((await p2.textContent("#list h3")).includes("<img"), "el texto malicioso se muestra como texto plano");
    await p2.close();
  } finally {
    await nav.close(); servidor.close();
  }
  if (fallas.length) { console.error(`\n${fallas.length} comprobaciones fallaron.`); process.exit(1); }
  console.log("\nTodas las comprobaciones de la página pasaron.");
});

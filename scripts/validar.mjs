// Revisa datos.json antes de publicar.
// Uso:  node scripts/validar.mjs                 (revisa datos.json)
//       node scripts/validar.mjs --formatear     (además lo reescribe con el formato estándar)
//       node scripts/validar.mjs --antes=ARCHIVO (además lista qué cambió respecto de otra versión)
// Sale con código 1 si hay errores: en ese caso no se debe publicar.
import fs from "fs";
import { validar, compararVersiones } from "./lib/validacion.mjs";
import { formatear } from "./lib/formato.mjs";

const raiz = new URL("../", import.meta.url);
const args = process.argv.slice(2);
const opcion = (n) => { const a = args.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : null; };

if (fs.existsSync(new URL("datos.js", raiz))) {
  console.error("Error: datos.js ya no se usa. Los congresos van en datos.json (JSON puro). Pasa los cambios a datos.json y borra datos.js.");
  process.exit(1);
}

let texto, datos;
try {
  texto = fs.readFileSync(new URL("datos.json", raiz), "utf8");
  datos = JSON.parse(texto);
} catch (e) {
  console.error("Error: datos.json no se puede leer como JSON. " + e.message);
  process.exit(1);
}

const { errores, avisos, resumen } = validar(datos);

if (args.includes("--formatear") && !errores.length) {
  const nuevo = formatear(datos);
  if (nuevo !== texto) { fs.writeFileSync(new URL("datos.json", raiz), nuevo); console.log("datos.json reescrito con el formato estándar."); }
}

const antes = opcion("antes");
if (antes) {
  try {
    const previo = JSON.parse(fs.readFileSync(antes, "utf8"));
    const { nuevos, retirados, cambios } = compararVersiones(previo, datos);
    console.log(`Cambios: ${nuevos.length} nuevos, ${retirados.length} retirados, ${cambios.length} modificados.`);
    nuevos.forEach((e) => console.log(`  + ${e.n} (${e.a}, ${e.c})`));
    retirados.forEach((e) => console.log(`  - ${e.n} (${e.a}, ${e.c})`));
    cambios.forEach((c) => console.log(`  ~ ${c.n}: ${c.cambios.join("; ")}`));
  } catch (e) {
    console.log("No se pudo comparar con la versión anterior: " + e.message);
  }
}

if (avisos.length) console.log(`Avisos (no impiden publicar):\n  ${avisos.join("\n  ")}`);
if (errores.length) {
  console.error(`Errores (${errores.length}). Corrígelos antes de publicar:\n  ${errores.join("\n  ")}`);
  process.exit(1);
}
console.log(`OK: ${resumen.congresos} congresos (${resumen.proximos} próximos), ${resumen.ciudades} ciudades, actualizado ${resumen.actualizado}`);

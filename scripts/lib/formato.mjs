// Escribe datos.json siempre con el mismo formato: una ciudad y un congreso por línea.
// Así cada cambio diario se ve claro en el historial de GitHub.
const ORDEN = ["n", "o", "p", "e", "c", "a", "b", "w", "f", "vf", "x", "tm", "v", "r"];

export function formatear(d) {
  const linea = (o) => JSON.stringify(o);
  const ordenar = (e) => {
    const s = {};
    for (const k of ORDEN) if (k in e) s[k] = e[k];
    for (const k of Object.keys(e)) if (!(k in s)) s[k] = e[k];
    return s;
  };
  const bloque = (obj) =>
    Object.entries(obj).map(([k, v]) => `${JSON.stringify(k)}:${linea(v)}`).join(",\n");
  return (
    "{\n" +
    `"actualizado":${JSON.stringify(d.actualizado)},\n` +
    `"ciudades":{\n${bloque(d.ciudades)}\n},\n` +
    `"regiones":{\n${bloque(d.regiones)}\n},\n` +
    `"congresos":[\n${d.congresos.map((e) => linea(ordenar(e))).join(",\n")}\n]\n}\n`
  );
}

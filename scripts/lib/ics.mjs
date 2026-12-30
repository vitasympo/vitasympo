// Líneas de un calendario .ics: máximo 75 bytes UTF-8 cada una (RFC 5545), sin contar el salto.
// Se cuenta en bytes, no en letras ("ó" ocupa 2), y nunca se corta una letra por la mitad.
export function plegarLineaIcs(linea, max = 75) {
  let out = "", n = 0;
  for (const c of linea) {
    const b = Buffer.byteLength(c, "utf8");
    if (n + b > max) { out += "\r\n "; n = 1; }
    out += c; n += b;
  }
  return out;
}

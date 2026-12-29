# VitaSympo

Repositorio público y gratuito de congresos médicos y de ciencias de la salud (medicina, odontología, enfermería, tecnología médica, obstetricia, fisioterapia, biología, nutrición y veterinaria): próximos eventos con fecha, sede y enlace oficial, y lo que se compartió en los anteriores (videos libres de YouTube, artículos y fotos).

En línea: https://vitasympo.github.io/vitasympo/

## Archivos

- `index.html`: la página. `app.js`: su lógica (sin código dentro del HTML, para poder usar una política de seguridad estricta).
- `datos.json`: todos los congresos y ciudades, en JSON puro. **Es el único archivo que cambia en la actualización diaria.**
- `land.txt`: el contorno del mapa. `fuentes/`: la tipografía Figtree, alojada en el propio sitio.
- `terminos.html`: términos, aviso legal y privacidad.
- `scripts/validar.mjs`: revisa `datos.json` antes de publicar.
- `scripts/construir.mjs`: arma la carpeta `_site` que se publica (agrega calendario `.ics`, datos para buscadores y `estado.json`).
- `scripts/revisar-enlaces.mjs`: revisa que los enlaces respondan y arma el informe diario.
- `tests/`: pruebas automáticas del validador y de la página.
- `.github/workflows/publicar.yml`: valida, prueba y publica en GitHub Pages.

## Formato de `datos.json`

```json
{
"actualizado":"AAAA-MM-DD",
"ciudades":{ "Lima":[-12.05,-77.04,"Perú"] },
"regiones":{ "España":"Europa" },
"congresos":[
{"n":"Nombre","o":"Organiza","p":["med"],"e":["Cardiología"],"c":"Lima","a":"2027-05-10","b":"2027-05-12","w":"https://sitio-oficial","f":"https://fuente"}
]
}
```

Claves de cada congreso (una línea por congreso):

| Clave | Qué es | Obligatoria |
|---|---|---|
| `n` | nombre | sí |
| `o` | quién organiza | sí |
| `p` | profesiones: `med odo enf tm obs kin bio nut vet` | sí |
| `e` | especialidades o áreas (lista) | sí |
| `c` | ciudad (debe existir en `ciudades`) | sí |
| `a` / `b` | inicio / fin, `AAAA-MM-DD` (fechas reales, máximo 31 días) | sí |
| `w` | sitio oficial (`https://`) | sí |
| `f` | fuente donde se verificó (`https://`) | sí |
| `vf` | fecha de la última verificación, `AAAA-MM-DD`. Si falta en un congreso próximo, la página muestra “Por confirmar” | no (recomendada) |
| `x` | nota corta | no |
| `tm` | temario `{"ej":["eje 1"],"u":"https://programa","l":"texto del enlace"}` | no |
| `v` | videos de YouTube `[{"id":"11 caracteres","t":"título","c":"canal"}]` | no |
| `r` | artículos `[{"t":"título","s":"medio","u":"https://..."}]` | no |

Países que no son de Latinoamérica van en `regiones` (Norteamérica, Europa, Asia, África u Oceanía).

Reglas que revisa el validador: JSON válido, sin claves desconocidas, fechas que existen, enlaces solo `https://` sin usuario ni contraseña, sin dominios de organizadores dudosos (WASET, OMICS/ConferenceSeries, etc.), texto sin `<` ni `>`, videos con id válido y sin duplicados. Avisa (sin bloquear) de posibles duplicados con nombre parecido y fechas que se cruzan.

## Comandos

```bash
node scripts/validar.mjs                           # revisa datos.json
node scripts/validar.mjs --formatear               # además lo deja con el formato estándar
node scripts/validar.mjs --antes=version-vieja.json # además lista congresos nuevos, retirados y cambios de fecha
node --test tests/*.test.mjs                       # pruebas del validador
node scripts/construir.mjs                         # arma _site
node scripts/revisar-enlaces.mjs                   # revisa enlaces y escribe informe.md
```

## Publicación

Cada cambio en `main` pasa por GitHub Actions (`Validar y publicar`): valida los datos, corre las pruebas, prueba la página en un navegador y recién entonces publica. **Si algo falla, no se publica y queda en línea la última versión buena.**

Todos los días a las 7:30 (hora de Bolivia) se vuelve a publicar, se revisan los enlaces y se crea o actualiza el aviso **“Informe diario de VitaSympo”** en la pestaña Issues cuando hay enlaces rotos, errores o los datos llevan más de dos días sin actualizarse. Cuando todo está en orden, el aviso se cierra solo.

La página muestra la fecha de los datos y la hora real de la última publicación (`estado.json`). El calendario completo para suscribirse está en `calendario.ics`.

Configuración necesaria una sola vez: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

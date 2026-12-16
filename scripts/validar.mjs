// Revisa que datos.js esté bien antes de publicar. Uso: node scripts/validar.mjs
import fs from "fs";
const src=fs.readFileSync(new URL("../datos.js",import.meta.url),"utf8");
const window={};new Function("window",src)(window);
const {ciudades:C,regiones:RG,congresos:E,actualizado}=window.VS;
const err=[],d=/^\d{4}-\d{2}-\d{2}$/,PR=new Set(["med","odo","enf","tm","obs","kin","bio","nut"]);
if(!d.test(actualizado))err.push("actualizado sin fecha válida");
for(const[k,v]of Object.entries(C))if(!(Array.isArray(v)&&v.length===3&&typeof v[0]==="number"&&typeof v[1]==="number"&&typeof v[2]==="string"))err.push("ciudad mal escrita: "+k);
const vistos=new Set();
E.forEach((e,i)=>{const id=`#${i} ${e.n}`;
 for(const k of["n","o","c","a","b","w","f"])if(!e[k])err.push(`${id}: falta ${k}`);
 if(!Array.isArray(e.e)||!e.e.length)err.push(`${id}: falta especialidad (e)`);
 if(e.c&&!C[e.c])err.push(`${id}: la ciudad "${e.c}" no está en ciudades`);
 if(!d.test(e.a||"")||!d.test(e.b||"")||e.b<e.a)err.push(`${id}: fechas inválidas`);
 for(const k of["w","f"])if(e[k]&&!/^https?:\/\//.test(e[k]))err.push(`${id}: enlace ${k} inválido`);
 (e.p||[]).forEach(p=>{if(!PR.has(p))err.push(`${id}: profesión desconocida ${p}`)});
 (e.v||[]).forEach(v=>{if(!/^[\w-]{11}$/.test(v.id||""))err.push(`${id}: id de YouTube inválido`)});
 const key=(e.n+"|"+e.a).toLowerCase();if(vistos.has(key))err.push(`${id}: duplicado`);vistos.add(key);
});
if(err.length){console.error("Errores:\n"+err.join("\n"));process.exit(1)}
console.log(`OK: ${E.length} congresos, ${Object.keys(C).length} ciudades, actualizado ${actualizado}`);

// Lê o Cadastro Nacional de Obras (Receita Federal, dados abertos) e guarda no banco só o que interessa
// ao vendedor: obra de empresa (CNPJ), ativa, de porte e recente. Obra de pessoa física é ignorada.
// Uso:  node cno.mjs <pasta com cno.csv e cno_areas.csv> [--analisa]
// Para gravar: variáveis SUPABASE_URL e SUPABASE_SERVICE_KEY (nunca escritas no código).
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { join } from "node:path";

const pasta = process.argv[2] || ".", ANALISA = process.argv.includes("--analisa");
const AREA_MIN = +(process.env.CNO_AREA_MIN || 500), ANOS = +(process.env.CNO_ANOS || 4);
const hoje = new Date().toISOString().slice(0, 10), corte = `${+hoje.slice(0, 4) - ANOS}${hoje.slice(4)}`;

/** Separa uma linha de CSV com aspas. */
export function campos(l) {
  const out = []; let cur = "", q = false;
  for (let i = 0; i < l.length; i++) {
    const ch = l[i];
    if (q) { if (ch === '"') { if (l[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true; else if (ch === ",") { out.push(cur); cur = ""; } else cur += ch;
  }
  out.push(cur); return out;
}
const ALFA = "23456789CFGHJMPQRVWX";
/** Código de localização (Plus Code completo) para latitude e longitude do centro do quadrado. */
export function plusCode(c) {
  const s = String(c || "").toUpperCase().replace("+", "");
  if (s.length < 10 || String(c).indexOf("+") !== 8) return null;
  let lat = -90, lng = -180; const res = [20, 1, 0.05, 0.0025, 0.000125];
  for (let i = 0; i < 5; i++) {
    const a = ALFA.indexOf(s[2 * i]), b = ALFA.indexOf(s[2 * i + 1]);
    if (a < 0 || b < 0) return null;
    lat += a * res[i]; lng += b * res[i];
  }
  lat += res[4] / 2; lng += res[4] / 2;
  if (!(lat > -34.5 && lat < 6 && lng > -74.5 && lng < -34)) return null; // fora do Brasil: código errado
  return { lat: +lat.toFixed(6), lng: +lng.toFixed(6) };
}
const MIN = new Set(["da", "de", "do", "das", "dos", "e"]);
const titulo = (x) => String(x || "").trim().toLowerCase().split(/\s+/).map((w, i) => (i && MIN.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");
const linhas = (arq) => createInterface({ input: createReadStream(join(pasta, arq), { encoding: "latin1" }), crlfDelay: Infinity });

const guardadas = new Map(), est = { total: 0, ativas: 0, empresa: 0, porte: 0, recentes: 0, comPonto: 0, porUf: {}, porCidade: {} };
let cab = null;
for await (const l of linhas("cno.csv")) {
  if (!cab) { cab = campos(l); continue; }
  if (!l) continue;
  est.total++;
  const c = campos(l);
  if (c.length < 25 || c[1] !== "105" || c[22] !== "02") continue; // só Brasil e situação Ativa
  est.ativas++;
  if (!c[8] || c[8].length !== 14) continue; // sem CNPJ: pessoa física, não guardamos
  est.empresa++;
  const area = +c[21] || 0;
  if (!/^m2$/i.test(c[20]) || area < AREA_MIN) continue;
  est.porte++;
  if (!c[3] || c[3] < corte) continue;
  est.recentes++;
  const p = plusCode(c[25]); if (p) est.comPonto++;
  const uf = c[17], cidade = titulo(c[12]);
  est.porUf[uf] = (est.porUf[uf] || 0) + 1; est.porCidade[cidade + "/" + uf] = (est.porCidade[cidade + "/" + uf] || 0) + 1;
  guardadas.set(c[0], {
    fonte: "cno", id_fonte: c[0], cidade, uf, bairro: titulo(c[16]) || null, cep: c[7] || null,
    ender: [[c[13] && !/^outros$/i.test(c[13]) && !c[14].toUpperCase().startsWith(c[13].toUpperCase()) ? c[13] : "", c[14]].filter(Boolean).join(" "), c[15] && !/^s\/?n$/i.test(c[15]) ? c[15] : ""].filter(Boolean).join(", ").slice(0, 300) || null,
    titulo: c[10] ? c[10].slice(0, 150) : null, empresa: (c[24] || c[10] || "").slice(0, 150) || null, cnpj: c[8],
    area, inicio: c[3], alvara_em: c[5] || null, lat: p?.lat ?? null, lng: p?.lng ?? null, uso: null, validade: "2099-12-31", baixa: null, atualizado_em: new Date().toISOString(),
  });
}
// destinação e categoria (residencial multifamiliar, comercial, obra nova, reforma...)
let n = 0; const usos = {};
for await (const l of linhas("cno_areas.csv")) {
  if (!n++ || !l) continue;
  const c = campos(l), o = guardadas.get(c[0]);
  if (!o || c[4] !== "Principal") continue;
  if (!o.uso) { o.uso = [c[2], c[1]].filter(Boolean).join(" · ").slice(0, 120); o.categoria = c[1]; usos[c[1] + " | " + c[2]] = (usos[c[1] + " | " + c[2]] || 0) + 1; }
}
// reforma e demolição não interessam a quem vende para obra nova
// fica só o que é obra de verdade: obra nova, acréscimo e reforma. "Existente" é regularização de prédio pronto.
for (const [k, o] of guardadas) if (!o.categoria || !/obra nova|acr.scimo|reforma/i.test(o.categoria)) guardadas.delete(k);
const top = (o, k) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, k);
console.log(JSON.stringify({ ...est, guardadas: guardadas.size, porUf: top(est.porUf, 27), porCidade: top(est.porCidade, 25), usos: top(usos, 14), corte, AREA_MIN }, null, 1));
if (ANALISA) {
  const am = process.argv[process.argv.indexOf("--analisa") + 1];
  if (am) console.log("AMOSTRA " + JSON.stringify([...guardadas.values()].filter((o) => o.cidade === am && o.lat).sort((a, b) => b.inicio.localeCompare(a.inicio)).slice(0, 8).map(({ categoria, atualizado_em, ...o }) => o)));
  process.exit(0);
}

const URL_ = process.env.SUPABASE_URL, CHAVE = process.env.SUPABASE_SERVICE_KEY;
if (!URL_ || !CHAVE) { console.error("Faltam SUPABASE_URL e SUPABASE_SERVICE_KEY: nada foi gravado."); process.exit(1); }
const cab_ = { apikey: CHAVE, authorization: "Bearer " + CHAVE, "content-type": "application/json", prefer: "resolution=merge-duplicates,return=minimal" };
const todas = [...guardadas.values()].map(({ categoria, ...o }) => o); let ok = 0;
for (let i = 0; i < todas.length; i += 500) {
  const r = await fetch(`${URL_}/rest/v1/obras_publicas?on_conflict=fonte,id_fonte`, { method: "POST", headers: cab_, body: JSON.stringify(todas.slice(i, i + 500)) });
  if (!r.ok) { console.error("erro ao gravar", r.status, (await r.text()).slice(0, 300)); process.exit(1); }
  ok += Math.min(500, todas.length - i);
}
// o que saiu da lista de ativas (encerrou, paralisou) recebe data de baixa, para sumir dos avisos e do mapa
const r2 = await fetch(`${URL_}/rest/v1/rpc/cno_fecha_ausentes`, { method: "POST", headers: cab_, body: JSON.stringify({ desde: new Date(Date.now() - 6 * 3600e3).toISOString() }) });
await fetch(`${URL_}/rest/v1/fontes_publicas?on_conflict=fonte`, { method: "POST", headers: cab_, body: JSON.stringify({ fonte: "cno", recurso: hoje, recurso_nome: hoje.replace(/-/g, "") + "_cno", linhas: ok, pos: est.total, concluido_em: new Date().toISOString(), conferido_em: new Date().toISOString(), erro: r2.ok ? null : "não consegui marcar as encerradas" }) });
console.log("gravadas", ok);

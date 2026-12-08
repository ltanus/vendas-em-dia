// Lógica pura da Babá de Vendedor: entender texto, datas e montar mensagens. Sem acesso a rede ou banco.

export const ACOES: Record<string, string> = {
  mensagem: "Mandar mensagem", ligar: "Ligar", proposta: "Enviar proposta", amostra: "Levar amostra", visita: "Visitar a obra",
};
const PLURAL: Record<string, [string, string]> = {
  mensagem: ["mensagem", "mensagens"], ligar: ["ligação", "ligações"], proposta: ["proposta", "propostas"],
  amostra: ["amostra", "amostras"], visita: ["visita", "visitas"],
};

export function norm(s: string): string {
  return (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
}

// ---------- datas (sempre no fuso de São Paulo, como texto AAAA-MM-DD)
export function hojeSP(agora = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
}
export function horaSP(agora = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hour12: false }).format(agora);
}
function dt(iso: string): Date { return new Date(iso + "T12:00:00Z"); }
function isoDe(d: Date): string { return d.toISOString().slice(0, 10); }
export function somaDias(iso: string, n: number): string { const d = dt(iso); d.setUTCDate(d.getUTCDate() + n); return isoDe(d); }
export function somaMeses(iso: string, n: number): string {
  const d = dt(iso), dia = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n);
  const ultimo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0, 12)).getUTCDate();
  d.setUTCDate(Math.min(dia, ultimo)); return isoDe(d);
}
export function difDias(a: string, b: string): number { return Math.round((dt(a).getTime() - dt(b).getTime()) / 864e5); }
export function br(iso: string): string { return iso ? iso.slice(8, 10) + "/" + iso.slice(5, 7) + "/" + iso.slice(0, 4) : ""; }
const SEMANA = ["dom.", "seg.", "ter.", "qua.", "qui.", "sex.", "sáb."];
export function dataFalada(iso: string, hoje: string): string {
  const d = difDias(iso, hoje);
  if (d === 0) return "hoje"; if (d === 1) return "amanhã";
  const base = SEMANA[dt(iso).getUTCDay()] + " " + iso.slice(8, 10) + "/" + iso.slice(5, 7);
  return iso.slice(0, 4) === hoje.slice(0, 4) ? base : base + "/" + iso.slice(0, 4);
}

const NUMEROS: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, quinze: 15, vinte: 20, trinta: 30, sessenta: 60, noventa: 90 };
const DIAS: Record<string, number> = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };

/** Acha uma data no texto ("amanhã", "sexta", "em 15 dias", "6 meses", "20/01", "dia 15"). Devolve AAAA-MM-DD ou null. */
export function achaData(texto: string, hoje: string): string | null {
  let t = " " + norm(texto) + " ";
  t = t.replace(/\b(um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|quinze|vinte|trinta|sessenta|noventa)\b(?=\s+(dias?|semanas?|mes|meses|anos?)\b)/g, (m) => String(NUMEROS[m]));
  let m: RegExpMatchArray | null;
  if ((m = t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/))) {
    const dia = +m[1], mes = +m[2];
    if (dia >= 1 && dia <= 31 && mes >= 1 && mes <= 12) {
      let ano = m[3] ? +m[3] : +hoje.slice(0, 4); if (ano < 100) ano += 2000;
      let iso = `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
      if (!m[3] && iso < hoje) iso = `${ano + 1}${iso.slice(4)}`;
      return iso;
    }
  }
  if (/\bdepois de amanha\b/.test(t)) return somaDias(hoje, 2);
  if (/\bamanha\b/.test(t)) return somaDias(hoje, 1);
  if ((m = t.match(/\b(\d{1,3})\s*(dias?|semanas?|mes|meses|anos?)\b/))) {
    const n = +m[1], u = m[2];
    if (u.startsWith("dia")) return somaDias(hoje, n);
    if (u.startsWith("semana")) return somaDias(hoje, n * 7);
    if (u.startsWith("mes")) return somaMeses(hoje, n);
    return somaMeses(hoje, n * 12);
  }
  if (/\b(semana que vem|proxima semana)\b/.test(t)) return somaDias(hoje, 7);
  if (/\b(mes que vem|proximo mes)\b/.test(t)) return somaMeses(hoje, 1);
  if (/\b(ano que vem|proximo ano)\b/.test(t)) return somaMeses(hoje, 12);
  if ((m = t.match(/\b(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:-feira)?\b/))) {
    const alvo = DIAS[m[1]], atual = dt(hoje).getUTCDay();
    return somaDias(hoje, ((alvo - atual + 7) % 7) || 7);
  }
  if ((m = t.match(/\bdia (\d{1,2})\b/))) {
    const dia = +m[1];
    if (dia >= 1 && dia <= 31) {
      let iso = hoje.slice(0, 8) + String(dia).padStart(2, "0");
      if (iso <= hoje) iso = somaMeses(iso, 1);
      return iso;
    }
  }
  if (/\bhoje\b/.test(t)) return hoje;
  return null;
}

export function achaAcao(texto: string): string | null {
  const t = norm(texto);
  if (/\b(ligar|ligacao|liga|telefonar|telefonema)\b/.test(t)) return "ligar";
  if (/\b(proposta|orcamento|cotacao)\b/.test(t)) return "proposta";
  if (/\bamostras?\b/.test(t)) return "amostra";
  if (/\b(visita|visitar|passar la|passo la|voltar na obra|ir na obra|voltar la)\b/.test(t)) return "visita";
  if (/\b(mensagem|msg|whats|whatsapp|zap)\b/.test(t)) return "mensagem";
  return null;
}

export function achaTelefone(texto: string): string | null {
  const m = (texto || "").match(/(?:\(?\b\d{2}\)?[\s.-]?)?\b9?\d{4}[\s.-]?\d{4}\b/);
  return m ? m[0].trim() : null;
}

/** Chave de comparação de telefone: 55 + DDD + 8 últimos dígitos (o WhatsApp pode omitir o 9 de celulares do Brasil). */
export function chaveTel(tel: string): string {
  let d = (tel || "").replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) d = "55" + d;
  if (d.startsWith("55") && d.length >= 12) return "55" + d.slice(2, 4) + d.slice(-8);
  return d;
}

export function parseHora(texto: string): string | null {
  const m = norm(texto).match(/\b(\d{1,2})\s*(?:h|hs|horas?|:)?\s*(\d{2})?\b/);
  if (!m) return null;
  const h = +m[1], min = m[2] ? +m[2] : (/\be meia\b/.test(norm(texto)) ? 30 : 0);
  if (h > 23 || min > 59) return null;
  return String(h).padStart(2, "0") + ":" + String(Math.floor(min / 15) * 15).padStart(2, "0");
}

export type Intencao = "apagar" | "recuperar" | "comecar" | "feito" | "outrodia" | "cancelar" | "semresposta" | "pausa" | "continuar" | "tarefas" | "painel" | "ajuda" | "nada" | "hora" | null;
export function intencao(texto: string): Intencao {
  const t = norm(texto).replace(/[.!]+$/g, "");
  if (!t) return null;
  if (/^(ok[, ]+|sim[, ]+)?(feito|feita|fiz|ja fiz|pronto|concluido|concluida|resolvido)\b/.test(t)) return "feito";
  if (/\b(nao respondeu|sem resposta|nao atendeu|nao retornou|nao me respondeu|nao visualizou)\b/.test(t)) return "semresposta";
  if (/\b(farei outro dia|faco outro dia|outro dia|adiar|adia|deixa pra depois|deixar para depois)\b/.test(t)) return "outrodia";
  if (/\b(cancele|cancelar|cancela|cancelada)\b/.test(t)) return "cancelar";
  if (/^(apaga|apagar|apague|exclui|excluir|exclua|remove|remover|remova|deleta|deletar|delete)\b/.test(t)) return /\btarefa\b/.test(t) ? "cancelar" : "apagar";
  if (/^(recuperar|recupera|recupere|restaurar|restaura|desfazer|desfaz|traz de volta|trazer de volta)\b/.test(t)) return "recuperar";
  if (/^(podemos comecar|pode comecar|vamos comecar|comecar|comeca|comece|ok|okay|sim|bora|vamos|pode|podemos|manda|pode mandar|iniciar|s)$/.test(t)) return "comecar";
  if (/^(pausa|pausar|parar|para|chega|mais tarde|continua depois|continuo depois|depois eu continuo|depois)$/.test(t)) return "pausa";
  if (/^(continuar|continua|seguir|retomar|proxima|proximo|voltei)$/.test(t)) return "continuar";
  if (/^(tarefas|minhas tarefas|hoje|resumo|agenda|meu dia|o que tenho hoje|o que tenho pra hoje|o que tenho para hoje)\??$/.test(t)) return "tarefas";
  if (/^(painel|meu painel|link|link do painel|abrir painel|sistema|acessar painel)$/.test(t)) return "painel";
  if (/^(ajuda|menu|help|comandos|como funciona|\?)$/.test(t)) return "ajuda";
  if (/^(nada|nenhum|nenhuma|nao|pular|pula|sem proximo passo|nada por enquanto|por enquanto nada|n)$/.test(t)) return "nada";
  if (/^(hora|horario|mudar horario|trocar horario|mudar hora)\b/.test(t)) return "hora";
  return null;
}

// ---------- obras
export type Obra = { id: string; emp: string; cont?: string | null; tel?: string | null; bai?: string | null; obs?: string | null; st?: string; ult?: string | null; prox?: string | null; acao?: string | null; acao_nota?: string | null; hist?: { d: string; t: string }[] };

export function quem(o: Obra): string { return String(o.cont || "").split(/[;\/]/)[0].replace(/\(.*?\)/g, "").trim(); }
export function acaoDe(o: Obra): string { return o.acao && ACOES[o.acao] ? o.acao : "mensagem"; }
export function comHist(o: Obra, texto: string, hoje: string) { return [{ d: hoje, t: texto }, ...(o.hist || [])].slice(0, 50); }

export function linkZap(o: Obra): string | null {
  for (const parte of String(o.tel || "").split(/[;\/]/)) {
    const d = parte.replace(/\(.*?\)/g, "").replace(/\D/g, "");
    if (d.length === 11 && d[2] === "9") return "https://wa.me/55" + d;
  }
  return null;
}

/** "12 tarefas: 5 mensagens, 4 ligações, 2 propostas e 1 visita (3 atrasadas)" */
export function resumoTarefas(tarefas: Obra[], hoje: string): string {
  const n = tarefas.length;
  if (!n) return "nenhuma tarefa";
  const cont: Record<string, number> = {};
  for (const o of tarefas) cont[acaoDe(o)] = (cont[acaoDe(o)] || 0) + 1;
  const partes = Object.keys(ACOES).filter((k) => cont[k]).map((k) => cont[k] + " " + PLURAL[k][cont[k] === 1 ? 0 : 1]);
  const lista = partes.length > 1 ? partes.slice(0, -1).join(", ") + " e " + partes[partes.length - 1] : partes[0];
  const atras = tarefas.filter((o) => o.prox && o.prox < hoje).length;
  return (n === 1 ? "1 tarefa: " : n + " tarefas: ") + lista + (atras ? ` (${atras} ${atras === 1 ? "atrasada" : "atrasadas"})` : "");
}

export function sugestao(o: Obra): string {
  const n = quem(o).split(" ")[0], oi = n ? `Oi, ${n}, tudo bem?` : "Oi, tudo bem?";
  switch (acaoDe(o)) {
    case "ligar": return "Ligue e combine o próximo passo ainda na ligação.";
    case "proposta": return `Envie a proposta e avise: "${oi} Acabei de te mandar a proposta. Consegue olhar até amanhã?"`;
    case "amostra": return "Leve a amostra e já pergunte quando eles decidem o acabamento.";
    case "visita": return "Passe na obra, veja em que fase está e pegue o nome de quem decide a compra.";
    default: return `Mande algo curto: "${oi} Passando para saber como está o andamento da obra e se já posso te ajudar com o acabamento."`;
  }
}

export function textoTarefa(o: Obra, i: number, total: number, hoje: string): string {
  const k = acaoDe(o), n = quem(o), linhas: string[] = [];
  linhas.push(`*${i}/${total} · ${ACOES[k].toUpperCase()}*`);
  linhas.push(n ? `*${n}* — ${o.emp}` : `*${o.emp}*`);
  if (o.bai) linhas.push(o.bai);
  const zap = linkZap(o);
  if (o.tel) linhas.push("Tel.: " + o.tel + (zap ? "\nAbrir conversa: " + zap : ""));
  else linhas.push("Sem telefone anotado.");
  if (o.prox && o.prox < hoje) { const d = difDias(hoje, o.prox); linhas.push(`Atrasada ${d} ${d === 1 ? "dia" : "dias"}.`); }
  if (o.ult) { const d = Math.max(0, difDias(hoje, o.ult)); linhas.push("Último contato: " + (d === 0 ? "hoje" : d === 1 ? "ontem" : `há ${d} dias`) + "."); }
  if (o.acao_nota) linhas.push("Lembrete: " + o.acao_nota);
  const hist = (o.hist || []).filter((h) => !/^Próximo passo:|^Etapa:/.test(h.t)).slice(0, 3).map((h) => `• ${h.d.slice(8, 10)}/${h.d.slice(5, 7)}: ${h.t}`);
  if (hist.length) linhas.push("Histórico:\n" + hist.join("\n"));
  else if (o.obs) linhas.push("Anotação: " + o.obs);
  linhas.push("Sugestão: " + sugestao(o));
  let txt = linhas.join("\n");
  if (txt.length > 1000) txt = txt.slice(0, 997) + "...";
  return txt;
}

/** Sem IA: tira empresa, contato e telefone de uma anotação solta. */
export function extraiAnotacao(texto: string): { emp: string; cont: string | null; tel: string | null } {
  const tel = achaTelefone(texto);
  const primeira = texto.split(/\n/)[0];
  let emp = primeira.split(/[,;]| - | – /)[0];
  if (tel) emp = emp.replace(tel, "");
  emp = emp.replace(/\s+/g, " ").trim().slice(0, 80);
  if (emp.length < 2) emp = texto.replace(/\s+/g, " ").trim().slice(0, 80);
  const c = texto.match(/(?:falar com|contato|falei com|conversei com|eng\.?|engenheir[oa]|arquitet[oa]|compras?:?)\s+(?:o |a )?([A-ZÀ-Ú][\wÀ-ú]+(?:\s+[A-ZÀ-Ú][\wÀ-ú]+)?)/);
  return { emp, cont: c ? c[1] : null, tel };
}

const GENERICAS = /\b(construtora|construcoes|construcao|engenharia|eng|incorporadora|incorporacao|incorporacoes|empreendimentos|empreendimento|obra|obras|residencial|residence|edificio|ed|grupo|ltda|spe|da|de|do|e)\b/g;
const limpo = (x: string) => norm(x).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
/** Acha, entre as obras do vendedor, uma citada no texto (para anotar nela em vez de criar outra).
 *  Vale o nome inteiro ou o nome sem as palavras genéricas ("Construtora Alfa" casa com "alfa pediu amostra").
 *  Se duas obras empatam, não escolhe nenhuma. */
export function obraCitada(texto: string, obras: { id: string; emp: string }[]): string | null {
  const t = " " + limpo(texto) + " ";
  let melhor: { id: string; n: number } | null = null, empate = false;
  for (const o of obras) {
    const inteiro = limpo(o.emp), nucleo = inteiro.replace(GENERICAS, " ").replace(/\s+/g, " ").trim();
    let n = 0;
    if (inteiro.length >= 4 && t.includes(" " + inteiro + " ")) n = inteiro.length + 100;
    else if (nucleo.length >= 3 && t.includes(" " + nucleo + " ")) n = nucleo.length;
    if (!n) continue;
    if (!melhor || n > melhor.n) { melhor = { id: o.id, n }; empate = false; }
    else if (n === melhor.n && o.id !== melhor.id) empate = true;
  }
  return melhor && !empate ? melhor.id : null;
}

export const AJUDA = [
  "*Como falar comigo*",
  "• Me conte do cliente do jeito que for mais fácil: texto, áudio, foto da placa ou o contato dele. Eu guardo tudo.",
  "• *tarefas*: o que você tem para hoje",
  "• Em cada tarefa: *feito*, *farei outro dia*, *cancele essa tarefa* ou *não respondeu*",
  "• *pausa* e *continuar*: para parar e voltar à lista",
  "• *apagar* e o nome do cliente: tira da sua lista (dá para *recuperar* depois)",
  "• *painel*: link para ver tudo no navegador",
  "• *horário 7h30*: muda a hora em que eu te chamo de manhã",
].join("\n");

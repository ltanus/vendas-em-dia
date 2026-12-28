// Lógica pura da Babá de Vendas: entender texto, datas e montar mensagens. Sem acesso a rede ou banco.

export const ACOES: Record<string, string> = {
  mensagem: "Mandar mensagem", ligar: "Ligar", proposta: "Enviar proposta", amostra: "Levar amostra", visita: "Visitar",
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
export function diaSemana(iso: string): number { return dt(iso).getUTCDay(); }
/** Empurra a data para o próximo dia de trabalho do vendedor (0 = domingo ... 6 = sábado). */
export function ajustaDia(iso: string, dias?: number[] | null): string {
  const ok = dias && dias.length ? dias : [1, 2, 3, 4, 5];
  let d = iso;
  for (let i = 0; i < 7 && !ok.includes(diaSemana(d)); i++) d = somaDias(d, 1);
  return d;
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
  // frequência dita no lugar da data: vale como o próximo retorno
  if (/\b(uma vez por semana|toda semana|todas as semanas|semanalmente|semanal|1 vez por semana)\b/.test(t)) return somaDias(hoje, 7);
  if (/\b(quinzenal|quinzenalmente|de 15 em 15|a cada 15 dias|duas vezes por mes)\b/.test(t)) return somaDias(hoje, 15);
  if (/\b(uma vez por mes|todo mes|todos os meses|mensalmente|mensal|1 vez por mes)\b/.test(t)) return somaDias(hoje, 30);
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
  // mês escrito: "em fevereiro", "fevereiro/2027", "15 de março", "fim de abril", "02/2027"
  const MES_NOME = "janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro", MES_CURTO = "jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez";
  const ANO = "(?:\\s*\\/\\s*|\\s+de\\s+|\\s+)(20\\d{2})";
  let mes = 0, ano = 0, diaM = 0;
  if ((m = t.match(new RegExp(`\\b(?:(\\d{1,2})\\s+de\\s+)?(${MES_NOME})\\b(?:${ANO})?`)))) {
    const semContexto = m[2] === "marco" && !m[1] && !m[3] && !/\b(em|de|para|pra|ate|no|desde)\s+marco\b/.test(t); // "Marco" também é nome de gente
    if (!semContexto) { mes = MES_NOME.split("|").indexOf(m[2]) + 1; diaM = m[1] ? +m[1] : 0; ano = m[3] ? +m[3] : 0; }
  }
  if (!mes && (m = t.match(new RegExp(`\\b(?:em|para|pra|ate)\\s+(${MES_CURTO})\\b\\.?(?!\\s+d[eao]s?\\b)(?:${ANO})?`)))) { mes = MES_CURTO.split("|").indexOf(m[1]) + 1; ano = m[2] ? +m[2] : 0; }
  if (!mes && (m = t.match(new RegExp(`\\b(${MES_CURTO})\\s*\\/\\s*(20\\d{2}|\\d{2})\\b`)))) { mes = MES_CURTO.split("|").indexOf(m[1]) + 1; ano = +m[2] < 100 ? 2000 + +m[2] : +m[2]; }
  if (!mes && (m = t.match(/\b(0?[1-9]|1[0-2])\s*\/\s*(20\d{2})\b/))) { mes = +m[1]; ano = +m[2]; }
  if (mes) {
    if (!diaM) diaM = /\b(fim|final|finalzinho)\s+d[eo]\b/.test(t) ? 25 : /\b(meio|meados|metade)\s+d[eo]\b/.test(t) ? 15 : 1;
    const monta = (a: number) => `${a}-${String(mes).padStart(2, "0")}-${String(Math.min(diaM, 28)).padStart(2, "0")}`;
    let iso = monta(ano || +hoje.slice(0, 4));
    if (!ano && iso <= hoje) iso = iso.slice(0, 7) === hoje.slice(0, 7) && diaM === 1 ? somaDias(hoje, 7) : monta(+hoje.slice(0, 4) + 1); // "em dezembro", dito em dezembro: daqui a uma semana
    if (iso > hoje) return iso;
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
  if (/\b(ligar|ligacao|liga|ligo|telefonar|telefonema)\b/.test(t)) return "ligar";
  if (/\b(proposta|orcamento|cotacao)\b/.test(t) && !/\bcobr/.test(t)) return "proposta";
  if (/\bamostras?\b/.test(t)) return "amostra";
  if (/\b(mensagem|msg|whats|whatsapp|zap|cobrar|cobro|cobranca)\b/.test(t)) return "mensagem";
  if (/\b(visita|visitar|visito|passar la|passo la|passar na obra|ir na obra|voltar|volto|voltarei)\b/.test(t)) return "visita";
  return null;
}

/** O vendedor contou o fim de uma venda? "perdido" vem antes: "fechou com outro" é perda. */
export function resultado(texto: string): "ganho" | "perdido" | null {
  const t = norm(texto);
  if (/\b(nao tem interesse|sem interesse|nao tem mais interesse|nao quer|nao querem|nao vai comprar|nao vao comprar|comprou de outro|comprou com outro|comprou do concorrente|comprou em outro|fechou com outro|fechou com o concorrente|fechou com a concorrencia|perdi|perdemos|desistiu|desistiram|obra parada|obra parou|obra cancelada)\b/.test(t)) return "perdido";
  // "comprou" sozinho não diz de quem: só é venda se ele disser que foi com ele
  const dele = /\b(compr(ou|aram|ou tudo)|fech(ou|aram))\b.{0,30}\b(de mim|comigo|com a gente|da gente|conosco|com nos|o meu|a minha|nosso|nossa)\b/.test(t);
  if ((dele || /\b(fechei|fechamos|vendi|vendemos|pedido fechado|fechamos pedido|efetuei a venda|efetuar a venda|efetuamos a venda|consegui vender|venda (feita|fechada|concluida)|virou cliente|ganhei|ganhamos|bateu o martelo|fechou (o |a )?(pedido|venda|negocio|compra))\b/.test(t) || (/\b(fechou|fecharam)\b/.test(t) && !/\b(ja |tinha |tinham )?(fechou|fecharam)\b.{0,20}\b(outr|concorr)/.test(t))) && !/\b(nao|ainda nao|se|quando|talvez|vai ver|quer saber)\b.{0,25}\b(fechou|fechei|fechamos|comprou|compraram)\b/.test(t)) return "ganho";
  return null;
}
export function motivoPerda(texto: string): string {
  const t = norm(texto);
  if (/^(outro|outros|nao sei|sei la|nada|n|nao)$/.test(t.replace(/[.!]+$/g, ""))) return "sem interesse";
  if (/\b(preco|caro|valor|desconto)\b/.test(t)) return "preço";
  if (/\b(outro|concorrente|concorrencia)\b/.test(t)) return "comprou de outro";
  if (/\b(parada|parou|cancelada|cancelou|embargada)\b/.test(t)) return "obra parada";
  if (/\b(nao respondeu|nao responde|sumiu|sem resposta)\b/.test(t)) return "não respondeu";
  if (/\b(duplicad|repetid|errad|erro|engano)\w*\b/.test(t)) return "duplicado ou erro";
  return texto.replace(/\s+/g, " ").trim().slice(0, 60) || "sem interesse";
}
/** O texto conta uma conversa que já aconteceu (e não só um plano)? Então vale como contato de hoje. */
export function ehRelato(texto: string): boolean {
  return /\b(falei|conversei|liguei|visitei|passei|estive|mandei|enviei|entreguei|levei|encontrei|respondeu|atendeu|retornou|disse|falou|pediu|pediram|quer|querem|gostou|gostaram|achou|aprovou|aprovaram|reuniao|fechou|fechei|comprou)\b/.test(norm(texto));
}
/** "mandei a proposta" muda a etapa para Proposta enviada. */
export function mandouProposta(texto: string): boolean { return /\b(mandei|enviei|entreguei|passei|fiz)\b.{0,30}\b(proposta|orcamento|cotacao)\b/.test(norm(texto)); }
export const FASES = ["Fundação", "Estrutura", "Alvenaria", "Acabamento", "Entregue"];
export function achaFase(texto: string): string | null {
  const t = norm(texto);
  if (/\b(fundacao|terraplanagem|terraplenagem|estacas?|escavacao)\b/.test(t)) return "Fundação";
  if (/\b(estrutura|lajes?|concretagem|subindo)\b/.test(t)) return "Estrutura";
  if (/\b(alvenaria|reboco|levantando parede|emboco)\b/.test(t)) return "Alvenaria";
  if (/\b(fase de acabamento|no acabamento|em acabamento|chegou no acabamento|assentando|assentamento)\b/.test(t)) return "Acabamento";
  if (/\b(obra entregue|ja entregou|entregaram a obra|habite-se|habite se)\b/.test(t)) return "Entregue";
  return null;
}
/** Guarda as palavras do vendedor como lembrete quando elas dizem o que fazer ("cobrar a proposta em 3 dias"). */
export function notaDoTexto(texto: string): string | null {
  const t = norm(texto);
  if (!/\b(cobrar|confirmar|perguntar|levar|mostrar|pegar|ver se|saber se|lembrar|avisar|entregar|buscar)\b/.test(t)) return null;
  const limpa = texto.replace(/\s+/g, " ").trim().replace(/[.,;]+$/, "");
  return limpa.length > 3 ? limpa.slice(0, 100) : null;
}
/** Próximo passo sugerido pelo que acabou de ser feito. */
export type Combinado = { gatilho: string; acao?: string | null; dias: number; nota?: string | null; texto?: string | null };
export const GATILHOS: Record<string, string> = { proposta: "depois de enviar proposta", amostra: "depois de levar amostra", visita: "depois de uma visita", ligar: "depois de uma ligação", mensagem: "depois de uma mensagem", cliente: "cliente que já comprou", sem_resposta: "quando o cliente não responde" };
export function sugerePasso(feita: string, st: string | undefined, hoje: string, temTel: boolean, combinados?: Combinado[] | null): { acao: string; data: string; nota: string | null } {
  const cb = (combinados || []).find((c) => c.gatilho === ((st || "").startsWith("Cliente") ? "cliente" : feita)) || (combinados || []).find((c) => c.gatilho === feita);
  if (cb && cb.dias > 0) { const a = cb.acao && ACOES[cb.acao] ? cb.acao : temTel ? "mensagem" : "visita"; return { acao: !temTel && (a === "mensagem" || a === "ligar") ? "visita" : a, data: somaDias(hoje, cb.dias), nota: cb.nota || "combinado seu: " + (GATILHOS[cb.gatilho] || cb.gatilho) }; }
  if ((st || "").startsWith("Cliente")) return { acao: temTel ? "mensagem" : "visita", data: somaDias(hoje, 60), nota: "perguntar se tem obra nova" };
  if (feita === "proposta") return { acao: temTel ? "mensagem" : "visita", data: somaDias(hoje, 3), nota: "cobrar retorno da proposta" };
  if (feita === "amostra") return { acao: temTel ? "ligar" : "visita", data: somaDias(hoje, 5), nota: "saber o que acharam da amostra" };
  if (feita === "visita") return { acao: "visita", data: somaDias(hoje, 15), nota: null };
  return { acao: temTel ? "mensagem" : "visita", data: somaDias(hoje, 7), nota: null };
}
export function passoFalado(s: { acao: string; data: string; nota: string | null }, hoje: string): string {
  return (s.nota ? s.nota : ACOES[s.acao].toLowerCase()) + " " + dataFalada(s.data, hoje);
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

export type Intencao = "apagar" | "recuperar" | "comecar" | "feito" | "outrodia" | "cancelar" | "semresposta" | "pausa" | "continuar" | "tarefas" | "painel" | "ajuda" | "nada" | "hora" | "parados" | "agora" | "minimo" | null;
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
  if (/^(parados|clientes parados|triagem|arrumar|arrumar a lista|sem data)$/.test(t)) return "parados";
  if (/^(e agora|o que eu faco agora|o que faco agora|acabei|terminei|to livre|estou livre|mais uma|proxima coisa|tem mais)\??$/.test(t)) return "agora";
  if (/\b(so o minimo|fazer o minimo|o minimo hoje|modo minimo|so o essencial|sem cabeca|de ressaca|to mal hoje|hoje ta dificil|to sem energia)\b/.test(t)) return "minimo";
  if (/^(tarefas|minhas tarefas|hoje|resumo|agenda|meu dia|o que tenho hoje|o que tenho pra hoje|o que tenho para hoje)\??$/.test(t)) return "tarefas";
  if (/^(painel|meu painel|link|link do painel|abrir painel|sistema|acessar painel)$/.test(t)) return "painel";
  if (t.length <= 70 && ((/^.{0,28}\bpainel\b.{0,14}$/.test(t) && !/,/.test(t) && !/^(construtora|obra|empresa|cliente)\b/.test(t)) || /\b(login|logar|fazer login|minha senha|qual a senha|esqueci a senha)\b/.test(t) || /\b(como|onde|quero|posso|da pra|consigo)\b.{0,25}\b(entro|entrar|acesso|acessar|abro|abrir|vejo|ver)\b.{0,25}\b(sistema|site|computador|navegador|tela|pc)\b/.test(t) || /\b(tem|qual|manda|me manda|envia)\b.{0,10}\b(site|link|sistema)\b( do painel| da baba| de acesso| pra entrar| para entrar)?\??$/.test(t))) return "painel";
  if (/^(ajuda|menu|help|comandos|como funciona|\?)$/.test(t)) return "ajuda";
  if (/^(nada|nenhum|nenhuma|nao|pular|pula|sem proximo passo|nada por enquanto|por enquanto nada|n)$/.test(t)) return "nada";
  if (/^(hora|horario|mudar horario|trocar horario|mudar hora)\b/.test(t)) return "hora";
  return null;
}

// ---------- obras
export type Obra = { id: string; emp: string; cont?: string | null; tel?: string | null; bai?: string | null; obs?: string | null; st?: string; ult?: string | null; prox?: string | null; acao?: string | null; acao_nota?: string | null; hist?: { d: string; t: string }[]; fase?: string | null; tentativas?: number | null; ender?: string | null; contatos?: Contato[] | null; lat?: number | null; lng?: number | null; entrega?: string | null; unidades?: number | null; potencial?: number | null; adiamentos?: number | null; pessoal?: boolean | null };
export type Contato = { nome: string; funcao?: string | null; tel?: string | null };
const pri = (x: string) => norm(x).split(" ")[0] || "";
/** Pessoas do cliente. Usa a lista nova; se ela não existir, monta a partir dos campos antigos de contato e telefone. */
export function contatosDe(o: { contatos?: Contato[] | null; cont?: string | null; tel?: string | null }): Contato[] {
  if (Array.isArray(o.contatos) && o.contatos.length) return o.contatos.map((c) => ({ nome: c.nome || "", funcao: c.funcao || null, tel: c.tel || null }));
  const cs: Contato[] = String(o.cont || "").split(/[;\/]/).map((x) => x.trim()).filter(Boolean).map((x) => { const f = x.match(/\(([^)]*)\)/); return { nome: x.replace(/\(.*?\)/g, "").trim(), funcao: f ? f[1].trim() : null, tel: null }; });
  String(o.tel || "").split(/[;\/]/).map((x) => x.trim()).filter(Boolean).forEach((x, i) => {
    const r = x.match(/\(([^)]*)\)/), tel = x.replace(/\(.*?\)/g, "").trim();
    const alvo = (r && cs.find((c) => !c.tel && pri(c.nome) === pri(r[1]))) || (!r && cs[i] && !cs[i].tel ? cs[i] : null) || (!r ? cs.find((c) => !c.tel) : null);
    if (alvo) alvo.tel = tel; else cs.push({ nome: r ? r[1].trim() : "", funcao: null, tel });
  });
  return cs;
}
/** Campos antigos (cont, tel) a partir da lista de pessoas, para o resto do sistema continuar lendo como antes. */
export function sincroniza(cs: Contato[]): { contatos: Contato[]; cont: string | null; tel: string | null } {
  const l = cs.filter((c) => c.nome || c.tel).slice(0, 12);
  return {
    contatos: l,
    cont: l.filter((c) => c.nome).map((c) => c.nome + (c.funcao ? ` (${c.funcao})` : "")).join("; ") || null,
    tel: l.filter((c) => c.tel).map((c) => c.tel + (c.nome ? ` (${c.nome.split(" ")[0]})` : "")).join("; ") || null,
  };
}
/** Acrescenta uma pessoa ou completa uma que já existe (mesmo primeiro nome). Telefone sem nome vai para quem ainda não tem. */
export function juntaContato(cs: Contato[], novo: Contato): Contato[] {
  const l = cs.map((c) => ({ ...c })), nome = (novo.nome || "").trim();
  const igual = nome ? l.find((c) => c.nome && (norm(c.nome) === norm(nome) || (pri(c.nome) === pri(nome) && (norm(c.nome).split(" ").length === 1 || norm(nome).split(" ").length === 1)))) : null;
  if (igual) { if (novo.tel) igual.tel = novo.tel; if (novo.funcao) igual.funcao = novo.funcao; if (nome.length > igual.nome.length) igual.nome = nome; return l; }
  if (!nome && novo.tel) { const semTel = l.find((c) => !c.tel); if (semTel) { semTel.tel = novo.tel; return l; } }
  l.push({ nome, funcao: novo.funcao || null, tel: novo.tel || null }); return l;
}


export function quem(o: Obra): string { return String(o.cont || "").split(/[;\/]/)[0].replace(/\(.*?\)/g, "").trim(); }
export function acaoDe(o: Obra): string { return o.acao && ACOES[o.acao] ? o.acao : "mensagem"; }
export function comHist(o: Obra, texto: string, hoje: string) { return [{ d: hoje, t: texto }, ...(o.hist || [])].slice(0, 50); }

export function linkZap(o: Obra, texto?: string | null): string | null {
  for (const parte of String(o.tel || "").split(/[;\/]/)) {
    const d = parte.replace(/\(.*?\)/g, "").replace(/\D/g, "");
    if (d.length === 11 && d[2] === "9") return "https://wa.me/55" + d + (texto ? "?text=" + encodeURIComponent(texto) : "");
  }
  return null;
}
const PESO: Record<string, number> = { "Em negociação": 0, "Proposta enviada": 1, "Cliente": 2, "Contato feito": 3 };
/** Negociação e proposta primeiro; depois, a mais atrasada. */
export function ordenaTarefas<T extends Obra>(ts: T[], meses?: number | null, hoje?: string): T[] {
  if (!hoje) return [...ts].sort((a, b) => (PESO[a.st || ""] ?? 5) - (PESO[b.st || ""] ?? 5) || String(a.prox || "").localeCompare(String(b.prox || "")));
  const pts = (o: T) => (o.pessoal ? 20 : temperatura(o, meses, hoje).pontos);
  return [...ts].sort((a, b) => pts(b) - pts(a) || String(a.prox || "").localeCompare(String(b.prox || "")));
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

/** Texto que já vai digitado na conversa com o cliente (o vendedor só confere e envia). */
export function mensagemPronta(o: Obra): string | null {
  const n = quem(o).split(" ")[0], oi = n ? `Oi, ${n}, tudo bem?` : "Oi, tudo bem?";
  const k = acaoDe(o), nota = norm(o.acao_nota || "");
  if (k === "proposta") return `${oi} Acabei de te mandar a proposta. Consegue olhar até amanhã?`;
  if (k !== "mensagem") return null;
  if (/\bcobr|retorno da proposta\b/.test(nota)) return `${oi} Conseguiu olhar a proposta que te mandei? Qualquer dúvida, é só me falar.`;
  if (/\bobra nova\b/.test(nota)) return `${oi} Passando para saber se deu tudo certo com o material e se tem obra nova a caminho.`;
  if (/\bentrega|chegou\b/.test(nota)) return `${oi} Passando para confirmar se o material chegou certinho.`;
  return `${oi} Passando para saber como está o andamento da obra e se já posso te ajudar com o acabamento.`;
}
export function sugestao(o: Obra): string {
  switch (acaoDe(o)) {
    case "ligar": return "Ligue e combine o próximo passo ainda na ligação.";
    case "proposta": return "Envie a proposta e avise pelo WhatsApp que mandou.";
    case "amostra": return "Leve a amostra e já pergunte quando eles decidem o acabamento.";
    case "visita": return "Passe na obra, veja em que fase está e pegue o nome e o telefone de quem decide a compra.";
    default: return "Mande algo curto e pergunte como está a obra.";
  }
}
const curta = (t: string, n = 130) => (t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t);
function ultimas(o: Obra, n: number): string[] {
  return (o.hist || []).filter((h) => !/^Próximo passo:|^Etapa:|^Adiada|^Nome informado|^Dados/.test(h.t)).slice(0, n)
    .map((h) => `• ${h.d.slice(8, 10)}/${h.d.slice(5, 7)}: ${curta(h.t.replace(/^Cliente criado pelo WhatsApp: /, ""))}`);
}
function haQuanto(o: Obra, hoje: string): string | null {
  if (!o.ult) return null;
  const d = Math.max(0, difDias(hoje, o.ult));
  return d === 0 ? "hoje" : d === 1 ? "ontem" : `há ${d} dias`;
}

export function textoTarefa(o: Obra, i: number, total: number, hoje: string, mais?: { parada?: boolean; comoChegar?: string | null; janela?: string | null; roteiro?: string | null; mensagem?: string | null }): string {
  if (o.pessoal) return [`*${i}/${total} · TAREFA SUA*`, `*${o.emp}*`, o.prox && o.prox < hoje ? `Atrasada ${difDias(hoje, o.prox)} ${difDias(hoje, o.prox) === 1 ? "dia" : "dias"}.` : "", o.adiamentos ? `Já ficou para depois ${o.adiamentos} ${o.adiamentos === 1 ? "vez" : "vezes"}.` : ""].filter(Boolean).join("\n");
  const k = acaoDe(o), n = quem(o), linhas: string[] = [], semTel = !o.tel && (k === "ligar" || k === "mensagem");
  linhas.push(`*${mais?.parada ? "PARADA " : ""}${i}/${total} · ${semTel ? "PEGAR O CONTATO" : ACOES[k].toUpperCase()}*`);
  linhas.push((n ? `*${n}* — ${o.emp}` : `*${o.emp}*`) + (o.bai ? ` · ${o.bai}` : ""));
  if (o.acao_nota) linhas.push("Lembrete: " + o.acao_nota);
  const outros = contatosDe(o).slice(1, 4).filter((c) => c.nome).map((c) => c.nome + (c.funcao ? ` (${c.funcao})` : "") + (c.tel ? " " + c.tel : ""));
  if (outros.length) linhas.push("Também na empresa: " + outros.join("; "));
  const ha = haQuanto(o, hoje), extra: string[] = [];
  if (o.prox && o.prox < hoje) { const d = difDias(hoje, o.prox); extra.push(`atrasada ${d} ${d === 1 ? "dia" : "dias"}`); }
  if (ha) extra.push("último contato " + ha);
  if (o.fase) extra.push("obra em fase de " + o.fase.toLowerCase());
  if (o.tentativas) extra.push(`${o.tentativas} ${o.tentativas === 1 ? "tentativa" : "tentativas"} sem resposta`);
  if (o.adiamentos) extra.push(`já adiada ${o.adiamentos} ${o.adiamentos === 1 ? "vez" : "vezes"}`);
  if (extra.length) linhas.push(extra.join(" · ").replace(/^./, (c) => c.toUpperCase()) + ".");
  const hist = ultimas(o, 2);
  if (hist.length) linhas.push(hist.join("\n")); else if (o.obs) linhas.push("• " + curta(o.obs));
  if (mais?.janela) linhas.push(mais.janela);
  if (o.ender) linhas.push("Endereço: " + o.ender);
  if (mais?.comoChegar) linhas.push("Como chegar: " + mais.comoChegar);
  if (mais?.parada) linhas.push("Quando estiver lá, me mande a *localização* para eu gravar o ponto exato, e me conte em que fase está a obra.");
  if (semTel) linhas.push("Não tenho o telefone dele. Passe na obra e pegue o contato de quem decide, ou me mande o número agora.");
  else {
    const pronta = mais?.mensagem || mensagemPronta(o), zap = linkZap(o, pronta);
    if (o.tel) linhas.push("Tel.: " + o.tel);
    if (mais?.roteiro) linhas.push("*Faça assim:*\n" + mais.roteiro);
    if (mais?.mensagem) linhas.push("*Mensagem pronta:*\n" + mais.mensagem);
    if (zap) linhas.push((pronta ? "Abrir a conversa com a mensagem já digitada: " : "Abrir a conversa: ") + zap);
    if (!mais?.roteiro) linhas.push("Dica: " + sugestao(o));
  }
  return linhas.join("\n").slice(0, 1500);
}
/** Cliente parado (sem data para voltar), mostrado na triagem. */
export function textoParado(o: Obra, i: number, total: number, hoje: string): string {
  const n = quem(o), linhas: string[] = [], quente = o.st === "Em negociação" || o.st === "Proposta enviada";
  linhas.push(`*Parado ${i}/${total}*`);
  linhas.push((n ? `*${o.emp}* — ${n}` : `*${o.emp}*`) + (o.bai ? ` · ${o.bai}` : ""));
  const ha = haQuanto(o, hoje);
  linhas.push((quente ? `Está como ${String(o.st).toLowerCase()}` : "") + (ha ? (quente ? ", sem contato " : "Último contato ") + ha + "." : quente ? "." : ""));
  const hist = ultimas(o, 1);
  if (hist.length) linhas.push(hist[0]); else if (o.obs) linhas.push("• " + curta(o.obs));
  if (!o.tel) linhas.push("Sem telefone anotado.");
  linhas.push(quente ? "Ainda está de pé? Me diga quando você volta nele (_3 dias_, _sexta_) ou *sem interesse*. Para deixar para depois, *pular*." : "O que fazemos? Me diga quando você volta nele (_7 dias_, _6 meses_) ou *sem interesse*. Para deixar para depois, *pular*.");
  return linhas.filter(Boolean).join("\n");
}

/** Sem IA: tira empresa, contato, telefone e bairro de uma anotação solta. */
export function extraiAnotacao(texto: string): { emp: string; cont: string | null; tel: string | null; bai: string | null } {
  const tel = achaTelefone(texto);
  const primeira = texto.split(/\n/)[0];
  let emp = primeira.split(/[,;]| - | – /)[0];
  if (tel) emp = emp.replace(tel, "");
  emp = emp.replace(/\s+/g, " ").trim();
  let bai: string | null = null;
  const NOME = "([A-ZÀ-Ú][\\wÀ-ú]+(?:\\s+(?:d[aeo]s?\\s+)?[A-ZÀ-Ú][\\wÀ-ú]+){0,2})";
  const b = emp.match(new RegExp("\\s+(?:no|na|em|bairro)\\s+" + NOME + "$")) || texto.match(new RegExp("\\b(?:obra|fica|bairro)\\s+(?:no|na|em)\\s+" + NOME));
  if (b) { bai = b[1]; if (emp.endsWith(b[0])) emp = emp.slice(0, -b[0].length).trim(); }
  emp = emp.slice(0, 80);
  if (emp.length < 2) emp = texto.replace(/\s+/g, " ").trim().slice(0, 80);
  const c = texto.match(new RegExp("(?:falar com|contato|falei com|conversei com|procurar|eng\\.?|engenheir[oa]|arquitet[oa]|mestre de obras?|mestre|comprador[a]?|encarregad[oa]|responsavel|responsável|don[oa]|sr\\.?|sra\\.?|compras?:?)\\s+(?:[oaé]\\s+|é\\s+[oa]\\s+)?" + NOME));
  return { emp, cont: c ? c[1] : null, tel, bai };
}

const GENERICAS = /\b(construtora|construcoes|construcao|engenharia|eng|incorporadora|incorporacao|incorporacoes|empreendimentos|empreendimento|obra|obras|residencial|residence|edificio|ed|grupo|ltda|spe|loja|lojas|acabamentos|acabamento|materiais|material|deposito|comercial|comercio|casa|center|home|distribuidora|revenda|condominio|cond|da|de|do|e)\b/g;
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
  "Sou a sua secretária 24 horas. Fale do seu jeito, como falaria com uma pessoa, a qualquer hora.",
  "• Me conte do cliente do jeito que for mais fácil: texto, áudio, foto da placa ou o contato dele. Eu guardo tudo.",
  "• *tarefas*: o que você tem para hoje",
  "• *e agora?*: eu sempre tenho a próxima coisa para você fazer",
  "• *só o mínimo*: em dia difícil, eu separo as 3 mais importantes e te dou tudo mastigado",
  "• *parados*: vamos arrumar os clientes que estão sem data para voltar",
  "• Me conte quando *fechou* uma venda ou quando o cliente *não tem interesse*",
  "• Em cada tarefa: *feito*, *farei outro dia*, *cancele essa tarefa* ou *não respondeu*",
  "• *pausa* e *continuar*: para parar e voltar à lista",
  "• *apagar* e o nome do cliente: tira da sua lista (dá para *recuperar* depois)",
  "• *painel*: link para ver tudo no navegador",
  "• *horário 7h30*: muda a hora em que eu te chamo de manhã",
].join("\n");


// ---------- motivação: frases curtas que mudam a cada vez
const ANIMA: Record<string, string[]> = {
  feito: ["Muito bem!", "Boa! Mais um.", "É isso aí!", "Mandou bem!", "Ótimo, um a menos."],
  manha: ["Cada contato de hoje deixa uma venda mais perto.", "Quem aparece, vende. Vamos lá!", "Um contato de cada vez e o dia rende.", "Hoje tem venda para buscar."],
  fim: ["Quem faz contato todo dia, vende todo mês.", "Amanhã tem mais venda para buscar.", "É a constância que fecha venda.", "Cada dia assim deixa a carteira mais forte."],
};
export function anima(tipo: string, n: number): string { const l = ANIMA[tipo] || [""]; return l[Math.abs(n) % l.length]; }
/** "Faltam 3 para a sua meta de 10." ou "Meta de 10 batida!" */
export function metaFalada(feitos: number, meta?: number | null): string {
  if (!meta || meta < 1) return "";
  if (feitos >= meta) return `Meta de ${meta} ${meta === 1 ? "contato batida" : "contatos batida"}!`;
  const f = meta - feitos;
  return `${f === 1 ? "Falta 1" : "Faltam " + f} para a sua meta de ${meta}.`;
}


// ---------- lista de clientes enviada em arquivo
export type Cand = { emp: string; cont?: string | null; tel?: string | null; bai?: string | null; obs?: string | null };
export const chaveNome = (x: string) => limpo(x).replace(GENERICAS, " ").replace(/\s+/g, " ").trim() || limpo(x);
function celulas(linha: string, sep: string): string[] {
  const out: string[] = []; let atual = "", aspas = false;
  for (let i = 0; i < linha.length; i++) {
    const ch = linha[i];
    if (ch === '"') { if (aspas && linha[i + 1] === '"') { atual += '"'; i++; } else aspas = !aspas; }
    else if (ch === sep && !aspas) { out.push(atual.trim()); atual = ""; }
    else atual += ch;
  }
  out.push(atual.trim()); return out;
}
/** Lê uma planilha em texto (CSV, ou Excel já convertido) que tenha uma linha de títulos com "nome", "empresa" ou "cliente". */
export function listaDeTabela(texto: string): Cand[] {
  const linhas = texto.split(/\r?\n/).filter((l) => l.trim());
  if (linhas.length < 3) return [];
  for (let h = 0; h < Math.min(5, linhas.length - 1); h++) {
    const sep = [";", "\t", ","].map((x) => [x, linhas[h].split(x).length] as [string, number]).sort((a, b) => b[1] - a[1])[0];
    if (sep[1] < 2) continue;
    const tit = celulas(linhas[h], sep[0]).map(norm), acha = (re: RegExp, fora?: RegExp) => tit.findIndex((t) => re.test(t) && !(fora && fora.test(t)));
    const iNome = acha(/\b(nome|empresa|cliente|clientes|razao|construtora|obra|fantasia)\b/, /\b(contato|responsavel|comprador)\b/);
    if (iNome < 0) continue;
    const iTel = acha(/tel|fone|celular|whats|zap/), iCont = acha(/\b(contato|responsavel|comprador|falar com)\b/, /tel|fone|celular/), iBai = acha(/\b(bairro|cidade|municipio|regiao|local)\b/), iObs = acha(/obs|anota|nota|coment|detalhe/);
    const out: Cand[] = [];
    for (const l of linhas.slice(h + 1)) {
      const c = celulas(l, sep[0]), emp = (c[iNome] || "").slice(0, 120);
      if (emp.length < 2) continue;
      out.push({ emp, tel: iTel >= 0 ? c[iTel] || null : null, cont: iCont >= 0 ? c[iCont] || null : null, bai: iBai >= 0 ? c[iBai] || null : null, obs: iObs >= 0 ? (c[iObs] || "").slice(0, 500) || null : null });
    }
    return out;
  }
  return [];
}

// ---------- uma dica por manhã, em ordem, para o vendedor ir descobrindo a Babá aos poucos
export const DICAS = [
  "pode me mandar *áudio* contando do cliente. Eu escuto, entendo e guardo.",
  "viu uma obra na rua? Manda a *foto da placa* que eu cadastro para você.",
  "não sabe o que escrever para um cliente? Diga _escreve uma mensagem para a Fulana_ e eu preparo o texto.",
  "precisa de cliente novo? Peça: _me arruma 10 construtoras da minha região_. Eu procuro na internet.",
  "quando *fechar* uma venda, me conta. Eu marco como cliente e já te lembro do pós-venda.",
  "antes de uma visita, peça: _me prepara para falar com a Fulana_. Eu te mando uma ficha da empresa.",
  "o cliente disse que está caro? Me conta o que ele falou que eu te sugiro o que responder.",
  "quer saber com quem falar numa empresa? Pergunte: _quem compra na Fulana?_",
  "você tem um *painel* para ver tudo na tela grande: clientes, funil e mapa. Não tem senha: escreva *painel* e eu te mando o link de entrada.",
  "tem visita hoje? Peça _minha rota_ e eu organizo por bairro, com o mapa.",
  "me mande a sua *tabela de preços* (com a palavra tabela na legenda) e depois é só perguntar o valor.",
  "pergunte _que obra nova está começando na minha região?_ e eu procuro lançamentos para você.",
  "conversou bastante com um cliente? Cole a conversa aqui que eu resumo e guardo no cadastro dele.",
  "se o cliente *não tem interesse*, me fala o motivo. Depois eu te mostro por que você mais perde venda.",
  "peça _como foi minha semana?_ a qualquer hora. Toda sexta eu te mando o raio-x sozinha.",
  "toda segunda eu procuro *novidades* dos seus clientes mais quentes, para você ter motivo de ligar.",
  "pode me encaminhar o *contato* do cliente direto da agenda do WhatsApp.",
  "se sobrar um tempo, escreva *parados* e a gente arruma os clientes sem data para voltar.",
];


// ---------- rota de visitas e janela de compra
export type Ponto = { lat: number; lng: number };
export function km(a: Ponto, b: Ponto): number {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
export function kmRota(ini: Ponto, pts: Ponto[], fim?: Ponto | null): number {
  let d = 0, at = ini;
  for (const x of pts) { d += km(at, x); at = x; }
  return fim ? d + km(at, fim) : d;
}
/** Melhor ordem de visita: começa pelo vizinho mais próximo e depois desfaz os cruzamentos (2-opt). Distância em linha reta. */
export function ordenaRota<T extends Ponto>(ini: Ponto, pts: T[], fim?: Ponto | null): T[] {
  const falta = [...pts], ord: T[] = []; let at: Ponto = ini;
  while (falta.length) { let m = 0; for (let i = 1; i < falta.length; i++) if (km(at, falta[i]) < km(at, falta[m])) m = i; at = falta[m]; ord.push(falta.splice(m, 1)[0]); }
  let melhorou = true, voltas = 0;
  while (melhorou && voltas++ < 50) {
    melhorou = false;
    for (let i = 0; i < ord.length - 1; i++) for (let j = i + 1; j < ord.length; j++) {
      const nova = [...ord.slice(0, i), ...ord.slice(i, j + 1).reverse(), ...ord.slice(j + 1)];
      if (kmRota(ini, nova, fim) + 1e-9 < kmRota(ini, ord, fim)) { ord.splice(0, ord.length, ...nova); melhorou = true; }
    }
  }
  return ord;
}
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const mesAno = (iso: string) => MESES[+iso.slice(5, 7) - 1] + "/" + iso.slice(0, 4);
/** Quando a obra deve comprar: X meses antes da entrega prevista. A fase vista na visita corrige a conta. */
export function janela(o: { entrega?: string | null; fase?: string | null }, meses: number | null | undefined, hoje: string): { estado: "longe" | "aberta" | "passou"; compra: string | null; texto: string } | null {
  if (o.fase === "Entregue") return { estado: "passou", compra: null, texto: "Obra entregue: a compra do acabamento já passou." };
  if (o.fase === "Acabamento") return { estado: "aberta", compra: null, texto: "*Janela de compra aberta*: a obra está em acabamento." };
  if (!o.entrega) return null;
  const compra = somaMeses(o.entrega, -(meses || 6)), d = difDias(compra, hoje);
  if (d > 60) return { estado: "longe", compra, texto: `Compra prevista para perto de ${mesAno(compra)} (entrega estimada em ${mesAno(o.entrega)}).` };
  if (d >= -45) return { estado: "aberta", compra, texto: `*Janela de compra aberta*: entrega estimada em ${mesAno(o.entrega)}.` };
  return { estado: "passou", compra, texto: `Pela entrega estimada (${mesAno(o.entrega)}), a compra já deve ter acontecido. Confirme na visita.` };
}


/** Um conselho curto a partir dos números da semana. */
export function conselho(n: { contatos: number; propostas: number; novos: number; vendas: number }): string {
  if (n.vendas) return "Semana com venda fechada. O que funcionou com esse cliente vale repetir nos outros.";
  if (n.propostas >= 3) return "Tem proposta na rua: a venda agora está em cobrar o retorno de cada uma.";
  if (n.contatos >= 10 && !n.propostas) return "Muito contato e nenhuma proposta. Em quem dá para mandar uma proposta esta semana?";
  if (!n.novos && n.contatos < 5) return "Poucos contatos e nenhum cliente novo. Peça _me arruma 5 empresas_ que eu encho a sua lista.";
  if (!n.novos) return "Nenhum cliente novo na semana. Carteira que não cresce, encolhe: vale prospectar um pouco.";
  return "Ritmo bom. Continue aparecendo: quem está presente é lembrado na hora da compra.";
}


// ---------- temperatura do cliente: quente, morno ou frio, com o motivo
export function temperatura(o: Obra, meses: number | null | undefined, hoje: string): { t: "quente" | "morno" | "frio"; pontos: number; motivo: string } {
  let p = 0; const m: string[] = [];
  const st = o.st || "Prospecção";
  if (st === "Em negociação") { p += 40; m.push("em negociação"); } else if (st === "Proposta enviada") { p += 35; m.push("proposta enviada"); }
  else if (st.startsWith("Cliente")) { p += 22; m.push("já comprou de você"); } else if (st === "Contato feito") { p += 15; m.push("contato feito"); } else p += 5;
  const j = janela(o, meses, hoje);
  if (j?.estado === "aberta") { p += 30; m.push("janela de compra aberta"); } else if (j?.estado === "passou") { p -= 10; m.push("a compra já deve ter passado"); }
  else if (j?.estado === "longe" && j.compra && difDias(j.compra, hoje) <= 120) { p += 10; m.push("compra se aproximando"); }
  if (o.ult) { const d = difDias(hoje, o.ult); if (d <= 7) { p += 15; m.push("contato recente"); } else if (d <= 30) p += 8; else if (d > 180) { p -= 12; m.push(`${d} dias sem contato`); } else if (d > 60) { p -= 5; m.push(`${d} dias sem contato`); } }
  else p -= 5;
  if ((o.potencial || 0) >= 5000 || (o.unidades || 0) >= 80) { p += 10; m.push("obra grande"); }
  if (o.tentativas) { p -= 8 * o.tentativas; m.push(`${o.tentativas} ${o.tentativas === 1 ? "tentativa" : "tentativas"} sem resposta`); }
  if (o.adiamentos) p -= 3 * o.adiamentos;
  if (!o.tel) p -= 4;
  const t = p >= 50 ? "quente" : p >= 25 ? "morno" : "frio";
  return { t, pontos: p, motivo: m.slice(0, 3).join(", ") || "pouca informação ainda" };
}

// ---------- funil com os nomes do vendedor
export const ETAPAS_PADRAO = ["Prospecção", "Contato feito", "Proposta enviada", "Em negociação", "Cliente"];
/** Nome que o vendedor dá à etapa (ou o padrão). */
export function rot(st: string | null | undefined, etapas?: string[] | null): string {
  const i = ETAPAS_PADRAO.indexOf(st || "Prospecção");
  return i >= 0 && Array.isArray(etapas) && etapas[i] ? etapas[i] : st || "Prospecção";
}

// ---------- obras licenciadas (dados abertos das prefeituras)
/** Coordenada UTM (SIRGAS 2000, fuso 23 Sul, usado por Belo Horizonte) para latitude e longitude. */
export function utmParaLatLng(x: number, y: number, fuso = 23, sul = true): Ponto {
  const a = 6378137, f = 1 / 298.257222101, k0 = 0.9996, e2 = f * (2 - f), ep2 = e2 / (1 - e2);
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const M = (sul ? y - 10000000 : y) / k0, mu = M / (a * (1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 * e2 * e2) / 256));
  const p1 = mu + ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) + ((21 * e1 * e1) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu) + ((151 * e1 ** 3) / 96) * Math.sin(6 * mu) + ((1097 * e1 ** 4) / 512) * Math.sin(8 * mu);
  const s = Math.sin(p1), c = Math.cos(p1), t = Math.tan(p1), N = a / Math.sqrt(1 - e2 * s * s), T = t * t, C = ep2 * c * c, R = (a * (1 - e2)) / Math.pow(1 - e2 * s * s, 1.5), D = (x - 500000) / (N * k0);
  const lat = p1 - ((N * t) / R) * ((D * D) / 2 - ((5 + 3 * T + 10 * C - 4 * C * C - 9 * ep2) * D ** 4) / 24 + ((61 + 90 * T + 298 * C + 45 * T * T - 252 * ep2 - 3 * C * C) * D ** 6) / 720);
  const lng = (D - ((1 + 2 * T + C) * D ** 3) / 6 + ((5 - 2 * C + 28 * T - 3 * C * C + 8 * ep2 + 24 * T * T) * D ** 5) / 120) / c;
  return { lat: +((lat * 180) / Math.PI).toFixed(6), lng: +(fuso * 6 - 183 + (lng * 180) / Math.PI).toFixed(6) };
}
/** Pontos do primeiro contorno de um POLYGON/MULTIPOLYGON em texto (WKT), já em latitude e longitude. */
export function contornoWkt(wkt: string | null | undefined, max = 400): Ponto[] {
  const m = String(wkt || "").match(/\(\(+([^()]+)\)/);
  if (!m) return [];
  const pts = m[1].split(",").map((par) => par.trim().split(/\s+/).map(Number)).filter((v) => v.length >= 2 && isFinite(v[0]) && isFinite(v[1]));
  const passo = Math.max(1, Math.ceil(pts.length / max));
  return pts.filter((_, i) => i % passo === 0).map(([x, y]) => utmParaLatLng(x, y));
}
export function centroDe(pts: Ponto[]): Ponto | null {
  if (!pts.length) return null;
  return { lat: +(pts.reduce((s, p) => s + p.lat, 0) / pts.length).toFixed(6), lng: +(pts.reduce((s, p) => s + p.lng, 0) / pts.length).toFixed(6) };
}
export function dentro(p: Ponto, pol: number[][]): boolean {
  let d = false;
  for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
    const [yi, xi] = pol[i], [yj, xj] = pol[j];
    if (yi > p.lat !== yj > p.lat && p.lng < ((xj - xi) * (p.lat - yi)) / (yj - yi) + xi) d = !d;
  }
  return d;
}
export type Bairro = { nome: string; lat: number; lng: number; forma?: number[][] | null };
/** Bairro de um ponto: o polígono que o contém; se nenhum, o de centro mais perto (até 1,5 km). */
export function bairroDe(p: Ponto, bairros: Bairro[]): string | null {
  for (const b of bairros) if (b.forma && b.forma.length > 2 && dentro(p, b.forma)) return b.nome;
  let melhor: string | null = null, dist = 1.5;
  for (const b of bairros) { const d = km(p, b); if (d < dist) { dist = d; melhor = b.nome; } }
  return melhor;
}
export type ObraPub = { fonte: string; id_fonte: string; cidade: string; ender?: string | null; bairro?: string | null; titulo?: string | null; uso?: string | null; area?: number | null; pavimentos?: number | null; unid_res?: number | null; unid_nres?: number | null; alvara_em?: string | null; validade?: string | null; inicio?: string | null; baixa?: string | null; lat?: number | null; lng?: number | null; empresa?: string | null; cnpj?: string | null };
/** Cidades que o vendedor atende, a partir do que ele escreveu ("BH, Contagem e Betim"), sem acento e em minúsculas. */
export function cidadesDe(regiao: string | null | undefined): string[] {
  const out = new Set<string>();
  for (let x of norm(regiao || "").split(/,|;|\/|\+|\be\b|\bou\b|\n/)) {
    x = x.replace(/\b(grande|gde|regiao metropolitana de|regiao metropolitana|regiao de|regiao|rm|rmbh|metropolitana|cidade de|todo o|toda a|interior de|centro de)\b/g, " ").replace(/[^a-z' -]/g, " ").replace(/\s+/g, " ").trim();
    if (x === "bh" || x === "belo hte" || x === "belzonte") x = "belo horizonte";
    if (x === "sp" || x === "sampa") x = "sao paulo";
    if (x === "rio" || x === "rj") x = "rio de janeiro";
    if (x.length >= 3) out.add(x);
  }
  return [...out].slice(0, 12);
}
export const nomeEmpresa = (x: string | null | undefined) => String(x || "").trim().toLowerCase().replace(/(^|[\s.\/-])(\S)/g, (_, a, b) => a + b.toUpperCase()).replace(/\b(Da|De|Do|Das|Dos|E)\b/g, (m) => m.toLowerCase()).replace(/\b(Ltda|Eireli|Spe|S\/a|S\.a\.?|Sa|Me|Epp)\b\.?/gi, (m) => m.toUpperCase());
/** Estimativa de entrega pelo tamanho: perto de 8 meses mais 1,2 mês por pavimento, entre 1 ano e 3 anos e meio. É só uma estimativa. */
export function entregaEstimada(o: ObraPub, hoje: string): string {
  const base = o.inicio || (o.alvara_em ? somaMeses(o.alvara_em, 4) : hoje), meses = Math.max(12, Math.min(42, Math.round(o.pavimentos ? 8 + 1.2 * o.pavimentos : 10 + (+(o.area || 0)) / 1500)));
  const e = somaMeses(base, meses);
  return e < hoje ? somaMeses(hoje, 3) : e;
}
const n0 = (x: number) => Math.round(x).toLocaleString("pt-BR");
export function enderCurto(e: string | null | undefined): string {
  const s = String(e || "").split(/,(?=\s*(RUA|AVE|ALA|PCA|ROD|TRV|BEC|EST|VIA)\b)/)[0].replace(/^AVE\b/i, "Av.").replace(/^PCA\b/i, "Praça").replace(/^ALA\b/i, "Alameda").replace(/^TRV\b/i, "Travessa").replace(/^ROD\b/i, "Rodovia");
  const partes = s.split(",").map((x) => x.trim()).filter(Boolean), rua = (partes[0] || "").toLowerCase().replace(/(^|\s)(\S)/g, (_, a, b) => a + b.toUpperCase()).replace(/\b(Da|De|Do|Das|Dos|E)\b/g, (x) => x.toLowerCase());
  return rua + (partes[1] ? ", " + partes[1] : "");
}
export function linhaObraPub(o: ObraPub, i: number, hoje: string, meses?: number | null): string {
  const tam = [o.pavimentos ? `${o.pavimentos} ${o.pavimentos === 1 ? "pavimento" : "pavimentos"}${o.pavimentos > 45 ? " (soma dos blocos)" : ""}` : "", (o.unid_res || 0) + (o.unid_nres || 0) ? `${(o.unid_res || 0) + (o.unid_nres || 0)} unidades` : "", o.area ? `${n0(+o.area)} m²` : ""].filter(Boolean).join(", ");
  const fase = o.inicio ? `obra iniciada em ${br(o.inicio)}` : o.alvara_em ? `alvará de ${br(o.alvara_em)}, ainda sem início comunicado` : "alvará em vigor";
  const onde = [o.bairro, o.cidade && o.cidade !== "Belo Horizonte" ? o.cidade : ""].filter(Boolean).join(", "), quem = o.empresa ? `\n   Responsável: ${nomeEmpresa(o.empresa)}` : "";
  const ent = entregaEstimada(o, hoje), compra = somaMeses(ent, -(meses || 6));
  const mapa = o.lat && o.lng ? `\n   Mapa: https://www.google.com/maps/search/?api=1&query=${o.lat},${o.lng}` : "";
  return `${i + 1}. *${enderCurto(o.ender) || "Endereço não informado"}*${onde ? " · " + onde : ""}${quem}\n   ${tam}${o.uso ? " · " + o.uso.toLowerCase() : ""}\n   ${fase.replace(/^./, (x) => x.toUpperCase())}. Compra de acabamento estimada perto de ${mesAno(compra < hoje ? hoje : compra)}.${mapa}`;
}

/** Rua (sem o tipo, sem acento) e números de um endereço, para comparar a mesma obra em duas bases. */
export function ruaNumeros(ender: string | null | undefined): { rua: string; nums: string[] } {
  const prim = String(ender || "").split(/,(?=\s*(RUA|AVE|AVENIDA|ALA|ALAMEDA|PCA|PRACA|ROD|RODOVIA|TRV|TRAVESSA|BEC|EST|ESTRADA|VIA)\b)/i)[0];
  const partes = prim.split(","), rua = norm(partes[0] || "").replace(/^(rua|ave|avenida|av|ala|alameda|pca|praca|rod|rodovia|trv|travessa|bec|beco|est|estrada|via)\b\.?/, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const nums = ((partes.slice(1).join(",").match(/\b\d{1,5}\b/g) || []) as string[]).concat((partes[0].match(/\s(\d{1,5})\b/g) || []).map((x) => x.trim()));
  return { rua, nums: [...new Set(nums)] };
}

// ---------- previsão de vendas: valor da proposta, chance e data esperada
export const CHANCE: Record<string, number> = { alta: 0.8, media: 0.5, baixa: 0.2 };
export const CHANCE_NOME: Record<string, string> = { alta: "quase certo", media: "meio a meio", baixa: "difícil" };
/** Valor em reais dito de qualquer jeito: "R$ 12.500,00", "80 mil", "12k", "1,2 milhão", "350.000". Com `solto`, aceita número puro a partir de 100. */
export function achaValor(texto: string, solto = false): number | null {
  const t = " " + norm(texto).replace(/r\$\s*/g, "r$") + " ";
  const num = (s: string) => { // "12.500,00" -> 12500 ; "1,2" -> 1.2 ; "12.5" (milhar incompleto) -> 12.5
    let x = s.trim();
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(x)) x = x.replace(/\./g, "").replace(",", ".");
    else x = x.replace(",", ".");
    const n = parseFloat(x); return isFinite(n) ? n : NaN;
  };
  let m: RegExpMatchArray | null;
  if ((m = t.match(/(?:r\$)?(\d[\d.,]*)\s*(milhoes|milhao|mi|mm)\b/))) { const n = num(m[1]); if (n > 0) return Math.round(n * 1e6); }
  if ((m = t.match(/(?:r\$)?(\d[\d.,]*)\s*(mil|k)\b(?:\s+e\s+(\d{1,3})\b)?/))) { const n = num(m[1]); if (n > 0) return Math.round(n * 1000 + (m[3] ? +m[3] : 0)); }
  if ((m = t.match(/r\$(\d[\d.,]*)/)) || (m = t.match(/\b(\d[\d.,]*)\s*(?:reais|real|conto|contos)\b/))) { const n = num(m[1].replace(/[.,]$/, "")); if (n > 0) return Math.round(n * 100) / 100; }
  if (solto) {
    const semData = t.replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g, " ").replace(/\b(20\d{2})\b/g, " ").replace(/\b\d{1,3}\s*(dias?|semanas?|mes|meses|anos?|%|por cento)\b/g, " ").replace(/\bdia \d{1,2}\b/g, " ");
    if ((m = semData.match(/\b(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d{3,9}(?:,\d{1,2})?)\b/))) { const n = num(m[1]); if (n >= 100) return n; }
  }
  return null;
}
export function achaChance(texto: string): "alta" | "media" | "baixa" | null {
  const t = norm(texto);
  if (/\b(dificil|baixa|pouca chance|improvavel|pequena|fraca|duvido|20\s*%|20 por cento)\b/.test(t)) return "baixa";
  if (/\b(meio a meio|meio|media|50\s*%|50 por cento|talvez|pode ser que|metade|mais ou menos|provavel)\b/.test(t) && !/\bmuito provavel\b/.test(t)) return "media";
  if (/\b(quase certo|quase certa|certo|certa|certeza|garantid[oa]|alta|muito provavel|80\s*%|90\s*%|100\s*%|vai fechar|fechadissim[oa])\b/.test(t)) return "alta";
  return null;
}
export function dinheiro(n: number | null | undefined): string {
  const v = +(n || 0);
  return "R$ " + (v >= 1000 || Number.isInteger(v) ? Math.round(v).toLocaleString("pt-BR") : v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
}
/** Chance usada quando o vendedor não disse: pela etapa. */
export function chanceDe(o: { prop_chance?: string | null; st?: string | null }): "alta" | "media" | "baixa" {
  if (o.prop_chance && CHANCE[o.prop_chance]) return o.prop_chance as "alta" | "media" | "baixa";
  return o.st === "Em negociação" ? "media" : "baixa";
}
export type Prop = { id: string; emp: string; st?: string | null; prop_valor?: number | null; prop_fecha?: string | null; prop_chance?: string | null; prox?: string | null };
export type Venda = { valor: number; data: string };
/** Números da previsão para um intervalo de datas (inclusive): fechado, previsto (valor x chance), em aberto e os três cenários. */
export function previsao(props: Prop[], vendas: Venda[], de: string, ate: string, hoje: string) {
  let fechado = 0, aberto = 0, previsto = 0, pessimista = 0, n = 0, vencidas = 0;
  for (const v of vendas) if (v.data >= de && v.data <= ate) fechado += +v.valor || 0;
  for (const o of props) {
    const val = +(o.prop_valor || 0); if (!val) continue;
    const quando = o.prop_fecha || o.prox || hoje, efetiva = quando < hoje ? hoje : quando; // vencida conta como "pode fechar a qualquer momento"
    if (quando < hoje) vencidas++;
    if (efetiva < de || efetiva > ate) continue;
    const ch = chanceDe(o); n++; aberto += val; previsto += val * CHANCE[ch]; if (ch === "alta") pessimista += val;
  }
  return { fechado, aberto, previsto: Math.round(previsto), pessimista, otimista: aberto, n, vencidas };
}

// ---------- gastos de trabalho: o que o vendedor gasta para trabalhar (combustível, almoço, pedágio...) e os custos fixos do mês
export const CATS: Record<string, string> = { combustivel: "Combustível", alimentacao: "Alimentação", pedagio: "Pedágio e estacionamento", veiculo: "Veículo", celular: "Celular e internet", material: "Material e amostras", viagem: "Hospedagem e viagem", outros: "Outros" };
const CAT_RE: [string, RegExp][] = [
  ["combustivel", /\b(gasolina|combustivel|abasteci\w*|abastecer|abastecimento|etanol|alcool|diesel|gnv|posto)\b/],
  ["pedagio", /\b(pedagio|pedagios|estacionamento|estacionei|zona azul|rotativo|parquimetro|faixa azul)\b/],
  ["alimentacao", /\b(almoco|almocei|almocar|jantar|jantei|janta|lanche|lanchei|cafe|restaurante|refeicao|comida|marmita|padaria|agua)\b/],
  ["veiculo", /\b(oficina|mecanico|troca de oleo|oleo|pneu|pneus|revisao|lavagem|lava jato|lavajato|lava a jato|seguro|ipva|licenciamento|parcela do carro|prestacao do carro|manutencao|borracheiro|multa|bateria|alinhamento|balanceamento)\b/],
  ["celular", /\b(celular|internet|chip|recarga|plano de dados|conta do telefone|telefonia)\b/],
  ["viagem", /\b(hotel|pousada|hospedagem|passagem|passagens|onibus|aviao|uber|taxi|corrida|viagem|diaria)\b/],
  ["material", /\b(material|amostra|amostras|pasta|catalogo|catalogos|caneta|impressao|impressoes|xerox|cartao de visita|cartoes de visita|brinde|brindes|uniforme|papelaria|mostruario)\b/],
];
export function categoriaGasto(texto: string): string { const t = norm(texto); for (const [c, re] of CAT_RE) if (re.test(t)) return c; return "outros"; }
const VERBO_GASTO = /\b(gastei|gasto de|gastos de|paguei|pago|custou|custa|comprei|despesa|abasteci|almocei|jantei|lanchei|estacionei|sai por|saiu por|ficou em)\b/;
const MENSAL = /\b(por mes|ao mes|a cada mes|todo mes|todos os meses|mensal|mensais|mensalidade|por mês)\b/;
/** Valor de um gasto: aceita "200", "45,90", "R$ 85", "1.200", "2 mil". Ignora telefone, data e horário. */
export function valorGasto(texto: string): number | null {
  const v = achaValor(texto); if (v) return v;
  const t = norm(texto).replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g, " ").replace(/\b\d{1,2}\s*(h|hs|hrs|horas?)\b/g, " ").replace(/\b\d{1,2}:\d{2}\b/g, " ").replace(/\b(20\d{2})\b/g, " ").replace(/\b\d{1,3}\s*(dias?|semanas?|meses|anos?|km|litros?|l|%)\b/g, " ");
  const m = t.match(/(?:^|[^\d.,])(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d{1,5}(?:[.,]\d{1,2})?)(?![\d.,]*\d)/);
  if (!m) return null;
  let x = m[1]; x = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(x) ? x.replace(/\./g, "").replace(",", ".") : x.replace(",", ".");
  const n = parseFloat(x); return isFinite(n) && n >= 1 && n <= 50000 ? Math.round(n * 100) / 100 : null;
}
/** A frase é um gasto de trabalho? Devolve valor, categoria, descrição curta e se é custo fixo (todo mês). */
export function achaGasto(texto: string): { valor: number; categoria: string; descricao: string; fixo: boolean } | null {
  const t = norm(texto);
  if (!t || t.length > 180 || /\?\s*$/.test(texto.trim())) return null;
  if (/\b(proposta|orcamento|pedido|venda|vendi|fechei|fechou|cliente|construtora|obra)\b/.test(t) && !VERBO_GASTO.test(t)) return null;
  if (/\d{4,5}[- ]?\d{4}\b/.test(t) || /\d{8,}/.test(t.replace(/[.,]/g, ""))) return null; // tem telefone: é contato, não gasto
  const cat = categoriaGasto(t), temVerbo = VERBO_GASTO.test(t), fixo = MENSAL.test(t);
  if (!temVerbo && !fixo && (cat === "outros" || t.length > 70 || cat === "celular")) return null;
  const valor = valorGasto(texto); if (!valor) return null;
  const descricao = texto.trim().replace(/\s+/g, " ").replace(/^(eu\s+)?(gastei|paguei|comprei)\s+/i, "").slice(0, 90);
  return { valor, categoria: cat, descricao, fixo };
}
export type Gasto = { valor: number; data: string; categoria: string };
export type Fixo = { valor: number; categoria: string; desde: string; ate?: string | null; nome?: string };
/** Soma os gastos de um período: lançamentos mais os custos fixos, contados uma vez em cada mês em que estavam ativos. */
export function somaGastos(gastos: Gasto[], fixos: Fixo[], de: string, ate: string) {
  const porCat: Record<string, number> = {}; let variavel = 0, fixo = 0, n = 0;
  for (const g of gastos) if (g.data >= de && g.data <= ate) { variavel += +g.valor; n++; porCat[g.categoria] = (porCat[g.categoria] || 0) + +g.valor; }
  for (let m = de.slice(0, 7); m <= ate.slice(0, 7); m = somaMeses(m + "-01", 1).slice(0, 7)) {
    for (const f of fixos) if (f.desde.slice(0, 7) <= m && (!f.ate || f.ate.slice(0, 7) >= m)) { fixo += +f.valor; porCat[f.categoria] = (porCat[f.categoria] || 0) + +f.valor; }
  }
  return { variavel, fixo, total: variavel + fixo, porCat, n };
}

// ---------- proposta comercial em PDF
export type ItemProp = { desc: string; qtd: number; un: string; preco: number | null; foto?: string | null };
export type ImgPdf = { bytes: Uint8Array; tipo: string };
export type DadosProp = { numero: string; data: string; vendedor: { empresa: string | null; nome: string; tel: string | null }; cliente: { emp: string; cont: string | null; ender: string | null }; itens: ItemProp[]; pagamento: string | null; entrega: string | null; validade: number | null; obs: string | null; cor?: string | null; rodape?: string | null; logo?: ImgPdf | null; fotos?: (ImgPdf | null)[]; desconto?: Desc | null; frete?: number | null; estilo?: string | null; titulo?: string | null; abertura?: string | null; sobre?: string | null; termos?: string[] | null; aceite?: boolean; rev?: number | null };
export type Desc = { tipo: "pct" | "valor"; v: number };
export const valorDesc = (itens: ItemProp[], d?: Desc | null) => (!d || !(d.v > 0) ? 0 : Math.round(Math.min(totalProp(itens), d.tipo === "pct" ? totalProp(itens) * Math.min(d.v, 100) / 100 : d.v) * 100) / 100);
export const totalGeral = (r: { itens: ItemProp[]; desconto?: Desc | null; frete?: number | null }) => Math.round((totalProp(r.itens) - valorDesc(r.itens, r.desconto) + (r.frete && r.frete > 0 ? r.frete : 0)) * 100) / 100;
export const totalProp = (itens: ItemProp[]) => Math.round(itens.reduce((t, i) => t + (i.preco || 0) * i.qtd, 0) * 100) / 100;
export const reais2 = (n: number) => "R$ " + (Math.round(n * 100) / 100).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
export const qtdBr = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, "").replace(".", ",")).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
/** Distância de edição entre duas palavras (para reconhecer correção de digitação). */
export function distancia(a: string, b: string): number {
  const m = a.length, n = b.length; let ant = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(ant[j] + 1, cur[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); ant = cur; }
  return ant[n];
}
/** Mensagem que é um pedido à Babá, uma pergunta ou um prazo solto: não pode virar cliente novo. */
export function naoEhCliente(texto: string): "pedido" | "prazo" | null {
  const t = norm(texto).replace(/[.!]+$/g, "").trim();
  if (/^\d+\s*(dias?|semanas?|mes|meses|anos?)$/.test(t) || /^(uma|duas|1|2) vez(es)? por (semana|mes)$/.test(t) || /^(amanha|hoje|sexta|segunda|terca|quarta|quinta|sabado|semana que vem|mes que vem)$/.test(t)) return "prazo";
  if (/\?/.test(texto)) return "pedido";
  if (/^(me |manda |mande |envia |envie |qual |quais |quanto |quantos |quem |cade |outro\b|outra\b|outros\b|proxim|mais um|mais uma|pode mandar|pode enviar|quero ver|quero saber|quero o |quero a |quero um |quero uma |quero meu |quero minha |quero os |quero as |preciso de |preciso saber|preciso |eu preciso |eu quero |nao e |nao volto|nao vou )/.test(t)) return "pedido";
  if (/\b(me (mande|manda|envie|envia|passe|passa|mostre|mostra|diga|fala|fale)|por favor)\b/.test(t) && !/\b(telefone|whatsapp|\d{4})\b/.test(t) && t.split(/\s+/).length <= 14) return "pedido";
  return null;
}
/** Datas escritas com número ("23-12-26", "04/01", "5.1.2027"), na ordem em que aparecem. Sem ano, vale a próxima que ainda não passou. */
export function datasNumericas(texto: string, hoje: string): string[] {
  const out: string[] = [];
  for (const m of texto.matchAll(/\b(\d{1,2})[-\/.](\d{1,2})(?:[-\/.](\d{2}|\d{4}))?\b/g)) {
    const d = +m[1], mes = +m[2]; if (d < 1 || d > 31 || mes < 1 || mes > 12) continue;
    let ano = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : +hoje.slice(0, 4);
    let iso = `${ano}-${String(mes).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    if (!m[3] && iso < hoje) iso = `${ano + 1}${iso.slice(4)}`;
    out.push(iso);
  }
  return out;
}
/** Frase curta que conta o que ele fez, que fechou ou o que o cliente respondeu, SEM dizer o nome de ninguém.
 *  Nunca vira cliente novo: "já visitei", "já visitei e fechei pedido", "disse que está caro". */
export function relatoSemNome(texto: string): "fez" | "ganho" | "objecao" | null {
  const t = norm(texto).replace(/[.!,]+$/g, "").trim();
  if (!t || t.split(/\s+/).length > 12) return null;
  const FEZ = "(ja )?(visitei|fui la|fui|fiz|liguei|mandei|falei|passei la|passei|estive la|feito|ja foi)( ja| sim| hoje| la| agora| ontem)?";
  if (new RegExp("^(sim,? |ok,? )?" + FEZ + "$").test(t)) return "fez";
  if (new RegExp("^(sim,? |ok,? )?" + FEZ + " e (ja )?(fechei|fechamos|vendi|vendemos|tirei|peguei)( o| um| a)?( pedido| venda| negocio)?$").test(t)) return "ganho";
  const OBJ = /\b(caro|cara|preco|ja tem fornecedor|outro fornecedor|tem fornecedor|vai pensar|vao pensar|sem verba|sem dinheiro|por e-?mail|sem interesse|nao tem interesse|nao precisa|esta sem tempo|depois ve)\b/;
  if (OBJ.test(t) && (/^(mas )?(ja estou .{0,40} mas )?((ele|ela|eles|o cliente|a cliente|cliente|o comprador|por telefone ele|por telefone) )?(me )?(disse|falou|respondeu|achou|acha|diz|fala|disseram|falaram)\b/.test(t) || /^(esta|ta|achou|ficou) (muito )?(caro|cara)$/.test(t))) return "objecao";
  return null;
}
/** Texto que a fonte padrão do PDF consegue escrever (Latin-1): troca aspas e traços tipográficos e tira o resto. */
export const paraPdf = (t: unknown) => String(t ?? "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/•/g, "-").replace(/…/g, "...").replace(/\s+/g, " ").replace(/[^\x20-\x7E\xA0-\xFF]/g, "").trim();
export function resumoProp(emp: string, d: { itens: ItemProp[]; pagamento?: string | null; entrega?: string | null; validade?: number | null; obs?: string | null; desconto?: Desc | null; frete?: number | null }): string {
  const linhas = d.itens.map((i) => `• ${i.desc}: ${qtdBr(i.qtd)} ${i.un} × ` + (i.preco != null ? `${reais2(i.preco)} = ${reais2(i.preco * i.qtd)}` : "*falta o preço*") + (i.foto ? " (com foto)" : ""));
  return `*Proposta para ${emp}* (rascunho)\n${linhas.join("\n")}` + (valorDesc(d.itens, d.desconto) ? `\nDesconto${d.desconto!.tipo === "pct" ? " de " + qtdBr(d.desconto!.v) + "%" : ""}: - ${reais2(valorDesc(d.itens, d.desconto))}` : "") + (d.frete && d.frete > 0 ? `\nFrete: ${reais2(d.frete)}` : "") + `\n*Total: ${reais2(totalGeral(d))}*` + (d.pagamento ? `\nPagamento: ${d.pagamento}` : "") + (d.entrega ? `\nEntrega: ${d.entrega}` : "") + `\nValidade: ${d.validade || 10} dias` + (d.obs ? `\nObservação: ${d.obs}` : "");
}
const CORES: Record<string, string> = { azul: "#1F5FA8", "azul escuro": "#1B3A6B", "azul marinho": "#1B3A6B", marinho: "#1B3A6B", "azul claro": "#2E86C1", verde: "#2F7D55", "verde escuro": "#1E5B3C", "verde claro": "#4C9A6A", vermelho: "#B83A3A", vinho: "#7A2331", bordo: "#7A2331", laranja: "#D2691E", amarelo: "#B8860B", dourado: "#A47C1B", ouro: "#A47C1B", roxo: "#6F5A9C", lilas: "#6F5A9C", rosa: "#C2507A", pink: "#C2507A", marrom: "#6B4A32", preto: "#222222", cinza: "#55595E", grafite: "#3A3D42", chumbo: "#3A3D42", turquesa: "#1F8A8A", "verde agua": "#1F8A8A", terracota: "#C8542E" };
/** Cor da marca dita pelo vendedor ("azul escuro", "#1b3a6b"). Devolve um tom que dá leitura no papel branco, ou null. */
export function corDaMarca(texto: string): string | null {
  const h = texto.match(/#?([0-9a-f]{6})\b/i); if (h) return "#" + h[1].toUpperCase();
  const n = norm(texto); let melhor: string | null = null;
  for (const k of Object.keys(CORES)) if (new RegExp("\\b" + k + "\\b").test(n) && (!melhor || k.length > melhor.length)) melhor = k;
  return melhor ? CORES[melhor] : null;
}
/** Monta o PDF (A4 retrato, coluna única, pensado para ler no celular) em blocos: cada bloco só aparece se tiver conteúdo.
 *  Três modelos desenhados no Claude Design: limpo, classico e marcante. Recebe a pdf-lib de fora, para rodar igual no servidor e nos testes. */
export async function pdfProposta(PDF: any, d: DadosProp): Promise<Uint8Array> {
  const est = d.estilo === "classico" || d.estilo === "marcante" ? d.estilo : "limpo", CL = est === "classico", MA = est === "marcante", LI = est === "limpo";
  const doc = await PDF.PDFDocument.create(), SF = PDF.StandardFonts;
  const f = await doc.embedFont(CL ? SF.TimesRoman : SF.Helvetica), fb = await doc.embedFont(CL ? SF.TimesRomanBold : SF.HelveticaBold), fi = await doc.embedFont(CL ? SF.TimesRomanItalic : SF.HelveticaOblique);
  const mm = 2.8346, W = 595.28, H = 841.89, M = 20 * mm, DIR = W - M, COL = DIR - M, TOPO = H - 17 * mm, BASE = 17 * mm, PE = BASE + (CL ? 40 : 34);
  const rgbH = (h: string) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  const cor = (h: string) => { const [r, g, b] = rgbH(h); return PDF.rgb(r, g, b); };
  const hex = /^#[0-9a-f]{6}$/i.test(d.cor || "") ? d.cor! : "#2E2A26";
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)), [r0, g0, b0] = rgbH(hex), lumi = 0.2126 * lin(r0) + 0.7152 * lin(g0) + 0.0722 * lin(b0);
  const PRETO = cor("#000000"), ESC = cor("#333333"), FIO = cor("#767676"), BR = cor("#FFFFFF"), AC = cor(hex), SOBRE = lumi > 0.18 ? PRETO : BR, NOME = lumi <= 0.183 ? AC : PRETO, MOLD = cor("#EFEDE9");
  const emb = async (im?: ImgPdf | null) => { if (!im?.bytes?.length) return null; try { return /png/i.test(im.tipo) ? await doc.embedPng(im.bytes) : await doc.embedJpg(im.bytes); } catch { return null; } };
  const cabe = (im: any, lw: number, lh: number) => { const e = Math.min(lw / im.width, lh / im.height); return { w: im.width * e, h: im.height * e }; };
  const logo = await emb(d.logo), fotos: any[] = []; for (const ft of d.fotos || []) fotos.push(await emb(ft));
  let pg: any = null, y = 0;
  const lw = (s: string, tam: number, fonte = f, tr = 0) => { const t = paraPdf(s); return fonte.widthOfTextAtSize(t, tam) + tr * tam * Math.max(0, t.length - 1); };
  const txt = (s: string, x: number, yy: number, tam: number, fonte = f, c = PRETO, tr = 0) => {
    const t = paraPdf(s); if (!tr) { pg.drawText(t, { x, y: yy, size: tam, font: fonte, color: c }); return; }
    let cx = x; for (const ch of t) { pg.drawText(ch, { x: cx, y: yy, size: tam, font: fonte, color: c }); cx += fonte.widthOfTextAtSize(ch, tam) + tr * tam; }
  };
  const dir = (s: string, x: number, yy: number, tam: number, fonte = f, c = PRETO, tr = 0) => txt(s, x - lw(s, tam, fonte, tr), yy, tam, fonte, c, tr);
  const meio = (s: string, yy: number, tam: number, fonte = f, c = PRETO, tr = 0) => txt(s, (W - lw(s, tam, fonte, tr)) / 2, yy, tam, fonte, c, tr);
  const quebra = (s: string, larg: number, tam: number, fonte = f): string[] => {
    const out: string[] = []; let l = "";
    for (const w of paraPdf(s).split(" ")) { const t = l ? l + " " + w : w; if (fonte.widthOfTextAtSize(t, tam) > larg && l) { out.push(l); l = w; } else l = t; }
    if (l) out.push(l); return out.length ? out : [""];
  };
  const corta = (s: string, larg: number, tam: number, fonte = f) => { let t = paraPdf(s); if (fonte.widthOfTextAtSize(t, tam) <= larg) return t; while (t.length > 3 && fonte.widthOfTextAtSize(t + "...", tam) > larg) t = t.slice(0, -1); return t.trimEnd() + "..."; };
  const fio = (yy: number, c = FIO, esp = 0.75, x0 = M, x1 = DIR) => pg.drawLine({ start: { x: x0, y: yy }, end: { x: x1, y: yy }, thickness: esp, color: c });
  const ret = (x: number, yy: number, w: number, h: number, c: any) => pg.drawRectangle({ x, y: yy, width: w, height: h, color: c });
  const dupla = (yy: number) => { ret(M, yy, COL, 2.25, AC); fio(yy - 1.5 - 0.375, PRETO, 0.75); }; // faixa na cor, vão, fio preto
  const topo = d.vendedor.empresa || d.vendedor.nome, tit = d.titulo || "Proposta comercial", rev = "Rev. " + String(d.rev || 1).padStart(2, "0");
  const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"], dm = d.data.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const extenso = dm ? `${+dm[1]} de ${MESES[+dm[2] - 1]} de ${dm[3]}` : d.data;
  const CORPO = CL ? 12 : 11, ENTRE = CL ? 16.5 : 16, ROT = 9;

  // ---- página nova: a primeira leva o cabeçalho inteiro; as outras, um cabeçalho curto
  const nova = (primeira = false) => {
    pg = doc.addPage([W, H]); y = TOPO;
    if (LI) {
      ret(M, y - 2 * mm, 20 * mm, 2 * mm, AC); y -= 2 * mm + 14;
      if (primeira) {
        const hl = 17 * mm;
        if (logo) { const t = cabe(logo, 53 * mm, hl); pg.drawImage(logo, { x: M, y: y - hl + (hl - t.h) / 2, width: t.w, height: t.h }); } else quebra(topo, COL * 0.52, 18, fb).slice(0, 2).forEach((l, k) => txt(l, M, y - 20 - k * 21, 18, fb));
        dir(tit, DIR, y - 20, 22, f); dir(`Nº ${d.numero} · ${rev} · ${d.data}`, DIR, y - 39, 11, f, ESC);
        y -= hl + 16; fio(y); y -= 22;
      } else { txt(corta(topo, COL * 0.5, 11, fb), M, y - 10, 11, fb); dir(`${tit} Nº ${d.numero} · ${rev}`, DIR, y - 10, 9.5, f, ESC); y -= 24; fio(y); y -= 22; }
    } else if (CL) {
      dupla(y - 2.25); y -= 22;
      if (primeira) {
        if (logo) { const hl = 17 * mm, t = cabe(logo, 53 * mm, hl); pg.drawImage(logo, { x: (W - t.w) / 2, y: y - t.h, width: t.w, height: t.h }); y -= t.h + 22; }
        else { for (const l of quebra(topo, COL, 24, fb).slice(0, 2)) { meio(l, y - 20, 24, fb, NOME); y -= 28; } y -= 10; }
        meio(tit.toUpperCase(), y - 6, 20, fb, PRETO, 0.06); y -= 24; meio(`Nº ${d.numero} · Revisão ${String(d.rev || 1).padStart(2, "0")} · ${extenso}`, y - 4, 12, f); y -= 18; fio(y, PRETO); y -= 24;
      } else { meio(corta(topo, COL, 14, fb), y - 8, 14, fb, NOME); y -= 22; meio(`${tit} nº ${d.numero} · Revisão ${String(d.rev || 1).padStart(2, "0")}`, y - 4, 11, f); y -= 14; fio(y, PRETO); y -= 24; }
    } else {
      const hf = (primeira ? 33 : 13) * mm, px = 6 * mm; ret(M, y - hf, COL, hf, AC);
      if (primeira) {
        if (logo) { const bw = 58 * mm, bh = 22 * mm, t = cabe(logo, 53 * mm, 17 * mm); ret(M + px, y - hf / 2 - bh / 2, bw, bh, BR); pg.drawImage(logo, { x: M + px + (bw - t.w) / 2, y: y - hf / 2 - t.h / 2, width: t.w, height: t.h }); }
        else { const ls = quebra(topo, COL * 0.5, 22, fb).slice(0, 2); ls.forEach((l, k) => txt(l, M + px, y - hf / 2 - 7 + (ls.length - 1) * 13 - k * 26, 22, fb, SOBRE)); }
        dir(tit, DIR - px, y - hf / 2 + 2, 24, fb, SOBRE); dir(`Nº ${d.numero} · ${rev} · ${d.data}`, DIR - px, y - hf / 2 - 17, 11, fb, SOBRE);
      } else { txt(corta(topo, COL * 0.45, 12, fb), M + px, y - hf / 2 - 4, 12, fb, SOBRE); dir(`${tit} Nº ${d.numero} · ${rev}`, DIR - px, y - hf / 2 - 3.5, 9.5, fb, SOBRE); }
      y -= hf + 22;
    }
  };
  const cabe1 = (alt: number, aoQuebrar?: () => void) => { if (y - alt < PE) { nova(); if (aoQuebrar) aoQuebrar(); return true; } return false; };
  const paragrafo = (s: string, x = M, larg = COL, tam = CORPO, fonte = f, c = PRETO) => { for (const l of quebra(s, larg, tam, fonte)) { cabe1(ENTRE); txt(l, x, y - tam * 0.8, tam, fonte, c); y -= ENTRE; } };
  /** Título de seção, no jeito de cada modelo. Reserva `segue` de altura para não ficar órfão no fim da página. */
  const secao = (s: string, segue = 40) => {
    cabe1(segue + 34);
    if (LI) { fio(y); y -= 18; txt(s.toUpperCase(), M, y - 7, ROT, f, ESC, 0.1); y -= 20; }
    else if (CL) { y -= 4; txt(s.toUpperCase(), M, y - 9, 12, fb, PRETO, 0.08); y -= 15; dupla(y - 2.25); y -= 16; }
    else { fio(y); y -= 17; txt(s, M, y - 9, 12, fb); y -= 22; }
  };
  nova(true);

  // ---- cliente
  txt("CLIENTE", M, y - 7, ROT, CL || MA ? fb : f, CL || MA ? PRETO : ESC, 0.1); y -= 17;
  for (const l of quebra(d.cliente.emp, COL, MA ? 18 : 16, fb).slice(0, 2)) { txt(l, M, y - (MA ? 14 : 12.5), MA ? 18 : 16, fb); y -= MA ? 23 : 21; }
  y -= 1;
  for (const l of [d.cliente.cont ? "Aos cuidados de " + d.cliente.cont : null, d.cliente.ender ? "Obra: " + d.cliente.ender : null].filter(Boolean) as string[]) for (const q of quebra(l, COL, CORPO)) { txt(q, M, y - CORPO * 0.8, CORPO); y -= CORPO + 4; }
  y -= 14;

  // ---- abertura
  if (d.abertura) { paragrafo(d.abertura.slice(0, 600)); y -= 16; }

  // ---- itens
  const comFoto = fotos.some(Boolean), vitrine = comFoto && d.itens.length <= 4;
  const conta = (i: ItemProp) => `${qtdBr(i.qtd)} ${i.un} × ${reais2(i.preco || 0)}`, totI = (i: ItemProp) => reais2((i.preco || 0) * i.qtd);
  const foto = (ft: any, x: number, yTopo: number, lado: number) => { ret(x, yTopo - lado, lado, lado, MOLD); const t = cabe(ft, lado, lado); pg.drawImage(ft, { x: x + (lado - t.w) / 2, y: yTopo - lado + (lado - t.h) / 2, width: t.w, height: t.h }); };
  if (vitrine) {
    const FT = (LI ? 28 : CL ? 24 : 37) * mm, RESP = 6 * mm, PAD = LI ? 12 : CL ? 9 : 7, TN = LI ? 12 : CL ? 13 : 14, TT = LI ? 14 : CL ? 13 : 16;
    if (CL) secao("Itens", FT + 30); else { fio(y); }
    for (let n = 0; n < d.itens.length; n++) {
      const i = d.itens[n], ft = fotos[n] || null, xT = M + FT + RESP, ls = quebra(i.desc, DIR - xT, TN, fb), alt = Math.max(FT, ls.length * 16 + 16 + TT + 8) + PAD * 2;
      cabe1(alt + 4);
      const y0 = y - PAD; if (ft) foto(ft, M, y0, FT);
      ls.forEach((l, k) => txt(l, xT, y0 - TN * 0.82 - k * 16, TN, fb));
      txt(conta(i), xT, y0 - ls.length * 16 - CORPO * 0.9 - 1, CORPO, f, LI ? ESC : PRETO);
      dir(totI(i), DIR, y0 - (alt - PAD * 2) + 2, TT, fb);
      y -= alt; fio(y, CL ? PRETO : FIO);
    }
    y -= 14;
  } else if (CL) {
    // tabela de quatro colunas
    const MIN = 12 * mm, xI = M + (comFoto ? MIN + 4 * mm : 0), cQ = M + (82 + 25) * mm, cP = cQ + 31 * mm, largI = M + 82 * mm - xI - 6;
    const cabT = () => { txt("ITEM", M, y - 7, 9, fb, PRETO, 0.1); dir("QTD.", cQ, y - 7, 9, fb, PRETO, 0.1); dir("PREÇO UNIT.", cP, y - 7, 9, fb, PRETO, 0.1); dir("TOTAL", DIR, y - 7, 9, fb, PRETO, 0.1); y -= 14; fio(y, PRETO); };
    secao(d.itens.length > 1 ? "Itens" : "Item", 70); y += 6; cabT();
    for (let n = 0; n < d.itens.length; n++) {
      const i = d.itens[n], ft = fotos[n] || null, ls = quebra(i.desc, largI, 12, fb), alt = Math.max(ls.length * 15, ft ? MIN : 0) + 14;
      cabe1(alt + 2, cabT);
      const y0 = y - 7; if (ft) foto(ft, M, y0, MIN);
      ls.forEach((l, k) => txt(l, xI, y0 - 9.5 - k * 15, 12, fb));
      dir(`${qtdBr(i.qtd)} ${i.un}`, cQ, y0 - 9.5, 12); dir(reais2(i.preco || 0), cP, y0 - 9.5, 12); dir(totI(i), DIR, y0 - 9.5, 12, fb);
      y -= alt; fio(y, n === d.itens.length - 1 ? PRETO : FIO);
    }
    y -= 14;
  } else {
    // lista: nome na largura toda, conta e total na linha de baixo
    const MIN = 12 * mm, PAD = 6, px = MA ? 6 : 0, xT = M + px + (comFoto ? MIN + 4 * mm : 0), rot = d.itens.length > 1 ? "ITENS" : "ITEM";
    const cabL = () => {
      if (MA) { const h = 8.5 * mm; ret(M, y - h, COL, h, AC); txt(rot, M + px + 2, y - h / 2 - 3.2, ROT, fb, SOBRE, 0.1); dir("TOTAL", DIR - px - 2, y - h / 2 - 3.2, ROT, fb, SOBRE, 0.1); y -= h; }
      else { fio(y); y -= 16; txt(rot, M, y - 7, ROT, f, ESC, 0.1); dir("TOTAL", DIR, y - 7, ROT, f, ESC, 0.1); y -= 15; fio(y); }
    };
    cabe1(90); cabL();
    for (let n = 0; n < d.itens.length; n++) {
      const i = d.itens[n], ft = fotos[n] || null, ls = quebra(i.desc, DIR - px - xT, 12, fb), alt = Math.max(ls.length * 16 + 15, ft ? MIN : 0) + PAD * 2;
      cabe1(alt + 2, cabL);
      const y0 = y - PAD; if (ft) foto(ft, M + px, y0, MIN);
      ls.forEach((l, k) => txt(l, xT, y0 - 10 - k * 16, 12, fb));
      const yb = y0 - ls.length * 16 - 10; txt(conta(i), xT, yb, 11, f, LI ? ESC : PRETO); dir(totI(i), DIR - px, yb, 12, fb);
      y -= alt; fio(y);
    }
    y -= 14;
  }

  // ---- subtotal, desconto, frete e total
  const sub = totalProp(d.itens), vd = valorDesc(d.itens, d.desconto), fr = d.frete && d.frete > 0 ? d.frete : 0, total = reais2(totalGeral(d));
  const extras: [string, string][] = []; if (vd || fr) { extras.push(["Subtotal", reais2(sub)]); if (vd) extras.push([`Desconto${d.desconto!.tipo === "pct" ? " (" + qtdBr(d.desconto!.v) + "%)" : ""}`, "- " + reais2(vd)]); if (fr) extras.push(["Frete", reais2(fr)]); }
  if (MA) {
    const h = (extras.length ? 31 : 20) * mm, px = 6 * mm; cabe1(h); ret(M, y - h, COL, h, AC);
    extras.forEach(([r, v], k) => { const yy = y - h / 2 + (extras.length - 1) * 7 - k * 14 - 4; txt(r, M + px, yy, 11, f, SOBRE); txt(v, M + px + 86, yy, 11, fb, SOBRE); });
    dir("TOTAL", DIR - px, y - h / 2 + 15, ROT, fb, SOBRE, 0.1); dir(total, DIR - px, y - h / 2 - 12, 30, fb, SOBRE); y -= h + 26;
  } else if (CL) {
    cabe1(extras.length * 19 + 62); const xr = M + COL * 0.47;
    for (const [r, v] of extras) { txt(r, xr, y - 10, 12); dir(v, DIR, y - 10, 12); y -= 19; }
    y -= 4; dupla(y - 2.25); y -= 14; txt("TOTAL", M, y - 21, 14, fb, PRETO, 0.08); dir(total, DIR, y - 24, 28, fb); y -= 36; fio(y, PRETO); y -= 22;
  } else {
    cabe1(extras.length * 19 + 62);
    for (const [r, v] of extras) { txt(r, M, y - 10, 12); dir(v, DIR, y - 10, 12); y -= 19; }
    if (extras.length) { y -= 8; fio(y); } y -= 14;
    ret(M, y - 2 * mm, 20 * mm, 2 * mm, AC); y -= 2 * mm + 8; txt("Total", M, y - 16, 14, fb); dir(total, DIR, y - 25, 32, fb); y -= 44;
  }

  // ---- condições
  const conds: [string, string][] = [];
  if (d.pagamento) conds.push(["Pagamento", d.pagamento]);
  if (d.entrega) conds.push(["Entrega", d.entrega]);
  conds.push(["Validade", `${d.validade || 10} dias, a partir de ${d.data}`]);
  if (d.obs) conds.push(["Observações", d.obs]);
  secao(CL ? "Condições comerciais" : "Condições", 30);
  conds.forEach(([r, v], k) => {
    const ls = quebra(v, COL - 96, CORPO, CL ? f : fb), alt = ls.length * ENTRE + (CL ? 9 : 5);
    cabe1(alt);
    txt(r, M, y - CORPO * 0.8, CORPO, CL ? fb : f, CL ? PRETO : ESC); ls.forEach((l, j) => txt(l, M + 96, y - CORPO * 0.8 - j * ENTRE, CORPO, CL ? f : fb));
    y -= alt; if (CL) { fio(y + 3, FIO); }
  });
  y -= CL ? 10 : 16;
  const termos = (d.termos || []).filter(Boolean).slice(0, 8);
  if (termos.length) {
    secao("Condições gerais", 30);
    termos.forEach((t, k) => { const ls = quebra(t, COL - 20, CORPO); cabe1(ls.length * ENTRE + 4); txt(`${k + 1}.`, M, y - CORPO * 0.8, CORPO, CL || MA ? fb : f); ls.forEach((l, j) => txt(l, M + 20, y - CORPO * 0.8 - j * ENTRE, CORPO)); y -= ls.length * ENTRE + (CL ? 2 : 4); });
    y -= 16;
  }

  // ---- sobre a empresa
  if (d.sobre) { secao("Sobre " + (d.vendedor.empresa ? "a " + d.vendedor.empresa : "nós"), 50); paragrafo(d.sobre.slice(0, 700)); y -= 18; }

  // ---- aceite
  if (d.aceite) {
    if (CL) {
      const pad = 6 * mm, frase = `Declaro estar de acordo com os itens e as condições da proposta nº ${d.numero}, revisão ${String(d.rev || 1).padStart(2, "0")}, no valor total de ${total}.`, ls = quebra(frase, COL - pad * 2, 12), h = pad * 2 + 22 + ls.length * 16.5 + 44 + 16 + 40;
      cabe1(h + 6); const y0 = y; pg.drawRectangle({ x: M, y: y0 - h, width: COL, height: h, borderColor: PRETO, borderWidth: 1.5 });
      y = y0 - pad; meio("ACEITE DA PROPOSTA", y - 11, 13, fb, PRETO, 0.08); y -= 26;
      ls.forEach((l) => { txt(l, M + pad, y - 9.5, 12); y -= 16.5; });
      y -= 34; fio(y, PRETO, 0.75, M + pad, DIR - pad); txt(`Assinatura e carimbo · ${corta(d.cliente.emp, COL * 0.6, 12)}`, M + pad, y - 14, 12); y -= 50;
      const x2 = M + pad + COL * 0.42, x3 = M + pad + COL * 0.72;
      fio(y, PRETO, 0.75, M + pad, x2 - 14); fio(y, PRETO, 0.75, x2, x3 - 14); fio(y, PRETO, 0.75, x3, DIR - pad);
      txt("Nome", M + pad, y - 14, 12); txt("Cargo", x2, y - 14, 12); txt("Data", x3, y - 14, 12); y = y0 - h - 16;
    } else {
      secao("Aceite", 80); txt("De acordo com esta proposta.", M, y - 9, 11); y -= 58;
      const esp = MA ? 1.5 : 0.75, x2 = M + COL * 0.72; fio(y, PRETO, esp, M, x2 - 24); fio(y, PRETO, esp, x2, DIR);
      txt(corta(d.cliente.emp, x2 - 24 - M, 11), M, y - 15, 11); txt("Data", x2, y - 15, 11); y -= 30;
    }
  }

  // ---- rodapé em todas as páginas: duas linhas
  const pgs = doc.getPages(), l1 = [topo, d.rodape].filter(Boolean).join(" · "), l2 = [d.vendedor.empresa ? d.vendedor.nome : null, d.vendedor.tel].filter(Boolean).join(" · "), curto = /^or[cç]amento$/i.test(tit) ? "Orçamento" : "Proposta";
  pgs.forEach((q: any, k: number) => {
    pg = q; const pag = `Página ${k + 1} de ${pgs.length}`;
    if (CL) { fio(BASE + 30, PRETO); meio(corta([l1, l2].filter(Boolean).join(" · "), COL, 10), BASE + 15, 10); meio(`${curto} nº ${d.numero} · ${pag}`, BASE + 2, 10); }
    else { fio(BASE + 28); const lg = COL - 120; if (MA) { const a = corta(topo, lg * 0.5, 9, fb); txt(a, M, BASE + 14, 9, fb, ESC); if (d.rodape) txt(corta(" · " + d.rodape, lg - lw(a, 9, fb), 9), M + lw(a, 9, fb), BASE + 14, 9, f, ESC); } else txt(corta(l1, lg, 9), M, BASE + 14, 9, f, ESC); if (l2) txt(corta(l2, lg, 9), M, BASE + 2, 9, f, ESC); dir(`${curto} ${d.numero}`, DIR, BASE + 14, 9, f, ESC); dir(pag, DIR, BASE + 2, 9, f, ESC); }
  });
  doc.setTitle(paraPdf(`${curto} ${d.numero} - ${d.cliente.emp}`)); doc.setAuthor(paraPdf(topo));
  return await doc.save();
}

// ---------- relatórios em PDF: a semana e o mês do vendedor, em uma coluna, para ler no celular
export type NumRel = { rotulo: string; valor: string; antes?: string | null; sobe?: boolean | null };
export type DadosRel = {
  titulo: string; periodo: string; vendedor: { empresa: string | null; nome: string }; cor?: string | null;
  destaque: { rotulo: string; texto: string }; sequencia?: number | null; numeros: NumRel[];
  meta?: { vendido: number; meta: number } | null; barras?: { titulo: string; itens: { rot: string; v: number; txt: string }[] } | null;
  fez?: { emp: string; texto: string }[]; ficou?: string[]; desafioAnt?: { texto: string; cumpriu: boolean; detalhe: string } | null; desafio?: string | null;
  proxima?: { dia: string; itens: string[] }[]; quentes?: string[]; funil?: { etapa: string; n: number }[]; aberto?: number | null;
  dinheiro?: { comissao: number | null; gastos: number; sobrou: number | null } | null; carteira?: string[]; prioridades?: string[]; conselho?: string | null;
};
export async function pdfRelatorio(PDF: any, d: DadosRel): Promise<Uint8Array> {
  const doc = await PDF.PDFDocument.create(), f = await doc.embedFont(PDF.StandardFonts.Helvetica), fb = await doc.embedFont(PDF.StandardFonts.HelveticaBold);
  const mm = 2.8346, W = 595.28, H = 841.89, M = 20 * mm, DIR = W - M, COL = DIR - M, BASE = 17 * mm, PE = BASE + 30;
  const cor = (h: string) => PDF.rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
  const hex = /^#[0-9a-f]{6}$/i.test(d.cor || "") ? d.cor! : "#C8542E";
  const PRETO = cor("#000000"), ESC = cor("#333333"), FIO = cor("#767676"), AC = cor(hex), FUNDO = cor("#F5F3EF"), VERDE = cor("#2F7D55"), VERM = cor("#B83A3A");
  let pg: any = null, y = 0;
  const lw = (s: string, tam: number, fonte = f) => fonte.widthOfTextAtSize(paraPdf(s), tam);
  const txt = (s: string, x: number, yy: number, tam: number, fonte = f, c = PRETO) => pg.drawText(paraPdf(s), { x, y: yy, size: tam, font: fonte, color: c });
  const dir = (s: string, x: number, yy: number, tam: number, fonte = f, c = PRETO) => txt(s, x - lw(s, tam, fonte), yy, tam, fonte, c);
  const quebra = (s: string, larg: number, tam: number, fonte = f): string[] => { const out: string[] = []; let l = ""; for (const w of paraPdf(s).split(" ")) { const t = l ? l + " " + w : w; if (fonte.widthOfTextAtSize(t, tam) > larg && l) { out.push(l); l = w; } else l = t; } if (l) out.push(l); return out.length ? out : [""]; };
  const fio = (yy: number, x0 = M, x1 = DIR) => pg.drawLine({ start: { x: x0, y: yy }, end: { x: x1, y: yy }, thickness: 0.75, color: FIO });
  const ret = (x: number, yy: number, w: number, h: number, c: any) => pg.drawRectangle({ x, y: yy, width: w, height: h, color: c });
  const nova = () => { pg = doc.addPage([W, H]); y = H - 17 * mm; ret(M, y - 2 * mm, 20 * mm, 2 * mm, AC); y -= 2 * mm + 16; };
  const cabe = (alt: number) => { if (y - alt < PE) nova(); };
  const secao = (s: string, segue = 40) => { cabe(segue + 36); fio(y); y -= 18; pg.drawText(paraPdf(s.toUpperCase()), { x: M, y: y - 7, size: 9, font: f, color: ESC, characterSpacing: 0.9 }); y -= 22; };
  const linhas = (s: string, tam = 11, fonte = f, c = PRETO, x = M, larg = COL, entre = 16) => { for (const l of quebra(s, larg, tam, fonte)) { cabe(entre); txt(l, x, y - tam * 0.8, tam, fonte, c); y -= entre; } };
  const item = (s: string, forte?: string) => { const x = M + 12, ls = quebra((forte ? forte + ": " : "") + s, COL - 12, 11); cabe(ls.length * 16 + 4); ret(M, y - 8.5, 3.5, 3.5, AC); ls.forEach((l, k) => { if (k === 0 && forte && l.startsWith(paraPdf(forte))) { txt(paraPdf(forte), x, y - 9, 11, fb); txt(l.slice(paraPdf(forte).length), x + lw(forte, 11, fb), y - 9, 11); } else txt(l, x, y - 9 - k * 16, 11); }); y -= ls.length * 16 + 4; };
  nova();
  // cabeçalho
  txt(d.titulo, M, y - 24, 30, fb); y -= 38; txt(d.periodo, M, y - 10, 12, f, ESC); dir([d.vendedor.nome, d.vendedor.empresa].filter(Boolean).join(" · "), DIR, y - 10, 11, f, ESC); y -= 26;
  // destaque: a notícia da semana, antes dos números
  { const ls = quebra(d.destaque.texto, COL - 36, 16, fb), h = 34 + ls.length * 21 + (d.sequencia && d.sequencia >= 2 ? 20 : 0) + 10;
    ret(M, y - h, COL, h, FUNDO); ret(M, y - h, 4, h, AC);
    pg.drawText(paraPdf(d.destaque.rotulo.toUpperCase()), { x: M + 18, y: y - 22, size: 9, font: fb, color: ESC, characterSpacing: 0.9 });
    ls.forEach((l, k) => txt(l, M + 18, y - 44 - k * 21, 16, fb));
    if (d.sequencia && d.sequencia >= 2) txt(`${d.sequencia} semanas seguidas na ativa`, M + 18, y - 44 - ls.length * 21 - 2, 11, f, ESC);
    y -= h + 22; }
  // números: duas colunas de blocos grandes
  { const cw = (COL - 14) / 2, ch = 66;
    d.numeros.forEach((n, i) => { if (i % 2 === 0) cabe(ch + 10); const x = M + (i % 2) * (cw + 14), y0 = y;
      txt(n.valor, x, y0 - 26, 28, fb); txt(n.rotulo, x, y0 - 43, 11, f, ESC);
      if (n.antes) txt(n.antes, x, y0 - 58, 9.5, n.sobe == null ? f : fb, n.sobe == null ? ESC : n.sobe ? VERDE : VERM);
      if (i % 2 === 1 || i === d.numeros.length - 1) y -= ch + 6; });
    y -= 6; }
  if (d.meta && d.meta.meta > 0) { // barra da meta do mês
    cabe(60); const pct = Math.max(0, d.meta.vendido / d.meta.meta), bw = COL, bh = 12;
    txt(`Meta do mês: ${dinheiro(d.meta.meta)}`, M, y - 9, 11, f, ESC); dir(`${Math.round(pct * 100)}%`, DIR, y - 10, 14, fb); y -= 20;
    ret(M, y - bh, bw, bh, FUNDO); ret(M, y - bh, Math.min(1, pct) * bw, bh, pct >= 1 ? VERDE : AC); y -= bh + 24; }
  if (d.barras && d.barras.itens.some((b) => b.v > 0)) { // semanas do mês em barras
    secao(d.barras.titulo, 130); const its = d.barras.itens, mx = Math.max(...its.map((b) => b.v)) || 1, gh = 84, gap = 14, bw = Math.min(70, (COL - gap * (its.length - 1)) / its.length);
    its.forEach((b, i) => { const x = M + i * (bw + gap), h = Math.max(b.v > 0 ? 3 : 0, gh * b.v / mx); ret(x, y - 16 - gh, bw, h, AC); if (b.v > 0) txt(b.txt, x, y - 16 - gh + h + 4, 9.5, fb); pg.drawLine({ start: { x, y: y - 16 - gh }, end: { x: x + bw, y: y - 16 - gh }, thickness: 0.75, color: FIO }); txt(b.rot, x, y - 16 - gh - 13, 9.5, f, ESC); });
    y -= gh + 16 + 30; }
  if (d.desafioAnt) { secao("O desafio da semana passada", 50); cabe(44); txt(d.desafioAnt.cumpriu ? "Cumprido" : "Não foi dessa vez", M, y - 11, 14, fb, d.desafioAnt.cumpriu ? VERDE : ESC); y -= 22; linhas(`${d.desafioAnt.texto}. ${d.desafioAnt.detalhe}`); y -= 12; }
  if (d.fez?.length) { secao("O que você fez", 40); for (const x of d.fez.slice(0, 8)) item(x.texto, x.emp); y -= 12; }
  if (d.ficou?.length) { secao("Ficou para trás", 30); for (const x of d.ficou.slice(0, 5)) item(x); y -= 12; }
  if (d.funil?.length) { secao("Sua carteira por etapa", 60); const mx = Math.max(...d.funil.map((e) => e.n)) || 1;
    for (const e of d.funil) { cabe(22); txt(e.etapa, M, y - 10, 11); const x0 = M + 150, bw = (COL - 150 - 40) * e.n / mx; ret(x0, y - 12, Math.max(2, bw), 11, AC); txt(String(e.n), x0 + Math.max(2, bw) + 6, y - 10, 11, fb); y -= 21; }
    if (d.aberto) { y -= 4; linhas(`Em propostas abertas: ${dinheiro(d.aberto)}.`, 11, fb); } y -= 12; }
  if (d.dinheiro) { secao("Seu dinheiro no mês", 60); const dn = d.dinheiro, lin = (r: string, v: string, forte = false) => { cabe(20); txt(r, M, y - 10, 11, f, ESC); dir(v, DIR, y - 10, forte ? 14 : 11, fb); y -= 20; };
    if (dn.comissao != null) lin("Comissão", dinheiro(dn.comissao)); lin("Gastos de trabalho", dinheiro(dn.gastos)); if (dn.sobrou != null) { fio(y + 2); y -= 6; lin(dn.sobrou >= 0 ? "Sobrou" : "Faltou", dinheiro(Math.abs(dn.sobrou)), true); } y -= 12; }
  if (d.carteira?.length) { secao("Movimento da carteira", 30); for (const x of d.carteira) item(x); y -= 12; }
  if (d.proxima?.length) { secao("Semana que vem", 40); for (const dia of d.proxima) item(dia.itens.join("; "), dia.dia); y -= 12; }
  if (d.quentes?.length) { secao("Mais quentes", 30); for (const x of d.quentes.slice(0, 3)) item(x); y -= 12; }
  if (d.prioridades?.length) { secao("Prioridades do próximo mês", 30); for (const x of d.prioridades.slice(0, 3)) item(x); y -= 12; }
  if (d.desafio) { const ls = quebra(d.desafio, COL - 36, 14, fb), h = 34 + ls.length * 19 + 10; cabe(h + 10); ret(M, y - h, COL, h, FUNDO); ret(M, y - h, 4, h, AC);
    pg.drawText("DESAFIO DA SEMANA", { x: M + 18, y: y - 22, size: 9, font: fb, color: ESC, characterSpacing: 0.9 }); ls.forEach((l, k) => txt(l, M + 18, y - 42 - k * 19, 14, fb)); y -= h + 18; }
  if (d.conselho) { cabe(50); linhas(d.conselho, 11.5, fb); y -= 8; }
  const pgs = doc.getPages(); pgs.forEach((q: any, k: number) => { pg = q; fio(BASE + 20); txt("Babá de Vendas", M, BASE + 6, 9, f, ESC); dir(pgs.length > 1 ? `Página ${k + 1} de ${pgs.length}` : d.periodo, DIR, BASE + 6, 9, f, ESC); });
  doc.setTitle(paraPdf(`${d.titulo} - ${d.periodo}`));
  return await doc.save();
}

// ---------- ramo do vendedor: com o que ele trabalha define o vocabulário e o que a Babá oferece
export type Ramo = "construcao" | "seguranca" | "geral";
/** Lê a resposta de "você trabalha com o quê?". */
export function ramoDe(texto: string): Ramo {
  const t = norm(texto);
  if (/\b(seguranca|cftv|camera|cameras|alarme|alarmes|portaria|controle de acesso|portao|portoes|cerca eletrica|monitoramento|integrador|automacao|interfone|catraca|cancela|vigilancia|rastreamento|incendio)\b/.test(t)) return "seguranca";
  if (/\b(piso|pisos|revestimento|revestimentos|tinta|tintas|argamassa|cimento|esquadria|esquadrias|louca|loucas|metais|material de construcao|materiais de construcao|acabamento|acabamentos|construtora|construtoras|obra|obras|porcelanato|telha|telhas|vidro|vidros|marmore|granito|gesso|drywall|aco|vergalhao|concreto|tijolo|bloco|hidraulic|eletric|elevador|impermeabiliz)/.test(t)) return "construcao";
  return "geral";
}
export const RAMO_NOME: Record<Ramo, string> = { construcao: "construção", seguranca: "segurança e integração", geral: "vendas para empresas" };
/** Nomes das cinco etapas sugeridos para cada ramo (null = os nomes padrão). */
export const ETAPAS_RAMO: Record<Ramo, string[] | null> = { construcao: null, seguranca: ["Contato", "Visita técnica", "Proposta", "Negociação", "Fechado"], geral: ["Contato", "Conversa", "Proposta", "Negociação", "Fechado"] };
/** Frases fixas da Babá que falam em obra, trocadas para quem não vende para obra. Só frases inteiras dela: o que o vendedor escreveu não é tocado. */
const SEM_OBRA: [RegExp, string][] = [
  [/perguntar da próxima obra/g, "perguntar do próximo projeto"], [/perguntar se tem obra nova/g, "perguntar se tem projeto novo"],
  [/qual o nome desse cliente ou dessa obra/gi, "qual o nome desse cliente"], [/o nome da empresa ou da obra/g, "o nome da empresa"],
  [/passar na obra e pegar o contato/g, "passar no cliente e pegar o contato"], [/Passe na obra e pegue o contato/g, "Passe no cliente e pegue o contato"],
  [/Passe na obra, veja em que fase está e/g, "Passe no cliente, veja como estão as coisas e"], [/pergunte como está a obra/g, "pergunte como estão as coisas por lá"],
  [/como está o andamento da obra/g, "como estão as coisas por aí"], [/me conte em que fase está a obra/g, "me conte como foi"],
  [/ver a fase da obra e apresentar o produto/g, "ver o momento do cliente e apresentar a solução"], [/, dá para ver na placa da obra,/g, ","],
  [/Empresa ou obra:/g, "Empresa:"], [/Obra ou construtora:/g, "Empresa:"], [/De qual obra/g, "De qual cliente"], [/É essa obra mesmo/g, "É esse cliente mesmo"],
  [/por exemplo: pisos e revestimentos, tintas, esquadrias/g, "por exemplo: câmeras, controle de acesso, manutenção"],
];
export function falaDoRamo(texto: string, ramo: Ramo | null | undefined): string {
  if (!ramo || ramo === "construcao") return texto;
  let t = texto; for (const [de, para] of SEM_OBRA) t = t.replace(de, para); return t;
}
/** Contexto do ramo para os textos escritos pela inteligência (mensagem, roteiro, abertura). */
export function contextoRamo(ramo: Ramo | null | undefined): string {
  return ramo === "seguranca" ? " Ramo: segurança eletrônica e integração (câmeras, controle de acesso, portões, alarmes, manutenção). Os clientes são condomínios, empresas, indústrias e comércios; quem decide costuma ser o síndico, a administradora ou o gerente. Não fale em obra, construtora nem fase de obra."
    : ramo === "geral" ? " Ramo: vendas para empresas. Não fale em obra, construtora nem fase de obra, a não ser que os dados do cliente falem." : "";
}

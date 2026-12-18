// Integração Planejamento (Celso) + Autoavaliação (Daniel): contas puras, sem tela e sem banco (testáveis no Node).
// Contrato: aulas_senai/docs/INTEGRACAO.md. As coleções integ_* são SÓ LEITURA aqui (quem grava é o sistema de aulas).

export const emailChave = e => String(e || "").trim().toLowerCase();
// chave de uma capacidade: UC + tipo + número  ("BD-TECNICA-7"). Capacidade = tipo+número DENTRO da UC (por sigla).
export const chaveCap = (uc, c) => `${String(uc || "").toUpperCase()}-${String(c?.tipo || "").toUpperCase()}-${Number(c?.numero)}`;
export const chaveCrit = (uc, cr) => `${chaveCap(uc, cr?.capacidade)}-${Number(cr?.numero)}`;
const semHora = d => String(d || "").slice(0, 10);

// ---- pré-cadastro ----
// A API do Celso devolve UM plano por turma+UC; cada avaliação tem id (é a chave do pré-cadastro).
// Sem id (resposta antiga): turma (id daqui) + UC + semestre + data de aplicação + nome.
export const turmaChave = t => String(t || "").normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "");   // o Celso ignora maiúsculas, hífens e espaços
export const idDoc = t => String(t).replace(/[\/\s]+/g, "_").slice(0, 150);
const sem = t => String(t || "").normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const semestreChave = s => { const m = /(\d)\D+(\d{4})/.exec(s || ""); return m ? `${m[2]}-${m[1]}` : sem(s) || "sem-semestre"; };
export const chavePre = ({ turmaId, ucSigla, semestre, dataAplicacao, nome }) =>
  [turmaId, String(ucSigla).toUpperCase(), semestreChave(semestre), semHora(dataAplicacao) || "sem-data", sem(nome).slice(0, 40) || "avaliacao"].join("__");
// "1-7", "Aulas 1 a 14", "1, 3 e 5" -> Set de números de aula
export function numerosDeAulas(texto) {
  const r = new Set(), t = String(texto ?? "");
  for (const m of t.matchAll(/(\d+)\s*(?:-|–|a|até|ate)\s*(\d+)/gi)) { const x = +m[1], y = +m[2]; if (y >= x && y - x < 400) for (let i = x; i <= y; i++) r.add(i); }
  for (const m of t.replace(/(\d+)\s*(?:-|–|a|até|ate)\s*(\d+)/gi, " ").matchAll(/\d+/g)) r.add(+m[0]);
  return r;
}
// A UC vem do Celso com sufixo ("PBE-2"): o catálogo usa a sigla base ("PBE").
// O Daniel tem UMA sigla por matéria; o sufixo (PBE-1, PBE-2) é o ANO e só existe no Celso. Quem valida é a turma:
// "DETS-I-2A-27CTS" é 2º ano, então só aceita -2. Sem sufixo ou sem ano na turma não há o que validar.
export const anoDaTurma = nome => +((String(nome || "").toUpperCase().match(/(?:^|[^0-9A-Z])(\d)[A-Z](?=[^0-9A-Z]|$)/) || [])[1] || 0) || 0;
export const sufixoUc = c => +((String(c || "").match(/-(\d+)$/) || [])[1] || 0) || 0;
export const ucCombinaComTurma = (codigo, turmaNome) => { const x = sufixoUc(codigo), a = anoDaTurma(turmaNome); return !x || !a || x === a; };
export const ucBase = s => String(s || "").toUpperCase().replace(/-\d+$/, "");
// Texto livre do Celso: "11. Estabelecer envio…; \n\n2. Demonstrar Pensamento Analítico.", ou sem número e várias na mesma linha.
// Os números se repetem entre técnicas e socioemocionais ("4." é as duas), então o NOME manda: a capacidade do catálogo do Daniel
// entra quando o começo do nome dela aparece no texto. O que não casar fica sem vínculo (nada é inventado).
const chaveTxt = s => String(s || "").normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
export function capacidadesDoTexto(texto, ucSigla, catalogo) {
  const t = chaveTxt(texto);
  return capacidadesDaUC(catalogo, ucBase(ucSigla)).filter(c => {
    const n = chaveTxt(String(c.nome || "").replace(/^\d+[.)]?\s*/, "").replace(/^demonstrar\s+/i, ""));
    return n.length >= 8 && t.includes(n.slice(0, 28));
  }).map(c => ({ tipo: c.tipo, numero: c.numero }));
}
const uniCaps = (encontros, uc, catalogo) => {
  const mapa = new Map();
  for (const e of encontros) if (e.status !== "cancelada") for (const x of capacidadesDoTexto(e.capacidades, uc, catalogo)) mapa.set(chaveCap(uc, x), x);
  return [...mapa.values()].sort((x, y) => x.tipo.localeCompare(y.tipo) || x.numero - y.numero);
};
// capacidade da prova = união das capacidades dos encontros (não cancelados) cujas aulas cruzam com aulas_relacionadas.
export function capacidadesDaAvaliacao(resp, av, ucSigla, catalogo) {
  const alvo = numerosDeAulas(av.aulas_relacionadas ?? av.aulasRelacionadas);
  if (!alvo.size) return [];
  return uniCaps((resp.encontros || []).filter(e => [...numerosDeAulas(e.aulas)].some(n => alvo.has(n))), ucSigla, catalogo);
}
// O Celso pode mandar avaliacoes[] vazio: a somativa aparece escrita em instrumentos/estrategias ("Atividade Prática (Somativa 1)").
// Aí cada encontro assim vira uma avaliação (nome "Somativa N", data do encontro). As capacidades são as dos encontros desde a somativa anterior.
export function avaliacoesDosEncontros(resp) {
  const enc = (resp?.encontros || []).filter(e => /^\d{4}-\d{2}-\d{2}/.test(e.data || "")).sort((x, y) => Number(x.ordem) - Number(y.ordem));
  const r = [], vistos = new Set(); let desde = 0;
  enc.forEach((e, i) => {
    const m = /somativa\s*(\d+)?/i.exec(`${e.instrumentos || ""} ${e.estrategias || ""}`);
    if (!m || e.status === "cancelada") return;
    const chave = m[1] ? `som${m[1]}` : `ord${e.ordem}`;
    if (vistos.has(chave)) return; vistos.add(chave);
    r.push({ id: `${resp?.plano?.id || "plano"}-${chave}`, nome: `Somativa${m[1] ? " " + m[1] : ""}`, tipo: "somativa", data_aplicacao: e.data, derivada: true, aulas_relacionadas: "", _encontros: enc.slice(desde, i + 1) });
    desde = i + 1;
  });
  return r;
}
export function preCadastrosDaResposta(resp, { turma, ucSigla, ucNome = "", catalogo }) {
  const uc = ucBase(ucSigla), semestre = resp?.contexto?.semestre || "";
  const explicitas = (resp?.avaliacoes || []).filter(av => ["somativa", "formativa"].includes(String(av.tipo || "").toLowerCase()) && av.nome);
  return (explicitas.length ? explicitas : avaliacoesDosEncontros(resp)).map(av => {
    const base = { turmaId: turma.id, ucSigla: uc, semestre, nome: av.nome, dataAplicacao: semHora(av.data_aplicacao) };
    return { avaliacaoId: idDoc(av.id ? `celso_${av.id}` : chavePre(base)), avaliacaoIdCelso: av.id || null, ...base, ucCelso: String(ucSigla).toUpperCase(), ucNome, turmaNome: turma.nome || "", tipo: String(av.tipo).toLowerCase(), aulasRelacionadas: String(av.aulas_relacionadas ?? ""),
      derivadaDosEncontros: av.derivada === true, observacoes: av.observacoes || "", linkAvaliacao: av.link_avaliacao || "", linkAutoavaliacao: av.link_autoavaliacao || "", planoId: resp?.plano?.id || null,
      capacidades: av._encontros ? uniCaps(av._encontros, uc, catalogo) : capacidadesDaAvaliacao(resp, av, uc, catalogo) };
  });
}
// O que fazer com um pré-cadastro que o Celso mandou de novo, dado o que já existe aqui.
// Nunca sobrescreve o que o professor editou, confirmou ou descartou.
export function decidirPreCadastro(novo, atual) {
  if (!atual) return { acao: "criar" };
  if (atual.status !== "pre-cadastrada" || atual.editadoPeloProfessor) return { acao: "manter" };
  const campos = ["nome", "tipo", "dataAplicacao", "semestre", "capacidades", "linkAvaliacao", "linkAutoavaliacao"];
  const mudou = campos.filter(k => JSON.stringify(atual[k] ?? "") !== JSON.stringify(novo[k] ?? ""));
  return mudou.length ? { acao: "atualizar", campos: mudou } : { acao: "manter" };
}

// ---- catálogo do Daniel (capacidades e critérios) ----
// catalogo: { capacidades: [{uc,tipo,numero,nome,ativo}], criterios: [{uc,capacidade:{tipo,numero},numero,texto,ativo,atualizadoEm}] }
export function capacidadesDaUC(catalogo, uc) {
  return (catalogo?.capacidades || []).filter(c => String(c.uc).toUpperCase() === String(uc).toUpperCase())
    .sort((a, b) => String(a.tipo).localeCompare(String(b.tipo)) || a.numero - b.numero);
}
export function criteriosDasCapacidades(catalogo, uc, caps, { incluirInativos = false } = {}) {
  const ks = new Set((caps || []).map(c => chaveCap(uc, c)));
  return (catalogo?.criterios || []).filter(cr => String(cr.uc).toUpperCase() === String(uc).toUpperCase() && ks.has(chaveCap(uc, cr.capacidade)) && (incluirInativos || cr.ativo !== false))
    .sort((a, b) => a.capacidade.numero - b.capacidade.numero || a.numero - b.numero);
}
// Foto do que a prova cobria no dia em que foi confirmada: critério desativado depois NÃO some da prova já feita.
export function fotoDoCatalogo(catalogo, uc, caps, agora = new Date().toISOString()) {
  const capsFoto = (caps || []).map(c => {
    const o = capacidadesDaUC(catalogo, uc).find(x => chaveCap(uc, x) === chaveCap(uc, c));
    return { tipo: String(c.tipo).toUpperCase(), numero: Number(c.numero), nome: o?.nome || "" };
  });
  const crits = criteriosDasCapacidades(catalogo, uc, caps).map(cr => ({ capacidade: { tipo: String(cr.capacidade.tipo).toUpperCase(), numero: Number(cr.capacidade.numero) }, numero: Number(cr.numero), texto: cr.texto || "" }));
  return { capacidades: capsFoto, criterios: crits, fotoEm: agora };
}
// Mudança de critério desde a foto (só informa, nunca altera a foto)
export function criteriosMudaram(catalogo, uc, foto) {
  const atuais = new Map(criteriosDasCapacidades(catalogo, uc, foto?.capacidades || [], { incluirInativos: true }).map(c => [chaveCrit(uc, c), c]));
  const sumiram = [], mudaram = [];
  for (const f of foto?.criterios || []) {
    const a = atuais.get(chaveCrit(uc, f));
    if (!a || a.ativo === false) sumiram.push(f); else if ((a.texto || "") !== (f.texto || "")) mudaram.push(f);
  }
  return { sumiram, mudaram };
}

// ---- autoavaliação (alerta) ----
// status do aluno (integ_autoavaliacaoStatus/{email}):
//   { email, respondidas: { "BD-TECNICA-7": "2026-12-01T10:00:00Z", ... }, naoConsigo: { "BD-TECNICA-8": 2 }, atualizadoEm }
//   (só entram em "respondidas" as capacidades RESPONDIDAS; naoConsigo = quantas vezes marcou "não consigo")
// Resultado por aluno: ok | falta | liberado, com a lista do que falta e de onde ele disse NAO_CONSIGO (atenção, sem nota).
// confiavel = sincronização ok E catálogo da UC presente. Sem o doc do aluno e sem isso é "semdado" (troca de siglas, sync falha): nunca vira alerta.
export const sincConfiavel = (sync, catalogo, uc) => sync?.ok === true && !!uc && capacidadesDaUC(catalogo, ucBase(uc)).length > 0;
export function situacaoDoAluno({ prova, status, liberacao, confiavel = true }) {
  if (!status && !confiavel) return { estado: "semdado", faltam: [], tarde: [], pendente: [], naoConsigo: [], liberacao: liberacao || null };
  const uc = prova?.integ?.ucSigla, caps = prova?.integ?.capacidades || [];
  const chaves = prova?.integ?.chavesCap || caps.map(c => chaveCap(uc, c));
  const resp = status?.respondidas || {};
  const antes = prova?.integ?.dataProva || prova?.dataProva || null;
  const faltam = [], tarde = [];
  for (const k of chaves) {
    const quando = resp[k];
    if (!quando) faltam.push(k);
    else if (antes && semHora(quando) > semHora(antes)) tarde.push(k);   // respondeu DEPOIS da data da prova: não vale
  }
  const naoConsigo = chaves.filter(k => Number(status?.naoConsigo?.[k] || 0) > 0);
  const pendente = [...faltam, ...tarde];
  const estado = !pendente.length ? "ok" : liberacao ? "liberado" : "falta";
  return { estado, faltam, tarde, pendente, naoConsigo, liberacao: liberacao || null };
}
export function situacaoDaTurma({ prova, emails, statusPorEmail, liberacoesPorEmail, confiavel = true }) {
  return (emails || []).map(emailRaw => {
    const email = emailChave(emailRaw);
    return { email, ...situacaoDoAluno({ prova, status: statusPorEmail?.[email], liberacao: liberacoesPorEmail?.[email], confiavel }) };
  });
}
// a autoavaliação do Daniel só cobre capacidades TÉCNICAS: as socioemocionais não entram na exigência
export const chavesExigidas = (uc, caps) => (caps || []).filter(c => String(c.tipo).toUpperCase() === "TECNICA").map(c => chaveCap(uc, c));
export const exigeAutoavaliacao = prova => prova?.integ?.exigeAutoavaliacao === true && (prova?.integ?.chavesCap || []).length > 0;
// "BD-TECNICA-7" -> "Técnica 7"
export const rotuloCap = k => { const [, tipo, n] = String(k).split("-"); return `${tipo === "TECNICA" ? "Técnica" : tipo === "SOCIOEMOCIONAL" ? "Socioemocional" : tipo} ${n}`; };

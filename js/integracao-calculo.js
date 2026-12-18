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
// texto livre do Celso ("11. Utilizar funções…"): a numeração NÃO é garantida. Só vira capacidade quando o número existe no catálogo
// do Daniel E o nome da linha bate com o dele (mesma regra do sistema de aulas).
const chaveTxt = s => String(s || "").normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const nomeBate = (linha, nome) => { const a = chaveTxt(linha), b = chaveTxt(nome); return b.length >= 4 && a.length >= 4 && (a.includes(b.slice(0, 24)) || b.includes(a.slice(0, 24))); };
export function capacidadesDoTexto(texto, ucSigla, catalogo) {
  const ok = [];
  for (const l of String(texto || "").split(/\r?\n/)) {
    const m = /^\s*[•\-–*]?\s*(\d{1,2})\s*[.)\-–]?\s*(.*)$/.exec(l); if (!m) continue;
    const cap = capacidadesDaUC(catalogo, ucSigla).find(x => x.tipo === "TECNICA" && x.numero === Number(m[1]));
    if (cap && nomeBate(m[2], cap.nome) && !ok.some(x => x.numero === cap.numero)) ok.push({ tipo: "TECNICA", numero: cap.numero });
  }
  return ok;
}
// capacidade da prova = união das capacidades dos encontros cujas aulas cruzam com aulas_relacionadas (encontro cancelado não conta).
export function capacidadesDaAvaliacao(resp, av, ucSigla, catalogo) {
  const alvo = numerosDeAulas(av.aulas_relacionadas ?? av.aulasRelacionadas);
  if (!alvo.size) return [];
  const mapa = new Map();
  for (const e of resp.encontros || []) {
    if (e.status === "cancelada" || ![...numerosDeAulas(e.aulas)].some(n => alvo.has(n))) continue;
    for (const x of capacidadesDoTexto(e.capacidades, ucSigla, catalogo)) mapa.set(x.numero, x);
  }
  return [...mapa.values()].sort((x, y) => x.numero - y.numero);
}
export function preCadastrosDaResposta(resp, { turma, ucSigla, catalogo }) {
  const uc = String(ucSigla).toUpperCase(), semestre = resp?.contexto?.semestre || "";
  return (resp?.avaliacoes || []).filter(av => ["somativa", "formativa"].includes(String(av.tipo || "").toLowerCase()) && av.nome).map(av => {
    const base = { turmaId: turma.id, ucSigla: uc, semestre, nome: av.nome, dataAplicacao: semHora(av.data_aplicacao) };
    return { avaliacaoId: idDoc(av.id ? `celso_${av.id}` : chavePre(base)), avaliacaoIdCelso: av.id || null, ...base, turmaNome: turma.nome || "", tipo: String(av.tipo).toLowerCase(), aulasRelacionadas: String(av.aulas_relacionadas ?? ""),
      observacoes: av.observacoes || "", linkAvaliacao: av.link_avaliacao || "", linkAutoavaliacao: av.link_autoavaliacao || "", planoId: resp?.plano?.id || null,
      capacidades: capacidadesDaAvaliacao(resp, av, uc, catalogo) };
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
export function situacaoDoAluno({ prova, status, liberacao }) {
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
export function situacaoDaTurma({ prova, emails, statusPorEmail, liberacoesPorEmail }) {
  return (emails || []).map(emailRaw => {
    const email = emailChave(emailRaw);
    return { email, ...situacaoDoAluno({ prova, status: statusPorEmail?.[email], liberacao: liberacoesPorEmail?.[email] }) };
  });
}
export const exigeAutoavaliacao = prova => prova?.integ?.exigeAutoavaliacao === true && (prova?.integ?.capacidades || []).length > 0;
// "BD-TECNICA-7" -> "Técnica 7"
export const rotuloCap = k => { const [, tipo, n] = String(k).split("-"); return `${tipo === "TECNICA" ? "Técnica" : tipo === "SOCIOEMOCIONAL" ? "Socioemocional" : tipo} ${n}`; };

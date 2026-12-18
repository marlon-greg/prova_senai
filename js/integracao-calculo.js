// Integração Planejamento (Celso) + Autoavaliação (Daniel): contas puras, sem tela e sem banco (testáveis no Node).
// Contrato: aulas_senai/docs/INTEGRACAO.md. As coleções integ_* são SÓ LEITURA aqui (quem grava é o sistema de aulas).

export const emailChave = e => String(e || "").trim().toLowerCase();
// chave de uma capacidade: UC + tipo + número  ("BD-TECNICA-7"). Capacidade = tipo+número DENTRO da UC (por sigla).
export const chaveCap = (uc, c) => `${String(uc || "").toUpperCase()}-${String(c?.tipo || "").toUpperCase()}-${Number(c?.numero)}`;
export const chaveCrit = (uc, cr) => `${chaveCap(uc, cr?.capacidade)}-${Number(cr?.numero)}`;
const semHora = d => String(d || "").slice(0, 10);

// ---- pré-cadastro ----
// Cada avaliação do plano do Celso vira um pré-cadastro, com o id da avaliação como chave (idempotente).
export function preCadastrosDosPlanos(planos) {
  const r = [];
  for (const pl of planos || []) {
    for (const av of pl.avaliacoes || []) {
      if (!av?.id || !["somativa", "formativa"].includes(String(av.tipo || "").toLowerCase())) continue;
      r.push({
        avaliacaoId: String(av.id), planoId: pl.id || null, turmaIntegId: pl.turmaId, ucSigla: String(pl.ucSigla || "").toUpperCase(), semestre: pl.semestre || null,
        nome: av.nome || "Avaliação", tipo: String(av.tipo).toLowerCase(), dataAplicacao: semHora(av.dataAplicacao),
        aulasRelacionadas: av.aulasRelacionadas || [], capacidades: capacidadesDaAvaliacao(pl, av)
      });
    }
  }
  return r;
}
// capacidades que a avaliação cobre = as dos encontros ligados a ela (aulasRelacionadas = ordem dos encontros)
export function capacidadesDaAvaliacao(plano, av) {
  const ordens = new Set((av.aulasRelacionadas || []).map(Number));
  const mapa = new Map();
  for (const e of plano.encontros || []) {
    if (!ordens.has(Number(e.ordem))) continue;
    for (const c of e.capacidades || []) if (c && typeof c === "object" && c.tipo && c.numero != null) mapa.set(chaveCap(plano.ucSigla, c), { tipo: String(c.tipo).toUpperCase(), numero: Number(c.numero) });
  }
  return [...mapa.values()];
}
// O que fazer com um pré-cadastro que o Celso mandou de novo, dado o que já existe aqui.
// Nunca sobrescreve o que o professor editou, confirmou ou descartou.
export function decidirPreCadastro(novo, atual) {
  if (!atual) return { acao: "criar" };
  if (atual.status !== "pre-cadastrada" || atual.editadoPeloProfessor) return { acao: "manter" };
  const campos = ["nome", "tipo", "dataAplicacao", "turmaIntegId", "ucSigla"];
  const mudou = campos.filter(k => (atual[k] ?? "") !== (novo[k] ?? ""));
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

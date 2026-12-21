// CAMADA FINA da integração (Planejamento do Celso + Autoavaliação do Daniel).
// As telas só falam com este arquivo. Hoje a fonte é: integ_* no Firestore (gravadas pelo sistema de aulas) ou, com
// ?integdemo=1, dados fictícios. Para trocar a fonte depois, basta mexer AQUI.
// REGRAS: nunca chama Celso/Daniel (as chaves ficam só na função do sistema de aulas), nunca grava em integ_*,
// nunca trata autoavaliação como nota.
import { db } from "./common.js?v=20261209a";
import { collection, doc, getDoc, getDocs, setDoc, updateDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { dadosDemo } from "./integracao-demo.js?v=20261221a";
import { PLANO_CURSO } from "./plano-curso.js?v=20261113a";
import { buscarPlano, meusPlanos } from "./planejamento-api.js?v=20261221a";
import { sincronizarTurmas } from "./turmas-celso.js";
import { preCadastrosDaResposta, decidirPreCadastro, emailChave, turmaChave, ucBase, sincConfiavel, ucCombinaComTurma } from "./integracao-calculo.js?v=20261221a";
export * from "./integracao-calculo.js?v=20261221a";

export const modoDemo = () => { try { return new URLSearchParams(location.search).get("integdemo") === "1" || localStorage.getItem("integdemo") === "1"; } catch { return false; } };
let cache = null;

// Só o catálogo do Daniel e o estado da sincronização vêm do Firestore (integ_catalogoDaniel, integ_sync).
// Planos/avaliações NÃO: o Celso responde por professor logado (ver buscarPlanejamento).
// { fonte: "firestore"|"demo"|"vazio", catalogo:{capacidades,criterios}, sync, erro }
export async function carregar(forcar = false) {
  if (cache && !forcar) return cache;
  if (modoDemo()) { const d = dadosDemo(); return (cache = { fonte: "demo", catalogo: d.catalogo, sync: d.sync }); }
  try {
    const cat = (await getDocs(collection(db, "integ_catalogoDaniel"))).docs.map(d => ({ id: d.id, ...d.data() }));
    const sync = await getDoc(doc(db, "integ_sync", "ultimo")).catch(() => null);
    return (cache = { fonte: cat.length ? "firestore" : "vazio", catalogo: normalizarCatalogo(cat), sync: sync?.exists?.() ? sync.data() : null });
  } catch (e) { return (cache = { fonte: "vazio", catalogo: { capacidades: [], criterios: [] }, sync: null, erro: e }); }
}
// integ_catalogoDaniel: um documento por item (kind), como o sistema de aulas grava; aceita também um documento por UC com listas
export function normalizarCatalogo(docs) {
  const capacidades = [], criterios = [];
  const tipo = t => String(t || "").toUpperCase();
  for (const d of docs || []) {
    const uc = String(d.uc || d.ucSigla || d.sigla || (d.kind ? "" : d.id) || "").toUpperCase();
    if (d.kind === "capacidade") capacidades.push({ uc, tipo: tipo(d.tipo), numero: Number(d.numero), nome: d.descricao || d.nome || "", ativo: d.ativo !== false });
    else if (d.kind === "criterio") criterios.push({ uc, capacidade: { tipo: tipo(d.tipo || d.capacidade?.tipo), numero: Number(d.capacidade?.numero ?? d.capacidade) }, numero: Number(d.numero), texto: d.texto || "", explicacao: d.explicacao || "", ativo: d.ativo !== false });
    else {   // formato atual: um documento por UC (integ_catalogoDaniel/{SIGLA}); o texto da capacidade é a descricao
      for (const c of d.capacidades || []) capacidades.push({ uc, ...c, tipo: tipo(c.tipo), nome: c.descricao || c.nome || "", ativo: c.ativo !== false });
      for (const c of d.criterios || []) criterios.push({ uc, ...c });
    }
  }
  return { capacidades, criterios };
}
// Turmas x UCs do professor no Planejamento (uma chamada), ligadas às turmas daqui pelo nome (sem maiúsculas, hífens e espaços).
// → [{ turma (daqui)|null, turmaCelso, ucSigla, ucNome, semestre, papel }]
export async function meusPlanejamentos(turmasLocais) {
  const demo = modoDemo(), itens = demo ? dadosDemo().meusCelso() : await meusPlanos();
  if (!demo && await sincronizarTurmas(itens).catch(e => (console.warn("turmas do Celso:", e), 0))) {   // turma nova do Celso: entra na lista para a ligação por nome
    const todas = (await getDocs(collection(db, "turmas")).catch(() => null))?.docs.map(d => ({ id: d.id, ...d.data() })) || [];
    turmasLocais = [...turmasLocais, ...todas.filter(t => !turmasLocais.some(x => x.id === t.id) && t.planejamento?.turmaId)];
  }
  //   // registra as turmas do Celso (criadas/marcadas) para o sistema todo
  return itens.map(i => ({ turma: turmasLocais.find(t => turmaChave(t.nome) === turmaChave(i.turma)) || null, turmaCelso: i.turma, ucSigla: String(i.uc).toUpperCase(), ucNome: i.uc_nome || "", semestre: i.semestre || "", papel: i.papel || "", incompativel: !ucCombinaComTurma(i.uc, i.turma) }));
}
// UCs conhecidas (siglas) = as do catálogo do Daniel + as do plano de curso daqui
export const siglasDeUC = integ => [...new Set([...(integ.catalogo.capacidades || []).map(c => c.uc), ...PLANO_CURSO.unidades.map(u => u.id.toUpperCase())])].filter(Boolean).sort();
// sigla do Celso (com sufixo) -> unidade do plano de curso daqui (mesma tabela do sistema de aulas)
const UC_BASE = { bd: ["BD"], so: ["SO", "SOP"], back: ["PBE"], front: ["PFE"], mobile: ["PPDM", "MOB"], iot: ["IOT"], redes: ["ARI"], marc: ["LIMA"], req: ["LER"], lpa: ["LOPAL"], teste: ["TSOF"], proj: ["PRO"] };
export const nomeUC = (integ, sigla, ucNome = "") => {
  const b = ucBase(sigla), id = Object.keys(UC_BASE).find(k => UC_BASE[k].includes(b)) || String(b).toLowerCase();
  return PLANO_CURSO.unidades.find(u => u.id === id)?.nome || ucNome || sigla;
};

// ---------- Planejamento do Celso (por professor logado) ----------
// Para cada turma x UC pedida: busca o plano (ID token do Google da pessoa), tira as avaliações e grava os pré-cadastros.
// 404 = sem plano ou sem acesso (normal). Erro de rede/login para na hora. Nunca cria prova.
export async function buscarPlanejamento(integ, pares, aoAndar = () => {}) {
  const r = { criadas: 0, atualizadas: 0, semPlano: [], total: pares.length };
  const atuais = new Map((await listarPre()).map(p => [p.id, p]));
  let n = 0;
  for (const { turma, ucSigla, ucNome, semestre } of pares) {
    if (!ucCombinaComTurma(ucSigla, turma.nome)) { r.semPlano.push(`${turma.nome} · ${ucSigla} (ano da matéria ≠ ano da turma)`); continue; }
    aoAndar(++n, pares.length, turma.nome, ucSigla);
    let resp;
    if (modoDemo()) resp = dadosDemo().respostaCelso(ucSigla);
    else { const x = await buscarPlano({ turma: turma.nome, uc: ucSigla, semestre: semestre || "" }); if (x.vazio) { r.semPlano.push(`${turma.nome} · ${ucSigla}`); continue; } resp = x.plano; }
    if (!resp) { r.semPlano.push(`${turma.nome} · ${ucSigla}`); continue; }
    for (const nova of preCadastrosDaResposta(resp, { turma, ucSigla, ucNome, catalogo: integ.catalogo })) {
      const a = atuais.get(nova.avaliacaoId), d = decidirPreCadastro(nova, a);
      if (d.acao === "criar") { await setDoc(doc(db, "provasPre", nova.avaliacaoId), { ...nova, status: "pre-cadastrada", editadoPeloProfessor: false, criadoEm: serverTimestamp() }); r.criadas++; }
      else if (d.acao === "atualizar") { await updateDoc(doc(db, "provasPre", nova.avaliacaoId), { ...Object.fromEntries(d.campos.map(k => [k, nova[k]])), atualizadoEm: serverTimestamp() }); r.atualizadas++; }
    }
  }
  return r;
}

// ---------- pré-cadastro de provas (coleção NOSSA: provasPre/{avaliacaoId}) ----------
// Nunca vira prova sozinha; o professor confirma, edita ou descarta. Idempotente: a chave é o id da avaliação do Celso.
export async function listarPre() { return (await getDocs(collection(db, "provasPre"))).docs.map(d => ({ id: d.id, ...d.data() })); }
export const editarPre = (id, campos) => updateDoc(doc(db, "provasPre", id), { ...campos, editadoPeloProfessor: true, atualizadoEm: serverTimestamp() });
export const descartarPre = (id, por) => updateDoc(doc(db, "provasPre", id), { status: "descartada", descartadaPor: por, descartadaEm: serverTimestamp() });
export const reabrirPre = id => updateDoc(doc(db, "provasPre", id), { status: "pre-cadastrada" });
export const confirmarPre = (id, provaId, por) => updateDoc(doc(db, "provasPre", id), { status: "confirmada", provaId, confirmadaPor: por, confirmadaEm: serverTimestamp() });

// ---------- autoavaliação ----------
export async function statusDosAlunos(emails) {
  if (modoDemo()) return dadosDemo().status;
  const r = {};
  await Promise.all([...new Set((emails || []).map(emailChave))].map(async e => { try { const s = await getDoc(doc(db, "integ_autoavaliacaoStatus", e)); if (s.exists()) r[e] = s.data(); } catch { /* sem permissão ou sem dado = sem resposta */ } }));
  return r;
}
export async function meuStatus(email) { return (await statusDosAlunos([email]))[emailChave(email)] || null; }
// liberação auditável: provas/{provaId}/liberacoesAuto/{email}  (só nasce; motivo obrigatório; quem e quando)
export async function liberacoesDaProva(provaId) {
  try { const s = await getDocs(collection(db, "provas", provaId, "liberacoesAuto")); return Object.fromEntries(s.docs.map(d => [d.id, d.data()])); } catch { return {}; }
}
export async function minhaLiberacao(provaId, email) {
  try { const s = await getDoc(doc(db, "provas", provaId, "liberacoesAuto", emailChave(email))); return s.exists() ? s.data() : null; } catch { return null; }
}
export async function liberarSemAutoavaliacao(provaId, email, motivo, por) {
  const m = String(motivo || "").trim();
  if (m.length < 5) throw new Error("Escreva o motivo da liberação (pelo menos 5 letras).");
  await setDoc(doc(db, "provas", provaId, "liberacoesAuto", emailChave(email)), { email: emailChave(email), motivo: m, por: emailChave(por), em: serverTimestamp() });
}
// O aluno só lê o catálogo da UC da prova e o estado da sincronização (para saber se há dado confiável)
export async function dadoConfiavel(ucSigla) {
  if (modoDemo()) { const d = dadosDemo(); return sincConfiavel(d.sync, d.catalogo, ucSigla); }
  try {
    const [s, c] = await Promise.all([getDoc(doc(db, "integ_sync", "ultimo")), getDoc(doc(db, "integ_catalogoDaniel", ucBase(ucSigla)))]);
    return s.exists() && s.data().ok === true && c.exists();
  } catch { return false; }
}

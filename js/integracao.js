// CAMADA FINA da integração (Planejamento do Celso + Autoavaliação do Daniel).
// As telas só falam com este arquivo. Hoje a fonte é: integ_* no Firestore (gravadas pelo sistema de aulas) ou, com
// ?integdemo=1, dados fictícios. Para trocar a fonte depois, basta mexer AQUI.
// REGRAS: nunca chama Celso/Daniel (as chaves ficam só na função do sistema de aulas), nunca grava em integ_*,
// nunca trata autoavaliação como nota.
import { db } from "./common.js?v=20261209a";
import { collection, doc, getDoc, getDocs, setDoc, updateDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { dadosDemo } from "./integracao-demo.js?v=20261218a";
import { preCadastrosDosPlanos, decidirPreCadastro, emailChave } from "./integracao-calculo.js?v=20261218a";
export * from "./integracao-calculo.js?v=20261218a";

export const modoDemo = () => { try { return new URLSearchParams(location.search).get("integdemo") === "1" || localStorage.getItem("integdemo") === "1"; } catch { return false; } };
let cache = null;

// { fonte: "firestore"|"demo"|"vazio", turmas, ucs, turmaUcs, planos, catalogo:{capacidades,criterios}, sync, erro }
export async function carregar(forcar = false) {
  if (cache && !forcar) return cache;
  if (modoDemo()) { const d = dadosDemo(); return (cache = { fonte: "demo", ...d, turmaUcs: [] }); }
  try {
    const ler = async n => (await getDocs(collection(db, n))).docs.map(d => ({ id: d.id, ...d.data() }));
    const [turmas, ucs, turmaUcs, planos, cat, sync] = await Promise.all([ler("integ_turmas"), ler("integ_ucs"), ler("integ_turmaUcs"), ler("integ_planos"), ler("integ_catalogoDaniel"), getDoc(doc(db, "integ_sync", "ultimo")).catch(() => null)]);
    if (!turmas.length && !planos.length) return (cache = { fonte: "vazio", turmas, ucs, turmaUcs, planos, catalogo: { capacidades: [], criterios: [] }, sync: null });
    return (cache = { fonte: "firestore", turmas, ucs, turmaUcs, planos, catalogo: normalizarCatalogo(cat), sync: sync?.exists?.() ? sync.data() : null });
  } catch (e) { return (cache = { fonte: "vazio", turmas: [], ucs: [], turmaUcs: [], planos: [], catalogo: { capacidades: [], criterios: [] }, sync: null, erro: e }); }
}
// integ_catalogoDaniel: um documento por UC ({ uc|sigla, capacidades:[…], criterios:[…] }) ou um por item; aceita os dois formatos
export function normalizarCatalogo(docs) {
  const capacidades = [], criterios = [];
  const tipo = t => String(t || "").toUpperCase();
  for (const d of docs || []) {
    const uc = String(d.uc || d.ucSigla || d.sigla || (d.kind ? "" : d.id) || "").toUpperCase();
    // formato do sistema de aulas: um documento por item (kind), capacidade do critério = número
    if (d.kind === "capacidade") capacidades.push({ uc, tipo: tipo(d.tipo), numero: Number(d.numero), nome: d.descricao || d.nome || "", ativo: d.ativo !== false });
    else if (d.kind === "criterio") criterios.push({ uc, capacidade: { tipo: tipo(d.tipo || d.capacidade?.tipo), numero: Number(d.capacidade?.numero ?? d.capacidade) }, numero: Number(d.numero), texto: d.texto || "", explicacao: d.explicacao || "", ativo: d.ativo !== false });
    else {   // formato antigo: um documento por UC com listas
      for (const c of d.capacidades || []) capacidades.push({ uc, ...c, nome: c.nome || c.descricao || "" });
      for (const c of d.criterios || []) criterios.push({ uc, ...c });
    }
  }
  return { capacidades, criterios };
}
export const turmaPorId = (integ, id) => integ.turmas.find(t => t.id === id) || null;
export const nomeUC = (integ, sigla) => integ.ucs.find(u => String(u.sigla).toUpperCase() === String(sigla).toUpperCase())?.nome || sigla;

// ---------- pré-cadastro de provas (coleção NOSSA: provasPre/{avaliacaoId}) ----------
// Nunca vira prova sozinha; o professor confirma, edita ou descarta. Idempotente: a chave é o id da avaliação do Celso.
export async function listarPre() { return (await getDocs(collection(db, "provasPre"))).docs.map(d => ({ id: d.id, ...d.data() })); }
export async function sincronizarPre(integ) {
  const atuais = new Map((await listarPre()).map(p => [p.id, p]));
  let criadas = 0, atualizadas = 0;
  for (const n of preCadastrosDosPlanos(integ.planos.filter(p => p.ativo !== false))) {
    const a = atuais.get(n.avaliacaoId), d = decidirPreCadastro(n, a);
    if (d.acao === "criar") { await setDoc(doc(db, "provasPre", n.avaliacaoId), { ...n, status: "pre-cadastrada", editadoPeloProfessor: false, criadoEm: serverTimestamp() }); criadas++; }
    else if (d.acao === "atualizar") { await updateDoc(doc(db, "provasPre", n.avaliacaoId), Object.fromEntries([...d.campos.map(k => [k, n[k]]), ["capacidades", n.capacidades], ["atualizadoEm", serverTimestamp()]])); atualizadas++; }
  }
  return { criadas, atualizadas };
}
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

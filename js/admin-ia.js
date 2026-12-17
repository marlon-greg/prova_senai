// Painel do professor: correção das dissertativas por IA. (Separado do admin.js.)
import { db, esc, $, toast, dataBR, confirmar, traduzirErro } from "./common.js?v=20261209a";
import { MODELOS_IA, MODELO_PADRAO, lerConfigIA, salvarConfigIA, apagarConfigIA, finalChave, testarChave, corrigirDissertativa, corrigirPraticaIA } from "./ia.js?v=20261208l";
import { temFormato } from "./formatos-ui.js";
import { tarefa } from "./ui.js";
import { questaoDaTentativa } from "../servidor/sql-correcao.js?v=20261127a";
import { pl } from "./ui.js";
import { collection, doc, getDoc, getDocs, setDoc, updateDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { eu, souDono } from "./admin-nucleo.js?v=20261217h";
import { resDados, atualizarCache, montarResultados } from "./admin-resultados.js?v=20261217h";

// o que roda na carga da tela fica guardado e o admin.js executa depois que todos os arquivos existem
const aoCarregar = [];
function naCarga(f) { aoCarregar.push(f); }

// ============================================================ CORREÇÃO POR IA (só o administrador principal)
// A chave fica em config/ia (regra: só o superadmin lê/grava) e só sai deste navegador para api.anthropic.com.
export let iaCfg = null;                 // { chave, modelo } — só em memória, nunca na tela
export const filaIA = [], emFilaIA = new Set(), tentadasAutoIA = new Set(), errosIA = new Map();
let rodandoIA = false, iaFeitas = 0, iaErros = 0;

export async function carregarIA() {
  $("#cardIA").classList.toggle("oculto", !souDono());
  $("#iaControles").classList.toggle("oculto", !souDono());
  if (!souDono()) { iaCfg = null; return; }
  try { iaCfg = await lerConfigIA(); } catch (e) { iaCfg = null; console.warn("config/ia", e); }
  $("#iaModelo").innerHTML = MODELOS_IA.map(m => `<option value="${m.id}">${esc(m.nome)}</option>`).join("");
  $("#iaModelo").value = iaCfg?.modelo || MODELO_PADRAO;
  $("#iaChave").value = "";
  $("#iaChaveAtual").innerHTML = iaCfg ? `Chave salva: <span class="mono">${esc(finalChave(iaCfg.chave))}</span> · atualizada em ${dataBR(iaCfg.atualizadoEm)}` : "Nenhuma chave salva.";
  atualizarControlesIA();
}
export function pintarResumoIA(revisar) {
  $("#iaResumo").textContent = [iaCfg?.modelo || "configure a chave em Configuração", revisar === null ? "" : pl(revisar, "resposta a revisar", "respostas a revisar")].filter(Boolean).map(x => " · " + x).join("");
}
export function atualizarControlesIA() {
  const ok = souDono() && !!iaCfg;
  $("#btnCorrigirIA").disabled = !ok || rodandoIA; $("#btnPenteFino").disabled = !ok || rodandoIA; $("#iaAuto").disabled = !ok; $("#iaRefazer").disabled = !ok;
  if (!ok) $("#iaAuto").checked = false;
  const p = resDados?.prova, estado = !p ? "" : p.iaAutomatica === false ? " Esta prova: correção automática DESLIGADA (ligue na aba Provas)." : " Esta prova: o que ficar pendente é corrigido pelo servidor e por este painel.";
  $("#iaAviso").textContent = (ok ? `Modelo: ${iaCfg.modelo}. A IA pode errar: confira as marcadas com 🤖 IA.` : "Configure a chave em Configuração.") + estado;
  pintarResumoIA(resDados?.linhas ? resDados.linhas.reduce((s, l) => s + l.revisar, 0) : null);
}
// chave digitada agora, ou a salva
const chaveDigitada = () => $("#iaChave").value.trim();
naCarga(() => {
$("#btnTestarIA").onclick = async () => {
  const chave = chaveDigitada() || iaCfg?.chave, modelo = $("#iaModelo").value;
  if (!chave) return toast("Cole a chave da API primeiro.", "erro");
  $("#msgIA").textContent = "Testando…"; $("#btnTestarIA").disabled = true;
  try { await testarChave(chave, modelo); $("#msgIA").textContent = `✅ Chave OK com ${modelo}.`; }
  catch (e) { $("#msgIA").textContent = "⚠ " + (e.ia ? e.message : traduzirErro(e)); }
  $("#btnTestarIA").disabled = false;
};
$("#btnSalvarIA").onclick = async () => {
  if (!souDono()) return toast("Só o administrador principal configura a IA.", "erro");
  const chave = chaveDigitada() || iaCfg?.chave, modelo = $("#iaModelo").value;
  if (!chave) return toast("Cole a chave da API.", "erro");
  if (!/^sk-ant-/.test(chave)) return toast("A chave da Anthropic começa com sk-ant-. Confira se copiou inteira.", "erro");
  if (!(await confirmar(`Salvar a configuração da IA (modelo ${modelo})? A correção e as adaptações passam a usar esta chave.`, { titulo: "Salvar IA", ok: "Salvar" }))) return;
  try { await salvarConfigIA(chave, modelo, eu.email); toast("Configuração da IA salva.", "ok"); $("#msgIA").textContent = ""; await carregarIA(); }
  catch (e) { toast("Não foi possível salvar. " + traduzirErro(e), "erro"); }
};
$("#btnApagarIA").onclick = async () => {
  if (!souDono() || !iaCfg) return;
  if (!(await confirmar("Excluir a chave da API salva? A correção por IA para de funcionar até você salvar outra. (Para invalidar a chave de vez, apague-a também no console da Anthropic.)", { titulo: "Excluir chave", ok: "Excluir", perigo: true }))) return;
  try { await apagarConfigIA(); toast("Chave excluída.", "ok"); await carregarIA(); } catch (e) { toast("Não foi possível excluir. " + traduzirErro(e), "erro"); }
};
});

// dissertativas, SQL e diagramas de tentativas FINALIZADAS que ainda precisam de correção
const TIPOS_IA = ["dissertativa", "sql", "diagrama"];
export function pendentesIA({ refazer = false } = {}) {
  if (!resDados) return [];
  const lista = [];
  for (const l of [...resDados.linhas, ...resDados.testes]) {
    if (!l.t.finalizadaEm) continue;
    for (const x of l.itens) {
      if (!TIPOS_IA.includes(x.q.tipo) || temFormato(x.q) || x.perdida || x.r === undefined || x.r === null || String(x.r).trim() === "") continue;
      if (x.manual) continue;   // correção manual do professor: a IA nunca mexe
      if (x.status === "revisar" || (refazer && x.ia && x.q.tipo === "dissertativa")) lista.push({ tid: l.t.id, qid: x.qid, q: x.q.tipo === "sql" ? questaoDaTentativa(x.q, x.qid, l.t) : x.q, g: x.g, resposta: x.r, nome: l.t.nome || l.t.email, n: x.n, refazer });
    }
  }
  return lista;
}
export function corrigirPendentesIA({ auto = false, refazer = null } = {}) {
  if (!souDono() || !iaCfg) return;
  let itens = pendentesIA({ refazer: refazer ?? (!auto && $("#iaRefazer").checked) });
  if (auto) itens = itens.filter(it => !tentadasAutoIA.has(it.tid + "/" + it.qid));   // ao vivo: nunca repete (nem as que deram erro)
  let novos = 0;
  for (const it of itens) {
    const k = it.tid + "/" + it.qid;
    if (emFilaIA.has(k)) continue;
    emFilaIA.add(k); if (auto) tentadasAutoIA.add(k); filaIA.push(it); novos++;
  }
  if (!auto && !novos && !rodandoIA) {
    const sobra = [...resDados.linhas, ...resDados.testes].filter(l => l.t.finalizadaEm).flatMap(l => l.itens.filter(x => x.status === "revisar"));
    toast(sobra.length ? `A IA não consegue corrigir ${pl(sobra.length, "resposta", "respostas")} (tipo: ${[...new Set(sobra.map(x => x.q.tipo))].join(", ")}). Corrija em Ver.` : "Nada pendente nesta prova.", sobra.length ? "erro" : "info");
    return;
  }
  if (!novos && auto) return;
  processarFilaIA({ silencioso: auto });
}
let tarefaIA = null;   // painel de progresso da correção (canto da tela)
function mostrarProgressoIA(atual) {
  const total = iaFeitas + iaErros + filaIA.length + (atual ? 1 : 0);
  if (atual && tarefaIA) tarefaIA.total(total).passo(iaFeitas + iaErros, `${atual.nome} · questão ${atual.n}${iaErros ? ` · ${iaErros} com erro` : ""}`);
  const el = $("#iaProgresso");
  const feitos = iaFeitas + iaErros;
  if (iaSilencioso) {   // automático: uma linha só, com o total desde que o painel abriu
    el.innerHTML = `🤖 Correção automática: <b>${autoFeitas + iaFeitas}</b> resposta(s) corrigida(s) das provas entregues` +
      (atual ? ` · corrigindo ${feitos + 1} de ${total}…` : "") + (autoErros + iaErros ? ` · <span class="erro-texto">${autoErros + iaErros} com erro: ${esc([...errosIA.values()].pop() || "")}</span>` : "");
    return;
  }
  if (!total) { el.innerHTML = ""; return; }
  el.innerHTML = `<progress class="barra" max="${total}" value="${feitos}"></progress> ` +
    (atual ? `Corrigindo ${feitos + 1} de ${total} — ${esc(atual.nome)}, Q${atual.n}` : `Concluído: ${iaFeitas} corrigida(s)`) + (iaErros ? ` · <span class="erro-texto">${iaErros} com erro</span>` : "");
}
// uma chamada por vez
// DESLIZES (vírgula esquecida, letra trocada): a IA dá a nota cheia com aviso. Se acontecer em 3 ou mais questões
// da mesma prova, cada uma perde 1/4 do peso (mínimo 0,25). Uma vez ou outra não pesa. Correção manual nunca é mexida.
// Mesma regra do servidor (servidor/corretor-worker.js ajusteDeslizes).
const DESLIZES_PARA_DESCONTAR = 3;
function ajusteDeslizes(corrs) {
  const ds = Object.entries(corrs || {}).filter(([, c]) => c && c.deslize === true && String(c.corrigidoPor || "").startsWith("ia:") && Number.isFinite(Number(c.pontosBase)));
  const repetido = ds.length >= DESLIZES_PARA_DESCONTAR, out = {};
  for (const [qid, c] of ds) {
    const base = Number(c.pontosBase), peso = Number(c.peso || 1);
    const desconto = repetido ? Math.min(base, Math.max(0.25, Math.round(peso * 0.25 * 4) / 4)) : 0;
    const pontos = Math.round((base - desconto) * 100) / 100;
    const comentario = String(c.comentarioBase ?? c.comentario ?? "") + (desconto ? ` (Deslize repetido em ${ds.length} questões da prova: −${String(desconto).replace(".", ",")}.)` : "");
    if (Number(c.pontos) !== pontos || c.comentario !== comentario || Number(c.desconto || 0) !== desconto) out[qid] = { pontos, comentario, desconto };
  }
  return out;
}
async function ajustarDeslizes(tid) {
  const corrs = {}; (await getDocs(collection(db, "tentativas", tid, "correcoes"))).forEach(d => corrs[d.id] = d.data());
  await Promise.all(Object.entries(ajusteDeslizes(corrs)).map(([qid, d]) => updateDoc(doc(db, "tentativas", tid, "correcoes", qid), d)));
}
let iaSilencioso = false, autoFeitas = 0, autoErros = 0;   // automático: sem janela de progresso nem aviso no fim
async function processarFilaIA({ silencioso = false } = {}) {
  if (rodandoIA) return;
  rodandoIA = true; iaFeitas = 0; iaErros = 0; iaSilencioso = silencioso; atualizarControlesIA();
  tarefaIA = silencioso ? null : tarefa({ titulo: "Corrigindo com IA", icone: "🤖", total: filaIA.length, texto: "Começando…" });
  const provaId = resDados?.prova.id;
  try {
    while (filaIA.length) {
      const it = filaIA[0];
      mostrarProgressoIA(it);
      const k = it.tid + "/" + it.qid, ref = doc(db, "tentativas", it.tid, "correcoes", it.qid);
      try {
        // confere de novo no servidor: o professor pode ter corrigido à mão enquanto a fila andava
        const atual = await getDoc(ref);
        const porIA = String(atual.data()?.corrigidoPor || "").startsWith("ia:");
        if (atual.exists() && (!porIA || !it.refazer)) { filaIA.shift(); emFilaIA.delete(k); continue; }
        const corretor = it.q.tipo === "dissertativa" ? corrigirDissertativa : corrigirPraticaIA;
        const r = await corretor({ chave: iaCfg.chave, modelo: iaCfg.modelo, q: it.q, g: it.g, resposta: it.resposta });
        // RECORREÇÃO (pente fino) nunca baixa nota: se a nova ficou menor, continua valendo a anterior (o aluno vê a anterior o tempo todo)
        const antes = atual.exists() ? Number(atual.data()?.pontos) : NaN;
        if (it.refazer && Number.isFinite(antes) && r.pontos < antes) { errosIA.delete(k); iaFeitas++; filaIA.shift(); emFilaIA.delete(k); continue; }
        await setDoc(ref, { pontos: r.pontos, comentario: r.justificativa, corrigidoPor: "ia:" + iaCfg.modelo, corrigidoEm: serverTimestamp(),
                            deslize: r.deslize === true, pontosBase: r.pontos, comentarioBase: r.justificativa, peso: Number(it.q.peso || 1), ...(r.porTarefa ? { porTarefa: r.porTarefa } : {}) });
        await ajustarDeslizes(it.tid).catch(e => console.warn("deslizes", e));
        errosIA.delete(k); iaFeitas++;
        if (resDados?.prova.id === provaId) { await atualizarCache(await getDoc(doc(db, "tentativas", it.tid))); montarResultados(); }
      } catch (e) {
        console.warn("IA", e);
        iaErros++; errosIA.set(k, e.ia ? e.message : traduzirErro(e));
        if (e.fatal) {   // chave/crédito/modelo: não adianta continuar; desliga o automático
          toast("Correção por IA parada: " + e.message, "erro");
          filaIA.splice(1).forEach(x => emFilaIA.delete(x.tid + "/" + x.qid));
          $("#iaAuto").checked = false; tentadasAutoIA.clear();
        }
      }
      filaIA.shift(); emFilaIA.delete(k);
    }
    if (iaErros && resDados?.prova.id === provaId) montarResultados();   // mostra os erros no detalhe
  } finally {
    rodandoIA = false; atualizarControlesIA();
    if (iaSilencioso) { autoFeitas += iaFeitas; autoErros += iaErros; iaFeitas = 0; iaErros = 0; mostrarProgressoIA(null); iaSilencioso = false; return; }
    mostrarProgressoIA(null);
    if (iaErros && !iaFeitas) tarefaIA?.erro(`${iaErros} com erro: veja no detalhe do aluno.`); else tarefaIA?.fim(`${iaFeitas} corrigida(s)${iaErros ? ` · ${iaErros} com erro` : ""}`);
    tarefaIA = null;
    if (iaFeitas || iaErros) toast(`IA: ${iaFeitas} corrigida(s)${iaErros ? `, ${iaErros} com erro (veja no detalhe do aluno)` : ""}.`, iaErros ? "erro" : "ok");
  }
}
// PENTE FINO: corrige de novo, com as regras atuais, todas as dissertativas desta prova que a IA já corrigiu (e as pendentes).
// A correção manual do professor nunca é mexida.
naCarga(() => {
$("#btnPenteFino").onclick = async () => {
  if (!resDados) return toast("Carregue uma prova primeiro.", "erro");
  if (rodandoIA) return toast("A IA já está corrigindo. Espere terminar.", "erro");
  const itens = pendentesIA({ refazer: true });
  if (!itens.length) return toast("Nenhuma dissertativa corrigida pela IA nesta prova.", "info");
  const alunos = new Set(itens.map(x => x.tid)).size;
  if (!(await confirmar(`Corrigir de novo ${pl(itens.length, "resposta", "respostas")} de ${pl(alunos, "aluno", "alunos")} com as regras atuais da IA?\n\nAs suas correções manuais não mudam. É uma chamada à IA por resposta (gasta créditos) e leva alguns minutos.`,
    { titulo: "🔎 Pente fino", ok: "Corrigir de novo" }))) return;
  corrigirPendentesIA({ refazer: true });
};
$("#btnCorrigirIA").onclick = () => {
  if (!resDados) return toast("Carregue uma prova primeiro.", "erro");
  corrigirPendentesIA();
};
$("#iaAuto").onchange = () => {
  if (!$("#iaAuto").checked) return;
  if (!$("#rProva").value) { $("#iaAuto").checked = false; return toast("Escolha uma prova primeiro: a correção automática vale para a prova aberta em Resultados.", "erro"); }
  corrigirPendentesIA({ auto: true });
};
});

export const montarTelaIa = () => aoCarregar.forEach(f => f());

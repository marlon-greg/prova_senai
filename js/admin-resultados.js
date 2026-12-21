// Painel do professor: resultados e vidas. (Separado do admin.js.)
import { lerArea } from "./area.js";
import { db, corrigir, esc, $, toast, confirmar, traduzirErro, placar, bancosDaProva, nomeTurma, rotuloSemestre, semestreDaProva, materiaDaProva, chaveTexto } from "./common.js?v=20261209a";
import { lerRevisoes, revisoesDaProva, faixaRevisoesHTML, abrirRevisao } from "./admin-revisoes.js?v=20261217a";
import { mesclarQuestao } from "./acessibilidade.js";
import { temFormato } from "./formatos-ui.js";
import { ic } from "./icones.js";
import { notaAjustada } from "./ocorrencias.js";
import { enviarAviso, registrarOcorrencia } from "./admin-ocorrencias.js?v=20261211a";
import { itemMenu, chips } from "./ui.js";
import { collection, doc, getDoc, getDocs, query, where, writeBatch, serverTimestamp, onSnapshot } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { eu, podeEditar, ehAdmin, ehInclusao, podeCuidar, souDono } from "./admin-nucleo.js?v=20261221a";
import { anoEfetivo, noAno, seletorAnoHTML, ligarSeletorAno } from "./ano-turmas.js";
import { turmasCache, listarTurmas } from "./admin-turmas.js?v=20261221a";
import { bancosCache, listarBancos, semAcento } from "./admin-somativas.js?v=20261221a";
import { lerBancos } from "./admin-bancos.js?v=20261221a";
import { liberarLogin, barrarAluno, cobrarAusentes, restaurarVidas, maisTempo, vidaExtra, tirarVida, encerrarProvas, apagarSinais, reabrirProva, desenharResultados } from "./admin-entrada.js?v=20261221a";
import { iaCfg, tentadasAutoIA, atualizarControlesIA, pendentesIA, corrigirPendentesIA } from "./admin-ia.js?v=20261221a";

// o que roda na carga da tela fica guardado e o admin.js executa depois que todos os arquivos existem
const aoCarregar = [];
function naCarga(f) { aoCarregar.push(f); }

// ============================================================ RESULTADOS
// tempo legível: 75 -> "1min 15s"
export function fmtTempo(seg) {
  if (seg === null || seg === undefined || isNaN(seg)) return "—";
  seg = Math.round(seg);
  const h = Math.floor(seg / 3600), m = Math.floor(seg % 3600 / 60), s = seg % 60;
  return h ? `${h}h ${String(m).padStart(2, "0")}min` : m ? `${m}min ${String(s).padStart(2, "0")}s` : `${s}s`;
}
// tempo total da tentativa (campo gravado ao finalizar; para tentativas antigas, fim − início)
function tempoTotal(t) {
  if (typeof t.tempoTotalSegundos === "number") return t.tempoTotalSegundos;
  const i = t.iniciadaEm?.toMillis?.(), f = t.finalizadaEm?.toMillis?.();
  return i && f ? Math.round((f - i) / 1000) : null;
}
// "2026-11-25T14:30" para <input type="datetime-local">
export const hojeISO = () => dataHoraLocal(new Date()).slice(0, 10);
export function dataHoraLocal(d) { const z = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`; }
export const RAPIDO = 5;   // resposta enviada em menos de 5 s: destacar
// sinais de cola; com troca de aba permitida na prova, as trocas aparecem em cinza ("permitido") e não destacam a linha
function sinaisDe(t, prova) {
  const atual = t.trocasDeAba || 0, acumulado = t.trocasDeAbaTotal || 0;   // "perder questão" zera trocasDeAba e acumula em trocasDeAbaTotal
  const s = { abas: atual + acumulado, abasAtual: atual, abasAcumulado: acumulado, telaCheia: t.saidasTelaCheia || 0, colar: t.tentativasColar || 0, abasPermitido: prova?.permitirTrocaAba === true };
  s.total = (s.abasPermitido ? 0 : s.abas) + s.telaCheia + s.colar;
  s.dicas = Object.keys(t.dicas || {}).length;
  s.atalhos = t.atalhosBloqueados || 0; s.extensoes = (t.extensoes || []).join(", ");
  return s;
}
export function sinaisHTML(s) {
  const item = (ic, n, tit) => `<span class="${n ? "" : "zero"}" title="${tit}">${ic} ${n}</span>`;
  const abas = s.abasPermitido ? `<span class="permitido" title="Troca de aba permitida nesta prova">🔀 ${s.abas} permitido</span>` : item("🔀", s.abas, "Trocas de aba/janela");
  return `<span class="sinais">${abas}${item("⛶", s.telaCheia, "Saídas da tela cheia")}${item("📋", s.colar, "Tentativas de colar")}${s.dicas ? `<span title="Dicas pedidas ao mascote">💡 ${s.dicas}</span>` : ""}${s.atalhos ? `<span title="Atalhos bloqueados (Alt, Win, Ctrl…) — só registro">⌨ ${s.atalhos}</span>` : ""}${s.extensoes ? `<span title="Extensões detectadas: ${esc(s.extensoes)}">🧩 ${esc(s.extensoes)}</span>` : ""}</span>`;
}
export const abasTexto = s => `${s.abas}${s.abasPermitido ? " (permitido)" : ""}`;
export function sinaisTexto(s) { return `abas ${abasTexto(s)} · tela cheia ${s.telaCheia} · colar ${s.colar}`; }

// rótulos de correção usados no detalhe
export const ROTULOS = { certa: ["ok", "✅ certa"], errada: ["erro", "❌ errada"], parcial: ["aviso", "🟡 parcial"], revisar: ["aviso", "🟡 revisar"], em_branco: ["erro", "⬜ em branco"], perdida: ["erro", "⛔ perdida (saiu da prova)"] };
// limite de saídas efetivo da prova (0 = sem limite; com troca de aba permitida não há limite)
export const limiteSaidas = p => p?.permitirTrocaAba ? 0 : Math.max(0, Number(p?.maxTrocasDeAba || 0));

export let resDados = null;          // { prova, questoes, gabaritos, linhas: [...alunos], testes: [...equipe] }
export const cacheTent = new Map();  // tentativaId -> { t, resp, corr }  (base da tabela; o "ao vivo" só atualiza o que mudou)
let ouvintes = [];            // unsubscribe do "ao vivo" (tentativas da prova)
export let ouvinteDetalhe = null;    // unsubscribe das respostas da tentativa aberta em "Ver"
export let detalheId = null;         // tentativa aberta em "Ver"

let provasRes = [];
export async function prepararResultados() {
  const [s] = await Promise.all([lerArea(collection(db, "provas")), ehInclusao() ? null : listarTurmas().catch(() => null), listarBancos().catch(() => null)]);
  provasRes = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.criadoEm?.seconds || 0) - (a.criadoEm?.seconds || 0));
  const preencher = (el, primeira, vals, rot = v => v) => { const a = el.value; el.innerHTML = `<option value="">${primeira}</option>` + vals.map(v => `<option value="${esc(v)}">${esc(rot(v))}</option>`).join(""); el.value = vals.includes(a) ? a : ""; };
  preencher($("#rSemestre"), "Todos", [...new Set(provasRes.map(semestreDaProva))].sort().reverse(), rotuloSemestre);
  const mats = new Map(); provasRes.forEach(p => { const m = materiaDaProva(p, bancosCache); if (m) mats.set(chaveTexto(m), m); });
  preencher($("#rMateria"), "Todas", [...mats.values()].sort((a, b) => a.localeCompare(b, "pt-BR")));
  const selT = $("#rTurma"), tAntes = selT.value;
  const anoSel = anoEfetivo(turmasCache), noAnoP = p => !p.turmaId || noAno(turmasCache.find(t => t.id === p.turmaId) || {}, anoSel);
  const slot = $("#rAnoSlot") || (() => { const d = document.createElement("div"); d.id = "rAnoSlot"; $("#rTurma").closest(".card").prepend(d); return d; })();
  slot.innerHTML = seletorAnoHTML(turmasCache); ligarSeletorAno(slot, prepararResultados);
  const turmas = [...new Map(provasRes.filter(noAnoP).map(p => [p.turmaId || "__sem", p.turmaId ? (nomeTurma(turmasCache.find(t => t.id === p.turmaId)) || p.turma || "turma") : "⚠ Sem turma"])).entries()]
    .sort((a, b) => a[0] === "__sem" ? 1 : b[0] === "__sem" ? -1 : a[1].localeCompare(b[1], "pt-BR", { numeric: true }));
  selT.innerHTML = `<option value="">Todas as turmas</option>` + turmas.map(([id, nome]) => `<option value="${id}">${esc(nome)}</option>`).join("");
  selT.value = turmas.some(([id]) => id === tAntes) ? tAntes : "";
  opcoesProvaRes();
}
// provas do select de Resultados: filtradas pela turma e agrupadas (optgroup) por turma
function opcoesProvaRes() {
  const turma = $("#rTurma").value, antes = $("#rProva").value, fS = $("#rSemestre").value, fM = chaveTexto($("#rMateria").value);
  const anoSel = anoEfetivo(turmasCache), lista = provasRes.filter(p => (!p.turmaId || noAno(turmasCache.find(t => t.id === p.turmaId) || {}, anoSel)) && (!turma || (p.turmaId || "__sem") === turma) && (!fS || semestreDaProva(p) === fS) && (!fM || chaveTexto(materiaDaProva(p, bancosCache)) === fM));
  const grupos = new Map();
  lista.forEach(p => { const k = p.turmaId ? (turmasCache.find(t => t.id === p.turmaId)?.nome || p.turma || "turma") : "⚠ Sem turma"; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(p); });
  $("#rProva").innerHTML = [...grupos.entries()].sort((a, b) => a[0].localeCompare(b[0], "pt-BR", { numeric: true }))
    .map(([k, ps]) => `<optgroup label="${esc(k)}">${ps.map(p => `<option value="${p.id}">${esc(p.titulo)} · ${esc(materiaDaProva(p, bancosCache) || "—")} · ${rotuloSemestre(semestreDaProva(p))}${p.liberada ? " ●" : ""}</option>`).join("")}</optgroup>`).join("") || `<option value="">Nenhuma prova com esses filtros</option>`;
  if (antes && lista.some(p => p.id === antes)) $("#rProva").value = antes;
}
naCarga(() => {
$("#rTurma").onchange = $("#rSemestre").onchange = $("#rMateria").onchange = () => { opcoesProvaRes(); $("#rProva").dispatchEvent(new Event("change")); };
$("#rAluno").oninput = $("#rSituacao").onchange = () => { if (resDados) desenharResultados(); };
});
// filtro da lista de alunos (a média e os números de cima continuam sendo da prova inteira)
export function filtrarLinhas(linhas) {
  const b = semAcento($("#rAluno").value.trim()), sit = $("#rSituacao").value;
  return linhas.filter(l => {
    if (b && !semAcento(`${l.t.nome || ""} ${l.t.email || ""}`).includes(b)) return false;
    if (sit === "andamento" && l.t.finalizadaEm) return false;
    if (sit === "finalizou" && !l.t.finalizadaEm) return false;
    if (sit === "revisar" && !l.revisar) return false;
    if (sit === "sinais" && !l.temSinal) return false;
    if (sit === "abaixo" && !(l.t.finalizadaEm && Number(l.nota) < 50)) return false;
    return true;
  });
}
naCarga(() => {
$("#btnCarregarRes").onclick = carregarResultados;
});
// situação em chips: o <select id="rSituacao"> continua sendo a fonte (fica oculto e sincronizado)
export const SITUACOES = [{ v: "", t: "Todos" }, { v: "finalizou", t: "Finalizou", e: "✅" }, { v: "andamento", t: "Em andamento", e: "⏳" }, { v: "revisar", t: "A revisar", e: "🟡" },
  { v: "sinais", t: "Sinais", e: "⚠" }, { v: "abaixo", t: "< 50", e: "🔻" }];
export const chipsSituacao = chips($("#rSitChips"), SITUACOES, { aria: "Filtrar alunos por situação",
  aoMudar: v => { $("#rSituacao").value = v; $("#rSituacao").dispatchEvent(new Event("change")); } });
naCarga(() => {
$("#rProva").onchange = () => { pararAoVivo(); resDados = null; $("#resResumo").innerHTML = ""; $("#resTabela").innerHTML = ""; $("#resAcoes").classList.add("oculto"); if ($("#rAoVivo").checked) carregarResultados(); };
$("#rAoVivo").onchange = () => { if ($("#rAoVivo").checked) carregarResultados(); else pararAoVivo(); };
});

// cancela todos os listeners do "ao vivo"
export function pararAoVivo() {
  ouvintes.forEach(u => u()); ouvintes = [];
  if (ouvinteDetalhe) { ouvinteDetalhe(); ouvinteDetalhe = null; }
  $("#aoVivo").classList.add("oculto");
}

let provaIAPadrao = null;   // prova em que o "Automático ao vivo" já recebeu o padrão da prova (depois vale o que o professor escolher)
export async function carregarResultados() {
  pararAoVivo();
  const provaId = $("#rProva").value; if (!provaId) return;
  $("#resTabela").innerHTML = "<p class='pequeno'>Carregando…</p>";
  const prova = { id: provaId, ...(await getDoc(doc(db, "provas", provaId))).data() };
  const { questoes, gabaritos } = await lerBancos(bancosDaProva(prova));
  // turma da prova: lista de e-mails para a seção "Não fizeram"
  let turma = null;
  if (prova.turmaId && !ehInclusao()) { const td = await getDoc(doc(db, "turmas", prova.turmaId)).catch(() => null); if (td?.exists()) turma = { id: td.id, ...td.data() }; }
  // alunos com acessibilidade: as questões deles podem estar em outro formato (gabarito privado)
  const acessEmails = new Set((await getDocs(ehInclusao() ? query(collection(db, "acessibilidade"), where("auxiliares", "array-contains", eu.email)) : collection(db, "acessibilidade")).catch(() => null))?.docs.map(d => d.id) || []);
  resDados = { prova, questoes, gabaritos, turma, acessEmails, linhas: [], testes: [] };
  // 🚩 questões com erro reportado (lembrete no topo e dentro da questão do aluno)
  resDados.gruposRev = podeEditar() ? await lerRevisoes().catch(e => { console.warn("revisões", e); return null; }) : null;
  // correção automática da prova: o painel aberto corrige o que ainda estiver pendente (o servidor pode não ter sido chamado)
  if (souDono() && iaCfg && provaIAPadrao !== provaId) { provaIAPadrao = provaId; $("#iaAuto").checked = prova.iaAutomatica !== false; }
  atualizarControlesIA();
  cacheTent.clear(); detalheId = null;
  // auxiliar de inclusão: só as tentativas dos alunos vinculados a ela (lidas pelo id: <uid do aluno>_<prova>)
  if (ehInclusao()) {
    const meus = (await getDocs(query(collection(db, "acessibilidade"), where("auxiliares", "array-contains", eu.email)))).docs.map(d => d.data()).filter(a => a.uid);
    const refs = meus.map(a => doc(db, "tentativas", `${a.uid}_${provaId}`));
    if (!$("#rAoVivo").checked) {
      const ds = await Promise.all(refs.map(r => getDoc(r).catch(() => null)));
      await Promise.all(ds.filter(d => d?.exists()).map(atualizarCache));
      montarResultados(); return;
    }
    $("#aoVivo").classList.remove("oculto");
    refs.forEach(r => ouvintes.push(onSnapshot(r, async d => {
      if (resDados?.prova.id !== provaId) return;
      if (d.exists()) await atualizarCache(d); else cacheTent.delete(d.id);
      montarResultados();
    }, e => console.warn("ao vivo", e))));
    if (!refs.length) montarResultados();
    return;
  }
  const q = query(collection(db, "tentativas"), where("provaId", "==", provaId));
  if (!$("#rAoVivo").checked) {
    const ts = await getDocs(q);
    await Promise.all(ts.docs.map(atualizarCache));
    montarResultados();
    return;
  }
  // ao vivo: a primeira leitura e cada mudança chegam pelo onSnapshot
  $("#aoVivo").classList.remove("oculto");
  ouvintes.push(onSnapshot(q, async snap => {
    if (resDados?.prova.id !== provaId) return;
    await Promise.all(snap.docChanges().map(ch => {
      if (ch.type === "removed") return cacheTent.delete(ch.doc.id);
      // mudou só o placar (gravado por este painel): não precisa reler respostas e correções
      const c = cacheTent.get(ch.doc.id), novo = ch.doc.data();
      if (ch.type === "modified" && c && [...new Set([...Object.keys(c.t), ...Object.keys(novo)])].filter(k => k !== "id")
            .every(k => SO_PLACAR.has(k) || JSON.stringify(c.t[k]) === JSON.stringify(novo[k]))) { c.t = { id: ch.doc.id, ...novo }; return; }
      return atualizarCache(ch.doc);
    }));
    montarResultados();
  }, e => { toast("O acompanhamento ao vivo parou. " + traduzirErro(e), "erro"); $("#rAoVivo").checked = false; pararAoVivo(); }));
}
const SO_PLACAR = new Set(["acertos", "totalQuestoes", "notaPrevia", "aguardandoCorrecao", "nota", "notaMaxima", "corrigidaEm", "corrigidaPor", "correcaoServidorDe", "correcaoServidorN", "correcaoServidorEm"]);
// lê respostas e correções de uma tentativa e guarda no cache
export async function atualizarCache(d) {
  const t = { id: d.id, ...d.data() };
  const [rs, cs] = await Promise.all([getDocs(collection(db, "tentativas", t.id, "respostas")), getDocs(collection(db, "tentativas", t.id, "correcoes"))]);
  const resp = {}; rs.forEach(x => resp[x.id] = x.data()); const corr = {}; cs.forEach(x => corr[x.id] = x.data());
  // questões adaptadas em outro formato: a versão do aluno e o gabarito privado
  const ad = {}, email = String(t.email || "").toLowerCase();
  if (resDados?.acessEmails?.has(email)) await Promise.all((t.questoesIds || []).map(async qid => {
    const a = await getDoc(doc(db, "acessibilidade", email, "questoes", qid)).catch(() => null);
    const base = resDados.questoes[qid];
    if (!a?.exists() || !base) return;
    const q = { ...mesclarQuestao(base, a.data()), id: qid };
    if (!temFormato(q)) return;
    const g = (await getDoc(doc(db, "acessibilidadePrivado", email, "gabaritos", qid)).catch(() => null))?.data() || {};
    ad[qid] = { q, g: { ...g, explicacao: resDados.gabaritos[qid]?.explicacao || "" } };
  }));
  cacheTent.set(t.id, { t, resp, corr, ad });
}
// calcula a linha da tabela (correção, sinais, tempo) de uma tentativa
function linhaDe({ t, resp, corr, ad = {} }) {
  const { prova, questoes, gabaritos } = resDados;
  const itens = t.questoesIds.map((qid, i) => {
    const q = ad[qid]?.q || questoes[qid] || { tipo: "?", enunciado: "(questão removida)", peso: 1 }, g = ad[qid]?.g || gabaritos[qid] || {};
    const r = resp[qid]?.resposta ?? undefined, perdida = resp[qid]?.perdida === true, peso = Number(q.peso || 1);
    let c = corrigir(q, g, r, perdida);
    const porIA = String(corr[qid]?.corrigidoPor || "").startsWith("ia:");
    if (!perdida && corr[qid]?.pontos !== undefined) c = { pontos: Number(corr[qid].pontos), status: Number(corr[qid].pontos) >= peso ? "certa" : Number(corr[qid].pontos) > 0 ? "parcial" : "errada", manual: !porIA, ia: porIA };
    return { n: i + 1, qid, q, g, r, perdida, peso, ...c, comentario: corr[qid]?.comentario || "", segundos: resp[qid]?.segundos,
             temCorrecao: corr[qid]?.pontos !== undefined };
  });
  const max = itens.reduce((s, x) => s + x.peso, 0), pts = itens.reduce((s, x) => s + x.pontos, 0);
  const sinais = sinaisDe(t, prova);
  const notaBase = max ? Math.round(pts / max * 1000) / 10 : 0;   // das respostas; "nota" leva os ajustes das ocorrências
  return { t, itens, max, pts, notaBase, nota: notaAjustada(notaBase, t.ocorrencias), revisar: itens.filter(x => x.status === "revisar").length,
           perdidas: itens.filter(x => x.perdida).length, tempo: tempoTotal(t), sinais, temSinal: sinais.total > 0,
           rapidas: itens.filter(x => x.r !== undefined && !x.perdida && typeof x.segundos === "number" && x.segundos < RAPIDO).length };
}
export function montarResultados() {
  const todas = [...cacheTent.values()].map(linhaDe).sort((a, b) => (a.t.nome || a.t.email).localeCompare(b.t.nome || b.t.email));
  // tentativas do modo teste (equipe) ficam à parte: nunca entram em média, CSV, PDFs nem "Fechar notas"
  resDados.linhas = todas.filter(l => l.t.teste !== true);
  resDados.testes = todas.filter(l => l.t.teste === true);
  desenharResultados();
  desenharFaixaRevisoes();
  gravarPlacares(todas);
  cobrarAusentes(todas);
  if ($("#iaAuto").checked) agendarAutoIA();
}
// ⚠ faixa no topo: questões desta prova com erro reportado ainda sem decisão (abre o mesmo cartão da tela Erros e sugestões)
function desenharFaixaRevisoes() {
  if (!$("#resRevisoes")) $("#resTabela").insertAdjacentHTML("beforebegin", `<div id="resRevisoes"></div>`);
  resDados.revMap = revisoesDaProva(resDados.gruposRev, resDados.linhas.map(l => l.t));
  $("#resRevisoes").innerHTML = faixaRevisoesHTML(resDados.revMap);
  ligarRevisar($("#resRevisoes"));
}
export function ligarRevisar(box) {
  box.querySelectorAll("[data-revisar]").forEach(b => b.onclick = () => {
    const g = resDados.gruposRev?.get(b.dataset.revisar);
    if (g) abrirRevisao(g, () => carregarResultados());
  });
}
// automático: junta as provas entregues nos últimos 20 s e corrige em lote, sem janelas nem avisos (só a linha da barra da IA)
let timerAutoIA = null;
function agendarAutoIA() {
  if (timerAutoIA || !pendentesIA().some(it => !tentadasAutoIA.has(it.tid + "/" + it.qid))) return;
  timerAutoIA = setTimeout(() => { timerAutoIA = null; if ($("#iaAuto").checked) corrigirPendentesIA({ auto: true }); }, $("#rAoVivo").checked ? 20000 : 1500);
}

// Grava na tentativa o placar que o aluno vê (acertos, nota, pendentes), com as correções manuais e da IA.
// Só grava o que mudou; a tela final do aluno escuta a tentativa e atualiza sozinha.
async function gravarPlacares(linhas) {
  if (!podeEditar()) return;
  const mudar = linhas.filter(l => l.t.finalizadaEm).map(l => {
    const p = placar(l.itens);
    // nota já fechada e corrigida depois (IA ou manual): a nota fechada acompanha a correção
    if (l.t.nota !== undefined || l.t.ocorrencias?.length) p.nota = notaAjustada(p.notaPrevia, l.t.ocorrencias);
    return { l, p };
  }).filter(({ l, p }) => Object.keys(p).some(k => l.t[k] !== p[k]));
  if (!mudar.length) return;
  try {
    for (let i = 0; i < mudar.length; i += 400) {
      const lote = writeBatch(db);
      mudar.slice(i, i + 400).forEach(({ l, p }) => lote.update(doc(db, "tentativas", l.t.id), p));
      await lote.commit();
    }
    mudar.forEach(({ l, p }) => { Object.assign(l.t, p); const c = cacheTent.get(l.t.id); if (c) Object.assign(c.t, p); });
  } catch (e) { console.warn("não gravou o placar dos alunos", e); }
}

// ============================================================ VIDAS (por aluno)
// vidas do aluno nesta prova: limite da prova + vidas extras dadas pelo professor − vidas perdidas (trocasDeAba)
export function vidasDe(t) {
  const base = limiteSaidas(resDados.prova);
  if (!base || resDados.acessEmails?.has(String(t.email || "").toLowerCase())) return null;   // acessibilidade: sem vidas
  const extras = Math.max(0, Number(t.vidasExtras || 0)), lim = base + extras, usadas = Math.min(lim, t.trocasDeAba || 0);
  return { base, extras, lim, usadas, restam: lim - usadas };
}
// "🚻 fora há mm:ss" enquanto está no banheiro (contador ao vivo, sem limite para o aluno) e quantas pausas já fez
const fmtPausa = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
const classePausa = ms => ms >= 15 * 60000 ? "pausa-15" : ms >= 10 * 60000 ? "pausa-10" : ms >= 5 * 60000 ? "pausa-5" : "";
export function pausaHTML(t) {
  const n = Number(t?.pausas || 0);
  if (!n) return "";
  const min = Math.round(Number(t.pausaSegundos || 0) / 60), desde = !t.finalizadaEm && t.pausaDesde?.toMillis?.();
  const tit = `Pausas para ir ao banheiro: ${n} (${min} min no total, fora o que está em andamento)`;
  if (desde) { const ms = Date.now() - desde; return ` <span class="pequeno pausa-vivo ${classePausa(ms)}" data-pausa-desde="${desde}" title="${tit}">🚻 <b>fora há ${fmtPausa(ms)}</b></span>`; }
  return ` <span class="pequeno" title="${tit}">🚻 ${n}×</span>`;
}
// atualiza os contadores a cada segundo e avisa (faixa fixa no topo) quando alguém passa de 5, 10 e 15 minutos fora
const pausaAvisados = new Set();
function avisarPausas(linhas) {
  const box = document.getElementById("avisosPausa") || Object.assign(document.body.appendChild(document.createElement("div")), { id: "avisosPausa" });
  const agora = Date.now(), pausados = new Set();
  for (const l of linhas || []) {
    const t = l.t, ms = !t.finalizadaEm && !t.teste && t.pausaDesde?.toMillis?.();
    if (!ms) continue;
    pausados.add(t.id);
    const min = Math.floor((agora - ms) / 60000), marco = [15, 10, 5].find(m => min >= m);
    if (!marco || pausaAvisados.has(t.id + ":" + ms + ":" + marco)) continue;
    [5, 10, 15].filter(m => m <= marco).forEach(m => pausaAvisados.add(t.id + ":" + ms + ":" + m));   // só o aviso mais alto, sem empilhar os anteriores
    box.querySelector(`[data-tid="${t.id}"]`)?.remove();
    const el = document.createElement("div");
    el.className = "aviso-pausa m" + marco; el.dataset.tid = t.id; el.setAttribute("role", "alert");
    el.innerHTML = `<span>🚻 <b>${esc(t.nome || t.email)}</b> está fora da prova há <b>${marco} minutos</b> (pausa do banheiro).</span><button type="button" class="leve mini" aria-label="Dispensar aviso">✕</button>`;
    el.querySelector("button").onclick = () => el.remove();
    box.appendChild(el);
  }
  box.querySelectorAll(".aviso-pausa").forEach(el => { if (!pausados.has(el.dataset.tid)) el.remove(); });   // o aluno voltou: o aviso some
}
naCarga(() => {
setInterval(() => {
  document.querySelectorAll("[data-pausa-desde]").forEach(el => {
    const ms = Date.now() - Number(el.dataset.pausaDesde);
    el.querySelector("b").textContent = "fora há " + fmtPausa(ms);
    el.classList.remove("pausa-5", "pausa-10", "pausa-15"); const c = classePausa(ms); if (c) el.classList.add(c);
  });
  if (typeof resDados !== "undefined" && resDados && document.getElementById("rAoVivo")?.checked) avisarPausas(resDados.linhas);
}, 1000);
});
export function coracoesHTML(v) {
  if (!v) return "";
  const max = Math.min(v.lim, 12);
  return `<span class="coracoes" title="${v.restam} de ${v.lim} vidas${v.extras ? ` (${v.extras} extra)` : ""}">` +
    Array.from({ length: max }, (_, k) => `<span class="${k < v.restam ? "" : "apagado"}">${k < v.restam ? "❤️" : "🖤"}</span>`).join("") +
    `${v.lim > max ? ` <b>${v.restam}/${v.lim}</b>` : ""}</span>`;
}
// coluna "Sinais · vidas" da tabela: corações + quantas vezes o professor restaurou
// as mesmas ações em botões, no detalhe do aluno
export function acoesVidaHTML(l) {
  if (!podeCuidar()) return "";
  const v = vidasDe(l.t), b = [];
  if (!l.t.finalizadaEm) {
    if (podeEditar()) b.push(`<button class="leve mini" data-avisar="${l.t.id}" title="Abre um aviso na tela do aluno agora">📣 Avisar</button>`);
    b.push(`<button class="leve mini" data-recarregar="${l.t.id}" title="Atualiza a página do aluno sem tirar vida">🔄 Atualizar página</button>`);
    if (v) b.push(`<button class="ok mini" data-vrest="${l.t.id}" title="Devolve todas as vidas${l.perdidas ? " e as questões perdidas" : ""}"${v.usadas || l.perdidas ? "" : " disabled"}>${ic("heart", { size: 16 })}Restaurar vidas</button>`,
                  `<button class="leve mini" data-vmais="${l.t.id}" title="Reacende um coração perdido; com todos cheios, dá uma vida a mais">${ic("plus", { size: 16 })}1 vida</button>`,
                  `<button class="leve mini" data-vmenos="${l.t.id}" title="${v.restam > 1 ? "Tira uma vida deste aluno" : "Resta só 1 vida: use Encerrar prova"}"${v.restam > 1 ? "" : " disabled"}>− 1 vida</button>`);
    if (Number(resDados.prova.tempoMinutos) > 0) b.push(`<button class="leve mini" data-tempo="${l.t.id}" title="Dá mais minutos só para este aluno (ex.: caiu a internet)">⏱ + tempo</button>`);
    if (l.t.sessao) b.push(`<button class="leve mini" data-liblogin="${l.t.id}" title="O aluno trocou de computador? Libera para ele abrir a prova em outro (o computador antigo deixa de valer)">🔑 Liberar login</button>`);
    b.push(`<button class="perigo mini" data-barrar="${l.t.id}" title="Encerra a prova deste aluno e impede que ele abra de novo">🚫 Barrar</button>`);
    b.push(`<button class="perigo mini" data-encerrar="${l.t.id}" title="Encerra a prova só deste aluno, com as respostas já enviadas">⛔ Encerrar prova</button>`);
  } else b.push(`<button class="leve mini" data-reabrir="${l.t.id}" title="Volta a prova para o aluno continuar de onde parou">${ic("unlock", { size: 16 })}Reabrir prova</button>`);
  if (l.sinais.total || l.sinais.abas) b.push(`<button class="leve mini" data-sinais="${l.t.id}" title="Exclui sinais registrados por engano (aba, tela cheia, colar), sem mexer nas respostas">🧹 Excluir sinais</button>`);
  return b.join(" ");
}
// ações de vidas no menu ⋯ da linha (mesmos data-*: ligarAcoesVida cuida dos cliques)
const itemSinais = l => l.sinais.total || l.sinais.abas ? itemMenu({ i: "x", t: "Excluir sinais", attrs: `data-sinais="${l.t.id}" title="Exclui sinais registrados por engano, sem mexer nas respostas"` }) : "";
export function acoesVidaItens(l) {
  if (!podeCuidar()) return "";
  const v = vidasDe(l.t);
  const ocorrencia = podeEditar() ? itemMenu({ i: "plus", t: "Registrar ocorrência", attrs: `data-ocorrencia="${l.t.id}" title="Colou, ajudou um colega…: fica na prova do aluno e pode mudar a nota"` }) : "";
  if (l.t.finalizadaEm) return ocorrencia + itemMenu({ i: "unlock", t: "Reabrir prova", attrs: `data-reabrir="${l.t.id}" title="Volta a prova para o aluno continuar de onde parou"` })
    + itemSinais(l);
  const extrasEntrada = (l.t.sessao ? itemMenu({ i: "unlock", t: "Liberar login", attrs: `data-liblogin="${l.t.id}" title="Libera o aluno para abrir a prova em outro computador"` }) : "")
    + itemMenu({ i: "lock", t: "Barrar aluno", attrs: `data-barrar="${l.t.id}" title="Encerra a prova deste aluno e impede que ele abra de novo"` });
  const encerrar = extrasEntrada + itemMenu({ i: "lock", t: "Encerrar prova", attrs: `data-encerrar="${l.t.id}" title="Encerra a prova só deste aluno, com as respostas já enviadas"` });
  const tempo = Number(resDados.prova.tempoMinutos) > 0 ? itemMenu({ i: "plus", t: "+ tempo", attrs: `data-tempo="${l.t.id}" title="Dá mais minutos só para este aluno"` }) : "";
  const atualizar = ocorrencia + itemMenu({ i: "unlock", t: "Atualizar página", attrs: `data-recarregar="${l.t.id}" title="Atualiza a página do aluno sem tirar vida"` });
  if (!v) return atualizar + tempo + encerrar + itemSinais(l);
  return atualizar + itemMenu({ i: "heart", t: "Restaurar vidas", attrs: `data-vrest="${l.t.id}" title="Devolve todas as vidas${l.perdidas ? " e as questões perdidas" : ""}"${v.usadas || l.perdidas ? "" : " disabled"}` })
    + itemMenu({ i: "plus", t: "+1 vida", attrs: `data-vmais="${l.t.id}" title="Reacende um coração perdido; com todos cheios, dá uma vida a mais"` })
    + itemMenu({ i: "x", t: "−1 vida", attrs: `data-vmenos="${l.t.id}" title="${v.restam > 1 ? "Tira uma vida deste aluno" : "Resta só 1 vida: use Encerrar prova"}"${v.restam > 1 ? "" : " disabled"}` })
    + tempo + encerrar + itemSinais(l);
}
export function ligarAcoesVida(raiz) {
  const achar = id => [...resDados.linhas, ...resDados.testes].find(x => x.t.id === id);
  raiz.querySelectorAll("[data-vrest]").forEach(b => b.onclick = () => restaurarVidas(achar(b.dataset.vrest)));
  raiz.querySelectorAll("[data-vmais]").forEach(b => b.onclick = () => vidaExtra(achar(b.dataset.vmais)));
  raiz.querySelectorAll("[data-vmenos]").forEach(b => b.onclick = () => tirarVida(achar(b.dataset.vmenos)));
  raiz.querySelectorAll("[data-encerrar]").forEach(b => b.onclick = () => encerrarProvas([achar(b.dataset.encerrar)]));
  raiz.querySelectorAll("[data-reabrir]").forEach(b => b.onclick = () => reabrirProva(achar(b.dataset.reabrir)));
  raiz.querySelectorAll("[data-tempo]").forEach(b => b.onclick = () => maisTempo(achar(b.dataset.tempo)));
  raiz.querySelectorAll("[data-sinais]").forEach(b => b.onclick = () => apagarSinais(achar(b.dataset.sinais)));
  raiz.querySelectorAll("[data-liblogin]").forEach(b => b.onclick = () => liberarLogin(achar(b.dataset.liblogin)));
  raiz.querySelectorAll("[data-recarregar]").forEach(b => b.onclick = () => atualizarPaginas([achar(b.dataset.recarregar)]));
  raiz.querySelectorAll("[data-barrar]").forEach(b => b.onclick = () => barrarAluno(achar(b.dataset.barrar)));
  const depois = async (feito, l) => { if (feito) await recarregarTentativa(l.t.id); };
  raiz.querySelectorAll("[data-avisar]").forEach(b => b.onclick = async () => { const l = achar(b.dataset.avisar); await depois(await enviarAviso([l], eu), l); });
  raiz.querySelectorAll("[data-ocorrencia]").forEach(b => b.onclick = async () => { const l = achar(b.dataset.ocorrencia); await depois(await registrarOcorrencia(l, eu), l); });
}
// manda a página do aluno recarregar sozinha (js/aluno.js, conferirRecarga): sem tirar vida
export async function atualizarPaginas(ls) {
  ls = ls.filter(l => l && !l.t.finalizadaEm);
  if (!ls.length) return toast("Nenhum aluno com a prova em andamento.", "erro");
  const quem = ls.length === 1 ? `a página de ${ls[0].t.nome || ls[0].t.email}` : `a página dos ${ls.length} alunos com a prova em andamento`;
  if (!(await confirmar(`Atualizar ${quem}?\n\nNão tira vida e guarda o que está digitado. O aluno precisa clicar em Continuar a prova.`, { titulo: "🔄 Atualizar página", ok: "Atualizar" }))) return;
  try {
    const lote = writeBatch(db);
    ls.forEach(l => lote.update(doc(db, "tentativas", l.t.id), { recarregarEm: serverTimestamp() }));
    await lote.commit();
    toast("Pedido de atualização enviado 🔄", "ok");
  } catch (e) { toast("Não foi possível atualizar. " + traduzirErro(e), "erro"); console.error(e); }
}
// questões perdidas por sair da prova (respostas com perdida: true): o professor pode devolver
export const perdidasDe = id => Object.entries(cacheTent.get(id)?.resp || {}).filter(([, r]) => r?.perdida === true).map(([q]) => q);
// apagar respostas é só do administrador nas regras: os outros papéis devolvem as vidas sem mexer nas perdidas
export function lotePerdidas(lote, id) { if (ehAdmin()) perdidasDe(id).forEach(q => lote.delete(doc(db, "tentativas", id, "respostas", q))); }
// relê uma tentativa (sem o "ao vivo", a tela não atualiza sozinha)
export async function recarregarTentativa(id) {
  if ($("#rAoVivo").checked) return;
  const d = await getDoc(doc(db, "tentativas", id));
  if (d.exists()) await atualizarCache(d); else cacheTent.delete(id);
  montarResultados();
}

export const montarTelaResultados = () => aoCarregar.forEach(f => f());
export const setOuvinteDetalhe = valor => (ouvinteDetalhe = valor);
export const setDetalheId = valor => (detalheId = valor);

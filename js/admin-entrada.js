// Painel do professor: entrada na prova e cartões dos alunos. (Separado do admin.js.)
import { emTeste } from "./area.js";
import { db, esc, $, toast, dataBR, confirmar, modal, traduzirErro, iniciais, temasDoAlunoNaRec } from "./common.js?v=20261209a";
import { avisoQuestaoHTML } from "./admin-revisoes.js?v=20261217a";
import { temFormato, textoResposta, textoChave, FORMATOS } from "./formatos-ui.js";
import { ic } from "./icones.js";
import { textoRespostaSql, tarefasDe } from "../servidor/sql-correcao.js?v=20261127a";
import { textoRespostaWeb } from "../servidor/web-correcao.js?v=20261125a";
import { textoRespostaDiagrama, textoGabaritoDiagrama } from "../servidor/diagrama-correcao.js?v=20261218a";
import { HUMOR } from "./diario-perguntas.js";
import { abrirConferencia } from "./admin-conferir.js?v=20261208a";
import { ocorrenciasAtivas, MOTIVOS, textoAjuste } from "./ocorrencias.js";
import { enviarAviso, chipAviso, cancelarOcorrencia, ocorrenciasProfessorHTML } from "./admin-ocorrencias.js?v=20261211a";
import { menuHTML, itemMenu, vazio, statTiles, pl } from "./ui.js";
import { collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp, onSnapshot, increment, deleteField, arrayUnion, arrayRemove, runTransaction } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { eu, podeEditar, ehAdmin, ehInclusao, podeCuidar, URL_AULAS } from "./admin-nucleo.js?v=20261218a";
import { alunosDaTurma } from "./admin-turmas.js?v=20261218a";
import { notaConvertida, textoConvertida, tipoRec } from "./admin-somativas.js?v=20261218a";
import { baixar } from "./admin-bancos.js?v=20261218a";
import { fmtTempo, RAPIDO, sinaisHTML, abasTexto, ROTULOS, limiteSaidas, resDados, cacheTent, setOuvinteDetalhe, ouvinteDetalhe, detalheId, setDetalheId, filtrarLinhas, SITUACOES, chipsSituacao, carregarResultados, atualizarCache, montarResultados, ligarRevisar, vidasDe, pausaHTML, coracoesHTML, acoesVidaHTML, acoesVidaItens, ligarAcoesVida, atualizarPaginas, perdidasDe, lotePerdidas, recarregarTentativa } from "./admin-resultados.js?v=20261218a";
import { abrirImpressao, boletimHTML } from "./admin-pdf.js?v=20261218a";
import { errosIA, pintarResumoIA } from "./admin-ia.js?v=20261218a";

// o que roda na carga da tela fica guardado e o admin.js executa depois que todos os arquivos existem
const aoCarregar = [];
function naCarga(f) { aoCarregar.push(f); }

// ============================================================ ENTRADA NA PROVA (barrar, fechar, liberar login)
// sessão única: a tentativa guarda o computador do aluno (sessao). "Liberar login" apaga e ele pode abrir em outro.
export async function liberarLogin(l) {
  if (!l) return;
  const nome = l.t.nome || l.t.email;
  if (!(await confirmar(`Liberar ${nome} para abrir a prova em OUTRO computador?\n\nO computador de agora deixa de valer: o próximo que abrir a prova fica com ela.`, { titulo: "🔑 Liberar login", ok: "Liberar" }))) return;
  try { await updateDoc(doc(db, "tentativas", l.t.id), { sessao: deleteField() }); toast(`${nome} pode entrar em outro computador.`, "ok"); await recarregarTentativa(l.t.id); }
  catch (e) { toast("Não foi possível liberar. " + traduzirErro(e), "erro"); console.error(e); }
}
// barrar: o e-mail entra em prova.bloqueados (as regras não deixam começar) e, se já começou, a prova dele é encerrada
export async function barrarAluno(l, email = null) {
  const em = String(email || l?.t?.email || "").toLowerCase(), nome = l?.t?.nome || em;
  if (!em || !resDados) return;
  const andando = l && !l.t.finalizadaEm;
  if (!(await confirmar(`Barrar ${nome} nesta prova?\n\n${andando ? "A prova dele é ENCERRADA agora, com as respostas já enviadas, e " : ""}ele não consegue abrir a prova de novo. Dá para desfazer em "Entrada na prova".`, { titulo: "🚫 Barrar aluno", ok: "Barrar", perigo: true }))) return;
  try {
    await updateDoc(doc(db, "provas", resDados.prova.id), { bloqueados: arrayUnion(em) });
    resDados.prova.bloqueados = [...new Set([...(resDados.prova.bloqueados || []), em])];
    if (andando) await updateDoc(doc(db, "tentativas", l.t.id), { finalizadaEm: serverTimestamp(), encerradaPor: "barrado" });
    toast(`${nome} foi barrado nesta prova.`, "ok");
    if (l) await recarregarTentativa(l.t.id); else desenharResultados();
  } catch (e) { toast("Não foi possível barrar. " + traduzirErro(e), "erro"); console.error(e); }
}
async function mudarEntrada(dados, msg) {
  try {
    await updateDoc(doc(db, "provas", resDados.prova.id), dados);
    const p = (await getDoc(doc(db, "provas", resDados.prova.id))).data();
    ["bloqueados", "liberadosEntrada", "entradaFechada", "entradaAte"].forEach(k => { resDados.prova[k] = p[k]; });
    toast(msg, "ok"); desenharResultados();
  } catch (e) { toast("Não foi possível mudar a entrada. " + traduzirErro(e), "erro"); console.error(e); }
}
function entradaFechadaAgora(p) { return p.entradaFechada === true || (p.entradaAte?.toMillis && Date.now() >= p.entradaAte.toMillis()); }
function entradaHTML() {
  if (!podeCuidar() || !resDados?.prova || ehInclusao()) return "";
  const p = resDados.prova, fechada = entradaFechadaAgora(p), blo = p.bloqueados || [], lib = p.liberadosEntrada || [];
  const nomeDe = em => alunosDaTurma(resDados.turma || { alunos: [] }).find(a => a.email === em)?.nome || em;
  const ate = p.entradaAte?.toDate ? p.entradaAte.toDate().toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";
  return `<div class="card secao-entrada"><h2>🚪 Entrada na prova <span class="meta-txt">${fechada ? "<b>fechada</b>: ninguém mais começa" : "aberta"}${ate ? ` · fecha às ${ate}` : ""}</span></h2>
    <p class="pequeno">Quem já começou continua normalmente. Barrado não abre a prova; atrasado só entra se você deixar.</p>
    <div class="linha-botoes">${fechada ? `<button class="leve mini" data-entrada="abrir">🔓 Reabrir entrada</button>` : `<button class="perigo mini" data-entrada="fechar">🔒 Fechar entrada agora</button>`}</div>
    ${blo.length ? `<p class="pequeno" style="margin-top:8px"><b>Barrados:</b> ${blo.map(em => `${esc(nomeDe(em))} <button class="leve mini" data-desbarrar="${esc(em)}">desfazer</button>`).join(" · ")}</p>` : ""}
    ${lib.length ? `<p class="pequeno"><b>Podem entrar mesmo com a entrada fechada:</b> ${lib.map(em => `${esc(nomeDe(em))} <button class="leve mini" data-tirarlib="${esc(em)}">tirar</button>`).join(" · ")}</p>` : ""}</div>`;
}
function ligarEntrada(raiz) {
  raiz.querySelectorAll("[data-entrada]").forEach(b => b.onclick = async () => {
    if (b.dataset.entrada === "fechar") {
      if (!(await confirmar("Fechar a entrada agora? Quem ainda não começou não consegue mais começar (você pode deixar um atrasado entrar pela lista \"Não fizeram\").", { titulo: "🔒 Fechar entrada", ok: "Fechar entrada" }))) return;
      mudarEntrada({ entradaFechada: true }, "Entrada fechada 🔒");
    } else mudarEntrada({ entradaFechada: false, entradaAte: null }, "Entrada reaberta 🔓");
  });
  raiz.querySelectorAll("[data-desbarrar]").forEach(b => b.onclick = () => mudarEntrada({ bloqueados: arrayRemove(b.dataset.desbarrar) }, "Aluno liberado de novo."));
  raiz.querySelectorAll("[data-tirarlib]").forEach(b => b.onclick = () => mudarEntrada({ liberadosEntrada: arrayRemove(b.dataset.tirarlib) }, "Pronto."));
  raiz.querySelectorAll("[data-barraremail]").forEach(b => b.onclick = () => barrarAluno(null, b.dataset.barraremail));
  raiz.querySelectorAll("[data-deixarentrar]").forEach(b => b.onclick = () => mudarEntrada({ liberadosEntrada: arrayUnion(b.dataset.deixarentrar), bloqueados: arrayRemove(b.dataset.deixarentrar) }, "Pode entrar ✅"));
}
// TIMER DE VOLTA: aluno fora da prova (foraDesde) perde 1 vida a cada prova.segundosVolta s. Quem estiver com o painel
// aberto cobra também (além da página do aluno e do servidor de 1 em 1 min), sempre pela mesma conta, em transação.
const cobrando = new Set();
export async function cobrarAusentes(linhas) {
  const p = resDados?.prova, n = Number(p?.segundosVolta ?? 5);
  if (!podeCuidar() || !p || !(n > 0) || p.permitirTrocaAba) return;
  for (const l of linhas) {
    const t = l.t, ms = t.foraDesde?.toMillis?.();
    if (t.finalizadaEm || !ms || t.teste || cobrando.has(t.id)) continue;
    if (Math.floor((Date.now() - ms) / 1000 / n) <= Number(t.foraCobradas || 0)) continue;
    cobrando.add(t.id);
    runTransaction(db, async tx => {
      const ref = doc(db, "tentativas", t.id), d = (await tx.get(ref)).data();
      const ini = d?.foraDesde?.toMillis?.();
      if (!d || d.finalizadaEm || !ini) return;
      const dev = Math.floor((Date.now() - ini) / 1000 / n), ja = Number(d.foraCobradas || 0);
      if (dev > ja) tx.update(ref, { foraCobradas: dev, trocasDeAba: increment(dev - ja) });
    }).catch(e => console.warn("timer de volta", e)).finally(() => cobrando.delete(t.id));
  }
}
naCarga(() => {
setInterval(() => { if (resDados && $("#rAoVivo").checked) cobrarAusentes(resDados.linhas); }, 5000);
});
export async function restaurarVidas(l) {
  if (!l) return;
  const v = vidasDe(l.t), perd = ehAdmin() ? perdidasDe(l.t.id) : [], nome = l.t.nome || l.t.email;
  const ok = await confirmar(`Devolver ${v ? `as ${v.lim} vidas` : "as vidas"} de ${nome}?${perd.length ? `\n\nAs ${perd.length} questão(ões) perdida(s) por sair da prova também voltam para o aluno responder.` : ""}\n\nA tela do aluno atualiza sozinha. O histórico de saídas continua no relatório.`,
    { titulo: "❤️ Restaurar vidas", ok: "Restaurar vidas" });
  if (!ok) return;
  try {
    const lote = writeBatch(db), n = l.t.trocasDeAba || 0;
    lote.update(doc(db, "tentativas", l.t.id), { trocasDeAba: 0, trocasDeAbaTotal: increment(n), vidasRestauradas: increment(1),
      vidasRestauradasEm: serverTimestamp(), vidasRestauradasPor: eu.email, foraDesde: null, fora: false });   // para o timer de volta de quem fechou a página
    lotePerdidas(lote, l.t.id);
    await lote.commit();
    toast(`Vidas de ${nome} restauradas ❤️`, "ok");
    await recarregarTentativa(l.t.id);
  } catch (e) { toast("Não foi possível restaurar as vidas. " + traduzirErro(e), "erro"); console.error(e); }
}
// mais minutos só para este aluno (ex.: caiu a internet). A tela dele atualiza o cronômetro sozinha.
export async function maisTempo(l) {
  if (!l || l.t.finalizadaEm) return;
  const nome = l.t.nome || l.t.email, ja = Number(l.t.minutosExtras || 0);
  let min = 10;
  const ok = await modal({
    titulo: `⏱ Mais tempo para ${nome}`, ok: "Dar mais tempo", cancelar: "Cancelar",
    conteudo: `<label for="mtMin">Minutos a mais</label><input type="number" id="mtMin" min="1" max="240" step="1" value="10">
      <p class="pequeno">${ja ? `Já recebeu ${ja} min a mais. ` : ""}O cronômetro do aluno atualiza sozinho. Se o tempo dele já acabou e a prova foi finalizada, use <b>Reabrir prova</b>.</p>`,
    antesDeConfirmar: caixa => {
      const v = Math.round(Number(caixa.querySelector("#mtMin")?.value || 0));
      if (!(v >= 1 && v <= 240)) { toast("Escolha de 1 a 240 minutos.", "erro"); return false; }
      min = v;
    }
  });
  if (!ok) return;
  try {
    await updateDoc(doc(db, "tentativas", l.t.id), { minutosExtras: increment(min) });
    toast(`+${min} min para ${nome} ⏱`, "ok");
    await recarregarTentativa(l.t.id);
  } catch (e) { toast("Não foi possível dar mais tempo. " + traduzirErro(e), "erro"); console.error(e); }
}
// +1 vida: primeiro reacende um coração perdido; com todos cheios, dá uma vida a mais (aumenta o total).
// O coração reacendido continua no histórico (soma em trocasDeAbaTotal), como no Restaurar vidas.
export async function vidaExtra(l) {
  if (!l) return;
  const v = vidasDe(l.t), nome = l.t.nome || l.t.email, reacender = !!v && v.usadas > 0 && (l.t.trocasDeAba || 0) > 0;
  try {
    await updateDoc(doc(db, "tentativas", l.t.id), reacender ? { trocasDeAba: increment(-1), trocasDeAbaTotal: increment(1) } : { vidasExtras: increment(1) });
    toast(reacender ? `+1 vida para ${nome}: ${v.restam + 1} de ${v.lim} ❤️` : `+1 vida extra para ${nome}: ${v ? `${v.lim + 1} vidas` : "1 vida"} ❤️`, "ok");
    await recarregarTentativa(l.t.id);
  } catch (e) { toast("Não foi possível dar a vida. " + traduzirErro(e), "erro"); console.error(e); }
}
// tira uma vida: primeiro as extras que o professor deu; depois conta como uma saída (o coração apaga na tela do aluno).
// A última vida não é tirada por aqui: zerar sem encerrar deixaria o aluno na prova sem vidas (use Encerrar prova).
export async function tirarVida(l) {
  if (!l) return;
  const v = vidasDe(l.t), nome = l.t.nome || l.t.email;
  if (!v || v.restam <= 1) return toast("Resta só 1 vida. Para tirar a prova do aluno, use Encerrar prova.", "erro");
  if (!(await confirmar(`Tirar 1 vida de ${nome}? Fica com ${v.restam - 1} de ${v.lim - (v.extras ? 1 : 0)}.`, { titulo: "Tirar 1 vida", ok: "Tirar vida", perigo: true }))) return;
  try {
    await updateDoc(doc(db, "tentativas", l.t.id), v.extras ? { vidasExtras: increment(-1) } : { trocasDeAba: increment(1) });
    toast(`−1 vida para ${nome}`, "ok");
    await recarregarTentativa(l.t.id);
  } catch (e) { toast("Não foi possível tirar a vida. " + traduzirErro(e), "erro"); console.error(e); }
}
// encerra a prova de um ou mais alunos (as respostas já enviadas valem; as outras ficam em branco).
// Grava como se o aluno tivesse finalizado: a partir daí as regras não aceitam mais respostas dele.
export async function encerrarProvas(ls, { todos = false } = {}) {
  ls = ls.filter(l => l && !l.t.finalizadaEm);
  if (!ls.length) return toast("Nenhum aluno com a prova em andamento.", "erro");
  const p = resDados.prova, nomes = ls.map(l => l.t.nome || l.t.email);
  let fecharProva = false;
  const ok = await modal({
    titulo: todos ? `⛔ Encerrar a prova de todos (${ls.length})` : `⛔ Encerrar a prova de ${nomes[0]}`, ok: "Encerrar", cancelar: "Cancelar", perigo: true,
    conteudo: `<p>${todos ? `Os <b>${ls.length} alunos</b> com a prova em andamento terminam agora` : `<b>${esc(nomes[0])}</b> termina agora`}: valem as respostas já enviadas, as outras ficam em branco.</p>
      <p class="pequeno">Se a tela do aluno ainda mostrar a questão, ao tentar enviar ou finalizar ela passa para o fim da prova. Dá para desfazer com <b>Reabrir prova</b>.</p>
      ${todos && p.liberada ? `<label class="check"><input type="checkbox" id="encFechar" checked> Fechar a prova também (ninguém mais começa)</label>` : ""}`,
    antesDeConfirmar: caixa => { fecharProva = !!caixa.querySelector("#encFechar")?.checked; }
  });
  if (!ok) return;
  try {
    for (let i = 0; i < ls.length; i += 400) {
      const lote = writeBatch(db);
      ls.slice(i, i + 400).forEach(l => {
        const dados = { finalizadaEm: serverTimestamp(), encerradaPor: "professor", indiceAtual: (l.t.questoesIds || []).length };
        const ini = l.t.iniciadaEm?.toMillis?.();
        if (ini) dados.tempoTotalSegundos = Math.max(0, Math.round((Date.now() - ini) / 1000));
        lote.update(doc(db, "tentativas", l.t.id), dados);
      });
      await lote.commit();
    }
    if (fecharProva) await updateDoc(doc(db, "provas", p.id), { liberada: false }).then(() => { p.liberada = false; })
      .catch(e => toast("As provas foram encerradas, mas não deu para fechar a prova. Feche na aba Provas. " + traduzirErro(e), "erro"));
    toast(ls.length === 1 ? `Prova de ${nomes[0]} encerrada` : `${ls.length} provas encerradas`, "ok");
    if (!$("#rAoVivo").checked) carregarResultados();
  } catch (e) { toast("Não foi possível encerrar. " + traduzirErro(e), "erro"); console.error(e); }
}
// apaga sinais registrados por engano (ex.: o carregador caiu no ESC), durante ou depois da prova, sem mexer nas respostas.
// Some do relatório, do chip "Sinais" e das conquistas do aluno, como se não tivesse acontecido.
// Vidas perdidas (trocas de aba e saídas da tela cheia contam vida): apagar devolve as vidas. Com a prova em andamento,
// a tela do aluno atualiza sozinha; se a prova foi encerrada porque as vidas acabaram, ela continua encerrada (use Reabrir prova).
export async function apagarSinais(l) {
  if (!l) return;
  const nome = l.t.nome || l.t.email, s = l.sinais;
  const tipos = [
    { k: "abas", n: s.abasPermitido ? 0 : s.abas, rot: "🔀 Vidas perdidas (troca de aba/janela ou saída da tela cheia)" },
    { k: "tela", n: s.telaCheia, rot: "⛶ Saídas da tela cheia (registro)" },
    { k: "colar", n: s.colar, rot: "📋 Tentativas de colar" }
  ].filter(x => x.n > 0);
  if (!tipos.length) return toast(`${nome} não tem sinais nesta prova.`, "ok");
  const escolha = {};
  const ok = await modal({
    titulo: `🧹 Excluir sinais de ${nome}`, ok: "Excluir", cancelar: "Cancelar",
    conteudo: `<p>Os sinais excluídos somem do histórico, como se não tivessem acontecido. As respostas e a nota não mudam.</p>
      ${tipos.map(x => `<label for="as_${x.k}" style="margin-top:10px">${x.rot}: <b>${x.n}</b>. Quantos excluir</label><input type="number" id="as_${x.k}" min="0" max="${x.n}" step="1" value="${x.n}">`).join("")}
      ${!l.t.finalizadaEm && tipos.some(x => x.k === "abas") ? `<p class="pequeno">A prova está em andamento: excluir vidas perdidas devolve as vidas ao aluno (a tela dele atualiza sozinha).</p>` : ""}
      ${l.t.encerradaPor === "trocasDeAba" ? `<div class="aviso-box erro" style="margin-top:12px">A prova foi <b>encerrada porque as vidas acabaram</b>. Excluir os sinais não reabre a prova: para o aluno continuar, use <b>Reabrir prova</b>.</div>` : ""}`,
    antesDeConfirmar: caixa => {
      for (const x of tipos) {
        const v = Math.round(Number(caixa.querySelector("#as_" + x.k)?.value ?? x.n));
        if (!(v >= 0 && v <= x.n)) { toast(`Escolha de 0 a ${x.n}.`, "erro"); return false; }
        escolha[x.k] = v;
      }
      if (!Object.values(escolha).some(Boolean)) { toast("Escolha pelo menos 1 sinal para excluir.", "erro"); return false; }
    }
  });
  if (!ok) return;
  const dados = {};
  if (escolha.abas) {   // tira primeiro do contador atual e depois do acumulado (o que foi zerado ao perder questão ou restaurar)
    const atual = l.t.trocasDeAba || 0, doAtual = Math.min(atual, escolha.abas), doAcum = escolha.abas - doAtual;
    dados.trocasDeAba = atual - doAtual;
    if (doAcum) dados.trocasDeAbaTotal = Math.max(0, (l.t.trocasDeAbaTotal || 0) - doAcum);
  }
  if (escolha.tela) dados.saidasTelaCheia = Math.max(0, (l.t.saidasTelaCheia || 0) - escolha.tela);
  if (escolha.colar) dados.tentativasColar = Math.max(0, (l.t.tentativasColar || 0) - escolha.colar);
  try {
    await updateDoc(doc(db, "tentativas", l.t.id), dados);
    toast(`Sinais de ${nome} excluídos 🧹`, "ok");
    await recarregarTentativa(l.t.id);
  } catch (e) { toast("Não foi possível excluir os sinais. " + traduzirErro(e), "erro"); console.error(e); }
}
export async function reabrirProva(l) {
  if (!l) return;
  const p = resDados.prova, nome = l.t.nome || l.t.email, perd = ehAdmin() ? perdidasDe(l.t.id) : [], temTempo = Number(p.tempoMinutos) > 0;
  const motivo = l.t.encerradaPor === "trocasDeAba" ? "A prova foi encerrada porque as vidas acabaram."
    : l.t.encerradaPor === "professor" ? "A prova foi encerrada pelo professor."
    : l.t.encerradaPor === "aluno" ? "O próprio aluno encerrou a prova com questões em branco." : "O aluno já tinha finalizado a prova (ou o tempo acabou).";
  let devolver = true, min = 10;
  const ok = await modal({
    titulo: `↩ Reabrir a prova de ${nome}`, ok: "Reabrir prova", cancelar: "Cancelar",
    conteudo: `<p>${esc(motivo)} Reabrindo, o aluno <b>continua de onde parou</b>, com as respostas já enviadas, e recebe as vidas de volta. Se a tela dele estiver no fim da prova, é só abrir a prova de novo e clicar em Continuar.</p>
      ${perd.length ? `<label class="check"><input type="checkbox" id="rbPerdidas" checked> Devolver as ${perd.length} questão(ões) perdida(s) por sair da prova</label>` : ""}
      ${temTempo ? `<label for="rbMin" style="margin-top:12px">Tempo para terminar, a partir de agora (min)</label><input type="number" id="rbMin" min="1" step="1" value="${Math.max(5, Math.min(Number(p.tempoMinutos), 30))}">` : ""}
      ${p.liberada ? "" : `<div class="aviso-box erro" style="margin-top:12px">A prova está <b>fechada</b> na aba Provas: o aluno só consegue continuar depois que você liberar de novo.</div>`}
      ${l.t.encerradaPor ? "" : `<p class="pequeno">Atenção: depois de finalizar, o sistema libera o gabarito para o aluno ler. Ao reabrir, o gabarito volta a ficar fechado, mas use isto só quando fizer sentido (ex.: aluno com TEA, queda de internet).</p>`}`,
    antesDeConfirmar: caixa => {
      devolver = caixa.querySelector("#rbPerdidas")?.checked !== false;
      min = Math.max(1, Math.round(Number(caixa.querySelector("#rbMin")?.value || 10)));
    }
  });
  if (!ok) return;
  try {
    const dados = { finalizadaEm: null, encerradaPor: deleteField(), indiceAtual: 0, trocasDeAba: 0, trocasDeAbaTotal: increment(l.t.trocasDeAba || 0),
      tempoTotalSegundos: deleteField(), acertos: deleteField(), totalQuestoes: deleteField(), nota: deleteField(), notaPrevia: null, aguardandoCorrecao: 0,
      reabertaEm: serverTimestamp(), reabertaPor: eu.email, vidasRestauradasEm: serverTimestamp(), vidasRestauradasPor: eu.email,
      foraDesde: null, fora: false, foraCobradas: 0, pausaDesde: null };   // sem isto o timer de volta cobra todo o tempo fechado e encerra de novo
    if (temTempo) {
      const ini = l.t.iniciadaEm?.toMillis?.() || Date.now(), fimNovo = Date.now() + min * 60000;
      dados.minutosExtras = Math.max(0, Math.ceil((fimNovo - ini) / 60000) - Number(p.tempoMinutos));
    }
    const lote = writeBatch(db);
    lote.update(doc(db, "tentativas", l.t.id), dados);
    if (devolver) lotePerdidas(lote, l.t.id);
    await lote.commit();
    // o gabarito volta a ficar fechado (um por vez: marcador que não existe não derruba a reabertura)
    await Promise.allSettled((l.t.questoesIds || []).map(q => deleteDoc(doc(db, "marcadores", `${l.t.uid}_${q}`))));
    toast(`Prova de ${nome} reaberta ↩`, "ok");
    await recarregarTentativa(l.t.id);
  } catch (e) { toast("Não foi possível reabrir a prova. " + traduzirErro(e), "erro"); console.error(e); }
}

// ---------- visão em cartões: um cartão por aluno (bom para acompanhar a prova ao vivo) ----------
// situação do aluno na tabela: um chip só, o que mais pede atenção
function chipSituacao(l) {
  if (l.t.encerradaPor === "trocasDeAba") return `<span class="chip err"><span class="e" aria-hidden="true">⛔</span>Sem vidas</span>`;
  if (!l.t.finalizadaEm) return `<span class="chip info"><span class="e" aria-hidden="true">⏳</span>Em andamento</span>`;
  if (l.temSinal) return `<span class="chip err"><span class="e" aria-hidden="true">⚠</span>Sinais</span>`;
  if (l.revisar) return `<span class="chip warn"><span class="e" aria-hidden="true">🟡</span>A revisar${l.revisar > 1 ? ` · ${l.revisar}` : ""}</span>`;
  return `<span class="chip ok"><span class="e" aria-hidden="true">✅</span>Finalizou</span>`;
}
// o que importa acompanhar ao vivo fica logo abaixo do chip: vidas, sinais, perdidas e respostas rápidas
function extrasSituacao(l) {
  const v = vidasDe(l.t), x = [];
  if (v && !l.t.finalizadaEm) x.push(coracoesHTML(v));
  if (l.t.pausas) x.push(pausaHTML(l.t));
  if (l.temSinal) x.push(sinaisHTML(l.sinais));
  const oc = ocorrenciasAtivas(l.t);
  if (oc.length) x.push(`<span class="chip err" title="${esc(oc.map(o => `${MOTIVOS[o.motivo] || o.motivo} (${textoAjuste(o)}): ${o.texto}`).join(" · "))}">📋 ${pl(oc.length, "ocorrência")}</span>`);
  const aviso = chipAviso(l.t);
  if (aviso) x.push(aviso);
  if (l.perdidas) x.push(`<span>${pl(l.perdidas, "perdida")}</span>`);
  const temasRec = temasDoAlunoNaRec(resDados?.prova, l.t.email);
  if (temasRec) x.push(`<span class="chip info" title="Temas da recuperação dele: ${esc(temasRec.join(" · "))}">${temasRec.length === 1 ? "1 tema dele" : `${temasRec.length} temas dele`}</span>`);
  const mao = resDados?.prova?.adicionadosMao?.[String(l.t.email || "").toLowerCase()];
  if (mao) x.push(`<span class="chip warn" title="Adicionado à mão por ${esc(mao.por || "")}">adicionado à mão</span>`);
  if (l.rapidas) x.push(`<span title="Respostas enviadas em menos de ${RAPIDO} segundos">${pl(l.rapidas, "rápida")}</span>`);
  if (l.t.vidasRestauradas) x.push(`<span title="Vezes que o professor restaurou as vidas">${pl(l.t.vidasRestauradas, "restauração", "restaurações")}</span>`);
  return x.length ? `<div class="res-extra">${x.join("")}</div>` : "";
}
// atalhos fixos na linha (mesmos data-* do menu ⋯; Barrar e Encerrar ficam só no menu, para não clicar sem querer)
function atalhosLinha(l) {
  if (!podeCuidar()) return "";
  const bt = (attr, txt, titulo, off = false) => `<button type="button" class="leve mini" ${attr}="${l.t.id}" title="${titulo}"${off ? " disabled" : ""}>${txt}</button>`;
  if (l.t.finalizadaEm) return (podeEditar() ? bt("data-ocorrencia", "📋 Ocorrência", "Registrar que colou ou ajudou alguém e ajustar a nota") : "")
    + bt("data-reabrir", "🔓 Reabrir prova", "Volta a prova para o aluno continuar de onde parou");
  const v = vidasDe(l.t);
  return (podeEditar() ? bt("data-avisar", "📣 Avisar", "Abre um aviso na tela do aluno agora") : "") + (v ? bt("data-vrest", "❤️ Restaurar", "Devolve todas as vidas", !(v.usadas || l.perdidas)) + bt("data-vmais", "+1 vida", "Dá ou reacende uma vida") : "")
    + (Number(resDados.prova.tempoMinutos) > 0 ? bt("data-tempo", "⏱ + tempo", "Mais minutos só para este aluno") : "")
    + bt("data-recarregar", "🔄 Atualizar", "Atualiza a página do aluno sem tirar vida");
}
function tabelaHTML(lista, prefixo) {
  return `<div class="tabela sem-borda tabela-alunos"><table><thead><tr><th>Aluno</th><th>Situação</th><th>Acertos</th><th>Nota</th><th><span class="sr-only">Ações</span></th></tr></thead><tbody>` +
    lista.map(l => {
      const acertos = l.itens.filter(x => x.status === "certa" || Number(x.pontos) > Number(x.peso || 1) / 2).length, itens = acoesVidaItens(l) + (ehAdmin() && prefixo === "aluno" ? "<hr>" + itemMenu({ i: "trash", t: "Excluir tentativa", perigo: true, attrs: `data-reset="${l.t.id}" title="Excluir a tentativa (o aluno pode refazer)"` }) : "");
      const fechada = l.t.nota !== undefined ? `fechada: ${l.t.nota}` : l.t.notaPrevia !== null && l.t.notaPrevia !== undefined ? `prévia: ${l.t.notaPrevia}` : "";
      const obsAda = l.t.obsAcessibilidade?.adaptacoes?.length;
      return `<tr><td><span class="aluno-celula"><span class="avatar-p">${esc(iniciais(l.t.nome || l.t.email))}</span><span class="ac-texto"><b>${esc(l.t.nome || l.t.email)}</b><span>${esc(l.t.email)}</span>${obsAda ? ` <span class="tag nota" title="${obsAda} adaptação(ões) registrada(s)">♿</span>` : ""}</span></span></td>
      <td>${chipSituacao(l)}${extrasSituacao(l)}</td>
      <td class="res-acertos" title="Início: ${esc(dataBR(l.t.iniciadaEm))} · tempo: ${esc(fmtTempo(l.tempo))}">${acertos} de ${l.itens.length}</td>
      <td><span class="res-nota ${l.nota >= 50 ? "boa" : "baixa"}"${fechada ? ` title="${esc(fechada)}"` : ""}>${String(l.nota).replace(".", ",")}</span>${textoConvertida(resDados.prova, l.t.email, l.nota) ? `<br><span class="pequeno" title="${tipoRec(resDados.prova, l.t.email)}: nota final">→ <b>${textoConvertida(resDados.prova, l.t.email, l.nota)}</b> (${tipoRec(resDados.prova, l.t.email)})</span>` : ""}</td>
      <td class="td-acoes"><span class="atalhos-linha">${atalhosLinha(l)}</span> <button class="leve mini" data-ver="${l.t.id}">${ic("eye", { size: 16 })}Ver</button> ${itens ? menuHTML({ aria: `Mais ações: ${l.t.nome || l.t.email}`, itensHTML: itens }) : ""}</td></tr>`;
    }).join("") + `</tbody></table></div>`;
}
// em "Não fizeram": barrar quem faltou (não abre a prova) ou deixar um atrasado entrar com a entrada fechada
function botoesEntrada(email) {
  const p = resDados.prova, em = String(email).toLowerCase();
  if ((p.bloqueados || []).includes(em)) return ` <span class="tag erro">🚫 barrado</span> <button class="leve mini" data-desbarrar="${esc(em)}">desfazer</button>`;
  const lib = (p.liberadosEntrada || []).includes(em);
  return ` <button class="leve mini" data-barraremail="${esc(em)}" title="Este aluno não consegue abrir a prova">🚫 Barrar</button>` +
    (entradaFechadaAgora(p) && !lib ? ` <button class="leve mini" data-deixarentrar="${esc(em)}" title="Entrada fechada: deixa só este aluno começar">🚪 Deixar entrar</button>` : lib ? ` <span class="tag ok">pode entrar</span>` : "");
}
export function desenharResultados() {
  const { linhas, testes } = resDados;
  const fin = linhas.filter(l => l.t.finalizadaEm), comSinal = linhas.filter(l => l.temSinal).length, media = fin.length ? (fin.reduce((s, l) => s + l.nota, 0) / fin.length).toFixed(1) : "—";
  const revisar = linhas.reduce((s, l) => s + l.revisar, 0);
  $("#resAcoes").classList.remove("oculto");
  { const andando = resDados.linhas.filter(l => !l.t.finalizadaEm).length, be = $("#btnEncerrarTodas");
    be.classList.toggle("oculto", !podeCuidar() || !andando); be.textContent = `⛔ Encerrar todas (${andando})`;
    $("#btnAtualizarTodas").classList.toggle("oculto", !podeCuidar() || !andando);
    $("#btnAvisarTodas").classList.toggle("oculto", !podeEditar() || !andando);
    $("#btnTempoTodas").classList.toggle("oculto", !podeCuidar() || !andando || !(Number(resDados.prova.tempoMinutos) > 0)); }
  $("#resResumo").innerHTML = statTiles([{ v: String(media).replace(".", ","), r: "média da turma" }, { v: `${fin.length} / ${linhas.length}`, r: "finalizaram" },
    { v: revisar, r: "respostas a revisar", tom: revisar ? "aviso" : "" }, { v: comSinal, r: "com sinais de aba, tela cheia ou colar", tom: comSinal ? "erro" : "" }]);
  pintarResumoIA(revisar);
  // contagem em cada chip de situação
  const nSit = { "": linhas.length, finalizou: fin.length, andamento: linhas.length - fin.length, revisar: linhas.filter(l => l.revisar).length, sinais: comSinal };
  SITUACOES.forEach(o => { o.t = o.t.split(" · ")[0] + (nSit[o.v] !== undefined ? ` · ${nSit[o.v]}` : ""); });
  chipsSituacao.definir($("#rSituacao").value);
  const mostrarTestes = emTeste;
  const vis = filtrarLinhas(linhas);
  const vis0 = vis;
  let html = linhas.length ? `<div class="card sem-padding">${!vis0.length ? vazio({ e: "🔎", texto: "Nenhum aluno com esse filtro." }) : tabelaHTML(vis0, "aluno")}</div>` : `<div class="card">${vazio({ e: "⏳", texto: "Nenhum aluno fez esta prova ainda." })}</div>`;
  html = entradaHTML() + html;
  if (resDados.turma) {
    const fizeram = new Set(linhas.map(l => String(l.t.email || "").toLowerCase()));
    // recuperação/substitutiva: só quem foi colocado nela (alunosEmails); somativa normal: a turma toda
    const daRec = Array.isArray(resDados.prova.alunosEmails) ? new Set(resDados.prova.alunosEmails.map(e => String(e).toLowerCase())) : null;
    const daTurma = alunosDaTurma(resDados.turma);
    const todos = daRec ? [...daRec].map(e => ({ ...(daTurma.find(a => String(a.email || "").toLowerCase() === e) || { nome: "" }), email: e })) : daTurma;
    const faltam = todos.filter(a => !a.email || !fizeram.has(a.email));
    html += `<div class="card secao-faltam"><h2>Não fizeram <span class="meta-txt">${faltam.length} de ${todos.length} ${daRec ? "em recuperação" : `da turma ${esc(resDados.turma.nome)}`}</span></h2>` +
      (faltam.length ? `<ul class="lista-faltam">${faltam.map(a => `<li>${esc(a.nome || a.email)}${a.nome && a.email ? ` <span class="pequeno">${esc(a.email)}</span>` : ""}${!a.email ? ` <span class="pequeno">— ainda não entrou no sistema</span>` : ""}${a.email && podeCuidar() ? botoesEntrada(a.email) : ""}</li>`).join("")}</ul>` : `<p class="help">${daRec ? "Todos os alunos da recuperação começaram a prova." : "Todos os alunos da turma começaram a prova."}</p>`) + `</div>`;
  } else if (resDados.prova.turmaId) html += `<div class="card"><p class="pequeno">A turma desta prova não foi encontrada (excluída?). Escolha outra em Provas → Editar.</p></div>`;
  if (mostrarTestes) html += `<div class="card secao-testes"><h2>Testes da equipe <span class="meta-txt">não entram na média, no CSV, nos PDFs nem em "Fechar notas"</span></h2>${testes.length ? tabelaHTML(testes, "teste") : `<p class="pequeno">Nenhuma tentativa de teste nesta prova. Abra <b>Testar como aluno</b> na aba Provas.</p>`}</div>`;
  // preserva o detalhe aberto (e o que o professor estiver digitando nele)
  const box = $("#resDetalhe");
  const digitando = box && box.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName);
  const detalheAntigo = box ? box.innerHTML : "";
  $("#resTabela").innerHTML = html + `<div id="resDetalhe"></div>`;
  if (detalheId && [...linhas, ...testes].some(l => l.t.id === detalheId)) {
    if (digitando) $("#resDetalhe").innerHTML = detalheAntigo;   // não exclui a correção em andamento
    else verAluno(detalheId, false);
  }
  document.querySelectorAll("[data-ver]").forEach(b => b.onclick = () => verAluno(b.dataset.ver));
  ligarAcoesVida($("#resTabela"));
  ligarEntrada($("#resTabela"));
  document.querySelectorAll("[data-reset]").forEach(b => b.onclick = async () => {
    const l = linhas.find(x => x.t.id === b.dataset.reset);
    if (!(await confirmar(`Excluir a tentativa de ${l.t.nome || l.t.email}? A pessoa poderá fazer a prova de novo (com novo sorteio).`, { titulo: "Excluir tentativa", ok: "Excluir", perigo: true }))) return;
    const lote = writeBatch(db);
    (await getDocs(collection(db, "tentativas", l.t.id, "respostas"))).forEach(d => lote.delete(d.ref));
    (await getDocs(collection(db, "tentativas", l.t.id, "correcoes"))).forEach(d => lote.delete(d.ref));
    (await getDocs(collection(db, "tentativas", l.t.id, "saidas"))).forEach(d => lote.delete(d.ref));
    for (const qid of l.t.questoesIds) lote.delete(doc(db, "marcadores", `${l.t.uid}_${qid}`));
    lote.delete(doc(db, "tentativas", l.t.id)); await lote.commit(); toast("Tentativa excluída", "ok");
    if (!$("#rAoVivo").checked) carregarResultados();
  });
}
function verAluno(id, rolar = true) {
  const l = [...resDados.linhas, ...resDados.testes].find(x => x.t.id === id), box = $("#resDetalhe");
  if (!l || !box) return;
  // ao vivo: acompanha as respostas da tentativa aberta
  if (detalheId !== id || (!ouvinteDetalhe && $("#rAoVivo").checked)) {
    if (ouvinteDetalhe) { ouvinteDetalhe(); setOuvinteDetalhe(null); }
    setDetalheId(id);
    if ($("#rAoVivo").checked) setOuvinteDetalhe(onSnapshot(collection(db, "tentativas", id, "respostas"), snap => {
      const c = cacheTent.get(id); if (!c) return;
      c.resp = {}; snap.forEach(x => c.resp[x.id] = x.data());
      montarResultados();
    }, e => console.warn("detalhe ao vivo parou", e)));
  }
  const lim = limiteSaidas(resDados.prova);
  box.innerHTML = `<div class="card"><div class="linha"><h2 style="flex:3">${l.t.teste ? "🧪 " : ""}${esc(l.t.nome || l.t.email)} — ${l.nota}/100 (${l.pts} de ${l.max} pontos)${textoConvertida(resDados.prova, l.t.email, l.nota) ? ` → ${textoConvertida(resDados.prova, l.t.email, l.nota)} (${tipoRec(resDados.prova, l.t.email)})` : ""}</h2><button class="leve mini" id="btnPDFAluno" style="flex:0 0 auto">PDF deste aluno</button></div>
    ${vidasDe(l.t) || podeEditar() ? `<div class="linha acoes detalhe-vidas">${vidasDe(l.t) ? `<span>Vidas: ${coracoesHTML(vidasDe(l.t))}${pausaHTML(l.t)}</span>` : ""}${acoesVidaHTML(l)}</div>` : ""}
    ${ocorrenciasProfessorHTML(l, podeEditar())}
    ${temasDoAlunoNaRec(resDados.prova, l.t.email) ? `<p class="pequeno"><b>Temas da recuperação dele:</b> ${temasDoAlunoNaRec(resDados.prova, l.t.email).map(esc).join(" · ")}</p>` : ""}<p class="pequeno">Tempo total: <b>${fmtTempo(l.tempo)}</b> · ${sinaisHTML(l.sinais)}${lim ? ` · vidas perdidas <b>${l.sinais.abas}</b>${l.t.vidasRestauradas ? ` · restauradas ${l.t.vidasRestauradas}×` : ""}` : ""}${l.t.reabertaEm ? ` · <span class="tag nota">↩ reaberta por ${esc(l.t.reabertaPor || "professor")}</span>` : ""}
      ${l.t.encerradaPor === "trocasDeAba" ? ` · <span class="tag erro">⛔ encerrada: limite de saídas atingido</span>` : ""}${l.t.encerradaPor === "professor" ? ` · <span class="tag erro">⛔ encerrada pelo professor</span>` : ""}${l.t.encerradaPor === "aluno" ? ` · <span class="tag aviso">⏹ o aluno encerrou com questões em branco</span>` : ""}${l.perdidas ? ` · <span class="tag erro">⛔ ${l.perdidas} questão(ões) perdida(s)</span>` : ""}</p>` + l.itens.map(x => {
    const rapida = x.r !== undefined && !x.perdida && typeof x.segundos === "number" && x.segundos < RAPIDO;
    const tempo = typeof x.segundos === "number" ? `<span class="tag ${rapida ? "erro" : ""}" title="Tempo entre a questão aparecer e a resposta ser enviada">⏱ ${fmtTempo(x.segundos)}${rapida ? ` · menos de ${RAPIDO} s` : ""}</span>` : "";
    const dicaTag = l.t.dicas?.[x.qid] ? ` <span class="tag aviso" title="${esc(l.t.dicas[x.qid].texto || "")}">💡 pediu dica</span>` : "";
    const fmt = temFormato(x.q), bloco = t => `<span class="resp-formato">${esc(t).replace(/\n/g, "<br>")}</span>`;
    const sua = x.perdida ? "<i>perdida por sair da prova</i>" : x.r === undefined ? "<i>não respondida</i>" : x.q.tipo === "sql" ? bloco(textoRespostaSql(x.q, x.r)) : x.q.tipo === "web" ? bloco(textoRespostaWeb(x.q, x.r)) : x.q.tipo === "diagrama" ? bloco(textoRespostaDiagrama(x.q, x.r)) + ` <button type="button" class="leve mini" data-verdiag="${x.qid}">📐 Ver diagrama</button>` : fmt ? bloco(textoResposta(x.q, x.r)) : x.q.tipo === "alternativa" ? esc(x.q.alternativas?.[x.r] ?? x.r) : `<span class="mono">${esc(x.r)}</span>`;
    const certa = x.q.tipo === "diagrama" ? bloco(textoGabaritoDiagrama(x.q, x.g)) + (x.q.diagrama === "rede" ? "" : ` <button type="button" class="leve mini" data-verdiag="${x.qid}" data-gab="1">📐 Ver gabarito</button>`) : x.q.tipo === "sql" ? bloco(tarefasDe(x.q, x.r).map((t, k) => `Tarefa ${k + 1}: ${x.g.tarefas?.[t.id]?.sql || "—"}`).join("\n")) : fmt ? (x.g.chave ? bloco(textoChave(x.q, x.g)) + ` <span class="tag nota">${FORMATOS[x.q.formato].icone} ${esc(FORMATOS[x.q.formato].nome)}</span>` : "—") : x.q.tipo === "alternativa" ? esc(x.q.alternativas?.[x.g.correta] ?? "—") : esc((x.g.respostasAceitas || [])[0] || (x.g.palavrasChave || []).join(" + "));
    const manual = podeEditar() && ["dissertativa", "sql", "web", "diagrama"].includes(x.q.tipo) && !x.perdida ? `<div class="linha" style="margin-top:6px"><div style="flex:0 0 120px"><label>Pontos (0–${x.peso})</label><input type="number" min="0" max="${x.peso}" step="0.25" value="${x.pontos}" id="pt_${x.qid}"></div><div><label>Comentário para o aluno</label><input type="text" id="cm_${x.qid}" value="${esc(x.comentario)}"></div><div style="flex:0 0 120px;align-self:flex-end"><button class="mini" data-corr="${x.qid}">Salvar</button></div></div>` : "";
    const rot = ROTULOS[x.status] || ROTULOS.revisar;
    return `<div class="feedback bloco ${x.status === "certa" ? "certa" : ["errada", "perdida", "em_branco"].includes(x.status) ? "errada" : "revisar"}"><div class="linha acoes"><b>Q${x.n}</b> <span class="tag ${rot[0]}">${rot[1]} · ${x.pontos}/${x.peso}${x.manual ? " · manual" : ""}</span>${x.ia ? `<span class="tag nota" title="Corrigida pela IA — confira e ajuste se precisar">🤖 IA</span>` : ""}${errosIA.has(l.t.id + "/" + x.qid) ? `<span class="tag erro ia-erro">⚠ IA: ${esc(errosIA.get(l.t.id + "/" + x.qid))}</span>` : ""}${tempo}</div>
      <div class="enunciado pequeno">${esc(x.q.enunciado)}</div>${avisoQuestaoHTML(resDados.revMap?.get(x.qid), l.t, x.status !== "certa")}<p><b>Resposta do aluno:</b> ${sua}${typeof dicaTag === "string" ? dicaTag : ""}<br><b>Esperada:</b> ${certa}</p>${manual}</div>`;
  }).join("") + `<div id="saidasDetalhe" class="bloco pequeno" style="margin-top:8px"><span class="texto-suave">Carregando saídas…</span></div>${podeCuidar() && (ehInclusao() || resDados.acessEmails?.has(String(l.t.email || "").toLowerCase()) || l.t.obsAcessibilidade) ? obsAcessHTML(l) : ""}</div>`;
  if (rolar) box.scrollIntoView({ behavior: "smooth" });
  ligarRevisar(box);
  $("#btnPDFAluno").onclick = () => abrirImpressao(`Boletim — ${resDados.prova.titulo}`, boletimHTML(l));
  ligarAcoesVida(box);
  box.querySelectorAll("[data-oc-cancelar]").forEach(b => b.onclick = async () => { if (await cancelarOcorrencia(l, b.dataset.ocCancelar, eu)) await recarregarTentativa(l.t.id); });
  // diagrama (casos de uso, brModelo…): abre o desenho do aluno ou o gabarito só para ver
  box.querySelectorAll("[data-verdiag]").forEach(b => b.onclick = async () => {
    const x = l.itens.find(i => i.qid === b.dataset.verdiag); if (!x) return;
    const { montarDiagramaProva } = await import("./diagrama-prova.js?v=20261218a");
    let api = null;
    await modal({ titulo: b.dataset.gab ? `Gabarito — Q${x.n}` : `Diagrama do aluno — Q${x.n}`, conteudo: '<div class="diag-modal-host"></div>', largo: true, ok: "Fechar",
      aoAbrir: c => { api = montarDiagramaProva(c.querySelector(".diag-modal-host"), { questao: x.q, valor: b.dataset.gab ? x.g.diagrama : x.r, somenteLeitura: true }); } });
    api?.destruir?.();
  });
  box.querySelectorAll("[data-corr]").forEach(b => b.onclick = async () => {
    const qid = b.dataset.corr, pontos = Number($("#pt_" + qid).value), comentario = $("#cm_" + qid).value.trim();
    if (!(await confirmar(`Salvar a correção desta questão com ${pontos} ponto(s) para ${l.t.nome || l.t.email}?`, { titulo: "Salvar correção", ok: "Salvar" }))) return;
    await setDoc(doc(db, "tentativas", l.t.id, "correcoes", qid), { pontos, comentario, corrigidoPor: eu.email, corrigidoEm: serverTimestamp() });
    toast("Correção salva", "ok");
    document.activeElement?.blur?.();
    const d = await getDoc(doc(db, "tentativas", l.t.id)); await atualizarCache(d); montarResultados(); verAluno(id, false);
  });
  if (podeCuidar()) box.querySelector(`[data-salvar-obs]`)?.addEventListener("click", async () => {
    const adaptacoes = [...box.querySelectorAll(".obs-ada:checked")].map(x => x.value);
    const dificuldades = [...box.querySelectorAll(".obs-dif:checked")].map(x => x.value);
    const txt = s => box.querySelector(s)?.value.trim() || "";
    const nota = txt(`#obsNota_${id}`), funcionou = txt(`#obsFunc_${id}`), sugestao = txt(`#obsSug_${id}`);
    const radio = c => { const v = box.querySelector(`input[name="rel_${c}_${id}"]:checked`)?.value; return v ? Number(v) : null; };
    const escalas = Object.fromEntries(["humor", ...REL_PROVA_ESCALAS.map(x => x[0])].map(c => [c, radio(c)]).filter(([, v]) => v));
    const tem = adaptacoes.length || dificuldades.length || nota || funcionou || sugestao || Object.keys(escalas).length;
    if (!(await confirmar(`Salvar o relatório desta somativa de ${l.t.nome || l.t.email}?`, { titulo: "♿ Relatório da somativa", ok: "Salvar" }))) return;
    const obsAcessibilidade = tem ? { adaptacoes, dificuldades, nota, funcionou, sugestao, ...escalas, autor: eu.email, autorNome: eu.nome || eu.email, papel: eu.papel || "", em: serverTimestamp() } : null;
    try {
      await updateDoc(doc(db, "tentativas", id), { obsAcessibilidade });
      toast("Relatório da somativa salvo.", "ok");
      const d = await getDoc(doc(db, "tentativas", id)); await atualizarCache(d); montarResultados(); verAluno(id, false);
    } catch (e) { toast("Não foi possível salvar. " + traduzirErro(e), "erro"); }
  });
  carregarSaidasDetalhe(id, l);
}
// RELATÓRIO DA SOMATIVA (acessibilidade): a auxiliar/professor registra como foi ESTA prova do aluno (não é o diário do dia)
const REL_PROVA_ESCALAS = [
  ["autonomia", "🦸 Autonomia na prova", ["Ajuda o tempo todo", "Muita ajuda", "Alguma ajuda", "Pouca ajuda", "Fez sozinha"]],
  ["compreensao", "🧠 Entendeu os enunciados", ["Não entendeu", "Entendeu pouco", "Com explicação", "Entendeu bem", "Entendeu tudo"]],
  ["foco", "🎯 Foco durante a prova", ["Muito disperso", "Disperso", "Oscilou", "Focado", "Muito focado"]]
];
const REL_PROVA_DIFIC = ["Enunciado longo", "Vocabulário técnico", "Muitas etapas", "Escrever código/comando", "Usar o computador", "Tempo", "Ansiedade com a prova", "Barulho/ambiente", "Nada foi difícil"];
const OBS_ACESS_OPTS = [
  ["lida_voz", "Questões lidas em voz alta pelo professor/auxiliar"],
  ["tech_assist", "Tecnologia assistiva (leitor de tela, ampliador, etc.)"],
  ["tempo_extra", "Tempo extra concedido"],
  ["formato_access", "Questões no formato de acessibilidade do sistema (ampliado, simplificado)"],
  ["sala_separada", "Sala ou espaço separado"],
  ["acompanhante", "Acompanhante ou auxiliar presente durante a somativa"],
  ["outra", "Outra adaptação (descreva no campo abaixo)"],
];
function obsAcessHTML(l) {
  const obs = l.t.obsAcessibilidade || {}, adas = obs.adaptacoes || [], dif = obs.dificuldades || [];
  const temObs = adas.length || obs.nota || obs.humor || obs.funcionou;
  const id = l.t.id;
  const radios = (campo, opcoes, atual) => opcoes.map(([v, t]) => `<label class="rel-op${String(atual) === String(v) ? " sel" : ""}"><input type="radio" name="rel_${campo}_${id}" value="${v}"${String(atual) === String(v) ? " checked" : ""}> <span>${t}</span></label>`).join("");
  return `<details class="bloco pequeno obs-acess-bloco" style="margin-top:8px" ${temObs ? "open" : ""}>
    <summary style="cursor:pointer"><b>♿ Relatório desta somativa</b>${temObs ? ` <span class="tag nota">preenchido${obs.autorNome ? ` por ${esc(obs.autorNome)}` : ""}</span>` : " <span class='meta-txt'>ainda não preenchido</span>"}</summary>
    <div style="padding:8px 0 0" class="rel-prova">
      <p class="pequeno" style="margin:0 0 8px">Como foi <em>esta</em> prova para o aluno: fica anexado ao resultado dele e ajuda a adaptar as próximas. (O diário do dia a dia fica no <a href="${URL_AULAS}" target="_blank" rel="noopener">sistema de aulas</a>.)</p>
      <p class="rel-rot">😊 Como estava durante a prova?</p>
      <div class="rel-linha">${radios("humor", HUMOR.map(h => [h.v, `<span class="rel-emoji" title="${esc(h.r)}">${h.e}</span>`]), obs.humor)}</div>
      ${REL_PROVA_ESCALAS.map(([c, rot, rs]) => `<p class="rel-rot">${rot}</p><div class="rel-linha">${radios(c, rs.map((r, i) => [i + 1, esc(r)]), obs[c])}</div>`).join("")}
      <p class="rel-rot">🧩 Adaptações feitas nesta somativa</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:4px">
        ${OBS_ACESS_OPTS.map(([v, t]) => `<label class="check"><input type="checkbox" class="obs-ada" value="${v}"${adas.includes(v) ? " checked" : ""}> <span>${esc(t)}</span></label>`).join("")}
      </div>
      <p class="rel-rot">🧗 O que foi difícil nesta prova?</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:4px">
        ${REL_PROVA_DIFIC.map(v => `<label class="check"><input type="checkbox" class="obs-dif" value="${esc(v)}"${dif.includes(v) ? " checked" : ""}> <span>${esc(v)}</span></label>`).join("")}
      </div>
      <div style="margin-top:8px"><label for="obsFunc_${id}">✅ O que funcionou nesta prova?</label>
        <textarea id="obsFunc_${id}" rows="2" style="margin-top:4px" placeholder="Ex.: ler a questão em voz alta e dividir em partes.">${esc(obs.funcionou || "")}</textarea></div>
      <div style="margin-top:8px"><label for="obsSug_${id}">📝 Sugestão para as próximas provas</label>
        <textarea id="obsSug_${id}" rows="2" style="margin-top:4px" placeholder="Ex.: entende melhor com tabela desenhada; trava com texto longo.">${esc(obs.sugestao || "")}</textarea></div>
      <div style="margin-top:8px"><label for="obsNota_${id}">Observação adicional (opcional)</label>
        <textarea id="obsNota_${id}" rows="2" style="margin-top:4px">${esc(obs.nota || "")}</textarea></div>
      ${obs.em ? `<p class="pequeno texto-suave" style="margin:6px 0 0">Última edição: ${esc(obs.autorNome || obs.autor || "")} · ${esc(dataBR(obs.em))}</p>` : ""}
      <button class="leve mini" data-salvar-obs="${id}" style="margin-top:8px">Salvar relatório da somativa</button>
    </div>
  </details>`;
}

async function carregarSaidasDetalhe(tentativaId, l) {
  const el = document.getElementById("saidasDetalhe");
  if (!el) return;
  let snap;
  try { snap = await getDocs(collection(db, "tentativas", tentativaId, "saidas")); }
  catch { el.innerHTML = ""; return; }
  if (snap.empty) { el.innerHTML = ""; return; }
  const saidas = snap.docs.map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (a.saidaEm?.toMillis?.() ?? 0) - (b.saidaEm?.toMillis?.() ?? 0));
  const acertouQuestoes = new Set(l.itens.filter(x => x.status === "certa").map(x => x.qid));
  const fmtTs = ts => ts?.toDate ? ts.toDate().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—";
  const fmtSeg = s => typeof s === "number" ? `${s}s` : "—";
  const MOTIVO = { aba: "troca de aba/janela", telaCheia: "saiu da tela cheia", colar: "tentou colar", recarregou: "recarregou/fechou a página", sistema: "janela do sistema (aviso, sem perder vida)", extensao: "extensão do navegador (aviso)" };
  const custo = s => s.anulada || ["sistema", "extensao"].includes(s.motivo) || (s.motivo === "colar" && (resDados.prova.permitirColar || resDados.prova.colarTiraVida === false)) ? 0 : 1 + Number(s.vidasTimer || 0);
  const rows = saidas.map(s => {
    const suspeita = s.questaoId && acertouQuestoes.has(s.questaoId) && s.motivo !== "colar";
    return `<tr>
      <td>${s.indice ? `Q${s.indice}` : "—"}</td>
      <td>${esc(MOTIVO[s.motivo] || s.motivo)}</td>
      <td>${fmtTs(s.saidaEm)}</td>
      <td>${s.voltouEm ? fmtTs(s.voltouEm) : "—"}</td>
      <td>${fmtSeg(s.segundosFora)}</td>
      <td>${suspeita ? '<span class="tag erro" title="O aluno saiu da prova durante esta questão e a acertou">⚠ acerto sob suspeita</span>' : ""}${s.vidasTimer ? ` <span class="tag" title="Vidas perdidas pelo timer de volta">+${s.vidasTimer} timer</span>` : ""}</td>
      <td>${s.anulada ? '<span class="tag ok">anulada</span>' : podeCuidar() && custo(s) && vidasDe(l.t) ? `<button class="leve mini" data-anular="${s.id}" title="Saída por engano (ex.: janela do Windows): devolve ${custo(s)} vida(s)">↩ anular</button>` : ""}</td>
    </tr>`;
  }).join("");
  el.innerHTML = `<details><summary style="cursor:pointer"><b>Saídas durante a prova</b> (${saidas.length})</summary>
    <table class="tabela-saidas" style="width:100%;border-collapse:collapse;margin-top:6px;font-size:12px">
      <thead><tr style="text-align:left"><th>Questão</th><th>Motivo</th><th>Saiu às</th><th>Voltou às</th><th>Fora</th><th></th><th></th></tr></thead>
      <tbody>${rows}</tbody>
    </table></details>`;
  el.querySelectorAll("[data-anular]").forEach(b => b.onclick = async () => {
    const s = saidas.find(x => x.id === b.dataset.anular), k = custo(s), nome = l.t.nome || l.t.email;
    if (!s || !k) return;
    const fim = l.t.finalizadaEm && l.t.encerradaPor === "trocasDeAba";
    if (!(await confirmar(`Anular esta saída de ${nome} e devolver ${k === 1 ? "1 vida" : `${k} vidas`}?${fim ? "\n\nA prova dele foi encerrada pelas vidas: depois use Reabrir prova." : ""}`, { titulo: "↩ Anular saída", ok: "Anular" }))) return;
    try {
      const atual = Number(l.t.trocasDeAba || 0), volta = Math.min(atual, k), extra = k - volta;
      const lote = writeBatch(db);
      lote.update(doc(db, "tentativas", l.t.id, "saidas", s.id), { anulada: true, anuladaPor: eu.email, anuladaEm: serverTimestamp() });
      const upd = {};
      if (volta) Object.assign(upd, { trocasDeAba: increment(-volta), trocasDeAbaTotal: increment(volta) });
      if (extra) upd.vidasExtras = increment(extra);
      lote.update(doc(db, "tentativas", l.t.id), upd);
      await lote.commit();
      toast(`Saída anulada: +${k} vida(s) para ${nome} ❤️`, "ok");
      await recarregarTentativa(l.t.id);
    } catch (e) { toast("Não foi possível anular. " + traduzirErro(e), "erro"); console.error(e); }
  });
}
// mais tempo para todos que estão fazendo a prova agora (cada um conta do próprio início; quem ainda não começou já terá o tempo inteiro)
naCarga(() => {
$("#btnAtualizarTodas").onclick = () => resDados && atualizarPaginas(resDados.linhas);
$("#btnAvisarTodas").onclick = async () => {
  if (!resDados) return;
  if (await enviarAviso(resDados.linhas, eu) && !$("#rAoVivo").checked) carregarResultados();
};
$("#btnTempoTodas").onclick = async () => {
  if (!resDados) return;
  const ls = resDados.linhas.filter(l => !l.t.finalizadaEm);
  if (!ls.length) return toast("Nenhum aluno com a prova em andamento.", "erro");
  let min = 10;
  const ok = await modal({
    titulo: `⏱ Mais tempo para todos (${ls.length})`, ok: "Dar mais tempo", cancelar: "Cancelar",
    conteudo: `<label for="mtTodos">Minutos a mais</label><input type="number" id="mtTodos" min="1" max="240" step="1" value="10">
      <p class="pequeno">Vale para os ${ls.length} alunos com a prova em andamento; o cronômetro de cada um atualiza sozinho. Quem ainda não começou já terá o tempo inteiro da prova a partir do próprio início. Quem já finalizou não muda (use Reabrir prova).</p>`,
    antesDeConfirmar: caixa => {
      const v = Math.round(Number(caixa.querySelector("#mtTodos")?.value || 0));
      if (!(v >= 1 && v <= 240)) { toast("Escolha de 1 a 240 minutos.", "erro"); return false; }
      min = v;
    }
  });
  if (!ok) return;
  try {
    for (let i = 0; i < ls.length; i += 400) {
      const lote = writeBatch(db);
      ls.slice(i, i + 400).forEach(l => lote.update(doc(db, "tentativas", l.t.id), { minutosExtras: increment(min) }));
      await lote.commit();
    }
    toast(`+${min} min para ${ls.length} aluno(s) ⏱`, "ok");
    if (!$("#rAoVivo").checked) carregarResultados();
  } catch (e) { toast("Não foi possível dar mais tempo. " + traduzirErro(e), "erro"); console.error(e); }
};
$("#btnEncerrarTodas").onclick = () => resDados && encerrarProvas(resDados.linhas, { todos: true });
$("#btnFecharNotas").onclick = async () => {
  if (!resDados) return toast("Carregue uma prova primeiro.", "erro");
  if (!podeEditar()) return toast("Seu papel não permite fechar notas.", "erro");
  const pend = resDados.linhas.reduce((s, l) => s + l.revisar, 0);
  if (pend && !(await confirmar(`Ainda há ${pend} resposta(s) marcada(s) como "revisar" (valem 0 até você corrigir). Fechar mesmo assim?`, { titulo: "Fechar notas", ok: "Fechar mesmo assim" }))) return;
  if (!pend && !(await confirmar(`Fechar as notas de ${resDados.linhas.length} aluno(s) em "${resDados.prova.titulo}"? A nota final fica gravada para cada um.`, { titulo: "Fechar notas", ok: "Fechar notas" }))) return;
  const lote = writeBatch(db);
  resDados.linhas.forEach(l => lote.update(doc(db, "tentativas", l.t.id), { nota: l.nota, notaMaxima: 100, corrigidaEm: serverTimestamp(), corrigidaPor: eu.email }));
  await lote.commit(); toast("Notas gravadas. Para o aluno ver o gabarito, clique em “Liberar gabarito/resultado” na aba Provas.", "ok"); carregarResultados();
};
$("#btnConferir").onclick = () => { if (resDados?.linhas) abrirConferencia(resDados.linhas, resDados.prova); };
$("#btnCSV").onclick = () => {
  if (!resDados) return toast("Carregue uma prova primeiro.", "erro");
  const n = Math.max(resDados.prova.nQuestoes || 0, ...resDados.linhas.map(l => l.itens.length));
  const cab = ["Nome", "E-mail", "Início", "Fim", "Tempo", "Tempo (segundos)", "Trocas de aba", "Saídas da tela cheia", "Tentativas de colar", `Respostas < ${RAPIDO}s`, "Encerrada por", "Questões perdidas", "Nota", ...(resDados.prova.valeAte ? ["Tipo", "Vale até", "Nota final"] : []),
               ...Array.from({ length: n }, (_, i) => `Q${i + 1}`)];
  const rows = resDados.linhas.map(l => [l.t.nome || "", l.t.email, dataBR(l.t.iniciadaEm), l.t.finalizadaEm ? dataBR(l.t.finalizadaEm) : "em andamento",
    fmtTempo(l.tempo), l.tempo ?? "", abasTexto(l.sinais), l.sinais.telaCheia, l.sinais.colar, l.rapidas, l.t.encerradaPor === "trocasDeAba" ? "limite de saídas" : "", l.perdidas, String(l.nota).replace(".", ","),
    ...(resDados.prova.valeAte ? [resDados.prova.valeAte[String(l.t.email).toLowerCase()] ? tipoRec(resDados.prova, l.t.email) : "", String(resDados.prova.valeAte[String(l.t.email).toLowerCase()] ?? "").replace(".", ","), String(notaConvertida(resDados.prova, l.t.email, l.nota) ?? "").replace(".", ",")] : []),
    ...l.itens.map(x => `${x.pontos}/${x.peso} ${x.status}${typeof x.segundos === "number" ? ` (${x.segundos}s)` : ""}`)]);
  const csv = [cab, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\n");
  baixar(`resultados_${resDados.prova.titulo.replace(/\W+/g, "_")}.csv`, "﻿" + csv);
};
});

export const montarTelaEntrada = () => aoCarregar.forEach(f => f());

// 📒 Aba NOTAS do painel: média por turma + matéria + semestre.
// notas/{id}                 configuração (avaliações, pesos, corte, recado, liberado, fechado) — só professor
// notas/{id}/alunos/{chave}  notas digitadas e a nota congelada — só professor
// notas/{id}/historico/{h}   quem mudou o quê
// boletins/{email}/materias/{id}  cópia pronta de UM aluno (só ele lê, e só quando liberado)
import { lerArea, emTeste } from "./area.js";
import { anoEfetivo, noAno, seletorAnoHTML, ligarSeletorAno } from "./ano-turmas.js";
import { db, esc, $, toast, confirmar, modal, traduzirErro, materiaDaProva, semestreDaProva, semestreCursoAtual, periodoLetivo, chaveNome, temasDoAlunoNaRec, dataCurta } from "./common.js?v=20261209a";
import { drawer, statTiles, semestreLongo, vazio, pl } from "./ui.js";
import { collection, doc, getDoc, getDocs, setDoc, addDoc, deleteDoc, query, where, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import * as C from "./notas-calculo.js?v=20261208a";
import { lerCSV, lerXLSX, casarPlanilha } from "./notas-planilha.js?v=20261208a";

let ctx = null, turmas = [], provas = [], bancos = [], salvos = [];
let sel = { turma: "", materia: "", periodo: "" };
let folha = null;   // { id, cfg, alunos: Map(chave → doc), lista, tentativas }
let desenho = 0;
export function iniciarNotas(c) { ctx = c; }

const slug = s => String(s).toLowerCase().normalize("NFD").replace(/\p{M}+/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const idFolha = () => `${sel.turma}__${slug(sel.materia)}__${sel.periodo}`;
const doTurma = () => provas.filter(p => p.turmaId === sel.turma);
const periodoDe = p => semestreDaProva(p) || periodoLetivo();
const somativas = () => doTurma().filter(p => !p.recuperacao && materiaDaProva(p, bancos) === sel.materia && periodoDe(p) === sel.periodo)
  .sort((a, b) => String(a.dataProva || "").localeCompare(String(b.dataProva || "")) || String(a.titulo).localeCompare(String(b.titulo), "pt-BR"));
const filhasDe = id => provas.filter(p => p.recuperacao && p.provaOrigemId === id);
const provaDe = id => provas.find(p => p.id === id);

// ------------------------------------------------------------ carregar
export async function carregarNotas() {
  const box = $("#notasConteudo");
  box.innerHTML = `<div class="card"><p class="pequeno">Carregando…</p></div>`;
  try {
    const [ts, ps, bs, ns] = await Promise.all([ctx.listarTurmas(), lerArea(collection(db, "provas")), ctx.listarBancos(), lerArea(collection(db, "notas"))]);
    turmas = ts; bancos = bs || []; provas = ps.docs.map(d => ({ id: d.id, ...d.data() })); salvos = ns.docs.map(d => ({ id: d.id, ...d.data() }));
    desenharFiltros();
  } catch (e) { console.error(e); box.innerHTML = `<div class="card"><p class="erro-texto">Não foi possível carregar as notas. ${esc(traduzirErro(e))}</p></div>`; }
}

function desenharFiltros() {
  const sT = $("#ntTurma"), sM = $("#ntMateria"), sP = $("#ntPeriodo");
  const anoSel = anoEfetivo(turmas), slot = $("#ntAnoSlot") || (() => { const d = document.createElement("div"); d.id = "ntAnoSlot"; $("#ntTurma").closest(".card").prepend(d); return d; })();
  slot.innerHTML = seletorAnoHTML(turmas); ligarSeletorAno(slot, desenharFiltros);
  const ordenadas = turmas.filter(t => noAno(t, anoSel)).sort((a, b) => String(a.nome).localeCompare(String(b.nome), "pt-BR"));
  if (!ordenadas.some(t => t.id === sel.turma)) sel.turma = ordenadas.find(t => provas.some(p => p.turmaId === t.id))?.id || ordenadas[0]?.id || "";
  sT.innerHTML = ordenadas.map(t => `<option value="${t.id}">${esc(t.nome)}</option>`).join("") || `<option value="">Nenhuma turma</option>`;
  sT.value = sel.turma;
  const mats = [...new Set([...doTurma().map(p => materiaDaProva(p, bancos)), ...salvos.filter(n => n.turmaId === sel.turma).map(n => n.materia), sel.materia].filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  if (!mats.includes(sel.materia)) sel.materia = mats[0] || "";
  sM.innerHTML = mats.map(m => `<option>${esc(m)}</option>`).join("") + `<option value="__outra">＋ Outra matéria…</option>`;
  sM.value = sel.materia || "__outra";
  const pers = [...new Set([periodoLetivo(), ...doTurma().filter(p => materiaDaProva(p, bancos) === sel.materia).map(periodoDe), ...salvos.filter(n => n.turmaId === sel.turma && n.materia === sel.materia).map(n => n.periodo)])].sort().reverse();
  if (!pers.includes(sel.periodo)) sel.periodo = pers.includes(periodoLetivo()) && somativasDe(periodoLetivo()) ? periodoLetivo() : pers.find(somativasDe) || pers[0];
  sP.innerHTML = pers.map(p => `<option value="${p}">${esc(semestreLongo(p))}</option>`).join("");
  sP.value = sel.periodo;
  const curso = semestreCursoAtual(turmas.find(t => t.id === sel.turma));
  $("#ntCurso").textContent = curso?.rotulo ? `Curso: ${curso.rotulo}` : "";
  sT.onchange = () => { sel = { turma: sT.value, materia: "", periodo: "" }; desenharFiltros(); };
  sM.onchange = async () => { if (sM.value === "__outra") return outraMateria(); sel.materia = sM.value; sel.periodo = ""; desenharFiltros(); };
  sP.onchange = () => { sel.periodo = sP.value; abrirFolha(); };
  abrirFolha();
}
function somativasDe(per) { return doTurma().some(p => !p.recuperacao && materiaDaProva(p, bancos) === sel.materia && periodoDe(p) === per); }
async function outraMateria() {
  let nome = "";
  const ok = await modal({ titulo: "Outra matéria", ok: "Abrir", cancelar: "Cancelar", conteudo: `<label for="ntNovaMat">Nome da matéria</label><input id="ntNovaMat" maxlength="80">`,
    antesDeConfirmar: c => { nome = c.querySelector("#ntNovaMat").value.trim(); return !!nome; } });
  if (ok) { sel.materia = nome; sel.periodo = ""; }
  desenharFiltros();
}

const configPadrao = () => ({
  turmaId: sel.turma, turma: turmas.find(t => t.id === sel.turma)?.nome || "", materia: sel.materia, periodo: sel.periodo,
  avaliacoes: somativas().map((p, i) => ({ id: "p_" + p.id, sigla: "P" + (i + 1), nome: p.titulo, peso: 10, data: p.dataProva || "", origem: "prova", provaId: p.id, substitui: "" })),
  corte: C.CORTE_PADRAO, recado: "", liberado: false, fechado: false
});

async function abrirFolha() {
  const box = $("#notasConteudo"), n = ++desenho;
  if (!sel.turma || !sel.materia) { folha = null; box.innerHTML = `<div class="card">${vazio({ e: "📒", texto: "Escolha a turma e a matéria." })}</div>`; $("#ntAcoes").classList.add("oculto"); return; }
  box.innerHTML = `<div class="card"><p class="pequeno">Puxando as notas das provas…</p></div>`;
  try {
    const id = idFolha();
    const [cfgDoc, al] = await Promise.all([getDoc(doc(db, "notas", id)), getDocs(collection(db, "notas", id, "alunos"))]);
    const cfg = cfgDoc.exists() ? { ...configPadrao(), ...cfgDoc.data() } : configPadrao();
    const tentativas = await lerTentativas(cfg.avaliacoes);
    if (n !== desenho) return;
    const turma = turmas.find(t => t.id === sel.turma);
    const alunos = new Map(al.docs.map(d => [d.id, d.data()]));
    const lista = ctx.alunosDaTurma(turma || {}).map(a => {
      const email = String(a.email || "").toLowerCase(), porNome = a.nome ? "nome_" + chaveNome(a.nome) : "";
      return { email, porNome, chave: email || porNome, nome: a.nome || email };
    }).filter(a => a.chave).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    // turma cadastrada por e-mail: pega o nome de quem já fez prova
    for (const a of lista) if (a.nome === a.email) for (const m of tentativas.values()) { const t = m.get(a.email); if (t?.nome) { a.nome = t.nome; break; } }
    folha = { id, cfg, salva: cfgDoc.exists(), alunos, lista, tentativas };
    desenhar();
    if (cfg.liberado) await publicar();
  } catch (e) { console.error(e); box.innerHTML = `<div class="card"><p class="erro-texto">Não foi possível abrir. ${esc(traduzirErro(e))}</p></div>`; }
}

async function lerTentativas(avaliacoes) {
  const ids = [...new Set(avaliacoes.filter(a => a.provaId).flatMap(a => [a.provaId, ...filhasDe(a.provaId).map(f => f.id)]))];
  const mapas = await Promise.all(ids.map(async id => {
    const m = new Map();
    (await getDocs(query(collection(db, "tentativas"), where("provaId", "==", id)))).forEach(d => {
      const t = d.data();
      if (t.teste || !t.email || d.id.startsWith("teste_") || (!emTeste && (t.simulado || d.id.startsWith("sim_")))) return;
      m.set(String(t.email).toLowerCase(), t);
    });
    return [id, m];
  }));
  return new Map(mapas);
}

// ------------------------------------------------------------ conta
// documento do aluno (a chave vira o e-mail depois que o nome é vinculado: junta as duas)
const docAluno = a => ({ ...(folha.alunos.get(a.porNome) || {}), ...(folha.alunos.get(a.chave) || {}),
  manuais: { ...(folha.alunos.get(a.porNome)?.manuais || {}), ...(folha.alunos.get(a.chave)?.manuais || {}) } });

function lancadas() {
  const s = new Set();
  for (const a of folha.cfg.avaliacoes) {
    if (a.origem === "prova" && C.provaLancada(provaDe(a.provaId), folha.tentativas)) s.add(a.id);
    else if (folha.lista.some(al => C.ehNota(docAluno(al).manuais[a.id]))) s.add(a.id);
  }
  return s;
}
function calcularAluno(aluno, lanc = lancadas(), cfg = folha.cfg, manuais = null) {
  const autos = {};
  for (const a of cfg.avaliacoes) if (a.origem === "prova") autos[a.id] = C.notaDaProva(provaDe(a.provaId), filhasDe(a.provaId), folha.tentativas, aluno.email, cfg.corte);
  return C.calcular({ avaliacoes: cfg.avaliacoes, manuais: manuais || docAluno(aluno).manuais, autos, lancadas: lanc, corte: cfg.corte });
}
// o que a tela e o boletim usam: congelado quando o semestre está fechado
function linhas() {
  const lanc = lancadas();
  return folha.lista.map(al => ({ al, r: folha.cfg.fechado ? docAluno(al).final || { itens: [], media: null, falta: null, situacao: "sem", emCorrecao: false } : calcularAluno(al, lanc) }));
}

// ------------------------------------------------------------ tela
const chip = (s, corte) => `<span class="chip ${C.SITUACOES_NOTA[s]?.tom === "erro" ? "erro" : C.SITUACOES_NOTA[s]?.tom || "off"}">${esc(C.textoSituacao(s, corte))}</span>`;

function desenhar() {
  const { cfg } = folha, ls = linhas(), trava = cfg.fechado || !ctx.podeEditar();
  const comMedia = ls.filter(l => l.r.media !== null), media = comMedia.length ? comMedia.reduce((s, l) => s + l.r.media, 0) / comMedia.length : null;
  const faltaram = ls.filter(l => l.r.itens.some(i => i.estado === "sem" && i.peso > 0)), correcao = ls.filter(l => l.r.emCorrecao);
  $("#ntAcoes").classList.remove("oculto");
  $("#ntLiberar").textContent = cfg.liberado ? "🙈 Ocultar dos alunos" : "👁 Liberar para os alunos";
  $("#ntLiberar").className = cfg.liberado ? "leve" : "ok";
  $("#ntFechar").textContent = cfg.fechado ? "🔓 Reabrir semestre" : "🔒 Fechar semestre";
  for (const id of ["ntAvaliacoes", "ntPuxar", "ntImportar"]) $("#" + id).disabled = trava;
  const faltamPuxar = somativas().filter(p => !cfg.avaliacoes.some(a => a.provaId === p.id));
  $("#ntPuxar").textContent = faltamPuxar.length ? `⤵ Puxar da prova (${faltamPuxar.length})` : "⤵ Puxar da prova";

  const cel = (l, a) => {
    const i = l.r.itens.find(x => x.id === a.id);
    const manual = i?.manual, valor = i?.estado === "ok" ? C.br(i.nota) : "";
    const marca = !i || i.estado === "futura" ? "não lançada" : i.estado === "correcao" ? "em correção" : i.estado === "sem" ? "sem nota (0)" : i.substituida ? `veio da ${i.substituida}` : i.rec ? (i.rec === "substitutiva" ? "substitutiva" : "recuperação") : i.recPendente ? "rec. em correção" : manual ? "✎ digitada" : "";
    const abaixo = i?.estado === "sem" || (i?.estado === "ok" && i.nota < cfg.corte);
    return `<td class="nt-cel${manual ? " manual" : ""}"><input inputmode="decimal" value="${manual ? valor : ""}" placeholder="${manual ? "" : valor || "—"}" data-al="${esc(l.al.chave)}" data-av="${esc(a.id)}" aria-label="${esc(a.sigla)} de ${esc(l.al.nome)}" class="${abaixo ? "baixa" : ""}"${trava ? " disabled" : ""}><small>${esc(marca)}</small></td>`;
  };
  const total = C.comPeso(cfg.avaliacoes).reduce((s, a) => s + Number(a.peso), 0);
  const recs = cfg.avaliacoes.filter(a => a.provaId).map(a => ({ a, quem: ls.filter(l => { const i = l.r.itens.find(x => x.id === a.id); return i && (i.estado === "sem" || (i.estado === "ok" && i.nota < cfg.corte)); }) })).filter(x => x.quem.length);
  const emRec = comMedia.filter(l => l.r.media < cfg.corte);

  $("#notasConteudo").innerHTML = statTiles([
      { v: C.br(media), r: "média da turma" }, { v: comMedia.length - emRec.length, r: `com média ${C.br(cfg.corte)} ou mais` },
      { v: emRec.length, r: "abaixo do corte", tom: emRec.length ? "erro" : "" }, { v: faltaram.length, r: "com avaliação sem nota", tom: faltaram.length ? "aviso" : "" },
      { v: correcao.length, r: "com nota em correção", tom: correcao.length ? "aviso" : "" }]) +
    `<p class="pequeno nt-estado">${cfg.fechado ? "🔒 <b>Semestre fechado:</b> as notas estão congeladas." : "Notas <b>provisórias</b>."} ${cfg.liberado ? "Os alunos <b>já veem</b>; o boletim deles atualiza quando você abre esta aba." : "Os alunos <b>não veem</b> nada ainda."} ${esc(C.contaPorExtenso(cfg.avaliacoes))}</p>` +
    (!cfg.avaliacoes.length ? `<div class="card">${vazio({ e: "➕", texto: "Nenhuma avaliação ainda. Abra <b>Avaliações e média</b> e escolha um modelo, ou use <b>Puxar da prova</b>." })}</div>`
    : !ls.length ? `<div class="card">${vazio({ e: "👥", texto: "Esta turma não tem alunos." })}</div>`
    : `<div class="card sem-padding nt-rolagem"><table class="nt-tabela"><thead><tr><th>Aluno</th>${cfg.avaliacoes.map(a => `<th title="${esc(a.nome)}">${esc(a.sigla)}<small>${a.substitui ? "substitui" : total ? C.br(a.peso / total * 100) + "%" : "—"}</small></th>`).join("")}<th>Média</th><th>Situação</th></tr></thead><tbody>` +
      ls.map(l => `<tr><th scope="row">${esc(l.al.nome)}<small>${esc(l.al.email || "ainda não entrou no sistema")}</small></th>${cfg.avaliacoes.map(a => cel(l, a)).join("")}<td class="nt-media ${l.r.media === null ? "" : l.r.media >= cfg.corte ? "boa" : "baixa"}">${C.br(l.r.media)}</td><td>${chip(l.r.situacao, cfg.corte)}</td></tr>`).join("") +
      `</tbody></table></div><p class="pequeno">Digite para trocar uma nota (vale mais que a da prova); exclua para voltar à automática. Enter desce.</p>`) +
    (recs.length ? `<div class="card"><h2>Recuperação</h2><p class="pequeno" style="margin-top:0">Quem ficou abaixo de ${C.br(cfg.corte)} (ou faltou) em cada prova. A recuperação criada aqui entra sozinha na coluna da prova.</p>${recs.map(({ a, quem }) => {
      const p = provaDe(a.provaId), filhas = filhasDe(a.provaId);
      return `<div class="nt-rec"><div><b>${esc(a.sigla)} · ${esc(a.nome)}</b> <span class="chip warn">${pl(quem.length, "aluno")}</span>${filhas.length ? ` <span class="chip off">${pl(filhas.length, "recuperação criada", "recuperações criadas")}</span>` : ""}<br><span class="pequeno">${quem.map(l => esc(l.al.nome)).join(", ")}</span></div>
        ${ctx.podeEditar() && p && !p.liberada ? `<button class="leve mini" data-nt-rec="${p.id}">Criar recuperação</button>` : ""}</div>`; }).join("")}</div>` : "");

  const box = $("#notasConteudo");
  box.querySelectorAll(".nt-cel input").forEach(i => {
    i.onchange = () => salvarCelula(i);
    i.onkeydown = e => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      const todos = [...box.querySelectorAll(`.nt-cel input[data-av="${i.dataset.av}"]`)], prox = todos[todos.indexOf(i) + 1];
      if (prox) prox.focus(); else i.blur();
    };
  });
  box.querySelectorAll("[data-nt-rec]").forEach(b => b.onclick = () => ctx.gerarRecuperacao(provaDe(b.dataset.ntRec)));
}

// ------------------------------------------------------------ gravar
async function salvarConfig(extra = {}) {
  Object.assign(folha.cfg, extra);
  await setDoc(doc(db, "notas", folha.id), { ...folha.cfg, atualizadoEm: serverTimestamp(), atualizadoPor: ctx.eu.email });
  folha.salva = true;
  if (!salvos.some(n => n.id === folha.id)) salvos.push({ id: folha.id, ...folha.cfg });
}
async function gravarAluno(al, dados) {
  const d = { ...docAluno(al), ...dados, nome: al.nome, email: al.email };
  await setDoc(doc(db, "notas", folha.id, "alunos", al.chave), d);
  folha.alunos.set(al.chave, d);
  if (al.porNome && al.porNome !== al.chave && folha.alunos.has(al.porNome)) { await deleteDoc(doc(db, "notas", folha.id, "alunos", al.porNome)); folha.alunos.delete(al.porNome); }
}
// uma nota digitada: grava e registra no histórico (valor = número ou null para voltar à automática)
async function mudarNota(al, av, valor, origem = "digitada") {
  const manuais = { ...docAluno(al).manuais }, de = C.ehNota(manuais[av.id]) ? manuais[av.id] : null;
  if (de === valor) return false;
  if (valor === null) delete manuais[av.id]; else manuais[av.id] = valor;
  if (!folha.salva) await salvarConfig();
  await gravarAluno(al, { manuais });
  await addDoc(collection(db, "notas", folha.id, "historico"), { aluno: al.nome, email: al.email, avaliacao: av.sigla, de, para: valor, origem, por: ctx.eu.email, em: serverTimestamp() });
  return true;
}
let fila = Promise.resolve();   // uma gravação por vez (Enter rápido não atropela)
function salvarCelula(input) {
  const al = folha.lista.find(a => a.chave === input.dataset.al), av = folha.cfg.avaliacoes.find(a => a.id === input.dataset.av);
  const valor = C.lerNota(input.value);
  if (Number.isNaN(valor)) { toast("Nota de 0 a 100.", "erro"); input.value = ""; return; }
  const f = folha;
  fila = fila.then(async () => {
    if (folha !== f || !(await mudarNota(al, av, valor))) return;
    redesenharMantendoFoco();
    await publicar();
  }).catch(e => { console.error(e); toast("A nota NÃO foi salva. " + traduzirErro(e), "erro"); });
}
function redesenharMantendoFoco() {
  const a = document.activeElement, onde = a?.dataset?.al ? [a.dataset.al, a.dataset.av, a.value] : null, rolagem = $("#notasConteudo .nt-rolagem")?.scrollLeft || 0;
  desenhar();
  if ($("#notasConteudo .nt-rolagem")) $("#notasConteudo .nt-rolagem").scrollLeft = rolagem;
  if (!onde) return;
  const i = [...$("#notasConteudo").querySelectorAll(".nt-cel input")].find(x => x.dataset.al === onde[0] && x.dataset.av === onde[1]);
  if (i) { if (onde[2]) i.value = onde[2]; i.focus(); }
}

// ------------------------------------------------------------ boletim do aluno
function boletim(l) {
  const { cfg } = folha;
  const recuperacao = cfg.avaliacoes.filter(a => a.provaId).flatMap(a => filhasDe(a.provaId)
    .filter(f => (f.alunosEmails || []).some(e => String(e).toLowerCase() === l.al.email))
    .map(f => ({ de: a.nome, titulo: f.titulo, data: f.dataProva || "", temas: temasDoAlunoNaRec(f, l.al.email) || [] })));
  return JSON.parse(JSON.stringify({ liberado: true, turma: cfg.turma, materia: cfg.materia, periodo: cfg.periodo, corte: cfg.corte, fechado: cfg.fechado,
    recado: cfg.recado || "", conta: C.contaPorExtenso(cfg.avaliacoes), media: l.r.media, situacao: l.r.situacao, falta: l.r.falta, itens: l.r.itens, recuperacao }));
}
// grava só o boletim que mudou
async function publicar() {
  if (!folha?.cfg.liberado || !ctx.podeEditar()) return;
  for (const l of linhas()) {
    if (!l.al.email) continue;
    const b = boletim(l), marca = JSON.stringify(b);
    if (docAluno(l.al).publicado === marca) continue;
    await setDoc(doc(db, "boletins", l.al.email, "materias", folha.id), { ...b, atualizadoEm: serverTimestamp() });
    await gravarAluno(l.al, { publicado: marca });
  }
}
async function despublicar() {
  for (const al of folha.lista) {
    if (!al.email) continue;
    await deleteDoc(doc(db, "boletins", al.email, "materias", folha.id));
    if (docAluno(al).publicado) await gravarAluno(al, { publicado: null });
  }
}

// ------------------------------------------------------------ botões
async function acao(fn) { try { await fila; await fn(); } catch (e) { console.error(e); toast("Não deu certo. " + traduzirErro(e), "erro"); } }

export function ligarNotas() {
  $("#ntLiberar").onclick = () => acao(async () => {
    if (!folha || !ctx.podeEditar()) return;
    const liberar = !folha.cfg.liberado;
    if (liberar && !(await confirmar(`Os ${folha.lista.filter(a => a.email).length} alunos vão ver as próprias notas de ${folha.cfg.materia}.`, { titulo: "Liberar notas", ok: "Liberar" }))) return;
    if (liberar) { await salvarConfig({ liberado: true }); await publicar(); } else { await despublicar(); await salvarConfig({ liberado: false }); }
    desenhar(); toast(liberar ? "Notas liberadas para os alunos." : "Notas ocultadas.", "ok");
  });
  $("#ntFechar").onclick = () => acao(async () => {
    if (!folha || !ctx.podeEditar()) return;
    if (folha.cfg.fechado) {
      if (!(await confirmar("Reabrir o semestre? As notas voltam a ser recalculadas pelas provas.", { titulo: "Reabrir", ok: "Reabrir" }))) return;
      await salvarConfig({ fechado: false });
    } else {
      const ls = linhas(), pend = ls.filter(l => l.r.emCorrecao).length, futuras = folha.cfg.avaliacoes.filter(a => a.peso > 0 && !lancadas().has(a.id)).map(a => a.sigla);
      const avisos = [pend ? `${pl(pend, "aluno tem", "alunos têm")} nota em correção.` : "", futuras.length ? `Sem lançamento (ficam fora da média): ${futuras.join(", ")}.` : ""].filter(Boolean).join(" ");
      if (!(await confirmar(`${avisos ? avisos + " " : ""}Fechar congela as notas: corrigir ou reabrir prova não muda mais nada até você reabrir o semestre.`, { titulo: "Fechar semestre", ok: "Fechar" }))) return;
      const lanc = lancadas();
      for (const al of folha.lista) {
        const r = calcularAluno(al, lanc);
        await gravarAluno(al, { final: JSON.parse(JSON.stringify({ ...r, falta: null, situacao: C.situacao(r.media, folha.cfg.corte, true, r.itens.some(i => i.rec === "recuperacao")) })) });
      }
      await salvarConfig({ fechado: true });
    }
    desenhar(); await publicar();
  });
  $("#ntPuxar").onclick = () => acao(async () => {
    const faltam = somativas().filter(p => !folha.cfg.avaliacoes.some(a => a.provaId === p.id));
    if (!faltam.length) return toast("Todas as somativas desta turma, matéria e semestre já são colunas.", "info");
    let escolhidas = [];
    if (!(await modal({ titulo: "Puxar da prova", ok: "Adicionar", cancelar: "Cancelar", conteudo: faltam.map(p => `<label class="check"><input type="checkbox" value="${p.id}" checked> ${esc(p.titulo)}</label>`).join(""),
      antesDeConfirmar: c => { escolhidas = [...c.querySelectorAll("input:checked")].map(i => i.value); return escolhidas.length > 0; } }))) return;
    let n = folha.cfg.avaliacoes.filter(a => a.origem === "prova").length;
    const novas = faltam.filter(p => escolhidas.includes(p.id)).map(p => ({ id: "p_" + p.id, sigla: "P" + ++n, nome: p.titulo, peso: 10, data: p.dataProva || "", origem: "prova", provaId: p.id, substitui: "" }));
    await salvarConfig({ avaliacoes: [...folha.cfg.avaliacoes, ...novas] });
    await abrirFolha();
  });
  $("#ntAvaliacoes").onclick = () => folha && editarAvaliacoes();
  $("#ntImportar").onclick = () => $("#ntArquivo").click();
  $("#ntArquivo").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f && folha) acao(() => importar(f)); };
  $("#ntExportar").onclick = () => folha && exportar();
  $("#ntHistorico").onclick = () => folha && acao(historico);
}

function exportar() {
  const { cfg } = folha;
  const cab = ["Nome", "E-mail", ...cfg.avaliacoes.map(a => a.sigla), "Média", "Situação"];
  const rows = linhas().map(l => [l.al.nome, l.al.email, ...cfg.avaliacoes.map(a => { const i = l.r.itens.find(x => x.id === a.id); return i?.estado === "ok" ? C.br(i.nota) : i?.estado === "sem" ? "0" : ""; }),
    l.r.media === null ? "" : C.br(l.r.media), C.textoSituacao(l.r.situacao, cfg.corte)]);
  const csv = [cab, ...rows].map(r => r.map(v => { const s = String(v ?? ""); return `"${(/^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`; }).join(";")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  a.download = `notas_${slug(cfg.turma)}_${slug(cfg.materia)}_${cfg.periodo}.csv`; a.click();
}

async function importar(arquivo) {
  const linhasArq = /\.xlsx$/i.test(arquivo.name) ? await lerXLSX(await arquivo.arrayBuffer()) : lerCSV(await arquivo.text());
  const r = casarPlanilha(linhasArq, folha.lista, folha.cfg.avaliacoes);
  if (!r.temChave || !r.colunas.length) return toast(`A primeira linha precisa ter "Nome" ou "E-mail" e as siglas das avaliações (${folha.cfg.avaliacoes.map(a => a.sigla).join(", ")}).`, "erro");
  const lanc = new Set([...lancadas(), ...r.colunas.map(a => a.id)]);
  const prev = r.itens.map(i => ({ ...i, calc: calcularAluno(i.aluno, lanc, folha.cfg, { ...docAluno(i.aluno).manuais, ...i.notas }).media }));
  const difere = prev.filter(i => i.media !== null && i.calc !== null && Math.abs(i.media - i.calc) > 0.1);
  const ok = await modal({ titulo: "Conferir antes de importar", largo: true, ok: "Importar", cancelar: "Cancelar", conteudo:
    `<p class="pequeno">Colunas reconhecidas: <b>${r.colunas.map(a => esc(a.sigla)).join(", ")}</b>. ${pl(prev.length, "aluno")} encontrado(s). Células vazias não mudam nada.</p>` +
    (r.semAluno.length ? `<p class="erro-texto">Fora da turma (ignorados): ${r.semAluno.map(esc).join(", ")}</p>` : "") +
    (r.invalidas.length ? `<p class="erro-texto">Valores ignorados: ${r.invalidas.map(esc).join("; ")}</p>` : "") +
    (difere.length ? `<p class="erro-texto">⚠ A média da planilha é diferente da calculada em ${pl(difere.length, "aluno")}. Confira os pesos.</p>` : "") +
    `<div class="nt-rolagem"><table class="nt-tabela"><thead><tr><th>Aluno</th>${r.colunas.map(a => `<th>${esc(a.sigla)}</th>`).join("")}<th>Média calculada</th><th>Na planilha</th></tr></thead><tbody>${prev.map(i => `<tr><th scope="row">${esc(i.aluno.nome)}</th>${r.colunas.map(a => `<td>${i.notas[a.id] === undefined ? "" : C.br(i.notas[a.id])}</td>`).join("")}<td>${C.br(i.calc)}</td><td class="${difere.includes(i) ? "erro-texto" : ""}">${i.media === null ? "" : C.br(i.media)}</td></tr>`).join("")}</tbody></table></div>` });
  if (!ok) return;
  let n = 0;
  for (const i of prev) for (const av of r.colunas) if (i.notas[av.id] !== undefined && await mudarNota(i.aluno, av, i.notas[av.id], "planilha")) n++;
  desenhar(); await publicar();
  toast(`${pl(n, "nota importada", "notas importadas")}.`, "ok");
}

async function historico() {
  const hs = (await getDocs(collection(db, "notas", folha.id, "historico"))).docs.map(d => d.data())
    .sort((a, b) => (b.em?.toMillis?.() || 0) - (a.em?.toMillis?.() || 0)).slice(0, 200);
  const v = n => n === null || n === undefined ? "automática" : C.br(n);
  await modal({ titulo: "Histórico de notas", largo: true, ok: "Fechar", conteudo: hs.length
    ? `<ul>${hs.map(h => `<li><b>${esc(h.aluno)}</b> · ${esc(h.avaliacao)}: ${v(h.de)} → <b>${v(h.para)}</b> <span class="pequeno">${esc(h.por)} · ${h.em?.toDate ? h.em.toDate().toLocaleString("pt-BR") : ""}${h.origem === "planilha" ? " · planilha" : ""}</span></li>`).join("")}</ul>`
    : "<p>Nenhuma alteração ainda.</p>" });
}

// ------------------------------------------------------------ "Avaliações e média"
function editarAvaliacoes() {
  const rascunho = { avaliacoes: structuredClone(folha.cfg.avaliacoes), recado: folha.cfg.recado || "", corte: folha.cfg.corte };
  const simulado = {};
  const caixa = document.createElement("div");
  const temNota = id => folha.lista.some(al => C.ehNota(docAluno(al).manuais[id]));
  const opcoesProva = a => `<option value="">Digitada</option>` + doTurma().filter(p => !p.recuperacao && materiaDaProva(p, bancos) === sel.materia)
    .map(p => `<option value="${p.id}"${a.provaId === p.id ? " selected" : ""}>Prova: ${esc(p.titulo)}</option>`).join("");
  const mostrarSimulacao = () => {
    const lanc = new Set(rascunho.avaliacoes.filter(a => C.ehNota(simulado[a.id])).map(a => a.id));
    const r = C.calcular({ avaliacoes: rascunho.avaliacoes.map(a => ({ ...a, origem: "manual" })), manuais: simulado, lancadas: lanc, corte: rascunho.corte });
    caixa.querySelector("#ntSimRes").innerHTML = r.media === null ? "Digite notas de mentira para ver a média." :
      `Média: <b class="${r.media >= rascunho.corte ? "nt-boa" : "nt-baixa"}">${C.br(r.media)}</b>${r.falta ? ` · ${r.falta.tipo === "precisa" ? `precisaria de ${C.br(r.falta.nota)} no que falta` : r.falta.tipo === "garantido" ? "já garantido" : "não alcança mais"}` : ""}`;
  };
  const pintar = () => {
    const total = C.comPeso(rascunho.avaliacoes).reduce((s, a) => s + Number(a.peso), 0);
    caixa.innerHTML = `<h3>Modelos prontos <span class="pequeno">(sugestões; não excluem nota)</span></h3>
      <div class="nt-modelos">${C.MODELOS.map(m => `<button type="button" class="leve mini" data-modelo="${m.id}">${esc(m.nome)}</button>`).join("")}</div>
      <h3>Avaliações</h3>
      <div class="nt-barra">${C.comPeso(rascunho.avaliacoes).map((a, i) => `<span style="flex:${a.peso};background:hsl(${(i * 67 + 215) % 360} 60% 42%)" title="${esc(a.nome)}">${esc(a.sigla)} ${C.br(a.peso / total * 100)}%</span>`).join("")}</div>
      <p class="pequeno">${esc(C.contaPorExtenso(rascunho.avaliacoes))}</p>
      ${rascunho.avaliacoes.map((a, i) => `<div class="nt-av" data-i="${i}">
        <input data-c="sigla" value="${esc(a.sigla)}" maxlength="8" aria-label="Sigla">
        <input data-c="nome" value="${esc(a.nome)}" maxlength="80" aria-label="Nome que o aluno vê">
        <select data-c="provaId" aria-label="Origem da nota">${opcoesProva(a)}</select>
        <input type="date" data-c="data" value="${esc(a.data || "")}" aria-label="Data prevista">
        <select data-c="substitui" aria-label="Substitutiva"><option value="">Tem peso próprio</option><option value="menor"${a.substitui === "menor" ? " selected" : ""}>Substitui a menor, se for maior</option>${rascunho.avaliacoes.filter(x => x.id !== a.id && !x.substitui).map(x => `<option value="${esc(x.id)}"${a.substitui === x.id ? " selected" : ""}>Substitui ${esc(x.sigla)}, se for maior</option>`).join("")}</select>
        <span class="nt-peso"${a.substitui ? " hidden" : ""}><button type="button" class="leve mini" data-peso="-5" aria-label="Menos peso">−</button><b>${a.peso}</b><button type="button" class="leve mini" data-peso="5" aria-label="Mais peso">＋</button></span>
        <span class="nt-ordem"><button type="button" class="leve mini" data-mover="-1" aria-label="Subir">↑</button><button type="button" class="leve mini" data-mover="1" aria-label="Descer">↓</button><button type="button" class="leve mini" data-excluir aria-label="Excluir">🗑</button></span></div>`).join("")}
      <button type="button" class="leve mini" data-nova>＋ Nova avaliação</button>
      <h3>Simulador</h3>
      <div class="nt-sim">${rascunho.avaliacoes.map(a => `<label>${esc(a.sigla)}<input inputmode="decimal" data-sim="${esc(a.id)}" value="${C.ehNota(simulado[a.id]) ? C.br(simulado[a.id]) : ""}"></label>`).join("")}</div>
      <p id="ntSimRes"></p>
      <label for="ntRecado">Recado para os alunos</label><textarea id="ntRecado" rows="3" maxlength="600">${esc(rascunho.recado)}</textarea>
      <label for="ntCorte">Nota de corte (abaixo disso é recuperação)</label><input id="ntCorte" type="number" min="0" max="100" step="1" value="${rascunho.corte}" style="max-width:120px">`;
    mostrarSimulacao();
  };
  caixa.addEventListener("click", async e => {
    const b = e.target.closest("button"); if (!b) return;
    const i = Number(b.closest("[data-i]")?.dataset.i), a = rascunho.avaliacoes[i];
    if (b.dataset.modelo) rascunho.avaliacoes = C.aplicarModelo(rascunho.avaliacoes, C.MODELOS.find(m => m.id === b.dataset.modelo), temNota);
    else if (b.dataset.peso) a.peso = Math.max(5, Math.min(100, Number(a.peso) + Number(b.dataset.peso)));
    else if (b.dataset.mover) { const j = i + Number(b.dataset.mover); if (j < 0 || j >= rascunho.avaliacoes.length) return; [rascunho.avaliacoes[i], rascunho.avaliacoes[j]] = [rascunho.avaliacoes[j], a]; }
    else if ("excluir" in b.dataset) {
      if (!(await confirmar(`Excluir "${a.sigla} · ${a.nome}"?${temNota(a.id) ? " Ela tem notas digitadas, que deixam de contar." : ""}`, { titulo: "Excluir avaliação", ok: "Excluir", perigo: true }))) return;
      rascunho.avaliacoes.splice(i, 1);
      rascunho.avaliacoes.forEach(x => { if (x.substitui === a.id) x.substitui = ""; });
    } else if ("nova" in b.dataset) rascunho.avaliacoes.push({ id: C.novoId(), sigla: "N" + (rascunho.avaliacoes.length + 1), nome: "Nova avaliação", peso: 10, data: "", origem: "manual", provaId: "", substitui: "" });
    else return;
    pintar();
  });
  caixa.addEventListener("input", e => {
    const el = e.target;
    if (el.id === "ntRecado") rascunho.recado = el.value;
    else if (el.id === "ntCorte") { rascunho.corte = Math.max(0, Math.min(100, Number(el.value) || 0)); mostrarSimulacao(); }
    else if (el.dataset.sim) { const n = C.lerNota(el.value); if (C.ehNota(n)) simulado[el.dataset.sim] = n; else delete simulado[el.dataset.sim]; mostrarSimulacao(); }
    else if (el.dataset.c === "sigla" || el.dataset.c === "nome" || el.dataset.c === "data") rascunho.avaliacoes[Number(el.closest("[data-i]").dataset.i)][el.dataset.c] = el.value;
  });
  caixa.addEventListener("change", e => {
    const el = e.target, a = rascunho.avaliacoes[Number(el.closest("[data-i]")?.dataset.i)];
    if (el.dataset.c === "provaId") {
      a.provaId = el.value; a.origem = el.value ? "prova" : "manual";
      const p = provaDe(el.value); if (p) { a.nome = p.titulo; a.data = p.dataProva || a.data; }
    } else if (el.dataset.c === "substitui") { a.substitui = el.value; a.peso = el.value ? 0 : Number(a.peso) || 10; }
    else if (el.dataset.c !== "sigla") return;
    pintar();
  });
  pintar();
  drawer({ titulo: "Avaliações e média", largo: true, corpo: caixa, acoes: [{ t: "Salvar", onClick: async () => {
    const siglas = rascunho.avaliacoes.map(a => a.sigla.trim().toUpperCase());
    if (siglas.some(s => !s) || new Set(siglas).size !== siglas.length) { toast("Cada avaliação precisa de uma sigla diferente.", "erro"); return false; }
    try {
      await fila;
      await salvarConfig({ avaliacoes: rascunho.avaliacoes.map(a => ({ ...a, sigla: a.sigla.trim(), nome: a.nome.trim() || a.sigla.trim() })), recado: rascunho.recado.trim(), corte: rascunho.corte });
      toast("Avaliações salvas.", "ok");
      abrirFolha();
      return true;
    } catch (e) { toast("Não foi possível salvar. " + traduzirErro(e), "erro"); return false; }
  } }] });
}

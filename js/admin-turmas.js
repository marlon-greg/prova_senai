// Painel do professor: turmas e alunos. (Separado do admin.js.)
import { lerArea, marcaTeste } from "./area.js";
import { db, esc, $, toast, dataBR, confirmar, modal, traduzirErro, iniciais, chaveNome, rotuloDias, nomeTurma, DIAS_SEMANA_LONGO, rotuloSemestre, semestreDaProva, materiaDaProva, chaveTexto, semestreCursoAtual, periodoLetivo } from "./common.js?v=20261209a";
import { anoEfetivo, noAno, seletorAnoHTML, ligarSeletorAno } from "./ano-turmas.js";
import { soDoCelso, sincronizarTurmas } from "./turmas-celso.js";
import { meusPlanos } from "./planejamento-api.js?v=20261221a";
import { listarPlanos } from "./admin-org.js";
import { exportarExcel, exportarPDF } from "./exportar-turmas.js?v=20261110b";
import { ic } from "./icones.js";
import { vinculosDaTurma, nomePessoa } from "./vinculos.js?v=20261216a";
import { drawer, menuHTML, itemMenu, vazio, pl, seta } from "./ui.js";
import { collection, doc, getDocs, addDoc, updateDoc, deleteDoc, query, where, writeBatch, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { lerStatusAlunos, chipStatus } from "./status-aluno.js";
import { eu, podeEditar, ehAdmin, carregarVinculos, URL_AULAS, abrirAba } from "./admin-nucleo.js?v=20261221a";
import { bancosCache, listarBancos, setFiltroTurmaPendente, semAcento } from "./admin-somativas.js?v=20261221a";

// o que roda na carga da tela fica guardado e o admin.js executa depois que todos os arquivos existem
const aoCarregar = [];
function naCarga(f) { aoCarregar.push(f); }

// ============================================================ TURMAS
export let turmasCache = [];
export async function listarTurmas() {
  const s = await lerArea(collection(db, "turmas"));
  turmasCache = soDoCelso(s.docs.map(d => ({ id: d.id, ...d.data() }))).sort((a, b) => (a.nome || "").localeCompare(b.nome || "", "pt-BR"));
  return turmasCache;
}
const RE_EMAIL = /[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}/gi;
// Lê a lista colada: uma pessoa por linha, com o nome completo e/ou o e-mail
// ("Maria da Silva", "Maria da Silva <maria@edu.senai.br>", "maria@edu.senai.br", "Maria da Silva;maria@...").
// Linha com vários e-mails (lista antiga separada por vírgula) = vários alunos só com e-mail.
// Devolve { alunos: [{ nome, email }], repetidos: [nomes iguais sem e-mail] }
function extrairAlunos(txt) {
  const alunos = [], porEmail = new Set(), porNome = new Map(), repetidos = new Set();
  const add = (nome, email) => {
    if (email) { if (porEmail.has(email)) return; porEmail.add(email); alunos.push({ nome, email }); return; }
    const k = chaveNome(nome);
    if (!k) return;
    if (porNome.has(k)) { repetidos.add(nome); return; }
    porNome.set(k, true); alunos.push({ nome, email: null });
  };
  for (const linha of String(txt || "").normalize("NFC").split(/\r?\n/)) {
    const emails = (linha.match(RE_EMAIL) || []).map(e => e.toLowerCase());
    if (emails.length > 1) { emails.forEach(e => add("", e)); continue; }
    const nome = linha.replace(RE_EMAIL, " ").replace(/^\s*\d+\s*[.)\-–]?\s+/, "")   // tira "12." / "3 -" do começo (numeração da planilha)
      .replace(/[<>()[\]"'|;,\t]+/g, " ").replace(/\s+/g, " ").trim();
    add(/[a-zà-ÿ]/i.test(nome) ? nome : "", emails[0] || null);
  }
  // o mesmo aluno com e-mail numa linha e só com o nome em outra: fica a linha com e-mail
  const comEmail = new Set(alunos.filter(a => a.email && a.nome).map(a => chaveNome(a.nome)));
  return { alunos: alunos.filter(a => a.email || !comEmail.has(chaveNome(a.nome))), repetidos: [...repetidos] };
}
// alunos de uma turma salva; turmas antigas só têm "emails"; nomes vinculados no 1º login ganham o e-mail
export function alunosDaTurma(t) {
  const vinc = t.vinculos || {};
  if (!Array.isArray(t.alunos)) return (t.emails || []).map(e => ({ nome: "", email: e }));
  return t.alunos.map(a => a.email ? a : { nome: a.nome, email: vinc[chaveNome(a.nome)] || null, auto: !!vinc[chaveNome(a.nome)] });
}
const linhaAluno = a => a.email ? (a.nome ? `${a.nome} <${a.email}>` : a.email) : a.nome;
let turmaEditando = null;   // id da turma em edição (null = nova)
function previaTurma() {
  const txt = $("#tEmails").value, { alunos, repetidos } = extrairAlunos(txt);
  if (!txt.trim()) { $("#tPrevia").textContent = ""; return; }
  const comEmail = alunos.filter(a => a.email).length, soNome = alunos.length - comEmail;
  $("#tPrevia").innerHTML = `${alunos.length} aluno(s): ${comEmail} com e-mail` + (soNome ? `, <b>${soNome} só com o nome</b> (vinculam sozinhos no 1º login, se o nome da conta Google for igual)` : "") + "." +
    (repetidos.length ? `<br><span class="erro-texto">⚠ Nome repetido: ${repetidos.map(esc).join(", ")}. Dois alunos com o mesmo nome precisam do e-mail (escreva o e-mail na linha de cada um).</span>` : "");
}
naCarga(() => {
$("#tEmails").oninput = previaTurma;
$("#ftBusca").oninput = $("#ftSemestre").onchange = $("#ftMateria").onchange = $("#ftDia").onchange = $("#ftSemCurso").onchange = () => desenharTurmas();
});
const marcarDias = l => document.querySelectorAll("#tDias input").forEach(c => c.checked = (l || []).map(Number).includes(Number(c.value)));
const diasMarcados = () => [...document.querySelectorAll("#tDias input:checked")].map(c => Number(c.value));
function limparFormTurma() {
  turmaEditando = null; $("#tNome").value = ""; $("#tSemCurso").value = ""; $("#tEmails").value = ""; previaTurma(); marcarDias([]);
  $("#tFormTitulo").textContent = "Nova turma"; $("#btnCancelarTurma").classList.add("oculto");
  const d = drawerTurma; drawerTurma = null; d?.fechar();
}
// formulário da turma num drawer (o mesmo bloco #formTurma, com os mesmos ids)
let drawerTurma = null;
function abrirFormTurma() {
  if (!podeEditar()) return toast("Seu papel não permite cadastrar turmas.", "erro");
  if (drawerTurma) return;
  drawerTurma = drawer({ titulo: $("#tFormTitulo").textContent, corpo: $("#formTurma"), largo: true,
    aoFechar: () => { $("#formTurma").classList.add("oculto"); if (drawerTurma) { drawerTurma = null; limparFormTurma(); } },
    acoes: [{ t: "Cancelar", classe: "leve" }, { t: "Salvar turma", onClick: () => { $("#btnSalvarTurma").click(); return false; } }] });
}
naCarga(() => {
// turma não se cria à mão: vem do Planejamento (Celso). O botão atualiza a lista; os alunos são importados na turma que já existe (Editar)
$("#btnNovaTurma").onclick = async () => {
  const b = $("#btnNovaTurma"); b.disabled = true; toast("Consultando o Planejamento…", "ok");
  try {
    const n = await sincronizarTurmas(await meusPlanos());
    toast(n ? `${pl(n, "turma")} do Planejamento ${n === 1 ? "registrada" : "registradas"}.` : "As turmas já estão em dia com o Planejamento.", "ok");
    carregarTurmas();
  } catch (e) { toast(e.message || traduzirErro(e), "erro"); }
  finally { b.disabled = false; }
};
$("#btnCancelarTurma").onclick = limparFormTurma;
$("#btnSalvarTurma").onclick = async () => {
  if (!podeEditar()) return toast("Seu papel não permite cadastrar turmas.", "erro");
  if (!turmaEditando) return toast("Turma nova vem do Planejamento: use \"Atualizar do Planejamento\".", "erro");
  const nome = $("#tNome").value.trim(), { alunos, repetidos } = extrairAlunos($("#tEmails").value);
  if (!nome) return toast("Dê um nome para a turma.", "erro");
  if (!alunos.length) return toast("Cole pelo menos um aluno (nome completo ou e-mail).", "erro");
  if (repetidos.length) return toast(`Nome repetido: ${repetidos.join(", ")}. Coloque o e-mail desses alunos.`, "erro");
  const emails = [...new Set(alunos.filter(a => a.email).map(a => a.email))].sort();
  const nomesChave = alunos.filter(a => !a.email).map(a => chaveNome(a.nome));
  // vínculos já feitos foram incorporados ao texto (nome <e-mail>) ao abrir a edição: recomeça do zero
  const semCurso = Number($("#tSemCurso").value) || null;
  // guarda o semestre escolhido e o período de agora: daqui para frente ele avança sozinho
  const dados = { nome, semestreCurso: semCurso, semestreCursoRef: semCurso ? periodoLetivo() : null, diasAula: diasMarcados(), alunos: alunos.map(a => ({ nome: a.nome || "", email: a.email || null })), emails, nomesChave, vinculos: {} };
  if (!dados.diasAula.length && !(await confirmar("Nenhum dia de aula marcado. Sem os dias, o diário considera segunda a sexta. Salvar assim?", { titulo: "Dias de aula", ok: "Salvar assim", cancelar: "Voltar e marcar" }))) return;
  if (dados.diasAula.length && turmaEditando && !(await confirmar(`Salvar as alterações na turma ${nome}? (${alunos.length} aluno(s) na lista)`, { titulo: "Salvar turma", ok: "Salvar" }))) return;
  try {
    if (turmaEditando) await updateDoc(doc(db, "turmas", turmaEditando), { ...dados, atualizadoEm: serverTimestamp(), atualizadoPor: eu.email });
    else await addDoc(collection(db, "turmas"), { ...dados, ...marcaTeste(), criadoEm: serverTimestamp(), criadoPor: eu.email });
  } catch (e) { return toast("Não foi possível salvar a turma. " + traduzirErro(e), "erro"); }
  toast(`Turma ${nome} salva com ${alunos.length} aluno(s)` + (nomesChave.length ? ` (${nomesChave.length} aguardando o 1º login).` : "."), "ok");
  limparFormTurma(); carregarTurmas();
};
});
const turmasAbertas = new Set();   // turmas abertas pelo professor (começam fechadas)
let statusAlunos = new Map();   // e-mail -> status do dia (perfis)
let provasPorTurma = {}, turmaSemMat = {};   // turmaId -> [{ id, titulo, liberada }]
export async function carregarTurmas() {
  await carregarVinculos();
  const [, ps, pls, , st] = await Promise.all([listarTurmas(), lerArea(collection(db, "provas")).catch(() => null), listarPlanos().catch(() => []), listarBancos().catch(() => []), lerStatusAlunos().catch(() => new Map())]);
  statusAlunos = st;
  provasPorTurma = {};
  ps?.forEach(d => { const p = d.data(); if (p.turmaId) (provasPorTurma[p.turmaId] ||= []).push({ id: d.id, ...p }); });
  // semestre/matéria de cada turma: pelos planos de ensino e pelas provas
  turmaSemMat = {};
  const marca = (t, sem, mat) => { if (t) (turmaSemMat[t] ||= []).push({ sem, mat: chaveTexto(mat), nome: mat }); };
  pls.forEach(p => marca(p.turmaId, p.semestre, p.materia));
  Object.entries(provasPorTurma).forEach(([t, l]) => l.forEach(p => marca(t, semestreDaProva(p), materiaDaProva(p, bancosCache))));
  const todas = Object.values(turmaSemMat).flat();
  const preencher = (el, primeira, vals, rot = v => v) => { const a = el.value; el.innerHTML = `<option value="">${primeira}</option>` + vals.map(v => `<option value="${esc(v)}">${esc(rot(v))}</option>`).join(""); el.value = vals.includes(a) ? a : ""; };
  preencher($("#ftSemestre"), "📅 Todos os semestres", [...new Set(todas.map(x => x.sem))].sort().reverse(), rotuloSemestre);
  const mats = new Map(); todas.forEach(x => x.mat && mats.set(x.mat, x.nome));
  preencher($("#ftMateria"), "📚 Todas as matérias", [...mats.values()].sort((a, b) => a.localeCompare(b, "pt-BR")));
  desenharTurmas();
}
function desenharTurmas() {
  const box = $("#listaTurmas");
  if (!turmasCache.length) { $("#ftContagem").textContent = ""; box.innerHTML = vazio({ e: "👥", texto: "Nenhuma turma ainda. As turmas vêm do Planejamento: atualize e depois importe os alunos na turma.", acao: podeEditar() ? `<button type="button" data-nova-turma>Atualizar do Planejamento</button>` : "" }); box.querySelector("[data-nova-turma]")?.addEventListener("click", () => $("#btnNovaTurma").click()); return; }
  const busca = semAcento($("#ftBusca").value.trim()), fS = $("#ftSemestre").value, fM = chaveTexto($("#ftMateria").value), fD = $("#ftDia").value, fC = $("#ftSemCurso").value;
  const bateCurso = t => { if (!fC) return true; const sc = semestreCursoAtual(t); return fC === "sem" ? !sc : fC === "fim" ? !!sc?.concluida : sc && !sc.concluida && String(sc.n) === fC; };
  // pesquisa no nome da turma ou nos alunos (nome/e-mail); achou aluno = abre a lista com só quem bateu
  const anoSel = anoEfetivo(turmasCache), linhas = turmasCache.filter(t => noAno(t, anoSel)).filter(bateCurso).filter(t => !fD || (t.diasAula || []).map(String).includes(fD)).filter(t => (!fS && !fM) || (turmaSemMat[t.id] || []).some(x => (!fS || x.sem === fS) && (!fM || x.mat === fM))).map(t => {
    const al = alunosDaTurma(t);
    if (!busca || semAcento(`${t.nome} ${(t.diasAula || []).map(d => DIAS_SEMANA_LONGO[d]).join(" ")} ${rotuloDias(t.diasAula)}`).includes(busca)) return { t, al, achados: null };
    const achados = al.filter(a => semAcento(`${a.nome} ${a.email || ""}`).includes(busca));
    return achados.length ? { t, al, achados } : null;
  }).filter(Boolean);
  $("#ftContagem").textContent = busca || fS || fM || fD || fC ? `${linhas.length} de ${turmasCache.length} turma(s)` + (linhas.some(l => l.achados) ? ` · ${linhas.reduce((n, l) => n + (l.achados?.length || 0), 0)} aluno(s) encontrado(s)` : "") : `${turmasCache.length} turma(s)`;
  if (!linhas.length) { box.innerHTML = vazio({ e: "🔎", texto: "Nenhuma turma ou aluno com esses filtros." }); return; }
  box.innerHTML = seletorAnoHTML(turmasCache) + linhas.map(({ t, al, achados }) => {
    const pend = al.filter(a => !a.email), mostrar = achados || al;
    const stT = al.map(a => a.email && statusAlunos.get(a.email.toLowerCase())).filter(i => i?.hoje), dificeis = stT.filter(i => i.dificil).length;
    const pv = provasPorTurma[t.id] || [], sc = semestreCursoAtual(t), libs = pv.filter(p => p.liberada).length;
    const resumo = [pl(al.length, "aluno"), rotuloDias(t.diasAula) || "sem dias de aula", sc?.rotulo, `atualizada em ${dataBR(t.atualizadoEm || t.criadoEm)}`].filter(Boolean).join(" · ");
    const vinculo = a => !a.email ? `<span class="chip warn">aguardando o 1º login</span>` : a.auto ? `<span class="chip info">vinculado no login</span>` : `<span class="chip ok">vinculado</span>`;
    return `<details class="card sem-padding" data-turma="${t.id}" ${achados || turmasAbertas.has(t.id) ? "open" : ""}>
      <summary class="sub-cab"><span class="sc-tile sc-navy">${ic("users", { size: 20 })}</span><span class="sc-texto"><span class="sc-titulo">${esc(t.nome)}</span><span class="sc-resumo">${esc(resumo)}${achados ? ` · ${pl(achados.length, "encontrado")}` : ""}</span></span>
        <span class="sc-fim">${pend.length ? `<span class="chip warn">${pend.length} sem login</span>` : ""}
          ${stT.length ? `<button type="button" class="leve mini" data-status-turma="${t.id}" title="Como os alunos disseram que estão hoje">${pl(stT.length, "status", "status")} hoje${dificeis ? ` · ${pl(dificeis, "difícil", "difíceis")}` : ""}</button>` : ""}
          ${pv.length ? `<button class="leve mini" data-vprovas="${t.id}" title="${esc(pv.map(p => p.titulo).join(" · "))}">${ic("provas", { size: 16 })}${pl(pv.length, "somativa")}${libs ? ` · ${libs} ${libs === 1 ? "liberada" : "liberadas"}` : ""}</button>` : ""}
          ${podeEditar() ? `<button class="leve mini" data-edt="${t.id}">${ic("edit", { size: 16 })}Editar</button>` : ""}
          ${menuHTML({ aria: `Mais ações: ${t.nome}`, itensHTML: itemMenu({ i: "download", t: "Exportar em Excel", attrs: `data-xls-t="${t.id}"` }) + itemMenu({ i: "provas", t: "Exportar em PDF", attrs: `data-pdf-t="${t.id}"` }) +
            (ehAdmin() ? itemMenu({ i: "trash", t: "Excluir turma", perigo: true, attrs: `data-delt="${t.id}"` }) : "") })}</span>${seta()}</summary>
      <p class="pequeno" style="margin:10px 16px">${vinculosDaTurma(t.id).map(v => `<b>${esc(v.materia)}</b>: ${esc(nomePessoa(v.professor))}${v.auxiliares.length ? ` (auxiliar: ${esc(v.auxiliares.map(nomePessoa).join(", "))})` : ""}`).join(" · ") || "Nenhuma matéria vinculada a esta turma."} · <a href="${URL_AULAS}#/turmas" target="_blank" rel="noopener">gerenciar no sistema de aulas</a></p>
      <div class="tabela sem-borda"><table class="tabela-alunos"><thead><tr><th>Aluno</th><th>E-mail</th><th>Vínculo</th><th>Status do dia</th>${podeEditar() ? `<th><span class="oculto">Ações</span></th>` : ""}</tr></thead><tbody>${mostrar.map(a => `<tr>
        <td><span class="aluno-celula"><span class="avatar-p">${esc(iniciais(a.nome || a.email))}</span>${esc(a.nome || a.email)}</span></td><td class="pequeno">${esc(a.email || "")}</td><td>${vinculo(a)}</td><td>${a.email ? chipStatus(statusAlunos.get(a.email.toLowerCase()), esc) : ""}</td>
        ${podeEditar() ? `<td style="text-align:right">${menuHTML({ aria: `Ações: ${a.nome || a.email}`, itensHTML: itemMenu({ i: "turmas", t: "Mover para outra turma", attrs: `data-mover-al="${t.id}|${al.indexOf(a)}"` }) + itemMenu({ i: "trash", t: "Tirar da turma", perigo: true, attrs: `data-tirar-al="${t.id}|${al.indexOf(a)}"` }) })}</td>` : ""}</tr>`).join("")}</tbody></table></div></details>`;
  }).join("");
  turmasVisiveis = linhas.map(l => l.t);
  ligarSeletorAno(box, desenharTurmas);
  box.querySelectorAll("[data-xls-t]").forEach(b => b.onclick = () => exportarTurmas("xlsx", [turmasCache.find(x => x.id === b.dataset.xlsT)]));
  box.querySelectorAll("[data-pdf-t]").forEach(b => b.onclick = () => exportarTurmas("pdf", [turmasCache.find(x => x.id === b.dataset.pdfT)]));
  box.querySelectorAll("[data-tirar-al]").forEach(b => b.onclick = () => { const [id, i] = b.dataset.tirarAl.split("|"); tirarAluno(turmasCache.find(x => x.id === id), Number(i)); });
  box.querySelectorAll("[data-mover-al]").forEach(b => b.onclick = () => { const [id, i] = b.dataset.moverAl.split("|"); moverAluno(turmasCache.find(x => x.id === id), Number(i)); });
  box.querySelectorAll("[data-turma]").forEach(d => d.ontoggle = () => { if (busca) return; d.open ? turmasAbertas.add(d.dataset.turma) : turmasAbertas.delete(d.dataset.turma); });
  box.querySelectorAll("[data-status-turma]").forEach(b => b.onclick = () => abrirStatusTurma(turmasCache.find(x => x.id === b.dataset.statusTurma)));
  box.querySelectorAll("[data-vprovas]").forEach(b => b.onclick = () => { setFiltroTurmaPendente(b.dataset.vprovas); $("#fpBusca").value = ""; $("#fpStatus").value = ""; abrirAba("provas"); });
  box.querySelectorAll("[data-edt]").forEach(b => b.onclick = () => {
    const t = turmasCache.find(x => x.id === b.dataset.edt);
    turmaEditando = t.id; $("#tNome").value = t.nome || ""; const sc = semestreCursoAtual(t); $("#tSemCurso").value = sc && !sc.concluida ? String(sc.n) : ""; $("#tEmails").value = alunosDaTurma(t).map(linhaAluno).join("\n"); previaTurma(); marcarDias(t.diasAula);
    $("#tFormTitulo").textContent = `Editar turma ${t.nome}`; $("#btnCancelarTurma").classList.remove("oculto");
    abrirFormTurma();
  });
  box.querySelectorAll("[data-delt]").forEach(b => b.onclick = async () => {
    const t = turmasCache.find(x => x.id === b.dataset.delt);
    const usadas = (await getDocs(query(collection(db, "provas"), where("turmaId", "==", t.id)))).size;
    if (!(await confirmar(`Excluir a turma ${t.nome}?` + (usadas ? `\n\n${usadas} prova(s) usam esta turma: elas deixam de aceitar qualquer aluno até você escolher outra turma.` : ""), { titulo: "Excluir turma", ok: "Excluir", perigo: true }))) return;
    await deleteDoc(doc(db, "turmas", t.id)); if (turmaEditando === t.id) limparFormTurma(); carregarTurmas();
  });
}

// ---------- exportar (Excel / PDF): nome e e-mail dos alunos, cada turma separada
let turmasVisiveis = [];   // turmas que passam nos filtros da aba (o botão Exportar da barra usa estas)
function exportarTurmas(tipo, lista = turmasVisiveis) {
  lista = lista.filter(Boolean);
  if (!lista.length) return toast("Nenhuma turma para exportar com esses filtros.", "erro");
  const dados = lista.map(t => ({ nome: t.nome || "Turma", alunos: alunosDaTurma(t).map(a => ({ nome: a.nome || "", email: a.email || "" })),
    info: [rotuloDias(t.diasAula), semestreCursoAtual(t)?.rotulo].filter(Boolean).join(" · ") }));
  const titulo = lista.length === turmasCache.length ? "Todas as turmas" : "Turmas";
  if (tipo === "xlsx") { exportarExcel(dados, titulo); toast(`Planilha baixada: ${pl(lista.length, "turma")}${lista.length > 1 ? " (uma aba para cada, mais o resumo)" : ""}.`, "ok"); }
  else if (!exportarPDF(dados, titulo)) toast("O navegador bloqueou a janela. Libere pop-ups para este site.", "erro");
  else toast('Na janela que abriu, escolha "Salvar como PDF".', "ok");
}
naCarga(() => {
$("#btnTurmasXLS").onclick = () => exportarTurmas("xlsx");
$("#btnTurmasPDF").onclick = () => exportarTurmas("pdf");
});

// ---------- tirar um aluno da turma / mover para outra
// grava a lista no mesmo formato do formulário da turma (vínculos já feitos viram o e-mail na lista)
function dadosDaLista(lista) {
  const alunos = lista.map(a => ({ nome: a.nome || "", email: a.email ? a.email.toLowerCase() : null }));
  return { alunos, emails: [...new Set(alunos.filter(a => a.email).map(a => a.email))].sort(), nomesChave: alunos.filter(a => !a.email).map(a => chaveNome(a.nome)), vinculos: {} };
}
const mesmaPessoa = (a, b) => (a.email && b.email && a.email.toLowerCase() === b.email.toLowerCase()) || (!!a.nome && !!b.nome && chaveNome(a.nome) === chaveNome(b.nome) && (!a.email || !b.email || a.email.toLowerCase() === b.email.toLowerCase()));
const quem = a => a.nome ? `${a.nome}${a.email ? ` (${a.email})` : ""}` : a.email;
async function tirarAluno(t, i) {
  if (!t || !podeEditar()) return;
  const lista = alunosDaTurma(t), a = lista[i];
  if (!a) return;
  if (!(await confirmar(`Tirar ${quem(a)} da turma ${t.nome}?\n\nO aluno deixa de ver as provas desta turma. As notas e tentativas que ele já fez continuam guardadas.`, { titulo: "Tirar da turma", ok: "Tirar da turma", perigo: true }))) return;
  try { await updateDoc(doc(db, "turmas", t.id), { ...dadosDaLista(lista.filter((_, k) => k !== i)), atualizadoEm: serverTimestamp(), atualizadoPor: eu.email }); }
  catch (e) { return toast("Não foi possível tirar o aluno. " + traduzirErro(e), "erro"); }
  toast(`${a.nome || a.email} saiu da turma ${t.nome}.`, "ok");
  carregarTurmas();
}
async function moverAluno(t, i) {
  if (!t || !podeEditar()) return;
  const lista = alunosDaTurma(t), a = lista[i], outras = turmasCache.filter(x => x.id !== t.id);
  if (!a) return;
  if (!outras.length) return toast("Não há outra turma cadastrada. Crie a turma de destino primeiro.", "erro");
  let destinoId = "";
  const ok = await modal({ titulo: "Mover para outra turma", ok: "Mover", cancelar: "Cancelar",
    conteudo: `<p>Mover <b>${esc(quem(a))}</b> da turma <b>${esc(t.nome)}</b> para:</p>
      <label for="mvDestino">Turma de destino</label><select id="mvDestino"><option value="">— escolha a turma —</option>${outras.map(x => `<option value="${x.id}">${esc(nomeTurma(x))}</option>`).join("")}</select>
      <label class="check" style="margin-top:12px"><input type="checkbox" id="mvManter"> <span>Manter também na turma ${esc(t.nome)} (copiar em vez de mover)</span></label>
      <p class="pequeno">As notas e tentativas que o aluno já fez continuam guardadas.</p>`,
    antesDeConfirmar: async caixa => {
      destinoId = $("#mvDestino", caixa).value;
      const dest = turmasCache.find(x => x.id === destinoId), manter = $("#mvManter", caixa).checked;
      if (!dest) { toast("Escolha a turma de destino.", "erro"); return false; }
      const listaDest = alunosDaTurma(dest);
      if (listaDest.some(b => mesmaPessoa(a, b))) { toast(`${a.nome || a.email} já está na turma ${dest.nome}.`, "erro"); return false; }
      if (!(await confirmar(`${manter ? "Copiar" : "Mover"} ${quem(a)} ${manter ? "também para" : `de ${t.nome} para`} ${dest.nome}?`, { titulo: manter ? "Copiar aluno" : "Mover aluno", ok: manter ? "Copiar" : "Mover" }))) return false;
      const lote = writeBatch(db), carimbo = { atualizadoEm: serverTimestamp(), atualizadoPor: eu.email };
      lote.update(doc(db, "turmas", dest.id), { ...dadosDaLista([...listaDest, { nome: a.nome, email: a.email }]), ...carimbo });
      if (!manter) lote.update(doc(db, "turmas", t.id), { ...dadosDaLista(lista.filter((_, k) => k !== i)), ...carimbo });
      try { await lote.commit(); } catch (e) { toast("Não foi possível mover o aluno. " + traduzirErro(e), "erro"); return false; }
      toast(`${a.nome || a.email} ${manter ? "agora também está" : "agora está"} na turma ${dest.nome}.`, "ok");
      return true;
    } });
  if (ok) carregarTurmas();
}

// status do dia da turma: difíceis primeiro, depois os de hoje, depois os antigos
function abrirStatusTurma(t) {
  if (!t) return;
  const linhas = alunosDaTurma(t).filter(a => a.email).map(a => ({ a, i: statusAlunos.get(a.email.toLowerCase()) }))
    .sort((x, y) => (y.i?.hoje && y.i?.dificil) - (x.i?.hoje && x.i?.dificil) || (!!y.i?.hoje - !!x.i?.hoje) || (x.a.nome || x.a.email).localeCompare(y.a.nome || y.a.email, "pt-BR"));
  const hora = d => d ? d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";
  drawer({ titulo: `💬 Status da turma ${t.nome}`, ajuda: "<p>O aluno escolhe uma frase em “Como você está hoje?” na página dele. Os status difíceis (triste, estressado, ansioso…) aparecem primeiro: vale uma conversa. Status de outros dias aparecem com a data.</p>",
    corpoHTML: `<ul class="lista-status">${linhas.map(({ a, i }) => `<li class="${i?.hoje && i.dificil ? "dificil" : ""}"><b>${esc(a.nome || a.email)}</b> ${i ? chipStatus(i, esc) + ` <span class="pequeno">${hora(i.em)}</span>` : `<span class="pequeno">sem status</span>`}</li>`).join("")}</ul>`,
    acoes: [{ t: "Fechar", classe: "leve" }] });
}

export const montarTelaTurmas = () => aoCarregar.forEach(f => f());

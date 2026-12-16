// Painel → "Projetos": cada projeto define COMO a nota é montada.
// O professor liga/desliga, renomeia e cria as áreas da nota (ex.: sem Apresentação), escolhe se usa requisitos
// e edita os critérios de cada área. Mesmo modelo do simulador (docs/SIMULADOR-PROJETOS.html).
// Equipes, GitHub, dailies e notas por aluno vêm nas próximas etapas (docs/PROJETOS-PENDENTE.md).
import { db, esc, $, toast, confirmar, traduzirErro } from "./common.js";
import { drawer, vazio } from "./ui.js";
import { collection, doc, getDocs, addDoc, setDoc, deleteDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

let ctx = null, projetos = [];
export function iniciarProjetos(c) { ctx = c; }

/* ---------- modelo (puro) ---------- */
export const ESC = { grupo: "Equipe", aluno: "Individual", ambos: "Equipe e individual" };
export const areasPadrao = () => [
  { id: "codigo", nome: "Código", peso: 25, on: true, esc: "grupo", fixa: true },
  { id: "doc", nome: "Documentação", peso: 25, on: true, esc: "grupo", fixa: true },
  { id: "apres", nome: "Apresentação", peso: 25, on: true, esc: "ambos", fixa: true },
  { id: "desemp", nome: "Desempenho", peso: 25, on: true, esc: "aluno", fixa: true }];
export const partesDe = a => a.esc === "ambos"
  ? [{ k: a.id + "G", esc: "grupo", nome: a.nome + " (equipe)" }, { k: a.id + "I", esc: "aluno", nome: a.nome + " (individual)" }]
  : [{ k: a.id, esc: a.esc, nome: a.nome }];
export const areasOn = o => o.areas.filter(a => a.on);
export const partes = o => areasOn(o).flatMap(partesDe);
const K = (nome, pts, auto) => (auto ? { nome, pts, auto } : { nome, pts });
export function rubricaDe(funcs) {
  const l = funcs.length ? funcs : ["Funcionalidades do projeto"], base = Math.floor(65 / l.length);
  return {
    codigo: [...l.map((n, i) => K(n, i ? base : 65 - base * (l.length - 1))), K("Roda sem erros", 15), K("Organização e boas práticas", 10, "org"), K("Versionamento (Git)", 10, "git")],
    doc: [K("Introdução e ferramentas", 10), K("Requisitos funcionais", 20), K("Requisitos não funcionais", 15), K("Regras de negócio", 15), K("Diagrama de caso de uso", 15), K("Diagrama do banco", 15), K("Padrão e coerência", 10)],
    apresG: [K("Slides", 25), K("Problema e solução claros", 25), K("Demonstração do sistema", 25), K("Organização e tempo", 25)],
    apresI: [K("Clareza e segurança", 35), K("Domínio do conteúdo", 35), K("Participação", 30)],
    desemp: [K("Entrega", 25, "entrega"), K("Contribuição técnica", 25, "contrib"), K("Colaboração", 25, "colab"), K("Constância", 25, "const")] };
}
const generico = () => [K("Critério 1", 50), K("Critério 2", 50)];
export function garantir(o) { o.areas.forEach(a => partesDe(a).forEach(x => { if (!o.rubrica[x.k]) o.rubrica[x.k] = generico(); })); }
function repartir(o, igual) {   // pesos das áreas ligadas somam 100 (igual, ou mantendo a proporção)
  const on = areasOn(o); if (!on.length) return;
  const t = on.reduce((s, a) => s + (+a.peso || 0), 0); let r = 100;
  on.forEach((a, i) => { const v = i === on.length - 1 ? r : Math.round(igual || !t ? 100 / on.length : (+a.peso || 0) * 100 / t); a.peso = v; r -= v; });
}
const soma = l => l.reduce((s, c) => s + (+c.pts || 0), 0);
// o que impede de salvar (texto) ou "" se está tudo certo
export function problema(o) {
  if (!o.nome.trim()) return "Dê um nome ao projeto.";
  if (!o.inicio || !o.fim || o.fim <= o.inicio) return "O fim precisa ser depois do início.";
  if (!areasOn(o).length) return "Ligue pelo menos uma área da nota.";
  if (o.areas.some(a => !a.nome.trim())) return "Toda área precisa de um nome.";
  if (areasOn(o).reduce((s, a) => s + (+a.peso || 0), 0) !== 100) return "Os pesos das áreas ligadas precisam somar 100%.";
  if (partes(o).some(x => soma(o.rubrica[x.k]) !== 100)) return "Os critérios de cada área precisam somar 100.";
  return "";
}

/* ---------- lista ---------- */
export async function carregarProjetos() {
  const box = $("#projetosLista"), pode = ctx.podeEditar();
  const b = $("#btnNovoProjeto"); if (b) { b.classList.toggle("oculto", !pode); b.onclick = () => editarProjeto(null); }
  box.innerHTML = `<p class="pequeno">Carregando…</p>`;
  try { projetos = (await getDocs(collection(db, "projetos"))).docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.inicio || "").localeCompare(a.inicio || "")); }
  catch (e) { box.innerHTML = `<div class="card"><p>${esc(traduzirErro(e))}</p></div>`; return; }
  if (!projetos.length) { box.innerHTML = vazio({ e: "📁", texto: "Nenhum projeto ainda. Crie o primeiro e escolha o que vai valer nota.", acao: pode ? `<button type="button" data-novo>+ Novo projeto</button>` : "" }); box.querySelector("[data-novo]")?.addEventListener("click", () => editarProjeto(null)); return; }
  box.innerHTML = projetos.map(p => `<article class="card proj-card"><div class="linha entre"><div><h3 style="margin:0">${esc(p.nome)}</h3>
      <span class="pequeno">${esc(p.turmaNome || "Sem turma")} · ${dataBr(p.inicio)} a ${dataBr(p.fim)}</span></div>
      ${pode ? `<span class="linha"><button type="button" data-edit="${p.id}">Editar</button><button type="button" class="perigo" data-del="${p.id}">Apagar</button></span>` : ""}</div>
    <div class="chips">${areasOn(p).map(a => `<span class="chip navy">${esc(a.nome)} ${a.peso}%</span>`).join("") || '<span class="chip off">nenhuma área ligada</span>'}
      ${p.usaReqs === false ? '<span class="chip off">sem requisitos</span>' : '<span class="chip off">com requisitos</span>'}</div></article>`).join("");
  box.querySelectorAll("[data-edit]").forEach(x => x.onclick = () => editarProjeto(projetos.find(p => p.id === x.dataset.edit)));
  box.querySelectorAll("[data-del]").forEach(x => x.onclick = async () => {
    const p = projetos.find(q => q.id === x.dataset.del);
    if (!(await confirmar(`Apagar o projeto “${p.nome}”?`, { titulo: "Apagar projeto", ok: "Apagar", perigo: true }))) return;
    try { await deleteDoc(doc(db, "projetos", p.id)); toast("Projeto apagado.", "ok"); carregarProjetos(); } catch (e) { toast(traduzirErro(e), "erro"); }
  });
}
const dataBr = d => d ? d.split("-").reverse().join("/") : "–";

/* ---------- criar / editar ---------- */
async function editarProjeto(orig) {
  const turmas = await ctx.listarTurmas().catch(() => []);
  const o = orig ? JSON.parse(JSON.stringify(orig)) : { nome: "", turmaId: "", turmaNome: "", inicio: "", fim: "", areas: areasPadrao(), usaReqs: true, rubrica: rubricaDe(["Cadastro", "Login e permissões"]) };
  o.areas ||= areasPadrao(); o.rubrica ||= rubricaDe([]); garantir(o);
  let critT = "codigo";
  const corpo = document.createElement("div");
  const refresco = () => {   // atualiza somas e fórmula sem refazer a tela (refazer no blur engolia o clique seguinte)
    const l = o.rubrica[critT] || [], tp = areasOn(o).reduce((s, a) => s + (+a.peso || 0), 0);
    const chip = (k, t, ok) => { const e = corpo.querySelector(`[data-soma=${k}]`); if (e) { e.textContent = t; e.className = "chip " + (ok ? "ok" : "err"); } };
    chip("areas", `pesos somam ${tp}%`, tp === 100); chip("crit", `soma ${soma(l)}`, soma(l) === 100);
    const f = corpo.querySelector("[data-formula]"); if (f) f.innerHTML = formula();
    const bs = corpo.querySelectorAll("[data-crit-aba]"), ps = partes(o); if (bs.length === ps.length) bs.forEach((b, i) => b.textContent = ps[i].nome);
  };
  const formula = () => `<b>Nota final (0 a 100)</b> = ${areasOn(o).map(a => `${esc(a.nome)} ${a.peso}%`).join(" + ") || "nenhuma área ligada"}`;
  const desenhar = () => {
    garantir(o); const ps = partes(o); if (!ps.some(x => x.k === critT)) critT = ps[0]?.k || "codigo";
    const l = o.rubrica[critT] || [], tp = areasOn(o).reduce((s, a) => s + (+a.peso || 0), 0), reqs = o.usaReqs !== false;
    corpo.innerHTML = `<div class="proj-form">
      <label>Nome do projeto<input id="pjNome" value="${esc(o.nome)}" placeholder="Ex.: Sistema integrador"></label>
      <label>Turma<select id="pjTurma"><option value="">Sem turma</option>${turmas.map(t => `<option value="${t.id}"${t.id === o.turmaId ? " selected" : ""}>${esc(t.nome)}</option>`).join("")}</select></label>
      <label>Início<input type="date" id="pjIni" value="${o.inicio || ""}"></label><label>Fim<input type="date" id="pjFim" value="${o.fim || ""}"></label></div>
    <h3>O que vai valer nota</h3><p class="pequeno">Ligue só as áreas que você vai avaliar, renomeie ou crie outras. Os pesos das áreas ligadas somam 100.</p>
    <div class="pj-areas">${o.areas.map((a, i) => `<div class="pj-ar${a.on ? "" : " off"}"><input type="checkbox" data-ar="${i}" data-k="on"${a.on ? " checked" : ""} aria-label="Avaliar ${esc(a.nome)}">
      <input data-ar="${i}" data-k="nome" value="${esc(a.nome)}" aria-label="Nome da área"><select data-ar="${i}" data-k="esc" aria-label="Vale para">${Object.entries(ESC).map(([v, t]) => `<option value="${v}"${v === a.esc ? " selected" : ""}>${t}</option>`).join("")}</select>
      <span class="linha"><input type="number" min="0" max="100" data-ar="${i}" data-k="peso" value="${a.on ? a.peso : ""}" placeholder="–"${a.on ? "" : " disabled"} aria-label="Peso">%</span>
      ${a.fixa ? "<span></span>" : `<button type="button" class="icone" data-del-area="${i}" aria-label="Remover área">✕</button>`}</div>`).join("")}</div>
    <p class="linha"><button type="button" data-add-area>+ Nova área</button><button type="button" data-igual>Dividir pesos igualmente</button><span class="chip ${tp === 100 ? "ok" : "err"}" data-soma="areas">pesos somam ${tp}%</span></p>
    <p><label class="linha"><input type="checkbox" id="pjReqs"${reqs ? " checked" : ""}> Usar os requisitos do projeto nos critérios de código</label>
      <span class="pequeno">${reqs ? "Os critérios de código podem ser as funcionalidades/requisitos do projeto." : "Sem requisitos: o código é avaliado por critérios mais gerais, que você edita abaixo."}</span></p>
    <div class="pj-formula" data-formula>${formula()}</div>
    ${ps.length ? `<div class="abas-turmas" role="tablist">${ps.map(x => `<button type="button" class="aba-turma${x.k === critT ? " ativa" : ""}" data-crit-aba="${x.k}">${esc(x.nome)}</button>`).join("")}</div>
      <div class="linha entre" style="margin:12px 0 6px"><span class="pequeno">Dentro desta área os critérios somam 100.</span><span class="chip ${soma(l) === 100 ? "ok" : "err"}" data-soma="crit">soma ${soma(l)}</span></div>
      ${l.map((c, i) => `<div class="linha pj-crit"><input data-cr="${i}" data-k="nome" value="${esc(c.nome)}" aria-label="Critério"><input type="number" min="0" max="100" data-cr="${i}" data-k="pts" value="${c.pts}" aria-label="Pontos"><button type="button" class="icone" data-del-crit="${i}" aria-label="Remover critério">✕</button></div>`).join("")}
      <p class="linha"><button type="button" data-add-crit>+ critério</button><button type="button" data-rep-crit>Repartir pontos</button></p>` : vazio({ texto: "Ligue pelo menos uma área." })}`;
    liga();
  };
  const liga = () => {
    const q = (s, f) => corpo.querySelectorAll(s).forEach(f);
    $("#pjNome", corpo).oninput = e => o.nome = e.target.value;
    $("#pjTurma", corpo).onchange = e => { o.turmaId = e.target.value; o.turmaNome = turmas.find(t => t.id === o.turmaId)?.nome || ""; };
    $("#pjIni", corpo).onchange = e => o.inicio = e.target.value; $("#pjFim", corpo).onchange = e => o.fim = e.target.value;
    q("[data-ar]", el => el.onchange = () => {
      const a = o.areas[+el.dataset.ar], k = el.dataset.k;
      if (k === "on") { if (!el.checked && areasOn(o).length === 1) { toast("Deixe pelo menos uma área ligada.", "erro"); return desenhar(); } a.on = el.checked; repartir(o); desenhar(); }
      else if (k === "peso") { a.peso = +el.value || 0; refresco(); }
      else if (k === "nome") { a.nome = el.value; refresco(); }
      else { a.esc = el.value; desenhar(); }
    });
    q("[data-del-area]", b => b.onclick = () => { const a = o.areas[+b.dataset.delArea]; partesDe(a).forEach(x => delete o.rubrica[x.k]); o.areas.splice(+b.dataset.delArea, 1); repartir(o); desenhar(); });
    corpo.querySelector("[data-add-area]").onclick = () => { o.areas.push({ id: "a" + Date.now().toString(36), nome: "Nova área", peso: 0, on: true, esc: "grupo" }); repartir(o, true); desenhar(); };
    corpo.querySelector("[data-igual]").onclick = () => { repartir(o, true); desenhar(); };
    $("#pjReqs", corpo).onchange = e => { o.usaReqs = e.target.checked; if (!o.usaReqs) { o.rubrica.codigo = rubricaDe([]).codigo; toast("Critérios de código trocados pelos gerais.", "info"); } desenhar(); };
    q("[data-crit-aba]", b => b.onclick = () => { critT = b.dataset.critAba; desenhar(); });
    q("[data-cr]", el => el.onchange = () => { const c = o.rubrica[critT][+el.dataset.cr]; c[el.dataset.k] = el.dataset.k === "pts" ? +el.value || 0 : el.value; refresco(); });
    q("[data-del-crit]", b => b.onclick = () => { o.rubrica[critT].splice(+b.dataset.delCrit, 1); desenhar(); });
    corpo.querySelector("[data-add-crit]")?.addEventListener("click", () => { o.rubrica[critT].push(K("Novo critério", 0)); desenhar(); });
    corpo.querySelector("[data-rep-crit]")?.addEventListener("click", () => { const l = o.rubrica[critT], base = Math.floor(100 / l.length); l.forEach((c, j) => c.pts = j ? base : 100 - base * (l.length - 1)); desenhar(); });
  };
  desenhar();
  drawer({ titulo: orig ? `Editar projeto: ${orig.nome}` : "Novo projeto", corpo, largo: true, acoes: [
    { t: "Cancelar", esquerda: true, onClick: () => true },
    { t: orig ? "Salvar" : "Criar projeto", classe: "primario", onClick: async () => {
      const p = problema(o); if (p) { toast(p, "erro"); return false; }
      const { id, ...dados } = o;
      try {
        if (orig) await setDoc(doc(db, "projetos", orig.id), { ...dados, atualizadoEm: serverTimestamp() }, { merge: true });
        else await addDoc(collection(db, "projetos"), { ...dados, criadoEm: serverTimestamp(), criadoPor: ctx.eu.email });
        toast(orig ? "Projeto salvo." : "Projeto criado.", "ok"); carregarProjetos();
      } catch (e) { toast(traduzirErro(e), "erro"); return false; }
    } }] });
}

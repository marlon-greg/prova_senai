// Painel → "Projetos": cada projeto define COMO a nota é montada (áreas ligáveis, requisitos opcionais, critérios),
// tem equipes, dailies e notas por área/aluno. Mesmo modelo do simulador (docs/SIMULADOR-PROJETOS.html).
// Ainda não tem: GitHub (commits, cards, alertas automáticos), sprints e relatos — ver docs/PROJETOS-PENDENTE.md.
import { lerArea, marcaTeste } from "./area.js";
import { db, esc, $, toast, confirmar, traduzirErro } from "./common.js";
import { drawer, vazio } from "./ui.js";
import { ic } from "./icones.js";
import { ESC, GRAV, SEMANA, FREQ, areasPadrao, partesDe, areasOn, partes, parteDe, rubricaDe, garantir, repartir, soma, problema, chaveDe, indicesDeAcesso,
  agenda, textoDias, idDaily, dataBr, dividir, hojeISO, critsDe, notaCrit, avaliada, notaParte, notasAreas, notaFinal, um } from "./projetos-calculo.js";
import { collection, doc, getDocs, addDoc, setDoc, deleteDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

let ctx = null, projetos = [];
let det = null;   // projeto aberto: { p, sub, eq, av, resp, nota: { alvo, parte, quadro } }
export function iniciarProjetos(c) { ctx = c; }
const box = () => $("#projetosLista");
const pode = () => ctx.podeEditar();
const K = (nome, pts) => ({ nome, pts });

/* ============================================================ LISTA */
export async function carregarProjetos() {
  const b = $("#btnNovoProjeto"); if (b) { b.classList.toggle("oculto", !pode()); b.onclick = () => editarProjeto(null); }
  if (det) return abrirProjeto(det.p.id);
  await listar();
}
async function listar() {
  det = null; box().innerHTML = `<p class="pequeno">Carregando…</p>`;
  try { projetos = (await lerArea(collection(db, "projetos"))).docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.inicio || "").localeCompare(a.inicio || "")); }
  catch (e) { box().innerHTML = `<div class="card"><p>${esc(traduzirErro(e))}</p></div>`; return; }
  if (!projetos.length) { box().innerHTML = vazio({ e: "📁", texto: "Nenhum projeto ainda. Crie o primeiro e escolha o que vai valer nota.", acao: pode() ? `<button type="button" class="primario" data-novo>+ Novo projeto</button>` : "" }); box().querySelector("[data-novo]")?.addEventListener("click", () => editarProjeto(null)); return; }
  box().innerHTML = projetos.map(p => `<article class="card proj-card cartao"><h3 class="cartao-titulo">${esc(p.nome)}</h3>
    <p class="cartao-meta">${esc(p.turmaNome || "Sem turma")} · ${dataBr(p.inicio)} a ${dataBr(p.fim)} · ${(p.equipes || []).length} ${(p.equipes || []).length === 1 ? "equipe" : "equipes"}</p>
    <div class="cartao-badges">${areasOn(p).map(a => `<span class="chip navy">${esc(a.nome)} ${a.peso}%</span>`).join("") || '<span class="chip off">nenhuma área ligada</span>'}<span class="chip off">${p.usaReqs === false ? "sem requisitos" : "com requisitos"}</span></div>
    <div class="cartao-acoes"><button type="button" class="primario mini" data-abrir="${p.id}">Abrir projeto</button>${pode() ? `<button type="button" class="perigo mini" data-del="${p.id}">Excluir</button>` : ""}</div></article>`).join("");
  box().querySelectorAll("[data-abrir]").forEach(x => x.onclick = () => abrirProjeto(x.dataset.abrir));
  box().querySelectorAll("[data-del]").forEach(x => x.onclick = async () => {
    const p = projetos.find(q => q.id === x.dataset.del);
    if (!(await confirmar(`Excluir o projeto “${p.nome}”?\n\nAs dailies e as notas lançadas dele ficam sem acesso.`, { titulo: "Excluir projeto", ok: "Excluir", perigo: true }))) return;
    try { await deleteDoc(doc(db, "projetos", p.id)); toast("Projeto excluído.", "ok"); listar(); } catch (e) { toast(traduzirErro(e), "erro"); }
  });
}

/* ============================================================ DETALHE */
async function abrirProjeto(id, sub) {
  box().innerHTML = `<p class="pequeno">Carregando…</p>`;
  try {
    const [pd, rs, av, rl, pc] = await Promise.all([getDocs(collection(db, "projetos")), getDocs(collection(db, "projetos", id, "dailies")), getDocs(collection(db, "projetos", id, "avaliacoes")), getDocs(collection(db, "projetos", id, "relatos")).catch(() => ({ docs: [] })), getDocs(collection(db, "projetos", id, "pareceres")).catch(() => ({ docs: [] }))]);
    const d = pd.docs.find(x => x.id === id); if (!d) return listar();
    const avs = {}; av.forEach(x => { avs[x.id] = x.data(); });
    det = { p: { id, ...d.data() }, sub: sub || det?.sub || "resumo", eq: det?.p?.id === id ? det.eq : 1, resp: rs.docs.map(x => ({ id: x.id, ...x.data() })), av: avs, relatos: rl.docs.map(x => ({ id: x.id, ...x.data() })), pareceres: pc.docs.map(x => ({ id: x.id, ...x.data() })), nota: det?.p?.id === id ? det.nota : { alvo: "grupo", parte: "", quadro: false } };
  } catch (e) { box().innerHTML = `<div class="card"><p>${esc(traduzirErro(e))}</p></div>`; return; }
  det.p.equipes ||= []; if (!det.p.equipes.some(e => e.n === det.eq)) det.eq = det.p.equipes[0]?.n || 1;
  desenharDetalhe();
}
function desenharDetalhe() {
  const { p, sub } = det, subs = [["resumo", "Resumo"], ["dailies", "Dailies"], ["notas", "Notas"], ["relatorio", "Relatório"], ["equipes", "Equipes"]];
  box().innerHTML = `<button type="button" class="discreto" data-voltar>‹ Projetos</button>
    <div class="linha entre" style="margin:8px 0 12px"><div><h2 style="margin:0">${esc(p.nome)}</h2><span class="pequeno">${esc(p.turmaNome || "Sem turma")} · ${dataBr(p.inicio)} a ${dataBr(p.fim)}</span></div>
      ${pode() ? `<button type="button" class="leve" data-config>Configurar projeto</button>` : ""}</div>
    <div class="abas" role="tablist">${subs.map(([v, t]) => `<button type="button" class="${v === sub ? "ativa" : ""}" data-sub="${v}">${t}</button>`).join("")}</div>
    ${sub !== "equipes" && p.equipes.length > 1 ? `<div class="seg pj-seg" role="group" aria-label="Equipe">${p.equipes.map(e => `<button type="button" aria-pressed="${e.n === det.eq}" data-eq="${e.n}">Equipe ${e.n} · ${esc(e.nome)}</button>`).join("")}</div>` : ""}
    <div id="projetoCorpo"></div>`;
  box().querySelector("[data-voltar]").onclick = listar;
  box().querySelector("[data-config]")?.addEventListener("click", () => editarProjeto(det.p));
  box().querySelectorAll("[data-sub]").forEach(b => b.onclick = () => { det.sub = b.dataset.sub; desenharDetalhe(); });
  box().querySelectorAll("[data-eq]").forEach(b => b.onclick = () => { det.eq = +b.dataset.eq; desenharDetalhe(); });
  const c = $("#projetoCorpo");
  if (!p.equipes.length && sub !== "equipes") { c.innerHTML = vazio({ e: "🤝", texto: "Monte as equipes primeiro.", acao: pode() ? `<button type="button" class="primario" data-ir-eq>Criar equipes</button>` : "" }); c.querySelector("[data-ir-eq]")?.addEventListener("click", () => { det.sub = "equipes"; desenharDetalhe(); }); return; }
  ({ resumo: telaResumo, dailies: telaDailies, notas: telaNotas, equipes: telaEquipes, relatorio: telaRelatorio })[sub](c);
}
const eqAtual = () => det.p.equipes.find(e => e.n === det.eq) || det.p.equipes[0];
const salvarProjeto = async campos => { await setDoc(doc(db, "projetos", det.p.id), { ...campos, atualizadoEm: serverTimestamp() }, { merge: true }); Object.assign(det.p, campos); };

/* ---------- Equipes ---------- */
function telaEquipes(c) {
  const p = det.p;
  c.innerHTML = `${pode() ? `<p><button type="button" class="primario" data-nova-eq>+ Nova equipe</button></p>` : ""}
  ${p.equipes.map(e => `<article class="card proj-card cartao"><h3 class="cartao-titulo">Equipe ${e.n} · ${esc(e.nome)}</h3><p class="cartao-meta">${e.repo ? esc(e.repo) : "sem repositório"}</p>
    <div class="cartao-badges">${e.membros.map(m => `<span class="chip off">${esc(m.nome || m.email)}${m.email ? "" : " (sem e-mail)"}</span>`).join("") || '<span class="chip aviso">sem integrantes</span>'}</div>
    ${pode() ? `<div class="cartao-acoes"><button type="button" class="leve mini" data-edit-eq="${e.n}">Editar equipe</button><button type="button" class="perigo mini" data-del-eq="${e.n}">Excluir</button></div>` : ""}</article>`).join("") || vazio({ e: "🤝", texto: "Nenhuma equipe ainda." })}`;
  c.querySelector("[data-nova-eq]")?.addEventListener("click", () => editarEquipe(null));
  c.querySelectorAll("[data-edit-eq]").forEach(b => b.onclick = () => editarEquipe(p.equipes.find(e => e.n === +b.dataset.editEq)));
  c.querySelectorAll("[data-del-eq]").forEach(b => b.onclick = async () => {
    const n = +b.dataset.delEq; if (!(await confirmar(`Remover a equipe ${n}?`, { titulo: "Remover equipe", ok: "Remover", perigo: true }))) return;
    const equipes = p.equipes.filter(e => e.n !== n);
    try { await salvarProjeto({ equipes, ...indicesDeAcesso(equipes) }); toast("Equipe removida.", "ok"); desenharDetalhe(); } catch (e) { toast(traduzirErro(e), "erro"); }
  });
}
async function editarEquipe(orig) {
  const p = det.p, turmas = await ctx.listarTurmas().catch(() => []), t = turmas.find(x => x.id === p.turmaId);
  if (!t) return toast("Este projeto não tem turma. Escolha uma em Configurar projeto.", "erro");
  const alunos = ctx.alunosDaTurma(t).filter(a => a.nome || a.email).map(a => ({ nome: a.nome || a.email, email: a.email || null, k: chaveDe(a) }));
  const ocupado = new Map(); p.equipes.filter(e => e !== orig).forEach(e => e.membros.forEach(m => ocupado.set(m.k, e.n)));
  const marcados = new Set((orig?.membros || []).map(m => m.k));
  drawer({ titulo: orig ? `Editar equipe ${orig.n}` : "Nova equipe", largo: true,
    corpoHTML: `<div class="pj"><div class="proj-form"><label>Nome da equipe<input id="eqNome" value="${esc(orig?.nome || "")}" placeholder="Ex.: Agenda de clínica"></label>
      <label>Repositório no GitHub<input id="eqRepo" value="${esc(orig?.repo || "")}" placeholder="github.com/organizacao/repositorio"></label></div>
      <h3>Integrantes <span class="pequeno">(turma ${esc(t.nome)})</span></h3>
      <div class="pj-lista">${alunos.map(a => `<label class="${ocupado.has(a.k) ? "off" : ""}"><input type="checkbox" data-al="${esc(a.k)}"${marcados.has(a.k) ? " checked" : ""}${ocupado.has(a.k) ? " disabled" : ""}><span>${esc(a.nome)}</span>${ocupado.has(a.k) ? `<span class="pequeno">equipe ${ocupado.get(a.k)}</span>` : ""}</label>`).join("") || '<p class="pequeno">A turma não tem alunos.</p>'}</div></div>`,
    acoes: [{ t: "Cancelar", esquerda: true, onClick: () => true }, { t: "Salvar equipe", classe: "primario", onClick: async (_f, el) => {
      const membros = alunos.filter(a => el.querySelector(`[data-al="${CSS.escape(a.k)}"]`)?.checked);
      if (!membros.length) { toast("Marque pelo menos um integrante.", "erro"); return false; }
      const n = orig?.n || Math.max(0, ...p.equipes.map(e => e.n)) + 1, nome = el.querySelector("#eqNome").value.trim() || "Equipe " + n;
      const nova = { n, nome, repo: el.querySelector("#eqRepo").value.trim(), membros };
      const equipes = orig ? p.equipes.map(e => e.n === n ? nova : e) : [...p.equipes, nova];
      try { await salvarProjeto({ equipes, ...indicesDeAcesso(equipes) }); toast("Equipe salva.", "ok"); desenharDetalhe(); } catch (e) { toast(traduzirErro(e), "erro"); return false; }
    } }] });
}

/* ---------- Resumo (alertas pelas dailies), pareceres e relatos ---------- */
const NIVEL = [["Em dia", "ok"], ["Atenção", "aviso"], ["Cobrar", "err"], ["Intervir", "err"]];
function situacao(m, e) {   // só o que dá para medir pelas dailies (commits e cards vêm com o GitHub)
  const p = det.p, hoje = hojeISO(), passadas = (p.dailies || []).filter(d => d.equipes.includes(e.n) && d.data < hoje).map(d => d.data).sort();
  const fez = passadas.filter(d => det.resp.some(r => r.id === idDaily(d, m.k))), ult = passadas.slice(-3);
  let seguidas = 0; for (const d of [...passadas].reverse()) { if (det.resp.some(r => r.id === idDaily(d, m.k))) break; seguidas++; }
  const difs = det.resp.filter(r => r.id.endsWith("__" + m.k) && r.dif && r.dif !== "Nenhuma").sort((a, b) => b.data.localeCompare(a.data));
  const motivos = []; let nivel = 0;
  if (seguidas >= 1) { nivel = Math.max(nivel, seguidas >= 3 ? 3 : seguidas === 2 ? 2 : 1); motivos.push(`não respondeu ${seguidas === 1 ? "a última daily" : "as últimas " + seguidas + " dailies"}`); }
  if (difs.length >= 3 && ult.length && difs.slice(0, 3).every(r => ult.includes(r.data))) { nivel = Math.max(nivel, 2); motivos.push("relatou dificuldade nas 3 últimas dailies"); }
  else if (difs[0] && ult.includes(difs[0].data)) { nivel = Math.max(nivel, 1); motivos.push(`dificuldade na última daily: ${difs[0].dif.toLowerCase()}`); }
  return { nivel, motivos, fez: fez.length, total: passadas.length };
}
function telaResumo(c) {
  const e = eqAtual(), p = det.p, rel = det.relatos.filter(r => r.equipe === e.n), pars = det.pareceres.filter(x => x.equipe === e.n).sort((a, b) => b.data.localeCompare(a.data));
  c.innerHTML = `<div class="card"><div class="linha entre"><div><h3 style="margin:0">Equipe ${e.n} · ${esc(e.nome)}</h3><span class="pequeno">Pelas dailies. Commits e cards entram com a integração do GitHub.</span></div>
    <span class="linha">${e.repo ? `<a class="botao-link" href="https://${esc(e.repo.replace(/^https?:\/\//, ""))}" target="_blank" rel="noopener">Abrir GitHub ↗</a>` : ""}<button type="button" class="leve" data-relatos>🔒 Ver relatos (${rel.length})</button>${pode() ? `<button type="button" class="primario" data-parecer>Novo parecer</button>` : ""}</span></div>
    <div class="pj-tabela">${e.membros.map(m => { const s = situacao(m, e), [t, cl] = NIVEL[s.nivel];
      return `<div class="pj-linha pj-resumo"><b>${esc(m.nome || m.email)}</b><span class="chip ${cl}">${t}</span><span class="pequeno">${s.total ? `${s.fez} de ${s.total} dailies` : "sem dailies ainda"}${s.motivos.length ? " · " + esc(s.motivos.join("; ")) : ""}</span></div>`; }).join("")}</div></div>
    <div class="card"><h3 style="margin:0 0 8px">Pareceres</h3>${pars.map(x => `<div class="pj-resp"><b>${esc(x.de)}</b><span class="pequeno">${dataBr(x.data)} · ${esc(x.paraNome || "equipe toda")}</span><p>${esc(x.texto)}</p></div>`).join("") || '<p class="pequeno">Nenhum parecer ainda.</p>'}</div>`;
  c.querySelector("[data-relatos]").onclick = () => drawer({ titulo: `Relatos da equipe ${e.n}`, largo: true, corpoHTML: `<div class="pj">${rel.sort((a, b) => b.data.localeCompare(a.data)).map(r => `<div class="pj-resp"><b>${esc(r.nome || r.email)}</b>${r.sobre ? `<span class="pequeno">sobre ${esc(r.sobre)}</span>` : ""}<span class="pequeno">${dataBr(r.data)}</span><p>${esc(r.texto)}</p></div>`).join("") || '<p class="pequeno">Nenhum relato. Só os professores veem os relatos.</p>'}</div>`, acoes: [{ t: "Fechar", onClick: () => true }] });
  c.querySelector("[data-parecer]")?.addEventListener("click", () => novoParecer(e));
}
function novoParecer(e) {
  drawer({ titulo: `Parecer · equipe ${e.n}`, corpoHTML: `<div class="pj"><label>Para<select id="paPara"><option value="">A equipe toda</option>${e.membros.map(m => `<option value="${esc(m.k)}">${esc(m.nome || m.email)}</option>`).join("")}</select></label>
    <label style="display:block;margin-top:10px">Parecer <span class="pequeno">(o aluno vai ler)</span><textarea id="paTexto" rows="5"></textarea></label></div>`,
    acoes: [{ t: "Cancelar", esquerda: true, onClick: () => true }, { t: "Enviar parecer", classe: "primario", onClick: async (_f, el) => {
      const texto = el.querySelector("#paTexto").value.trim(), para = el.querySelector("#paPara").value; if (!texto) { toast("Escreva o parecer.", "erro"); return false; }
      const m = e.membros.find(x => x.k === para), x = { equipe: e.n, para, paraNome: m ? (m.nome || m.email) : "", destinos: m ? [m.k] : e.membros.map(y => y.k), texto, de: ctx.eu.nome || ctx.eu.email, data: hojeISO(), atualizadoEm: serverTimestamp() };
      try { const r = await addDoc(collection(db, "projetos", det.p.id, "pareceres"), x); det.pareceres.push({ id: r.id, ...x }); toast("Parecer enviado.", "ok"); desenharDetalhe(); } catch (err) { toast(traduzirErro(err), "erro"); return false; }
    } }] });
}

/* ---------- Relatório (texto para copiar) ---------- */
function telaRelatorio(c) {
  const p = det.p, e = eqAtual();
  const txt = `RELATÓRIO · ${p.nome} · ${p.turmaNome || ""}\nEquipe ${e.n}: ${e.nome} · emitido em ${dataBr(hojeISO())}\n` + e.membros.map(m => {
    const s = situacao(m, e), f = notaFinal(p, det.av, m.k, e.n), as = notasAreas(p, det.av, m.k, e.n);
    return `\n${m.nome || m.email}\n  ${as.map(x => x.nome + ": " + (x.nota === null ? "–" : um(x.nota))).join(" · ")} · Final: ${f === null ? "–" : um(f)}\n  Dailies respondidas: ${s.fez} de ${s.total}\n  Situação: ${NIVEL[s.nivel][0]}${s.motivos.length ? " (" + s.motivos.join("; ") + ")" : ""}\n`; }).join("");
  c.innerHTML = `<div class="card"><div class="linha entre"><span class="pequeno">Resumo da equipe ${e.n} para copiar.</span><button type="button" class="primario" data-copiar>Copiar relatório</button></div><pre class="pj-pre" id="pjRel">${esc(txt)}</pre></div>`;
  c.querySelector("[data-copiar]").onclick = async () => { try { await navigator.clipboard.writeText(txt); toast("Relatório copiado.", "ok"); } catch { toast("Não deu para copiar. Selecione o texto e copie.", "erro"); } };
}

/* ---------- Dailies ---------- */
function telaDailies(c) {
  const p = det.p, e = eqAtual(), lista = (p.dailies || []).filter(d => d.equipes.includes(e.n)).sort((a, b) => b.data.localeCompare(a.data)), hoje = hojeISO();
  const resp = d => e.membros.filter(m => det.resp.some(r => r.id === idDaily(d.data, m.k)));
  c.innerHTML = `<div class="card"><div class="linha entre"><div><h3 style="margin:0">Dailies da equipe ${e.n}</h3><span class="pequeno">${p.dailyAuto === false ? "Você cria as datas." : "Datas automáticas: " + esc(textoDias(p)) + "."}</span></div>
      ${pode() ? `<span class="linha"><button type="button" class="leve" data-gerar>Gerar datas</button><button type="button" class="leve" data-nova-daily>+ Nova daily</button></span>` : ""}</div>
    ${lista.length ? `<div class="item-lista">${lista.map(d => { const r = resp(d).length, tot = e.membros.length, futura = d.data > hoje;
      return `<button type="button" class="item-acao" data-dia="${d.data}"><span class="item-texto"><span class="item-titulo">${dataBr(d.data)}</span><span class="item-meta">${SEMANA[new Date(d.data + "T00:00:00Z").getUTCDay()]}</span></span>
        ${futura ? '<span class="chip off">ainda não chegou</span>' : `<span class="chip ${r === tot ? "ok" : r ? "aviso" : "err"}">${r} de ${tot} responderam</span>`}${ic("chevr", { size: 18 })}</button>`; }).join("")}</div>`
      : vazio({ e: "📅", texto: "Nenhuma daily marcada para esta equipe.", acao: pode() ? `<button type="button" class="primario" data-gerar>Gerar datas</button>` : "" })}</div>`;
  c.querySelectorAll("[data-gerar]").forEach(b => b.onclick = gerarDailies);
  c.querySelector("[data-nova-daily]")?.addEventListener("click", novaDaily);
  c.querySelectorAll("[data-dia]").forEach(b => b.onclick = () => verDaily(b.dataset.dia));
}
async function gerarDailies() {
  const p = det.p, todas = p.equipes.map(e => e.n), datas = agenda(p), atual = new Map((p.dailies || []).map(d => [d.data, d]));
  const faltam = datas.filter(d => !atual.has(d) || todas.some(n => !atual.get(d).equipes.includes(n)));
  if (!faltam.length) return toast("Já estavam todas criadas.", "info");
  if (!(await confirmar(`Criar ${faltam.length} ${faltam.length > 1 ? "dailies" : "daily"} (${textoDias(p)}), de ${dataBr(faltam[0])} a ${dataBr(faltam.at(-1))}, para todas as equipes?`, { titulo: "Gerar dailies", ok: "Gerar" }))) return;
  const mapa = new Map(atual); faltam.forEach(data => mapa.set(data, { data, equipes: todas }));
  const dailies = [...mapa.values()].sort((a, b) => a.data.localeCompare(b.data));
  try { await salvarProjeto({ dailies }); toast(`${faltam.length} dailies criadas.`, "ok"); desenharDetalhe(); } catch (e) { toast(traduzirErro(e), "erro"); }
}
function novaDaily() {
  const p = det.p;
  drawer({ titulo: "Nova daily", corpoHTML: `<div class="pj"><label class="proj-form" style="display:flex;flex-direction:column;gap:4px">Data<input type="date" id="ndData" min="${p.inicio}" max="${p.fim}"></label>
    <label class="linha" style="margin-top:12px"><input type="checkbox" id="ndTodas" checked> Para todas as equipes (senão, só a equipe ${eqAtual().n})</label></div>`,
    acoes: [{ t: "Cancelar", esquerda: true, onClick: () => true }, { t: "Criar", classe: "primario", onClick: async (_f, el) => {
      const d = el.querySelector("#ndData").value; if (!d) { toast("Escolha a data.", "erro"); return false; }
      if (d < p.inicio || d > p.fim) { toast("A data está fora do período do projeto.", "erro"); return false; }
      const eqs = el.querySelector("#ndTodas").checked ? p.equipes.map(e => e.n) : [eqAtual().n], dailies = (p.dailies || []).map(x => ({ ...x }));
      const ex = dailies.find(x => x.data === d); if (ex) ex.equipes = [...new Set([...ex.equipes, ...eqs])]; else dailies.push({ data: d, equipes: eqs });
      dailies.sort((a, b) => a.data.localeCompare(b.data));
      try { await salvarProjeto({ dailies }); toast("Daily criada.", "ok"); desenharDetalhe(); } catch (e) { toast(traduzirErro(e), "erro"); return false; }
    } }] });
}
function verDaily(data) {
  const e = eqAtual(), p = det.p;
  const linhas = e.membros.map(m => { const r = det.resp.find(x => x.id === idDaily(data, m.k));
    return `<div class="pj-resp"><b>${esc(m.nome || m.email)}</b>${r ? `<span class="chip ${r.dif && r.dif !== "Nenhuma" ? "aviso" : "ok"}">${esc(r.dif || "Nenhuma")}</span>${r.ajuda ? `<span class="pequeno">ajudado por ${esc(r.ajuda)}</span>` : ""}<p>${esc(r.texto || "(sem texto)")}</p>` : '<span class="chip err">não respondeu</span>'}</div>`; }).join("");
  drawer({ titulo: `Daily de ${dataBr(data)} · equipe ${e.n}`, corpoHTML: `<div class="pj">${linhas}</div>`, largo: true,
    acoes: pode() ? [{ t: "Excluir esta data", classe: "perigo", esquerda: true, onClick: async () => {
      if (!(await confirmar(`Excluir a daily de ${dataBr(data)} da equipe ${e.n}?`, { titulo: "Excluir daily", ok: "Excluir", perigo: true }))) return false;
      const dailies = p.dailies.map(d => d.data === data ? { ...d, equipes: d.equipes.filter(n => n !== e.n) } : d).filter(d => d.equipes.length);
      try { await salvarProjeto({ dailies }); desenharDetalhe(); } catch (x) { toast(traduzirErro(x), "erro"); return false; }
    } }, { t: "Fechar", onClick: () => true }] : [{ t: "Fechar", onClick: () => true }] });
}

/* ---------- Notas ---------- */
const docAv = (parte, alvo) => det.av[parte + "|" + alvo] ||= { avaliado: false, descontos: [] };
const gravar = async (parte, alvo) => { const a = docAv(parte, alvo); await setDoc(doc(db, "projetos", det.p.id, "avaliacoes", parte + "|" + alvo), { avaliado: !!a.avaliado, descontos: a.descontos, atualizadoEm: serverTimestamp(), prof: ctx.eu.email }); };
function telaNotas(c) {
  const p = det.p, e = eqAtual(), n = det.nota, ps = partes(p), pg = ps.filter(x => x.esc === "grupo"), pa = ps.filter(x => x.esc === "aluno");
  const sub = `<div class="seg pj-seg" role="group" aria-label="Modo"><button type="button" aria-pressed="${!n.quadro}" data-nq="0">Avaliar</button><button type="button" aria-pressed="${n.quadro}" data-nq="1">Quadro de notas</button></div>`;
  const lib = `<p><label class="linha"><input type="checkbox" id="pjLib"${p.mostraNota ? " checked" : ""}${pode() ? "" : " disabled"}> Liberar notas e descontos para os alunos</label></p>`;
  const opcoes = [...(pg.length ? [["grupo", "👥 A equipe toda"]] : []), ...(pa.length ? e.membros.map(m => [m.k, m.nome || m.email]) : [])];
  if (!opcoes.length) { c.innerHTML = `<div class="card">${vazio({ texto: "Nenhuma área da nota está ligada. Ligue em Configurar projeto." })}</div>`; return; }
  if (n.quadro) {
    const cab = notasAreas(p, det.av, e.membros[0].k, e.n);
    c.innerHTML = `${sub}<div class="card"><div class="pj-formula">${formulaTxt(p)}</div><div class="tabela-rolagem"><table class="pj-quadro"><tr><th>Aluno</th>${cab.map(x => `<th>${esc(x.nome)}</th>`).join("")}<th>Final</th></tr>
      ${e.membros.map(m => `<tr><td>${esc(m.nome || m.email)}</td>${notasAreas(p, det.av, m.k, e.n).map(x => `<td>${x.nota === null ? "–" : um(x.nota)}</td>`).join("")}<td><b>${(f => f === null ? "–" : um(f))(notaFinal(p, det.av, m.k, e.n))}</b></td></tr>`).join("")}</table></div>
      <p class="pequeno">A nota final aparece quando todas as áreas ligadas estiverem concluídas.</p>${lib}</div>`;
  } else {
    if (!opcoes.some(o => o[0] === n.alvo)) n.alvo = opcoes[0][0];
    const grupo = n.alvo === "grupo", lista = grupo ? pg : pa; if (!lista.some(x => x.k === n.parte)) n.parte = lista[0].k;
    const alvo = grupo ? String(e.n) : n.alvo, l = critsDe(p, n.parte, alvo), av = avaliada(det.av, n.parte, alvo), total = l.reduce((s, _, i) => s + notaCrit(p, det.av, n.parte, i, alvo), 0);
    c.innerHTML = `${sub}<div class="card"><div class="linha"><b>Avaliando:</b><select id="pjQuem">${opcoes.map(([v, t]) => `<option value="${esc(v)}"${v === n.alvo ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></div>
      <div class="abas-turmas" role="tablist" style="margin-top:12px">${lista.map(x => `<button type="button" class="aba-turma${x.k === n.parte ? " ativa" : ""}" data-parte="${x.k}">${esc(x.nome)}</button>`).join("")}</div>
      <div class="linha entre" style="margin:12px 0"><span class="pequeno">${l.length} critérios</span><span class="linha">${av ? `<span class="chip ok">${um(total)} / 100</span>` : '<span class="chip off">Ainda não avaliado</span>'}${pode() ? `<button type="button" class="${av ? "" : "primario"}" data-concluir>${av ? "Reabrir" : "Concluir área"}</button>` : ""}</span></div>
      ${l.map((cr, i) => { const nc = notaCrit(p, det.av, n.parte, i, alvo), ds = (det.av[n.parte + "|" + alvo]?.descontos || []).map((d, j) => [d, j]).filter(([d]) => d.crit === i);
        return `<div class="pj-cr"><div class="pj-cr-l"><span>${esc(cr.nome)}</span><span class="trilho"><i style="width:${av && cr.pts ? Math.round(nc / cr.pts * 100) : 0}%"></i></span><span class="pj-pt"><b>${av ? um(nc) : "–"}</b> <span class="pequeno">/ ${cr.pts}</span></span>${pode() ? `<button type="button" class="mini leve" data-desc="${i}">+ Desconto</button>` : "<span></span>"}</div>
          ${ds.map(([d, j]) => `<div class="pj-desc"><span class="chip ${d.grav === "critica" ? "err" : d.grav === "alta" ? "aviso" : "off"}">${GRAV[d.grav].nome}</span> −${um(d.pts)} · ${esc(d.motivo)} <span class="pequeno">(${esc(d.prof || "")})</span>${pode() ? `<button type="button" class="icone mini remover" data-tirar="${j}" aria-label="Remover desconto" title="Remover desconto">${ic("x")}</button>` : ""}</div>`).join("")}</div>`; }).join("")}</div>`;
    c.querySelector("#pjQuem").onchange = ev => { n.alvo = ev.target.value; n.parte = ""; telaNotas(c); };
    c.querySelectorAll("[data-parte]").forEach(b => b.onclick = () => { n.parte = b.dataset.parte; telaNotas(c); });
    c.querySelector("[data-concluir]")?.addEventListener("click", async () => { const a = docAv(n.parte, alvo); a.avaliado = !a.avaliado; await gravarOuAvisar(n.parte, alvo, c); });
    c.querySelectorAll("[data-desc]").forEach(b => b.onclick = () => novoDesconto(n.parte, alvo, +b.dataset.desc, c));
    c.querySelectorAll("[data-tirar]").forEach(b => b.onclick = async () => { docAv(n.parte, alvo).descontos.splice(+b.dataset.tirar, 1); await gravarOuAvisar(n.parte, alvo, c); });
  }
  c.querySelectorAll("[data-nq]").forEach(b => b.onclick = () => { n.quadro = b.dataset.nq === "1"; telaNotas(c); });
  const lb = c.querySelector("#pjLib"); if (lb) lb.onchange = async () => { try { await salvarProjeto({ mostraNota: lb.checked }); toast(lb.checked ? "Alunos passam a ver as notas." : "Notas ocultas dos alunos.", "ok"); } catch (x) { toast(traduzirErro(x), "erro"); lb.checked = !lb.checked; } };
}
const formulaTxt = p => `<b>Nota final (0 a 100)</b> = ${areasOn(p).map(a => `${esc(a.nome)} ${a.peso}%`).join(" + ")}`;
async function gravarOuAvisar(parte, alvo, c) { try { await gravar(parte, alvo); } catch (e) { toast(traduzirErro(e), "erro"); } telaNotas(c); }
function novoDesconto(parte, alvo, i, c) {
  const cr = critsDe(det.p, parte, alvo)[i], sug = g => Math.round(cr.pts * GRAV[g].f * 10) / 10;
  drawer({ titulo: `Desconto em “${cr.nome}”`, corpoHTML: `<div class="pj"><p class="pequeno">Vale ${cr.pts} pontos.</p>
    <label>Gravidade<select id="dgGrav">${Object.entries(GRAV).map(([k, g]) => `<option value="${k}"${k === "media" ? " selected" : ""}>${g.nome}: ${g.desc}</option>`).join("")}</select></label>
    <label style="display:block;margin-top:10px">Pontos a tirar <span class="pequeno">(sugerido, pode mudar)</span><input type="number" id="dgPts" step="0.1" min="0" max="${cr.pts}" value="${sug("media")}"></label>
    <label style="display:block;margin-top:10px">Motivo <span class="pequeno">(o aluno vai ler)</span><textarea id="dgMot" rows="3"></textarea></label></div>`,
    acoes: [{ t: "Cancelar", esquerda: true, onClick: () => true }, { t: "Descontar", classe: "primario", onClick: async (_f, el) => {
      const pts = Math.min(+el.querySelector("#dgPts").value, cr.pts), mot = el.querySelector("#dgMot").value.trim();
      if (!(pts > 0)) { toast("Informe quantos pontos.", "erro"); return false; } if (!mot) { toast("Escreva o motivo.", "erro"); return false; }
      docAv(parte, alvo).descontos.push({ crit: i, pts, grav: el.querySelector("#dgGrav").value, motivo: mot, prof: ctx.eu.nome || ctx.eu.email });
      await gravarOuAvisar(parte, alvo, c);
    } }] });
  setTimeout(() => { const s = document.querySelector("#dgGrav"); if (s) s.onchange = () => { document.querySelector("#dgPts").value = sug(s.value); }; }, 80);
}

/* ============================================================ CRIAR / EDITAR (áreas da nota, critérios, dailies) */
async function editarProjeto(orig) {
  const turmas = await ctx.listarTurmas().catch(() => []);
  const o = orig ? JSON.parse(JSON.stringify(orig)) : { nome: "", turmaId: "", turmaNome: "", inicio: "", fim: "", areas: areasPadrao(), usaReqs: true, rubrica: rubricaDe(["Cadastro", "Login e permissões"]), dias: [1], freq: "semanal", dailyAuto: true, equipes: [], dailies: [] };
  o.areas ||= areasPadrao(); o.rubrica ||= rubricaDe([]); o.dias ||= [1]; o.freq ||= "semanal"; garantir(o);
  let critT = "codigo";
  const corpo = document.createElement("div"); corpo.className = "pj";
  const formula = () => `<b>Nota final (0 a 100)</b> = ${areasOn(o).map(a => `${esc(a.nome)} ${a.peso}%`).join(" + ") || "nenhuma área ligada"}`;
  const refresco = () => {   // atualiza somas e fórmula sem refazer a tela (refazer no blur engolia o clique seguinte)
    const l = o.rubrica[critT] || [], tp = areasOn(o).reduce((s, a) => s + (+a.peso || 0), 0);
    const troca = (k, html) => { const e = corpo.querySelector(`[data-soma=${k}]`); if (e) e.outerHTML = html; };
    troca("areas", somaBadge("areas", "Soma dos pesos", tp, "%")); troca("crit", somaBadge("crit", "Soma dos pontos", soma(l), ""));
    const f = corpo.querySelector("[data-formula]"); if (f) f.innerHTML = formula();
    partes(o).forEach(x => { const b = corpo.querySelector(`[data-crit-aba="${x.k}"]`), op = corpo.querySelector(`#pjAreaSel option[value="${x.k}"]`); if (b) b.innerHTML = itemArea(x); if (op) op.textContent = rotuloArea(x); if (x.k === critT) { const h = corpo.querySelector("[data-titulo-crit]"); if (h) h.textContent = x.nome; } });
  };
  const somaBadge = (k, rotulo, v, sufixo) => `<span class="chip ${v === 100 ? "ok" : "err"}" data-soma="${k}">${rotulo}: ${v}${sufixo}${v === 100 ? "" : " (precisa ser 100" + sufixo + ")"}</span>`;
  const campo = (id, rotulo, html, classe = "") => `<div class="pj-campo ${classe}"><label for="${id}" class="obrigatorio">${rotulo}</label>${html}<span class="erro-campo" id="${id}-erro" aria-live="polite"></span></div>`;
  const areaDe = x => areasOn(o).find(a => partesDe(a).some(p => p.k === x.k));
  const situacaoCrit = x => { const v = soma(o.rubrica[x.k] || []); return v === 100 ? ["ok", "✓ Soma 100"] : ["err", `⚠ Soma ${v}`]; };
  const itemArea = x => { const [cl, t] = situacaoCrit(x); return `<span class="pj-item-nome" title="${esc(x.nome)}">${esc(x.nome)}</span><span class="chip navy">${areaDe(x)?.peso ?? 0}%</span><span class="pj-item-st ${cl}">${t}</span>`; };
  const rotuloArea = x => `${x.nome} · ${areaDe(x)?.peso ?? 0}% · ${situacaoCrit(x)[1]}`;
  const desenhar = () => {
    garantir(o); const ps = partes(o); if (!ps.some(x => x.k === critT)) critT = ps[0]?.k || "codigo";
    const l = o.rubrica[critT] || [], tp = areasOn(o).reduce((s, a) => s + (+a.peso || 0), 0), reqs = o.usaReqs !== false;
    corpo.innerHTML = `<section class="pj-sec" aria-labelledby="pjS1"><h3 id="pjS1">1. Dados do projeto</h3><p class="pj-nota">Campos com * são obrigatórios.</p>
      <div class="proj-form">
        ${campo("pjNome", "Nome do projeto", `<input type="text" id="pjNome" required value="${esc(o.nome)}" placeholder="Ex.: Sistema integrador">`, "c4")}
        <div class="pj-campo c4"><label for="pjTurma">Turma</label><select id="pjTurma"><option value="">Sem turma</option>${turmas.map(t => `<option value="${t.id}"${t.id === o.turmaId ? " selected" : ""}>${esc(t.nome)}</option>`).join("")}</select></div>
        ${campo("pjIni", "Início", `<input type="date" id="pjIni" required value="${o.inicio || ""}">`, "c2")}
        ${campo("pjFim", "Fim", `<input type="date" id="pjFim" required value="${o.fim || ""}">`, "c2")}
      </div></section>

    <section class="pj-sec" aria-labelledby="pjS2"><h3 id="pjS2">2. Dailies</h3><p class="pj-nota">Daily é um relato curto que cada aluno envia: o que fez e onde travou.</p>
      <div class="pj-dailies"><div><span class="pj-rotulo" id="pjDiasR">Dias da semana</span><div class="grupo-chips" role="group" aria-labelledby="pjDiasR">${SEMANA.map((d, i) => i && `<button type="button" class="chip" data-dia="${i}" aria-pressed="${o.dias.includes(i)}">${d[0].toUpperCase() + d.slice(1)}</button>`).filter(Boolean).join("")}</div></div>
      <div><span class="pj-rotulo" id="pjFreqR">Frequência</span><div class="seg" role="group" aria-labelledby="pjFreqR">${Object.entries(FREQ).map(([k, t]) => `<button type="button" data-freq="${k}" aria-pressed="${o.freq === k}">${t}</button>`).join("")}</div></div></div>
      <label class="pj-opcao"><input type="checkbox" id="pjAuto"${o.dailyAuto !== false ? " checked" : ""}> <span>Criar as datas automaticamente<span class="ajuda-campo">Usa os dias e a frequência acima, na aba Dailies do projeto.</span></span></label></section>

    <section class="pj-sec" aria-labelledby="pjS3"><h3 id="pjS3">3. Áreas da nota</h3><p class="pj-nota">Marque as áreas que você vai avaliar. Os pesos das marcadas somam 100%.</p>
      <div class="pj-areas"><div class="pj-ar pj-cab" aria-hidden="true"><span></span><span>Área</span><span>Vale para</span><span>Peso</span><span></span></div>
      ${o.areas.map((a, i) => `<div class="pj-ar${a.on ? "" : " off"}"><input type="checkbox" data-ar="${i}" data-k="on"${a.on ? " checked" : ""} aria-label="Avaliar ${esc(a.nome)}">
        <input type="text" data-ar="${i}" data-k="nome" value="${esc(a.nome)}" aria-label="Nome da área"><select data-ar="${i}" data-k="esc" aria-label="${esc(a.nome)} vale para">${Object.entries(ESC).map(([v, t]) => `<option value="${v}"${v === a.esc ? " selected" : ""}>${t}</option>`).join("")}</select>
        <span class="pj-sufixo"><input type="number" inputmode="numeric" min="0" max="100" step="5" data-ar="${i}" data-k="peso" value="${a.on ? a.peso : ""}" placeholder="–"${a.on ? "" : " disabled"} aria-label="Peso de ${esc(a.nome)} em %">%</span>
        ${a.fixa ? "<span></span>" : `<button type="button" class="icone mini remover" data-del-area="${i}" aria-label="Remover área ${esc(a.nome)}" title="Remover área">${ic("x")}</button>`}</div>`).join("")}</div>
      <div class="pj-barra"><button type="button" class="leve mini" data-add-area>+ Nova área</button><button type="button" class="discreto mini" data-igual>Dividir igualmente</button>${somaBadge("areas", "Soma dos pesos", tp, "%")}</div>
      <div class="pj-formula" data-formula>${formula()}</div></section>

    <section class="pj-sec" aria-labelledby="pjS4"><h3 id="pjS4">4. Critérios de cada área</h3><p class="pj-nota">Em cada área, os pontos dos critérios somam 100.</p>
      <label class="pj-opcao"><input type="checkbox" id="pjReqs"${reqs ? " checked" : ""}> <span>Usar os requisitos do projeto nos critérios de código<span class="ajuda-campo">${reqs ? "Os critérios de código podem ser as funcionalidades do projeto." : "O código é avaliado por critérios gerais, que você edita abaixo."}</span></span></label>
      ${ps.length ? `<div class="pj-md"><div class="pj-mestre">
        <select id="pjAreaSel" aria-label="Área">${ps.map(x => `<option value="${x.k}"${x.k === critT ? " selected" : ""}>${esc(rotuloArea(x))}</option>`).join("")}</select>
        <ul class="pj-lista-areas" aria-label="Áreas">${ps.map(x => `<li><button type="button" class="pj-item" data-crit-aba="${x.k}" aria-current="${x.k === critT}">${itemArea(x)}</button></li>`).join("")}</ul></div>
      <div class="pj-detalhe"><h4 data-titulo-crit>${esc(ps.find(x => x.k === critT).nome)}</h4>
      ${l.map((c, i) => `<div class="pj-crit"><input type="text" data-cr="${i}" data-k="nome" value="${esc(c.nome)}" title="${esc(c.nome)}" aria-label="Critério ${i + 1}"><input type="number" inputmode="numeric" min="0" max="100" step="5" data-cr="${i}" data-k="pts" value="${c.pts}" aria-label="Pontos de ${esc(c.nome)}"><button type="button" class="icone mini remover" data-del-crit="${i}" aria-label="Remover critério ${esc(c.nome)}" title="Remover critério">${ic("x")}</button></div>`).join("")}
      <div class="pj-barra"><button type="button" class="leve mini" data-add-crit>+ Novo critério</button><button type="button" class="discreto mini" data-rep-crit>Dividir igualmente</button>${somaBadge("crit", "Soma dos pontos", soma(l), "")}</div></div></div>` : vazio({ texto: "Marque pelo menos uma área na etapa 3." })}</section>`;
    liga();
  };
  // erro junto do campo (além do aviso), e o foco vai até ele
  const marcar = (id, texto) => { const c = corpo.querySelector("#" + id), m = corpo.querySelector(`#${id}-erro`); if (!c || !m) return; m.textContent = texto; if (texto) { c.setAttribute("aria-invalid", "true"); c.setAttribute("aria-describedby", id + "-erro"); } else c.removeAttribute("aria-invalid"); };
  const apontar = texto => {
    const id = !o.nome.trim() ? "pjNome" : !o.inicio ? "pjIni" : !o.fim || o.fim <= o.inicio ? "pjFim" : "";
    if (id) { marcar(id, id === "pjNome" ? texto : id === "pjIni" ? "Escolha a data de início." : "Escolha uma data depois do início."); corpo.querySelector("#" + id).focus(); }
    else corpo.querySelector(".pj-barra .chip.err")?.scrollIntoView({ block: "center" });
  };
  const liga = () => {
    const q = (s, f) => corpo.querySelectorAll(s).forEach(f);
    $("#pjNome", corpo).oninput = e => { o.nome = e.target.value; marcar("pjNome", ""); };
    $("#pjTurma", corpo).onchange = e => { o.turmaId = e.target.value; o.turmaNome = turmas.find(t => t.id === o.turmaId)?.nome || ""; };
    $("#pjIni", corpo).onchange = e => { o.inicio = e.target.value; marcar("pjIni", ""); }; $("#pjFim", corpo).onchange = e => { o.fim = e.target.value; marcar("pjFim", ""); };
    q("[data-dia]", b => b.onclick = () => { const d = +b.dataset.dia, j = o.dias.indexOf(d); if (j < 0) o.dias.push(d); else if (o.dias.length > 1) o.dias.splice(j, 1); else return toast("Marque pelo menos um dia.", "erro"); o.dias.sort(); desenhar(); });
    q("[data-freq]", b => b.onclick = () => { o.freq = b.dataset.freq; desenhar(); });
    $("#pjAuto", corpo).onchange = e => o.dailyAuto = e.target.checked;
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
    $("#pjReqs", corpo).onchange = e => { o.usaReqs = e.target.checked; if (!o.usaReqs) { o.rubrica.codigo = rubricaDe([]).codigo; o.codEq = {}; toast("Critérios de código trocados pelos gerais.", "info"); } desenhar(); };
    q("[data-crit-aba]", b => b.onclick = () => { critT = b.dataset.critAba; desenhar(); corpo.querySelector(`[data-crit-aba="${critT}"]`)?.focus(); });
    corpo.querySelector("#pjAreaSel")?.addEventListener("change", e => { critT = e.target.value; desenhar(); });
    q("[data-cr]", el => el.onchange = () => { const c = o.rubrica[critT][+el.dataset.cr]; c[el.dataset.k] = el.dataset.k === "pts" ? +el.value || 0 : el.value; refresco(); });
    q("[data-del-crit]", b => b.onclick = () => { o.rubrica[critT].splice(+b.dataset.delCrit, 1); desenhar(); });
    corpo.querySelector("[data-add-crit]")?.addEventListener("click", () => { o.rubrica[critT].push(K("Novo critério", 0)); desenhar(); });
    corpo.querySelector("[data-rep-crit]")?.addEventListener("click", () => { const l = o.rubrica[critT], v = dividir(100, l.length); l.forEach((c, j) => c.pts = v[j]); desenhar(); });
  };
  desenhar();
  drawer({ titulo: orig ? `Configurar: ${orig.nome}` : "Novo projeto", corpo, largo: true, acoes: [
    { t: "Cancelar", esquerda: true, onClick: () => true },
    { t: orig ? "Salvar" : "Criar projeto", classe: "primario", onClick: async () => {
      const p = problema(o); if (p) { toast(p, "erro"); apontar(p); return false; }
      const { id, ...dados } = o;
      try {
        if (orig) await setDoc(doc(db, "projetos", orig.id), { ...dados, atualizadoEm: serverTimestamp() }, { merge: true });
        else { dados.emails = []; dados.nomesChave = []; await addDoc(collection(db, "projetos"), { ...dados, ...marcaTeste(), criadoEm: serverTimestamp(), criadoPor: ctx.eu.email }); }
        toast(orig ? "Projeto salvo." : "Projeto criado.", "ok");
        if (orig && det) { await abrirProjeto(orig.id); } else listar();
      } catch (e) { toast(traduzirErro(e), "erro"); return false; }
    } }] });
}

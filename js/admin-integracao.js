// Painel do professor: provas previstas no planejamento (Celso) e alerta de autoavaliação (Daniel).
// Tudo passa por js/integracao.js (camada fina). Nada aqui chama os sistemas deles nem grava em integ_*.
import { db, esc, $, toast, traduzirErro } from "./common.js?v=20261209a";
import { ic } from "./icones.js";
import { drawer } from "./ui.js";
import { eu, podeEditar } from "./admin-nucleo.js?v=20261218b";
import * as I from "./integracao.js?v=20261218b";

let abrirNova = null, pendente = null, integ = null;
export const iniciarIntegracao = ({ abrirNovaProva }) => { abrirNova = abrirNovaProva; };
export const integPendente = () => pendente;
export const limparIntegPendente = () => { pendente = null; };
const dataBR = d => String(d || "").split("-").reverse().join("/");

// ---------- buscar no Planejamento (Celso) ----------
const LS = "integ:buscaPlanejamento";
function buscarNoPlanejamento(turmasCache) {
  let salvo = {}; try { salvo = JSON.parse(localStorage.getItem(LS) || "{}"); } catch { /* sem preferência */ }
  const siglas = I.siglasDeUC(integ), tAnt = new Set(salvo.turmas || []), uAnt = new Set(salvo.ucs || []);
  const d = drawer({ titulo: "Buscar provas do Planejamento", largo: true, corpoHTML: `
    <p class="pequeno" style="margin-top:0">Escolha as turmas e as matérias <b>que são suas</b>. O Planejamento responde só o que você vê lá (sem plano ou sem acesso = "não achei"). O Google pode pedir para você confirmar o login.</p>
    <fieldset class="temas-box"><legend>Turmas</legend>${turmasCache.map(t => `<label class="check"><input type="checkbox" data-bt="${esc(t.id)}" ${tAnt.has(t.id) ? "checked" : ""}> <span>${esc(t.nome)}</span></label>`).join("") || "<p class='pequeno'>Nenhuma turma cadastrada.</p>"}</fieldset>
    <fieldset class="temas-box"><legend>Matérias (sigla do Planejamento)</legend>${siglas.map(s => `<label class="check"><input type="checkbox" data-bu="${esc(s)}" ${uAnt.has(s) ? "checked" : ""}> <span><b>${esc(s)}</b> ${esc(I.nomeUC(integ, s))}</span></label>`).join("")}</fieldset>
    <div id="btMsg" class="pequeno" role="status"></div>`,
    acoes: [{ t: "Buscar", onClick: async () => {
      const ts = [...d.corpo.querySelectorAll("[data-bt]:checked")].map(i => i.dataset.bt), us = [...d.corpo.querySelectorAll("[data-bu]:checked")].map(i => i.dataset.bu);
      if (!ts.length || !us.length) { toast("Marque ao menos uma turma e uma matéria.", "erro"); return false; }
      try { localStorage.setItem(LS, JSON.stringify({ turmas: ts, ucs: us })); } catch { /* ok */ }
      const pares = ts.flatMap(id => us.map(ucSigla => ({ turma: turmasCache.find(t => t.id === id), ucSigla })));
      const msg = d.corpo.querySelector("#btMsg");
      try {
        const r = await I.buscarPlanejamento(integ, pares, (n, t, tn, uc) => { msg.textContent = `Buscando ${n} de ${t}: ${tn} · ${uc}…`; });
        toast(`${r.criadas} avaliação(ões) nova(s), ${r.atualizadas} atualizada(s)${r.semPlano.length ? `; ${r.semPlano.length} sem plano ou sem acesso` : ""}.`, "ok");
        if (r.semPlano.length) console.info("Sem plano ou sem acesso:", r.semPlano);
      } catch (e) { msg.innerHTML = `<b>Não deu:</b> ${esc(e.message || traduzirErro(e))}`; return false; }
      desenharPrevistas(turmasCache);
    } }, { t: "Cancelar", classe: "leve" }] });
}

// ---------- provas previstas ----------
export async function desenharPrevistas(turmasCache) {
  let box = $("#integPrevistas");
  if (!box) { box = document.createElement("div"); box.id = "integPrevistas"; $("#listaProvas").before(box); }
  if (!podeEditar()) { box.innerHTML = ""; return; }
  integ = await I.carregar(true);
  const aviso = integ.fonte === "vazio" ? "o catálogo do Daniel ainda não chegou (capacidades e critérios ficam vazios)" : "";
  const pres = (await I.listarPre().catch(() => [])).filter(p => p.status === "pre-cadastrada")
    .sort((a, b) => String(a.dataAplicacao).localeCompare(String(b.dataAplicacao)));
  const lista = pres;
  const demo = integ.fonte === "demo" ? `<span class="chip warn" title="Dados fictícios (?integdemo=1)">dados de demonstração</span>` : "";
  box.innerHTML = `<details class="recolhivel" ${lista.length ? "open" : ""}><summary><span class="rc-titulo">${ic("cal", { size: 16 })} Previstas no planejamento</span>
    <span class="rc-resumo">${lista.length ? `${lista.length} para confirmar` : "nada pendente"} ${demo}</span><button type="button" class="leve mini" id="btnBuscarPlan" style="margin-left:auto">Buscar provas do Planejamento</button></summary>
    <div class="rc-corpo">
      <p class="pequeno" style="margin-top:0">Vêm do plano de ensino (Celso), buscado com a sua conta: só aparece o que você vê lá. <b>Nenhuma vira prova sozinha</b>: você confirma, edita a data ou descarta.${aviso ? ` <i>${esc(aviso)}</i>` : ""}</p>
      ${lista.length ? lista.map(p => {
        const local = turmasCache.find(x => x.id === p.turmaId);
        return `<div class="cartao-prova compacto" data-pre="${esc(p.id)}"><div class="cp-info">
          <div class="cp-l1"><h3>${esc(p.nome)}</h3><span class="chip ${p.tipo === "somativa" ? "info" : "off"}">${esc(p.tipo)}</span><span class="chip warn">pré-cadastrada</span></div>
          <div class="cp-l2"><span>${ic("book", { size: 15 })}${esc(I.nomeUC(integ, p.ucSigla))}</span><span>${ic("users", { size: 15 })}${esc(local?.nome || p.turmaNome || "turma não encontrada")}</span>
          <span>${ic("cal", { size: 15 })}${dataBR(p.dataAplicacao) || "sem data"}</span></div></div>
          <div class="cp-botoes"><button class="ok" data-pre-confirmar="${esc(p.id)}">Confirmar criação</button>
          <button class="leve" data-pre-editar="${esc(p.id)}">Editar</button><button class="leve" data-pre-descartar="${esc(p.id)}">Descartar</button></div></div>`;
      }).join("") : `<p class="pequeno">Nenhuma avaliação nova no planejamento.</p>`}
    </div></details>`;
  const achar = id => lista.find(p => p.id === id);
  box.querySelector("#btnBuscarPlan")?.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); buscarNoPlanejamento(turmasCache); });
  box.querySelectorAll("[data-pre-confirmar]").forEach(b => b.onclick = () => confirmarPre(achar(b.dataset.preConfirmar), turmasCache));
  box.querySelectorAll("[data-pre-editar]").forEach(b => b.onclick = () => editarPre(achar(b.dataset.preEditar), turmasCache));
  box.querySelectorAll("[data-pre-descartar]").forEach(b => b.onclick = async () => {
    const p = achar(b.dataset.preDescartar);
    if (!confirm(`Descartar "${p.nome}"? Ela some desta lista e não volta sozinha (você pode reabrir depois).`)) return;
    try { await I.descartarPre(p.id, eu.email); toast("Descartada.", "ok"); desenharPrevistas(turmasCache); } catch (e) { toast(traduzirErro(e), "erro"); }
  });
}
function editarPre(p, turmasCache) {
  const d = drawer({ titulo: "Editar avaliação prevista", corpoHTML: `<label for="ipNome">Nome</label><input id="ipNome" value="${esc(p.nome)}">
    <label for="ipData">Data da prova</label><input id="ipData" type="date" value="${esc(p.dataAplicacao || "")}">
    <p class="pequeno">Depois de editada, a data do planejamento não sobrescreve mais o que você escolheu.</p>`,
    acoes: [{ t: "Salvar", onClick: async el => {
      const nome = d.corpo.querySelector("#ipNome").value.trim(), data = d.corpo.querySelector("#ipData").value;
      if (!nome) { toast("Escreva o nome.", "erro"); return false; }
      try { await I.editarPre(p.id, { nome, dataAplicacao: data }); toast("Salvo.", "ok"); desenharPrevistas(turmasCache); } catch (e) { toast(traduzirErro(e), "erro"); return false; }
    } }, { t: "Cancelar", classe: "leve" }] });
}
function confirmarPre(p, turmasCache) {
  const local = turmasCache.find(x => x.id === p.turmaId);
  const caps = I.capacidadesDaUC(integ.catalogo, p.ucSigla), marcadas = new Set((p.capacidades || []).map(c => I.chaveCap(p.ucSigla, c)));
  const d = drawer({ titulo: "Confirmar criação da prova", largo: true, corpoHTML: `
    <p><b>${esc(p.nome)}</b> · ${esc(I.nomeUC(integ, p.ucSigla))} · ${esc(local?.nome || p.turmaNome || "")} · ${dataBR(p.dataAplicacao)}</p>
    <label for="icTurma">Turma neste sistema</label>
    <select id="icTurma"><option value="">— escolha —</option>${turmasCache.map(x => `<option value="${x.id}"${local?.id === x.id ? " selected" : ""}>${esc(x.nome)}</option>`).join("")}</select>
    <fieldset class="temas-box"><legend>Capacidades que a prova cobre (do catálogo do Daniel)</legend>
      ${p.aulasRelacionadas ? `<p class="pequeno" style="margin-top:0">Aulas ligadas a esta avaliação no plano: <b>${esc(p.aulasRelacionadas)}</b>. As marcadas já vêm dos encontros dessas aulas.</p>` : ""}
      ${caps.length ? caps.map(c => { const k = I.chaveCap(p.ucSigla, c); return `<label class="check"><input type="checkbox" data-cap="${k}" ${marcadas.has(k) ? "checked" : ""}> <span><b>${esc(I.rotuloCap(k))}</b> ${esc(c.nome || "")}</span></label>`; }).join("") : `<p class="pequeno">O catálogo desta UC ainda não chegou.</p>`}
    </fieldset>
    <div id="icCrit" class="pequeno"></div>
    <label class="check"><input type="checkbox" id="icExige" ${p.tipo === "somativa" ? "checked" : ""}> <span><b>Exigir a autoavaliação antes da prova.</b> Quem não respondeu fica barrado (você pode liberar com motivo).</span></label>`,
    acoes: [{ t: "Continuar para a prova", onClick: () => {
      const b = d.corpo, turmaId = b.querySelector("#icTurma").value;
      if (!turmaId) { toast("Escolha a turma.", "erro"); return false; }
      const escolhidas = caps.filter(c => b.querySelector(`[data-cap="${I.chaveCap(p.ucSigla, c)}"]`)?.checked).map(c => ({ tipo: c.tipo, numero: c.numero }));
      const foto = I.fotoDoCatalogo(integ.catalogo, p.ucSigla, escolhidas);
      const exige = b.querySelector("#icExige").checked;
      if (exige && !escolhidas.length) { toast("Marque ao menos uma capacidade, ou desligue a exigência da autoavaliação.", "erro"); return false; }
      pendente = { preId: p.id, turmaIdLocal: turmaId,
        integ: { avaliacaoId: p.avaliacaoId, turmaId, semestre: p.semestre || "", ucSigla: p.ucSigla, tipo: p.tipo, dataProva: p.dataAplicacao || "",
          ...foto, chavesCap: foto.capacidades.map(c => I.chaveCap(p.ucSigla, c)), exigeAutoavaliacao: exige } };
      abrirNova({ turmaId, materia: I.nomeUC(integ, p.ucSigla), titulo: p.nome, data: p.dataAplicacao || "" });
    } }, { t: "Cancelar", classe: "leve" }] });
  const crit = () => {
    const sel = caps.filter(c => d.corpo.querySelector(`[data-cap="${I.chaveCap(p.ucSigla, c)}"]`)?.checked);
    const l = I.criteriosDasCapacidades(integ.catalogo, p.ucSigla, sel);
    d.corpo.querySelector("#icCrit").innerHTML = l.length ? `<b>Critérios (a prova guarda uma cópia: se o Daniel desativar algum depois, ele continua nesta prova):</b><ul>${l.map(c => `<li>${esc(I.rotuloCap(I.chaveCap(p.ucSigla, c.capacidade)))}.${c.numero}: ${esc(c.texto)}</li>`).join("")}</ul>` : "";
  };
  d.corpo.querySelectorAll("[data-cap]").forEach(i => i.onchange = crit); crit();
}
// chamado por criarProva: devolve o campo "integ" da prova e o que fazer depois
export const integDaNovaProva = () => pendente?.integ ? { integ: pendente.integ, turmaId: pendente.turmaIdLocal } : null;
export async function aposCriarProva(provaId, turmaLocalId, capturado = pendente) {
  if (!capturado) return;
  try {
    await I.confirmarPre(capturado.preId, provaId, eu.email);
  } catch (e) { console.error(e); toast("A prova foi criada, mas não deu para marcar o pré-cadastro como confirmado: " + traduzirErro(e), "erro"); }
}

// ---------- alerta de autoavaliação (painel) ----------
export const temAuto = p => I.exigeAutoavaliacao(p);
export const botaoAuto = p => temAuto(p) ? `<button class="leve" data-autoaval="${esc(p.id)}" title="Quem fez (ou não) a autoavaliação das capacidades desta prova">${ic("alert", { size: 16 })}Autoavaliação</button>` : "";
const ROT = { ok: ["ok", "fez"], falta: ["perigo", "NÃO fez: não deve fazer a prova"], liberado: ["warn", "liberado pelo professor"] };
export async function abrirAutoavaliacao(p, turma, alunos) {
  const emails = alunos.map(a => a.email).filter(Boolean);
  const [status, libs] = await Promise.all([I.statusDosAlunos(emails), I.liberacoesDaProva(p.id)]);
  const sit = I.situacaoDaTurma({ prova: p, emails, statusPorEmail: status, liberacoesPorEmail: libs });
  const nome = e => alunos.find(a => I.emailChave(a.email) === e)?.nome || "";
  const faltam = sit.filter(s => s.estado === "falta").length;
  const d = drawer({ titulo: `Autoavaliação: ${p.titulo}`, largo: true, corpoHTML: `
    <p class="pequeno">Capacidades da prova: ${p.integ.chavesCap.map(k => `<span class="chip">${esc(I.rotuloCap(k))}</span>`).join(" ")}. A autoavaliação <b>não é nota</b>: aqui só confere se foi feita antes de ${dataBR(p.integ.dataProva || p.dataProva) || "a prova"}.</p>
    <p class="${faltam ? "aviso-box" : "pequeno"}"><b>${faltam}</b> aluno(s) sem autoavaliação${faltam ? ": o sistema barra o início da prova deles até você liberar." : "."}</p>
    ${sit.map(s => { const [c, r] = ROT[s.estado]; return `<div class="sp-linha" data-em="${esc(s.email)}"><div class="sp-info"><b>${esc(nome(s.email) || s.email)}</b> <span class="pequeno">${esc(s.email)}</span><br>
      <span class="chip ${c}">${r}</span>${s.pendente.length ? ` <span class="pequeno">falta: ${s.pendente.map(k => esc(I.rotuloCap(k))).join(", ")}${s.tarde.length ? " (respondida depois da data não vale)" : ""}</span>` : ""}
      ${s.naoConsigo.length ? ` <span class="chip warn" title="Marcou NÃO CONSIGO. É atenção, não é erro nem nota.">atenção: não consigo em ${s.naoConsigo.map(k => esc(I.rotuloCap(k))).join(", ")}</span>` : ""}
      ${s.liberacao ? `<br><span class="pequeno">Liberado por ${esc(s.liberacao.por)}: “${esc(s.liberacao.motivo)}”</span>` : ""}</div>
      ${s.estado === "falta" ? `<button class="leve mini" data-liberar="${esc(s.email)}">Liberar com motivo</button>` : ""}</div>`; }).join("") || `<p class="pequeno">A turma não tem alunos com e-mail.</p>`}`,
    acoes: [{ t: "Fechar", classe: "leve" }] });
  d.corpo.querySelectorAll("[data-liberar]").forEach(b => b.onclick = () => {
    const e = b.dataset.liberar;
    const m = drawer({ titulo: "Liberar sem autoavaliação", corpoHTML: `<p>${esc(nome(e) || e)} <span class="pequeno">${esc(e)}</span></p><label for="lbMotivo">Motivo (fica registrado com o seu nome e a hora)</label><textarea id="lbMotivo" rows="3"></textarea>`,
      acoes: [{ t: "Liberar", onClick: async () => {
        try { await I.liberarSemAutoavaliacao(p.id, e, m.corpo.querySelector("#lbMotivo").value, eu.email); toast("Liberado. Ficou registrado.", "ok"); d.fechar(); abrirAutoavaliacao(p, turma, alunos); }
        catch (x) { toast(x.message?.startsWith("Escreva") ? x.message : traduzirErro(x), "erro"); return false; }
      } }, { t: "Cancelar", classe: "leve" }] });
  });
}

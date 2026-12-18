// Painel do professor: provas previstas no planejamento (Celso) e alerta de autoavaliação (Daniel).
// Tudo passa por js/integracao.js (camada fina). Nada aqui chama os sistemas deles nem grava em integ_*.
import { db, esc, $, toast, traduzirErro } from "./common.js?v=20261209a";
import { ic } from "./icones.js";
import { drawer } from "./ui.js";
import { eu, podeEditar } from "./admin-nucleo.js?v=20261218i";
import * as I from "./integracao.js?v=20261218i";

let abrirNova = null, pendente = null, integ = null;
export const iniciarIntegracao = ({ abrirNovaProva }) => { abrirNova = abrirNovaProva; };
export const integPendente = () => pendente;
export const limparIntegPendente = () => { pendente = null; };
const dataBR = d => String(d || "").split("-").reverse().join("/");

// ---------- buscar no Planejamento (Celso) ----------
async function buscarNoPlanejamento(turmasCache) {
  toast("Consultando o Planejamento…", "ok");
  let meus;
  try { meus = await I.meusPlanejamentos(turmasCache); } catch (e) { toast(e.message || traduzirErro(e), "erro"); return; }
  const ROTULO = { principal: "principal", auxiliar: "auxiliar", coordenacao: "coordenação", criador: "criador" };
  const linha = (m, i) => `<label class="check"><input type="checkbox" data-bi="${i}" ${m.turma && !m.incompativel ? "checked" : "disabled"}> <span><b>${esc(m.ucSigla)}</b> ${esc(m.ucNome)} · ${esc(m.turma?.nome || m.turmaCelso)} <span class="pequeno">(${esc(m.semestre)}${m.papel ? `, ${esc(ROTULO[m.papel] || m.papel)}` : ""})</span>${m.turma ? "" : ` <span class="chip off" title="Nenhuma turma daqui tem este nome">turma não cadastrada aqui</span>`}${m.turma && m.incompativel ? ` <span class="chip warn" title="O sufixo da matéria é o ano (PBE-2 = 2º ano) e a turma é de outro ano: este plano é ignorado">ano da matéria ≠ ano da turma</span>` : ""}</span></label>`;
  const d = drawer({ titulo: "Buscar provas do Planejamento", largo: true, corpoHTML: `
    <p class="pequeno" style="margin-top:0">São as turmas e matérias que você vê no Planejamento. A ligação com as turmas daqui é pelo nome (sem contar maiúsculas, hífens e espaços).</p>
    ${meus.length ? meus.map(linha).join("") : "<p class='pequeno'>Nenhum plano seu encontrado no Planejamento.</p>"}
    <div id="btMsg" class="pequeno" role="status"></div>`,
    acoes: [{ t: "Buscar avaliações", onClick: async () => {
      const pares = [...d.corpo.querySelectorAll("[data-bi]:checked")].map(i => meus[+i.dataset.bi]);
      if (!pares.length) { toast("Marque ao menos um plano.", "erro"); return false; }
      const msg = d.corpo.querySelector("#btMsg");
      try {
        const r = await I.buscarPlanejamento(integ, pares, (n, t, tn, uc) => { msg.textContent = `Buscando ${n} de ${t}: ${tn} · ${uc}…`; });
        toast(`${r.criadas} avaliação(ões) nova(s), ${r.atualizadas} atualizada(s)${r.semPlano.length ? `; ${r.semPlano.length} sem plano ou sem acesso` : ""}.`, "ok");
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
          <div class="cp-l2"><span>${ic("book", { size: 15 })}${esc(I.nomeUC(integ, p.ucSigla, p.ucNome))}</span><span>${ic("users", { size: 15 })}${esc(local?.nome || p.turmaNome || "turma não encontrada")}</span>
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
    <p><b>${esc(p.nome)}</b> · ${esc(I.nomeUC(integ, p.ucSigla, p.ucNome))} · ${esc(local?.nome || p.turmaNome || "")} · ${dataBR(p.dataAplicacao)}</p>
    <label for="icTurma">Turma neste sistema</label>
    <select id="icTurma"><option value="">— escolha —</option>${turmasCache.map(x => `<option value="${x.id}"${local?.id === x.id ? " selected" : ""}>${esc(x.nome)}</option>`).join("")}</select>
    <fieldset class="temas-box"><legend>Capacidades que a prova cobre (do catálogo do Daniel)</legend>
      ${p.derivadaDosEncontros ? `<p class="pequeno" style="margin-top:0">O Celso não mandou a lista de avaliações: esta somativa foi lida dos encontros (instrumentos/estratégias). As capacidades marcadas são as dos encontros desde a somativa anterior: confira.</p>` : p.aulasRelacionadas ? `<p class="pequeno" style="margin-top:0">Aulas ligadas a esta avaliação no plano: <b>${esc(p.aulasRelacionadas)}</b>. As marcadas já vêm dos encontros dessas aulas.</p>` : ""}
      ${caps.length ? caps.map(c => { const k = I.chaveCap(p.ucSigla, c); return `<label class="check"><input type="checkbox" data-cap="${k}" ${marcadas.has(k) ? "checked" : ""}> <span><b>${esc(I.rotuloCap(k))}</b> ${esc(c.nome || "")}</span></label>`; }).join("") : `<p class="pequeno">O catálogo desta UC ainda não chegou.</p>`}
    </fieldset>
    <div id="icCrit" class="pequeno"></div>
    <label class="check"><input type="checkbox" id="icExige" ${p.tipo === "somativa" ? "checked" : ""}> <span><b>Exigir a autoavaliação antes da prova.</b> Quem não respondeu fica barrado (você pode liberar com motivo).</span></label>`,
    acoes: [{ t: "Continuar para a prova", onClick: () => {
      const b = d.corpo, turmaId = b.querySelector("#icTurma").value;
      if (!turmaId) { toast("Escolha a turma.", "erro"); return false; }
      const escolhidas = caps.filter(c => b.querySelector(`[data-cap="${I.chaveCap(p.ucSigla, c)}"]`)?.checked).map(c => ({ tipo: c.tipo, numero: c.numero }));
      const foto = I.fotoDoCatalogo(integ.catalogo, p.ucSigla, escolhidas), tecnicas = I.chavesExigidas(p.ucSigla, escolhidas);
      const exige = b.querySelector("#icExige").checked;
      if (exige && !tecnicas.length) { toast("Marque ao menos uma capacidade técnica (a autoavaliação só cobre as técnicas), ou desligue a exigência.", "erro"); return false; }
      pendente = { preId: p.id, turmaIdLocal: turmaId,
        integ: { avaliacaoId: p.avaliacaoId, turmaId, semestre: p.semestre || "", ucSigla: p.ucSigla, tipo: p.tipo, dataProva: p.dataAplicacao || "",
          ...foto, chavesCap: tecnicas, exigeAutoavaliacao: exige } };
      abrirNova({ turmaId, materia: I.nomeUC(integ, p.ucSigla, p.ucNome), titulo: p.nome, data: p.dataAplicacao || "" });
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
const ROT = { ok: ["ok", "fez"], falta: ["perigo", "NÃO fez: não deve fazer a prova"], liberado: ["warn", "liberado pelo professor"], semdado: ["off", "sem dado da autoavaliação (aguardando a sincronização)"] };
export async function abrirAutoavaliacao(p, turma, alunos) {
  integ = integ || await I.carregar();
  const emails = alunos.map(a => a.email).filter(Boolean);
  const [status, libs] = await Promise.all([I.statusDosAlunos(emails), I.liberacoesDaProva(p.id)]);
  const confiavel = I.sincConfiavel(integ?.sync, integ?.catalogo, p.integ.ucSigla);   // sem isso, aluno sem status = "sem dado", não "não fez"
  const sit = I.situacaoDaTurma({ prova: p, emails, statusPorEmail: status, liberacoesPorEmail: libs, confiavel });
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

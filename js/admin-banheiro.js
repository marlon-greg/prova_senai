// Relatório das idas ao banheiro (Relatórios → 🚻 Banheiro): quantas vezes cada aluno pediu a pausa em cada prova e quanto
// tempo durou cada ida. Cada ida fica em tentativa.pausasLog = [{ ini, fim, seg }] (ms e segundos); pausas = total de idas;
// pausaDesde = ida em andamento. Tentativas antigas (antes do registro por ida) só têm o total (pausas e pausaSegundos).
import { esc, $, chaveTexto } from "./common.js?v=20261208a";
import { imprimir } from "./admin-relatorio-aluno.js";

export const FREQUENTE = 2;   // média de idas por prova a partir da qual o aluno aparece como "frequente"
let dados = null, ligado = false;

const mmss = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
const quando = ms => ms ? new Date(ms).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—";
const ordinal = n => n + "ª";
const fmt1 = n => (Math.round(n * 10) / 10).toLocaleString("pt-BR");

// idas de uma tentativa: lista de { ini, seg, andamento?, aberta? } + o que não tem detalhe (tentativas antigas)
export function idasDaTentativa(t) {
  const visitas = (Array.isArray(t.pausasLog) ? t.pausasLog : []).map(v => ({ ini: Number(v.ini) || 0, seg: Math.max(0, Number(v.seg) || 0) }));
  const fechadasSeg = visitas.reduce((s, v) => s + v.seg, 0);
  const aberta = t.pausaDesde?.toMillis?.();
  if (aberta) {
    const fim = t.finalizadaEm?.toMillis?.() || Date.now();
    visitas.push({ ini: aberta, seg: Math.max(0, Math.round((fim - aberta) / 1000)), andamento: !t.finalizadaEm, semVolta: !!t.finalizadaEm });
  }
  const idas = Math.max(Number(t.pausas || 0), visitas.length);
  const semDetalhe = idas - visitas.length;
  const segSemDetalhe = semDetalhe > 0 ? Math.max(0, Number(t.pausaSegundos || 0) - fechadasSeg) : 0;
  const seg = visitas.reduce((s, v) => s + v.seg, 0) + segSemDetalhe;
  return { visitas, idas, semDetalhe, segSemDetalhe, seg };
}

export function ligarBanheiro() {
  if (ligado) return; ligado = true;
  ["#bnTurma", "#bnProva"].forEach(id => $(id).addEventListener("change", desenhar));
  $("#bnBusca").addEventListener("input", desenhar);
  $("#bnCSV").onclick = csv;
  $("#bnPDF").onclick = pdf;
}

export function carregarBanheiro({ provas, turmas, tentativas }) {
  const regs = tentativas
    .filter(t => t.teste !== true && provas[t.provaId] && (t.finalizadaEm || Number(t.pausas || 0) > 0 || t.pausaDesde))
    .map(t => ({ t, p: provas[t.provaId], email: String(t.email || "").toLowerCase(), nome: t.nome || t.email || "—", turmaId: provas[t.provaId].turmaId || "", ...idasDaTentativa(t) }));
  dados = { provas, turmas, regs };
  const sel = (el, primeira, vals) => { const a = el.value; el.innerHTML = `<option value="">${primeira}</option>` + vals.map(([v, r]) => `<option value="${esc(v)}">${esc(r)}</option>`).join(""); if (vals.some(([v]) => v === a)) el.value = a; };
  sel($("#bnTurma"), "👥 Todas as turmas", turmas.filter(t => regs.some(r => r.turmaId === t.id)).map(t => [t.id, t.nome]));
  sel($("#bnProva"), "📝 Todas as provas", [...new Map(regs.map(r => [r.p.id || r.t.provaId, r.p.titulo])).entries()].sort((a, b) => String(a[1]).localeCompare(String(b[1]), "pt-BR")));
  desenhar();
}

function filtradas() {
  const fT = $("#bnTurma").value, fP = $("#bnProva").value, b = chaveTexto($("#bnBusca").value);
  return dados.regs.filter(r => (!fT || r.turmaId === fT) && (!fP || r.t.provaId === fP) && (!b || chaveTexto(`${r.nome} ${r.email}`).includes(b)));
}
function alunos(regs) {
  const m = new Map();
  for (const r of regs) {
    if (!m.has(r.email)) m.set(r.email, { email: r.email, nome: r.nome, turmaId: r.turmaId, provas: [], idas: 0, seg: 0, maior: 0, comIda: 0 });
    const a = m.get(r.email);
    a.provas.push(r); a.idas += r.idas; a.seg += r.seg;
    if (r.idas) a.comIda++;
    a.maior = Math.max(a.maior, ...r.visitas.map(v => v.seg));
  }
  return [...m.values()].map(a => ({ ...a, media: a.idas / a.provas.length })).sort((x, y) => y.idas - x.idas || y.seg - x.seg || String(x.nome).localeCompare(String(y.nome), "pt-BR"));
}
const nomeTurma = id => dados.turmas.find(t => t.id === id)?.nome || "—";

function detalheProva(r) {
  if (!r.idas) return "";
  const linhas = r.visitas.map((v, i) => `<li>${ordinal(i + 1)} ida · ${quando(v.ini)} · <b>${mmss(v.seg)}</b>${v.andamento ? " (em andamento agora)" : v.semVolta ? " (a prova acabou antes de ele voltar)" : ""}</li>`).join("");
  const resto = r.semDetalhe > 0 ? `<li class="pequeno">+ ${r.semDetalhe} ida(s) sem o tempo de cada vez (registro antigo)${r.segSemDetalhe ? ` · ${mmss(r.segSemDetalhe)} no total delas` : ""}</li>` : "";
  return `<div class="bn-prova"><b>${esc(r.p.titulo)}</b> <span class="pequeno">— ${r.idas} ida(s), ${mmss(r.seg)} no total</span><ul>${linhas}${resto}</ul></div>`;
}

function desenhar() {
  if (!dados) return;
  const regs = filtradas(), as = alunos(regs), comIda = as.filter(a => a.idas > 0), freq = as.filter(a => a.media >= FREQUENTE);
  const totalIdas = as.reduce((s, a) => s + a.idas, 0), totalSeg = as.reduce((s, a) => s + a.seg, 0);
  if (!as.length) { $("#bnConteudo").innerHTML = `<p class="pequeno">Nenhuma prova encontrada com esses filtros.</p>`; return; }
  $("#bnConteudo").innerHTML = `
    <div class="card"><p><b>${totalIdas}</b> ida(s) ao banheiro por <b>${comIda.length}</b> de ${as.length} aluno(s) · tempo total <b>${mmss(totalSeg)}</b>${totalIdas ? ` · média de <b>${mmss(totalSeg / totalIdas)}</b> por ida` : ""}${freq.length ? ` · <span class="chip warn">${freq.length} frequente(s)</span>` : ""}</p></div>
    <div class="card"><div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Aluno</th><th>Provas</th><th>Idas</th><th>Média por prova</th><th>Tempo total</th><th>Maior ida</th><th></th></tr></thead><tbody>
    ${as.map(a => `<tr><td><b>${esc(a.nome)}</b><br><span class="pequeno">${esc(nomeTurma(a.turmaId))}</span></td><td>${a.comIda} de ${a.provas.length} com ida</td><td><b>${a.idas}</b></td><td>${fmt1(a.media)}</td><td>${a.idas ? mmss(a.seg) : "—"}</td><td>${a.maior ? mmss(a.maior) : "—"}</td><td>${a.media >= FREQUENTE ? `<span class="chip warn">frequente</span>` : ""}</td></tr>
      ${a.idas ? `<tr><td colspan="7" style="padding-top:0"><details><summary class="pequeno">ver cada ida</summary>${a.provas.map(detalheProva).join("")}</details></td></tr>` : ""}`).join("")}
    </tbody></table></div></div>`;
}

function baixar(nome, texto) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + texto], { type: "text/csv;charset=utf-8" }));
  a.download = nome; a.click();
}
function csv() {
  if (!dados) return;
  const linhas = [["aluno", "email", "turma", "prova", "ida", "inicio", "duracao_mm_ss", "duracao_segundos", "situacao"]];
  for (const r of filtradas()) {
    r.visitas.forEach((v, i) => linhas.push([r.nome, r.email, nomeTurma(r.turmaId), r.p.titulo, i + 1, quando(v.ini), mmss(v.seg), v.seg, v.andamento ? "em andamento" : v.semVolta ? "prova acabou antes da volta" : "ok"]));
    if (r.semDetalhe > 0) linhas.push([r.nome, r.email, nomeTurma(r.turmaId), r.p.titulo, `${r.semDetalhe} ida(s) sem detalhe`, "", r.segSemDetalhe ? mmss(r.segSemDetalhe) : "", r.segSemDetalhe || "", "registro antigo"]);
  }
  baixar("idas_ao_banheiro.csv", linhas.map(l => l.map(x => `"${String(x ?? "").replace(/"/g, '""')}"`).join(";")).join("\n"));
}
function pdf() {
  if (!dados) return;
  const as = alunos(filtradas()), filtros = [["#bnTurma", "turma"], ["#bnProva", "prova"]].map(([id, r]) => $(id).value ? `${r}: ${$(id).selectedOptions[0].textContent}` : "").filter(Boolean).join(" · ") || "todas as turmas e provas";
  imprimir("Relatório de idas ao banheiro", `<header class="cab"><div class="marca">SENAI</div><div><h1>Idas ao banheiro durante as provas</h1><div class="sub">${esc(filtros)} · emitido em ${new Date().toLocaleDateString("pt-BR")} · frequente = média de ${FREQUENTE} idas ou mais por prova</div></div></header>
    <table><thead><tr><th>Aluno</th><th>Turma</th><th>Provas</th><th>Idas</th><th>Média/prova</th><th>Tempo total</th><th>Maior ida</th><th></th></tr></thead><tbody>
    ${as.map(a => `<tr><td>${esc(a.nome)}</td><td>${esc(nomeTurma(a.turmaId))}</td><td>${a.provas.length}</td><td><b>${a.idas}</b></td><td>${fmt1(a.media)}</td><td>${a.idas ? mmss(a.seg) : "—"}</td><td>${a.maior ? mmss(a.maior) : "—"}</td><td>${a.media >= FREQUENTE ? "frequente" : ""}</td></tr>`).join("")}
    </tbody></table>`);
}

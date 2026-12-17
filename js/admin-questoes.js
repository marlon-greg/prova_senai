// Relatórios → 🎯 Questões: o que a turma errou em UMA somativa. Para cada questão: % de acerto, quantos marcaram
// cada alternativa e alertas (quase ninguém acertou · uma errada ganhou da certa · quem foi bem na prova errou mais).
// A conta (analisar) é pura; a leitura do banco só acontece quando o professor escolhe a somativa.
import { emTeste } from "./area.js";
import { db, esc, $, traduzirErro, corrigir, bancosDaProva, bancoDaQuestao, temaDe, letra, dataCurta } from "./common.js?v=20261209a";
import { questaoDaTentativa } from "../servidor/sql-correcao.js?v=20261127a";
import { statTiles, chips, vazio, pl } from "./ui.js";
import { collection, getDocs } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const MINIMO_PARA_ALERTA = 5;   // com menos respostas que isto, a porcentagem engana

// alunos = [{ nota, tentativa, resp: {qid: {resposta, perdida, segundos}}, corr: {qid: {pontos}} }]
// bancos = { questoes: {qid: q}, gabaritos: {qid: g} }
export function analisar(alunos, bancos) {
  const porQ = new Map();
  const ordem = [...alunos].sort((a, b) => b.nota - a.nota), terco = Math.floor(ordem.length / 3);
  const melhores = new Set(ordem.slice(0, terco)), piores = new Set(terco ? ordem.slice(-terco) : []);
  for (const a of alunos) {
    for (const qid of a.tentativa.questoesIds || []) {
      const base = bancos.questoes[qid];
      if (!base) continue;
      const q = questaoDaTentativa(base, qid, a.tentativa), g = bancos.gabaritos[qid] || {};
      const r = a.resp[qid], resposta = r?.resposta, peso = Number(q.peso || 1);
      // versão adaptada da questão (outro formato): a resposta não se compara com o gabarito do banco
      if (q.tipo === "alternativa" && resposta !== undefined && resposta !== null && resposta !== "" && !Number.isInteger(Number(resposta))) continue;
      if (!porQ.has(qid)) porQ.set(qid, { qid, q: base, g, n: 0, certas: 0, pontos: 0, max: 0, branco: 0, pendentes: 0, marcadas: [], seg: [], topo: [0, 0], fundo: [0, 0] });
      const x = porQ.get(qid);
      x.n++;
      if (r?.segundos > 0) x.seg.push(r.segundos);
      const manual = a.corr[qid]?.pontos;
      const c = manual !== undefined ? { pontos: Number(manual), status: Number(manual) >= peso ? "certa" : "parcial" } : corrigir(q, g, resposta, r?.perdida === true);
      if (manual === undefined && c.status === "revisar") { x.pendentes++; continue; }
      if (c.status === "em_branco" || c.status === "perdida") x.branco++;
      x.pontos += c.pontos; x.max += peso;
      const acertou = c.pontos >= peso;
      if (acertou) x.certas++;
      if (q.tipo === "alternativa" && resposta !== undefined && resposta !== null && resposta !== "") x.marcadas[Number(resposta)] = (x.marcadas[Number(resposta)] || 0) + 1;
      for (const [grupo, soma] of [[melhores, x.topo], [piores, x.fundo]]) if (grupo.has(a)) { soma[0] += c.pontos / peso; soma[1]++; }
    }
  }
  return [...porQ.values()].map(x => {
    const corrigidas = x.n - x.pendentes;
    const pct = x.max ? Math.round(x.pontos / x.max * 100) : null;
    const alertas = [];
    if (corrigidas >= MINIMO_PARA_ALERTA) {
      const certa = Number(x.g.correta);
      const rival = x.q.tipo === "alternativa" ? (x.q.alternativas || []).map((_, i) => i).filter(i => i !== certa && (x.marcadas[i] || 0) > (x.marcadas[certa] || 0)).sort((a, b) => x.marcadas[b] - x.marcadas[a])[0] : undefined;
      if (rival !== undefined) alertas.push({ t: "Confira o gabarito", d: `Mais gente marcou a ${letra(rival)} (${x.marcadas[rival]}) do que a certa, ${letra(certa)} (${x.marcadas[certa] || 0}). Pode ser gabarito errado, enunciado confuso ou um engano comum.` });
      if (pct !== null && pct < 30) alertas.push({ t: "Quase ninguém acertou", d: "Vale retomar este assunto em aula ou revisar o enunciado." });
      const [t, f] = [x.topo, x.fundo];
      if (t[1] >= 3 && f[1] >= 3 && f[0] / f[1] - t[0] / t[1] >= 0.2) alertas.push({ t: "Quem foi bem errou mais", d: "Os alunos com as melhores notas erraram mais esta questão que os com as menores. Costuma ser enunciado ambíguo ou gabarito errado." });
    }
    return { ...x, pct, alertas, segMedio: x.seg.length ? Math.round(x.seg.reduce((s, v) => s + v, 0) / x.seg.length) : null };
  }).sort((a, b) => (a.pct ?? 101) - (b.pct ?? 101));
}

// ---------- tela ----------
let dados = null;       // { provas, tentativas, turmas }
const cache = new Map(); // provaId -> resultado
export function carregarQuestoes(d) {
  dados = d; cache.clear();
  const sel = $("#anProva");
  if (!sel) return;
  const antes = sel.value;
  const finalizadas = new Map();
  d.tentativas.filter(valida).forEach(t => finalizadas.set(t.provaId, (finalizadas.get(t.provaId) || 0) + 1));
  const lista = Object.values(d.provas).filter(p => finalizadas.get(p.id))
    .sort((a, b) => String(b.dataProva || "").localeCompare(String(a.dataProva || "")) || (b.criadoEm?.seconds || 0) - (a.criadoEm?.seconds || 0));
  sel.innerHTML = `<option value="">Escolha a somativa…</option>` + lista.map(p => `<option value="${esc(p.id)}">${esc([p.titulo, p.turma, dataCurta(p.dataProva), pl(finalizadas.get(p.id), "aluno")].filter(Boolean).join(" · "))}</option>`).join("");
  sel.value = lista.some(p => p.id === antes) ? antes : "";
  sel.onchange = () => mostrar(sel.value);
  mostrar(sel.value);
}
const valida = t => t.teste !== true && (emTeste || t.simulado !== true) && !!t.finalizadaEm;

async function mostrar(provaId) {
  const box = $("#anConteudo");
  if (!provaId) { box.innerHTML = vazio({ e: "🎯", texto: "Escolha uma somativa para ver quais questões a turma mais errou." }); return; }
  try {
    if (!cache.has(provaId)) {
      box.innerHTML = `<p class="pequeno">Lendo as respostas…</p>`;
      cache.set(provaId, await ler(provaId, (i, n) => { if ($("#anProva").value === provaId) box.innerHTML = `<p class="pequeno">Lendo as respostas… ${i} de ${n} alunos</p>`; }));
    }
  } catch (e) { box.innerHTML = `<p class="erro-texto">${esc(traduzirErro(e))}</p>`; return; }
  if ($("#anProva").value === provaId) desenhar(box, cache.get(provaId));
}

async function ler(provaId, progresso) {
  const p = dados.provas[provaId], ts = dados.tentativas.filter(t => t.provaId === provaId && valida(t));
  const alunos = [];
  for (let i = 0; i < ts.length; i += 8) {
    alunos.push(...await Promise.all(ts.slice(i, i + 8).map(async t => {
      const [rs, cs] = await Promise.all([getDocs(collection(db, "tentativas", t.id, "respostas")), getDocs(collection(db, "tentativas", t.id, "correcoes"))]);
      return { tentativa: t, nota: Number(t.nota ?? t.notaPrevia ?? 0), resp: Object.fromEntries(rs.docs.map(d => [d.id, d.data()])), corr: Object.fromEntries(cs.docs.map(d => [d.id, d.data()])) };
    })));
    progresso(alunos.length, ts.length);
  }
  const ids = new Set(ts.flatMap(t => (t.questoesIds || []).map(q => bancoDaQuestao(q, t.bancoId || bancosDaProva(p)[0]))));
  const bancos = { questoes: {}, gabaritos: {} };
  await Promise.all([...ids].filter(Boolean).map(async b => {
    const [qs, gs] = await Promise.all([getDocs(collection(db, "bancos", b, "questoes")), getDocs(collection(db, "bancos", b, "gabaritos"))]);
    qs.docs.forEach(d => { bancos.questoes[d.id] = { id: d.id, ...d.data() }; });
    gs.docs.forEach(d => { bancos.gabaritos[d.id] = d.data(); });
  }));
  return { alunos: alunos.length, questoes: analisar(alunos, bancos) };
}

const TIPOS = { alternativa: "alternativa", dissertativa: "dissertativa", sql: "SQL", web: "web", diagrama: "diagrama" };
function cartao(x) {
  const tom = x.pct === null ? "" : x.pct < 50 ? "rl-ruim" : x.pct < 70 ? "rl-medio" : "rl-bom";
  const respondidas = x.marcadas.reduce((s, v) => s + (v || 0), 0);
  const alts = x.q.tipo === "alternativa" ? `<ul class="an-alts">${(x.q.alternativas || []).map((a, i) => {
    const n = x.marcadas[i] || 0, p = respondidas ? Math.round(n / respondidas * 100) : 0, certa = i === Number(x.g.correta);
    return `<li class="${certa ? "certa" : ""}"><span class="an-letra">${letra(i)}</span><span class="an-texto">${esc(a)}${certa ? " <b>✓ certa</b>" : ""}</span><span class="an-n">${n} · ${p}%</span><span class="an-fio" style="width:${p}%"></span></li>`;
  }).join("")}</ul>` : "";
  const resumo = [`${pl(x.n, "aluno recebeu", "alunos receberam")}`, x.branco ? `${x.branco} em branco` : "", x.pendentes ? `${x.pendentes} em correção` : "", x.segMedio ? `${x.segMedio}s em média` : ""].filter(Boolean).join(" · ");
  return `<details class="card an-q" data-alerta="${x.alertas.length ? 1 : 0}"><summary>
      <span class="an-pct ${tom}">${x.pct === null ? "—" : x.pct + "%"}</span>
      <span class="an-cab"><b>${esc(String(x.q.enunciado || "").replace(/[`*]/g, "").slice(0, 140))}</b>
        <span class="pequeno">${esc(temaDe(x.q))} · ${TIPOS[x.q.tipo] || "questão"} · ${resumo}</span>
        ${x.alertas.length ? `<span class="an-alertas">${x.alertas.map(a => `<span class="chip warn">⚠ ${a.t}</span>`).join("")}</span>` : ""}</span></summary>
    <div class="an-corpo"><p class="an-enunciado">${esc(x.q.enunciado || "")}</p>${alts}
      ${x.alertas.map(a => `<div class="aviso-box"><b>${a.t}.</b> ${esc(a.d)}</div>`).join("")}
      ${x.g.explicacao ? `<p class="pequeno"><b>Explicação do gabarito:</b> ${esc(x.g.explicacao)}</p>` : ""}</div></details>`;
}
function desenhar(box, r) {
  if (!r.questoes.length) { box.innerHTML = vazio({ e: "📭", texto: "Não encontrei as questões desta somativa (o banco foi excluído?)." }); return; }
  const comAlerta = r.questoes.filter(x => x.alertas.length).length, baixas = r.questoes.filter(x => x.pct !== null && x.pct < 50).length;
  box.innerHTML = statTiles([{ v: r.alunos, r: "alunos entregaram" }, { v: r.questoes.length, r: "questões sorteadas" }, { v: baixas, r: "com menos de 50% de acerto", tom: baixas ? "erro" : "ok" }, { v: comAlerta, r: "para conferir" }]) +
    `<p class="pequeno">Da mais errada para a mais acertada. Os alertas só aparecem em questões com ${MINIMO_PARA_ALERTA} respostas corrigidas ou mais.</p>
    ${comAlerta ? `<div id="anFiltro" class="res-filtro"></div>` : ""}<div class="an-lista">${r.questoes.map(cartao).join("")}</div>`;
  if (comAlerta) chips($("#anFiltro"), [{ v: "todas", t: `Todas · ${r.questoes.length}` }, { v: "alerta", t: `⚠ Para conferir · ${comAlerta}` }],
    { valor: "todas", aria: "Mostrar as questões", aoMudar: v => box.querySelectorAll(".an-q").forEach(c => c.classList.toggle("oculto", v === "alerta" && c.dataset.alerta !== "1")) });
}

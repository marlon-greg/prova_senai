// 🧮 Conta das notas (aba Notas do painel e do aluno). Só funções puras: sem tela e sem banco.
// Decisões do professor (08/12/2026): média com 1 casa; abaixo de 50 = recuperação; a recuperação vale para a PROVA
// que ela recupera e fica a maior nota, com a recuperação limitada ao corte (50).
import { calcNotaFinal, regraDoTipo, tipoDoAluno, valeAteDo } from "./nota-final.js";

export const CORTE_PADRAO = 50;
export const um = n => Math.round((Number(n) + Number.EPSILON) * 10) / 10;
export const br = n => n === null || n === undefined ? "—" : String(um(n)).replace(".", ",");
export const ehNota = n => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 100;
// "7,5" → 7.5 · vazio → null · fora de 0–100 ou texto → NaN
export function lerNota(v) {
  const s = String(v ?? "").trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return ehNota(n) ? um(n) : NaN;
}

// nota de uma tentativa entregue, pelo placar gravado nela
function daTentativa(t) {
  if (!t) return { estado: "sem", nota: null };
  const n = t.nota ?? t.notaPrevia;
  if (!t.finalizadaEm || typeof t.acertos !== "number" || t.aguardandoCorrecao > 0 || !ehNota(n)) return { estado: "correcao", nota: null };
  return { estado: "ok", nota: um(n) };
}

// nota automática de um aluno numa avaliação ligada a uma somativa.
// tentativas = Map(provaId → Map(email → tentativa)); filhas = recuperações/substitutivas dessa somativa
export function notaDaProva(prova, filhas, tentativas, email, corte = CORTE_PADRAO) {
  if (!prova || prova.liberada) return { estado: "aberta", nota: null };
  const em = String(email || "").toLowerCase();
  const r = { ...daTentativa(tentativas.get(prova.id)?.get(em)), rec: null, recPendente: false };
  for (const f of filhas || []) {
    if (!(f.alunosEmails || []).some(e => String(e).toLowerCase() === em)) continue;
    const t = tentativas.get(f.id)?.get(em);
    if (!t) continue;
    const x = daTentativa(t);
    if (f.liberada || x.estado !== "ok") { r.recPendente = true; continue; }
    const tipo = tipoDoAluno(f, em), vale = valeAteDo(f, em) || (tipo === "substitutiva" ? 80 : corte);
    let n = calcNotaFinal(x.nota, vale, regraDoTipo(f, tipo));
    if (tipo === "recuperacao") n = Math.min(n, corte);
    if (r.estado === "correcao") { r.recPendente = true; continue; }
    r.rec = r.rec === "recuperacao" ? r.rec : tipo;
    if (r.nota === null || n > r.nota) { r.nota = um(n); r.estado = "ok"; }
  }
  return r;
}

// a prova já "foi lançada"? (fechada e com pelo menos uma entrega)
export const provaLancada = (prova, tentativas) => !!prova && !prova.liberada && [...(tentativas.get(prova.id)?.values() || [])].some(t => t.finalizadaEm);

// avaliações que entram com peso (a substitutiva digitada não tem peso próprio)
export const comPeso = avs => avs.filter(a => !a.substitui && Number(a.peso) > 0);

// calcula um aluno. lancadas = Set de ids de avaliação; autos = { avId: resultado de notaDaProva }
export function calcular({ avaliacoes, manuais = {}, autos = {}, lancadas, corte = CORTE_PADRAO, fechado = false }) {
  const itens = avaliacoes.map(a => {
    const base = { id: a.id, sigla: a.sigla, nome: a.nome || a.sigla, data: a.data || "", peso: a.substitui ? 0 : Number(a.peso) || 0,
                   substitui: a.substitui || "", manual: false, rec: null, recPendente: false, substituida: "", nota: null };
    const auto = a.origem === "prova" ? autos[a.id] : null;
    if (auto) { base.rec = auto.rec || null; base.recPendente = !!auto.recPendente; }
    if (ehNota(manuais[a.id])) return { ...base, estado: "ok", nota: um(manuais[a.id]), manual: true };
    if (!lancadas.has(a.id)) return { ...base, estado: "futura" };
    if (a.origem === "prova" && auto && auto.estado !== "aberta") return { ...base, estado: auto.estado, nota: auto.nota };
    return { ...base, estado: a.origem === "prova" && auto ? "futura" : "sem" };
  });
  const conta = i => i.estado === "ok" || i.estado === "sem";
  const valor = i => i.estado === "ok" ? i.nota : 0;
  // "substitui X se for maior"
  for (const s of itens) {
    if (!s.substitui || s.estado !== "ok") continue;
    const alvo = s.substitui === "menor" ? itens.filter(i => i.peso > 0 && conta(i)).sort((a, b) => valor(a) - valor(b))[0]
                                         : itens.find(i => i.id === s.substitui && conta(i));
    if (alvo && s.nota > valor(alvo)) Object.assign(alvo, { nota: s.nota, estado: "ok", substituida: s.sigla });
  }
  const pesadas = itens.filter(i => i.peso > 0), total = pesadas.reduce((s, i) => s + i.peso, 0);
  const contadas = pesadas.filter(conta), pesoContado = contadas.reduce((s, i) => s + i.peso, 0), soma = contadas.reduce((s, i) => s + valor(i) * i.peso, 0);
  const media = pesoContado ? um(soma / pesoContado) : null;
  for (const i of itens) {
    i.pct = total && i.peso ? um(i.peso / total * 100) : 0;
    i.pontos = pesoContado && i.peso && conta(i) ? um(valor(i) * i.peso / pesoContado) : null;
  }
  // quanto precisa, em média, no que ainda não entrou
  const resto = total - pesoContado;
  let falta = null;
  if (resto > 0 && !fechado) {
    const precisa = (corte * total - soma) / resto;
    falta = precisa <= 0 ? { tipo: "garantido", nota: 0 } : precisa > 100 ? { tipo: "impossivel", nota: um(precisa) } : { tipo: "precisa", nota: Math.ceil(precisa * 10 - 1e-9) / 10 };
  }
  const rec = itens.some(i => i.rec === "recuperacao");
  return { itens, media, falta, situacao: situacao(media, corte, fechado, rec), emCorrecao: itens.some(i => i.estado === "correcao" || i.recPendente) };
}

export function situacao(media, corte, fechado, fezRecuperacao) {
  if (media === null) return "sem";
  const ok = media >= corte;
  if (!fechado) return ok ? "caminho" : "atencao";
  return fezRecuperacao ? (ok ? "recuperado" : "naoRecuperado") : ok ? "aprovado" : "recuperacao";
}
export const SITUACOES_NOTA = {
  sem: { t: "Ainda sem nota", tom: "off" }, caminho: { t: "Média provisória: no caminho", tom: "ok" },
  atencao: { t: "Atenção: abaixo de {corte} até agora", tom: "erro" }, aprovado: { t: "Aprovado na média", tom: "ok" },
  recuperacao: { t: "Em recuperação", tom: "erro" }, recuperado: { t: "Recuperado", tom: "ok" }, naoRecuperado: { t: "Não recuperado", tom: "erro" }
};
export const textoSituacao = (s, corte = CORTE_PADRAO) => (SITUACOES_NOTA[s] || SITUACOES_NOTA.sem).t.replace("{corte}", br(corte));

// a conta por extenso
export function contaPorExtenso(avaliacoes) {
  const p = comPeso(avaliacoes), total = p.reduce((s, a) => s + Number(a.peso), 0);
  if (!total) return "Nenhuma avaliação com peso.";
  const subs = avaliacoes.filter(a => a.substitui).map(a => `${a.sigla} substitui ${a.substitui === "menor" ? "a menor nota" : avaliacoes.find(x => x.id === a.substitui)?.sigla || "?"}, se for maior`);
  return `Média = (${p.map(a => `${a.sigla} × ${a.peso}`).join(" + ")}) ÷ ${total}${subs.length ? ". " + subs.join("; ") : ""}.`;
}

export const MODELOS = [
  { id: "ppa", nome: "Provas 60 + Projeto 30 + Atividades 10", avs: [["P1", "Prova 1", 30, "prova"], ["P2", "Prova 2", 30, "prova"], ["PROJ", "Projeto", 30], ["ATV", "Atividades", 10]] },
  { id: "iguais", nome: "P1 e P2 iguais", avs: [["P1", "Prova 1", 50, "prova"], ["P2", "Prova 2", 50, "prova"]] },
  { id: "4060", nome: "P1 40 + P2 60", avs: [["P1", "Prova 1", 40, "prova"], ["P2", "Prova 2", 60, "prova"]] },
  { id: "sub", nome: "Duas provas + substitutiva", avs: [["P1", "Prova 1", 50, "prova"], ["P2", "Prova 2", 50, "prova"], ["SUB", "Substitutiva", 0, "", "menor"]] }
];
export const novoId = () => "a" + Math.random().toString(36).slice(2, 9);
// aplica um modelo sem apagar nada que tenha nota: casa pela sigla; o que sobra com nota ou prova ligada fica
export function aplicarModelo(avaliacoes, modelo, temNota) {
  const usadas = new Set();
  const novas = modelo.avs.map(([sigla, nome, peso, origem, substitui]) => {
    const ja = avaliacoes.find(a => !usadas.has(a.id) && a.sigla.toUpperCase() === sigla);
    if (ja) { usadas.add(ja.id); return { ...ja, peso, substitui: substitui || "" }; }
    return { id: novoId(), sigla, nome, peso, data: "", origem: "manual", provaId: "", substitui: substitui || "", querProva: origem === "prova" };
  });
  // vagas de "Prova" recebem as somativas ligadas que ainda não casaram
  const sobras = avaliacoes.filter(a => !usadas.has(a.id));
  for (const v of novas) {
    if (!v.querProva) continue;
    const i = sobras.findIndex(a => a.origem === "prova" && !a.substitui);
    if (i >= 0) { const [a] = sobras.splice(i, 1); Object.assign(v, { id: a.id, origem: "prova", provaId: a.provaId, nome: a.nome, data: a.data || "" }); }
  }
  novas.forEach(v => delete v.querProva);
  return [...novas, ...sobras.filter(a => a.provaId || temNota(a.id))];
}

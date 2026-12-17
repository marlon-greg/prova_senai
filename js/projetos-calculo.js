// Projetos: modelo e conta da nota (sem tela e sem banco), usados pelo painel e pela página do aluno.
// Mesmo modelo do simulador (docs/SIMULADOR-PROJETOS.html): áreas ligáveis/renomeáveis, critérios por área, descontos com gravidade.
import { chaveNome } from "./common.js";

export const ESC = { grupo: "Equipe", aluno: "Individual", ambos: "Equipe e individual" };
export const GRAV = {
  critica: { nome: "Crítica", desc: "não funciona ou é falha de segurança", f: .75 },
  alta: { nome: "Alta", desc: "funciona com falha importante", f: .35 },
  media: { nome: "Média", desc: "falha que não impede o uso", f: .18 },
  baixa: { nome: "Baixa", desc: "detalhe", f: .06 } };
export const SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
export const FREQ = { semanal: "Semanal", quinzenal: "Quinzenal", mensal: "Mensal" };

export const areasPadrao = () => [
  { id: "codigo", nome: "Código", peso: 25, on: true, esc: "grupo", fixa: true },
  { id: "doc", nome: "Documentação", peso: 25, on: true, esc: "grupo", fixa: true },
  { id: "apres", nome: "Apresentação", peso: 25, on: true, esc: "ambos", fixa: true },
  { id: "desemp", nome: "Desempenho", peso: 25, on: true, esc: "aluno", fixa: true }];
export const partesDe = a => a.esc === "ambos"
  ? [{ k: a.id + "G", esc: "grupo", nome: a.nome + " (equipe)" }, { k: a.id + "I", esc: "aluno", nome: a.nome + " (individual)" }]
  : [{ k: a.id, esc: a.esc, nome: a.nome }];
export const areasOn = o => (o.areas || []).filter(a => a.on);
export const partes = o => areasOn(o).flatMap(partesDe);
export const parteDe = (o, k) => (o.areas || []).flatMap(partesDe).find(x => x.k === k) || { k, esc: "grupo", nome: k };
// divisão "de professor": parcelas múltiplas de 5 e o resto na última
export function dividir(total, n) {
  const base = Math.floor(total / n / 5) * 5 || Math.floor(total / n);
  return Array.from({ length: n }, (_, i) => i === n - 1 ? total - base * (n - 1) : base);
}
const K = (nome, pts, auto) => (auto ? { nome, pts, auto } : { nome, pts });
export function rubricaDe(funcs) {
  const l = funcs.length ? funcs : ["Funcionalidades do projeto"], pts = dividir(65, l.length);
  return {
    codigo: [...l.map((n, i) => K(n, pts[i])), K("Roda sem erros", 15), K("Organização e boas práticas", 10, "org"), K("Versionamento (Git)", 10, "git")],
    doc: [K("Introdução e ferramentas", 10), K("Requisitos funcionais", 20), K("Requisitos não funcionais", 15), K("Regras de negócio", 15), K("Diagrama de caso de uso", 15), K("Diagrama do banco", 15), K("Padrão e coerência", 10)],
    apresG: [K("Slides", 25), K("Problema e solução claros", 25), K("Demonstração do sistema", 25), K("Organização e tempo", 25)],
    apresI: [K("Clareza e segurança", 35), K("Domínio do conteúdo", 35), K("Participação", 30)],
    desemp: [K("Entrega", 25, "entrega"), K("Contribuição técnica", 25, "contrib"), K("Colaboração", 25, "colab"), K("Constância", 25, "const")] };
}
const generico = () => [K("Critério 1", 50), K("Critério 2", 50)];
export function garantir(o) { o.areas.forEach(a => partesDe(a).forEach(x => { if (!o.rubrica[x.k]) o.rubrica[x.k] = generico(); })); }
export function repartir(o, igual) {   // pesos das áreas ligadas somam 100 (igual, ou mantendo a proporção)
  const on = areasOn(o); if (!on.length) return;
  const t = on.reduce((s, a) => s + (+a.peso || 0), 0), iguais = dividir(100, on.length); let r = 100;
  on.forEach((a, i) => { const v = i === on.length - 1 ? r : igual || !t ? iguais[i] : Math.round((+a.peso || 0) * 20 / t) * 5; a.peso = v; r -= v; });
}
export const soma = l => l.reduce((s, c) => s + (+c.pts || 0), 0);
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

/* ---------- pessoas ---------- */
// chave estável de um integrante: o e-mail, ou a chave do nome quando ainda não vinculou
export const chaveDe = m => m.email ? String(m.email).toLowerCase() : chaveNome(m.nome || "");
export const equipeDe = (p, chave) => (p.equipes || []).find(e => e.membros.some(m => m.k === chave));
// o aluno logado é integrante? (pelo e-mail ou pelo nome da conta)
export function meuLugar(p, email, nome) {
  const ch = [String(email || "").toLowerCase(), chaveNome(nome || "")];
  for (const e of p.equipes || []) { const m = e.membros.find(x => ch.includes(x.k)); if (m) return { equipe: e, membro: m }; }
  return null;
}
// listas que as regras do Firestore usam para decidir quem lê o projeto
export function indicesDeAcesso(equipes) {
  const m = equipes.flatMap(e => e.membros);
  return { emails: [...new Set(m.filter(x => x.email).map(x => String(x.email).toLowerCase()))], nomesChave: [...new Set(m.filter(x => !x.email).map(x => chaveNome(x.nome)))] };
}

/* ---------- datas e dailies ---------- */
const DIA = 864e5, ms = d => Date.parse(d + "T00:00:00Z"), iso = t => new Date(t).toISOString().slice(0, 10);
export const mais = (d, n) => iso(ms(d) + n * DIA);
export const difDias = (a, b) => Math.round((ms(a) - ms(b)) / DIA);
export const dataBr = d => d ? d.slice(8) + "/" + d.slice(5, 7) + "/" + d.slice(0, 4) : "–";
export const hojeISO = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
// datas de daily de acordo com dias da semana e frequência
export function agenda(p, desde) {
  const r = [], meses = new Set(), dias = p.dias?.length ? p.dias : [1], wd = d => new Date(ms(d)).getUTCDay(), base = mais(p.inicio, -((wd(p.inicio) + 6) % 7));
  for (let d = p.inicio; d && d <= p.fim; d = mais(d, 1)) {
    if (!dias.includes(wd(d))) continue;
    if (p.freq === "quinzenal" && Math.floor(difDias(d, base) / 7) % 2) continue;
    if (p.freq === "mensal") { if (meses.has(d.slice(0, 7))) continue; meses.add(d.slice(0, 7)); }
    if (!desde || d >= desde) r.push(d);
  }
  return r;
}
export const textoDias = p => (FREQ[p.freq || "semanal"] + ", " + (p.dias?.length ? p.dias : [1]).map(d => SEMANA[d]).join(" e ")).toLowerCase();
export const idDaily = (data, chave) => `${data}__${chave}`;

/* ---------- notas ---------- */
// av = { "parte|alvo": { avaliado, descontos: [{ crit, pts, grav, motivo, prof }] } }
export const critsDe = (p, parte, alvo) => parte === "codigo" && p.codEq?.[alvo] || p.rubrica[parte] || [];
const descontosDe = (av, parte, crit, alvo) => (av[parte + "|" + alvo]?.descontos || []).filter(d => d.crit === crit);
export const notaCrit = (p, av, parte, i, alvo) => Math.max(0, critsDe(p, parte, alvo)[i].pts - descontosDe(av, parte, i, alvo).reduce((s, d) => s + d.pts, 0));
export const avaliada = (av, parte, alvo) => !!av[parte + "|" + alvo]?.avaliado;
export const notaParte = (p, av, parte, alvo) => avaliada(av, parte, alvo) ? critsDe(p, parte, alvo).reduce((s, _, i) => s + notaCrit(p, av, parte, i, alvo), 0) : null;
// [{ nome, nota|null, peso }] das áreas ligadas, para um aluno (chave) da equipe n
export function notasAreas(p, av, chave, n) {
  return areasOn(p).map(a => {
    const v = partesDe(a).map(x => notaParte(p, av, x.k, x.esc === "grupo" ? String(n) : chave));
    return { nome: a.nome, nota: v.some(x => x === null) ? null : v.reduce((s, x) => s + x, 0) / v.length, peso: a.peso };
  });
}
export function notaFinal(p, av, chave, n) {
  const q = notasAreas(p, av, chave, n); if (!q.length || q.some(x => x.nota === null)) return null;
  const t = q.reduce((s, x) => s + x.peso, 0) || 1;
  return q.reduce((s, x) => s + x.nota * x.peso, 0) / t;
}
export const um = x => (Math.round(x * 10) / 10).toString().replace(".", ",");

// ANO DAS TURMAS. Há turmas de mais de um ano (as do ano que vem já existem no Planejamento; as deste ano ficam como histórico).
// O ano sai do código da turma: "DETS-I-1A-26CTS" ou "DETS-1A-26CT-S" → 2026. Turma sem ano no nome (ex.: de teste) aparece em qualquer ano.
// Seletor "2026 | 2027 | Todos" em cima das listas de turmas; a escolha fica guardada no navegador. Só aparece quando há 2 anos ou mais.
export const anoDaTurma = t => { const m = /(?:^|[^0-9])(\d{2})\s*CT/i.exec(String(t?.nome || t?.planejamento?.codigo || "")); return m ? 2000 + Number(m[1]) : 0; };
const CH = "anoTurmas";
let escolha = (() => { try { return localStorage.getItem(CH) || ""; } catch { return ""; } })();
export const anosDe = turmas => [...new Set((turmas || []).map(anoDaTurma).filter(Boolean))].sort();
// ano em uso: o escolhido; sem escolha, o ano atual (se existir turma dele) ou "todos"
export function anoEfetivo(turmas) {
  const anos = anosDe(turmas).map(String); if (anos.length < 2) return "todos";
  if (escolha && (escolha === "todos" || anos.includes(escolha))) return escolha;
  const hoje = String(new Date().getFullYear()); return anos.includes(hoje) ? hoje : anos[anos.length - 1];
}
export const noAno = (t, ano) => ano === "todos" || !anoDaTurma(t) || String(anoDaTurma(t)) === String(ano);
export function seletorAnoHTML(turmas) {
  const anos = anosDe(turmas); if (anos.length < 2) return "";
  const a = anoEfetivo(turmas), b = (v, r) => `<button type="button" data-ano="${v}" aria-pressed="${a === String(v)}" class="${a === String(v) ? "ativo" : ""}">${r}</button>`;
  return `<div class="seletor-ano" role="group" aria-label="Ano das turmas"><span class="pequeno">Ano</span>${anos.map(x => b(x, x)).join("")}${b("todos", "Todos")}</div>`;
}
export function ligarSeletorAno(raiz, redesenhar) {
  raiz.querySelectorAll("[data-ano]").forEach(b => b.onclick = () => { escolha = b.dataset.ano; try { localStorage.setItem(CH, escolha); } catch { /* sem armazenamento */ } redesenhar(); });
}

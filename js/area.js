// Separação entre os dados REAIS e os de TESTE no painel. Cada aba do navegador está num dos dois lados:
// fora da Área de testes nada de teste aparece; dentro dela só aparece o que é de teste.
// As listagens do painel passam por lerArea() no lugar de getDocs().
import { db } from "./common.js";
import { collection, getDocs } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const CHAVE = "areaTeste";
export const emTeste = sessionStorage.getItem(CHAVE) === "1";
export function trocarArea(teste) { teste ? sessionStorage.setItem(CHAVE, "1") : sessionStorage.removeItem(CHAVE); location.reload(); }
export const marcaTeste = () => emTeste ? { teste: true } : {};   // o que é criado dentro da área já nasce como teste

export const turmaEhTeste = t => t?.teste === true || /^\s*(🧪\s*)?teste\b/i.test(t?.nome || "");
const emailFicticio = e => String(e || "").toLowerCase().endsWith("@simulacao.teste");
let turmasTeste = null;
const lerTurmasTeste = () => turmasTeste ||= getDocs(collection(db, "turmas")).then(s => new Set(s.docs.filter(d => turmaEhTeste(d.data())).map(d => d.id))).catch(() => new Set());

function ehTeste(col, d, turmas) {
  const x = d.data();
  if (col === "turmas") return turmaEhTeste(x);
  // "Teste de Software" é matéria de verdade: banco de teste só pelo campo ou pelo prefixo "🧪 TESTE"
  if (col === "bancos") return x.teste === true || /^\s*🧪\s*TESTE\b/.test(x.nome || "");
  if (col === "tentativas") return x.teste === true || x.simulado === true || /^(sim|teste)_/.test(d.id);
  return x.teste === true || x.turmaTeste === true || turmas.has(x.turmaId) || emailFicticio(x.email) || emailFicticio(d.id);
}

export async function lerArea(consulta) {
  const s = await getDocs(consulta);
  if (!s.docs.length) return s;
  const col = s.docs[0].ref.path.split("/")[0];
  if (col === "turmas") turmasTeste = null;   // turma nova ou renomeada: relê da próxima vez
  // dentro da área os bancos reais continuam (é com eles que se testa) e as tentativas seguem as somativas de teste
  if (emTeste && (col === "bancos" || col === "tentativas")) return s;
  const turmas = ["turmas", "bancos", "tentativas"].includes(col) ? null : await lerTurmasTeste();
  const docs = s.docs.filter(d => ehTeste(col, d, turmas) === emTeste);
  return { docs, size: docs.length, empty: !docs.length, forEach: f => docs.forEach(f) };
}

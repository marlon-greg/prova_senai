// TURMAS VÊM DO CELSO (Planejamento). Contrato com o sistema de aulas (mesmo Firestore): turmas/{id}.planejamento = { turmaId (uuid do Celso), codigo, em }.
// Turma do Celso que ainda não existe aqui é CRIADA ("plan-<uuid>", sem alunos: a matrícula é feita aqui, importando os alunos);
// a que já existe (mesmo código, ignorando hífens e maiúsculas) só ganha a marca. Nunca apaga turma.
import { db } from "./common.js?v=20261209a";
import { collection, doc, getDocs, setDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

export const soLetras = t => String(t || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
export const turmaDoCelso = t => !!t?.planejamento?.turmaId;
// as turmas do Celso são criadas/marcadas por sincronizarTurmas; as antigas (sem marca) continuam listadas
// NÃO esconde nenhuma turma: as de anos anteriores não existem mais no Celso, mas guardam as somativas e as notas (histórico). O filtro é por ano (js/ano-turmas.js).
export const soDoCelso = lista => lista;

// itens = resposta de /api/planos/meus ([{ turma, turma_id, ... }]) → quantas turmas foram criadas ou marcadas
export async function sincronizarTurmas(itens) {
  const vistas = new Map((itens || []).filter(p => p.turma && p.turma_id).map(p => [p.turma_id, p.turma]));
  if (!vistas.size) return 0;
  const existentes = (await getDocs(collection(db, "turmas"))).docs.map(d => ({ id: d.id, ...d.data() }));
  let n = 0;
  for (const [turmaId, codigo] of vistas) {
    const achada = existentes.find(t => t.planejamento?.turmaId === turmaId) || existentes.find(t => !t.teste && soLetras(t.nome) === soLetras(codigo));
    if (achada?.planejamento?.turmaId === turmaId && achada.planejamento.codigo === codigo) continue;
    const marca = { turmaId, codigo, em: Date.now() };
    if (achada) await setDoc(doc(db, "turmas", achada.id), { planejamento: marca }, { merge: true });
    else await setDoc(doc(db, "turmas", `plan-${turmaId}`), { nome: codigo, planejamento: marca, alunos: [], emails: [], nomesChave: [], diasAula: [], vinculos: {} }, { merge: true });
    n++;
  }
  return n;
}

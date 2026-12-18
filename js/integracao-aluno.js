// Tela do aluno: a prova pode exigir a autoavaliação das capacidades que cobre (integração com o sistema do Daniel).
// A trava de verdade está nas regras do Firestore (autoOk em firestore.rules); aqui só explicamos ao aluno.
import { meuStatus, minhaLiberacao, situacaoDoAluno, exigeAutoavaliacao, rotuloCap, dadoConfiavel } from "./integracao.js?v=20261218i";
import { esc } from "./common.js?v=20261209a";

// { bloqueado, faltam:[chaves], texto } — nunca lança: se não der para ler, deixa as regras decidirem
export async function barreiraAutoavaliacao(prova, email) {
  if (!exigeAutoavaliacao(prova)) return { bloqueado: false };
  try {
    const [status, lib] = await Promise.all([meuStatus(email), minhaLiberacao(prova.id, email)]);
    const confiavel = status ? true : await dadoConfiavel(prova.integ.ucSigla);   // sem dado (troca de siglas, sync falha) não é "não fez"
    const s = situacaoDoAluno({ prova, status, liberacao: lib, confiavel });
    if (s.estado !== "falta") return { bloqueado: false, liberado: s.estado === "liberado" };
    return { bloqueado: true, faltam: s.pendente, texto: `Você não fez a autoavaliação de ${s.pendente.map(rotuloCap).join(", ")}. Quem não fez a autoavaliação não deve fazer a prova. Responda a autoavaliação ou fale com o professor.` };
  } catch { return { bloqueado: false }; }
}
export const avisoDaLista = b => b.bloqueado ? `<div class="aviso-box" role="alert" style="width:100%;margin:6px 0 0"><b>⚠ Não fez a autoavaliação: não deve fazer a prova.</b><br><span class="pequeno">${esc(b.texto)}</span></div>` : "";

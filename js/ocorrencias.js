// 📋 Avisos ao vivo e ocorrências da prova. Só funções puras: usado pelo painel, pela página do aluno e pelo servidor.
// A ocorrência fica na própria tentativa (tentativa.ocorrencias[]) e muda a nota:
//   { id, motivo, texto, ajuste: "diminuir"|"zerar"|"aumentar"|"registrar", pontos, em, por, cancelada?: { em, por } }
// notaPrevia = nota das respostas (sem ajuste) · nota = nota que vale (com ajuste).

// avisos em popup durante a prova. O texto extra do professor é opcional (menos no "recado")
export const AVISOS = {
  vendo:   { icone: "👀", titulo: "Estou vendo você", frase: "O professor está vendo você colando. Pare agora." },
  foco:    { icone: "🎯", titulo: "Foque na sua prova", frase: "Olhos na sua tela e atenção na sua prova." },
  conversa:{ icone: "🤫", titulo: "Silêncio", frase: "Pare de conversar. A prova é individual." },
  celular: { icone: "📵", titulo: "Guarde o celular", frase: "Celular e material não permitido ficam guardados durante a prova." },
  ultimo:  { icone: "⚠️", titulo: "Último aviso", frase: "Na próxima, a sua nota será reduzida." },
  recado:  { icone: "💬", titulo: "Recado do professor", frase: "" }
};

export const MOTIVOS = {
  colou:     "Colou durante a prova",
  ajudou:    "Ajudou um colega durante a prova",
  depois:    "Passou respostas depois de entregar a prova",
  recebeu:   "Recebeu respostas de um colega",
  material:  "Usou celular ou material não permitido",
  conduta:   "Conversa ou comportamento que atrapalhou a prova",
  revisao:   "Revisão da correção",
  outro:     "Outro motivo"
};

export const AJUSTES = { diminuir: "Diminuir pontos", zerar: "Zerar a prova", aumentar: "Aumentar pontos", registrar: "Só registrar (não muda a nota)" };

export const ocorrenciasAtivas = t => (t?.ocorrencias || []).filter(o => o && !o.cancelada);

// nota que vale: a nota das respostas com os ajustes das ocorrências (0 a 100, uma casa)
export function notaAjustada(base, ocorrencias) {
  if (base === null || base === undefined || !Number.isFinite(Number(base))) return base;
  const ativas = (ocorrencias || []).filter(o => o && !o.cancelada);
  if (ativas.some(o => o.ajuste === "zerar")) return 0;
  const delta = ativas.reduce((s, o) => s + (o.ajuste === "diminuir" ? -1 : o.ajuste === "aumentar" ? 1 : 0) * (Number(o.pontos) || 0), 0);
  return Math.round(Math.min(100, Math.max(0, Number(base) + delta)) * 10) / 10;
}

const br = n => String(n).replace(".", ",");
export function textoAjuste(o) {
  if (o.ajuste === "zerar") return "prova zerada";
  if (o.ajuste === "diminuir") return `−${br(o.pontos)} pontos`;
  if (o.ajuste === "aumentar") return `+${br(o.pontos)} pontos`;
  return "sem mudança na nota";
}
const escapar = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const quando = o => o?.em?.toDate ? o.em.toDate().toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

// o que o ALUNO vê na prova dele (as canceladas não aparecem)
export function ocorrenciasAlunoHTML(t) {
  const l = ocorrenciasAtivas(t);
  if (!l.length) return "";
  const base = t.notaPrevia, final = notaAjustada(base, l);
  const mudou = Number.isFinite(Number(base)) && base !== null && Number(base) !== final;
  return `<div class="ocorrencias-aluno" role="note"><b>📋 ${l.length === 1 ? "Ocorrência registrada nesta prova" : `${l.length} ocorrências registradas nesta prova`}</b>
    <ul>${l.map(o => `<li><div><b>${escapar(MOTIVOS[o.motivo] || MOTIVOS.outro)}</b> <span class="oc-ajuste ${o.ajuste}">${textoAjuste(o)}</span></div>
      <div class="oc-texto">${escapar(o.texto)}</div><div class="pequeno">${quando(o)}</div></li>`).join("")}</ul>
    ${mudou ? `<p class="oc-resumo">Nota das respostas: <b>${br(base)}</b> → nota com o ajuste: <b>${br(final)}</b></p>` : ""}</div>`;
}

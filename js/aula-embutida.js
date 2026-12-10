// Aula do sistema de aulas aberta num quadro, como slide (material de consulta da prova e prévia no painel).
// A aula vai junto na prova (provas/{id}.aulasConsulta), então o aluno não precisa de permissão nem de login no quadro.
// Protocolo com aulas_senai/site/embutir.html: "aula:pronto" → mandamos "aula:abrir" → "aula:aberta".
export const SITE_AULAS = "https://aulassenai.netlify.app";

// só o que os slides usam (nada de estratégias, recursos ou observações do professor)
const CAMPOS = ["titulo", "deckId", "turmaNome", "aulasNo", "data"], LISTAS = ["criterios", "conhecimentos", "conteudo", "perguntasChave"];
export function resumoDaAula(a) {
  const r = { id: a.id };
  for (const k of CAMPOS) r[k] = String(a[k] || "");
  for (const k of LISTAS) r[k] = Array.isArray(a[k]) ? a[k].map(String) : [];
  return r;
}

// põe o quadro em `box`; devolve { destruir() }. aoFalhar() se a aula não abrir em 20 s
export function abrirAula(box, aula, { aoFalhar } = {}) {
  const origem = new URL(SITE_AULAS).origin;
  const fr = document.createElement("iframe");
  fr.className = "aula-quadro"; fr.title = `Aula: ${aula.titulo}`;
  fr.setAttribute("sandbox", "allow-scripts allow-same-origin");   // sem abrir aba nova
  const ouvir = e => {
    if (e.source !== fr.contentWindow || e.origin !== origem) return;
    if (e.data?.tipo === "aula:pronto") fr.contentWindow.postMessage({ tipo: "aula:abrir", aula }, origem);
    else if (e.data?.tipo === "aula:aberta") clearTimeout(prazo);
  };
  const parar = () => { clearTimeout(prazo); window.removeEventListener("message", ouvir); };
  const prazo = setTimeout(() => aoFalhar?.(), 20000);
  window.addEventListener("message", ouvir);
  fr.src = `${SITE_AULAS}/embutir.html`;
  box.innerHTML = ""; box.appendChild(fr);
  return { destruir() { parar(); fr.remove(); } };
}

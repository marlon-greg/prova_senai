// Página do aluno → Estudos → 🗂 Material de estudo: por matéria, os PDFs que o professor liberou
// (materiais/{id}.estudo == true) e "vale revisar" (tópicos das questões que o aluno errou em provas com gabarito liberado).
// A mesma tela serve o aluno de verdade (js/aluno.js) e o de demonstração (js/aluno-demo.js).
import { esc, $, modal, traduzirErro } from "./common.js?v=20261209a";
import { baixarMaterial, tamanhoTexto } from "./material.js";
import { abrirLeitorPdf } from "./leitor-pdf.js";

// revisar = [{ materia, tema, provaId, provaTitulo }] (uma linha por questão errada)
// materiais = [{ id, titulo, materia, tamanho, trancado }]
export function desenharMaterialEstudo(box, { materiais, revisar, aoVerResultado, aviso = "" }) {
  box.classList.toggle("oculto", !materiais.length && !revisar.length && !aviso);
  const pdfs = [...materiais].sort((a, b) => String(a.titulo).localeCompare(String(b.titulo), "pt-BR", { numeric: true }));
  const materias = [...new Set([...revisar.map(r => r.materia), ...pdfs.map(m => m.materia)].filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  if (pdfs.some(m => !m.materia) || revisar.some(r => !r.materia)) materias.push("");
  box.innerHTML = `<h2>🗂 Material de estudo</h2>${aviso}
    ${materias.map(mat => {
      const meus = pdfs.filter(m => (m.materia || "") === mat), temas = new Map();
      for (const r of revisar.filter(r => (r.materia || "") === mat)) {
        const t = temas.get(r.tema) || { erros: 0, provaId: r.provaId, provaTitulo: r.provaTitulo };
        t.erros++; temas.set(r.tema, t);
      }
      return `<h3 class="me-materia">${esc(mat || "Geral")}</h3>
        ${temas.size ? `<p class="pequeno me-rot"><b>🎯 Vale revisar</b> (onde você errou)</p><ul class="me-temas">${[...temas].sort((a, b) => b[1].erros - a[1].erros).map(([tema, t]) =>
          `<li><span><b>${esc(tema)}</b> <span class="pequeno">${t.erros} ${t.erros > 1 ? "questões" : "questão"}</span></span><button type="button" class="leve mini" data-rev="${esc(t.provaId)}" title="${esc(t.provaTitulo)}">Ver na prova</button></li>`).join("")}</ul>` : ""}
        ${meus.map(m => `<div class="prova-item"><div class="info"><b>📄 ${esc(m.titulo)}</b><div class="pi-dados">PDF · ${tamanhoTexto(m.tamanho)}${m.trancado ? " · 🔒 os alunos ainda não veem" : ""}</div></div><div class="acao"><button type="button" class="leve" data-pdf="${esc(m.id)}">Abrir</button></div></div>`).join("")}`;
    }).join("") || `<p class="pequeno lp-nada">Quando o professor liberar um material, ele aparece aqui.</p>`}`;
  box.querySelectorAll("[data-rev]").forEach(b => b.onclick = () => aoVerResultado(b.dataset.rev));
  box.querySelectorAll("[data-pdf]").forEach(b => b.onclick = () => abrirPdf(pdfs.find(x => x.id === b.dataset.pdf)));
}

async function abrirPdf(m) {
  let leitor = null, fechado = false;
  await modal({ titulo: m.titulo, largo: true, ok: "Fechar", conteudo: `<div class="leitor-modal"><p class="pequeno">Carregando…</p></div>`,
    aoAbrir: async caixa => {
      const el = $(".leitor-modal", caixa);
      try { const { bytes } = await baixarMaterial(m.id); const l = await abrirLeitorPdf(el, bytes); if (fechado) l.destruir(); else leitor = l; }
      catch (e) { el.innerHTML = `<p class="erro-texto">Não foi possível abrir o PDF. ${esc(traduzirErro(e))}</p>`; }
    } });
  fechado = true; leitor?.destruir();
}

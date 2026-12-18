// Painel do professor: materiais de consulta (PDF). (Separado do admin.js.)
import { db, esc, $, toast, dataBR, confirmar, modal, traduzirErro } from "./common.js?v=20261209a";
import { enviarMaterial, listarMateriais, apagarMaterial, baixarMaterial, tamanhoTexto, erroMaterial, abrirMaterialEmAba } from "./material.js";
import { abrirLeitorPdf } from "./leitor-pdf.js";
import { PLANO_CURSO } from "./plano-curso.js?v=20261113a";
import { ic } from "./icones.js";
import { menuHTML, itemMenu, pl } from "./ui.js";
import { collection, doc, getDocs, updateDoc, query, where } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { eu, podeEditar } from "./admin-nucleo.js?v=20261218c";

// o que roda na carga da tela fica guardado e o admin.js executa depois que todos os arquivos existem
const aoCarregar = [];
function naCarga(f) { aoCarregar.push(f); }

// ============================================================ MATERIAIS DE CONSULTA (PDF)
export let materiaisCache = [];
export async function listarMateriaisCache() { materiaisCache = await listarMateriais(); return materiaisCache; }
// envia o PDF mostrando o andamento em `el`; devolve o material ou null
export async function enviarPdf(file, titulo, el, materia = "") {
  if (!podeEditar()) { toast("Seu papel não permite enviar material.", "erro"); return null; }
  el.textContent = "Preparando o envio…";
  try {
    const m = await enviarMaterial(file, titulo, eu.email, (i, n) => {
      const pct = n ? Math.round(i / n * 100) : 0;
      el.innerHTML = `<progress class="barra" max="100" value="${pct}"></progress> Enviando ${esc(file.name)}: ${pct}% (${i} de ${n} partes)`;
    });
    if (materia) { try { await updateDoc(doc(db, "materiais", m.id), { materia }); } catch (e) { /* fica sem matéria; dá para definir na lista */ } }
    el.textContent = `✅ ${m.titulo} enviado (${tamanhoTexto(m.tamanho)}).`;
    await listarMateriaisCache();
    return m;
  } catch (e) { const msg = erroMaterial(e, traduzirErro); el.textContent = "⚠ " + msg; toast(msg, "erro"); return null; }
}
// abre o PDF no mesmo leitor que o aluno usa
export async function verMaterial(id) {
  if (!id) return;
  let leitor = null;
  const m = materiaisCache.find(x => x.id === id);
  await modal({
    titulo: m?.titulo || "Material de consulta", largo: true, ok: "Fechar",
    conteudo: `<div class="leitor-modal"><p class="pequeno">Carregando…</p></div>`,
    aoAbrir: async caixa => {
      const box = caixa.querySelector(".leitor-modal");
      try { const { bytes } = await baixarMaterial(id); leitor = await abrirLeitorPdf(box, bytes); }
      catch (e) { box.innerHTML = `<p class="erro-texto">Não foi possível abrir o PDF. ${esc(traduzirErro(e))}</p>`; }
    }
  });
  leitor?.destruir();
}
// matérias do plano de curso (mantém a que já está gravada, mesmo que tenha outro nome)
function opcoesMateriaPdf(atual = "") {
  const nomes = PLANO_CURSO.unidades.map(u => u.nome).sort((a, b) => a.localeCompare(b, "pt-BR"));
  if (atual && !nomes.includes(atual)) nomes.unshift(atual);
  return `<option value="">— sem matéria —</option>` + nomes.map(n => `<option value="${esc(n)}"${n === atual ? " selected" : ""}>${esc(n)}</option>`).join("");
}
export async function carregarMateriais() {
  const box = $("#listaMateriais");
  try { await listarMateriaisCache(); } catch (e) { box.innerHTML = `<p class="pequeno">Não foi possível listar. ${esc(traduzirErro(e))}</p>`; return; }
  $("#matResumo").textContent = `${pl(materiaisCache.length, "arquivo")} · o aluno lê dentro da tela da prova`;
  const sel = $("#matMateria"), escolhida = sel.value;
  sel.innerHTML = opcoesMateriaPdf(escolhida);
  if (!materiaisCache.length) { box.innerHTML = `<p class="help">Nenhum PDF enviado ainda.</p>`; return; }
  box.innerHTML = `<div class="tabela"><table><tr><th>Material</th><th>Matéria</th><th title="O aluno encontra o PDF em Estudos, fora da prova">Aluno vê em Estudos</th><th>Tamanho</th><th>Enviado</th><th></th></tr>` + materiaisCache.map(m =>
    `<tr><td><b>${esc(m.titulo)}</b><br><span class="pequeno">${esc(m.arquivo || "")}</span></td><td>${podeEditar() ? `<select data-materia="${m.id}" aria-label="Matéria de ${esc(m.titulo)}">${opcoesMateriaPdf(m.materia)}</select>` : esc(m.materia || "—")}</td><td><label class="check me-liberar"><input type="checkbox" data-estudo="${m.id}"${m.estudo ? " checked" : ""}${podeEditar() ? "" : " disabled"} aria-label="Liberar ${esc(m.titulo)} em Estudos"> <span>${m.estudo ? "liberado" : "não"}</span></label></td><td>${tamanhoTexto(m.tamanho)}</td><td class="pequeno">${dataBR(m.criadoEm)}<br>${esc(m.criadoPor || "")}</td>
     <td class="td-acoes"><button class="leve mini" data-vermat="${m.id}" title="Abre o PDF numa aba nova">${ic("eye", { size: 16 })}Ver</button> ${podeEditar() ? menuHTML({ aria: `Mais ações: ${m.titulo}`, itensHTML: itemMenu({ i: "trash", t: "Excluir", perigo: true, attrs: `data-delmat="${m.id}"` }) }) : ""}</td></tr>`).join("") + "</table></div>";
  box.querySelectorAll("[data-materia]").forEach(s => s.onchange = async () => {
    const m = materiaisCache.find(x => x.id === s.dataset.materia);
    try { await updateDoc(doc(db, "materiais", m.id), { materia: s.value }); m.materia = s.value; toast(s.value ? `"${m.titulo}" agora é de ${s.value}.` : `"${m.titulo}" ficou sem matéria.`, "ok"); }
    catch (e) { s.value = m.materia || ""; toast("Não foi possível salvar a matéria. " + erroMaterial(e, traduzirErro), "erro"); }
  });
  box.querySelectorAll("[data-estudo]").forEach(c => c.onchange = async () => {
    const m = materiaisCache.find(x => x.id === c.dataset.estudo), liberar = c.checked;
    try { await updateDoc(doc(db, "materiais", m.id), { estudo: liberar }); m.estudo = liberar; c.nextElementSibling.textContent = liberar ? "liberado" : "não"; toast(liberar ? `Os alunos já veem "${m.titulo}" em Estudos.` : `"${m.titulo}" saiu de Estudos.`, "ok"); }
    catch (e) { c.checked = !liberar; toast("Não foi possível salvar. " + erroMaterial(e, traduzirErro), "erro"); }
  });
  box.querySelectorAll("[data-vermat]").forEach(b => b.onclick = () => abrirMaterialEmAba(b.dataset.vermat, traduzirErro).catch(e => toast(e.message, "erro")));
  box.querySelectorAll("[data-delmat]").forEach(b => b.onclick = async () => {
    const m = materiaisCache.find(x => x.id === b.dataset.delmat);
    const [a, b2] = await Promise.all([   // provas novas (lista de PDFs) e antigas (um PDF só)
      getDocs(query(collection(db, "provas"), where("materiaisConsultaIds", "array-contains", m.id))),
      getDocs(query(collection(db, "provas"), where("materialConsultaArquivoId", "==", m.id)))]);
    const usadas = new Set([...a.docs, ...b2.docs].map(d => d.id)).size;
    if (!(await confirmar(`Excluir o PDF "${m.titulo}"?` + (usadas ? `\n\n${usadas} prova(s) usam este material: os alunos vão ver "Não foi possível carregar o material" neste PDF. Desmarque-o nessas provas antes.` : ""), { titulo: "Excluir material", ok: "Excluir", perigo: true }))) return;
    try { await apagarMaterial(m.id); toast("Material excluído.", "ok"); } catch (e) { toast("Não foi possível excluir. " + erroMaterial(e, traduzirErro), "erro"); }
    carregarMateriais();
  });
}
naCarga(() => {
$("#btnEnviarMaterial").onclick = async () => {
  const file = $("#matArquivo").files[0];
  if (!file) return toast("Escolha o arquivo PDF.", "erro");
  const m = await enviarPdf(file, $("#matTitulo").value, $("#msgMaterial"), $("#matMateria").value);
  if (m) { $("#matArquivo").value = ""; $("#matTitulo").value = ""; carregarMateriais(); }
};
});

export const montarTelaMateriais = () => aoCarregar.forEach(f => f());

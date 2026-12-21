// Painel do professor: provas, bancos (import JSON), resultados/correção, equipe, configuração.
// Aqui ficam o login e o menu; cada tela está no seu arquivo js/admin-*.js (estado compartilhado: admin-nucleo.js).
import { emTeste, trocarArea } from "./area.js";
import { db, auth, entrar, sair, aoMudarLogin, identificar, esc, $, toast, SUPER_ADMIN, traduzirErro, iniciais, textoHorario } from "./common.js?v=20261209a";
import { carregarCriteriosOficiais } from "./plano-ensino.js?v=20261221a";
import { iniciarOrganizacao, carregarOrganizacao } from "./admin-org.js";
import { iniciarDiario, carregarDiario } from "./admin-diario.js";
import { iniciarCriterios, carregarCriterios } from "./admin-criterios.js?v=20261116a";
import { ligarAjuda } from "./ajuda.js";
import { iniciarTutorial } from "./tutorial.js";
import { iniciarRelatorios, carregarRelatorios } from "./admin-relatorios.js";
import { iniciarGamificacao, carregarGamificacao, carregarRetorno } from "./admin-gamificacao.js?v=20261217a";
import { iniciarAcessibilidade, carregarAcessibilidade, prepararNovo as prepararNovoAcess, abrirDepois } from "./admin-acess.js?v=20261217a";
import { iniciarHistorico, carregarHistorico } from "./admin-historico.js";
import { ligarMenuLateral } from "./ui.js";
import { ic } from "./icones.js";
import { iniciarNotas, ligarNotas, carregarNotas } from "./admin-notas.js?v=20261217a";
import { drawer, semestreLongo } from "./ui.js";
import { collection, doc, getDoc, getDocs } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { iniciarMeuMascote, carregarMeuMascote, carregarEstilosMascotes } from "./admin-mascote.js";
import { iniciarItens, carregarAbaItens, carregarItensCustom } from "./admin-itens.js";
import { iniciarProjetos, carregarProjetos } from "./admin-projetos.js";
import { setEu, eu, podeEditar, ehAdmin, ehInclusao, podeCuidar, urlCorretorCfg, setUrlCorretorCfg, horarioCfg, setHorarioCfg, setMinimoTopico, ABAS_INCLUSAO, souDono, acoes } from "./admin-nucleo.js?v=20261221a";
import { carregarSimulacao, garantirConfig } from "./admin-simulacao.js?v=20261221a";
import { questoesCache, questoesDoBanco, setMateriaDaImportacao, corrigirMateriaWeb, desenharBancosProntos, carregarBancos, montarTelaBancos } from "./admin-bancos.js?v=20261221a";
import { turmasCache, listarTurmas, alunosDaTurma, carregarTurmas, montarTelaTurmas } from "./admin-turmas.js?v=20261221a";
import { carregarMateriais, montarTelaMateriais } from "./admin-materiais.js?v=20261221a";
import { listarBancos, recAbertas, carregarProvas, gerarRecuperacao, abrirNovaProva, montarTelaSomativas } from "./admin-somativas.js?v=20261221a";
import { prepararResultados, pararAoVivo, carregarResultados, montarTelaResultados } from "./admin-resultados.js?v=20261221a";
import { montarTelaEntrada } from "./admin-entrada.js?v=20261221a";
import { carregarEquipe, carregarConfig, montarTelaEquipe } from "./admin-equipe.js?v=20261221a";
import { montarTelaPdf } from "./admin-pdf.js?v=20261221a";
import { iaCfg, carregarIA, montarTelaIa } from "./admin-ia.js?v=20261221a";

Object.assign(acoes, { abrirAba, abrirImportarBanco });
// ---------- login ----------
$("#btnEntrar").onclick = async () => { try { await entrar(); } catch (e) { $("#msgLogin").textContent = "Não foi possível entrar. " + traduzirErro(e); } };
$("#btnSair").onclick = () => sair();
$("#btnSairAviso").onclick = () => sair();
aoMudarLogin(async user => {
  if (!user) { setEu(null); $("#btnSair").classList.add("oculto"); $("#avatar").classList.add("oculto"); $("#quem").textContent = ""; $("#quem").removeAttribute("title"); trocar("telaLogin"); return; }
  const id = await identificar(user);
  pintarUsuario(user, id); $("#btnSair").classList.remove("oculto");
  $("#avatar").textContent = iniciais(user.displayName || id.email); $("#avatar").title = user.displayName || id.email; $("#avatar").classList.remove("oculto");
  if (id.tipo === "aluno") { location.replace("index.html"); return; }   // aluno no painel: vai para a página dele
  if (id.tipo !== "equipe") {
    $("#avisoTexto").innerHTML = `<h2>Sem acesso ao painel</h2><p>A conta <b>${esc(id.email)}</b> não está na equipe. Peça ao administrador para cadastrar.</p><p><a href="index.html">Ir para a página do aluno</a></p>`;
    trocar("telaAviso"); return;
  }
  setEu(id);
  await garantirConfig();
  if (podeEditar()) corrigirMateriaWeb({ silencioso: true }).catch(e => console.warn("matéria web", e));   // "Desenvolvimento Web" → "Linguagem de Marcação" no Firestore
  await carregarCriteriosOficiais(db, { collection, getDocs });   // critérios de avaliação: vêm do sistema de autoavaliação
  await carregarIA();
  getDoc(doc(db, "config", "geral")).then(c => { setUrlCorretorCfg(String(c.data()?.urlCorretor || "").trim()); if (Number(c.data()?.minimoPorTopico) > 0) setMinimoTopico(Number(c.data().minimoPorTopico)); if (c.data()?.horario?.inicio) setHorarioCfg(c.data().horario); $("#tHorario").textContent = textoHorario(horarioCfg); }).catch(() => {});
  iniciarAcessibilidade({ eu, podeEditar, souDono, auth, iaCfg: () => iaCfg, urlCorretor: () => urlCorretorCfg,
    alunosDasTurmas: async () => { await listarTurmas().catch(() => {}); return turmasCache.flatMap(t => alunosDaTurma(t).map(a => ({ ...a, turma: t.nome, turmaId: t.id, diasAula: t.diasAula || [] }))); } });
  iniciarDiario({ eu, podeEditar, souDono, horario: () => horarioCfg, auth, iaCfg: () => iaCfg, urlCorretor: () => urlCorretorCfg,
    alunosDasTurmas: async () => { await listarTurmas().catch(() => {}); return turmasCache.flatMap(t => alunosDaTurma(t).map(a => ({ ...a, turma: t.nome, turmaId: t.id, diasAula: t.diasAula || [] }))); } });
  iniciarHistorico({ eu, abrirAluno: email => { abrirDepois(email); abrirAba("acessibilidade"); },
    alunosDasTurmas: async () => { await listarTurmas().catch(() => {}); return turmasCache.flatMap(t => alunosDaTurma(t).map(a => ({ ...a, turma: t.nome, turmaId: t.id }))); } });
  iniciarRelatorios({ listarTurmas, listarBancos });
  iniciarCriterios({ eu });
  iniciarNotas({ eu, podeEditar, listarTurmas, alunosDaTurma, listarBancos, gerarRecuperacao }); ligarNotas();
  iniciarMeuMascote({ eu, ehAdmin, podeEditar }); iniciarItens({ eu, podeEditar }); iniciarProjetos({ eu, podeEditar, listarTurmas, alunosDaTurma }); carregarItensCustom().then(() => carregarEstilosMascotes()).catch(() => {});
  iniciarGamificacao({ eu, ehAdmin, podeEditar, auth, iaCfg: () => iaCfg, urlCorretor: () => urlCorretorCfg });
  iniciarOrganizacao({ eu, podeEditar, ehAdmin, auth, iaCfg: () => iaCfg, urlCorretor: () => urlCorretorCfg,
    listarTurmas, alunosDaTurma, listarBancos, questoesDoBanco, questoesDoBancoCache: id => questoesCache[id],
    invalidarBanco: id => { delete questoesCache[id]; }, novaProva: abrirNovaProva,
    abrirResultados: async id => { abrirAba("resultados"); $("#rTurma").value = ""; await prepararResultados(); $("#rProva").value = id; carregarResultados(); } });
  trocar("telaPainel");
  document.querySelectorAll("[data-aba]").forEach(b => {
    b.onclick = () => abrirAba(b.dataset.aba);
    b.classList.toggle("oculto", (ehInclusao() && !ABAS_INCLUSAO.includes(b.dataset.aba)) || (["diario", "historico"].includes(b.dataset.aba) && !podeCuidar()) || (b.dataset.aba === "gamificacao" && !ehAdmin()) || (b.dataset.aba === "notas" && !podeEditar()) || (["retorno", "relatorios"].includes(b.dataset.aba) && !podeEditar()));
  });
  if (emTeste) {   // dentro da área só ficam as telas que trabalham com os dados de teste
    document.querySelectorAll("[data-aba]").forEach(b => { if (ABAS_FORA_DO_TESTE.includes(b.dataset.aba)) b.classList.add("oculto"); });
    $(".painel-coluna").insertAdjacentHTML("afterbegin", `<div class="faixa-area-teste" role="status"><span>🧪 <b>Área de testes</b>: tudo aqui é fictício. Os dados reais estão fora desta área.</span><button type="button" class="leve mini" id="btnSairTeste">Voltar aos dados reais</button></div>`);
    $("#btnSairTeste").onclick = () => trocarArea(false);
  }
  ligarMenuLateral($(".menu-lateral"));
  document.body.classList.toggle("papel-inclusao", ehInclusao());
  abrirAba(ehInclusao() ? "resultados" : "provas");
  if (ehInclusao()) toast("📔 O diário agora fica no sistema de aulas (aulassenai.netlify.app). Aqui você faz o relatório de cada somativa em Resultados.", "ok");
});
// cabeçalho: primeiro nome na pílula; e-mail completo e papel no menu do usuário
const ROTULO_PAPEL = { admin: "Administrador", professor: "Professor", auxiliar: "Auxiliar", inclusao: "Auxiliar de inclusão" };
function pintarUsuario(user, id) {
  const nome = (user.displayName || id.email.split("@")[0]).trim().split(/[\s._-]+/)[0];
  $("#quem").textContent = nome.charAt(0).toUpperCase() + nome.slice(1); $("#quem").title = id.email;
  $("#usuarioEmail").textContent = id.email;
  $("#usuarioPapel").textContent = id.email === SUPER_ADMIN.toLowerCase() ? "Administrador principal" : (ROTULO_PAPEL[id.papel] || id.papel || "");
}
function trocar(id) { ["telaLogin", "telaPainel", "telaAviso"].forEach(t => $("#" + t).classList.toggle("oculto", t !== id)); }
let abaAtual = "provas";
const ABAS_FORA_DO_TESTE = ["organizacao", "retorno", "gamificacao", "meumascote", "itens", "equipe", "config"];
// cada aba declara o título, o ícone do menu e a ação primária do cabeçalho (o botão já existe em admin.html, com o mesmo id; a ajuda vem de ajuda.js)
const ABAS = {
  organizacao: { titulo: "Organização", icone: "org", primaria: { id: "orgNovo", rotulo: "Matéria / plano de ensino", icone: "plus" } },
  provas: { titulo: "Somativas", icone: "provas", primaria: { id: "btnNovaProva", rotulo: "Criar nova somativa", icone: "plus" } },
  bancos: { titulo: "Bancos de questões", icone: "bancos", primaria: { id: "btnImportarTopo", rotulo: "Importar banco", icone: "download" } },
  turmas: { titulo: "Turmas", icone: "turmas", primaria: { id: "btnNovaTurma", rotulo: "Atualizar do Planejamento", icone: "refresh" } },
  projetos: { titulo: "Projetos", icone: "org", primaria: { id: "btnNovoProjeto", rotulo: "Novo projeto", icone: "plus" } },
  resultados: { titulo: "Resultados", icone: "resultados" },
  notas: { titulo: "Notas", icone: "notas" },
  relatorios: { titulo: "Relatórios", icone: "relatorios" },
  diario: { titulo: "Diário", icone: "diario" },
  acessibilidade: { titulo: "Acessibilidade", icone: "acess", primaria: { id: "btnAcessNovo", rotulo: "Marcar acessibilidade", icone: "plus" } },
  historico: { titulo: "Somativas adaptadas", icone: "adapt" },
  retorno: { titulo: "Erros e sugestões", icone: "retorno" },
  gamificacao: { titulo: "Gamificação", icone: "gami" },
  meumascote: { titulo: "Meu mascote", icone: "mascote" },
  itens: { titulo: "Itens e estampas", icone: "itens", primaria: { id: "btnNovoItem", rotulo: "Novo item", icone: "plus" } },
  simulacao: { titulo: "Área de testes", icone: "simulacao" },
  equipe: { titulo: "Equipe", icone: "equipe", primaria: { id: "btnNovoMembro", rotulo: "Novo membro", icone: "plus" } },
  config: { titulo: "Configuração", icone: "config" }
};
document.querySelectorAll(".menu-lateral [data-aba]").forEach(b => b.insertAdjacentHTML("afterbegin", ic(ABAS[b.dataset.aba].icone)));
Object.values(ABAS).forEach(({ primaria: p }) => { if (!p) return; const b = $("#" + p.id); b.innerHTML = ic(p.icone, { size: 16 }) + `<span class="bt-texto">${esc(p.rotulo)}</span>`; b.setAttribute("aria-label", p.rotulo); b.title = p.rotulo; });
document.querySelectorAll("[data-ic]").forEach(e => { e.innerHTML = ic(e.dataset.ic, { size: Number(e.dataset.icSize) || 18 }); });
document.querySelectorAll("[data-salvar-config]").forEach(b => { b.onclick = () => $("#btnSalvarConfig").click(); });
document.querySelectorAll("[data-ir-aba]").forEach(b => { b.onclick = () => abrirAba(b.dataset.irAba); });
$("#btnAjuda").innerHTML = ic("info", { size: 16 }); $("#usuarioChev").innerHTML = ic("chev", { size: 16 });
// a importação de banco abre num drawer: #bancoImportar é movido para lá e volta ao fechar (ids e eventos continuam os mesmos)
let drawerImportar = null;
function abrirImportarBanco({ semestre = "", materia = "" } = {}) {
  if (!podeEditar()) return toast("Seu papel não permite importar.", "erro");
  if (drawerImportar) return;
  if (semestre) $("#bSemestre").value = semestre;
  $("#bMateria").value = materia;   // sempre repõe: matéria que sobrava da vez anterior mandava o banco para o lugar errado
  setMateriaDaImportacao(materia); desenharBancosProntos();
  $("#msgBanco").textContent = "";
  drawerImportar = drawer({ titulo: "Importar banco de questões", corpo: $("#bancoImportar"), largo: true, aoFechar: () => { drawerImportar = null; setMateriaDaImportacao(""); $("#bMateria").value = ""; $("#bancoImportar").classList.add("oculto"); },
    acoes: [{ t: "Importar", onClick: async () => (await $("#btnImportarBanco").onclick()) === true },
            { t: "Validar", classe: "leve", onClick: () => { $("#btnValidarBanco").click(); return false; } }] });
}
$("#btnImportarTopo").onclick = () => abrirImportarBanco();
$("#btnAbrirMaterial").onclick = () => { $("#cardMateriais").open = true; $("#matTitulo").focus({ preventScroll: true }); };
// Bancos de questões: duas sub-abas (Questões | PDFs de consulta)
function subAbaBancos(qual) {
  document.querySelectorAll("[data-sub-bancos]").forEach(b => { const sim = b.dataset.subBancos === qual; b.classList.toggle("leve", !sim); b.setAttribute("aria-selected", sim); });
  $("#bancosQuestoes").classList.toggle("oculto", qual !== "questoes");
  $("#cardMateriais").classList.toggle("oculto", qual !== "pdfs");
  if (qual === "pdfs") $("#cardMateriais").open = true;
}
document.querySelectorAll("[data-sub-bancos]").forEach(b => { b.onclick = () => subAbaBancos(b.dataset.subBancos); });
function pintarTopo(a) {
  $("#topoTitulo").textContent = ABAS[a].titulo;
  // a ação principal só aparece para quem pode usá-la (as regras do Firestore continuam sendo a proteção de verdade)
  document.querySelectorAll("[data-topo]").forEach(s => { s.hidden = s.dataset.topo !== a || !(a === "equipe" ? ehAdmin() : podeEditar()); });
}
function abrirAba(a) {
  window.scrollTo({ top: 0, behavior: "instant" });   // toda aba começa no topo
  abaAtual = a; pintarTopo(a); ligarAjuda(() => abaAtual); ligarBotaoTutorial();
  recAbertas.clear();   // as recuperações abertas em Somativas voltam recolhidas
  if (a !== "resultados" && $("#rAoVivo").checked) { $("#rAoVivo").checked = false; pararAoVivo(); }   // sair da aba desliga o ao vivo
  document.querySelectorAll("[data-aba]").forEach(b => { const ativa = b.dataset.aba === a; b.classList.toggle("ativa", ativa); if (ativa) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); if (ativa && matchMedia("(max-width:900px)").matches) b.scrollIntoView({ inline: "center", block: "nearest" }); });
  ["organizacao", "diario", "historico", "retorno", "relatorios", "gamificacao", "provas", "bancos", "turmas", "resultados", "notas", "acessibilidade", "equipe", "config", "simulacao", "meumascote", "itens", "projetos"].forEach(x => $("#aba-" + x).classList.toggle("oculto", x !== a));
  return ({ organizacao: () => { carregarCriterios(); return carregarOrganizacao(); }, diario: carregarDiario, historico: carregarHistorico, retorno: carregarRetorno, relatorios: carregarRelatorios, notas: carregarNotas, gamificacao: carregarGamificacao, provas: carregarProvas, bancos: () => { carregarBancos(); carregarMateriais(); }, turmas: carregarTurmas, resultados: prepararResultados,
     acessibilidade: () => { carregarAcessibilidade(); if (podeEditar()) prepararNovoAcess(); }, equipe: carregarEquipe, config: carregarConfig, simulacao: carregarSimulacao, meumascote: carregarMeuMascote, itens: carregarAbaItens, projetos: carregarProjetos })[a]();
}


// liga as telas, na mesma ordem de quando era um arquivo só
montarTelaBancos();
montarTelaTurmas();
montarTelaMateriais();
montarTelaSomativas();
montarTelaResultados();
montarTelaEntrada();
montarTelaEquipe();
montarTelaPdf();
montarTelaIa();

// botão "Tutorial" do cabeçalho: passo a passo da tela aberta, apontando para os elementos
function ligarBotaoTutorial() {
  const b = document.getElementById("btnTutorial"); if (b) b.onclick = () => iniciarTutorial(abaAtual);
  const m = document.getElementById("btnManual"); if (m) m.onclick = () => window.open("manual.html#" + abaAtual, "_blank", "noopener");   // abre já na seção da tela atual
}

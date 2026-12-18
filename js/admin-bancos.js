// Painel do professor: temas e contagem de questões; bancos de questões. (Separado do admin.js.)
import { lerArea } from "./area.js";
import { db, esc, $, toast, letra, limparTema, confirmar, modal, traduzirErro, temaDe, ordenarTemas, bancosDaProva, temasDoBanco, semestreDe, rotuloSemestre, semestreVizinho, materiaCorrigida, chaveTexto } from "./common.js?v=20261209a";
import { tamanhoTexto } from "./material.js";
import { PLANO_CURSO, unidadeDaMateria } from "./plano-curso.js?v=20261113a";
import { proporCapacidades, capsDoTema } from "./temas-capacidades.js?v=20261126a";
import { listarPlanos, listarCursos, materiasSugeridas, editarTopicosBanco, editarCriteriosBanco, topicosDaMateria } from "./admin-org.js";
import { ic } from "./icones.js";
import { validarQuestaoDiagrama } from "../servidor/diagrama-correcao.js?v=20261218i";
import { drawer, atualizarFiltros, menuHTML, itemMenu, vazio, pl, seta } from "./ui.js";
import { collection, doc, getDoc, getDocs, updateDoc, query, where, writeBatch, serverTimestamp, increment, deleteField } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { eu, podeEditar, ehAdmin, minimoTopico, contaNoMinimo, abrirImportarBanco } from "./admin-nucleo.js?v=20261218i";
import { materiaisCache, listarMateriaisCache } from "./admin-materiais.js?v=20261218i";
import { bancosCache, bancosDuplicados, listarBancos, ordemNatural, provasCache, setProvasCache, carregarProvas, semAcento } from "./admin-somativas.js?v=20261218i";

// o que roda na carga da tela fica guardado e o admin.js executa depois que todos os arquivos existem
const aoCarregar = [];
function naCarga(f) { aoCarregar.push(f); }

// ============================================================ TEMAS
export const questoesCache = {};   // bancoId -> [questões públicas]
// Cópia das questões guardada neste navegador (IndexedDB): recarregar o painel não gasta a cota gratuita de leituras.
// Vale enquanto o banco não mudar (campo "rev", somado a cada alteração de questão). Sem IndexedDB, lê do servidor.
let idbQuestoes = null;
const abrirIdb = () => idbQuestoes ||= new Promise(ok => {
  try { const r = indexedDB.open("painelQuestoes", 1); r.onupgradeneeded = () => r.result.createObjectStore("bancos"); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); }
  catch (e) { ok(null); }
});
async function idb(modo, fazer) {
  const base = await abrirIdb(); if (!base) return null;
  return new Promise(ok => { try { const r = fazer(base.transaction("bancos", modo).objectStore("bancos")); r.onsuccess = () => ok(r.result ?? null); r.onerror = () => ok(null); } catch (e) { ok(null); } });
}
export async function questoesDoBanco(bancoId, recarregar = false) {
  if (!questoesCache[bancoId] || recarregar) {
    const b = [...bancosCache, ...bancosDuplicados].find(x => x.id === bancoId);
    const versao = b ? `${b.rev || 0}|${b.nQuestoes}|${b.criadoEm?.seconds || 0}` : null;
    const salvo = versao && !recarregar ? await idb("readonly", s => s.get(bancoId)) : null;
    if (salvo?.versao === versao) questoesCache[bancoId] = salvo.questoes;
    else {
      const s = await getDocs(collection(db, "bancos", bancoId, "questoes"));
      questoesCache[bancoId] = s.docs.map(d => ({ id: d.id, ...d.data() }));
      if (versao && questoesCache[bancoId].length) await idb("readwrite", st => st.put({ versao, questoes: questoesCache[bancoId] }, bancoId));
    }
  }
  return questoesCache[bancoId];
}
// somar no "rev" do banco avisa os outros navegadores de que as questões mudaram
const bancoMudou = (lote, ids) => [...new Set(ids)].forEach(id => lote.update(doc(db, "bancos", id), { rev: increment(1) }));
// { tema: { alternativa: n, dissertativa: n } }, temas em ordem alfabética
export function contarPorTema(questoes) {
  const c = {};
  for (const tema of ordenarTemas(questoes.map(temaDe))) c[tema] = { alternativa: 0, dissertativa: 0, sql: 0, web: 0, diagrama: 0 };
  questoes.filter(q => q.revisao !== "pendente").forEach(q => { const k = ["dissertativa", "sql", "web", "diagrama"].includes(q.tipo) ? q.tipo : "alternativa"; c[temaDe(q)][k]++; });
  return c;
}
export const textoContagem = n => `${n.alternativa} alternativa, ${n.dissertativa} dissertativa${n.sql ? `, ${n.sql} SQL (Bancada)` : ""}${n.web ? `, ${n.web} Web (Bancada)` : ""}${n.diagrama ? `, ${n.diagrama} diagrama${n.diagrama > 1 ? "s" : ""}` : ""}`;
// checkboxes de tema (todos marcados); onMudar é chamado a cada alteração
function desenharChecksTemas(box, contagem, onMudar) {
  const temas = Object.keys(contagem);
  box.innerHTML = (temas.length > 1 ? `<div class="acoes-temas"><button type="button" class="leve mini" data-todos="1">Marcar todos</button><button type="button" class="leve mini" data-todos="0">Desmarcar todos</button></div>` : "") +
    temas.map(t => `<label class="check"><input type="checkbox" value="${esc(t)}" checked><span><b>${esc(t)}</b> <span class="pequeno">— ${textoContagem(contagem[t])}</span></span></label>`).join("");
  box.querySelectorAll("input[type=checkbox]").forEach(c => c.onchange = onMudar);
  box.querySelectorAll("[data-todos]").forEach(b => b.onclick = () => { box.querySelectorAll("input[type=checkbox]").forEach(c => c.checked = b.dataset.todos === "1"); onMudar(); });
}
const temasMarcados = box => [...box.querySelectorAll("input[type=checkbox]:checked")].map(c => c.value);

// ============================================================ BANCOS
naCarga(() => {
$("#arqBanco").onchange = e => { const f = e.target.files[0]; if (f) f.text().then(t => $("#txtBanco").value = t); };
});
// Erro de sintaxe do JSON com linha, coluna e o trecho (Chrome/Edge dão "position N"; Firefox dá "line L column C")
function erroSintaxeJSON(txt, e) {
  let linha = null, coluna = null;
  const pos = /position (\d+)/.exec(e.message), lc = /line (\d+) column (\d+)/.exec(e.message);
  if (lc) { linha = Number(lc[1]); coluna = Number(lc[2]); }
  else if (pos) { const antes = txt.slice(0, Number(pos[1])).split("\n"); linha = antes.length; coluna = antes[antes.length - 1].length + 1; }
  if (!linha) return `JSON com erro de sintaxe: ${e.message}. Confira vírgulas, aspas e chaves.`;
  const trecho = (txt.split("\n")[linha - 1] || "").trim().slice(0, 80);
  return `JSON com erro de sintaxe na linha ${linha}, coluna ${coluna}${trecho ? ` (perto de: ${trecho})` : ""}. Confira vírgulas, aspas e chaves nesse ponto ou logo antes.`;
}
function validarBanco(txt) {
  let b; try { b = JSON.parse(txt); } catch (e) { throw new Error(erroSintaxeJSON(txt, e)); }
  if (!b.nome) throw new Error("Falta o campo nome.");
  if (!Array.isArray(b.questoes) || !b.questoes.length) throw new Error("Falta a lista questoes.");
  b.questoes.forEach((q, i) => {
    const n = i + 1;
    if (!["alternativa", "dissertativa", "sql", "web", "diagrama"].includes(q.tipo)) throw new Error(`Questão ${n}: tipo deve ser alternativa, dissertativa, sql, web ou diagrama.`);
    if (!q.enunciado) throw new Error(`Questão ${n}: falta o enunciado.`);
    if (q.tema !== undefined && q.tema !== null && typeof q.tema !== "string") throw new Error(`Questão ${n}: "tema" deve ser um texto (ex.: "DML - UPDATE").`);
    if (typeof q.tema === "string") q.tema = limparTema(q.tema);   // o tema é o assunto: "MS4 - DDL" vira "DDL"
    if (q.tipo === "alternativa") {
      if (!Array.isArray(q.alternativas) || q.alternativas.length < 2) throw new Error(`Questão ${n}: precisa de pelo menos 2 alternativas.`);
      if (!Number.isInteger(q.correta) || q.correta < 0 || q.correta >= q.alternativas.length) throw new Error(`Questão ${n}: "correta" deve ser o índice da alternativa certa (0 = primeira).`);
    } else if (q.tipo === "diagrama") {
      const e = validarQuestaoDiagrama(q); if (e) throw new Error(`Questão ${n} (diagrama): ${e}`);
    } else if (q.tipo === "web") {
      if (!Array.isArray(q.etapas) || !q.etapas.length || !q.gabarito) throw new Error(`Questão ${n} (web): precisa de etapas e de gabarito.`);
    } else if (q.tipo === "sql") {
      if (!q.banco?.setup || !Array.isArray(q.tarefas) || !q.tarefas.length) throw new Error(`Questão ${n} (sql): precisa de banco.setup e de tarefas.`);
      q.tarefas.forEach((t, k) => { if (!t.id || !t.texto) throw new Error(`Questão ${n} (sql), tarefa ${k + 1}: precisa de id e texto.`); if (!q.gabarito?.tarefas?.[t.id]?.sql) throw new Error(`Questão ${n} (sql): falta o gabarito da tarefa ${t.id}.`); });
    } else {
      if (!(q.respostasAceitas?.length) && !(q.palavrasChave?.length) && q.correcaoManual !== true) throw new Error(`Questão ${n}: dissertativa precisa de respostasAceitas ou palavrasChave (ou "correcaoManual": true).`);
    }
  });
  return b;
}
naCarga(() => {
$("#btnValidarBanco").onclick = () => {
  try {
    const b = validarBanco($("#txtBanco").value), c = contarPorTema(b.questoes);
    $("#msgBanco").innerHTML = `✅ OK: <b>${esc(b.nome)}</b>, ${b.questoes.length} questões (${b.questoes.filter(q => q.tipo === "alternativa").length} de alternativa, ${b.questoes.filter(q => q.tipo === "dissertativa").length} dissertativas).` +
      `<ul class="temas-banco">${Object.entries(c).map(([t, n]) => `<li><b>${esc(t)}</b>: ${textoContagem(n)}</li>`).join("")}</ul>`;
  }
  catch (e) { $("#msgBanco").innerHTML = `❌ ${esc(e.message)}`; }
};
$("#btnImportarBanco").onclick = () => importarBanco($("#txtBanco").value);
});
// pronto = { materia, campos } quando vem dos Bancos prontos; emLote = sem perguntas nem recarga a cada banco
async function importarBanco(texto, { pronto = null, emLote = false } = {}) {
  if (!podeEditar()) return toast("Seu papel não permite importar.", "erro");
  let b; try { b = validarBanco(texto); } catch (e) { $("#msgBanco").innerHTML = `❌ ${esc(e.message)}`; return false; }
  // banco pronto: a matéria é a dele; JSON próprio: não entra numa matéria diferente da que está escrita nele
  const campo = pronto ? "" : $("#bMateria").value.trim();
  if (campo && b.materia && chaveTexto(materiaCorrigida(b.materia)) !== chaveTexto(materiaCorrigida(campo))) {
    const msg = `Este banco é de "${b.materia}" e não pode entrar em "${campo}". Exclua o campo Matéria para importar em "${b.materia}".`;
    $("#msgBanco").innerHTML = `❌ ${esc(msg)}`; toast(msg, "erro"); return false;
  }
  const materiaFinal = pronto?.materia || campo || b.materia || "";
  const igual = bancosCache.find(x => chaveTexto(x.nome) === chaveTexto(b.nome) && Number(x.nQuestoes) === b.questoes.length);
  // em lote, banco que já está lá (mesmo nome e tamanho) só é marcado como o pronto: nada de cópia
  if (igual && emLote) { await updateDoc(doc(db, "bancos", igual.id), pronto.campos); return true; }
  if (igual && !(await confirmar(`Já existe um banco "${igual.nome}" com ${pl(b.questoes.length, "questão", "questões")}. Importar outro igual?`, { titulo: "Banco já importado", ok: "Importar mesmo assim", cancelar: "Não importar", perigo: true }))) return false;
  if (!emLote && !(await confirmar(`Importar o banco "${b.nome}" com ${pl(b.questoes.length, "questão", "questões")}?`, { titulo: "Importar banco", ok: "Importar" }))) return false;
  const temas = ordenarTemas(b.questoes.map(temaDe));
  // questões SQL: roda o gabarito na Bancada (no navegador) e guarda a "impressão" do resultado de cada tarefa;
  // o servidor só compara (resultado igual = certa, sem gastar IA)
  const gabSql = {};
  const gabWebI = {};
  if (b.questoes.some(q => q.tipo === "web")) {
    $("#msgBanco").textContent = "Montando os gabaritos dos projetos web…";
    const { calcularGabaritoWeb } = await import("./bancada-web.js?v=20261125a");
    for (const [i, q] of b.questoes.entries()) if (q.tipo === "web") {
      const { gabarito, ...pub } = q;
      try { gabWebI[i] = await calcularGabaritoWeb(pub, gabarito); }
      catch (e) { $("#msgBanco").innerHTML = `❌ Questão ${i + 1}: ${esc(e.message)}`; return false; }
    }
  }
  if (b.questoes.some(q => q.tipo === "sql")) {
    $("#msgBanco").textContent = "Rodando os gabaritos das questões SQL…";
    const { calcularGabarito } = await import("./workbench.js?v=20261127b");
    for (const [i, q] of b.questoes.entries()) if (q.tipo === "sql") {
      try { gabSql[i] = await calcularGabarito(q, q.gabarito); }
      catch (e) { $("#msgBanco").innerHTML = `❌ Questão ${i + 1}: ${esc(e.message)}`; return false; }
    }
  }
  const ref = doc(collection(db, "bancos"));
  const lote = writeBatch(db);   // banco e questões juntos: ou entra tudo, ou nada
  lote.set(ref, { nome: b.nome, materia: materiaFinal, semestre: $("#bSemestre").value || semestreDe(),
    nQuestoes: b.questoes.length, temas, criadoEm: serverTimestamp(), criadoPor: eu.email, ...(pronto?.campos || {}) });
  b.questoes.forEach((q, i) => {
    const qid = `${ref.id}_q${String(i + 1).padStart(3, "0")}`;
    const pub = { ordem: i + 1, tipo: q.tipo, enunciado: q.enunciado, peso: Number(q.peso || 1), tema: temaDe(q) };
    if (q.revisao === "pendente" || b.revisao === "pendente") pub.revisao = "pendente";   // escrita pela IA: só entra em prova real depois de aprovada
    if (q.capacidade) pub.capacidade = String(q.capacidade);
    if (["facil", "media", "dificil"].includes(q.dificuldade)) pub.dificuldade = q.dificuldade;   // sorteio balanceado por dificuldade
    if (q.grupo) pub.grupo = String(q.grupo).slice(0, 80);   // variações da mesma pergunta: nunca duas na mesma prova
    if (q.tipo === "alternativa") pub.alternativas = q.alternativas;
    if (q.tipo === "diagrama") { pub.diagrama = q.diagrama; if (q.conversao === false) pub.conversao = false; if (q.inicial) pub.inicial = typeof q.inicial === "string" ? q.inicial : JSON.stringify(q.inicial); }
    if (q.tipo === "web") { const { gabarito, tipo, enunciado, peso, tema, ...resto } = q; Object.assign(pub, resto); }
    if (q.tipo === "sql") { pub.banco = { nome: String(q.banco.nome || "banco"), setup: q.banco.setup }; pub.tarefas = q.tarefas.map(t => ({ id: t.id, texto: t.texto, tipo: t.tipo === "alteracao" ? "alteracao" : "consulta", ...(t.verificacao ? { verificacao: t.verificacao } : {}), ...(t.cat ? { cat: String(t.cat) } : {}) })); }
    lote.set(doc(db, "bancos", ref.id, "questoes", qid), pub);
    const gab = { explicacao: q.explicacao || "" };
    if (q.dica) gab.dica = String(q.dica).slice(0, 400);   // dica pronta (opcional): sem ela, o servidor pede uma à IA
    if (q.tipo === "alternativa") gab.correta = q.correta; else if (q.tipo === "sql") gab.tarefas = gabSql[i].tarefas; else if (q.tipo === "web") gab.web = JSON.stringify(gabWebI[i]); else if (q.tipo === "diagrama") { gab.diagrama = typeof q.gabarito === "string" ? q.gabarito : JSON.stringify(q.gabarito); gab.criterios = String(q.criterios || "").slice(0, 3000); } else { gab.respostasAceitas = q.respostasAceitas || []; gab.palavrasChave = q.palavrasChave || []; }
    lote.set(doc(db, "bancos", ref.id, "gabaritos", qid), gab);
  });
  await lote.commit();
  ultimoBancoImportado = ref;
  if (emLote) return true;
  $("#msgBanco").textContent = ""; toast(`Banco ${b.nome} importado com ${pl(b.questoes.length, "questão", "questões")} em ${pl(temas.length, "tema")}.`, "ok"); $("#txtBanco").value = "";
  carregarBancos();
  return true;
}
// ============================================================ BANCOS PRONTOS (vêm no site, importados com um clique)
// Cada um traz somativas de exemplo já preenchidas (fechadas e sem turma: escolha a turma em Editar e libere).
let ultimoBancoImportado = null;
export let materiaDaImportacao = "";   // drawer aberto por "Banco nesta matéria": só aparecem os prontos dela
// Banco de Dados: 150 questões por tema (27/11), a revisar. Cada arquivo = um tema; a lista cresce conforme os temas ficam prontos.
const BANCOS_BD_150 = [
  ["bd_01_sgbd_tipos", "SGBD, modelo relacional e tipos de dados"],
  ["bd_02_mer_der", "Modelagem: MER e DER (conceitual e lógico)"],
  ["bd_03_normalizacao", "Normalização e dicionário de dados"],
  ["bd_04_ddl_database", "DDL — CREATE, USE e DROP DATABASE"],
  ["bd_05_create_table", "DDL — CREATE TABLE e restrições"],
  ["bd_06_alter_indices_drop", "DDL — ALTER TABLE, índices e DROP"],
  ["bd_07_dcl", "DCL — usuários e permissões (GRANT e REVOKE)"],
  ["bd_08_insert", "DML — INSERT"],
  ["bd_09_update", "DML — UPDATE"],
  ["bd_10_delete", "DML — DELETE"],
  ["bd_11_select", "Consultas: SELECT, WHERE e ORDER BY"],
  ["bd_12_funcoes", "Funções nativas (data, matemáticas e texto)"],
  ["bd_13_group_by", "Agrupamento (GROUP BY e HAVING)"],
  ["bd_14_join", "Consultas com JOIN e UNION"],
  ["bd_15_subconsultas", "Subconsultas"],
  ["bd_16_transacoes", "Transações (TCL: COMMIT, ROLLBACK e SAVEPOINT)"],
  ["bd_17_view_proc_trigger", "VIEW, procedures, functions, triggers e eventos"],
  ["bd_18_backup", "Importação, exportação e backup"]
].map(([arq, tema]) => ({ arquivo: `bancos/gerados/bd/${arq}.json`, icone: "🗃", titulo: `Banco de Dados — ${tema} (150 questões)`,
  desc: "105 alternativas + 45 dissertativas (sem pedir comando), dificuldade balanceada. Todas \"a revisar\": só caem na Área de testes até você aprovar.", provas: [] }));
// Linguagem de Marcação: 150 questões por tema (27/11), a revisar
const BANCOS_MARC_150 = [
  ["marc_01_linguagens", "Linguagens de marcação"],
  ["marc_02_www", "World Wide Web (WWW)"],
  ["marc_03_leiautes", "Leiautes de tela"],
  ["marc_04_html_estrutura", "HTML: estrutura, semântica e validação"],
  ["marc_05_html_textos_links", "HTML: textos, cores, imagens e links"],
  ["marc_06_html_listas_tabelas", "HTML: listas e tabelas"],
  ["marc_07_html_formularios", "HTML: formulários"],
  ["marc_08_css_seletores", "CSS: seletores, formatação e validação"],
  ["marc_09_css_box_model", "CSS: box model e diagramação"],
  ["marc_10_css_efeitos", "CSS: menus, pseudoclasses, efeitos e imagens"]
].map(([arq, tema]) => ({ arquivo: `bancos/gerados/marc/${arq}.json`, icone: "🏷", titulo: `Linguagem de Marcação — ${tema} (150 questões)`,
  desc: "105 alternativas + 45 dissertativas (sem pedir código), dificuldade balanceada. Todas \"a revisar\": só caem na Área de testes até você aprovar.", provas: [] }));
// Demais matérias do plano: 150 questões por tema (27/11), a revisar. TEMAS_150 = [[unidade, arquivo, tema], …];
// o arquivo fica em bancos/gerados/<unidade>/<arquivo>.json
const MATERIAS_150 = { back: ["Programação Back-End", "⚙"], proj: ["Projetos de Software", "📋"], lpa: ["Lógica de Programação e Algoritmos", "🧮"],
  req: ["Levantamento de Requisitos", "🗂"], redes: ["Arquitetura de Redes com IoT", "🌐"], so: ["Sistemas Operacionais", "💻"], front: ["Programação Front-End", "🎨"],
  mobile: ["Programação para Dispositivos Móveis", "📱"], iot: ["Internet das Coisas", "📡"], teste: ["Teste de Software", "🧪"] };
const TEMAS_150 = [   // [unidade, arquivo, tema]
  ["back", "back_09_publicacao", "Publicação da aplicação"],
  ["back", "back_02_web_services", "Web Services: REST, JSON e XML"],
  ["back", "back_01_ambiente", "Ambiente de desenvolvimento web"],
  ["back", "back_03_http", "Protocolo HTTP"],
  ["back", "back_04_poo", "Programação orientada a objetos"],
  ["back", "back_05_documentacao", "Documentação: diagrama de classes e API"],
  ["back", "back_08_persistencia", "Persistência de dados"],
  ["back", "back_06_mvc_patterns", "Padrão MVC e design patterns"],
  ["back", "back_07_frameworks", "Frameworks"],
  ["proj", "proj_04_apresentacao", "Apresentação do projeto"],
  ["lpa", "lpa_03_logica_programacao", "Lógica de programação"],
  ["req", "req_02_tecnicas", "Técnicas de levantamento de requisitos"],
  ["req", "req_01_requisitos", "Requisitos e seus tipos"],
  ["lpa", "lpa_04_ambiente", "Ambiente de desenvolvimento"],
  ["proj", "proj_02_metodologias", "Metodologias de desenvolvimento"],
  ["req", "req_06_kanban", "Metodologia Kanban"],
  ["req", "req_04_documentacao", "Documentação de requisitos"],
  ["lpa", "lpa_01_logica_algoritmos", "Lógica e algoritmos"],
  ["lpa", "lpa_07_versionamento_nuvem", "Versionamento em nuvem"],
  ["lpa", "lpa_02_linguagem", "Linguagem de programação"],
  ["proj", "proj_01_qualidade", "Qualidade de software"],
  ["lpa", "lpa_05_arquivos", "Manipulação de arquivos"],
  ["req", "req_07_design_thinking", "Design Thinking"],
  ["req", "req_05_scrum", "Metodologia Scrum"],
  ["proj", "proj_03_gerenciamento", "Gerenciamento de projeto"],
  ["lpa", "lpa_06_git", "Git — controle de versões"],
  ["req", "req_03_gerenciamento", "Gerenciamento de requisitos"],
  ["redes", "redes_01_arquitetura", "Arquitetura de redes"],
  ["redes", "redes_05_servicos", "Serviços de rede"],
  ["redes", "redes_02_protocolos", "Modelos e protocolos de rede"],
  ["redes", "redes_04_hardware_iot", "Arquitetura de hardware IoT"],
  ["redes", "redes_03_equipamentos", "Equipamentos de rede"],
  ["so", "so_02_linux", "SO de código aberto (Linux)"],
  ["front", "front_03_frameworks", "Frameworks"],
  ["so", "so_06_seguranca", "Segurança cibernética"],
  ["front", "front_05_web_apps", "Web Apps"],
  ["so", "so_07_psi", "Política de Segurança da Informação (PSI)"],
  ["front", "front_01_javascript", "JavaScript"],
  ["front", "front_02_responsivo", "Design responsivo"],
  ["so", "so_05_vpn", "VPN (Redes Virtuais Privadas)"],
  ["front", "front_04_acessibilidade", "Acessibilidade"],
  ["so", "so_01_windows", "SO de código fechado (Windows)"],
  ["front", "front_07_ui", "UI design — interface do usuário"],
  ["so", "so_08_legislacao", "Legislação (Marco Civil e LGPD)"],
  ["front", "front_06_ux", "UX design — experiência do usuário"],
  ["so", "so_04_firewall", "Firewall nativo do SO"],
  ["teste", "teste_02_planejamento", "Planejamento de testes"],
  ["so", "so_03_pastas_rede", "Unidades e pastas em rede"],
  ["mobile", "mobile_05_persistencia", "Persistência de dados"],
  ["teste", "teste_01_testes", "Testes"],
  ["mobile", "mobile_03_hardware", "Recursos de hardware"],
  ["mobile", "mobile_02_interface", "Criação de interface"],
  ["mobile", "mobile_04_apis", "APIs"],
  ["mobile", "mobile_07_publicacao", "Publicação do aplicativo"],
  ["mobile", "mobile_01_dispositivos", "Dispositivos móveis"],
  ["teste", "teste_03_execucao", "Execução de testes"],
  ["iot", "iot_01_automacao", "Automação em IoT"],
  ["iot", "iot_06_interfaces", "Interfaces visuais interativas"],
  ["iot", "iot_02_instalacao", "Requisitos para instalação"],
  ["mobile", "mobile_06_rest", "Consumo de web service REST"],
  ["iot", "iot_04_protocolos", "Protocolos de comunicação"],
  ["iot", "iot_03_ambiente", "Ambiente de desenvolvimento"],
  ["iot", "iot_05_preparacao", "Preparação de dispositivo IoT"],
];
const BANCOS_OUTROS_150 = TEMAS_150.map(([u, arq, tema]) => ({ arquivo: `bancos/gerados/${u}/${arq}.json`, icone: MATERIAS_150[u][1],
  titulo: `${MATERIAS_150[u][0]} — ${tema} (150 questões)`, desc: "105 alternativas + 45 dissertativas (sem pedir código), dificuldade balanceada. Todas \"a revisar\": só caem na Área de testes até você aprovar.", provas: [] }));
const BANCOS_PRONTOS = [
  ...BANCOS_BD_150,
  ...BANCOS_MARC_150,
  ...BANCOS_OUTROS_150,
  { arquivo: "bancos/gerados/bd/bd_sql_cenarios_fisico.json", icone: "🗄", titulo: "Bancada SQL: 25 cenários de SQL físico (10 tarefas cada)", desc: "Adaptados dos cenários da FATEC: 3 consultas, 3 de dados, 3 de tabela (CREATE/ALTER, conferidas pela estrutura) e 1 de permissão em cada. Todos \"a revisar\": só caem na Área de testes até você aprovar.", provas: [] },
  { arquivo: "bancos/gerados/banco_lpa.json", icone: "🧮", titulo: "Lógica de Programação e Algoritmos — banco inicial", desc: "70 questões em 7 tópicos. Todas \"a revisar\": só caem na Área de testes até você aprovar.", provas: [] },
  { arquivo: "bancos/gerados/banco_req.json", icone: "🗂", titulo: "Levantamento de Requisitos — banco inicial", desc: "70 questões em 7 tópicos. Todas \"a revisar\": só caem na Área de testes até você aprovar.", provas: [] },
  { arquivo: "bancos/gerados/banco_req_diagramas_extra.json", icone: "📐", titulo: "Levantamento de Requisitos — mais 4 diagramas", desc: "requisitos, Kanban, histórias de usuário e mapa de empatia. Todas \"a revisar\": só caem na Área de testes até você aprovar.", provas: [] },
  { arquivo: "bancos/gerados/banco_redes.json", icone: "🌐", titulo: "Arquitetura de Redes com IoT — banco inicial", desc: "50 questões em 5 tópicos. Todas \"a revisar\": só caem na Área de testes até você aprovar.", provas: [] },
  { arquivo: "bancos/gerados/banco_so.json", icone: "💻", titulo: "Sistemas Operacionais — banco inicial", desc: "80 questões em 8 tópicos. Todas \"a revisar\": só caem na Área de testes até você aprovar.", provas: [] },
  { arquivo: "bancos/gerados/banco_marc.json", icone: "🏷", titulo: "Linguagem de Marcação — banco inicial", desc: "50 questões em 5 tópicos (HTML, CSS…). Todas \"a revisar\": só caem na Área de testes até você aprovar.", provas: [] },
  { arquivo: "bancos/gerados/banco_marc_web_extra.json", icone: "🧑‍💻", titulo: "Linguagem de Marcação — 2 páginas web (projeto livre)", desc: "cardápio de restaurante e formulário de inscrição, com git. Todas \"a revisar\": só caem na Área de testes até você aprovar.", provas: [] },
  { arquivo: "bancos/gerados/banco_back.json", icone: "⚙", titulo: "Programação Back-End — banco inicial", desc: "90 questões em 9 tópicos. Todas \"a revisar\": só caem na Área de testes até você aprovar.", provas: [] },
  { arquivo: "bancos/gerados/banco_proj.json", icone: "📋", titulo: "Projetos de Software — banco inicial", desc: "40 questões em 4 tópicos. Todas \"a revisar\": só caem na Área de testes até você aprovar.", provas: [] },
  { arquivo: "bancos/gerados/banco_front.json", icone: "🎨", titulo: "Programação Front-End — banco inicial", desc: "70 questões em 7 tópicos. Todas \"a revisar\": só caem na Área de testes até você aprovar.", provas: [] },
  { arquivo: "bancos/gerados/banco_mobile.json", icone: "📱", titulo: "Programação para Dispositivos Móveis — banco inicial", desc: "70 questões em 7 tópicos. Todas \"a revisar\": só caem na Área de testes até você aprovar.", provas: [] },
  { arquivo: "bancos/gerados/banco_iot.json", icone: "📡", titulo: "Internet das Coisas — banco inicial", desc: "60 questões em 6 tópicos. Todas \"a revisar\": só caem na Área de testes até você aprovar.", provas: [] },
  { arquivo: "bancos/gerados/banco_teste.json", icone: "🧪", titulo: "Teste de Software — banco inicial", desc: "30 questões em 3 tópicos. Todas \"a revisar\": só caem na Área de testes até você aprovar.", provas: [] },
  { arquivo: "bancos/gerados/amostra_dml_update.json", icone: "🧪", titulo: "Amostra do pedido 13: DML — UPDATE (36 questões novas, a revisar)", desc: "20 alternativas, 12 dissertativas e 4 de SQL físico, ligadas à capacidade de DML. Entram como \"a revisar\": só caem na Área de testes até você aprovar em Bancos → tópico → Ver questões.", provas: [] },
  { arquivo: "bancos/banco_sql_workbench.json", icone: "🗄", titulo: "Bancada SQL: 15 cenários práticos (10 tarefas cada)", desc: "Cada cenário tem 10 tarefas: 3 consultas, 3 de dados, 3 de tabela e 1 de permissão; na Nova somativa você escolhe quantas tarefas e de que tipo em cada pergunta. Pet shop, biblioteca, oficina, academia, cinema, hotel… Cada aluno recebe um cenário diferente (base e tarefas), escreve e executa SQL na Bancada parecida com o MySQL Workbench. Correção automática pelo resultado; a IA só entra nas tarefas que não bateram.",
    provas: [
      { titulo: "Prática SQL na Bancada (1 cenário sorteado)", nSql: 1, tempoMinutos: 45 },
      { titulo: "Prática SQL na Bancada (2 cenários sorteados)", nSql: 2, tempoMinutos: 90 },
      { titulo: "Prática SQL na Bancada — com 3 dicas do mascote", nSql: 1, tempoMinutos: 45, dicasMax: 3 }
    ] },
  { arquivo: "bancos/banco_sql_misto.json", icone: "🧮", titulo: "SQL misto: alternativas + dissertativas + Bancada (1 tarefa)", desc: "108 questões em 11 temas (consultas, JOIN, GROUP BY, INSERT, UPDATE, DELETE, DDL, DCL, backup). Cada tema mistura múltipla escolha, dissertativas de escrever o comando e questões na Bancada SQL com UMA tarefa só. Na somativa você escolhe quantas de cada tipo.",
    provas: [
      { titulo: "SQL misto — 6 alternativas + 2 dissertativas + 2 na Bancada", nAlternativas: 6, nDissertativas: 2, nSql: 2, tempoMinutos: 60 },
      { titulo: "SQL misto — Consultas e DML (4 + 2 + 3 na Bancada)", nAlternativas: 4, nDissertativas: 2, nSql: 3, tempoMinutos: 60,
        temas: ["Consultas (SELECT, WHERE e ORDER BY)", "Consultas com JOIN", "Agrupamento (GROUP BY e HAVING)", "DML — INSERT", "DML — UPDATE", "DML — DELETE"] }
    ] },
  { arquivo: "bancos/banco_requisitos_diagramas.json", icone: "📐", titulo: "Levantamento de Requisitos: diagramas e artefatos", desc: "10 questões em que o aluno MONTA a resposta: diagrama de casos de uso, diagrama de atividades, matriz de rastreabilidade (requisito × artefato e requisito × requisito), documento de requisitos (RF/RNF/RN), quadro Kanban, histórias de usuário e mapa de empatia. Correção: igual ao gabarito vale direto; o resto a IA corrige com os critérios.",
    provas: [
      { titulo: "Requisitos — 2 diagramas sorteados", nDiagramas: 2, tempoMinutos: 60 },
      { titulo: "Requisitos — casos de uso e rastreabilidade", nDiagramas: 2, tempoMinutos: 60, temas: ["Diagrama de casos de uso", "Matriz de rastreabilidade"] }
    ] },
  { arquivo: "bancos/banco_brmodelo.json", icone: "🧩", titulo: "Banco de Dados: modelagem no brModelo (conceitual e lógico)", desc: "9 questões feitas num editor igual ao brModelo: modelo conceitual (entidades, relacionamentos, cardinalidades, atributos identificador/composto/multivalorado, especialização, entidade associativa) e modelo lógico (tabelas, PK, FK). Correção: igual ao gabarito vale direto; o resto a IA corrige com os critérios.",
    provas: [
      { titulo: "Modelagem — 1 modelo conceitual (brModelo)", nDiagramas: 1, tempoMinutos: 50 },
      { titulo: "Modelagem — 2 diagramas sorteados (conceitual/lógico)", nDiagramas: 2, tempoMinutos: 90 }
    ] },
  { arquivo: "bancos/banco_web_demon_slayer.json", icone: "🧑‍💻", titulo: "Bancada Web: site Demon Slayer + portfólio", desc: "Prova prática de HTML e CSS (Flexbox, Grid) num editor parecido com o VS Code: passo a passo à esquerda, comandos HTML/CSS no lugar do terminal, prévia ao vivo na mesma tela e git simulado (commit e push). Três jeitos: encaixar blocos (padrão), completar digitando e projeto livre com pastas e arquivos.",
    provas: [
      { titulo: "Prática Web — Demon Slayer (encaixar os blocos)", nWeb: 1, tempoMinutos: 100, tema: "Demon Slayer — encaixar blocos" },
      { titulo: "Prática Web — Demon Slayer (completar digitando)", nWeb: 1, tempoMinutos: 100, tema: "Demon Slayer — completar digitando" },
      { titulo: "Prática Web — Portfólio (projeto livre com pastas e git)", nWeb: 1, tempoMinutos: 100, tema: "Portfólio — projeto livre" }
    ] }
];
// matéria de cada banco pronto, pelo caminho do arquivo
function materiaPronto(arquivo) {
  const u = /gerados\/(?:banco_)?([a-z]+)[\/_.]/.exec(arquivo)?.[1];
  if (u === "marc" || arquivo.includes("banco_web_")) return "Linguagem de Marcação";
  if (MATERIAS_150[u]) return MATERIAS_150[u][0];
  if (arquivo.includes("banco_requisitos")) return "Levantamento de Requisitos";
  return "Banco de Dados";
}
const prontosVisiveis = () => BANCOS_PRONTOS.filter(b => !materiaDaImportacao || chaveTexto(materiaPronto(b.arquivo)) === chaveTexto(materiaCorrigida(materiaDaImportacao)));
// banco pronto que foi parar em outra matéria (ex.: HTML dentro de Banco de Dados) volta sozinho para a dele
async function devolverProntosAoLugar() {
  const certa = b => {
    if (b.arquivoPronto) return materiaPronto(b.arquivoPronto);
    // importação interrompida (sem arquivoPronto): o nome começa com a matéria
    const m = /^(.+?) — .*\(a revisar\)$/.exec(String(b.nome || ""))?.[1];
    return BANCOS_PRONTOS.map(p => materiaPronto(p.arquivo)).find(x => x === m) || null;
  };
  const errados = bancosCache.filter(b => certa(b) && chaveTexto(b.materia) !== chaveTexto(certa(b)));
  if (!errados.length) return;
  try {
    const lote = writeBatch(db);
    errados.forEach(b => lote.update(doc(db, "bancos", b.id), { materia: certa(b) }));
    await lote.commit();
    errados.forEach(b => { b.materia = certa(b); });
    toast(`${pl(errados.length, "banco voltou", "bancos voltaram")} para a matéria certa (${[...new Set(errados.map(b => b.materia))].join(", ")}).`, "ok");
  } catch (e) { toast("Não foi possível devolver os bancos à matéria certa. " + traduzirErro(e), "erro"); }
}
// ---------- Organizar materiais: a matéria de cada PDF, uma vez só (com sugestão pelas somativas que já usaram o PDF) ----------
export async function organizarMateriais(aoSalvar = () => {}) {
  await listarMateriaisCache().catch(() => {});
  const lista = [...materiaisCache].sort((a, b) => (a.materia ? 1 : 0) - (b.materia ? 1 : 0) || ordemNatural(a.titulo, b.titulo));
  const sug = m => { const u = provasCache.filter(p => (p.materiaisConsultaIds || []).includes(m.id) && p.materia).map(p => materiaCorrigida(p.materia)); return u.sort((a, b) => u.filter(x => x === b).length - u.filter(x => x === a).length)[0] || ""; };
  const opc = PLANO_CURSO.unidades.map(u => u.nome).sort((a, b) => a.localeCompare(b, "pt-BR"));
  const ok = await modal({ titulo: "Organizar materiais", largo: true, ok: "Salvar", cancelar: "Cancelar",
    conteudo: `<p class="pequeno" style="margin-top:0">Defina a matéria de cada PDF. Na Nova somativa aparecem só os da matéria da prova. Nada é excluído e as somativas que já usam um PDF continuam iguais.</p>
      <div class="tabela"><table><tr><th>PDF</th><th>Matéria</th></tr>${lista.map(m => { const v = m.materia || sug(m); return `<tr><td><b>${esc(m.titulo)}</b><br><span class="pequeno">PDF · ${tamanhoTexto(m.tamanho)}</span></td><td><select data-orgm="${m.id}"><option value="">— sem matéria —</option>${opc.map(o => `<option value="${esc(o)}"${chaveTexto(o) === chaveTexto(v) ? " selected" : ""}>${esc(o)}${!m.materia && chaveTexto(o) === chaveTexto(v) ? " (sugerida)" : ""}</option>`).join("")}</select></td></tr>`; }).join("") || '<tr><td colspan="2">Nenhum PDF enviado.</td></tr>'}</table></div>`,
    antesDeConfirmar: async c => {
      try { for (const s of c.querySelectorAll("[data-orgm]")) { const m = materiaisCache.find(x => x.id === s.dataset.orgm); if (s.value && m && s.value !== m.materia) { await updateDoc(doc(db, "materiais", m.id), { materia: s.value }); m.materia = s.value; } } }
      catch (er) { toast("Não foi possível salvar. " + traduzirErro(er), "erro"); return false; }
      return true;
    } });
  if (ok) { toast("Matérias dos PDFs salvas.", "ok"); aoSalvar(); }
}
// ---------- 🔗 tema → capacidades (bancos/{id}.capacidadesPorTema), com sugestão automática sem IA ----------
async function editarCapacidadesBanco(bancoId) {
  const b = bancosCache.find(x => x.id === bancoId); if (!b) return;
  const u = unidadeDaMateria(b.materia);
  if (!u) return toast(`A matéria do banco ("${b.materia || "sem matéria"}") não bate com nenhuma unidade do plano de curso. Ajuste a matéria em 🏷 Tópicos.`, "erro");
  const temas = ordenarTemas((await questoesDoBanco(bancoId)).map(temaDe));
  let sugeridos = 0;
  const linhas = temas.map(t => {
    const salvo = capsDoTema(b, t), marc = new Set(salvo || proporCapacidades(t, u));
    if (!salvo && marc.size) sugeridos++;
    return `<fieldset class="temas-box" data-cap-tema="${esc(t)}"><legend>${esc(t)} ${salvo ? "" : marc.size ? '<span class="tag nota">sugestão</span>' : '<span class="tag">sem sugestão</span>'}</legend>
      ${u.tec.map(([id, txt]) => `<label class="check" style="margin:2px 0"><input type="checkbox" value="${id}"${marc.has(id) ? " checked" : ""}> <span class="pequeno">${esc(txt)}</span></label>`).join("")}</fieldset>`;
  }).join("");
  const ok = await modal({ titulo: `🔗 Capacidades — ${b.nome}`, largo: true, ok: "Salvar ligação", cancelar: "Cancelar",
    conteudo: `<p class="pequeno" style="margin-top:0">Unidade: <b>${esc(u.nome)}</b>. Marque, em cada tema, as capacidades que ele avalia. Na <b>Nova somativa</b>, ao marcar capacidades em "O que a prova avalia", aparecem só os temas ligados a elas (tema sem ligação continua aparecendo, marcado "sem capacidade definida").${sugeridos ? ` <b>${sugeridos} tema(s) com sugestão automática</b> (por palavras-chave): confira.` : ""} Só muda a tela de criação: provas já criadas não mudam.</p>${linhas || "<p>Banco sem questões.</p>"}`,
    antesDeConfirmar: async caixa => {
      const mapa = {};
      caixa.querySelectorAll("[data-cap-tema]").forEach(fsx => { mapa[fsx.dataset.capTema] = [...fsx.querySelectorAll("input:checked")].map(i => i.value); });
      try { await updateDoc(doc(db, "bancos", bancoId), { capacidadesPorTema: mapa }); b.capacidadesPorTema = mapa; }
      catch (e) { toast("Não foi possível salvar. " + traduzirErro(e), "erro"); return false; }
      return true;
    } });
  if (ok) toast("Ligação dos temas às capacidades salva.", "ok");
}
// ---------- matéria da Bancada Web: "Desenvolvimento Web"/"Programação Web" → "Linguagem de Marcação" (nome do plano de curso) ----------
// Só troca o NOME da matéria em bancos, somativas, planos de ensino e cursos; questões, notas e sorteios não mudam.
const MATERIA_MARCACAO = "Linguagem de Marcação", MATERIAS_WEB_ANTIGAS = new Set(["desenvolvimento web", "programacao web"]);
const materiaWebAntiga = m => MATERIAS_WEB_ANTIGAS.has(chaveTexto(m));
export async function corrigirMateriaWeb({ silencioso = false } = {}) {
  const [bs, ps, pls, cs] = await Promise.all(["bancos", "provas", "planos", "cursos"].map(c => getDocs(collection(db, c))));
  const ops = [];
  bs.forEach(d => { const nome = String(d.data().nome || ""), novoNome = nome.replace(/desenvolvimento web|programa[cç][aã]o web/gi, MATERIA_MARCACAO);
    if (materiaWebAntiga(d.data().materia) || novoNome !== nome) ops.push([d.ref, { materia: materiaWebAntiga(d.data().materia) ? MATERIA_MARCACAO : d.data().materia, nome: novoNome }]); });
  ps.forEach(d => { if (materiaWebAntiga(d.data().materia)) ops.push([d.ref, { materia: MATERIA_MARCACAO }]); });
  pls.forEach(d => { if (materiaWebAntiga(d.data().materia)) ops.push([d.ref, { materia: MATERIA_MARCACAO }]); });
  cs.forEach(d => {   // curso: renomeia a matéria; se o curso já tiver "Linguagem de Marcação", junta os tópicos nela (sem duplicar)
    const ms = d.data().materias || [];
    if (!ms.some(m => materiaWebAntiga(m.nome))) return;
    const nova = ms.find(m => chaveTexto(m.nome) === chaveTexto(MATERIA_MARCACAO));
    const out = nova ? ms.filter(m => !materiaWebAntiga(m.nome)).map(m => m === nova ? { ...m, topicos: [...new Set([...(m.topicos || []), ...ms.filter(x => materiaWebAntiga(x.nome)).flatMap(x => x.topicos || [])])] } : m)
      : ms.map(m => materiaWebAntiga(m.nome) ? { ...m, nome: MATERIA_MARCACAO } : m);
    ops.push([d.ref, { materias: out }]);
  });
  if (!ops.length) return silencioso ? null : toast(`Nada para corrigir: nenhuma matéria "Desenvolvimento Web" ou "Programação Web".`, "ok");
  const n = c => ops.filter(([r]) => r.parent.id === c).length;
  if (!silencioso && !(await confirmar(`Trocar a matéria "Desenvolvimento Web"/"Programação Web" por "${MATERIA_MARCACAO}" em: ${n("bancos")} banco(s), ${n("provas")} somativa(s), ${n("planos")} plano(s) de ensino e ${n("cursos")} curso(s)?\n\nSó muda o nome da matéria: questões, notas e resultados continuam iguais.`, { titulo: "Corrigir matéria", ok: "Trocar o nome" }))) return;
  try {
    for (let i = 0; i < ops.length; i += 400) { const lote = writeBatch(db); ops.slice(i, i + 400).forEach(([r, d]) => lote.update(r, d)); await lote.commit(); }
    toast(`Matéria "${MATERIA_MARCACAO}" corrigida em ${ops.length} lugar(es) (bancos, somativas, planos, cursos).`, "ok");
    if (!silencioso) { await carregarBancos(); carregarProvas(); }
  } catch (e) { toast("Não foi possível corrigir. " + traduzirErro(e), "erro"); }
}
// versão de cada banco pronto que mudou depois de publicado: quem importou a anterior vê "Atualizar" (sem versão = nunca mudou)
const VERSOES_PRONTOS = Object.fromEntries(["bancos/banco_sql_misto.json", "bancos/banco_sql_workbench.json", "bancos/gerados/amostra_dml_update.json",
  ...["lpa", "req", "redes", "so", "marc", "back", "proj", "front", "mobile", "iot", "teste"].map(m => `bancos/gerados/banco_${m}.json`)].map(a => [a, "2026-11-27"]));
const versaoPronto = b => b.versao || VERSOES_PRONTOS[b.arquivo] || null;
const desatualizado = (b, ja) => !!ja && !!versaoPronto(b) && ja.versaoPronto !== versaoPronto(b);
export function desenharBancosProntos() {
  const box = $("#bancosProntos"); if (!box) return;
  if (!podeEditar()) { box.innerHTML = ""; return; }
  const webAntiga = bancosCache.some(b => materiaWebAntiga(b.materia)) || provasCache.some(p => materiaWebAntiga(p.materia));
  const visiveis = prontosVisiveis();
  box.innerHTML = `<div class="card bancos-prontos"><div class="linha" style="justify-content:space-between;align-items:center"><h3 style="margin:0 0 4px">📦 Bancos prontos</h3>${visiveis.some(b => !bancosCache.some(x => x.arquivoPronto === b.arquivo)) ? `<button type="button" class="ok mini" id="btnProntosTodos">Importar todos os que faltam</button>` : ""}</div><p class="pequeno" style="margin:0 0 10px">${materiaDaImportacao ? `Aparecem só os bancos de <b>${esc(materiaDaImportacao)}</b>.${visiveis.length ? "" : " Não há banco pronto desta matéria."}` : "Cada banco entra sozinho na matéria dele."} Importe com um clique, ou cole o seu próprio banco (JSON) logo abaixo.</p>` +
    BANCOS_PRONTOS.map((b, i) => {
      if (!visiveis.includes(b)) return "";
      const ja = bancosCache.find(x => x.arquivoPronto === b.arquivo);
      const velho = desatualizado(b, ja);
      return `<div class="bp-item"><div><b>${b.icone} ${esc(b.titulo)}</b>${ja ? ` <span class="tag ok">importado</span>` : ""}${velho ? ` <span class="tag aviso">versão nova disponível</span>` : ""}<p class="pequeno" style="margin:2px 0 0">${esc(b.desc)}</p>
        ${velho ? `<p class="pequeno" style="margin:2px 0 0">Versão nova: dissertativas sem pedir comando (o aluno explica o que o comando faz) e dificuldade em cada questão. A versão antiga sai das listas, mas as provas já feitas continuam com ela.</p>` : ""}
        </div>
        ${ja ? (velho ? `<button class="ok mini" data-atualizar="${i}">Atualizar</button>` : "") : `<button class="ok mini" data-pronto="${i}">Importar banco</button>`}</div>`;
    }).join("") + "" + `</div>`;
  $("#btnMateriaWeb")?.addEventListener("click", corrigirMateriaWeb);
  $("#btnProntosTodos")?.addEventListener("click", async e => {
    const faltam = prontosVisiveis().filter(b => !bancosCache.some(x => x.arquivoPronto === b.arquivo));
    if (!faltam.length || !(await confirmar(`Importar ${pl(faltam.length, "banco pronto", "bancos prontos")} que ainda faltam?\n\n${faltam.map(b => "• " + b.titulo).join("\n")}`, { titulo: "Importar bancos prontos", ok: "Importar todos" }))) return;
    e.target.disabled = true;
    await importarEmLote(faltam);
  });
  box.querySelectorAll("[data-pronto]").forEach(bt => bt.onclick = () => importarPronto(BANCOS_PRONTOS[Number(bt.dataset.pronto)], bt));
  box.querySelectorAll("[data-atualizar]").forEach(bt => bt.onclick = () => atualizarPronto(BANCOS_PRONTOS[Number(bt.dataset.atualizar)], bt));
}
async function baixarEImportar(item, emLote) {
  const r = await fetch(item.arquivo + "?v=" + Date.now());
  if (!r.ok) throw new Error(`Arquivo ${item.arquivo} não encontrado.`);
  return importarBanco(await r.text(), { emLote, pronto: { materia: materiaPronto(item.arquivo), campos: { arquivoPronto: item.arquivo, versaoPronto: versaoPronto(item) } } });
}
async function importarPronto(item, bt) {
  bt.disabled = true;
  try {
    if (bancosCache.some(x => x.arquivoPronto === item.arquivo)) toast("Esse banco já foi importado.", "info");
    else if (await baixarEImportar(item, false)) toast("Para montar a prova: Somativas → Criar nova somativa → ✨ Sugerir prova.", "ok");
  } catch (e) { toast("Não foi possível importar o banco pronto. " + traduzirErro(e), "erro"); console.error(e); }
  bt.disabled = false;
}
// ---------- importação automática dos prontos que faltam ----------
// Plano gratuito do Firebase: 20 mil gravações por dia (cada questão = 2). Teto de 4 mil questões/dia para sobrar às provas.
const TETO_QUESTOES_DIA = 4000;
const diaDaCota = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });   // a cota vira à meia-noite do Pacífico
const guardado = (k, padrao) => { try { return JSON.parse(localStorage.getItem(k)) ?? padrao; } catch (e) { return padrao; } };
const gastoHoje = () => { const g = guardado("prontosCota", {}); return g.dia === diaDaCota() ? g.n : 0; };
let loteRodando = false;
async function importarEmLote(lista) {
  if (loteRodando || !lista.length) return;
  loteRodando = true;
  const aviso = $("#importAuto") || (() => { const d = document.createElement("div"); d.id = "importAuto"; d.className = "aviso-box"; d.setAttribute("role", "status"); d.style.marginBottom = "10px"; $("#listaBancos").before(d); return d; })();
  aviso.classList.remove("oculto");
  let feitos = 0, parouNoTeto = false, falha = "";
  const recusados = [];
  try {
    for (const item of lista) {
      if (gastoHoje() >= TETO_QUESTOES_DIA) { parouNoTeto = true; break; }
      aviso.textContent = `⏳ Importando banco pronto ${feitos + 1} de ${lista.length}… deixe esta aba aberta.`;
      ultimoBancoImportado = null;
      if (!(await baixarEImportar(item, true))) { recusados.push(item.titulo); continue; }   // um arquivo com problema não segura os outros
      if (ultimoBancoImportado) localStorage.setItem("prontosCota", JSON.stringify({ dia: diaDaCota(), n: gastoHoje() + (await questoesDoBanco(ultimoBancoImportado.id)).length }));
      feitos++;
    }
  } catch (e) { falha = traduzirErro(e); console.error(e); }
  loteRodando = false;
  const resta = lista.length - feitos - recusados.length;
  await carregarBancos();
  aviso.textContent = falha ? `⚠ Importei ${feitos} e parei: ${falha}` : parouNoTeto
    ? `✅ Importei ${feitos} hoje. Faltam ${resta}: parei para não estourar o limite diário gratuito do Firebase. Abra esta aba amanhã que continua sozinho.`
    : `✅ ${pl(feitos, "banco pronto importado", "bancos prontos importados")}.`;
  if (recusados.length) aviso.textContent += ` Não entraram: ${recusados.join("; ")}.`;
}
// ao abrir Bancos, importa sozinho o que nunca foi importado (o que você apagar depois não volta, neste navegador)
let autoImportou = false;
function importarSozinho() {
  const vistos = new Set(guardado("prontosVistos", []));
  [...bancosCache, ...bancosDuplicados].forEach(b => b.arquivoPronto && vistos.add(b.arquivoPronto));
  localStorage.setItem("prontosVistos", JSON.stringify([...vistos]));
  return;   // DESLIGADO em 08/12 (dia de prova): importar gasta a cota gratuita do Firebase
  if (autoImportou || !podeEditar()) return;
  autoImportou = true;
  importarEmLote(BANCOS_PRONTOS.filter(b => !vistos.has(b.arquivo)));
}
// ATUALIZAR um banco pronto já importado: importa a versão nova como outro banco e a antiga vira "substituída" (duplicadoDe):
// sai das listas e do sorteio de provas novas, mas nada é apagado (provas e notas antigas continuam). Somativas que ainda
// ninguém fez passam a usar a versão nova (os temas têm os mesmos nomes).
async function atualizarPronto(item, bt) {
  const velho = bancosCache.find(x => x.arquivoPronto === item.arquivo);
  if (!velho) return importarPronto(item, bt);
  if (!(await confirmar(`Atualizar "${velho.nome}" para a versão nova?\n\nA versão nova entra como banco novo. A antiga sai das listas e do sorteio, mas NADA é apagado: as provas já aplicadas e as notas continuam iguais. As somativas que ainda ninguém fez passam a usar a versão nova.`, { titulo: "Atualizar banco pronto", ok: "Atualizar" }))) return;
  bt.disabled = true;
  try {
    ultimoBancoImportado = null;
    if (!(await baixarEImportar(item, false)) || !ultimoBancoImportado) { bt.disabled = false; return; }
    const novo = ultimoBancoImportado.id;
    const lote = writeBatch(db);
    lote.update(doc(db, "bancos", velho.id), { arquivoPronto: deleteField(), duplicadoDe: novo, duplicadoEm: serverTimestamp(), duplicadoPor: eu.email, substituidoPorVersao: versaoPronto(item) });
    for (const p of provasCache.filter(p => bancosDaProva(p).includes(velho.id))) {
      const comTentativa = !(await getDocs(query(collection(db, "tentativas"), where("provaId", "==", p.id)))).empty;
      if (comTentativa) continue;
      const ids = bancosDaProva(p).map(x => x === velho.id ? novo : x).filter((x, i, l) => l.indexOf(x) === i);
      const tpb = { ...(p.temasPorBanco || {}) }; if (tpb[velho.id] && !tpb[novo]) tpb[novo] = tpb[velho.id]; delete tpb[velho.id];
      const pr = p.praticas ? JSON.parse(JSON.stringify(p.praticas)) : null;
      if (pr) for (const o of Object.values(pr)) if (o && o[velho.id]) { o[novo] = o[velho.id]; delete o[velho.id]; }
      lote.update(doc(db, "provas", p.id), { bancoId: ids[0], bancoIds: ids, temasPorBanco: tpb, temas: tpb[ids[0]] || null, ...(pr ? { praticas: pr } : {}) });
    }
    await lote.commit();
    toast(`"${velho.nome}" atualizado. A versão antiga ficou guardada (provas antigas continuam funcionando).`, "ok");
    await carregarBancos(); carregarProvas();
  } catch (e) { toast("Não foi possível atualizar. " + traduzirErro(e), "erro"); console.error(e); }
  bt.disabled = false;
}
// semestre do banco: o gravado; senão o da criação
const semestreDoBanco = b => b.semestre || semestreDe(b.criadoEm || new Date());
// Bancos de questões: agrupados pelo SEMESTRE DO CURSO da matéria (plano de curso: Requisitos = 1º, Banco de Dados = 2º…);
// matéria que atravessa semestres (Back-End 2º e 3º) fica no primeiro; fora do plano = "Outras matérias"
const semCursoDoBanco = b => { const u = unidadeDaMateria(b.materia); const ns = u ? Object.keys(u.semestres).map(Number).sort((x, y) => x - y) : []; return ns.length ? String(ns[0]) : "9"; };
const rotuloSemCurso = s => s === "9" ? "Outras matérias" : `${s}º semestre do curso`;
let bancosContagem = {};   // bancoId -> { tema: { alternativa, dissertativa } }
const bancosEstado = new Map();   // grupos que o professor abriu ou fechou (semestre atual e matérias começam abertos; semestres anteriores, fechados)
// ---------- bancos duplicados: mesma matéria e as mesmas questões (pelo enunciado) ----------
const assinaturaBanco = b => (questoesCache[b.id] || []).map(q => semAcento(String(q.enunciado || "")).replace(/\s+/g, " ").trim()).sort().join("\u0001");
function gruposDuplicados() {
  const por = new Map();
  for (const b of bancosCache) { if (!questoesCache[b.id]?.length) continue; const k = chaveTexto(b.materia) + "\u0002" + assinaturaBanco(b); (por.get(k) || por.set(k, []).get(k)).push(b); }
  return [...por.values()].filter(g => g.length > 1);
}
function avisarDuplicados() {
  const box = $("#bancosDuplicados") || (() => { const d = document.createElement("div"); d.id = "bancosDuplicados"; $("#listaBancos").before(d); return d; })();
  const gs = podeEditar() ? gruposDuplicados() : [];
  box.innerHTML = gs.map((g, i) => `<div class="aviso-box" style="margin:0 0 10px">⚠ <b>${g.length} bancos parecem iguais</b>: ${esc(g[0].nome)} (${esc(g[0].materia || "sem matéria")}, ${pl(questoesCache[g[0].id].length, "questão", "questões")} cada). <button type="button" class="leve mini" data-dup="${i}">Escolher qual manter</button></div>`).join("");
  box.querySelectorAll("[data-dup]").forEach(b => b.onclick = () => resolverDuplicado(gs[Number(b.dataset.dup)]));
}
async function resolverDuplicado(g) {
  const usos = b => provasCache.filter(p => bancosDaProva(p).includes(b.id));
  const dt = b => b.criadoEm?.toDate ? b.criadoEm.toDate().toLocaleString("pt-BR") : "—";
  let manter = null;
  const ok = await modal({ titulo: "Bancos iguais: qual manter?", largo: true, ok: "Manter o escolhido", cancelar: "Cancelar",
    conteudo: `<p class="pequeno" style="margin-top:0">Os outros saem das listas e do sorteio de provas novas. <b>Nada é excluído</b>: as provas e notas que já usaram um deles continuam funcionando (as somativas ainda não aplicadas passam a usar o banco mantido).</p>
      ${g.map((b, i) => `<label class="check" style="margin:6px 0"><input type="radio" name="dupManter" value="${b.id}"${i === 0 ? " checked" : ""}> <span><b>${esc(b.nome)}</b> <span class="pequeno">importado em ${esc(dt(b))} · usado em ${pl(usos(b).length, "somativa")}</span></span></label>`).join("")}`,
    antesDeConfirmar: c => { manter = c.querySelector("input[name=dupManter]:checked")?.value; return !!manter; } });
  if (!ok || !manter) return;
  try {
    const lote = writeBatch(db);
    for (const b of g.filter(x => x.id !== manter)) {
      lote.update(doc(db, "bancos", b.id), { duplicadoDe: manter, duplicadoEm: serverTimestamp(), duplicadoPor: eu.email });
      // somativas que ainda ninguém fez trocam para o banco mantido (as questões são as mesmas, com outros ids)
      for (const p of usos(b)) {
        const comTentativa = !(await getDocs(query(collection(db, "tentativas"), where("provaId", "==", p.id)))).empty;
        if (comTentativa) continue;
        const ids = bancosDaProva(p).map(x => x === b.id ? manter : x).filter((x, i, l) => l.indexOf(x) === i);
        const tpb = { ...(p.temasPorBanco || {}) }; if (tpb[b.id] && !tpb[manter]) tpb[manter] = tpb[b.id]; delete tpb[b.id];
        lote.update(doc(db, "provas", p.id), { bancoId: ids[0], bancoIds: ids, temasPorBanco: tpb, temas: tpb[ids[0]] || null });
      }
    }
    await lote.commit();
    toast("Pronto: ficou um banco só. Nada foi excluído.", "ok");
    await carregarBancos(); carregarProvas();
  } catch (e) { toast("Não foi possível resolver. " + traduzirErro(e), "erro"); }
}
export async function carregarBancos() {
  await Promise.all([listarBancos(), listarPlanos().catch(() => []), listarCursos().catch(() => [])]);
  if (podeEditar()) await devolverProntosAoLugar();
  desenharBancosProntos();
  // formulário de importação: semestre e matérias sugeridas
  const sAntes = $("#bSemestre").value, base = semestreDe();
  $("#bSemestre").innerHTML = [-2, -1, 0, 1, 2].map(d => semestreVizinho(base, d)).reverse().map(x => `<option value="${x}">${rotuloSemestre(x)}${x === base ? " (atual)" : ""}</option>`).join("");
  $("#bSemestre").value = sAntes || base;
  $("#bMaterias").innerHTML = materiasSugeridas().map(m => `<option value="${esc(m)}">`).join("");
  const box = $("#listaBancos");
  if (!bancosCache.length) { $("#fbContagem").textContent = ""; box.innerHTML = vazio({ e: "📚", texto: "Nenhum banco ainda. Use <b>Importar banco</b>, no alto da tela, para começar." }); importarSozinho(); return; }
  box.innerHTML = `<p class="pequeno">Carregando…</p>`;
  const cs = await Promise.all(bancosCache.map(b => questoesDoBanco(b.id).then(contarPorTema).catch(() => null)));
  bancosContagem = Object.fromEntries(bancosCache.map((b, i) => [b.id, cs[i]]));
  avisarDuplicados();
  if (!provasCache.length) setProvasCache((await lerArea(collection(db, "provas")).catch(() => null))?.docs.map(d => ({ id: d.id, ...d.data() })) || []);
  const sel = (el, primeira, vals, rot = v => v) => { const a = el.value; el.innerHTML = `<option value="">${primeira}</option>` + vals.map(v => `<option value="${esc(v)}">${esc(rot(v))}</option>`).join(""); el.value = vals.includes(a) ? a : ""; };
  sel($("#fbSemestre"), "📅 Todos os semestres", [...new Set(bancosCache.map(semCursoDoBanco))].sort(), rotuloSemCurso);
  const mats = new Map(); bancosCache.forEach(b => mats.set(chaveTexto(b.materia) || "~", String(b.materia || "").trim() || "Sem matéria"));
  sel($("#fbMateria"), "📚 Todas as matérias", [...mats.values()].sort((a, b) => a.localeCompare(b, "pt-BR")));
  desenharBancos();
  importarSozinho();
}
// ---------- Bancos: lista de TÓPICOS da matéria (o banco vira filtro) ----------
const topicosPorMateria = new Map();   // idm -> { linhas, bs }
function linhasTopicos(bs) {
  const por = new Map(), u = unidadeDaMateria(bs[0]?.materia);
  for (const b of bs) for (const q of questoesCache[b.id] || []) {
    const t = temaDe(q);
    if (!por.has(t)) por.set(t, { tema: t, n: { alternativa: 0, dissertativa: 0, sql: 0, diagrama: 0, web: 0 }, aprovadas: 0, revisar: 0, bancos: new Set(), caps: new Set(), qs: [] });
    const x = por.get(t), tipo = ["dissertativa", "sql", "web", "diagrama"].includes(q.tipo) ? q.tipo : "alternativa";
    x.n[tipo]++; x.bancos.add(b.id); x.qs.push({ ...q, _banco: b.id });
    if (contaNoMinimo(q)) x.aprovadas++; else x.revisar++;
    (capsDoTema(b, t) || []).forEach(c => x.caps.add(c));
  }
  for (const x of por.values()) x.provas = provasCache.filter(p => bancosDaProva(p).some(b => x.bancos.has(b) && (!temasDoBanco(p, b) || temasDoBanco(p, b).has(x.tema)))).length;
  return { linhas: [...por.values()].sort((a, b) => ordemNatural(a.tema, b.tema)), unidade: u };
}
const ROT_TIPO = { alternativa: "alt.", dissertativa: "dissert.", sql: "SQL físico", diagrama: "diagr.", web: "página web" };
function topicosMateriaHTML(idm, bs) {
  const { linhas, unidade } = linhasTopicos(bs);
  topicosPorMateria.set(idm, { linhas, bs, unidade });
  const abaixo = linhas.filter(x => x.aprovadas < minimoTopico).length;
  return `<div class="topicos-materia" data-tpm="${esc(idm)}">
    <div class="linha" style="margin:8px 12px;justify-content:space-between;align-items:center;gap:8px"><p class="pequeno" style="margin:0">${pl(linhas.length, "tópico")} · <b class="${abaixo ? "erro-texto" : ""}">${abaixo} de ${linhas.length} abaixo do mínimo</b> (meta ${minimoTopico} questões aprovadas por tópico, em Configuração)</p>${podeEditar() ? `<button type="button" class="leve mini" data-tp-baixar title="Arquivo com todas as questões e gabaritos desta matéria (para conferir ou para a IA escrever questões novas sem repetir)">⬇ Baixar questões (JSON)</button>` : ""}</div>
    <div class="linha filtro-topicos" style="gap:6px;margin:0 12px 8px">
      <input type="search" data-tp-busca placeholder="Buscar no tópico e nas questões…" aria-label="Buscar nos tópicos e nas questões" style="flex:2 1 220px">
      <select data-tp-tipo aria-label="Tipo de questão"><option value="">Todos os tipos</option>${Object.entries(ROT_TIPO).map(([k]) => `<option value="${k}">${({ alternativa: "Alternativa", dissertativa: "Dissertativa", sql: "SQL físico", diagrama: "Diagrama", web: "Página web" })[k]}</option>`).join("")}</select>
      ${unidade ? `<select data-tp-cap aria-label="Capacidade"><option value="">Todas as capacidades</option>${unidade.tec.map(([id, t]) => `<option value="${id}">${esc(t.slice(0, 60))}</option>`).join("")}<option value="__sem">Sem capacidade definida</option></select>` : ""}
      ${bs.length > 1 ? `<select data-tp-banco aria-label="Banco"><option value="">Todos os bancos</option>${bs.map(b => `<option value="${b.id}">${esc(b.nome)}</option>`).join("")}</select>` : ""}
      <select data-tp-sit aria-label="Situação"><option value="">Todas as situações</option><option value="abaixo">Abaixo do mínimo</option><option value="revisar">Com questões a revisar</option></select>
    </div>
    <div class="tabela"><table class="tabela-topicos"><thead><tr><th>Tópico</th><th>Questões por tipo</th><th>Mínimo</th><th>Banco(s)</th><th>Provas</th><th></th></tr></thead><tbody data-tp-corpo></tbody></table></div></div>`;
}
function desenharLinhasTopicos(el) {
  const d = topicosPorMateria.get(el.dataset.tpm); if (!d) return;
  const busca = semAcento(el.querySelector("[data-tp-busca]").value.trim()), tipo = el.querySelector("[data-tp-tipo]").value;
  const cap = el.querySelector("[data-tp-cap]")?.value || "", banco = el.querySelector("[data-tp-banco]")?.value || "", sit = el.querySelector("[data-tp-sit]").value;
  const nomeB = id => bancosCache.find(b => b.id === id)?.nome || id;
  const vis = d.linhas.map(x => {
    let qs = x.qs.filter(q => (!tipo || (q.tipo === tipo || (tipo === "alternativa" && !["dissertativa", "sql", "web", "diagrama"].includes(q.tipo)))) && (!banco || q._banco === banco));
    const casaTema = !busca || semAcento(x.tema).includes(busca);
    if (busca && !casaTema) qs = qs.filter(q => semAcento(q.enunciado).includes(busca));
    return { x, qs, casaTema };
  }).filter(({ x, qs }) => qs.length && (!cap || (cap === "__sem" ? !x.caps.size : x.caps.has(cap))) && (!sit || (sit === "abaixo" ? x.aprovadas < minimoTopico : x.revisar > 0)));
  el.querySelector("[data-tp-corpo]").innerHTML = vis.length ? vis.map(({ x, qs, casaTema }) => `<tr class="${x.aprovadas < minimoTopico ? "tp-abaixo" : ""}">
      <td><b>${esc(x.tema)}</b>${busca && !casaTema ? `<br><span class="pequeno">${pl(qs.length, "questão", "questões")} com "${esc(el.querySelector("[data-tp-busca]").value.trim())}"</span>` : ""}${x.revisar ? ` <span class="chip warn">${x.revisar} a revisar</span>` : ""}</td>
      <td class="pequeno">${Object.entries(x.n).filter(([, n]) => n).map(([k, n]) => `${n} ${ROT_TIPO[k]}`).join(" · ")}</td>
      <td><span class="chip ${x.aprovadas < minimoTopico ? "err" : "ok"}" title="Questões aprovadas / meta">${x.aprovadas} de ${minimoTopico}</span></td>
      <td class="pequeno">${[...x.bancos].map(nomeB).map(esc).join("<br>")}</td>
      <td class="pequeno">${x.provas ? pl(x.provas, "prova") : "—"}</td>
      <td><button type="button" class="leve mini" data-tp-abrir="${esc(x.tema)}">Ver questões</button></td></tr>`).join("")
    : `<tr><td colspan="6" class="pequeno">Nenhum tópico com esses filtros.</td></tr>`;
  el.querySelectorAll("[data-tp-abrir]").forEach(b => b.onclick = () => abrirTopico(d, b.dataset.tpAbrir, el.querySelector("[data-tp-busca]").value.trim()));
}
function ligarTopicosMateria(box) {
  box.querySelectorAll("[data-tpm]").forEach(el => {
    el.querySelector("[data-tp-baixar]")?.addEventListener("click", () => baixarQuestoesMateria(topicosPorMateria.get(el.dataset.tpm)));
    el.querySelectorAll("input, select").forEach(c => c.addEventListener(c.tagName === "INPUT" ? "input" : "change", () => desenharLinhasTopicos(el)));
    desenharLinhasTopicos(el);
  });
}
// ⬇ todas as questões (com gabarito) dos bancos de uma matéria, num arquivo JSON
async function baixarQuestoesMateria(d) {
  if (!d) return;
  try {
    const bancos = [];
    for (const b of d.bs) { const { questoes, gabaritos } = await lerBanco(b.id); bancos.push({ id: b.id, nome: b.nome, materia: b.materia, questoes: Object.values(questoes).sort((a, c) => (a.ordem || 0) - (c.ordem || 0)).map(q => ({ ...q, gabarito: gabaritos[q.id] || null })) }); }
    const mat = String(d.bs[0]?.materia || "materia").normalize("NFD").replace(/\p{M}+/gu, "").replace(/\W+/g, "_").toLowerCase();
    baixar(`questoes_${mat}.json`, JSON.stringify({ exportadoEm: new Date().toISOString(), bancos }, null, 2));
    toast("Arquivo baixado (pasta Downloads).", "ok");
  } catch (e) { toast("Não foi possível baixar. " + traduzirErro(e), "erro"); }
}
// questões de um tópico (todos os bancos da matéria), com busca própria e REVISÃO das "a revisar" (aprovar, editar, descartar)
function abrirTopico(d, tema, buscaIni = "") {
  const x = d.linhas.find(l => l.tema === tema); if (!x) return;
  const nomeB = id => bancosCache.find(b => b.id === id)?.nome || id;
  const rot = q => ({ dissertativa: "✍ dissertativa", sql: "🛢 SQL", web: "🌐 web", diagrama: "📐 diagrama" })[q.tipo] || "🔘 alternativa";
  const chave = q => `${q._banco}|${q.id}`;
  const nRev = x.qs.filter(q => q.revisao === "pendente").length;
  const lista = busca => x.qs.filter(q => !busca || semAcento(q.enunciado).includes(semAcento(busca))).map(q => {
    const pend = q.revisao === "pendente" && podeEditar();
    return `<li style="margin:8px 0">${pend ? `<input type="checkbox" data-rev-sel="${esc(chave(q))}" aria-label="Selecionar"> ` : ""}<span class="tag">${rot(q)}</span>${q.revisao === "pendente" ? ' <span class="chip warn">a revisar</span>' : ""} <span class="pequeno">${esc(nomeB(q._banco))}</span>
      ${pend ? ` <button type="button" class="ok mini" data-rev-ok="${esc(chave(q))}">Aprovar</button> <button type="button" class="leve mini" data-rev-ed="${esc(chave(q))}">Editar</button> <button type="button" class="leve mini" data-rev-del="${esc(chave(q))}">Descartar</button>` : ""}
      <br>${esc(String(q.enunciado || "").replace(/\s+/g, " ").slice(0, 400))}${String(q.enunciado || "").length > 400 ? "…" : ""}
      ${q.tipo === "alternativa" && Array.isArray(q.alternativas) ? `<ol type="A" class="pequeno" style="margin:2px 0 0">${q.alternativas.map(t => `<li>${esc(t)}</li>`).join("")}</ol>` : ""}</li>`;
  }).join("") || "<li class='pequeno'>Nenhuma questão com essa busca.</li>";
  const achar = k => x.qs.find(q => chave(q) === k);
  const recarregar = async bancos => { bancos.forEach(b => delete questoesCache[b]); await carregarBancos(); };
  async function aprovar(ks) {
    const lote = writeBatch(db);
    ks.map(achar).filter(Boolean).forEach(q => lote.update(doc(db, "bancos", q._banco, "questoes", q.id), { revisao: deleteField(), aprovadaPor: eu.email, aprovadaEm: serverTimestamp() }));
    bancoMudou(lote, ks.map(k => k.split("|")[0]));
    await lote.commit(); toast(`${pl(ks.length, "questão aprovada", "questões aprovadas")}.`, "ok");
    await recarregar([...new Set(ks.map(k => k.split("|")[0]))]);
  }
  async function descartar(ks) {
    const qs = ks.map(achar).filter(q => q && q.revisao === "pendente");   // só as "a revisar"; questão aprovada nunca é excluída aqui
    if (!qs.length || !(await confirmar(`Descartar ${pl(qs.length, "questão", "questões")} a revisar? Elas são excluídas do banco.`, { titulo: "Descartar questões", ok: "Descartar", perigo: true }))) return;
    const lote = writeBatch(db);
    qs.forEach(q => { lote.delete(doc(db, "bancos", q._banco, "questoes", q.id)); lote.delete(doc(db, "bancos", q._banco, "gabaritos", q.id)); });
    bancoMudou(lote, qs.map(q => q._banco));
    await lote.commit(); toast("Descartadas.", "ok");
    await recarregar([...new Set(qs.map(q => q._banco))]);
  }
  async function editar(k) {
    const q = achar(k); if (!q) return;
    const g = (await getDoc(doc(db, "bancos", q._banco, "gabaritos", q.id))).data() || {};
    const alt = q.tipo === "alternativa" && Array.isArray(q.alternativas);
    const ok = await modal({ titulo: "Editar questão a revisar", largo: true, ok: "Salvar e aprovar", cancelar: "Cancelar",
      conteudo: `<label for="rvEnun">Enunciado</label><textarea id="rvEnun" style="min-height:120px">${esc(q.enunciado || "")}</textarea>
        ${alt ? `<label for="rvAlts">Alternativas (uma por linha)</label><textarea id="rvAlts" style="min-height:110px">${esc(q.alternativas.join("\n"))}</textarea>
          <label for="rvCerta">Número da certa (1 = primeira)</label><input id="rvCerta" type="number" min="1" value="${Number(g.correta ?? 0) + 1}" style="max-width:100px">` : ""}
        ${q.tipo === "dissertativa" ? `<label for="rvAceitas">Respostas aceitas (uma por linha)</label><textarea id="rvAceitas">${esc((g.respostasAceitas || []).join("\n"))}</textarea><label for="rvChaves">Palavras-chave (separadas por vírgula)</label><input id="rvChaves" value="${esc((g.palavrasChave || []).join(", "))}">` : ""}
        <label for="rvExpl">Explicação (o aluno lê depois)</label><textarea id="rvExpl">${esc(g.explicacao || "")}</textarea>
        ${["sql", "web", "diagrama"].includes(q.tipo) ? '<p class="pequeno">Questões práticas: aqui só muda o texto. O gabarito prático fica como foi gerado.</p>' : ""}`,
      antesDeConfirmar: async c => {
        const enun = c.querySelector("#rvEnun").value.trim(); if (!enun) { toast("O enunciado não pode ficar vazio.", "erro"); return false; }
        const pub = { enunciado: enun, revisao: deleteField(), aprovadaPor: eu.email, aprovadaEm: serverTimestamp() }, gab = { explicacao: c.querySelector("#rvExpl").value.trim() };
        if (alt) {
          const alts = c.querySelector("#rvAlts").value.split("\n").map(t => t.trim()).filter(Boolean), certa = Number(c.querySelector("#rvCerta").value) - 1;
          if (alts.length < 2 || !(certa >= 0 && certa < alts.length)) { toast("Precisa de 2 ou mais alternativas e o número da certa.", "erro"); return false; }
          pub.alternativas = alts; gab.correta = certa;
        }
        if (q.tipo === "dissertativa") { gab.respostasAceitas = c.querySelector("#rvAceitas").value.split("\n").map(t => t.trim()).filter(Boolean); gab.palavrasChave = c.querySelector("#rvChaves").value.split(",").map(t => t.trim()).filter(Boolean); }
        try { const lote = writeBatch(db); lote.update(doc(db, "bancos", q._banco, "questoes", q.id), pub); lote.set(doc(db, "bancos", q._banco, "gabaritos", q.id), gab, { merge: true }); bancoMudou(lote, [q._banco]); await lote.commit(); }
        catch (e) { toast("Não foi possível salvar. " + traduzirErro(e), "erro"); return false; }
        return true;
      } });
    if (ok) { toast("Questão editada e aprovada.", "ok"); await recarregar([q._banco]); }
  }
  const ligar = c => {
    c.querySelectorAll("[data-rev-ok]").forEach(b => b.onclick = async () => { await aprovar([b.dataset.revOk]); fechar(); });
    c.querySelectorAll("[data-rev-del]").forEach(b => b.onclick = async () => { await descartar([b.dataset.revDel]); fechar(); });
    c.querySelectorAll("[data-rev-ed]").forEach(b => b.onclick = () => { fechar(); editar(b.dataset.revEd); });
  };
  let fechar = () => {};
  modal({ titulo: `${tema} — ${pl(x.qs.length, "questão", "questões")}${nRev ? ` (${nRev} a revisar)` : ""}`, largo: true, ok: "Fechar",
    conteudo: `<input type="search" id="tpBuscaQ" placeholder="Buscar nas questões deste tópico…" value="${esc(buscaIni)}" style="width:100%;margin-bottom:8px">
      ${nRev && podeEditar() ? `<div class="linha" style="gap:6px;margin-bottom:6px"><button type="button" class="leve mini" id="rvTodas">Selecionar todas a revisar</button><button type="button" class="ok mini" id="rvAprovarSel">Aprovar selecionadas</button><button type="button" class="leve mini" id="rvDescartarSel">Descartar selecionadas</button><span class="pequeno">Questão "a revisar" só cai em prova da turma de TESTE até ser aprovada.</span></div>` : ""}
      <ol id="tpListaQ" style="padding-left:20px">${lista(buscaIni)}</ol>`,
    aoAbrir: c => {
      fechar = () => c.closest(".modal-fundo")?.querySelector("[data-r='1'], .modal-acoes button:last-child")?.click();
      c.querySelector("#tpBuscaQ").oninput = e => { c.querySelector("#tpListaQ").innerHTML = lista(e.target.value.trim()); ligar(c); };
      const sel = () => [...c.querySelectorAll("[data-rev-sel]:checked")].map(i => i.dataset.revSel);
      c.querySelector("#rvTodas")?.addEventListener("click", () => c.querySelectorAll("[data-rev-sel]").forEach(i => i.checked = true));
      c.querySelector("#rvAprovarSel")?.addEventListener("click", async () => { const ks = sel(); if (!ks.length) return toast("Marque as questões.", "erro"); await aprovar(ks); fechar(); });
      c.querySelector("#rvDescartarSel")?.addEventListener("click", async () => { const ks = sel(); if (!ks.length) return toast("Marque as questões.", "erro"); await descartar(ks); fechar(); });
      ligar(c);
    } });
}
function desenharBancos() {
  const box = $("#listaBancos");
  const busca = semAcento($("#fbBusca").value.trim()), fS = $("#fbSemestre").value, fM = chaveTexto($("#fbMateria").value);
  const matDe = b => String(b.materia || "").trim() || "Sem matéria";
  // busca também no enunciado das questões: mostra quantas bateram
  const achados = {};
  const lista = bancosCache.filter(b => {
    if (fS && semCursoDoBanco(b) !== fS) return false;
    if (fM && chaveTexto(matDe(b)) !== fM) return false;
    if (!busca) return true;
    if (semAcento([b.nome, matDe(b), ...Object.keys(bancosContagem[b.id] || {})].join(" ")).includes(busca)) return true;
    const n = (questoesCache[b.id] || []).filter(q => semAcento(q.enunciado).includes(busca)).length;
    if (n) achados[b.id] = n;
    return n > 0;
  });
  atualizarFiltros($("#aba-bancos .toolbar"));
  $("#fbContagem").textContent = `${pl(lista.length, "banco")} · ${pl(lista.reduce((n, b) => n + Number(b.nQuestoes || 0), 0), "questão", "questões")}`;
  if (!lista.length) { box.innerHTML = vazio({ e: "🔎", texto: "Nenhum banco com esses filtros." }); return; }
  const arv = new Map();
  for (const b of lista) {
    const s = semCursoDoBanco(b), m = matDe(b);
    if (!arv.has(s)) arv.set(s, new Map());
    const mm = arv.get(s), k = chaveTexto(m); if (!mm.has(k)) mm.set(k, { m, bs: [] }); mm.get(k).bs.push(b);
  }
  const filtrando = busca || fS || fM, atual = semestreDe();
  const usos = id => provasCache.filter(p => bancosDaProva(p).includes(id));
  const aberto = (id, padrao) => filtrando || (bancosEstado.has(id) ? bancosEstado.get(id) : padrao);
  const somaQ = bs => bs.reduce((n, b) => n + Number(b.nQuestoes || 0), 0);
  box.innerHTML = [...arv.keys()].sort().map(s => {
    const mats = [...arv.get(s).values()].sort((a, b) => a.m.localeCompare(b.m, "pt-BR")), ids = `bs:${s}`;
    const todos = mats.flatMap(x => x.bs);
    return `<details class="faixa" data-gb="${ids}" ${aberto(ids, true) ? "open" : ""}>
      <summary class="secao-faixa"><span class="sf-tile">${ic("cal", { size: 20 })}</span><h3 class="sf-titulo">${esc(rotuloSemCurso(s))}</h3>
        <span class="sf-resumo">${pl(mats.length, "matéria")} · ${pl(todos.length, "banco")} · ${pl(somaQ(todos), "questão", "questões")}</span><span class="sf-fim sf-tile">${seta()}</span></summary>
      <div class="faixa-corpo">${mats.map(({ m, bs }) => {
        const idm = `bm:${s}:${chaveTexto(m)}`;
        return `<details class="card sem-padding" data-gb="${idm}" ${aberto(idm, true) ? "open" : ""}>
          <summary class="sub-cab"><span class="sc-tile">${ic("book", { size: 20 })}</span><span class="sc-texto"><span class="sc-titulo">${esc(m)}</span><span class="sc-resumo">${pl(bs.length, "banco")} · ${pl(somaQ(bs), "questão", "questões")}</span></span>
            ${podeEditar() ? `<span class="sc-fim"><button type="button" class="leve mini" data-banco-sem="${esc(semestreDe())}" data-banco-mat="${m === "Sem matéria" ? "" : esc(m)}">${ic("plus", { size: 16 })}Banco nesta matéria</button></span>` : ""}${seta()}</summary>
          ${topicosMateriaHTML(idm, bs)}
          <details class="recolhivel leve bancos-da-materia"><summary><span class="rc-titulo">Bancos desta matéria (${bs.length})</span><span class="rc-resumo pequeno">Tópicos, Capacidades, Critérios, Gabarito e ···</span></summary><div class="rc-corpo"><div class="bancos-grade">${bs.map(b => {
            const c = bancosContagem[b.id], tot = c ? Object.values(c).reduce((x, y) => ({ alternativa: x.alternativa + y.alternativa, dissertativa: x.dissertativa + y.dissertativa }), { alternativa: 0, dissertativa: 0 }) : null;
            const u = usos(b.id), geral = c?.Geral ? (c.Geral.alternativa + c.Geral.dissertativa) : 0;
            const nTop = c ? Object.keys(c).length : 0;
            return `<article class="banco-bloco">
              <div class="bb-topo"><span class="bb-tile">${ic("bancos", { size: 18 })}</span>
                <div class="bb-info"><h4>${esc(b.nome)}</h4><span class="bb-resumo">${pl(Number(b.nQuestoes) || 0, "questão", "questões")}${tot ? ` · ${tot.alternativa} alternativa · ${tot.dissertativa} dissertativa` : ""}${achados[b.id] ? ` · <b>${pl(achados[b.id], "questão", "questões")} com “${esc($("#fbBusca").value.trim())}”</b>` : ""}</span></div>
                ${u.length ? `<span class="chip info" title="${esc(u.map(p => p.titulo).join(" · "))}">em ${pl(u.length, "prova")}</span>` : `<span class="chip off">sem prova</span>`}</div>
              <div class="bb-rodape">
                ${c ? `<details class="bb-topicos"><summary>${seta(16)}${ic("tag", { size: 15 })}${pl(nTop, "tópico")}${geral ? `<span class="chip warn">${geral} sem tópico</span>` : ""}</summary>
                  <ul class="lista-topicos lista-topicos-banco">${Object.entries(c).map(([t, n]) => `<li class="topico${t === "Geral" ? " e-geral" : ""}"><span class="tp-nome">${esc(t)}</span><span class="meta-txt">${n.alternativa} alt. · ${n.dissertativa} dissert.</span></li>`).join("")}</ul>
                  ${geral ? `<p class="help">${pl(geral, "questão", "questões")} sem tópico ("Geral"): use Tópicos.</p>` : ""}</details>` : `<p class="help">Não foi possível ler as questões.</p>`}
                <div class="bb-acoes">${podeEditar() ? `<button class="leve mini" data-capac="${b.id}" title="Ligar cada tema deste banco às capacidades do plano de curso (a Nova somativa mostra os temas das capacidades marcadas)">🔗 Capacidades</button>` : ""}${podeEditar() ? `<button class="leve mini" data-topicos="${b.id}" title="Tópico de cada questão, matéria e semestre do banco (com sugestão da IA)">${ic("tag", { size: 16 })}Tópicos</button>` : ""}
                  ${podeEditar() ? `<button class="leve mini" data-criterios="${b.id}" title="Liga cada questão a um critério do plano de ensino (para gerar evidência da prova)">${ic("star", { size: 16 })}Critérios</button>` : ""}
                  ${menuHTML({ aria: `Mais ações: ${b.nome}`, itensHTML: itemMenu({ i: "copy", t: "Gabarito para o Classroom", attrs: `data-gab="${b.id}"` }) + (ehAdmin() ? "<hr>" + itemMenu({ i: "trash", t: "Excluir banco", perigo: true, attrs: `data-delb="${b.id}"` }) : "") })}</div>
              </div></article>`;
          }).join("")}</div></div></details></details>`;
      }).join("")}</div></details>`;
  }).join("");
  box.querySelectorAll("[data-gb]").forEach(d => d.ontoggle = () => { if (!filtrando) bancosEstado.set(d.dataset.gb, d.open); });
  ligarTopicosMateria(box);
  box.querySelectorAll("[data-banco-sem]").forEach(x => x.onclick = () => abrirImportarBanco({ semestre: x.dataset.bancoSem, materia: x.dataset.bancoMat }));
  box.querySelectorAll("[data-gab]").forEach(x => x.onclick = () => gerarGabarito(x.dataset.gab));
  box.querySelectorAll("[data-capac]").forEach(x => x.onclick = () => editarCapacidadesBanco(x.dataset.capac));
  box.querySelectorAll("[data-topicos]").forEach(x => x.onclick = () => editarTopicosBanco(x.dataset.topicos, carregarBancos));
  box.querySelectorAll("[data-criterios]").forEach(x => x.onclick = () => editarCriteriosBanco(x.dataset.criterios, carregarBancos));
  box.querySelectorAll("[data-delb]").forEach(x => x.onclick = async () => {
    if (!(await confirmar("Excluir o banco e todas as suas questões?", { titulo: "Excluir banco", ok: "Excluir", perigo: true }))) return;
    const id = x.dataset.delb, lote = writeBatch(db);
    (await getDocs(collection(db, "bancos", id, "questoes"))).forEach(d => lote.delete(d.ref));
    (await getDocs(collection(db, "bancos", id, "gabaritos"))).forEach(d => lote.delete(d.ref));
    lote.delete(doc(db, "bancos", id)); await lote.commit(); delete questoesCache[id]; carregarBancos();
  });
}
// ---------- 🤖 prompt pronto para gerar o banco numa IA ----------
const giExtras = new Set(), giDesmarcados = new Set();
function giTopicosDisponiveis() {
  const m = $("#giMateria").value.trim();
  if (!m) return [];
  const dosBancos = bancosCache.filter(b => chaveTexto(b.materia) === chaveTexto(m)).flatMap(b => (questoesCache[b.id] || []).map(temaDe)).filter(t => t !== "Geral");
  return ordenarTemas([...topicosDaMateria(m), ...dosBancos, ...giExtras]).filter((t, i, l) => l.findIndex(x => chaveTexto(x) === chaveTexto(t)) === i);
}
function giDesenharTopicos() {
  const tops = giTopicosDisponiveis(), box = $("#giTopicos");
  box.innerHTML = tops.length ? tops.map(t => `<label class="check"><input type="checkbox" value="${esc(t)}"${giDesmarcados.has(t) ? "" : " checked"}> <span>${esc(t)}</span></label>`).join("")
    : `<p class="pequeno">${$("#giMateria").value.trim() ? "Nenhum tópico cadastrado para esta matéria (plano de curso/ensino ou bancos). Adicione abaixo." : "Escreva a matéria acima."}</p>`;
  box.querySelectorAll("input").forEach(c => c.onchange = () => { c.checked ? giDesmarcados.delete(c.value) : giDesmarcados.add(c.value); giMontar(); });
  giMontar();
}
const MODELO_JSON = { nome: "DML — INSERT, UPDATE, DELETE e SELECT", materia: "Banco de Dados", questoes: [
  { tipo: "alternativa", tema: "DML - UPDATE", enunciado: "Qual comando altera o e-mail do cliente de id 3?", alternativas: ["UPDATE cliente SET email = 'novo@x.com' WHERE id_cliente = 3;", "UPDATE cliente SET email = 'novo@x.com';", "ALTER TABLE cliente SET email = 'novo@x.com' WHERE id_cliente = 3;", "INSERT INTO cliente (email) VALUES ('novo@x.com');"], correta: 0, explicacao: "UPDATE com WHERE altera só a linha do id 3. Sem WHERE mudaria todos; ALTER muda a estrutura; INSERT cria linha nova.", peso: 1 },
  { tipo: "dissertativa", tema: "DML - SELECT", enunciado: "Escreva o comando que conta quantos clientes existem na tabela cliente.", respostasAceitas: ["SELECT COUNT(*) FROM cliente;", "SELECT COUNT(id_cliente) FROM cliente;"], palavrasChave: ["select count(", "from cliente"], explicacao: "COUNT(*) conta as linhas da tabela.", peso: 2 },
  { tipo: "dissertativa", tema: "Modelagem", enunciado: "Explique, em 2 linhas, para que serve a chave estrangeira.", correcaoManual: true, explicacao: "Ela liga uma tabela a outra e garante que o valor exista na tabela de origem.", peso: 2 }] };
function giMontar() {
  const materia = $("#giMateria").value.trim() || "(a matéria)", tops = [...$("#giTopicos").querySelectorAll("input:checked")].map(c => c.value);
  const nA = Math.max(0, Number($("#giAlt").value) || 0), nD = Math.max(0, Number($("#giDiss").value) || 0), op = Number($("#giOpcoes").value) || 4;
  const nome = $("#giNome").value.trim() || `${materia} — banco gerado`, extra = $("#giContexto").value.trim(), total = tops.length * (nA + nD);
  $("#giPrompt").value = `Você é professor de ${materia} em um curso técnico do SENAI. Crie um banco de questões de prova, nível ${$("#giNivel").value}, em português do Brasil.

TÓPICOS (use exatamente estes nomes no campo "tema"; o tema é o ASSUNTO, nunca o nome da avaliação como "MS4"/"MS5"):
${tops.length ? tops.map(t => `- ${t}`).join("\n") : "- (escolha os tópicos no sistema)"}

QUANTIDADE: para CADA tópico, ${nA} questão(ões) de múltipla escolha e ${nD} dissertativa(s) — ${total} questões no total.
${extra ? `\nCONTEXTO/PEDIDO: ${extra}\n` : ""}
REGRAS DAS QUESTÕES
- Múltipla escolha ("tipo": "alternativa"): exatamente ${op} alternativas, uma só correta, as erradas plausíveis (erros comuns de aluno). "correta" é o ÍNDICE da certa, começando em 0 (0 = primeira). Varie a posição da certa.
- Dissertativa de comando/código ("tipo": "dissertativa"): "respostasAceitas" com a resposta certa e as variações equivalentes (outra ordem de colunas, com e sem ponto e vírgula, maiúsculas), e "palavrasChave" com trechos bem específicos que toda resposta certa tem.
- Dissertativa de explicar/justificar: use "correcaoManual": true (sem respostasAceitas).
- "explicacao": 1 ou 2 frases dizendo por que a certa é certa (o aluno lê depois da prova).
- "peso": 1 para múltipla escolha, 2 para dissertativa.
- Enunciado claro, uma pergunta por questão, sem dupla negação e sem pegadinha. Código entre crases: \`SELECT * FROM x;\` ou bloco com três crases.

FORMATO DA RESPOSTA: devolva SOMENTE um JSON válido (sem texto antes ou depois, sem comentários), exatamente neste formato:
${JSON.stringify({ nome, materia: $("#giMateria").value.trim() || materia, questoes: MODELO_JSON.questoes.slice(0, 3).map((q, i) => ({ ...q, tema: tops[i % Math.max(1, tops.length)] || q.tema })) }, null, 2)}`;
}
naCarga(() => {
["#giMateria", "#giNome", "#giNivel", "#giAlt", "#giDiss", "#giOpcoes", "#giContexto"].forEach(id => $(id).addEventListener("input", id === "#giMateria" ? giDesenharTopicos : giMontar));
$("#gerarIA").addEventListener("toggle", () => { if ($("#gerarIA").open) { if (!$("#giMateria").value) $("#giMateria").value = $("#bMateria").value; Promise.all(bancosCache.map(b => questoesDoBanco(b.id).catch(() => []))).then(giDesenharTopicos); } });
$("#giTopicoAdd").onclick = () => { const t = $("#giTopicoNovo").value.trim(); if (t) { giExtras.add(t); giDesmarcados.delete(t); $("#giTopicoNovo").value = ""; giDesenharTopicos(); } };
$("#giCopiar").onclick = () => { if (![...$("#giTopicos").querySelectorAll("input:checked")].length) return toast("Marque pelo menos um tópico.", "erro"); navigator.clipboard.writeText($("#giPrompt").value).then(() => toast("Prompt copiado! Cole na IA. 📋", "ok"), () => { $("#giPrompt").select(); toast("Selecionei o prompt: use Ctrl+C.", "info"); }); };
$("#giModelo").onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(MODELO_JSON, null, 2)], { type: "application/json" })); a.download = "modelo_banco.json"; a.click(); };
["#fbBusca", "#fbSemestre", "#fbMateria"].forEach(id => $(id).addEventListener(id === "#fbBusca" ? "input" : "change", desenharBancos));
$("#fbLimpar").onclick = () => { $("#fbBusca").value = ""; $("#fbSemestre").value = ""; $("#fbMateria").value = ""; desenharBancos(); };
});
export async function lerBanco(bancoId) {
  const [qs, gs] = await Promise.all([getDocs(collection(db, "bancos", bancoId, "questoes")), getDocs(collection(db, "bancos", bancoId, "gabaritos"))]);
  const questoes = {}, gabaritos = {};
  qs.forEach(d => questoes[d.id] = { id: d.id, ...d.data() }); gs.forEach(d => gabaritos[d.id] = d.data());
  return { questoes, gabaritos };
}
// vários bancos juntos (os ids das questões já são únicos: "<bancoId>_q001")
export async function lerBancos(ids) {
  const todos = await Promise.all(ids.map(lerBanco));
  return { questoes: Object.assign({}, ...todos.map(x => x.questoes)), gabaritos: Object.assign({}, ...todos.map(x => x.gabaritos)) };
}
async function gerarGabarito(bancoId) {
  const b = bancosCache.find(x => x.id === bancoId), { questoes, gabaritos } = await lerBanco(bancoId);
  const lista = Object.values(questoes).sort((a, c) => a.ordem - c.ordem);
  let t = "";
  // monta o texto só com os temas marcados, uma seção por tema
  const montar = () => {
    const marcados = temasMarcados($("#gabTemas"));
    t = `GABARITO — ${b.nome}\n${"=".repeat(60)}\nCada aluno recebeu um sorteio de questões deste banco: confira as suas pelo enunciado.\n`;
    if (!marcados.length) t += "\n(nenhum tema marcado)\n";
    for (const tema of marcados) {
      const doTema = lista.filter(q => temaDe(q) === tema);
      t += `\n\n${"─".repeat(60)}\nTEMA: ${tema.toUpperCase()}  (${doTema.length} questões)\n${"─".repeat(60)}\n\n`;
      doTema.forEach(q => {
        const g = gabaritos[q.id] || {};
        t += `${q.ordem}) ${q.enunciado}\n`;
        if (q.tipo === "alternativa") { q.alternativas.forEach((a, i) => t += `   ${letra(i)}) ${a}\n`); t += `   ✔ Resposta: ${letra(g.correta)}) ${q.alternativas[g.correta]}\n`; }
        else t += `   ✔ Resposta esperada: ${(g.respostasAceitas || [])[0] || "(ver palavras-chave: " + (g.palavrasChave || []).join(", ") + ")"}\n`;
        if (g.explicacao) t += `   💡 ${g.explicacao}\n`;
        t += "\n";
      });
    }
    $("#txtGabarito").textContent = t;
  };
  desenharChecksTemas($("#gabTemas"), contarPorTema(lista), montar);
  montar();
  drawer({ titulo: `Gabarito para o Classroom — ${b.nome}`, corpo: $("#cardGabarito"), largo: true, aoFechar: () => $("#cardGabarito").classList.add("oculto") });
  $("#btnCopiarGab").onclick = () => navigator.clipboard.writeText(t).then(() => toast("Copiado", "ok"));
  $("#btnBaixarGab").onclick = () => baixar(`gabarito_${b.nome.replace(/\W+/g, "_")}.txt`, t);
}
export function baixar(nome, conteudo) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([conteudo], { type: "text/plain;charset=utf-8" })); a.download = nome; a.click();
}

export const montarTelaBancos = () => aoCarregar.forEach(f => f());
export const setMateriaDaImportacao = valor => (materiaDaImportacao = valor);

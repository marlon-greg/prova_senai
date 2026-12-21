// Painel do professor: somativas: criar, listar, editar, recuperação. (Separado do admin.js.)
import { lerArea, emTeste } from "./area.js";
import { db, auth, corrigir, esc, $, toast, apagarTentativaTeste, confirmar, modal, traduzirErro, temaDe, ordenarTemas, idsConsulta, bancosDaProva, temasDoBanco, rotuloDias, nomeTurma, semestreDe, rotuloSemestre, semestreVizinho, semestreDaProva, materiaDaProva, materiaCorrigida, temasDoAlunoNaRec, bancoDaQuestao, bancosTeoricos, chaveTexto, dataCurta, semestreCursoAtual, cotaDaProva } from "./common.js?v=20261209a";
import { tamanhoTexto, MAX_MB } from "./material.js";
import { htmlEditorTopicos, editorTopicos } from "./plano-curso-ui.js?v=20261126c";
import { criteriosDaUnidade, codigoCriterio } from "./plano-ensino.js?v=20261221a";
import { PLANO_CURSO, unidadeDaMateria, unidadesDoSemestre } from "./plano-curso.js?v=20261113a";
import { abrirAula, resumoDaAula } from "./aula-embutida.js?v=20261210e";
import { proporCapacidades, capsDoTema } from "./temas-capacidades.js?v=20261126a";
import { CATEGORIAS_SQL, categoriaSql, MODELOS_WEB, modeloWeb, TAGS_WEB, cobreTags, TIPOS_TAREFA, tarefasPorTipo, cenarioAtende, textoPedido } from "./praticas-categorias.js?v=20261127a";
import { listarPlanos } from "./admin-org.js";
import { ic } from "./icones.js";
import { iniciarIntegracao, desenharPrevistas, integPendente, limparIntegPendente, aposCriarProva, botaoAuto, abrirAutoavaliacao } from "./admin-integracao.js?v=20261221a";
import { REGRAS_NOTA, regraDoTipo, calcNotaFinal } from "./nota-final.js";
import { NOMES_DIAGRAMA } from "../servidor/diagrama-correcao.js?v=20261221a";
import { outroDono, minhasMaterias, nomePessoa } from "./vinculos.js?v=20261216a";
import { drawer, drawerForm, ligarFiltros, ajudasEmPopover, menuHTML, itemMenu, vazio, pl, seta } from "./ui.js";
import { collection, doc, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc, query, where, serverTimestamp, Timestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { eu, podeEditar, ehAdmin, podeNaProva, carregarVinculos, minimoTopico, contaNoMinimo, ehTurmaTeste, abrirAba } from "./admin-nucleo.js?v=20261221a";
import { questoesCache, questoesDoBanco, contarPorTema, textoContagem, organizarMateriais, lerBanco, lerBancos } from "./admin-bancos.js?v=20261221a";
import { anoEfetivo, noAno, seletorAnoHTML, ligarSeletorAno } from "./ano-turmas.js";
import { turmasCache, listarTurmas, alunosDaTurma } from "./admin-turmas.js?v=20261221a";
import { materiaisCache, listarMateriaisCache, enviarPdf, verMaterial } from "./admin-materiais.js?v=20261221a";
import { hojeISO, dataHoraLocal, prepararResultados, carregarResultados } from "./admin-resultados.js?v=20261221a";

// o que roda na carga da tela fica guardado e o admin.js executa depois que todos os arquivos existem
const aoCarregar = [];
function naCarga(f) { aoCarregar.push(f); }

// ============================================================ PROVAS
export let bancosCache = [];
export let bancosDuplicados = [];   // bancos escondidos por serem cópia de outro (duplicadoDe)
export async function listarBancos() {
  const s = await lerArea(collection(db, "bancos"));
  bancosCache = []; bancosDuplicados = [];
  s.forEach(d => (d.data().duplicadoDe ? bancosDuplicados : bancosCache).push({ id: d.id, ...d.data(), materia: materiaCorrigida(d.data().materia), nome: String(d.data().nome || "").replace(/desenvolvimento web|programa[cç][aã]o web/gi, "Linguagem de Marcação") }));
  bancosCache.sort((a, b) => (b.criadoEm?.seconds || 0) - (a.criadoEm?.seconds || 0));
  return bancosCache;
}

// ---------- formulário da prova (o mesmo para "Nova prova" e para o modal "Editar") ----------
// f = prefixo dos ids: "p" (nova prova) ou "e" (editar)
export const ordemNatural = (a, b) => String(a).localeCompare(String(b), "pt-BR", { numeric: true, sensitivity: "base" });
const AJUDA_MATERIAL = "Google Drive: Compartilhar → Qualquer pessoa com o link → copiar link. Google Slides: Arquivo → Compartilhar → Publicar na web. Cole o link aqui.";
// aulas do sistema de aulas (mesmo banco): lidas uma vez por visita ao painel
let aulasCache = [], aulasLendo = null;
const listarAulasCache = () => aulasLendo ||= getDocs(collection(db, "aulas")).then(s => { aulasCache = s.docs.map(d => ({ id: d.id, ...d.data() })); }).catch(e => { aulasLendo = null; throw e; });
async function verAula(aula) {
  let quadro = null;
  await modal({ titulo: aula.titulo, largo: true, ok: "Fechar", conteudo: `<div class="leitor-modal"></div><p class="pequeno erro-texto oculto" data-falhou>A aula não abriu. Confira a internet.</p>`,
    aoAbrir: caixa => { quadro = abrirAula($(".leitor-modal", caixa), aula, { aoFalhar: () => $("[data-falhou]", caixa).classList.remove("oculto") }); } });
  quadro?.destruir();
}
function formProvaHTML(f) {
  return `
  <div class="grade">
    <div><label for="${f}Titulo">Título</label><input type="text" id="${f}Titulo" placeholder="MS5 — DML"></div>
    <div><label for="${f}Turma">Turma</label><select id="${f}Turma"></select></div>
  </div>
  <div class="grade">
    <div><label for="${f}Semestre">Semestre</label><select id="${f}Semestre"></select></div>
    <div><label for="${f}Materia">Matéria</label><select id="${f}Materia" aria-label="Matéria da prova"><option value="">— Todas as matérias —</option></select>
      <p class="pequeno" style="margin:4px 0 0">Define as capacidades e os bancos abaixo. <span id="${f}SemTurma"></span></p></div>
    <div><label for="${f}Data">Data da somativa</label><input type="date" id="${f}Data"></div>
  </div>
  ${htmlEditorTopicos(f)}
  <p id="${f}Trava" class="aviso-box oculto" role="note"></p>
  <fieldset class="temas-box oculto">
    <legend>Bancos e temas que entram no sorteio</legend>
    <p class="pequeno" style="margin-top:0">Marque um ou vários bancos; o sorteio junta as questões de todos. Dentro de cada banco, desmarque os temas que não entram.</p>
    <div class="filtro-temas">
      <input type="search" id="${f}TemasBusca" placeholder="Filtrar bancos e temas…" aria-label="Filtrar bancos e temas">
      <select id="${f}TemasVisao" aria-label="Como mostrar os temas"><option value="banco">Agrupar por banco</option><option value="juntos">Todos os temas juntos</option></select>
      <label class="check"><input type="checkbox" id="${f}TemasSoMarcados"> <span>Só os marcados</span></label>
      <span class="filtro-acoes"><button type="button" class="leve mini" id="${f}TemasMarcar">Marcar visíveis</button><button type="button" class="leve mini" id="${f}TemasDesmarcar">Desmarcar visíveis</button></span>
    </div>
    <div id="${f}Temas" class="lista-bancos" role="group" aria-label="Bancos e temas"><p class="pequeno">Carregando bancos…</p></div>
  </fieldset>
  <fieldset class="temas-box qb">
    <legend>Quantas questões cada aluno recebe</legend>
    <div class="qb-card"><p class="qb-passo">1. Comece por um modelo</p><div class="qb-modelos" id="${f}Modelos"></div></div>
    <div class="qb-card">
      <div class="qb-topo"><p class="qb-passo">2. Ajuste se quiser</p>
        <div class="qb-total"><span>Total por aluno</span><div class="qb-step" data-step="Total"><button type="button" data-d="-1" aria-label="Menos">−</button><input type="number" id="${f}Total" value="10" min="1" aria-label="Total de questões por aluno"><button type="button" data-d="1" aria-label="Mais">+</button></div>
          <label class="check" style="margin:0"><input type="checkbox" id="${f}SemLimite"> <span>sem limite</span></label></div></div>
      <div class="qb-barra" id="${f}Barra" aria-live="polite"></div>
      <div class="qb-teo">
        <div class="qb-linha"><div><b>Alternativas</b><small>Corrigidas na hora</small></div><div class="qb-step" data-step="NAlt"><button type="button" data-d="-1" aria-label="Menos">−</button><input type="number" id="${f}NAlt" value="6" min="0" aria-label="Alternativas"><button type="button" data-d="1" aria-label="Mais">+</button></div></div>
        <div class="qb-linha"><div><b>Dissertativas</b><small>Palavras-chave e, se precisar, IA</small></div><div class="qb-step" data-step="NDiss"><button type="button" data-d="-1" aria-label="Menos">−</button><input type="number" id="${f}NDiss" value="4" min="0" aria-label="Dissertativas"><button type="button" data-d="1" aria-label="Mais">+</button></div></div>
      </div>
      <p class="pequeno qb-regra" id="${f}NTotal" aria-live="polite"></p>
    </div>
    <p class="qb-passo" id="${f}PratTitulo">3. Questões práticas</p>
    <div class="qb-praticas" id="${f}Praticas"></div>
    <p class="pequeno" id="${f}PratNota" style="margin:6px 0 0"></p>
    <div class="oculto"><input type="checkbox" id="${f}AtivaSql"><input type="checkbox" id="${f}AtivaWeb"><input type="checkbox" id="${f}AtivaDiag"><input type="hidden" id="${f}NSql" value="0"><input type="hidden" id="${f}NWeb" value="0"><input type="hidden" id="${f}NDiag" value="0"></div>
  </fieldset>
  <div class="grade">
    <div><label for="${f}Codigo">Código de acesso (opcional)</label>
      <div class="campo-botao"><input type="text" id="${f}Codigo" placeholder="sem código" autocomplete="off" spellcheck="false" style="text-transform:uppercase"><button type="button" class="leve mini" id="${f}GerarCodigo" style="flex:0 0 auto;min-width:0">Gerar</button></div>
      <p class="pequeno" style="margin:4px 0 0">O aluno digita o código antes de começar. Informe na sala.</p></div>
  </div>
  <div class="grade">
    <div><label for="${f}Tempo">Tempo limite (min, 0 = sem limite)</label><input type="number" id="${f}Tempo" value="60" min="0" step="5"></div>
    <div><label for="${f}Modo">Exibição das questões</label>
      <select id="${f}Modo"><option value="uma">Uma por vez</option><option value="todas">Todas na mesma página (cada uma com seu botão Enviar)</option></select></div>
  </div>
  <fieldset class="temas-box">
    <legend>Regras da somativa</legend>
    <p class="pequeno" style="margin-top:0">A ordem das questões e das alternativas é sempre embaralhada para cada aluno. Durante a somativa o aluno não vê se acertou; no fim vê só quantas acertou e a nota.</p>
    <label class="check"><input type="checkbox" id="${f}Voltar"> <span>Permitir ir e voltar entre as questões <span class="pequeno">— o aluno pode alterar as respostas até clicar em Finalizar; sem isso, cada resposta enviada fica travada</span></span></label>
    <label class="check"><input type="checkbox" id="${f}PermitirTrocaAba"> <span>Permitir trocar de aba/janela <span class="pequeno">— sem tela cheia e sem aviso; as trocas continuam contadas, marcadas como "permitido"</span></span></label>
    <label class="check"><input type="checkbox" id="${f}PermitirColar"> <span>Permitir colar nos campos de resposta <span class="pequeno">— colar e arrastar liberados, sem registro</span></span></label>
    <div class="grade" style="margin:12px 0 0">
      <div><label for="${f}MaxTrocas">❤️ Vidas do aluno (0 = sem vidas)</label><input type="number" id="${f}MaxTrocas" value="3" min="0" max="10" step="1"></div>
      <div><label for="${f}AcaoExceder">Quando as vidas acabam</label>
        <select id="${f}AcaoExceder"><option value="encerrar">Encerrar a somativa</option><option value="perderQuestao">Perder a questão atual (só em "uma por vez" sem ir e voltar)</option></select></div>
    </div>
    <div class="grade" style="margin:8px 0 0">
      <div><label for="${f}SegVolta">⏱ Segundos para voltar após sair (0 = sem timer)</label><input type="number" id="${f}SegVolta" value="5" min="0" max="120" step="1">
        <span class="pequeno">Fora da prova, perde mais 1 vida a cada tantos segundos (conferido também pelo servidor).</span></div>
      <div><label for="${f}EntradaAteData">🚪 Fechar a entrada às (opcional)</label><div class="linha" style="flex-wrap:nowrap;gap:6px"><input type="date" id="${f}EntradaAteData" aria-label="Dia em que a entrada fecha"><input type="time" id="${f}EntradaAteHora" aria-label="Hora em que a entrada fecha"></div>
        <span class="pequeno">Depois deste horário ninguém mais começa (quem já começou continua). Em <b>Resultados</b> você fecha na hora, barra aluno ou deixa um atrasado entrar.</span></div>
    </div>
    <label class="check"><input type="checkbox" id="${f}ColarVida"> <span>Tentar colar (Ctrl+V) também custa 1 vida</span></label>
    <div class="grade" style="margin:8px 0 0">
      <label class="check"><input type="checkbox" id="${f}Dicas"> <span>💡 Permitir pedir dicas ao mascote <span class="pequeno">— uma dica curta que não entrega a resposta; fica registrado quem pediu e em qual questão</span></span></label>
      <div><label for="${f}DicasMax">Dicas por aluno (para a prova toda)</label><input type="number" id="${f}DicasMax" value="3" min="1" max="10" step="1"></div>
    </div>
    <p class="pequeno" id="${f}LimiteDica">Perde 1 vida: trocar de aba/janela (Alt+Tab) ou sair da tela cheia.</p>
    <p class="pequeno" style="margin:4px 0 0">Aluno perdeu vidas sem querer (ex.: TEA)? Em <b>Resultados</b> você restaura as vidas, dá vida extra ou reabre a somativa dele.</p>
  </fieldset>
  <fieldset class="temas-box">
    <legend>Correção</legend>
    <label class="check"><input type="checkbox" id="${f}IaAuto" checked> <span>🤖 Corrigir as dissertativas com IA automaticamente</span></label>
    <p class="pequeno" style="margin:4px 0 0">Ligado: cada somativa é corrigida quando o aluno finaliza (pelo servidor de correção, ou pelo painel aberto em Resultados com o ao vivo). Desligado: você corrige à mão ou clica em Corrigir com IA quando quiser. A nota fica provisória até corrigir.</p>
  </fieldset>
  <fieldset class="temas-box mat-box">
    <legend>Material de consulta (opcional) <button data-ajuda-item="slides"></button></legend>
    <div class="qb-card">
      <div class="qb-pcab"><div><b id="${f}MatBlocoTit">Slides</b><small>Marque os que o aluno pode abrir durante a prova</small></div>
        <label class="botao-arquivo leve mini" style="flex:0 0 auto">Enviar PDF<input type="file" id="${f}MatUpload" accept="application/pdf,.pdf" multiple hidden></label></div>
      <div id="${f}MatLista" class="mat-cartoes" role="group" aria-label="PDFs de consulta"></div>
      <p class="pequeno" id="${f}MatEnvio" aria-live="polite" style="margin:4px 0 0"></p>
      <label for="${f}MatTitulo" style="margin-top:8px">Título que o aluno vê (opcional)</label><input type="text" id="${f}MatTitulo" placeholder="Slides das aulas 6 a 8" style="max-width:420px">
      <div class="mat-extras">
        <details class="mat-det"><summary>Usar um link do Google Drive</summary><div class="mat-det-corpo"><label for="${f}MatUrl">Link (Google Drive/Slides/Docs)</label><input type="url" id="${f}MatUrl" placeholder="https://drive.google.com/file/d/…/view"><p class="pequeno">${AJUDA_MATERIAL}</p></div></details>
        <details class="mat-det" id="${f}MatOutrosBox"><summary id="${f}MatOutrosTit">Ver materiais de outras matérias</summary><div class="mat-det-corpo"><div id="${f}MatOutros" class="mat-cartoes"></div></div></details>
      </div>
      <p class="pequeno" id="${f}MatPrevia" aria-live="polite"></p>
      <p class="pequeno" style="margin:4px 0 0">PDF de até ${MAX_MB} MB (PowerPoint: Arquivo → Exportar → PDF · Google Slides: Arquivo → Fazer download → PDF).</p>
    </div>
    <div id="${f}MatSemMateria" class="aviso-box oculto mat-aviso"></div>
    <div class="qb-card">
      <div class="qb-pcab"><div><b>🖥 Aulas do sistema de aulas</b><small>O aluno passa os slides no mesmo painel, sem as suas anotações e sem gabarito</small></div></div>
      <div id="${f}AulaLista" class="mat-cartoes" role="group" aria-label="Aulas de consulta"></div>
    </div>
  </fieldset>`;
}

// Converte links do Google para a versão que abre dentro de um iframe; outros links ficam como estão.
function converterLinkMaterial(url) {
  const u = String(url || "").trim();
  if (!u) return "";
  let m;
  if ((m = /^https?:\/\/drive\.google\.com\/file\/d\/([\w-]+)/.exec(u))) return `https://drive.google.com/file/d/${m[1]}/preview`;
  if ((m = /^https?:\/\/drive\.google\.com\/open\?(?:.*&)?id=([\w-]+)/.exec(u))) return `https://drive.google.com/file/d/${m[1]}/preview`;
  // "Publicar na web" gera /d/e/<id>/pub — tratar antes do /d/<id>/ comum
  if ((m = /^https?:\/\/docs\.google\.com\/presentation\/d\/e\/([\w-]+)/.exec(u))) return `https://docs.google.com/presentation/d/e/${m[1]}/embed?start=false&loop=false`;
  if ((m = /^https?:\/\/docs\.google\.com\/presentation\/d\/([\w-]+)/.exec(u))) return `https://docs.google.com/presentation/d/${m[1]}/embed?start=false&loop=false`;
  if ((m = /^https?:\/\/docs\.google\.com\/document\/d\/e\/([\w-]+)/.exec(u))) return `https://docs.google.com/document/d/e/${m[1]}/pub?embedded=true`;
  if ((m = /^https?:\/\/docs\.google\.com\/document\/d\/([\w-]+)/.exec(u))) return `https://docs.google.com/document/d/${m[1]}/preview`;
  return u;
}

const LEGADO = "__texto_antigo__";
// código de acesso: maiúsculas, sem espaços (ex.: AET-7K3Q)
const normalizarCodigo = c => String(c || "").toUpperCase().replace(/\s+/g, "");
function gerarCodigo() {
  const letras = "ABCDEFGHJKLMNPQRSTUVWXYZ", mistos = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";   // sem 0/O e 1/I, que confundem
  const sorteia = (base, n) => Array.from(crypto.getRandomValues(new Uint32Array(n)), x => base[x % base.length]).join("");
  return `${sorteia(letras, 3)}-${sorteia(mistos, 4)}`;
}
// Controla um formulário de prova: temas do banco, resumo ao vivo, validação, leitura e preenchimento.
function controleProva(f) {
  const $f = s => $("#" + f + s);
  let travado = false, turmaLegada = "", matMarcados = [], aulasMarcadas = [];
  // tópicos do plano de curso: a unidade automática segue a matéria (ou a do 1º banco marcado)
  const topicosPlano = editorTopicos(f, () => $f("Materia").value.trim() || (bancosCache.find(x => x.id === bancosMarcados()[0])?.materia || ""),
    () => ({ turma: turmaEscolhida().turma, titulo: $f("Titulo").value, data: $f("Data").value }),
    caps => { capsMarcadas = caps; selecaoAuto(); },
    { temasDaCap: id => temasDaCap(id), adicionarBancos: () => adicionarBancos() });
  // TEMAS AUTOMÁTICOS: os temas dos bancos da matéria ligados às capacidades marcadas (ligação salva em 🔗 Capacidades,
  // ou a sugestão automática). Sem capacidade marcada = todos os temas da matéria. "Adicionar bancos" põe/tira bancos inteiros.
  let autoSel = true, bancosExtras = new Set(), bancosFora = new Set();
  const capsTema = (b, t) => capsDoTema(b, t) ?? proporCapacidades(t, unidadeDaMateria(b.materia));
  const bancosAuto = () => bancosCache.filter(b => !bancosFora.has(b.id) && ((!!$f("Materia").value && chaveTexto(b.materia) === chaveTexto($f("Materia").value)) || bancosExtras.has(b.id)));
  function temasDaCap(id) { const out = new Set(); for (const b of bancosAuto()) for (const t of temasDe(b.id)) if ((capsTema(b, t) || []).includes(id)) out.add(t); return [...out].sort((a, c) => a.localeCompare(c, "pt-BR")); }
  function selecaoAuto() {
    if (travado || !autoSel || !carregado()) return;
    const nova = new Map();
    for (const b of bancosAuto()) {
      const ts = temasDe(b.id).filter(t => { const c = capsTema(b, t) || []; return bancosExtras.has(b.id) || !capsMarcadas.size || !c.length || c.some(x => capsMarcadas.has(x)); });
      if (ts.length) nova.set(b.id, new Set(ts));
    }
    sel = nova; desenharTemas(); atualizar();
  }
  async function adicionarBancos() {
    if (travado) return toast("Esta somativa já tem alunos: os bancos não mudam mais.", "erro");
    const porMat = new Map(); bancosCache.forEach(b => { const m = b.materia || "Sem matéria"; (porMat.get(m) || porMat.set(m, []).get(m)).push(b); });
    const ok = await modal({ titulo: "Bancos desta somativa", ok: "Aplicar", cancelar: "Cancelar",
      conteudo: `<p class="pequeno" style="margin-top:0">Os temas vêm sozinhos das capacidades marcadas. Marque um banco para usar ele inteiro, ou desmarque para tirar.</p>${[...porMat].sort((a, c) => a[0].localeCompare(c[0], "pt-BR")).map(([m, l]) => `<p class="pequeno" style="margin:8px 0 2px"><b>${esc(m)}</b></p>${l.map(b => `<label class="check" style="margin:2px 0"><input type="checkbox" data-addb="${b.id}"${sel.get(b.id)?.size ? " checked" : ""}> <span>${esc(b.nome)} <span class="pequeno">(${pl(Number(b.nQuestoes) || 0, "questão", "questões")})</span></span></label>`).join("")}`).join("")}`,
      antesDeConfirmar: c => { c.querySelectorAll("[data-addb]").forEach(i => { const b = i.dataset.addb, daMat = chaveTexto(bancosCache.find(x => x.id === b)?.materia) === chaveTexto($f("Materia").value);
        if (i.checked) { bancosFora.delete(b); if (!daMat) bancosExtras.add(b); } else { bancosExtras.delete(b); if (daMat) bancosFora.add(b); } }); return true; } });
    if (ok) { autoSel = true; selecaoAuto(); topicosPlano.redesenhar(); }
  }
  let capsMarcadas = new Set();
  // tema fora das capacidades marcadas (só some quando o tema JÁ foi ligado a capacidades e nenhuma delas está marcada)
  const foraDasCaps = (b, t) => { if (!capsMarcadas.size) return false; const c = capsDoTema(bancosCache.find(x => x.id === b), t); return !!c?.length && !c.some(x => capsMarcadas.has(x)); };
  // sel: bancoId -> Set de temas marcados (null = "todos", resolvido quando os temas do banco carregam)
  // contagens: bancoId -> { tema: {alternativa, dissertativa} } ou "erro"; abertos: bancos expandidos na visão por banco
  let sel = new Map(), contagens = {}, abertos = new Set(), carregando = null;
  const temasDe = b => contagens[b] && contagens[b] !== "erro" ? Object.keys(contagens[b]) : [];
  const bancosMarcados = () => bancosCache.map(b => b.id).filter(b => sel.get(b)?.size && temasDe(b).length);
  const disponiveis = () => {
    const d = { alternativa: 0, dissertativa: 0, sql: 0, web: 0, diagrama: 0 };
    for (const b of bancosMarcados()) for (const t of sel.get(b)) { const c = contagens[b][t]; if (c) { d.alternativa += c.alternativa; d.dissertativa += c.dissertativa; d.sql += c.sql || 0; d.web += c.web || 0; d.diagrama += c.diagrama || 0; } }
    return d;
  };
  const carregado = () => bancosCache.some(b => contagens[b.id]);
  // ---------- quantidades: 1) modelo, 2) ajuste (total, alternativas, dissertativas), 3) práticas da matéria ----------
  const PRAT = ["Sql", "Web", "Diag"], TIPO_PRAT = { Sql: "sql", Web: "web", Diag: "diagrama" };
  const nq = k => $f("Ativa" + k).checked ? Math.max(0, Math.round(Number($f("N" + k).value || 0))) : 0;   // prático desligado = 0
  const pratico = () => PRAT.reduce((s, k) => s + nq(k), 0);
  const somaTudo = () => Number($f("NAlt").value || 0) + Number($f("NDiss").value || 0) + pratico();
  let praticoAntes = 0, tiposDiag = null, qtdDiag = {}, qtdSql = {}, qtdWeb = {}, webSub = new Set(), sqlPerg = [];   // sqlPerg: perguntas de SQL, cada uma = lista dos tipos das tarefas   // quantos de cada tipo de diagrama / categoria SQL / modelo de página; etiquetas da página
  let modeloSel = "", outrasMat = false;   // outrasMat: o professor pediu prática de outra matéria (link recolhido)
  // TEORIA: bancos da matéria escolhida; um banco já marcado continua aparecendo
  const bancoVisivel = (b, mat = $f("Materia").value) => (!!mat && chaveTexto(b.materia) === chaveTexto(mat)) || !!sel.get(b.id)?.size;
  const bancosDaMat = () => bancosCache.filter(b => bancoVisivel(b));
  // PRÁTICAS: tipo -> Map(bancoId -> Set de temas). Vêm SOZINHAS dos bancos da matéria (ou de todas, com outrasMat) que têm o tipo,
  // respeitando as capacidades marcadas; "Ver de onde vêm" mostra quais são.
  let praticasSel = { sql: new Map(), web: new Map(), diagrama: new Map() }, praticasPendentes = null;
  const temasDoTipo = (b, tipo) => { const c = contagens[b]; return !c || c === "erro" ? [] : Object.keys(c).filter(t => (c[t][tipo] || 0) > 0); };
  const bancosDoTipo = tipo => bancosCache.filter(b => temasDoTipo(b.id, tipo).length);
  const daMateria = b => chaveTexto(b.materia) === chaveTexto($f("Materia").value);
  const fontesDoTipo = tipo => bancosDoTipo(tipo).filter(b => outrasMat || daMateria(b));
  function montarFontes(tipo) {
    const m = new Map();
    for (const b of fontesDoTipo(tipo)) { const ts = temasDoTipo(b.id, tipo).filter(t => tipo === "web" || !foraDasCaps(b.id, t)); if (ts.length) m.set(b.id, new Set(ts)); }
    praticasSel[tipo] = m;
  }
  const qsPrat = tipo => [...praticasSel[tipo]].flatMap(([b, ts]) => (questoesCache[b] || []).filter(q => q.tipo === tipo && q.revisao !== "pendente" && (tipo === "web" || ts.has(temaDe(q)))));
  const dispSql = k => qsPrat("sql").filter(q => categoriaSql(q) === k).length;
  // ---------- SQL: perguntas montadas pelo professor (quantas tarefas e de que tipo) ----------
  const cenariosPara = ped => qsPrat("sql").filter(q => cenarioAtende(q, ped)).length;
  const maxTarefasSql = () => Math.max(0, ...qsPrat("sql").map(q => (q.tarefas || []).length));
  const tiposSqlTem = () => { const o = {}; for (const q of qsPrat("sql")) for (const k of Object.keys(tarefasPorTipo(q))) o[k] = (o[k] || 0) + 1; return o; };   // tipo -> nº de cenários que têm
  // dá para dar um cenário DIFERENTE a cada pergunta? (as mais exigentes escolhem primeiro, como no sorteio)
  function sqlViavel(perg = sqlPerg) {
    const cen = qsPrat("sql"), usados = new Set();
    const exig = p => p.filter(k => k !== "qualquer").length * 100 + p.length;
    for (const [i, p] of perg.map((p, i) => [i, p]).sort((a, b) => exig(b[1]) - exig(a[1]))) {
      if (!p.length) return `Pergunta ${i + 1} de SQL: escolha pelo menos 1 tarefa.`;
      const c = cen.find(q => !usados.has(q.id) && cenarioAtende(q, p));
      if (!c) return cenariosPara(p) ? `SQL: não há cenários diferentes suficientes para todas as perguntas (a pergunta ${i + 1} ficou sem cenário). Diminua as perguntas ou as tarefas.` : `Pergunta ${i + 1} de SQL: nenhum cenário tem ${textoPedido(p)}. Troque algum tipo por "qualquer" ou tire uma tarefa.`;
      usados.add(c.id);
    }
    return "";
  }
  // pergunta padrão (modelos e "+ Adicionar pergunta"): consulta + dados + estrutura, trocando o que não existe por "qualquer"
  function perguntaPadrao(i = 0, n = 3) {
    const tem = tiposSqlTem(), giro = [["consulta", "dados", "estrutura"], ["consulta", "estrutura", "dados"], ["estrutura", "consulta", "dados"], ["dados", "consulta", "consulta"]][i % 4];
    const p = Array.from({ length: Math.min(n, Math.max(1, maxTarefasSql())) }, (_, j) => tem[giro[j % 3]] ? giro[j % 3] : "qualquer");
    return cenariosPara(p) ? p : p.map(() => "qualquer");
  }
  const dispWeb = m => qsPrat("web").filter(q => modeloWeb(q) === m && cobreTags(q, [...webSub])).length;
  const dispDiagTipo = k => qsPrat("diagrama").filter(q => q.diagrama === k).length;
  const dispPrat = tipo => tipo === "sql" ? qsPrat("sql").length : tipo === "web" ? qsPrat("web").filter(q => cobreTags(q, [...webSub])).length : qsPrat("diagrama").filter(q => !tiposDiag || tiposDiag.has(q.diagrama)).length;
  const diagDisponiveis = () => dispPrat("diagrama");
  const kindsDiag = () => [...new Set(fontesDoTipo("diagrama").flatMap(b => (questoesCache[b.id] || []).filter(q => q.tipo === "diagrama").map(q => q.diagrama)))].filter(Boolean);
  const padraoPratica = tipo => montarFontes(tipo);
  // tipos práticos que a matéria tem (pelo plano de curso e pelos bancos dela)
  const DIAG_DA_UNIDADE = { bd: ["er-conceitual", "er-logico", "er-ambos"], req: ["casos-de-uso", "atividades", "rastreabilidade", "requisitos", "kanban", "historias", "empatia"] };
  const DESC_DIAG = { rede: "Cabos, IP, VLAN, Wi-Fi e IoT", "er-conceitual": "Entidades e relacionamentos", "er-logico": "Tabelas, PK e FK", "er-ambos": "Os dois na mesma questão", "casos-de-uso": "Atores, casos de uso, include/extend",
    atividades: "Fluxo do processo levantado", rastreabilidade: "Requisitos × casos de uso, telas e testes", requisitos: "RF, RNF, regras de negócio e restrições", kanban: "Colunas, cartões e limite WIP",
    historias: "Como… quero… para… e critérios de aceitação", empatia: "Pensa, ouve, vê, fala, dores e ganhos" };
  function tiposDaMateria() {
    const u = unidadeDaMateria($f("Materia").value), out = [];
    const tem = tipo => fontesDoTipo(tipo).length > 0;
    if (outrasMat) return ["sql", "web", "diagrama"].filter(tem);
    if (u?.id === "bd") out.push("sql", "diagrama"); else if (u?.id === "marc") out.push("web"); else if (u?.id === "req") out.push("diagrama");
    for (const t of ["sql", "web", "diagrama"]) if (!out.includes(t) && tem(t)) out.push(t);
    return out;
  }
  // linhas de cada tipo: [{ k, nome, desc, disp }]
  function linhasDo(tipo) {
    if (tipo === "sql") return Object.keys(CATEGORIAS_SQL).map(k => ({ k, nome: CATEGORIAS_SQL[k].nome, desc: ({ DDL: "CREATE, ALTER, DROP", DML: "SELECT, INSERT, UPDATE, DELETE", DCL: "GRANT, REVOKE (usuários e permissões)", misto: "Várias tarefas no mesmo cenário" })[k], disp: dispSql(k) }));
    if (tipo === "web") return Object.keys(MODELOS_WEB).map(m => ({ k: m, nome: ({ blocos: "Encaixar blocos", completar: "Completar digitando", livre: "Projeto livre" })[m], desc: ({ blocos: "Comandos prontos para arrastar", completar: "O aluno digita o que falta", livre: "Pastas, arquivos e git" })[m], disp: dispWeb(m) }));
    const u = unidadeDaMateria($f("Materia").value), kinds = !outrasMat && DIAG_DA_UNIDADE[u?.id] ? DIAG_DA_UNIDADE[u.id] : kindsDiag();
    return kinds.map(k => ({ k, nome: String(NOMES_DIAGRAMA[k] || k).replace(" (brModelo)", ""), desc: DESC_DIAG[k] || "", disp: dispDiagTipo(k) }));
  }
  const qtdDe = tipo => tipo === "sql" ? qtdSql : tipo === "web" ? qtdWeb : qtdDiag;
  const KDE = { sql: "Sql", web: "Web", diagrama: "Diag" };
  function sincronizarN(tipo) {
    const k = KDE[tipo], q = qtdDe(tipo), n = tipo === "sql" ? sqlPerg.length : Object.values(q).reduce((s, x) => s + x, 0);
    $f("N" + k).value = n;   // SQL: conta só as PERGUNTAS (as tarefas de cada uma não contam como questão)
    if (tipo === "diagrama") tiposDiag = Object.keys(q).length ? new Set(Object.keys(q)) : null;
  }
  // ---------- regra do total: cada prática que entra tira uma teórica (alternativa, alternativa, dissertativa, e repete) ----------
  const ORDEM_TIRAR = ["a", "a", "d"];
  function descontar() {
    const novo = pratico();
    if ($f("SemLimite").checked) { praticoAntes = novo; return; }
    while (praticoAntes !== novo) {
      const a = Number($f("NAlt").value || 0), d = Number($f("NDiss").value || 0);
      if (novo > praticoAntes) {   // a prática nº (praticoAntes+1) tira ORDEM_TIRAR[praticoAntes % 3]
        const quer = ORDEM_TIRAR[praticoAntes % 3];
        if ((quer === "a" && a) || !d) { if (a) $f("NAlt").value = a - 1; } else $f("NDiss").value = d - 1;
        praticoAntes++;
      } else {                     // tirar a prática nº praticoAntes devolve na ordem inversa
        praticoAntes--;
        if (ORDEM_TIRAR[praticoAntes % 3] === "a") $f("NAlt").value = a + 1; else $f("NDiss").value = d + 1;
      }
    }
  }
  // total novo: as teóricas viram o que sobra, na mesma proporção (2 alternativas : 1 dissertativa a partir de 6 + 4)
  function aoMudarTotal() {
    if ($f("SemLimite").checked) return;
    const teo = Math.max(0, Math.round(Number($f("Total").value || 0)) - pratico());
    const alt = Math.ceil(teo * 0.6); $f("NAlt").value = alt; $f("NDiss").value = teo - alt;
  }
  // ---------- 1) MODELOS (sem IA): o plano de práticas de cada modelo ----------
  function planoPratico(so) {
    const plano = [];   // [{ tipo, k, n }]
    const add = (tipo, k, n) => { const l = linhasDo(tipo).find(x => x.k === k); const m = Math.min(n, l?.disp || 0); if (m > 0) plano.push({ tipo, k, n: m }); return m; };
    const tipo = tiposDaMateria().find(t => fontesDoTipo(t).length);
    if (!tipo) return plano;
    if (!praticasSel[tipo].size) montarFontes(tipo);   // tipo ainda não adicionado: as fontes (bancos da matéria) para calcular o modelo
    if (tipo === "sql") {
      const quer = so ? 3 : 2, perg = [];
      for (let i = 0; i < quer; i++) { const p = perguntaPadrao(i, so ? 4 : 3), teste = [...perg, p]; if (!sqlViavel(teste)) perg.push(p); }
      if (perg.length) plano.push({ tipo: "sql", k: "perguntas", n: perg.length, perguntas: perg });
    }
    else if (tipo === "web") { if (so) { if (!add("web", "livre", 1)) add("web", linhasDo("web").find(l => l.disp)?.k, 1); } else if (!add("web", "blocos", 1)) add("web", linhasDo("web").find(l => l.disp)?.k, 1); }
    else { let n = 0; for (const l of linhasDo("diagrama")) if (n < 2 && add("diagrama", l.k, 1)) n++; }
    return plano;
  }
  const NOME_TIPO = { sql: "SQL físico", web: "página web", diagrama: "diagrama" };
  function textoPlano(plano) {
    return plano.map(p => { const l = linhasDo(p.tipo).find(x => x.k === p.k); return p.tipo === "sql" ? `${p.n} ${p.n === 1 ? "pergunta" : "perguntas"} de SQL (${p.perguntas.map(x => x.length).join(" + ")} tarefas)` : p.tipo === "web" ? `${p.n} página web (${l.nome.toLowerCase()})` : `${p.n} ${l.nome.toLowerCase()}`; }).join(" + ");
  }
  function composicaoTeoriaPratica(plano) {   // simula a regra do total a partir de 6 + 4
    let a = 6, d = 4; plano.reduce((s, p) => s + p.n, 0) && [...Array(plano.reduce((s, p) => s + p.n, 0)).keys()].forEach(i => { const quer = ORDEM_TIRAR[i % 3]; if ((quer === "a" && a) || !d) { if (a) a--; } else d--; });
    return { a, d };
  }
  function modelos() {
    const pTP = planoPratico(false), pSP = planoPratico(true), c = composicaoTeoriaPratica(pTP);
    const l = [{ k: "teoria", t: "Só teoria", d: "6 alternativas + 4 dissertativas" }];
    if (pTP.length) l.push({ k: "tp", t: "Teoria + prática", d: `${c.a} alternativas + ${c.d} dissertativas + ${textoPlano(pTP)}` });
    if (pSP.length) l.push({ k: "pratica", t: "Só prática", d: textoPlano(pSP) });
    l.push({ k: "zero", t: "Montar do zero", d: "Você define tudo" });
    return { l, pTP, pSP };
  }
  function aplicarModelo(k) {
    if (travado) return;
    const { pTP, pSP } = modelos();
    qtdSql = {}; qtdWeb = {}; qtdDiag = {}; webSub = new Set(); tiposDiag = null; sqlPerg = [];
    PRAT.forEach(x => { $f("Ativa" + x).checked = false; $f("N" + x).value = 0; });
    $f("SemLimite").checked = false; $f("Total").value = 10; $f("NAlt").value = 6; $f("NDiss").value = 4; praticoAntes = 0;
    const usar = plano => { for (const p of plano) { $f("Ativa" + KDE[p.tipo]).checked = true; montarFontes(p.tipo); if (p.tipo === "sql") sqlPerg = p.perguntas.map(x => [...x]); else qtdDe(p.tipo)[p.k] = p.n; sincronizarN(p.tipo); } };
    if (k === "tp") { usar(pTP); descontar(); }
    else if (k === "pratica") { usar(pSP); $f("NAlt").value = 0; $f("NDiss").value = 0; $f("Total").value = pratico(); praticoAntes = pratico(); }
    else if (k === "zero") { $f("NAlt").value = 0; $f("NDiss").value = 0; $f("Total").value = 10; }
    modeloSel = k; atualizar();
  }
  // ---------- desenho dos passos 1, 2 e 3 ----------
  const passo = (campo, v, extra = "") => `<div class="qb-step"${extra}><button type="button" data-d="-1" aria-label="Menos"${travado ? " disabled" : ""}>−</button><input type="number" min="0" value="${v}" ${campo}${travado ? " disabled" : ""}><button type="button" data-d="1" aria-label="Mais"${travado ? " disabled" : ""}>+</button></div>`;
  function desenharPraticos() {
    if (praticasPendentes && carregado()) {   // somativa salva: práticas gravadas (outra matéria → abre o link de outras matérias)
      const p = praticasPendentes; praticasPendentes = null;
      praticasSel = { sql: new Map(), web: new Map(), diagrama: new Map() };
      if (p.praticas) for (const [tipo, o] of Object.entries(p.praticas)) for (const [b, ts] of Object.entries(o || {})) {
        praticasSel[tipo]?.set(b, new Set(ts && ts.length ? ts : temasDoTipo(b, tipo)));
        const bb = bancosCache.find(x => x.id === b); if (bb && p.materia && chaveTexto(bb.materia) !== chaveTexto(p.materia)) outrasMat = true;
      }
      else for (const tipo of ["sql", "web", "diagrama"]) for (const b of bancosTeoricos(p)) { const ts = temasDoTipo(b, tipo).filter(t => !temasDoBanco(p, b) || temasDoBanco(p, b).has(t)); if (ts.length) praticasSel[tipo].set(b, new Set(ts)); }
    }
    // tipos ativos: as fontes acompanham a matéria e as capacidades
    PRAT.forEach(k => { if ($f("Ativa" + k).checked && carregado()) montarFontes(TIPO_PRAT[k]); });
    const mat = $f("Materia").value, tipos = mat ? tiposDaMateria() : [];
    // 1) modelos
    const { l } = modelos();
    $f("Modelos").innerHTML = !mat ? `<p class="pequeno">Escolha a matéria no topo para ver os modelos.</p>` : l.map(m => `<button type="button" class="qb-modelo${modeloSel === m.k ? " ativo" : ""}" data-modelo="${m.k}"${travado ? " disabled" : ""}><b>${m.t}</b><span>${esc(m.d)}</span></button>`).join("");
    $f("Modelos").querySelectorAll("[data-modelo]").forEach(b => b.onclick = () => aplicarModelo(b.dataset.modelo));
    // 2) barra e regra
    const nA = Number($f("NAlt").value || 0), nD = Number($f("NDiss").value || 0), partes = [["alt", nA, "alternativa", "alternativas"], ["diss", nD, "dissertativa", "dissertativas"], ["sql", nq("Sql"), "SQL físico", "SQL físico"], ["web", nq("Web"), "página web", "páginas web"], ["diag", nq("Diag"), "diagrama", "diagramas"]].filter(p => p[1] > 0);
    $f("Barra").innerHTML = partes.length ? partes.map(([c, n, um, v]) => `<span class="qb-seg qb-${c}" style="flex:${n}">${n} ${n === 1 ? um : v}</span>`).join("") : `<span class="qb-seg qb-vazio">Nenhuma questão ainda</span>`;
    const total = Number($f("Total").value || 0), soma = somaTudo();
    $f("NTotal").innerHTML = $f("SemLimite").checked ? `Sem limite: o total é a soma, <b>${soma}</b> ${soma === 1 ? "questão" : "questões"}.`
      : `O total fica em ${total}. Cada prática que entra tira uma teórica: duas alternativas, depois uma dissertativa, e repete.${soma !== total ? ` <b class="erro-texto">A soma está em ${soma}.</b>` : ""}`;
    // estimativa: com esta turma, cada questão aparece para ~X alunos (o sorteio espalha: prefere as que saíram menos)
    { const t = turmasCache.find(x => x.id === $f("Turma").value), nAl = t ? alunosDaTurma(t).length : 0;
      if (nAl && carregado() && bancosMarcados().length) {
        const d = disponiveis(), por = [[nA, d.alternativa], [nD, d.dissertativa]].filter(([n, disp]) => n > 0 && disp > 0).map(([n, disp]) => nAl * n / disp);
        if (por.length) { const x = Math.max(...por); $f("NTotal").innerHTML += ` <span class="pequeno">Com esta turma (${nAl} alunos), cada questão deve aparecer para cerca de <b>${x < 1.5 ? "1 aluno" : `${Math.round(x)} alunos`}</b>${x >= 8 ? " — poucos temas/questões: marque mais temas ou aumente o banco" : ""}.</span>`; }
      } }
    // 3) práticas da matéria
    { const so = modeloSel === "teoria" && !pratico(); [$f("PratTitulo"), $f("Praticas"), $f("PratNota")].forEach(el => el.classList.toggle("oculto", so)); }
    $f("PratTitulo").textContent = mat ? `3. Questões práticas de ${mat}${outrasMat ? " (e de outras matérias)" : ""}` : "3. Questões práticas";
    const CARD = { sql: ["Sql", "SQL físico", "O aluno escreve e executa SQL na Bancada"], web: ["Web", "Página web", "HTML e CSS num editor parecido com o VS Code, com prévia ao vivo"], diagrama: ["Diag", "Diagramas", tipos.includes("sql") || unidadeDaMateria(mat)?.id === "bd" ? "Modelo conceitual e lógico no editor igual ao brModelo" : "Montados no editor de diagramas da prova"] };
    $f("Praticas").innerHTML = !mat ? "" : tipos.length ? tipos.map(tipo => {
      const [k, titulo, desc] = CARD[tipo], ativo = $f("Ativa" + k).checked, fontes = fontesDoTipo(tipo), q = qtdDe(tipo);
      if (!ativo) return `<div class="qb-pcard"><div class="qb-pcab"><div><b>${titulo}</b><small>${desc}</small></div>${fontes.length ? `<button type="button" class="leve mini" data-padd="${k}"${travado ? " disabled" : ""}>+ Adicionar</button>` : `<span class="pequeno">sem questões ainda</span>`}</div></div>`;
      const linhas = tipo === "sql" ? htmlPerguntasSql() : linhasDo(tipo).map(x => `<div class="qb-linha${x.disp ? "" : " qb-apagada"}"><div><b>${esc(x.nome)}</b><small>${esc(x.desc)} · ${x.disp ? `${x.disp} disponíve${x.disp === 1 ? "l" : "is"}` : "sem questões ainda"}</small></div>${passo(`data-pq="${tipo}|${esc(x.k)}"`, q[x.k] || 0, x.disp ? "" : ' data-sem="1"')}</div>`).join("");
      const tags = tipo !== "web" ? "" : `<p class="qb-sub">O que a página precisa cobrar</p>` + ["HTML", "CSS"].map(g => `<p class="pequeno" style="margin:6px 0 4px">${g}</p><div class="qb-tags">${TAGS_WEB[g].map(t => `<button type="button" class="qb-tag${webSub.has(t.k) ? " ativo" : ""}" data-tag="${t.k}" aria-pressed="${webSub.has(t.k)}"${travado ? " disabled" : ""}>${esc(t.nome)}</button>`).join("")}</div>`).join("") + `<p class="pequeno" style="margin:6px 0 0">Nada marcado = qualquer página. Só aparecem assuntos que mudam a página sorteada.</p>`;
      return `<div class="qb-pcard ativo${tipo === "sql" ? " qb-largo" : ""}"><div class="qb-pcab"><div><b>${titulo}</b><small>${outrasMat ? `Bancos de ${esc([...new Set(fontes.map(b => b.materia))].join(", "))}` : desc}</small></div><button type="button" class="leve mini" data-prem="${k}"${travado ? " disabled" : ""}>Remover</button></div>
        ${tipo === "web" ? `<p class="qb-sub">Como o aluno faz</p>` : ""}${linhas}${tags}
        <p class="pequeno qb-fonte">As questões vêm sozinhas dos bancos${outrasMat ? "" : ` de ${esc(mat)}`} que têm esse tipo${capsMarcadas.size && tipo !== "web" ? ", nas capacidades marcadas" : ""}. <a href="#" data-pfonte="${tipo}">Ver de onde vêm</a></p></div>`;
    }).join("") : `<p class="pequeno">${esc(mat)} não tem questões práticas nos bancos.</p>`;
    const faltam = ["sql", "web", "diagrama"].filter(t => !tipos.includes(t) && bancosDoTipo(t).length).map(t => NOME_TIPO[t]);
    $f("PratNota").innerHTML = !mat ? "" : (faltam.length && !outrasMat ? `${faltam.map(t => t[0].toUpperCase() + t.slice(1)).join(" e ")} não ${faltam.length > 1 ? "aparecem" : "aparece"} aqui porque a matéria é ${esc(mat)}. ` : "") +
      (outrasMat ? `<a href="#" data-poutras="0">Voltar a usar só as práticas de ${esc(mat)}</a>` : bancosCache.some(b => !daMateria(b) && ["sql", "web", "diagrama"].some(t => temasDoTipo(b.id, t).length)) ? `<a href="#" data-poutras="1">Usar prática de outra matéria</a>` : "");
    const box = $f("Praticas");
    box.querySelectorAll("[data-padd]").forEach(b => b.onclick = () => { const k = b.dataset.padd; $f("Ativa" + k).checked = true; montarFontes(TIPO_PRAT[k]); modeloSel = ""; atualizar(); });
    box.querySelectorAll("[data-prem]").forEach(b => b.onclick = () => { const k = b.dataset.prem, tipo = TIPO_PRAT[k]; $f("Ativa" + k).checked = false; Object.keys(qtdDe(tipo)).forEach(x => delete qtdDe(tipo)[x]); if (tipo === "web") webSub = new Set(); if (tipo === "sql") sqlPerg = []; sincronizarN(tipo); $f("N" + k).value = 0; descontar(); modeloSel = ""; atualizar(); });
    box.querySelectorAll("[data-pq]").forEach(i => {
      const [tipo, k] = i.dataset.pq.split("|"), st = i.closest(".qb-step"), linha = linhasDo(tipo).find(x => x.k === k);
      const definir = v => { const n = Math.max(0, Math.min(Math.round(Number(v) || 0), linha?.disp || 0)); if (n) qtdDe(tipo)[k] = n; else delete qtdDe(tipo)[k]; sincronizarN(tipo); descontar(); modeloSel = ""; atualizar(); };
      i.onchange = () => definir(i.value);
      st.querySelectorAll("[data-d]").forEach(b => { if (st.dataset.sem && b.dataset.d === "1") b.disabled = true; b.onclick = () => definir((qtdDe(tipo)[k] || 0) + Number(b.dataset.d)); });
    });
    ligarPerguntasSql(box);
    box.querySelectorAll("[data-tag]").forEach(b => b.onclick = () => { webSub.has(b.dataset.tag) ? webSub.delete(b.dataset.tag) : webSub.add(b.dataset.tag); atualizar(); });
    box.querySelectorAll("[data-pfonte]").forEach(a => a.onclick = e => { e.preventDefault(); verFontes(a.dataset.pfonte); });
    $f("PratNota").querySelectorAll("[data-poutras]").forEach(a => a.onclick = e => { e.preventDefault(); outrasMat = a.dataset.poutras === "1"; atualizar(); });
  }
  // SQL: cada pergunta é uma linha com as tarefas dela (tipo de cada uma); a pergunta conta 1 questão na prova
  function htmlPerguntasSql() {
    const tem = tiposSqlTem(), maxT = maxTarefasSql(), nCen = qsPrat("sql").length;
    const opc = sel => [["qualquer", "Qualquer tipo"], ...Object.entries(TIPOS_TAREFA).map(([k, t]) => [k, `${t.curto}${tem[k] ? "" : " — sem cenário"}`])].map(([k, n]) => `<option value="${k}"${k === sel ? " selected" : ""}${k !== "qualquer" && !tem[k] && k !== sel ? " disabled" : ""}>${esc(n)}</option>`).join("");
    const dis = travado ? " disabled" : "";
    const linhas = sqlPerg.map((p, i) => { const c = cenariosPara(p);
      return `<div class="qb-sqlperg${c ? "" : " qb-apagada"}"><div class="qb-sqlcab"><b>Pergunta ${i + 1}</b><small>${p.length} ${p.length === 1 ? "tarefa" : "tarefas"} · ${c ? `${c} ${c === 1 ? "cenário serve" : "cenários servem"}` : "nenhum cenário tem essas tarefas"}</small>
        <button type="button" class="leve mini" data-sqldel="${i}" aria-label="Remover a pergunta ${i + 1}"${dis}>Remover</button></div>
        <div class="qb-tarefas">${p.map((k, j) => `<span class="qb-tarefa"><label class="sr-only" for="sqlt_${i}_${j}">Tarefa ${j + 1} da pergunta ${i + 1}</label><span class="pequeno">Tarefa ${j + 1}</span><select id="sqlt_${i}_${j}" data-sqlt="${i}|${j}"${dis}>${opc(k)}</select>${p.length > 1 ? `<button type="button" class="leve mini" data-sqlrem="${i}|${j}" aria-label="Tirar a tarefa ${j + 1} da pergunta ${i + 1}"${dis}>×</button>` : ""}</span>`).join("")}
        ${p.length < maxT ? `<button type="button" class="leve mini" data-sqladd="${i}"${dis}>+ tarefa</button>` : `<span class="pequeno">máximo: ${maxT} tarefas</span>`}</div></div>`; }).join("");
    return `<p class="qb-sub">Perguntas de SQL — monte cada uma: quantas tarefas e de que tipo</p>${linhas || `<p class="pequeno">Nenhuma pergunta ainda.</p>`}
      <button type="button" class="leve mini" data-sqlnova="1"${dis || (sqlPerg.length >= nCen ? " disabled" : "")}>+ Adicionar pergunta de SQL</button>
      <p class="pequeno" style="margin:6px 0 0">Cada pergunta conta como <b>1 questão</b> na prova, tenha 1 ou 5 tarefas. O aluno recebe um cenário (banco pronto) sorteado e, dentro dele, tarefas sorteadas dos tipos escolhidos. ${nCen} ${nCen === 1 ? "cenário disponível" : "cenários disponíveis"}, até ${maxT} tarefas cada.</p>`;
  }
  function ligarPerguntasSql(box) {
    const mudou = () => { sincronizarN("sql"); descontar(); modeloSel = ""; atualizar(); };
    box.querySelectorAll("[data-sqlt]").forEach(el => el.onchange = () => { const [i, j] = el.dataset.sqlt.split("|").map(Number); sqlPerg[i][j] = el.value; mudou(); });
    box.querySelectorAll("[data-sqlrem]").forEach(el => el.onclick = () => { const [i, j] = el.dataset.sqlrem.split("|").map(Number); sqlPerg[i].splice(j, 1); mudou(); });
    box.querySelectorAll("[data-sqladd]").forEach(el => el.onclick = () => { sqlPerg[Number(el.dataset.sqladd)].push("qualquer"); mudou(); });
    box.querySelectorAll("[data-sqldel]").forEach(el => el.onclick = () => { sqlPerg.splice(Number(el.dataset.sqldel), 1); mudou(); });
    // pergunta nova: a padrão; se não sobrar cenário para ela, uma que caiba (tipos "qualquer", menos tarefas)
    box.querySelectorAll("[data-sqlnova]").forEach(el => el.onclick = () => {
      const cands = [perguntaPadrao(sqlPerg.length), ...[3, 2, 1].map(n => Array(n).fill("qualquer"))];
      sqlPerg.push(cands.find(c => !sqlViavel([...sqlPerg, c])) || cands[0]); mudou();
    });
  }
  // "Ver de onde vêm": bancos e temas usados para um tipo prático (só conferência)
  function verFontes(tipo) {
    const l = [...praticasSel[tipo]].map(([b, ts]) => { const bb = bancosCache.find(x => x.id === b); return `<li><b>${esc(bb?.nome || b)}</b> <span class="pequeno">(${esc(bb?.materia || "")})</span>${tipo === "web" ? "" : `<br><span class="pequeno">${[...ts].map(esc).join(" · ")}</span>`}</li>`; }).join("");
    modal({ titulo: `De onde vêm: ${NOME_TIPO[tipo]}`, conteudo: l ? `<ul>${l}</ul><p class="pequeno">O sistema usa sozinho os bancos ${outrasMat ? "" : "da matéria "}que têm esse tipo${capsMarcadas.size && tipo !== "web" ? ", só nos temas das capacidades marcadas" : ""}.</p>` : `<p>Nenhum banco com esse tipo.</p>`, ok: "Fechar" });
  }
  // falta questão prática para o que foi pedido?
  function problemaPraticas() {
    for (const [k, tipo] of Object.entries(TIPO_PRAT)) {
      if (!$f("Ativa" + k).checked) continue;
      const q = qtdDe(tipo), nome = { sql: "SQL físico", web: "Página web", diagrama: "Diagramas" }[tipo];
      if (tipo === "sql") { if (!sqlPerg.length) return "SQL físico: adicione pelo menos uma pergunta, ou remova."; const v = sqlViavel(); if (v) return v; continue; }
      if (!Object.keys(q).length && !nq(k)) return `${nome}: escolha quantas questões de cada (−/+), ou remova.`;
      for (const [x, n] of Object.entries(q)) { const l = linhasDo(tipo).find(y => y.k === x); if (l && n > l.disp) return `${nome}: "${l.nome}" pede ${n}, mas só há ${l.disp}${tipo === "web" && webSub.size ? " com os assuntos marcados" : ""}.`; }
    }
    return "";
  }
  // devolve a mensagem de erro (ou "") para o pedido atual
  function problema() {
    const nAlt = Number($f("NAlt").value || 0), nDiss = Number($f("NDiss").value || 0), d = disponiveis();
    if (travado || !carregado()) return "";
    if (!bancosMarcados().length && nAlt + nDiss > 0) return "Nenhum tema com questões para a matéria e as capacidades marcadas. Marque outras capacidades ou use + Adicionar bancos.";
    if (nAlt > d.alternativa) return `Faltam questões de alternativa: a prova pede ${nAlt}, mas os bancos/temas marcados só têm ${d.alternativa}. Marque mais temas ou diminua as alternativas.`;
    const nSql = nq("Sql"), nWeb = nq("Web");
    if (!$f("SemLimite").checked && somaTudo() !== Number($f("Total").value || 0)) return `A soma (${somaTudo()}) não bate com o total (${Number($f("Total").value || 0)}): ajuste os números ou marque "Não definir limite".`;
    if (!somaTudo()) return "A prova precisa de pelo menos uma questão.";
    const faltaPrat = problemaPraticas(); if (faltaPrat) return faltaPrat;
    if (nDiss > d.dissertativa) return `Faltam dissertativas: a prova pede ${nDiss}, mas os bancos/temas marcados só têm ${d.dissertativa}. Marque mais temas ou diminua as dissertativas.`;
    return "";
  }
  function atualizar() {
    topicosPlano.aoMudarMateria();
    const nAlt = Number($f("NAlt").value || 0), nDiss = Number($f("NDiss").value || 0);
    desenharPraticos();
    $f("Total").disabled = $f("SemLimite").checked || travado;
    const el = $f("TemasResumo");
    if (!carregado()) { el.textContent = ""; el.classList.remove("erro"); return; }
    if (!$f("Materia").value && !bancosMarcados().length) { el.textContent = ""; el.classList.remove("erro"); return; }
    const prob = problema(), bs = bancosMarcados();
    const nomes = bs.map(b => bancosCache.find(x => x.id === b)?.nome || b);
    el.textContent = (bs.length ? `${bs.length === 1 ? "1 banco" : `${bs.length} bancos`} (${nomes.join(" + ")}) · disponíveis: ${textoContagem(disponiveis())}.` : "Nenhum banco marcado.") + (prob ? " ⚠ " + prob : "");
    el.classList.toggle("erro", !!prob);
  }
  // carrega os temas de todos os bancos e desenha a lista. selecao (Map bancoId -> Set|null) substitui as marcações;
  // sem selecao mantém as do professor (bancos apagados saem)
  function carregarTemas(selecao = null) {
    if (selecao) { sel = selecao; abertos = new Set(sel.keys()); }
    for (const b of [...sel.keys()]) if (!bancosCache.some(x => x.id === b)) sel.delete(b);
    if (!bancosCache.length) { $f("Temas").innerHTML = `<p class="pequeno">Nenhum banco ainda. Importe um na aba <b>Bancos de questões</b>.</p>`; atualizar(); return Promise.resolve(); }
    desenharTemas();
    carregando = Promise.all(bancosCache.map(b => questoesDoBanco(b.id)
      .then(qs => { contagens[b.id] = contarPorTema(qs); })
      .catch(() => { contagens[b.id] = "erro"; })))
      .then(() => {
        // "todos" (null) vira a lista completa de temas do banco
        for (const [b, s] of sel) if (s === null) sel.set(b, new Set(temasDe(b)));
        opcoesMateria();
        selecaoAuto();
        desenharTemas();
        topicosPlano.redesenhar();
      });
    return carregando;
  }
  const marcadoTema = (b, t) => !!sel.get(b)?.has?.(t);
  // questões do tópico em todos os bancos da mesma matéria (só as aprovadas; duplicados já ficam de fora)
  const totalDoTema = (b, t) => { const m = chaveTexto(bancosCache.find(x => x.id === b)?.materia); return bancosCache.filter(x => chaveTexto(x.materia) === m).reduce((n, x) => n + (questoesCache[x.id] || []).filter(q => temaDe(q) === t && contaNoMinimo(q)).length, 0); };
  const casa = (txt, busca) => !busca || txt.toLocaleLowerCase("pt-BR").includes(busca);
  // temas visíveis com os filtros atuais: [{ b, t }]
  function temasVisiveis() {
    const busca = $f("TemasBusca").value.trim().toLocaleLowerCase("pt-BR"), so = $f("TemasSoMarcados").checked, filtroMat = $f("Materia").value, r = [];
    for (const banco of bancosCache) {
      if (!bancoVisivel(banco, filtroMat)) continue;
      const nomeCasa = casa(banco.nome || "", busca);
      for (const t of temasDe(banco.id)) if ((nomeCasa || casa(t, busca)) && (!so || marcadoTema(banco.id, t)) && (marcadoTema(banco.id, t) || !foraDasCaps(banco.id, t))) r.push({ b: banco.id, t });
    }
    return r;
  }
  const checkTema = (b, t, extra = "") => `<label class="check"><input type="checkbox" data-b="${b}" value="${esc(t)}"${marcadoTema(b, t) ? " checked" : ""}${travado ? " disabled" : ""}><span><b>${esc(t)}</b>${extra}${marcadoTema(b, t) && totalDoTema(b, t) < minimoTopico ? ` <span class="tag aviso" title="Meta: ${minimoTopico} questões por tópico. Com poucas questões, alunos recebem as mesmas perguntas.">⚠ tópico pequeno: ${totalDoTema(b, t)} de ${minimoTopico}</span>` : ""}${capsMarcadas.size && !capsDoTema(bancosCache.find(x => x.id === b), t)?.length ? ` <span class="tag" title="Ligue este tema às capacidades em Bancos de questões → 🔗 Capacidades">sem capacidade definida</span>` : ""} <span class="pequeno">— ${textoContagem(contagens[b][t])}</span></span></label>`;
  function desenharTemas() {
    const box = $f("Temas"), topo = box.scrollTop;
    const busca = $f("TemasBusca").value.trim(), so = $f("TemasSoMarcados").checked, vis = temasVisiveis();
    const nomeBanco = b => bancosCache.find(x => x.id === b)?.nome || b;
    let h = "";
    if ($f("TemasVisao").value === "juntos") {
      vis.sort((x, y) => ordemNatural(x.t, y.t) || ordemNatural(nomeBanco(x.b), nomeBanco(y.b)));
      h = vis.length ? `<div class="lista-temas">${vis.map(({ b, t }) => checkTema(b, t, ` <span class="tag banco-tag">${esc(nomeBanco(b))}</span>`)).join("")}</div>` : "";
    } else {
      const filtroMat = $f("Materia").value;
      const bancosFiltrados = bancosCache.filter(b => bancoVisivel(b, filtroMat));
      const bancoPorGrupo = banco => {
        const b = banco.id, c = contagens[b], dele = vis.filter(v => v.b === b);
        if ((busca || so) && c && !dele.length) return "";
        if (so && !c && !sel.get(b)?.size && sel.get(b) !== null) return "";
        const todos = temasDe(b), n = sel.get(b)?.size || 0, aberto = abertos.has(b) || !!busca;
        const tot = c && c !== "erro" ? Object.values(c).reduce((s, x) => ({ alternativa: s.alternativa + x.alternativa, dissertativa: s.dissertativa + x.dissertativa }), { alternativa: 0, dissertativa: 0 }) : null;
        const mostraMat = !filtroMat && banco.materia;   // matéria no cabeçalho do banco quando não há grupo
        return `<div class="grupo-banco${n ? " marcado" : ""}" data-grupo="${b}">
          <div class="banco-cab">
            <label class="check"><input type="checkbox" data-banco="${b}"${todos.length && n === todos.length ? " checked" : ""}${!todos.length || travado ? " disabled" : ""}>
              <span><b>${esc(banco.nome)}</b>${filtroMat && chaveTexto(banco.materia) !== chaveTexto(filtroMat) ? ` <span class="tag nota">de ${esc(banco.materia || "outra matéria")}</span>` : ""}</span></label>
            <span class="pequeno banco-info">${!c ? "carregando…" : c === "erro" ? "⚠ não carregou" : `${n}/${todos.length} temas · ${textoContagem(tot)}`}</span>
            ${todos.length ? `<button type="button" class="leve mini" data-abrir="${b}" aria-expanded="${aberto}" aria-label="${aberto ? "Recolher" : "Mostrar"} temas de ${esc(banco.nome)}">${aberto ? "▾ temas" : "▸ temas"}</button>` : ""}
          </div>
          ${aberto && dele.length ? `<div class="lista-temas">${dele.map(({ t }) => checkTema(b, t)).join("")}</div>` : ""}
        </div>`;
      };
      if (!filtroMat) {
        // agrupar por matéria
        const materias = [...new Set(bancosFiltrados.map(b => b.materia || ""))].sort((a, v) => a.localeCompare(v, "pt-BR"));
        for (const mat of materias) {
          const grupo = bancosFiltrados.filter(b => (b.materia || "") === mat).map(bancoPorGrupo).join("");
          if (!grupo) continue;
          if (mat) h += `<div class="grupo-materia-cab">${esc(mat)}</div>`;
          h += grupo;
        }
      } else {
        h += bancosFiltrados.map(bancoPorGrupo).join("");
      }
    }
    box.innerHTML = h || ($f("Materia").value ? `<p class="pequeno">Nenhum banco de ${esc($f("Materia").value)}${busca || so ? " com esse filtro" : ""}. Importe em Bancos de questões.</p>` : `<p class="pequeno">Escolha a <b>matéria</b> no topo para ver os bancos dela.</p>`);
    box.scrollTop = topo;
    box.querySelectorAll("input[data-banco]").forEach(x => {
      const n = sel.get(x.dataset.banco)?.size || 0;
      x.indeterminate = n > 0 && n < temasDe(x.dataset.banco).length;
      x.onchange = () => {
        const b = x.dataset.banco;
        sel.set(b, x.checked ? new Set(temasDe(b)) : new Set());
        if (x.checked) abertos.add(b);
        desenharTemas();
      };
    });
    box.querySelectorAll("input[data-b]").forEach(x => x.onchange = () => {
      const b = x.dataset.b, s = sel.get(b) instanceof Set ? sel.get(b) : new Set();
      x.checked ? s.add(x.value) : s.delete(x.value); sel.set(b, s);
      sincronizarBanco(b);
    });
    box.querySelectorAll("[data-abrir]").forEach(x => x.onclick = () => {
      const b = x.dataset.abrir; abertos.has(b) ? abertos.delete(b) : abertos.add(b);
      desenharTemas(); box.querySelector(`[data-abrir="${b}"]`)?.focus();
    });
    atualizar();
  }
  // depois de marcar um tema: atualiza só o cabeçalho do banco (sem redesenhar, para não perder o foco)
  function sincronizarBanco(b) {
    const box = $f("Temas"), n = sel.get(b)?.size || 0, todos = temasDe(b);
    const cb = box.querySelector(`input[data-banco="${b}"]`);
    if (cb) { cb.checked = todos.length > 0 && n === todos.length; cb.indeterminate = n > 0 && n < todos.length; }
    const g = box.querySelector(`[data-grupo="${b}"]`);
    if (g) {
      g.classList.toggle("marcado", n > 0);
      const info = g.querySelector(".banco-info"); if (info) info.textContent = info.textContent.replace(/^\d+\/\d+ temas/, `${n}/${todos.length} temas`);
    }
    atualizar();
  }
  // marca/desmarca todos os temas visíveis com o filtro atual
  function marcarVisiveis(marcar) {
    for (const { b, t } of temasVisiveis()) {
      const s = sel.get(b) instanceof Set ? sel.get(b) : new Set();
      marcar ? s.add(t) : s.delete(t); sel.set(b, s);
      if (marcar) abertos.add(b);
    }
    desenharTemas();
  }
  // aulas do sistema de aulas (as da matéria que têm slides prontos; as marcadas aparecem sempre)
  async function desenharAulas() {
    const lista = $f("AulaLista"), unidade = unidadeDaMateria($f("Materia").value)?.id;
    try { await listarAulasCache(); } catch (e) { lista.innerHTML = `<p class="pequeno erro-texto" style="margin:0">Não consegui listar as aulas. ${esc(traduzirErro(e))}</p>`; return; }
    const marcada = id => aulasMarcadas.some(a => a.id === id);
    const doBanco = aulasCache.filter(a => marcada(a.id) || (a.deckId && unidade && a.unidade === unidade))
      .sort((a, b) => String(b.data || "").localeCompare(String(a.data || "")));
    const todas = [...doBanco, ...aulasMarcadas.filter(a => !aulasCache.some(x => x.id === a.id))];
    lista.innerHTML = todas.length ? todas.map(a => `<div class="mat-cartao${marcada(a.id) ? " ativo" : ""}"><label class="check" style="margin:0;flex:1"><input type="checkbox" value="${esc(a.id)}"${marcada(a.id) ? " checked" : ""}> <span><b>${esc(a.titulo)}</b><small>${esc([a.turmaNome, String(a.data || "").split("-").reverse().join("/")].filter(Boolean).join(" · "))}</small></span></label><button type="button" class="leve mini" data-veraula="${esc(a.id)}" title="Ver como o aluno vai ver">Ver</button></div>`).join("")
      : `<p class="pequeno" style="margin:0">${unidade ? "Nenhuma aula com slides prontos nesta matéria." : "Escolha a matéria no topo para ver as aulas dela."}</p>`;
    const achar = id => { const a = aulasCache.find(x => x.id === id); return a ? resumoDaAula(a) : aulasMarcadas.find(x => x.id === id); };
    lista.querySelectorAll("input[type=checkbox]").forEach(c => c.onchange = () => {
      aulasMarcadas = c.checked ? [...aulasMarcadas.filter(a => a.id !== c.value), achar(c.value)] : aulasMarcadas.filter(a => a.id !== c.value);
      desenharAulas(); previaMaterial();
    });
    lista.querySelectorAll("[data-veraula]").forEach(b => b.onclick = () => verAula(achar(b.dataset.veraula)));
  }
  // lista de PDFs enviados, com caixa de marcar (vários por prova). selecionados = null mantém as marcações
  async function opcoesMaterial(selecionados = null) {
    if (selecionados) matMarcados = [...selecionados];
    desenharAulas();
    try { await listarMateriaisCache(); } catch (e) { /* sem materiais */ }
    desenharMateriais();
  }
  // matéria do material: a gravada; senão, a das somativas que já usaram o PDF (palpite)
  function materiaDoMaterial(m) {
    if (m.materia) return m.materia;
    const usos = provasCache.filter(p => (p.materiaisConsultaIds || []).includes(m.id) && p.materia).map(p => p.materia);
    return usos.sort((a, b) => usos.filter(x => x === b).length - usos.filter(x => x === a).length)[0] || "";
  }
  function desenharMateriais() {
    const todos = [...materiaisCache].sort((a, b) => ordemNatural(a.titulo, b.titulo));
    const apagados = matMarcados.filter(id => !materiaisCache.some(m => m.id === id));
    // só os PDFs da matéria da prova (marcados aparecem sempre); os outros ficam em "Ver materiais de outras matérias"
    const mat = $f("Materia").value, daMat = m => (!!mat && chaveTexto(materiaDoMaterial(m)) === chaveTexto(mat)) || matMarcados.includes(m.id);
    const lista = todos.filter(daMat), outros = todos.filter(m => !daMat(m)), semMat = todos.filter(m => !m.materia);
    const cartao = m => `<div class="mat-cartao${matMarcados.includes(m.id) ? " ativo" : ""}"><label class="check" style="margin:0;flex:1"><input type="checkbox" value="${m.id}"${matMarcados.includes(m.id) ? " checked" : ""}> <span><b>${esc(m.titulo)}</b><small>PDF · ${tamanhoTexto(m.tamanho)}${m.materia ? "" : materiaDoMaterial(m) ? ` · ${esc(materiaDoMaterial(m))}?` : " · sem matéria"}</small></span></label><button type="button" class="leve mini" data-vermat="${m.id}" title="Ver como o aluno vai ver">Ver</button></div>`;
    $f("MatBlocoTit").textContent = mat ? `Slides de ${mat}` : "Slides";
    $f("MatLista").innerHTML = (lista.length ? lista.map(cartao).join("") : `<p class="pequeno" style="margin:0">${mat ? `Nenhum material de <b>${esc(mat)}</b> ainda. Use <b>Enviar PDF</b>.` : "Escolha a matéria no topo para ver os PDFs dela."}</p>`) +
      apagados.map(id => `<div class="mat-cartao ativo"><label class="check" style="margin:0;flex:1"><input type="checkbox" value="${esc(id)}" checked> <span class="erro-texto">PDF excluído — desmarque</span></label></div>`).join("");
    $f("MatOutros").innerHTML = outros.map(cartao).join("");
    $f("MatOutrosTit").textContent = `Ver materiais de outras matérias (${outros.length})`;
    $f("MatOutrosBox").classList.toggle("oculto", !outros.length);
    $f("MatSemMateria").classList.toggle("oculto", !semMat.length);
    $f("MatSemMateria").innerHTML = semMat.length ? `<span>${semMat.length === 1 ? "1 PDF ainda está" : `${semMat.length} PDFs ainda estão`} sem matéria. Isso se resolve uma vez só, numa tela própria, e não dentro de cada prova.</span><button type="button" class="leve mini" data-orgmat>Organizar materiais</button>` : "";
    const raiz = $f("MatLista").closest("fieldset");
    raiz.querySelectorAll(".mat-cartao input[type=checkbox]").forEach(c => c.onchange = () => {
      matMarcados = c.checked ? [...matMarcados.filter(x => x !== c.value), c.value] : matMarcados.filter(x => x !== c.value);
      desenharMateriais();
    });
    raiz.querySelectorAll("[data-vermat]").forEach(b => b.onclick = () => verMaterial(b.dataset.vermat));
    raiz.querySelectorAll("[data-orgmat]").forEach(b => b.onclick = () => organizarMateriais(desenharMateriais));
    previaMaterial();
  }
  // ids marcados, na ordem em que o aluno vê as abas (título em ordem natural: "Aula 2" antes de "Aula 10")
  function idsMarcados() {
    const tit = id => materiaisCache.find(m => m.id === id)?.titulo ?? "\uffff";
    return [...matMarcados].sort((a, b) => ordemNatural(tit(a), tit(b)));
  }
  function previaMaterial() {
    const n = matMarcados.length;
    const na = aulasMarcadas.length;
    $f("MatUrl").disabled = n + na > 0;
    const url = n + na ? "" : $f("MatUrl").value.trim(), conv = converterLinkMaterial(url), el = $f("MatPrevia");
    if (na) { el.innerHTML = `🖥 ${na === 1 ? "1 aula" : `${na} aulas`}${n ? ` e ${n === 1 ? "1 PDF" : `${n} PDFs`}` : ""}: o aluno abre dentro da prova${n + na > 1 ? " e troca pelas abas no topo do painel" : ""}.`; return; }
    if (n) { el.innerHTML = `📄 ${n === 1 ? "1 PDF" : `${n} PDFs`}: o aluno lê num leitor dentro da prova (◀ ▶ para passar os slides, zoom)${n > 1 ? " e troca de PDF pelas abas no topo do painel" : ""}.` + ($f("MatUrl").value.trim() ? " O link externo é ignorado." : ""); return; }
    if (!url) { el.textContent = ""; return; }
    if (!/^https:\/\//.test(conv)) { el.innerHTML = `⚠ Use um link que comece com <b>https://</b>.`; return; }
    el.innerHTML = conv !== url ? `Será salvo no formato para exibir na prova: <span class="mono">${esc(conv)}</span>` : `Link salvo como está.`;
  }
  // limite de saídas: só sem troca de aba permitida; "perder questão" só em "uma por vez"
  function atualizarLimite() {
    const troca = $f("PermitirTrocaAba").checked, todas = $f("Modo").value === "todas", semPerder = todas || $f("Voltar").checked;
    $f("MaxTrocas").disabled = troca; $f("AcaoExceder").disabled = troca; $f("SegVolta").disabled = troca;
    $f("ColarVida").disabled = troca || $f("PermitirColar").checked;
    $f("AcaoExceder").querySelector("option[value=perderQuestao]").disabled = semPerder;
    if (semPerder && $f("AcaoExceder").value === "perderQuestao") $f("AcaoExceder").value = "encerrar";
    $f("LimiteDica").textContent = troca ? "Com troca de aba permitida não há vidas nem punição (as trocas só são contadas)."
      : semPerder ? "Perde 1 vida: trocar de aba/janela (Alt+Tab) ou sair da tela cheia. Com todas as questões na página ou com ir e voltar, quando as vidas acabam a prova é encerrada."
      : "Perde 1 vida: trocar de aba/janela (Alt+Tab) ou sair da tela cheia.";
  }
  // liga os eventos (chamar depois que o HTML estiver na página)
  function ligar() {
    $f("TemasBusca").oninput = $f("TemasVisao").onchange = $f("TemasSoMarcados").onchange = desenharTemas;
    $f("TemasMarcar").onclick = () => marcarVisiveis(true);
    $f("TemasDesmarcar").onclick = () => marcarVisiveis(false);
    $f("NAlt").oninput = $f("NDiss").oninput = () => { modeloSel = ""; atualizar(); };
    $f("Total").oninput = () => { modeloSel = ""; aoMudarTotal(); atualizar(); };
    $f("SemLimite").onchange = () => { if (!$f("SemLimite").checked) $f("Total").value = somaTudo(); atualizar(); };
    // − e + dos campos de número (total, alternativas, dissertativas)
    $f("Total").closest("fieldset").addEventListener("click", e => {
      const bt = e.target.closest(".qb-teo [data-d], .qb-total [data-d]"); if (!bt || travado) return;
      const campo = bt.closest("[data-step]").dataset.step, i = $f(campo), min = campo === "Total" ? 1 : 0;
      if (i.disabled) return;
      i.value = Math.max(min, Number(i.value || 0) + Number(bt.dataset.d)); modeloSel = "";
      if (campo === "Total") aoMudarTotal();
      atualizar();
    });
    $f("MatUrl").oninput = previaMaterial;
    // vários de uma vez: cada PDF recebe o nome do arquivo como título e já entra marcado
    $f("MatUpload").onchange = async () => {
      const files = [...$f("MatUpload").files]; $f("MatUpload").value = "";
      let ok = 0;
      for (const file of files) {
        const r = await enviarPdf(file, "", $f("MatEnvio"), $f("Materia").value);
        if (r) { ok++; matMarcados = [...matMarcados.filter(x => x !== r.id), r.id]; }
      }
      if (files.length > 1) $f("MatEnvio").textContent = `✅ ${ok} de ${files.length} PDFs enviados.`;
      await opcoesMaterial();
    };
    $f("PermitirTrocaAba").onchange = $f("Modo").onchange = $f("Voltar").onchange = $f("PermitirColar").onchange = atualizarLimite;
    atualizarLimite();
    $f("GerarCodigo").onclick = () => { $f("Codigo").value = gerarCodigo(); };
    $f("Codigo").onblur = () => { $f("Codigo").value = normalizarCodigo($f("Codigo").value); };
    opcoesSemestre();
    $f("Semestre").onchange = () => { semestreMexido = true; };
    $f("Turma").addEventListener("change", opcoesMateria);
    $f("Materia").onchange = () => { autoSel = true; bancosExtras = new Set(); bancosFora = new Set(); topicosPlano.aoMudarMateria(); selecaoAuto(); desenharTemas(); desenharMateriais(); desenharAulas(); };
    $f("PcBlocos").addEventListener("change", () => { autoSel = true; });
    topicosPlano.ligar(); topicosPlano.definir();
    $f("Turma").addEventListener("change", topicosPlano.aoMudarMateria);
    $f("Titulo").addEventListener("input", () => topicosPlano.aoMudarDataTitulo());
    $f("Data").onchange = () => { const d = $f("Data").value; if (d && !semestreMexido) { opcoesSemestre(semestreDe(d)); opcoesMateria(); } topicosPlano.aoMudarDataTitulo(); };
  }
  // semestre (os de perto do atual + o da prova) e matérias sugeridas (planos da turma/semestre, depois as dos bancos)
  let semestreMexido = false;
  function opcoesSemestre(atual) {
    const base = semestreDe(), lista = [...new Set([-2, -1, 0, 1, 2].map(d => semestreVizinho(base, d)).concat(atual || base))].sort().reverse();
    $f("Semestre").innerHTML = lista.map(s => `<option value="${s}">${rotuloSemestre(s)}${s === base ? " (atual)" : ""}</option>`).join("");
    $f("Semestre").value = atual || base;
  }
  function opcoesMateria() {
    const doCurso = PLANO_CURSO.unidades.map(u => u.nome);
    const dosBancos = bancosCache.map(b => b.materia).filter(Boolean);
    const chave = s => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
    const vistas = new Set(doCurso.map(chave));
    const extras = dosBancos.filter(m => !vistas.has(chave(m)));
    const materias = [...doCurso, ...extras].sort((a, b) => a.localeCompare(b, "pt-BR"));
    const atual = $f("Materia").value;
    // matérias do semestre do curso em que a turma está vêm primeiro
    const sc = semestreCursoAtual(turmasCache.find(x => x.id === $f("Turma").value))?.n || 0;
    const daTurma = sc ? new Set(unidadesDoSemestre(sc).map(u => u.nome)) : new Set();
    const opt = m => `<option value="${esc(m)}">${esc(m)}</option>`;
    // turma com semestre: SÓ as matérias desse semestre (a matéria já salva na prova continua, para não perder)
    const turmaId = $f("Turma").value, minhas = minhasMaterias(turmaId, eu?.email || "");
    const ehAtual = m => !!atual && chaveTexto(m) === chaveTexto(atual);
    // entram as minhas (mesmo fora do semestre) e saem as que são de outro professor nesta turma
    const lista = materias.filter(m => ehAtual(m) || minhas.includes(m) || ((!daTurma.size || daTurma.has(m)) && !outroDono(turmaId, m, eu)));
    $f("Materia").innerHTML = `<option value="">— Escolha a matéria —</option>` + lista.map(opt).join("");
    $f("SemTurma").textContent = sc ? `Matérias do ${sc}º semestre (turma).` : $f("Turma").value ? "Turma sem semestre do curso definido: aparecem todas (defina em Somativas, na aba da turma)." : "Escolha a turma para ver só as matérias do semestre dela.";
    if (minhas.length) $f("SemTurma").textContent = `Do sistema de aulas: você é professor de ${minhas.join(", ")} nesta turma.`;
    if (materias.some(m => m === atual)) $f("Materia").value = atual;
    else if (minhas.length === 1) $f("Materia").value = minhas[0];
  }
  // select de turmas; prova antiga com turma em texto livre ganha uma opção própria para não perder o nome
  function opcoesTurma(p = {}) {
    let h = `<option value="">— escolha a turma —</option>` + turmasCache.map(t => `<option value="${t.id}">${esc(nomeTurma(t))} (${alunosDaTurma(t).length} alunos)</option>`).join("");
    if (!p.turmaId && p.turma) h += `<option value="${LEGADO}">${esc(p.turma)} — texto antigo, sem lista (nenhum aluno vê: escolha a turma)</option>`;
    $f("Turma").innerHTML = h;
    $f("Turma").value = p.turmaId && turmasCache.some(t => t.id === p.turmaId) ? p.turmaId : (!p.turmaId && p.turma ? LEGADO : "");
    turmaLegada = p.turma || "";
  }
  // trava bancos, número de questões, dissertativas e temas (prova que já tem tentativas de alunos)
  function travar(motivo) {
    travado = true;
    ["NAlt", "NDiss", "NSql", "NWeb", "NDiag", "Total", "SemLimite", "AtivaSql", "AtivaWeb", "AtivaDiag", "TemasMarcar", "TemasDesmarcar"].forEach(s => $f(s).disabled = true);
    $f("Temas").querySelectorAll("input").forEach(x => x.disabled = true);
    $f("Trava").innerHTML = motivo; $f("Trava").classList.remove("oculto");
    atualizar();
  }
  let dadosAtuais = {};   // prova em edição (para achar a matéria do banco quando o sorteio está travado)
  function preencher(p) {
    dadosAtuais = p;
    $f("Titulo").value = p.titulo || ""; opcoesTurma(p); $f("Codigo").value = p.codigoAcesso || "";
    opcoesSemestre(semestreDaProva(p)); semestreMexido = !!p.semestre;
    const mat = p.materia || ""; $f("Materia").value = mat;
    if (mat && !$f("Materia").value) {   // matéria da prova não está no select: adiciona como opção
      const opt = document.createElement("option"); opt.value = mat; opt.textContent = mat;
      $f("Materia").appendChild(opt); $f("Materia").value = mat;
    }
    $f("Data").value = p.dataProva || ""; opcoesMateria();
    topicosPlano.definir(p.planoCurso);
    // provas antigas só têm o total (nQuestoes) e as dissertativas
    $f("NSql").value = p.nSql ?? 0; $f("NWeb").value = p.nWeb ?? 0; $f("NDiag").value = p.nDiagramas ?? 0;
    $f("AtivaSql").checked = Number(p.nSql) > 0; $f("AtivaWeb").checked = Number(p.nWeb) > 0; $f("AtivaDiag").checked = Number(p.nDiagramas) > 0;
    tiposDiag = Array.isArray(p.tiposDiagrama) && p.tiposDiagrama.length ? new Set(p.tiposDiagrama) : null;
    qtdSql = {};
    // perguntas de SQL (tarefas por pergunta); somativa antiga (só a quantidade/categoria) vira perguntas de 3 tarefas de qualquer tipo
    sqlPerg = Array.isArray(p.sqlPerguntas) ? p.sqlPerguntas.map(x => Array.isArray(x?.tarefas) ? [...x.tarefas] : []) : Array.from({ length: Number(p.nSql || 0) }, () => ["qualquer", "qualquer", "qualquer"]); qtdWeb = p.webModelos && typeof p.webModelos === "object" ? { ...p.webModelos } : {}; webSub = new Set(p.webTags || []);
    qtdDiag = p.diagramasPorTipo && typeof p.diagramasPorTipo === "object" ? { ...p.diagramasPorTipo } : (tiposDiag?.size === 1 && Number(p.nDiagramas) ? { [[...tiposDiag][0]]: Number(p.nDiagramas) } : {});
    $f("SemLimite").checked = false; $f("Total").value = p.nQuestoes ?? 10;
    praticasPendentes = p; autoSel = false; bancosExtras = new Set(); bancosFora = new Set();
    $f("NDiss").value = p.nDissertativas ?? 0; $f("NAlt").value = p.nAlternativas ?? Math.max(0, (p.nQuestoes ?? 10) - (p.nDissertativas ?? 0) - Number(p.nSql || 0) - Number(p.nWeb || 0) - Number(p.nDiagramas || 0));
    praticoAntes = pratico(); modeloSel = ""; outrasMat = false;
    $f("Tempo").value = p.tempoMinutos || 0;
    $f("Modo").value = p.modoExibicao === "todas" ? "todas" : "uma";
    $f("Voltar").checked = p.permitirVoltar === true;
    $f("PermitirTrocaAba").checked = p.permitirTrocaAba === true; $f("PermitirColar").checked = p.permitirColar === true;
    $f("MatTitulo").value = p.materialConsultaTitulo || ""; $f("MatUrl").value = p.materialConsultaUrl || "";
    aulasMarcadas = Array.isArray(p.aulasConsulta) ? [...p.aulasConsulta] : [];
    opcoesMaterial(idsConsulta(p));
    $f("MaxTrocas").value = p.maxTrocasDeAba || 0; $f("AcaoExceder").value = p.acaoAoExceder === "perderQuestao" ? "perderQuestao" : "encerrar";
    $f("ColarVida").checked = p.colarTiraVida !== false;
    $f("SegVolta").value = p.segundosVolta ?? 5;
    $f("Dicas").checked = Number(p.dicasMax || 0) > 0; $f("DicasMax").value = Number(p.dicasMax || 0) > 0 ? p.dicasMax : 3;
    { const v = p.entradaAte?.toDate ? dataHoraLocal(p.entradaAte.toDate()) : ""; $f("EntradaAteData").value = v.slice(0, 10); $f("EntradaAteHora").value = v.slice(11, 16); }
    $f("IaAuto").checked = p.iaAutomatica !== false;
    previaMaterial(); atualizarLimite();
  }
  // lê e valida; devolve { erro } ou { dados }
  async function ler() {
    const titulo = $f("Titulo").value.trim();
    const nAlt = Math.max(0, Math.round(Number($f("NAlt").value || 0))), nDiss = Math.max(0, Math.round(Number($f("NDiss").value || 0))), nSql = nq("Sql"), nWeb = nq("Web"), nDiag = nq("Diag"), n = nAlt + nDiss + nSql + nWeb + nDiag;
    if (!titulo) return { erro: "Preencha o título." };
    if (!travado && !$f("Materia").value) return { erro: "Escolha a matéria." };
    if (!turmaEscolhida().turmaId) return { erro: "Escolha a turma da prova. Só os alunos dessa turma veem a prova." };
    if (!travado && !n) return { erro: "A prova precisa de pelo menos uma questão." };
    if (!travado) { if (!carregando) await carregarTemas(); else await carregando; }   // garante a contagem dos bancos
    const bancoIds = bancosMarcados();
    if (!travado && !bancoIds.length && nAlt + nDiss > 0) return { erro: "Marque pelo menos um banco de questões." };
    const prob = problema();
    if (prob) { atualizar(); return { erro: prob }; }
    const arquivos = idsMarcados();
    const urlBruta = arquivos.length || aulasMarcadas.length ? "" : $f("MatUrl").value.trim(), url = converterLinkMaterial(urlBruta);
    if (url && !/^https:\/\//.test(url)) return { erro: "O link do material de consulta precisa começar com https://." };
    const tp = topicosPlano.ler();
    if (tp.erro) return { erro: tp.erro };
    const materia = $f("Materia").value.trim() || (bancosCache.find(x => x.id === (bancoIds[0] || bancosDaProva(dadosAtuais)[0]))?.materia || "").trim();
    const dono = outroDono(turmaEscolhida().turmaId, materia, eu);
    if (dono) return { erro: `Nesta turma, ${materia} é do(a) professor(a) ${nomePessoa(dono)}. Só quem é o professor da matéria cria ou altera a somativa.` };
    const dados = {
      titulo, ...turmaEscolhida(), turmaTeste: ehTurmaTeste(turmaEscolhida().turmaId), codigoAcesso: normalizarCodigo($f("Codigo").value),
      semestre: $f("Semestre").value || semestreDe(), materia, dataProva: $f("Data").value || "", planoCurso: tp.valor,
      permitirVoltar: $f("Voltar").checked,
      tempoMinutos: Math.max(0, Math.round(Number($f("Tempo").value || 0))),
      modoExibicao: $f("Modo").value === "todas" ? "todas" : "uma",
      permitirTrocaAba: $f("PermitirTrocaAba").checked, permitirColar: $f("PermitirColar").checked,
      maxTrocasDeAba: $f("PermitirTrocaAba").checked ? 0 : Math.min(10, Math.max(0, Math.round(Number($f("MaxTrocas").value || 0)))),
      colarTiraVida: $f("ColarVida").checked,
      dicasMax: $f("Dicas").checked ? Math.min(10, Math.max(1, Math.round(Number($f("DicasMax").value || 3)))) : 0,
      segundosVolta: Math.min(120, Math.max(0, Math.round(Number($f("SegVolta").value || 0)))),
      entradaAte: $f("EntradaAteHora").value ? Timestamp.fromDate(new Date(`${$f("EntradaAteData").value || $f("Data").value || hojeISO()}T${$f("EntradaAteHora").value}`)) : null,
      iaAutomatica: $f("IaAuto").checked,
      acaoAoExceder: $f("Modo").value !== "todas" && !$f("Voltar").checked && $f("AcaoExceder").value === "perderQuestao" ? "perderQuestao" : "encerrar",
      // vários PDFs em materiaisConsultaIds; materialConsultaArquivoId (um PDF só) fica para provas antigas
      materialConsultaUrl: url, materiaisConsultaIds: arquivos, materialConsultaArquivoId: null,
      aulasConsulta: aulasMarcadas,
      materialConsultaTitulo: url || arquivos.length || aulasMarcadas.length ? ($f("MatTitulo").value.trim() || (arquivos.length === 1 && !aulasMarcadas.length ? materiaisCache.find(m => m.id === arquivos[0])?.titulo : "") || (!arquivos.length && aulasMarcadas.length === 1 ? aulasMarcadas[0].titulo : "") || "Material de consulta") : ""
    };
    // campos do sorteio: só entram se não estiverem travados
    // bancoId = o primeiro (as regras do Firestore e as tentativas antigas usam); temas = os do primeiro banco (compatibilidade)
    if (!travado) {
      const temasPorBanco = Object.fromEntries(bancoIds.map(b => [b, ordenarTemas([...sel.get(b)])]));   // todos marcados = lista completa
      const praticas = {};
      for (const [k, tipo] of Object.entries(TIPO_PRAT)) if (nq(k) && praticasSel[tipo].size) praticas[tipo] = Object.fromEntries([...praticasSel[tipo]].map(([b, ts]) => [b, ordenarTemas([...ts])]));
      // bancoId: o 1º da teoria (prova só prática: o 1º prático), porque as regras do Firestore conferem o banco da tentativa
      const bancoPrincipal = bancoIds[0] || Object.values(praticas).flatMap(o => Object.keys(o))[0] || null;
      Object.assign(dados, { praticas, bancoId: bancoPrincipal, bancoIds, temasPorBanco, temas: temasPorBanco[bancoIds[0]] || null, nQuestoes: n, nAlternativas: nAlt, nDissertativas: nDiss, nSql, nWeb, nDiagramas: nDiag, tiposDiagrama: nDiag && tiposDiag ? [...tiposDiag] : null, diagramasPorTipo: nDiag && Object.keys(qtdDiag).length ? { ...qtdDiag } : null,
        sqlPerguntas: nSql && sqlPerg.length ? sqlPerg.map(t => ({ tarefas: [...t] })) : null, sqlPorCategoria: null, webModelos: nWeb && Object.keys(qtdWeb).length ? { ...qtdWeb } : null, webSubtopicos: null, webTags: nWeb && webSub.size ? [...webSub] : null });
    }
    return { dados };
  }
  // turmaId + nome (o campo "turma" continua existindo para quem já usa p.turma)
  function turmaEscolhida() {
    const v = $f("Turma").value;
    if (v === LEGADO) return { turmaId: null, turma: turmaLegada };
    const t = turmasCache.find(x => x.id === v);
    return t ? { turmaId: t.id, turma: t.nome } : { turmaId: null, turma: "" };
  }
  // marcações da prova salva: Map bancoId -> Set de temas (null = todos)
  const selecaoDaProva = p => new Map(bancosTeoricos(p).map(b => [b, temasDoBanco(p, b)]));
  // nova prova a partir da aba Organização: turma, semestre, matéria, título e data já preenchidos
  async function preencherOrganizacao({ turmaId, semestre, materia, titulo, data, topicos = [] }) {
    if (turmaId) $f("Turma").value = turmaId;
    opcoesSemestre(semestre || semestreDe()); semestreMexido = !!semestre;
    $f("Materia").value = materia || ""; if (titulo) $f("Titulo").value = titulo; $f("Data").value = data || hojeISO();
    opcoesMateria(); topicosPlano.definir();
    // marca só os bancos dessa matéria
    const daMateria = bancosCache.filter(b => materia && chaveTexto(b.materia) === chaveTexto(materia)).map(b => b.id);
    // prova prevista no plano com tópicos: marca só esses tópicos (os bancos sem nenhum deles ficam de fora)
    const tops = new Set(topicos.map(chaveTexto));
    if (!daMateria.length) return;
    if (!tops.size) return carregarTemas(new Map(daMateria.map(b => [b, null])));
    const sel = new Map();
    for (const b of daMateria) {
      const s = new Set((await questoesDoBanco(b).catch(() => [])).map(temaDe).filter(t => tops.has(chaveTexto(t))));
      if (s.size) sel.set(b, s);
    }
    carregarTemas(sel.size ? sel : new Map(daMateria.map(b => [b, null])));
  }
  return { carregarTemas, selecaoDaProva, atualizar, ligar, travar, preencher, ler, opcoesTurma, opcoesMaterial, opcoesMateria, preencherOrganizacao };
}

naCarga(() => {
$("#formNovaProva").innerHTML = formProvaHTML("p");
});
let formNova = controleProva("p");
naCarga(() => {
formNova.ligar();
});

// resumo das opções de uma prova (tabela "Provas criadas")
function opcoesDaProvaHTML(p) {
  const t = [];
  t.push(p.modoExibicao === "todas" ? `<span class="tag">▤ todas na página</span>` : `<span class="tag">▭ uma por vez</span>`);
  t.push(p.permitirVoltar ? `<span class="tag nota" title="O aluno pode alterar as respostas até finalizar">↔ ir e voltar</span>` : `<span class="tag" title="Cada resposta enviada fica travada">→ sem voltar</span>`);
  if (p.permitirTrocaAba) t.push(`<span class="tag aviso" title="Sem tela cheia e sem aviso; as trocas continuam contadas">🔀 troca de aba permitida</span>`);
  if (p.codigoAcesso) t.push(`<span class="tag nota" title="Código de acesso (informe na sala)">🔑 ${esc(p.codigoAcesso)}</span>`);
  if (p.permitirColar) t.push(`<span class="tag aviso">📋 colar permitido</span>`);
  if (!p.permitirTrocaAba && Number(p.maxTrocasDeAba) > 0) t.push(`<span class="tag erro" title="Vidas: perde 1 ao trocar de aba ou sair da tela cheia${!p.permitirColar && p.colarTiraVida !== false ? " ou tentar colar" : ""}">❤️ ${Number(p.maxTrocasDeAba)} vida(s) · ${p.acaoAoExceder === "perderQuestao" && p.modoExibicao !== "todas" && !p.permitirVoltar ? "perde a questão" : "encerra"}</span>`);
  const pdfs = idsConsulta(p), aulas = p.aulasConsulta || [];
  if (aulas.length) t.push(`<span class="tag nota" title="${esc(aulas.map(a => a.titulo).join(" · "))}">🖥 ${aulas.length === 1 ? "aula na consulta" : `${aulas.length} aulas na consulta`}</span>`);
  if (pdfs.length) t.push(`<span class="tag nota" title="${esc(pdfs.map(id => materiaisCache.find(m => m.id === id)?.titulo || "PDF").join(" · "))}">📄 ${esc(p.materialConsultaTitulo || "consulta")}${pdfs.length > 1 ? ` (${pdfs.length} PDFs)` : ""}</span>`);
  else if (!aulas.length && p.materialConsultaUrl) t.push(`<span class="tag nota" title="${esc(p.materialConsultaUrl)}">📖 ${esc(p.materialConsultaTitulo || "consulta")}</span>`);
  return t.join(" ");
}

// ---------- lista de provas: pesquisa, filtros e agrupada por turma ----------
export let provasCache = [], filtroTurmaPendente = null;
const gruposFechados = new Set();   // turmas que o professor fechou (fica enquanto a página estiver aberta)
// visualização da página Somativas: "abas" (padrão) ou "tabela"; fica salva por pessoa (preferencias/{email})
let visaoProvas = localStorage.getItem("visaoSomativas") || "abas", turmaAba = null, materiaAba = "", prefCarregada = false;
export const recAbertas = new Set();   // só enquanto o professor está na tela: F5, trocar de menu ou voltar à página recolhe
naCarga(() => {
window.addEventListener("pageshow", e => { if (e.persisted && recAbertas.size) { recAbertas.clear(); desenharListaProvas(); } });
});
async function carregarPreferencias() {
  if (prefCarregada || !eu?.email) return; prefCarregada = true;
  try { const d = await getDoc(doc(db, "preferencias", eu.email.toLowerCase())); const v = d.data()?.visaoSomativas; if (v === "abas" || v === "tabela") { visaoProvas = v; localStorage.setItem("visaoSomativas", v); } }
  catch (e) { /* sem regra publicada ainda: fica a do navegador */ }
}
function salvarPreferencia(dados) {
  if (dados.visaoSomativas) localStorage.setItem("visaoSomativas", dados.visaoSomativas);
  if (eu?.email) setDoc(doc(db, "preferencias", eu.email.toLowerCase()), { ...dados, atualizadoEm: serverTimestamp() }, { merge: true }).catch(e => console.warn("preferência não salva", e));
}
let planosProvas = [];   // planos de ensino (turma + semestre + matéria): as matérias que a turma tem neste semestre
export async function carregarProvas() {
  await Promise.all([carregarPreferencias(), carregarVinculos()]);
  [, , planosProvas] = await Promise.all([listarBancos(), listarTurmas(), listarPlanos().catch(() => [])]);
  const turmaAntes = $("#pTurma").value;
  formNova.opcoesTurma();
  if (turmaAntes && [...$("#pTurma").options].some(o => o.value === turmaAntes)) $("#pTurma").value = turmaAntes;
  // redesenha bancos/temas mantendo as marcações do professor (a lista tem rolagem própria, não "pula" a tela)
  formNova.carregarTemas();
  formNova.opcoesMaterial(); formNova.opcoesMateria();
  const s = await lerArea(collection(db, "provas"));
  provasCache = s.docs.map(d => ({ id: d.id, ...d.data() }));
  desenharPrevistas(turmasCache).catch(e => console.warn("integração (previstas):", e));   // pré-cadastros do planejamento (Celso)
  // filtros de semestre e matéria
  const preencherSel = (sel, primeira, valores, rot = v => v) => {
    const antes = sel.value;
    sel.innerHTML = `<option value="">${primeira}</option>` + valores.map(v => `<option value="${esc(v)}">${esc(rot(v))}</option>`).join("");
    sel.value = valores.includes(antes) ? antes : "";
  };
  preencherSel($("#fpSemestre"), "📅 Todos os semestres", [...new Set(provasCache.map(semestreDaProva))].sort().reverse(), rotuloSemestre);
  const mats = new Map(); provasCache.forEach(p => { const m = materiaDaProva(p, bancosCache); if (m) mats.set(chaveTexto(m), m); });
  preencherSel($("#fpMateria"), "📚 Todas as matérias", [...mats.values()].sort((a, b) => a.localeCompare(b, "pt-BR")));
  // filtro de turma: turmas cadastradas + "sem turma"
  const sel = $("#fpTurma"), antes = filtroTurmaPendente ?? sel.value;
  if (filtroTurmaPendente) { turmaAba = filtroTurmaPendente; sp.turma = filtroTurmaPendente; }
  filtroTurmaPendente = null;
  sel.innerHTML = `<option value="">👥 Todas as turmas</option>` + turmasCache.map(t => `<option value="${t.id}">${esc(nomeTurma(t))}</option>`).join("") +
    (provasCache.some(p => !p.turmaId) ? `<option value="__sem">⚠ Sem turma</option>` : "");
  sel.value = [...sel.options].some(o => o.value === antes) ? antes : "";
  desenharProvas();
}
// ---------- PÁGINA SOMATIVAS: Abas por turma | Tabela · busca ----------
// turma → matéria → provas. A recuperação fica recolhida na linha da somativa de origem.
const sp = { busca: "", turma: "", mat: "", sit: "", agrupar: "turma" };
const jaAplicada = p => !!(p.encerradaEm || p.resultadosLiberados || p.recuperacaoIds?.length);
const plQ = (n, um, v) => `${n} ${n === 1 ? um : v}`;
function qtdProvaTexto(p) {
  const nAlt = p.nAlternativas ?? Math.max(0, Number(p.nQuestoes || 0) - Number(p.nDissertativas || 0) - Number(p.nSql || 0) - Number(p.nWeb || 0) - Number(p.nDiagramas || 0));
  const partes = [[nAlt, "alternativa", "alternativas"], [p.nDissertativas, "dissertativa", "dissertativas"], [p.nSql, "SQL físico", "SQL físico"], [p.nWeb, "página web", "páginas web"], [p.nDiagramas, "diagrama", "diagramas"]]
    .filter(([n]) => Number(n) > 0).map(([n, um, v]) => plQ(Number(n), um, v));
  return `${plQ(Number(p.nQuestoes || 0), "questão", "questões")}${partes.length ? " · " + partes.join(" + ") : ""}`;
}
const vidasDaProva = p => !p.permitirTrocaAba && Number(p.maxTrocasDeAba) > 0 ? Number(p.maxTrocasDeAba) : 0;
const metaProva = p => [p.dataProva ? dataCurta(p.dataProva) : "", qtdProvaTexto(p), Number(p.tempoMinutos) > 0 ? `${p.tempoMinutos} min` : "sem limite de tempo", vidasDaProva(p) ? plQ(vidasDaProva(p), "vida", "vidas") : ""].filter(Boolean).join(" · ");
const chipsProva = p => `<span class="chip ${p.liberada ? "ok" : "off"}">${p.liberada ? "● liberada" : "fechada"}</span>${p.resultadosLiberados ? `<span class="chip info">gabarito liberado</span>` : ""}`;
// botões sempre na mesma ordem: Liberar · Gerar recuperação (prova já aplicada) · Nota final (recuperação) · Alunos · ···
function botoesProva(p) {
  const itens = (podeNaProva(p) ? itemMenu({ i: p.resultadosLiberados ? "lock" : "unlock", t: p.resultadosLiberados ? "Ocultar gabarito" : "Liberar gabarito", attrs: `data-tg="resultadosLiberados" data-id="${p.id}"` })
      + itemMenu({ i: "edit", t: "Editar", attrs: `data-editar="${p.id}"` }) + (p.recuperacao ? itemMenu({ i: "users", t: "Adicionar aluno", attrs: `data-addrec="${p.id}"` }) : "") : "")
    + itemMenu({ i: "info", t: "Detalhes (bancos, temas, opções)", attrs: `data-detprova="${p.id}"` })
    + itemMenu({ i: "simulacao", t: "Testar como aluno", attrs: `data-testar="${p.id}"` })
    + itemMenu({ i: "refresh", t: "Excluir meu teste", attrs: `data-apagarteste="${p.id}"` })
    + (podeNaProva(p) && ehAdmin() ? "<hr>" + itemMenu({ i: "trash", t: "Excluir somativa", perigo: true, attrs: `data-del="${p.id}"` }) : "");
  return (podeNaProva(p) ? `<button class="${p.liberada ? "leve" : "ok"} mini" data-tg="liberada" data-id="${p.id}" title="${p.liberada ? "Ninguém mais começa nem continua" : jaAplicada(p) ? "Abre de novo para quem ainda não fez; quem já terminou não refaz" : "Os alunos da turma passam a ver e podem começar"}">${p.liberada ? "Encerrar prova" : jaAplicada(p) ? "Reabrir prova" : "Liberar prova"}</button>` : "")
    + (podeNaProva(p) && !p.recuperacao && !p.liberada ? `<button class="leve mini" data-recuperacao="${p.id}" title="Somativa de recuperação para quem tirou abaixo de ${NOTA_RECUPERACAO}">${p.recuperacaoIds?.length ? "Gerar outra recuperação" : "Gerar recuperação"}</button>` : "")
    + (p.recuperacao ? `<button class="leve mini" data-temasal="${p.id}" title="Os temas que cada aluno recebe nesta recuperação">Temas por aluno</button>` : "")
    + (podeNaProva(p) && p.recuperacao ? `<button class="leve mini" data-notafinal="${p.id}">Nota final</button>` : "")
    + (outroDono(p.turmaId, materiaDaProva(p, bancosCache), eu) ? `<span class="chip off" title="Matéria de outro professor nesta turma">só visualizar</span>` : `<button class="leve mini" data-alunos="${p.id}">Ver alunos</button>`) + (podeNaProva(p) ? botaoAuto(p).replace('class="leve"', 'class="leve mini"') : "") + menuHTML({ aria: `Mais ações: ${p.titulo}`, itensHTML: itens });
}
function desenharProvas() {
  const box = $("#listaProvas");
  $("#aba-provas > .toolbar")?.classList.add("oculto");   // a busca e os filtros agora ficam dentro da lista
  if (!provasCache.length) { box.innerHTML = vazio({ e: "📝", texto: "Nenhuma somativa ainda.", acao: podeEditar() ? `<button type="button" data-nova-prova>+ Criar a primeira somativa</button>` : "" }); box.querySelector("[data-nova-prova]")?.addEventListener("click", abrirFormNovaProva); return; }
  box.innerHTML = `<div class="sp-topo">
      <div class="visao-mini" role="group" aria-label="Como mostrar as somativas"><button type="button" data-visao="abas" class="${visaoProvas === "abas" ? "ativo" : ""}">Abas</button><button type="button" data-visao="tabela" class="${visaoProvas === "tabela" ? "ativo" : ""}">Tabela</button></div></div>
    <div class="sp-filtros" id="spFiltros"></div><div id="spLista"></div>`;
  box.querySelectorAll("[data-visao]").forEach(b => b.onclick = () => { visaoProvas = b.dataset.visao; salvarPreferencia({ visaoSomativas: visaoProvas }); desenharProvas(); });
  // busca (e, na tabela, os filtros) — desenhados uma vez; a lista redesenha sozinha
  const buscaHTML = `<label class="sp-busca">${ic("search", { size: 18 })}<input type="search" id="spBusca" placeholder="Pesquisar prova, turma ou matéria" value="${esc(sp.busca)}" aria-label="Pesquisar prova, turma ou matéria"></label>`;
  const base = provasCache;
  const nomeT = id => turmasCache.find(t => t.id === id)?.nome || "Sem turma";
  if (visaoProvas === "tabela") {
    const turmas = [...new Set(base.map(p => p.turmaId || ""))], mats = [...new Set(base.map(p => materiaDaProva(p, bancosCache) || "Sem matéria"))].sort((a, b) => a.localeCompare(b, "pt-BR"));
    const opt = (v, t, at) => `<option value="${esc(v)}"${v === at ? " selected" : ""}>${esc(t)}</option>`;
    $("#spFiltros").innerHTML = `<div class="sp-linha-filtros">${buscaHTML}
      <label class="sp-filtro"><span>Turma</span><select id="spTurma">${opt("", "Todas as turmas", sp.turma)}${turmas.map(t => opt(t, nomeT(t), sp.turma)).join("")}</select></label>
      <label class="sp-filtro"><span>Matéria</span><select id="spMat">${opt("", "Todas as matérias", sp.mat)}${mats.map(m => opt(m, m, sp.mat)).join("")}</select></label>
      <label class="sp-filtro"><span>Situação</span><select id="spSit">${opt("", "Todas", sp.sit)}${opt("liberada", "Liberadas", sp.sit)}${opt("fechada", "Fechadas", sp.sit)}${opt("gabarito", "Gabarito liberado", sp.sit)}</select></label>
      <button type="button" class="leve mini" id="spAgrupar">Agrupar por: ${({ turma: "turma", materia: "matéria", nada: "nada" })[sp.agrupar]}</button></div>`;
    $("#spTurma").onchange = e => { sp.turma = e.target.value; desenharListaProvas(); };
    $("#spMat").onchange = e => { sp.mat = e.target.value; desenharListaProvas(); };
    $("#spSit").onchange = e => { sp.sit = e.target.value; desenharListaProvas(); };
    $("#spAgrupar").onclick = () => { sp.agrupar = ({ turma: "materia", materia: "nada", nada: "turma" })[sp.agrupar]; desenharProvas(); };
  } else $("#spFiltros").innerHTML = buscaHTML;
  $("#spBusca").oninput = e => { sp.busca = e.target.value; desenharListaProvas(); };
  desenharListaProvas();
}
function desenharListaProvas() {
  const box = $("#spLista"); if (!box) return;
  const busca = semAcento(sp.busca.trim()), nomeT = id => turmasCache.find(t => t.id === id)?.nome || "Sem turma";
  const base = provasCache;
  const ids = new Set(base.map(p => p.id)), filhasDe = new Map();
  base.forEach(p => { if (p.provaOrigemId && ids.has(p.provaOrigemId)) (filhasDe.get(p.provaOrigemId) || filhasDe.set(p.provaOrigemId, []).get(p.provaOrigemId)).push(p); });
  const matDe = p => materiaDaProva(p, bancosCache) || "Sem matéria";
  const casa = p => !busca || semAcento([p.titulo, nomeT(p.turmaId), p.turma, matDe(p)].join(" ")).includes(busca);
  let raiz = base.filter(p => !(p.provaOrigemId && ids.has(p.provaOrigemId))).filter(p => casa(p) || (filhasDe.get(p.id) || []).some(casa));
  const seg = p => p.criadoEm?.seconds || 0;
  raiz.sort((a, b) => seg(b) - seg(a));
  const recBotao = p => { const fs = filhasDe.get(p.id); if (!fs) return ""; const n = fs.reduce((s, x) => s + (x.alunosEmails?.length || 0), 0);
    return `<button type="button" class="sp-rec${recAbertas.has(p.id) ? " aberto" : ""}" data-rec-de="${p.id}" aria-expanded="${recAbertas.has(p.id)}">${recAbertas.has(p.id) ? "▾" : "▸"} ${plQ(fs.length, "recuperação", "recuperações")} · ${plQ(n, "aluno", "alunos")}</button>`; };
  const linhaRec = r => `<div class="sp-linha sp-linha-rec"><div class="sp-info"><div class="sp-l1"><b>${esc(r.titulo)}</b><span class="chip warn">${plQ(r.alunosEmails?.length || 0, "aluno", "alunos")}</span>${chipsProva(r)}</div><div class="sp-l2">${esc(metaProva(r))}</div></div><div class="sp-acoes">${botoesProva(r)}</div></div>`;
  const recsDe = p => recAbertas.has(p.id) ? (filhasDe.get(p.id) || []).map(linhaRec).join("") : "";
  if (!raiz.length) { box.innerHTML = vazio({ e: "🔎", texto: emTeste ? "Nenhuma somativa de teste com essa busca." : "Nenhuma somativa com essa busca." }); return; }
  if (visaoProvas === "tabela") {
    raiz = raiz.filter(p => (!sp.turma || (p.turmaId || "") === sp.turma) && (!sp.mat || matDe(p) === sp.mat) && (!sp.sit || (sp.sit === "liberada" ? p.liberada : sp.sit === "fechada" ? !p.liberada : p.resultadosLiberados)));
    if (sp.agrupar === "turma") raiz.sort((a, b) => nomeT(a.turmaId).localeCompare(nomeT(b.turmaId), "pt-BR") || matDe(a).localeCompare(matDe(b), "pt-BR"));
    if (sp.agrupar === "materia") raiz.sort((a, b) => matDe(a).localeCompare(matDe(b), "pt-BR") || nomeT(a.turmaId).localeCompare(nomeT(b.turmaId), "pt-BR"));
    const turmaCurta = p => { const t = turmasCache.find(x => x.id === p.turmaId); return t ? `${esc(t.nome)}${rotuloDias(t.diasAula) ? ` · ${esc(rotuloDias(t.diasAula))}` : ""}` : "Sem turma"; };
    box.innerHTML = raiz.length ? `<div class="card sem-padding"><div class="tabela"><table class="tabela-provas"><thead><tr><th>Somativa</th><th>Turma</th><th>Matéria</th><th>Questões</th><th>Situação</th><th>Recuperação</th><th class="sp-th-acoes"></th></tr></thead><tbody>${raiz.map(p => `<tr>
        <td><b>${esc(p.titulo)}</b>${p.dataProva ? `<br><span class="pequeno">${dataCurta(p.dataProva)}</span>` : ""}</td><td>${turmaCurta(p)}</td><td>${esc(matDe(p))}</td>
        <td>${Number(p.nQuestoes || 0)} · ${Number(p.tempoMinutos) > 0 ? `${p.tempoMinutos} min` : "sem limite"}</td><td>${chipsProva(p)}</td><td>${recBotao(p) || "—"}</td>
        <td class="sp-td-acoes"><div class="sp-acoes">${botoesProva(p)}</div></td></tr>${recAbertas.has(p.id) ? `<tr class="sp-tr-rec"><td colspan="7">${recsDe(p)}</td></tr>` : ""}`).join("")}</tbody></table></div></div>`
      : vazio({ e: "🔎", texto: "Nenhuma somativa com esses filtros." });
  } else {
    // ABAS: uma turma por vez; matérias com prova como filtro
    const grupos = new Map(); raiz.forEach(p => { const k = turmasCache.some(t => t.id === p.turmaId) ? p.turmaId : "__sem"; (grupos.get(k) || grupos.set(k, []).get(k)).push(p); });
    const anoSel = anoEfetivo(turmasCache), chaves = [...turmasCache.filter(t => noAno(t, anoSel)).map(t => t.id).filter(id => grupos.has(id)), ...(grupos.has("__sem") ? ["__sem"] : [])];
    if (!chaves.includes(turmaAba)) { turmaAba = chaves[0]; materiaAba = ""; }
    const ps = grupos.get(turmaAba) || [];
    const mats = new Map(); ps.forEach(p => mats.set(matDe(p), (mats.get(matDe(p)) || 0) + 1));
    if (materiaAba && !mats.has(materiaAba)) materiaAba = "";
    const aba = k => { const t = turmasCache.find(x => x.id === k), n = grupos.get(k), nm = new Set(n.map(matDe)).size, sc = semestreCursoAtual(t)?.n;
      return `<button type="button" class="aba-turma${k === turmaAba ? " ativa" : ""}" data-aba-turma="${k}" aria-pressed="${k === turmaAba}"><b>${k === "__sem" ? "⚠ Sem turma" : esc(t.nome)}</b><span class="pequeno">${[t && ehTurmaTeste(t.id) ? "simulação" : t && rotuloDias(t.diasAula) ? rotuloDias(t.diasAula) : "", t && !ehTurmaTeste(t.id) ? plQ(alunosDaTurma(t).length, "aluno", "alunos") : "", sc && !ehTurmaTeste(t?.id) ? `${sc}º sem.` : "", plQ(nm, "matéria", "matérias")].filter(Boolean).map(esc).join(" · ")}</span></button>`; };
    const porMat = [...mats.keys()].sort((a, b) => a.localeCompare(b, "pt-BR")).filter(m => !materiaAba || m === materiaAba);
    const bloco = m => { const l = ps.filter(p => matDe(p) === m), nr = l.reduce((s, p) => s + (filhasDe.get(p.id)?.length || 0), 0);
      return `<p class="sp-sub">${esc(m)} · ${plQ(l.length, "somativa", "somativas")}${nr ? ` + ${plQ(nr, "recuperação", "recuperações")}` : ""}</p>` + l.map(p => `<div class="sp-linha"><div class="sp-info"><div class="sp-l1"><b>${esc(p.titulo)}</b>${chipsProva(p)}</div><div class="sp-l2">${esc(metaProva(p))}</div></div><div class="sp-acoes">${recBotao(p)}${botoesProva(p)}</div></div>${recsDe(p)}`).join(""); };
    box.innerHTML = `${seletorAnoHTML(turmasCache)}<div class="abas-turmas" role="tablist">${chaves.map(aba).join("")}</div>
      ${turmaAba === "__sem" ? `<p class="chip warn">nenhum aluno vê estas somativas: use Editar e escolha a turma</p>` : ""}
      <div class="sp-mats"><span class="pequeno">Matéria</span>${[...mats].sort((a, b) => a[0].localeCompare(b[0], "pt-BR")).map(([m, n]) => `<button type="button" class="qb-tag${materiaAba === m ? " ativo" : ""}" data-aba-mat="${esc(m)}">${esc(m)} · ${n}</button>`).join("")}<button type="button" class="qb-tag${materiaAba ? "" : " ativo"}" data-aba-mat="">Todas</button></div>
      ${porMat.map(bloco).join("")}`;
    ligarSeletorAno(box, () => { turmaAba = ""; materiaAba = ""; desenharListaProvas(); });
    box.querySelectorAll("[data-aba-turma]").forEach(b => b.onclick = () => { turmaAba = b.dataset.abaTurma; materiaAba = ""; desenharListaProvas(); });
    box.querySelectorAll("[data-aba-mat]").forEach(b => b.onclick = () => { materiaAba = b.dataset.abaMat; desenharListaProvas(); });
  }
  box.querySelectorAll("[data-rec-de]").forEach(b => b.onclick = () => { recAbertas.has(b.dataset.recDe) ? recAbertas.delete(b.dataset.recDe) : recAbertas.add(b.dataset.recDe); desenharListaProvas(); });
  box.querySelectorAll("[data-temasal]").forEach(b => b.onclick = () => verTemasPorAluno(provasCache.find(x => x.id === b.dataset.temasal)));
  box.querySelectorAll("[data-detprova]").forEach(b => b.onclick = () => { const p = provasCache.find(x => x.id === b.dataset.detprova); if (!p) return; const bs = bancosDaProva(p).map(id => bancosCache.find(x => x.id === id) || { id, nome: id });
    modal({ titulo: `Detalhes — ${p.titulo}`, largo: true, ok: "Fechar", conteudo: `<dl class="cp-detalhes"><div><dt>Turma</dt><dd>${esc(nomeT(p.turmaId))}</dd></div><div><dt>Matéria</dt><dd>${esc(matDe(p))}</dd></div><div><dt>Questões</dt><dd>${esc(metaProva(p))}</dd></div><div><dt>Banco(s)</dt><dd>${bs.map(b => esc(b.nome)).join(" · ")}</dd></div><div><dt>Temas</dt><dd class="pequeno">${temasDaProvaTexto(p, bs)}</dd></div><div><dt>Opções</dt><dd class="td-opcoes">${opcoesDaProvaHTML(p)}</dd></div></dl>` }); });
  ligarAcoesProvas(box);
}
// recuperação: os temas em que cada aluno ficou abaixo de 50% na prova de ORIGEM ({ email: { bancoId: [temas] } }),
// só entre os temas que esta recuperação usa. Serve para as recuperações geradas antes de existir "temas por aluno".
async function calcularTemasPorAluno(rec) {
  const origem = provasCache.find(x => x.id === rec.provaOrigemId) || (rec.provaOrigemId ? { id: rec.provaOrigemId, ...(await getDoc(doc(db, "provas", rec.provaOrigemId))).data() } : null);
  if (!origem) return {};
  const quem = new Set((rec.alunosEmails || []).map(e => String(e).toLowerCase()));
  const { questoes, gabaritos } = await lerBancos(bancosDaProva(origem));
  const tents = (await getDocs(query(collection(db, "tentativas"), where("provaId", "==", origem.id)))).docs.map(d => ({ id: d.id, ...d.data() }))
    .filter(t => t.email && quem.has(String(t.email).toLowerCase()) && !t.teste && !t.simulado);
  const out = {};
  for (const t of tents) {
    const [rs, cs] = await Promise.all([getDocs(collection(db, "tentativas", t.id, "respostas")), getDocs(collection(db, "tentativas", t.id, "correcoes"))]);
    const resp = {}, corr = {}; rs.forEach(x => resp[x.id] = x.data()); cs.forEach(x => corr[x.id] = x.data());
    const por = {};
    for (const qid of t.questoesIds || []) {
      const q = questoes[qid]; if (!q) continue;
      const b = bancoDaQuestao(qid, origem.bancoId), tema = temaDe(q), usa = temasDoBanco(rec, b);
      if (!bancosDaProva(rec).includes(b) || (usa && !usa.has(tema))) continue;
      const peso = Number(q.peso || 1), perdida = resp[qid]?.perdida === true;
      let pts = corrigir(q, gabaritos[qid] || {}, resp[qid]?.resposta ?? undefined, perdida).pontos || 0;
      if (!perdida && corr[qid]?.pontos !== undefined) pts = Number(corr[qid].pontos);
      const k = b + "\u0001" + tema; (por[k] ||= { b, tema, pts: 0, max: 0 }); por[k].pts += pts; por[k].max += peso;
    }
    const e = String(t.email).toLowerCase();
    for (const x of Object.values(por)) if (x.max > 0 && x.pts / x.max < 0.5) ((out[e] ||= {})[x.b] ||= []).push(x.tema);
  }
  return out;
}
// recuperação por aluno: quem recebe quais temas (lista para o professor)
async function verTemasPorAluno(p) {
  if (!p) return;
  const salvo = p.temasPorAluno && Object.keys(p.temasPorAluno).length;
  let mapa = p.temasPorAluno || {};
  if (!salvo) { toast("Calculando os temas de cada aluno pela prova de origem…", "info"); try { mapa = await calcularTemasPorAluno(p); } catch (e) { return toast("Não foi possível calcular. " + traduzirErro(e), "erro"); } }
  const pp = { ...p, temasPorAluno: mapa };
  const t = turmasCache.find(x => x.id === p.turmaId), nome = e => (t ? alunosDaTurma(t).find(a => String(a.email || "").toLowerCase() === e)?.nome : "") || e;
  const linhas = (p.alunosEmails || []).map(e => String(e).toLowerCase()).sort((a, b) => nome(a).localeCompare(nome(b), "pt-BR")).map(e => { const ts = temasDoAlunoNaRec(pp, e);
    return `<tr><td><b>${esc(nome(e))}</b><br><span class="pequeno">${esc(e)} · ${p.tipoPorAluno?.[e] === "substitutiva" ? "substitutiva" : "recuperação"}</span></td><td>${ts ? ts.map(x => `<span class="tag">${esc(x)}</span>`).join(" ") : `<span class="pequeno">${p.tipoPorAluno?.[e] === "substitutiva" ? "faltou na prova: temas gerais da recuperação" : "nenhum tema abaixo de 50%: temas gerais"}</span>`}</td></tr>`; }).join("");
  const podeSalvar = !salvo && podeEditar() && Object.keys(mapa).length;
  const ok = await modal({ titulo: `Temas por aluno — ${p.titulo}`, largo: true, ok: podeSalvar ? "Usar estes temas nesta recuperação" : "Fechar", cancelar: podeSalvar ? "Fechar" : null,
    conteudo: `<p class="pequeno" style="margin-top:0">Cada aluno recebe primeiro as questões dos temas em que ele ficou abaixo de 50% na prova de origem; o resto da prova vem dos temas gerais.${salvo ? "" : " <b>Esta recuperação foi gerada antes dos temas por aluno:</b> a lista abaixo foi calculada agora. Clique em <b>Usar estes temas</b> para valer no sorteio (para quem ainda não começou), nos Resultados e na tela do aluno."}</p><div class="tabela"><table><tr><th>Aluno</th><th>Temas dele</th></tr>${linhas}</table></div>` });
  if (ok && podeSalvar) {
    try { await updateDoc(doc(db, "provas", p.id), { temasPorAluno: mapa, historico: [...(p.historico || []), { timestamp: new Date().toISOString(), motivo: "temas_por_aluno", editadoPor: eu.email }] }); toast("Temas por aluno salvos nesta recuperação.", "ok"); carregarProvas(); }
    catch (e) { toast("Não foi possível salvar. " + traduzirErro(e), "erro"); }
  }
}
function ligarAcoesProvas(box) {
  box.querySelectorAll("[data-autoaval]").forEach(b => b.onclick = () => {
  const p = provasCache.find(x => x.id === b.dataset.autoaval), t = turmasCache.find(x => x.id === p?.turmaId);
  if (p && t) abrirAutoavaliacao(p, t, alunosDaTurma(t)); else toast("A prova precisa de uma turma.", "erro");
});
box.querySelectorAll("[data-alunos]").forEach(b => b.onclick = async () => {
    abrirAba("resultados"); $("#rTurma").value = ""; await prepararResultados();
    $("#rProva").value = b.dataset.alunos; $("#rAoVivo").checked = true; carregarResultados();
  });
  box.querySelectorAll("[data-tg]").forEach(b => b.onclick = async () => {
    const p = provasCache.find(x => x.id === b.dataset.id), campo = b.dataset.tg, novo = !p[campo];
    const txt = campo === "liberada" ? (novo ? (jaAplicada(p) ? [`Reabrir a somativa "${p.titulo}"?\n\nQuem já terminou NÃO faz de novo (a nota continua a mesma). Só entra quem ainda não começou ou não terminou.`, "Reabrir somativa"] : [`Abrir a somativa "${p.titulo}"? Os alunos da turma passam a ver e podem começar.`, "Abrir somativa"]) : [`Encerrar a somativa "${p.titulo}"? Os alunos não conseguem mais começar nem continuar.`, "Encerrar somativa"])
      : (novo ? [`Liberar o gabarito de "${p.titulo}"? Os alunos passam a ver quais acertaram, a resposta certa e o PDF da somativa.`, "Liberar gabarito"] : [`Ocultar o gabarito de "${p.titulo}"? Os alunos deixam de ver o resultado detalhado.`, "Ocultar gabarito"]);
    if (!(await confirmar(txt[0], { titulo: txt[1], ok: txt[1] }))) return;
    await updateDoc(doc(db, "provas", p.id), { [campo]: novo, ...(campo === "liberada" && !novo ? { encerradaEm: serverTimestamp() } : {}) });
    toast("Prova atualizada", "ok"); carregarProvas();
  });
  box.querySelectorAll("[data-addrec]").forEach(b => b.onclick = () => adicionarAlunoRecuperacao(provasCache.find(x => x.id === b.dataset.addrec)));
  box.querySelectorAll("[data-notafinal]").forEach(b => b.onclick = () => ajustarNotaFinal(provasCache.find(x => x.id === b.dataset.notafinal)));
  box.querySelectorAll("[data-recuperacao]").forEach(b => b.onclick = () => gerarRecuperacao(provasCache.find(x => x.id === b.dataset.recuperacao)));
  box.querySelectorAll("[data-editar]").forEach(b => b.onclick = () => editarProva(provasCache.find(x => x.id === b.dataset.editar)));
  box.querySelectorAll("[data-testar]").forEach(b => b.onclick = () => window.open(`index.html?teste=${encodeURIComponent(b.dataset.testar)}`, "_blank"));
  box.querySelectorAll("[data-apagarteste]").forEach(b => b.onclick = async () => {
    if (!(await confirmar("Excluir a sua tentativa de teste desta prova? Você poderá testar de novo, com novo sorteio.", { titulo: "Excluir meu teste", ok: "Excluir", perigo: true }))) return;
    try {
      const apagou = await apagarTentativaTeste(auth.currentUser.uid, b.dataset.apagarteste);
      toast(apagou ? "Tentativa de teste excluída." : "Você não tem tentativa de teste nesta prova.", apagou ? "ok" : "info");
    } catch (e) { toast("Não foi possível excluir o teste. " + traduzirErro(e), "erro"); console.error(e); }
  });
  box.querySelectorAll("[data-del]").forEach(b => b.onclick = async () => {
    if (!(await confirmar("Excluir a somativa? As tentativas dos alunos continuam no banco de dados, mas ficam órfãs.", { titulo: "Excluir somativa", ok: "Excluir", perigo: true }))) return;
    await deleteDoc(doc(db, "provas", b.dataset.del)); carregarProvas();
  });
}
function cartaoProvaHTML(p) {
    const bs = bancosDaProva(p).map(id => bancosCache.find(x => x.id === id) || { id, nome: id });
    const qtd = (p.nAlternativas !== undefined && p.nAlternativas !== null ? `${p.nAlternativas} alt. + ${p.nDissertativas || 0} dissert.` : p.nDissertativas ? `${p.nDissertativas} dissert.` : "") + (p.nSql ? ` + ${p.nSql} SQL` : "") + (p.nWeb ? ` + ${p.nWeb} web` : "");
    const vidas = !p.permitirTrocaAba && Number(p.maxTrocasDeAba) > 0 ? Number(p.maxTrocasDeAba) : 0;
    const itens = (podeNaProva(p) ? itemMenu({ i: p.resultadosLiberados ? "lock" : "unlock", t: p.resultadosLiberados ? "Ocultar gabarito" : "Liberar gabarito", attrs: `data-tg="resultadosLiberados" data-id="${p.id}" title="O aluno vê quais acertou, o gabarito e baixa o PDF da prova"` })
        + itemMenu({ i: "edit", t: "Editar", attrs: `data-editar="${p.id}"` }) : "")
      + itemMenu({ i: "simulacao", t: "Testar como aluno", attrs: `data-testar="${p.id}" title="Abre a prova em nova aba, como o aluno vê (não vale nota)"` })
      + itemMenu({ i: "refresh", t: "Excluir meu teste", attrs: `data-apagarteste="${p.id}" title="Exclui a sua tentativa de teste desta prova"` })
      + (podeNaProva(p) && ehAdmin() ? "<hr>" + itemMenu({ i: "trash", t: "Excluir somativa", perigo: true, attrs: `data-del="${p.id}"` }) : "");
    const m = 15;   // ícones dos metadados
    return `<article class="cartao-prova compacto">
      <div class="cp-info">
        <div class="cp-l1"><h3>${esc(p.titulo)}</h3><span class="chip ${p.liberada ? "ok" : "off"}">${p.liberada ? "● liberada" : "○ fechada"}</span>${p.resultadosLiberados ? `<span class="chip info">gabarito liberado</span>` : `<span class="chip off" title="O aluno vê só quantas acertou e a nota">só o placar</span>`}${p.recuperacao ? `<span class="chip warn" title="Recuperação de &quot;${esc(p.provaOrigemTitulo || "")}&quot;: só os ${(p.alunosEmails || []).length} alunos listados veem">recuperação · ${pl((p.alunosEmails || []).length, "aluno")}</span>` : ""}${p.recuperacaoIds?.length ? `<span class="chip info">recuperação gerada</span>` : ""}</div>
        <div class="cp-l2"><span>${ic(p.turmaId ? "users" : "alert", { size: m })}${esc(p.turma || "sem turma")}</span><span>${ic("book", { size: m })}${esc(materiaDaProva(p, bancosCache) || "sem matéria")}</span>${p.dataProva ? `<span>${ic("cal", { size: m })}${dataCurta(p.dataProva)}</span>` : ""}
          <span><b>${p.nQuestoes}</b> questões${qtd ? ` · ${qtd}` : ""}</span><span>${ic("clock", { size: m })}${p.tempoMinutos > 0 ? `<b>${p.tempoMinutos} min</b>` : "sem limite de tempo"}</span><span title="${vidas ? pl(vidas, "vida") : "sem vidas"}">${vidas ? `<span class="e" aria-hidden="true">${"❤️".repeat(Math.min(5, vidas))}</span>` : "sem vidas"}</span></div>
      </div>
      <div class="cp-botoes">
        ${podeNaProva(p) ? `<button class="${p.liberada ? "leve" : "ok"}" data-tg="liberada" data-id="${p.id}">${ic(p.liberada ? "stop" : "play", { size: 16 })}${p.liberada ? "Encerrar" : "Liberar somativa"}</button>` : ""}
        ${podeNaProva(p) && p.recuperacao ? `<button class="leve" data-addrec="${p.id}" title="Coloca mais um aluno da turma nesta recuperação">${ic("users", { size: 16 })}Adicionar aluno</button>` : ""}
        ${podeNaProva(p) && p.recuperacao ? `<button class="leve" data-notafinal="${p.id}" title="Regra da nota final e quanto vale para cada aluno">${ic("edit", { size: 16 })}Nota final</button>` : ""}
        ${podeNaProva(p) ? botaoAuto(p) : ""}
        ${podeNaProva(p) && !p.liberada ? `<button class="leve" data-recuperacao="${p.id}" title="Cria uma somativa de recuperação só para quem tirou abaixo de ${NOTA_RECUPERACAO}, com os temas em que a turma falhou">${ic("copy", { size: 16 })}${p.recuperacaoIds?.length ? "Gerar outra recuperação" : "Gerar recuperação"}</button>` : ""}
        ${outroDono(p.turmaId, materiaDaProva(p, bancosCache), eu) ? "" : `<button class="leve" data-alunos="${p.id}" title="Ver aluno por aluno (ao vivo): vidas, progresso e nota">${ic("users", { size: 16 })}Alunos</button>`}
        ${menuHTML({ aria: `Mais ações: ${p.titulo}`, itensHTML: itens })}
      </div>
      <details class="cp-mais"><summary>Detalhes${seta(14)}</summary>
        <dl class="cp-detalhes">
          <div><dt>Banco(s)</dt><dd>${bs.map(b => esc(b.nome)).join(" · ")}</dd></div>
          <div><dt>Temas</dt><dd class="pequeno">${temasDaProvaTexto(p, bs)}</dd></div>
          <div><dt>Opções</dt><dd class="td-opcoes">${opcoesDaProvaHTML(p)}</dd></div>
        </dl></details></article>`;
}
// ---------- RECUPERAÇÃO: nova somativa só para quem tirou abaixo de NOTA_RECUPERACAO, com os temas em falha ----------
// Só aparece com a somativa encerrada e as notas (gabarito) liberadas. A recuperação é uma somativa normal
// (entra no histórico, nos resultados e nos relatórios), mas só os e-mails de alunosEmails conseguem fazer.
const NOTA_RECUPERACAO = 50, NOTA_SUBSTITUTIVA = 80;
// nota final do aluno na recuperação/substitutiva: a prova vale 0–100 e a nota final é a mesma, com TETO em valeAte (ex.: 70 com teto 50 = 50). null = prova normal
export function notaConvertida(prova, email, nota) {
  const v = Number(prova?.valeAte?.[String(email || "").toLowerCase()]);
  return v > 0 ? calcNotaFinal(nota, v, regraDoTipo(prova, prova?.tipoPorAluno?.[String(email).toLowerCase()] === "substitutiva" ? "substitutiva" : "recuperacao")) : null;
}
// escolha da regra (no gerar e no ajustar)
function htmlRegrasNota(prova) {
  return `<fieldset class="temas-box"><legend>Regra da nota final</legend><p class="pequeno" style="margin-top:0">O aluno sempre faz a prova de 0 a 100. A regra define como vira a nota final, usando o "vale até" de cada aluno.</p>
    ${[["recuperacao", "Recuperação"], ["substitutiva", "Substitutiva"]].map(([k, nome]) => { const r = regraDoTipo(prova, k); return `<div class="grade">
      <div><label for="rgModo_${k}">${nome}</label><select id="rgModo_${k}">${Object.entries(REGRAS_NOTA).map(([m, t]) => `<option value="${m}" ${m === r.modo ? "selected" : ""}>${t}</option>`).join("")}</select></div>
      <div><label for="rgMeta_${k}">Meta (só na regra com meta)</label><input id="rgMeta_${k}" type="number" min="1" max="100" value="${r.meta}"></div></div>`; }).join("")}
    <p class="pequeno" id="rgExemplo"></p></fieldset>`;
}
function lerRegrasNota(corpo) {
  const out = {};
  for (const k of ["recuperacao", "substitutiva"]) {
    const modo = corpo.querySelector(`#rgModo_${k}`).value, meta = Number(corpo.querySelector(`#rgMeta_${k}`).value);
    if (modo === "meta" && !(meta > 0 && meta <= 100)) return { erro: "A meta precisa ser de 1 a 100." };
    out[k] = { modo, meta: meta > 0 ? Math.round(meta) : 70 };
  }
  return { regraNota: out };
}
function ligarExemploRegras(corpo) {
  const ex = () => { const r = lerRegrasNota(corpo); if (r.erro) return; const p = { regraNota: r.regraNota };
    corpo.querySelector("#rgExemplo").innerHTML = `Exemplo com nota 70 — recuperação (vale ${NOTA_RECUPERACAO}): <b>${String(calcNotaFinal(70, NOTA_RECUPERACAO, regraDoTipo(p, "recuperacao"))).replace(".", ",")}</b> · substitutiva (vale ${NOTA_SUBSTITUTIVA}): <b>${String(calcNotaFinal(70, NOTA_SUBSTITUTIVA, regraDoTipo(p, "substitutiva"))).replace(".", ",")}</b>`; };
  corpo.querySelectorAll("[id^=rgModo_], [id^=rgMeta_]").forEach(i => i.addEventListener("input", ex)); ex();
}
// depois de gerada: coloca mais um aluno da turma (quem ainda não está nela). Fica registrado em adicionadosMao.
async function adicionarAlunoRecuperacao(p) {
  if (!p?.recuperacao || !podeEditar()) return;
  const ja = new Set((p.alunosEmails || []).map(e => String(e).toLowerCase()));
  let turma = null, notas = {};
  try {
    if (p.turmaId) { const td = await getDoc(doc(db, "turmas", p.turmaId)); if (td.exists()) turma = td.data(); }
    if (p.provaOrigemId) (await getDocs(query(collection(db, "tentativas"), where("provaId", "==", p.provaOrigemId)))).forEach(d => { const t = d.data(); if (t.email && !t.teste && !t.simulado && typeof t.nota === "number") notas[String(t.email).toLowerCase()] = t.nota; });
  } catch (e) { return toast("Não foi possível ler a turma. " + traduzirErro(e), "erro"); }
  const cand = (turma ? alunosDaTurma(turma) : []).filter(a => a.email && !ja.has(String(a.email).toLowerCase())).map(a => ({ email: String(a.email).toLowerCase(), nome: a.nome || a.email }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  if (!cand.length) return toast("Todos os alunos da turma (com e-mail) já estão nesta recuperação.", "info");
  const conteudo = `<p class="pequeno" style="margin-top:0">Recuperação <b>${esc(p.titulo)}</b>. O aluno passa a ver e poder fazer esta recuperação. A nota final dele segue a <b>regra de nota final</b> escolhida para ela. Fica registrado que foi adicionado à mão.</p>
    <div class="grade"><div><label for="arAluno">Aluno</label><select id="arAluno">${cand.map(a => `<option value="${esc(a.email)}">${esc(a.nome)}${notas[a.email] !== undefined ? ` — nota ${String(notas[a.email]).replace(".", ",")} na origem` : " — não fez a de origem"}</option>`).join("")}</select></div>
      <div><label for="arTipo">Tipo</label><select id="arTipo"><option value="recuperacao">Recuperação (vale até ${NOTA_RECUPERACAO})</option><option value="substitutiva">Substitutiva (vale até ${NOTA_SUBSTITUTIVA})</option></select></div>
      <div><label for="arVale">Vale até</label><input id="arVale" type="number" min="1" max="100" value="${NOTA_RECUPERACAO}"></div></div>`;
  const salvou = await drawerForm({ titulo: "Adicionar aluno à recuperação", ok: "Adicionar", conteudo,
    aoAbrir: corpo => { const ajustar = () => { const a = corpo.querySelector("#arAluno").value, sub = notas[a] === undefined; corpo.querySelector("#arTipo").value = sub ? "substitutiva" : "recuperacao"; corpo.querySelector("#arVale").value = sub ? NOTA_SUBSTITUTIVA : NOTA_RECUPERACAO; };
      corpo.querySelector("#arAluno").onchange = ajustar; ajustar();
      corpo.querySelector("#arTipo").onchange = e => { corpo.querySelector("#arVale").value = e.target.value === "substitutiva" ? NOTA_SUBSTITUTIVA : NOTA_RECUPERACAO; }; },
    antesDeConfirmar: async corpo => {
      const em = corpo.querySelector("#arAluno").value, tipo = corpo.querySelector("#arTipo").value, vale = Number(corpo.querySelector("#arVale").value);
      if (!(vale > 0 && vale <= 100)) { toast('"Vale até" precisa ser de 1 a 100.', "erro"); return false; }
      try {
        await updateDoc(doc(db, "provas", p.id), { alunosEmails: [...(p.alunosEmails || []), em], valeAte: { ...(p.valeAte || {}), [em]: vale }, tipoPorAluno: { ...(p.tipoPorAluno || {}), [em]: tipo },
          adicionadosMao: { ...(p.adicionadosMao || {}), [em]: { por: eu.email, em: new Date().toISOString() } },
          historico: [...(p.historico || []), { timestamp: new Date().toISOString(), motivo: "aluno_adicionado", aluno: em, editadoPor: eu.email }] });
      } catch (e) { toast("Não foi possível adicionar. " + traduzirErro(e), "erro"); return false; }
    } });
  if (salvou) { toast("Aluno adicionado à recuperação.", "ok"); carregarProvas(); }
}
// depois de gerada: muda a regra e o "vale até" de cada aluno (as notas finais são recalculadas na hora, em todo lugar)
async function ajustarNotaFinal(p) {
  if (!p?.recuperacao || !podeEditar()) return;
  const emails = p.alunosEmails || [];
  const conteudo = `<p class="pequeno" style="margin-top:0">Recuperação de <b>${esc(p.provaOrigemTitulo || "")}</b>. Mudar aqui recalcula a nota final de todos (painel e portal do aluno). A nota de 0 a 100 da prova não muda.</p>
    ${htmlRegrasNota(p)}
    <fieldset class="temas-box"><legend>"Vale até" por aluno (${emails.length})</legend>
    ${emails.map(e => `<div style="display:flex;gap:8px;align-items:center;padding:2px 0;flex-wrap:wrap"><span style="flex:1 1 260px">${esc(e)} <span class="chip ${tipoRec(p, e) === "substitutiva" ? "info" : "warn"}">${tipoRec(p, e)}</span></span>
      <label class="pequeno" style="display:flex;gap:6px;align-items:center;margin:0">vale até <input type="number" min="1" max="100" step="1" value="${p.valeAte?.[e] ?? (tipoRec(p, e) === "substitutiva" ? NOTA_SUBSTITUTIVA : NOTA_RECUPERACAO)}" data-aj-vale="${esc(e)}" style="width:72px"></label></div>`).join("")}</fieldset>`;
  const salvou = await drawerForm({ titulo: "Nota final da recuperação", ok: "Salvar", conteudo, aoAbrir: ligarExemploRegras,
    antesDeConfirmar: async corpo => {
      const r = lerRegrasNota(corpo); if (r.erro) { toast(r.erro, "erro"); return false; }
      const valeAte = {};
      for (const i of corpo.querySelectorAll("[data-aj-vale]")) { const v = Number(i.value); if (!(v > 0 && v <= 100)) { toast(`"Vale até" de ${i.dataset.ajVale} precisa ser de 1 a 100.`, "erro"); return false; } valeAte[i.dataset.ajVale] = Math.round(v * 10) / 10; }
      try { await updateDoc(doc(db, "provas", p.id), { valeAte, regraNota: r.regraNota, historico: [...(p.historico || []), { timestamp: new Date().toISOString(), motivo: "nota_final", editadoPor: eu.email }] }); }
      catch (e) { toast("Não foi possível salvar. " + traduzirErro(e), "erro"); return false; }
    } });
  if (salvou) { toast("Regra da nota final salva.", "ok"); carregarProvas(); }
}
export const textoConvertida = (prova, email, nota) => { const c = notaConvertida(prova, email, nota); return c === null ? "" : `${String(c).replace(".", ",")} de ${String(prova.valeAte[String(email).toLowerCase()]).replace(".", ",")}`; };
export const tipoRec = (prova, email) => prova?.tipoPorAluno?.[String(email || "").toLowerCase()] === "substitutiva" ? "substitutiva" : "recuperação";
export async function gerarRecuperacao(p) {
  if (!p || !podeEditar()) return;
  if (p.liberada) return toast("Encerre a somativa antes de gerar a recuperação.", "erro");
  if (p.recuperacaoIds?.length && !(await confirmar(`"${p.titulo}" já tem ${pl(p.recuperacaoIds.length, "recuperação", "recuperações")}. Gerar mais uma?`, { titulo: "Gerar recuperação", ok: "Gerar outra" }))) return;
  toast("Calculando as notas da somativa…", "info");
  const bancos = bancosDaProva(p);
  let tents, lotes, turma = null;
  try {
    [tents, lotes] = await Promise.all([getDocs(query(collection(db, "tentativas"), where("provaId", "==", p.id))), Promise.all(bancos.map(lerBanco))]);
    if (p.turmaId) { const td = await getDoc(doc(db, "turmas", p.turmaId)).catch(() => null); if (td?.exists()) turma = td.data(); }
  } catch (e) { toast("Não foi possível ler as notas. " + traduzirErro(e), "erro"); console.error(e); return; }
  const questoes = {}, gabaritos = {}, bancoDe = {};
  lotes.forEach((l, i) => { Object.assign(questoes, l.questoes); Object.assign(gabaritos, l.gabaritos); Object.keys(l.questoes).forEach(q => bancoDe[q] = bancos[i]); });
  const chaveTema = (b, tema) => `${b}\u0001${tema}`;
  // nota de cada aluno (a gravada pelo painel; senão, calculada com as correções) e pontos por tema
  const alunos = (await Promise.all(tents.docs.map(async d => {
    const t = { id: d.id, ...d.data() };
    if (t.teste || t.simulado || !t.email || d.id.startsWith("teste_") || d.id.startsWith("sim_")) return null;
    const [rs, cs] = await Promise.all([getDocs(collection(db, "tentativas", t.id, "respostas")), getDocs(collection(db, "tentativas", t.id, "correcoes"))]);
    const resp = {}, corr = {}; rs.forEach(x => resp[x.id] = x.data()); cs.forEach(x => corr[x.id] = x.data());
    const porTema = {}; let pts = 0, max = 0;
    (t.questoesIds || []).forEach(qid => {
      const q = questoes[qid]; if (!q) return;
      const peso = Number(q.peso || 1), perdida = resp[qid]?.perdida === true;
      let pontos = corrigir(q, gabaritos[qid] || {}, resp[qid]?.resposta ?? undefined, perdida).pontos || 0;
      if (!perdida && corr[qid]?.pontos !== undefined) pontos = Number(corr[qid].pontos);
      pts += pontos; max += peso;
      const k = chaveTema(bancoDe[qid] || p.bancoId, temaDe(q)); (porTema[k] ||= { pts: 0, max: 0 }); porTema[k].pts += pontos; porTema[k].max += peso;
    });
    const nota = typeof t.nota === "number" ? t.nota : max ? Math.round(pts / max * 1000) / 10 : 0;
    return { email: String(t.email).toLowerCase(), nome: t.nome || t.email, nota, porTema };
  }))).filter(Boolean).sort((a, b) => a.nota - b.nota || a.nome.localeCompare(b.nome, "pt-BR"));
  const abaixo = alunos.filter(a => a.nota < NOTA_RECUPERACAO);
  const fizeram = new Set(alunos.map(a => a.email));
  const faltaram = (turma ? alunosDaTurma(turma) : []).filter(a => a.email && !fizeram.has(String(a.email).toLowerCase()))
    .map(a => ({ email: String(a.email).toLowerCase(), nome: a.nome || String(a.email).replace(/@.*/, "") }));
  const acima = alunos.filter(a => a.nota >= NOTA_RECUPERACAO);   // podem ser colocados à mão (ex.: nota revisada depois)
  if (!abaixo.length && !faltaram.length && !acima.length) return toast("Ninguém fez esta somativa: não há recuperação para gerar.", "ok");
  // temas em FALHA: os que os alunos de recuperação acertaram menos da metade (soma dos pontos deles no tema)
  const temasTodos = new Map();   // chave -> { banco, tema, pts, max }
  const PRAT = ["sql", "web", "diagrama"], bancosT = bancosTeoricos(p);   // temas/sorteio da teoria: as práticas vêm à parte (p.praticas)
  for (const b of bancosT) {
    const marcados = temasDoBanco(p, b);
    (await questoesDoBanco(b)).forEach(q => { if (PRAT.includes(q.tipo)) return; const tema = temaDe(q); if (marcados && !marcados.has(tema)) return; const k = chaveTema(b, tema); if (!temasTodos.has(k)) temasTodos.set(k, { banco: b, tema, pts: 0, max: 0 }); });
  }
  abaixo.forEach(a => Object.entries(a.porTema).forEach(([k, v]) => { const x = temasTodos.get(k); if (x) { x.pts += v.pts; x.max += v.max; } }));
  const emFalha = x => x.max > 0 && x.pts / x.max < 0.5;
  const nenhumEmFalha = ![...temasTodos.values()].some(emFalha);
  const nomeBanco = id => bancosCache.find(x => x.id === id)?.nome || id;
  const pct = x => x.max ? `${Math.round(x.pts / x.max * 100)}% de acerto` : "não caiu para eles";
  const cota = cotaDaProva(p);
  // práticas que a somativa de origem tem configuradas (SQL físico, página web, diagrama): a recuperação/substitutiva pode levar as mesmas
  const temPrat = [["Sql", "SQL físico (Bancada)", "sql", p.nSql], ["Web", "Páginas web (Bancada)", "web", p.nWeb], ["Diag", "Diagramas", "diagrama", p.nDiagramas]]
    .filter(([, , t, n]) => p.praticas?.[t] || Number(n) > 0).map(([k, rot, , n]) => [k, rot, Number(n) || 0]);
  // temas em falha de CADA aluno: os temas da prova dele em que acertou menos de 50%
  const falhaDoAluno = a => Object.entries(a.porTema || {}).filter(([k, v]) => temasTodos.has(k) && v.max > 0 && v.pts / v.max < 0.5).map(([k]) => k);
  const temasAlunoHTML = a => { if (!a.porTema) return ""; const f = new Set(falhaDoAluno(a)), seus = Object.keys(a.porTema).filter(k => temasTodos.has(k));
    return `<details class="rec-temas-aluno" data-rec-ta="${esc(a.email)}"><summary class="pequeno">Temas da prova dele: <b>${f.size}</b> em falha (abaixo de 50%)${f.size ? "" : " — usa os temas gerais"}</summary>
      ${seus.map(k => { const x = temasTodos.get(k), v = a.porTema[k]; return `<label class="check" style="margin:1px 0 1px 22px"><input type="checkbox" data-rec-at="${esc(a.email)}" value="${esc(k)}"${f.has(k) ? " checked" : ""}> <span class="pequeno">${esc(x.tema)} — ${Math.round(v.pts / v.max * 100)}% de acerto</span></label>`; }).join("")}</details>`; };
  // cada aluno: marcado ou não, tipo (recuperação ou substitutiva) e quanto a nota vale na conversão (0–100 → 0–vale)
  const linhaRec = (a, marcado, extra, tipo, vale) => `<div style="display:flex;gap:8px;align-items:center;padding:2px 0;flex-wrap:wrap"><label style="display:flex;gap:8px;align-items:center;flex:1 1 260px;margin:0"><input type="checkbox" data-rec-aluno="${esc(a.email)}" data-rec-tipo="${tipo}" ${marcado ? "checked" : ""}> <span><b>${esc(a.nome)}</b> <span class="pequeno">${esc(a.email)} · ${extra}</span></span></label>
    <label class="pequeno" style="display:flex;gap:6px;align-items:center;margin:0">vale até <input type="number" min="1" max="100" step="1" value="${vale}" data-rec-vale="${esc(a.email)}" style="width:72px" aria-label="Teto da nota de ${esc(a.nome)} na conversão"></label></div>`;
  const conteudo = `
    <p class="pequeno" style="margin-top:0">Somativa de origem: <b>${esc(p.titulo)}</b>. A recuperação é criada <b>fechada</b>: confira, edite se precisar e clique em <b>Liberar somativa</b> quando for aplicar. Só os alunos marcados abaixo conseguem ver e fazer.</p>
    <div class="grade"><div><label for="recTitulo">Título</label><input id="recTitulo" type="text" value="${esc(`Recuperação — ${p.titulo}`)}"></div>
      <div><label for="recData">Data da recuperação</label><input id="recData" type="date"></div></div>
    <fieldset class="temas-box"><legend>Recuperação: nota abaixo de ${NOTA_RECUPERACAO} (${abaixo.length})</legend><p class="pequeno" style="margin-top:0">A prova vale 0 a 100 para o aluno; a nota final é a mesma, com <b>teto de ${NOTA_RECUPERACAO}</b> (ou o valor que você puser). Ex.: tirou 40 = 40; tirou 70 = ${NOTA_RECUPERACAO}.</p>
      ${abaixo.length ? abaixo.map(a => linhaRec(a, true, `nota <b>${String(a.nota).replace(".", ",")}</b>`, "recuperacao", NOTA_RECUPERACAO) + temasAlunoHTML(a)).join("") : `<p class="pequeno">Ninguém abaixo de ${NOTA_RECUPERACAO}.</p>`}</fieldset>
    ${faltaram.length ? `<fieldset class="temas-box"><legend>Substitutiva: faltaram (${faltaram.length})</legend><p class="pequeno" style="margin-top:0">Marque quem vai fazer a <b>prova substitutiva</b> junto com a recuperação. A prova vale 0 a 100; a nota final é a mesma, com <b>teto de ${NOTA_SUBSTITUTIVA}</b> (padrão, sem atestado). Ex.: tirou 70 = 70; tirou 90 = ${NOTA_SUBSTITUTIVA}. <b>Com atestado, ponha 100.</b></p>
      ${faltaram.map(a => linhaRec(a, false, "faltou", "substitutiva", NOTA_SUBSTITUTIVA)).join("")}</fieldset>` : ""}
    ${acima.length ? `<fieldset class="temas-box"><legend>Adicionar outro aluno (à mão)</legend>
      <p class="pequeno" style="margin-top:0">Para quem não entrou pela regra (ex.: nota revisada depois). A nota final dele passa a seguir a <b>regra de nota final</b> desta recuperação. Fica registrado que foi adicionado à mão.</p>
      <div class="linha" style="flex-wrap:nowrap;gap:6px"><select id="recAddSel" aria-label="Aluno para adicionar">${acima.map(a => `<option value="${esc(a.email)}">${esc(a.nome)} — nota ${String(a.nota).replace(".", ",")}</option>`).join("")}</select>
        <button type="button" class="leve mini" id="recAddBtn" style="flex:0 0 auto">+ Adicionar aluno</button></div>
      <div id="recAddLista"></div></fieldset>` : ""}
    <fieldset class="temas-box"><legend>Temas da recuperação</legend>
      <p class="pequeno" style="margin-top:0"><b>Por aluno:</b> cada aluno recebe primeiro as questões dos temas em que <b>ele</b> acertou menos de 50% (abra "Temas da prova dele" em cada um para conferir). Quem <b>faltou</b> (substitutiva) recebe <b>todos os temas da prova</b>. Os temas abaixo valem para <b>completar</b> a prova de quem tem poucos temas em falha. ${nenhumEmFalha ? "Nenhum tema ficou abaixo de 50% no geral: todos vêm marcados." : "Já vêm marcados os temas em falha de algum aluno."}</p>
      ${[...temasTodos.entries()].map(([k, x]) => `<label style="display:flex;gap:8px;align-items:center;padding:2px 0"><input type="checkbox" data-rec-tema="${esc(k)}" ${nenhumEmFalha || emFalha(x) || abaixo.some(a => falhaDoAluno(a).includes(k)) ? "checked" : ""}> <span>${bancos.length > 1 ? `<span class="pequeno">${esc(nomeBanco(x.banco))} ›</span> ` : ""}<b>${esc(x.tema)}</b> <span class="pequeno">${pct(x)}</span>${emFalha(x) ? ` <span class="chip warn">em falha</span>` : ""}</span></label>`).join("")}</fieldset>
    ${htmlRegrasNota(null)}
    <div class="grade"><div><label for="recNAlt">Questões de alternativa</label><input id="recNAlt" type="number" min="0" value="${cota.nA}"></div>
      <div><label for="recNDiss">Questões dissertativas</label><input id="recNDiss" type="number" min="0" value="${cota.nD}"></div></div>
    ${temPrat.length ? `<p class="pequeno" style="margin:8px 0 2px"><b>Questões práticas</b> (mesma configuração da somativa de origem; ponha 0 para não ter):</p><div class="grade">${temPrat.map(([k, rot, n]) => `<div><label for="recN${k}">${rot}</label><input id="recN${k}" type="number" min="0" value="${n}"></div>`).join("")}</div>` : ""}
    <p class="pequeno" id="recDisp"></p>`;
  let novo = null;
  const salvou = await drawerForm({ titulo: "Gerar recuperação", ok: "Gerar recuperação", conteudo,
    aoAbrir: corpo => {
      // quantas questões existem nos temas marcados (para não criar uma prova que não abre)
      const disp = async () => {
        const marc = new Set([...corpo.querySelectorAll("[data-rec-tema]:checked")].map(i => i.dataset.recTema));
        let a = 0, d = 0;
        for (const b of bancosT) (await questoesDoBanco(b)).forEach(q => { if (PRAT.includes(q.tipo) || !marc.has(chaveTema(b, temaDe(q)))) return; q.tipo === "dissertativa" ? d++ : a++; });
        corpo.querySelector("#recDisp").textContent = `Nos temas marcados há ${a} alternativa(s) e ${d} dissertativa(s).`;
        return { a, d };
      };
      corpo._disp = disp; disp(); ligarExemploRegras(corpo);
      corpo.querySelector("#recAddBtn")?.addEventListener("click", () => {
        const sel = corpo.querySelector("#recAddSel"), a = acima.find(x => x.email === sel.value);
        if (!a || corpo.querySelector(`[data-rec-aluno="${CSS.escape(a.email)}"]`)) return;
        corpo.querySelector("#recAddLista").insertAdjacentHTML("beforeend", linhaRec(a, true, `nota <b>${String(a.nota).replace(".", ",")}</b> · <span class="chip warn">adicionado à mão</span>`, "recuperacao", NOTA_RECUPERACAO).replace("data-rec-aluno=", "data-rec-manual data-rec-aluno=") + temasAlunoHTML(a));
        sel.querySelector(`option[value="${CSS.escape(a.email)}"]`)?.remove();
      });
      corpo.querySelectorAll("[data-rec-tema]").forEach(i => i.addEventListener("change", disp));
    },
    antesDeConfirmar: async corpo => {
      const titulo = corpo.querySelector("#recTitulo").value.trim();
      const marcados = [...corpo.querySelectorAll("[data-rec-aluno]:checked")], emails = marcados.map(i => i.dataset.recAluno);
      const valeAte = {}, tipoPorAluno = {};
      for (const i of marcados) {
        const e = i.dataset.recAluno, v = Number(corpo.querySelector(`[data-rec-vale="${CSS.escape(e)}"]`)?.value);
        if (!(v > 0 && v <= 100)) { toast(`"Vale até" de ${e} precisa ser de 1 a 100.`, "erro"); return false; }
        valeAte[e] = Math.round(v * 10) / 10; tipoPorAluno[e] = i.dataset.recTipo;
      }
      const temasPorAluno = {}, extras = new Set();
      for (const i of corpo.querySelectorAll("[data-rec-at]:checked")) {
        const e = i.dataset.recAt; if (!emails.includes(e)) continue;
        const x = temasTodos.get(i.value); if (!x) continue;
        ((temasPorAluno[e] ||= {})[x.banco] ||= []).push(x.tema); extras.add(i.value);
      }
      // substitutiva (faltou): recebe TODOS os temas da prova de origem, como se tivesse feito a prova
      for (const e of emails) if (tipoPorAluno[e] === "substitutiva") for (const [k, x] of temasTodos) { ((temasPorAluno[e] ||= {})[x.banco] ||= []).push(x.tema); extras.add(k); }
      const marc = [...new Set([...[...corpo.querySelectorAll("[data-rec-tema]:checked")].map(i => i.dataset.recTema), ...extras])].map(k => temasTodos.get(k));
      const nA = Math.max(0, Math.round(Number(corpo.querySelector("#recNAlt").value || 0))), nD = Math.max(0, Math.round(Number(corpo.querySelector("#recNDiss").value || 0)));
      if (!titulo) { toast("Preencha o título.", "erro"); return false; }
      const rg = lerRegrasNota(corpo); if (rg.erro) { toast(rg.erro, "erro"); return false; }
      if (!emails.length) { toast("Marque pelo menos um aluno.", "erro"); return false; }
      const nPrat = k => Math.max(0, Math.round(Number(corpo.querySelector(`#recN${k}`)?.value || 0))), nS = nPrat("Sql"), nW = nPrat("Web"), nG = nPrat("Diag");
      if (!marc.length && nA + nD > 0) { toast("Marque pelo menos um tema.", "erro"); return false; }
      if (nA + nD + nS + nW + nG < 1) { toast("A recuperação precisa de pelo menos uma questão.", "erro"); return false; }
      const { a, d } = await corpo._disp();
      if (a < nA || d < nD) { toast(`Não há questões suficientes nos temas marcados (${a} alternativas e ${d} dissertativas). Diminua a quantidade ou marque mais temas.`, "erro"); return false; }
      const temasPorBanco = {};
      marc.forEach(x => (temasPorBanco[x.banco] ||= []).push(x.tema));
      const bancoIds = bancosT.filter(b => temasPorBanco[b]);
      bancoIds.forEach(b => temasPorBanco[b] = ordenarTemas(temasPorBanco[b]));
      const copiar = ["turmaId", "turma", "semestre", "materia", "planoCurso", "permitirVoltar", "tempoMinutos", "modoExibicao", "permitirTrocaAba", "permitirColar",
        "maxTrocasDeAba", "colarTiraVida", "segundosVolta", "dicasMax", "iaAutomatica", "acaoAoExceder", "materialConsultaUrl", "materiaisConsultaIds", "materialConsultaArquivoId", "materialConsultaTitulo", "aulasConsulta"];
      const praticas = {};   // só as práticas que a recuperação realmente leva
      for (const [t, n] of [["sql", nS], ["web", nW], ["diagrama", nG]]) if (n && p.praticas?.[t]) praticas[t] = p.praticas[t];
      const dados = Object.fromEntries(copiar.filter(k => p[k] !== undefined).map(k => [k, p[k]]));
      Object.assign(dados, { titulo, dataProva: corpo.querySelector("#recData").value || "", codigoAcesso: "",
        bancoId: bancoIds[0] || Object.values(praticas).flatMap(o => Object.keys(o))[0] || p.bancoId, bancoIds, temasPorBanco, temas: temasPorBanco[bancoIds[0]] || null, nQuestoes: nA + nD + nS + nW + nG, nAlternativas: nA, nDissertativas: nD,
        nSql: nS, nWeb: nW, nDiagramas: nG, praticas, tiposDiagrama: nG ? p.tiposDiagrama || null : null,
        diagramasPorTipo: nG && p.diagramasPorTipo && Object.values(p.diagramasPorTipo).reduce((x, y) => x + Number(y || 0), 0) === nG ? p.diagramasPorTipo : null,
        sqlPerguntas: nS && Array.isArray(p.sqlPerguntas) && p.sqlPerguntas.length ? Array.from({ length: nS }, (_, i) => ({ tarefas: [...(p.sqlPerguntas[i % p.sqlPerguntas.length].tarefas || ["qualquer"])] })) : null,
        sqlPorCategoria: nS && p.sqlPorCategoria && Object.values(p.sqlPorCategoria).reduce((x, y) => x + Number(y || 0), 0) === nS ? p.sqlPorCategoria : null,
        webModelos: nW && p.webModelos && Object.values(p.webModelos).reduce((x, y) => x + Number(y || 0), 0) === nW ? p.webModelos : null,
        webTags: nW ? p.webTags || null : null, webSubtopicos: nW ? p.webSubtopicos || null : null,
        temasPorAluno, recuperacao: true, provaOrigemId: p.id, provaOrigemTitulo: p.titulo || "", notaCorte: NOTA_RECUPERACAO, alunosEmails: emails, valeAte, tipoPorAluno, regraNota: rg.regraNota,
        adicionadosMao: Object.fromEntries([...corpo.querySelectorAll("[data-rec-manual]:checked")].map(i => [i.dataset.recAluno, { por: eu.email, em: new Date().toISOString() }])),
        liberada: false, resultadosLiberados: false, criadoEm: serverTimestamp(), criadoPor: eu.email,
        historico: [{ timestamp: new Date().toISOString(), motivo: "recuperacao", origem: p.id, editadoPor: eu.email }] });
      try {
        const ref = await addDoc(collection(db, "provas"), dados);
        await updateDoc(doc(db, "provas", p.id), { recuperacaoIds: [...(p.recuperacaoIds || []), ref.id] });
        novo = { titulo, n: emails.length, temas: marc.length };
      } catch (e) { toast("Não foi possível criar a recuperação. " + traduzirErro(e), "erro"); console.error(e); return false; }
    } });
  if (salvou && novo) { toast(`Recuperação "${novo.titulo}" criada (fechada) para ${pl(novo.n, "aluno")} com ${pl(novo.temas, "tema")}. Libere quando for aplicar.`, "ok"); carregarProvas(); }
}
export const semAcento = t => String(t || "").normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase();
naCarga(() => {
["#fpBusca", "#fpTurma", "#fpStatus", "#fpOrdem", "#fpSemestre", "#fpMateria"].forEach(id => $(id).addEventListener(id === "#fpBusca" ? "input" : "change", desenharProvas));
$("#fpLimpar").onclick = () => { $("#fpBusca").value = ""; $("#fpTurma").value = ""; $("#fpStatus").value = ""; $("#fpSemestre").value = ""; $("#fpMateria").value = ""; $("#fpOrdem").value = "recentes"; desenharProvas(); };
});
// por banco: "todos" quando a prova não filtra ou marcou todos os temas do banco
function temasDaProvaTexto(p, bancos) {
  const txt = b => {
    const s = temasDoBanco(p, b.id);
    if (!s || (Array.isArray(b.temas) && b.temas.length && b.temas.every(t => s.has(t)))) return "todos";
    return [...s].map(esc).join("<br>");
  };
  if (bancos.length === 1) return txt(bancos[0]);
  return bancos.map(b => `<b>${esc(b.nome)}:</b><br>${txt(b)}`).join("<hr class='sep-banco'>");
}

// nova prova vinda da aba Organização (turma, semestre e matéria já escolhidos)
export async function abrirNovaProva(pre) {
  if (!podeEditar()) return;
  await abrirAba("provas");
  formNova.preencherOrganizacao(pre);
  abrirFormNovaProva();
}
// fechou a Nova somativa (criando ou não): o formulário volta do zero, sem nada marcado
function zerarFormNova() {
  limparIntegPendente();
  $("#formNovaProva").innerHTML = formProvaHTML("p");
  formNova = controleProva("p");
  formNova.ligar();
  formNova.opcoesTurma(); formNova.carregarTemas(new Map()); formNova.opcoesMaterial(); formNova.opcoesMateria();
}
// o formulário (#cardNovaProva) é movido para um drawer e volta ao fechar: ids e eventos continuam os mesmos
let drawerNovaProva = null;
function abrirFormNovaProva() {
  if (!podeEditar()) return toast("Seu papel não permite criar somativas.", "erro");
  if (drawerNovaProva) return;
  if (!$("#pData").value) $("#pData").value = hojeISO();   // somativa nova: hoje
  drawerNovaProva = drawer({ titulo: "Nova somativa", corpo: $("#cardNovaProva"), aoFechar: () => { drawerNovaProva = null; $("#cardNovaProva").classList.add("oculto"); zerarFormNova(); },
    acoes: [{ t: "Cancelar", classe: "leve" }, { t: "Criar somativa", onClick: () => criarProva() }] });
  drawerNovaProva.el.classList.add("extra-largo");
}
async function criarProva() {
  if (!podeEditar()) { toast("Seu papel não permite criar somativas.", "erro"); return false; }
  const r = await formNova.ler();
  if (r.erro) { toast(r.erro, "erro"); return false; }
  const ig = integPendente();   // veio de "Previstas no planejamento": guarda o vínculo e a cópia das capacidades/critérios
  const ref = await addDoc(collection(db, "provas"), { ...r.dados, ...(ig ? { integ: ig.integ } : {}), liberada: false, resultadosLiberados: false, criadoEm: serverTimestamp(), criadoPor: eu.email });
  if (ig) await aposCriarProva(ref.id, r.dados.turmaId, ig);
  $("#pTitulo").value = ""; $("#pCodigo").value = ""; $("#pData").value = ""; toast("Somativa criada (ainda fechada). Libere quando for aplicar.", "ok"); carregarProvas();
  return true;
}
naCarga(() => {
iniciarIntegracao({ abrirNovaProva });
$("#btnCriarProva").onclick = async () => { if (await criarProva()) drawerNovaProva?.fechar(); };
$("#btnNovaProva").onclick = abrirFormNovaProva;
ligarFiltros(document);   // todas as barras de busca + Filtros do painel
ajudasEmPopover(document);
});

// ---------- motivo de alteração (só no editar) ----------
function htmlMotivoAlteracao(f) {
  return `<fieldset class="temas-box motivo-alter" style="border-color:var(--cor-aviso,#f59e0b)">
    <legend>⚠ Por que está alterando?</legend>
    <p class="pequeno" style="margin-top:0">Obrigatório. Fica registrado no histórico da somativa.</p>
    <div class="grade">
      <div><label for="${f}Motivo">Motivo da alteração</label>
        <select id="${f}Motivo">
          <option value="">— selecione o motivo —</option>
          <option value="nao_ministrado">Conteúdo previsto ainda não foi ministrado</option>
          <option value="mais_tempo">A turma precisou de mais tempo no conteúdo</option>
          <option value="feriado">Feriado ou evento escolar</option>
          <option value="administrativo">Decisão administrativa da instituição</option>
          <option value="erro_config">Correção de configuração (data, questões, etc.)</option>
          <option value="outro">Outro motivo</option>
        </select></div>
    </div>
    <div id="${f}TopicosBox" class="oculto" style="margin-top:12px">
      <p class="pequeno" style="margin:0 0 6px"><b>Quais tópicos ficaram de fora?</b> Marque os que a turma ainda não viu:</p>
      <div id="${f}TopicosLista" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:4px"></div>
    </div>
  </fieldset>`;
}
function ligarMotivoAlteracao(f, pc) {
  const $f2 = id => document.getElementById(f + id);
  const unidadeId = pc?.unidade;
  const criteriosSomativa = unidadeId ? criteriosDaUnidade(unidadeId).filter(c => (pc.criterios || []).includes(c[0])) : [];
  function atualizar() {
    const mot = $f2("Motivo").value, mostrar = mot === "nao_ministrado" || mot === "mais_tempo";
    $f2("TopicosBox").classList.toggle("oculto", !mostrar);
    if (mostrar && !$f2("TopicosLista").children.length) {
      $f2("TopicosLista").innerHTML = criteriosSomativa.length
        ? criteriosSomativa.map(c => `<label class="check"><input type="checkbox" value="${c[0]}"> <span><b>${codigoCriterio(c[0])}</b> ${esc(c[2].slice(0, 80))}</span></label>`).join("")
        : "<p class='pequeno'>Sem critérios do plano de ensino registrados para esta somativa.</p>";
    }
  }
  $f2("Motivo").onchange = atualizar;
}
function lerMotivo(f) {
  const $f2 = id => document.getElementById(f + id);
  const motivo = $f2("Motivo").value;
  if (!motivo) return { erro: "Informe o motivo da alteração antes de salvar." };
  const topicosNaoCobertos = [...($f2("TopicosLista")?.querySelectorAll("input:checked") || [])].map(x => x.value);
  return { motivo, topicosNaoCobertos };
}

// ---------- editar somativa ----------
async function editarProva(p) {
  if (!podeEditar()) return toast("Seu papel não permite editar somativas.", "erro");
  // tentativas de alunos (as de teste não contam) travam os campos do sorteio
  let nTentativas = 0;
  try {
    const ts = await getDocs(query(collection(db, "tentativas"), where("provaId", "==", p.id)));
    nTentativas = ts.docs.filter(d => d.data().teste !== true).length;
  } catch (e) { return toast("Não foi possível conferir as tentativas da somativa. " + traduzirErro(e), "erro"); }
  await listarTurmas();
  const ctl = controleProva("e");
  const salvou = await modal({
    titulo: "Editar somativa", conteudo: formProvaHTML("e") + htmlMotivoAlteracao("e"), ok: "Salvar alterações", cancelar: "Cancelar", largo: true,
    aoAbrir: () => {
      ctl.ligar(); ctl.preencher(p);
      if (nTentativas) ctl.travar(`🔒 <b>${nTentativas} aluno(s) já começaram esta somativa.</b> Bancos, número de questões, dissertativas e temas não podem mudar: isso mudaria o sorteio de quem já começou e a correção. As outras opções podem ser alteradas.`);
      ctl.carregarTemas(ctl.selecaoDaProva(p));
      ligarMotivoAlteracao("e", p.planoCurso);
    },
    antesDeConfirmar: async () => {
      const r = await ctl.ler();
      if (r.erro) { toast(r.erro, "erro"); return false; }
      const mot = lerMotivo("e");
      if (mot.erro) { toast(mot.erro, "erro"); return false; }
      if (!(await confirmar(`Salvar as alterações na somativa "${p.titulo}"?`, { titulo: "Salvar somativa", ok: "Salvar" }))) return false;
      const historico = [...(p.historico || []), { timestamp: new Date().toISOString(), motivo: mot.motivo, topicosNaoCobertos: mot.topicosNaoCobertos, editadoPor: eu.email }];
      try { await updateDoc(doc(db, "provas", p.id), { ...r.dados, historico }); }
      catch (e) { toast("Não foi possível salvar. " + traduzirErro(e), "erro"); return false; }
      return true;
    }
  });
  if (salvou) { toast("Somativa atualizada.", "ok"); carregarProvas(); }
}

export const montarTelaSomativas = () => aoCarregar.forEach(f => f());
export const setProvasCache = valor => (provasCache = valor);
export const setFiltroTurmaPendente = valor => (filtroTurmaPendente = valor);

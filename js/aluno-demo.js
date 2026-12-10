// Aluno de DEMONSTRAÇÃO da simulação (index.html?simular=1): provas feitas com gabarito, notas e material de estudo.
// Tudo é inventado e fica só na memória do navegador: nada é lido de aluno de verdade nem gravado no banco.
// (A única coisa real são os PDFs da aba Bancos, que a equipe já pode abrir.)
import { db, esc, $, modal, traduzirErro, periodoLetivo } from "./common.js?v=20261209a";
import { listarMateriais, baixarMaterial, tamanhoTexto } from "./material.js";
import { abrirLeitorPdf } from "./leitor-pdf.js";
import { calcular, contaPorExtenso } from "./notas-calculo.js?v=20261208a";

const BD = "Banco de Dados", MARC = "Linguagem de Marcação", LOG = "Lógica de Programação e Algoritmos";
const diasAtras = n => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(10, 15, 0, 0); return d; };
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// questão objetiva: [enunciado, alternativas (a 1ª é a certa), por quê, acertou?]
const obj = ([enunciado, alternativas, explicacao, acertou], i) => {
  const correta = (i + 1) % alternativas.length, alts = alternativas.slice(1);   // a certa não fica sempre na letra A
  alts.splice(correta, 0, alternativas[0]);
  return { q: { tipo: "alternativa", enunciado, alternativas: alts, peso: 1 }, g: { correta, explicacao }, r: acertou ? correta : (correta + 1) % alts.length };
};
// questão escrita: pontos 1, 0.5 ou 0, com o comentário do professor
const escrita = (enunciado, resposta, esperada, pontos, comentario) =>
  ({ q: { tipo: "dissertativa", enunciado, peso: 1 }, g: { respostasAceitas: [esperada] }, r: resposta, correcao: { pontos, comentario } });

const PROVAS = [
  { id: "demo-logica", dias: 74, titulo: "Lógica — Decisão e repetição", materia: LOG, objetivas: [
    ["Qual estrutura repete um bloco enquanto uma condição for verdadeira?", ["enquanto (while)", "se (if)", "escolha (switch)", "retorne (return)"], "O enquanto testa a condição antes de cada volta.", true],
    ["Quanto vale x depois de: x ← 3; x ← x + 4; x ← x * 2?", ["14", "10", "11", "9"], "Primeiro soma (7), depois multiplica (14).", true],
    ["Qual operador devolve o resto de uma divisão inteira?", ["%", "/", "//", "^"], "10 % 3 dá 1.", true],
    ["Um laço `para i de 1 até 5` executa quantas vezes?", ["5", "4", "6", "1"], "Os dois limites entram: 1, 2, 3, 4 e 5.", false],
    ["Quando o bloco `senão` é executado?", ["Quando a condição do se é falsa", "Sempre", "Quando a condição do se é verdadeira", "Nunca"], "O senão é o caminho alternativo.", true]
  ] },
  { id: "demo-ddl", dias: 52, titulo: "MS1 — Banco de Dados: DDL", materia: BD, objetivas: [
    ["Qual comando cria uma tabela?", ["CREATE TABLE", "INSERT INTO", "ALTER VIEW", "SELECT"], "CREATE TABLE define a estrutura.", true],
    ["Qual comando acrescenta uma coluna numa tabela que já existe?", ["ALTER TABLE", "UPDATE", "CREATE TABLE", "GRANT"], "ALTER TABLE muda a estrutura; UPDATE muda os dados.", true],
    ["O que a restrição NOT NULL faz?", ["Obriga a coluna a ter um valor", "Impede valores repetidos", "Cria um índice", "Apaga a linha vazia"], "NOT NULL não deixa o campo ficar vazio.", false],
    ["Qual restrição liga uma tabela à chave primária de outra?", ["FOREIGN KEY", "UNIQUE", "CHECK", "DEFAULT"], "A chave estrangeira mantém a ligação entre as tabelas.", true]
  ], escritas: [["Explique a diferença entre DROP TABLE e TRUNCATE TABLE.", "O drop apaga a tabela e o truncate apaga os dados.", "DROP TABLE apaga a tabela inteira (estrutura e dados); TRUNCATE apaga todas as linhas e mantém a estrutura.", 0.5, "Certo no geral. Faltou dizer que no TRUNCATE a estrutura da tabela continua."]] },
  { id: "demo-html", dias: 38, titulo: "HTML e CSS — Estrutura e Flexbox", materia: MARC, objetivas: [
    ["Qual elemento representa o conteúdo principal da página?", ["<main>", "<div>", "<header>", "<aside>"], "<main> marca o conteúdo principal e ajuda os leitores de tela.", true],
    ["Para que serve o atributo `alt` de uma imagem?", ["Descrever a imagem quando ela não pode ser vista", "Mudar o tamanho", "Criar um link", "Alinhar ao centro"], "O texto alternativo é lido por leitores de tela.", true],
    ["Qual propriedade ativa o Flexbox?", ["display: flex", "position: flex", "float: flex", "flex: on"], "display: flex transforma o elemento num contêiner flexível.", true],
    ["Com flex-direction: row, qual propriedade centraliza os itens na horizontal?", ["justify-content", "align-items", "text-decoration", "vertical-align"], "justify-content age no eixo principal.", true],
    ["Qual seletor pega os elementos com a classe `card`?", [".card", "#card", "card", "*card"], "Ponto é classe; # é id.", true]
  ] },
  { id: "demo-dml", dias: 24, titulo: "MS2 — Banco de Dados: DML", materia: BD, objetivas: [
    ["Qual comando insere um registro?", ["INSERT INTO", "CREATE", "ALTER TABLE", "SELECT"], "INSERT INTO inclui linhas.", true],
    ["O que acontece num UPDATE sem WHERE?", ["Todas as linhas são alteradas", "Nenhuma linha é alterada", "Só a primeira linha muda", "A tabela é apagada"], "Sem filtro, o UPDATE vale para a tabela toda.", true],
    ["Qual comando remove linhas sem apagar a tabela?", ["DELETE", "DROP TABLE", "REVOKE", "ALTER"], "DELETE apaga registros; DROP apaga a tabela.", true],
    ["Qual cláusula ordena o resultado de uma consulta?", ["ORDER BY", "GROUP BY", "WHERE", "HAVING"], "ORDER BY ordena; GROUP BY agrupa.", true]
  ], escritas: [["Escreva um comando que mude o nome do aluno de id 7 para Marina.", "UPDATE aluno SET nome = 'Marina' WHERE id = 7;", "UPDATE aluno SET nome = 'Marina' WHERE id = 7;", 1, "Perfeito, e não esqueceu o WHERE."]] },
  { id: "demo-join", dias: 9, titulo: "MS3 — Banco de Dados: JOIN e agrupamento", materia: BD, objetivas: [
    ["Qual JOIN traz só as linhas que combinam nas duas tabelas?", ["INNER JOIN", "LEFT JOIN", "RIGHT JOIN", "CROSS JOIN"], "INNER JOIN exige correspondência dos dois lados.", true],
    ["Qual JOIN mantém todas as linhas da tabela da esquerda?", ["LEFT JOIN", "INNER JOIN", "RIGHT JOIN", "CROSS JOIN"], "No LEFT JOIN, o que não combina aparece com NULL.", true],
    ["Qual função conta quantas linhas existem?", ["COUNT", "SUM", "AVG", "MAX"], "COUNT conta; SUM soma.", true],
    ["Qual cláusula filtra os grupos depois do GROUP BY?", ["HAVING", "WHERE", "ORDER BY", "LIMIT"], "WHERE filtra linhas antes de agrupar; HAVING filtra os grupos.", false]
  ], escritas: [["Para que serve o GROUP BY? Dê um exemplo.", "Junta as linhas iguais para calcular por grupo. Ex.: SELECT turma, COUNT(*) FROM aluno GROUP BY turma;", "Agrupa linhas com o mesmo valor para usar funções como COUNT, SUM e AVG em cada grupo.", 1, "Ótima explicação e ótimo exemplo."]] }
].map(p => {
  const itens = [...p.objetivas.map(obj), ...(p.escritas || []).map(e => escrita(...e))];
  const ids = itens.map((_, i) => `${p.id}_q${i + 1}`), data = diasAtras(p.dias);
  const pontos = itens.reduce((s, x) => s + (x.correcao ? x.correcao.pontos : x.r === x.g.correta ? 1 : 0), 0);
  const acertos = itens.filter(x => x.correcao ? x.correcao.pontos > 0.5 : x.r === x.g.correta).length;
  return { ...p, ids, itens, data, acertos, nota: Math.round(pontos / ids.length * 1000) / 10 };
});

// provas marcadas que ainda não aconteceram (só para a aba Somativas não ficar vazia)
const PROXIMAS = [{ titulo: "MS4 — Banco de Dados: subconsultas", materia: BD, n: 10, min: 50, dias: -6 }];

export function listaDemo(box, boxF, aoVerResultado) {
  box.innerHTML = PROXIMAS.map(p => `<div class="prova-item"><div class="info"><b>${esc(p.titulo)}</b><div class="pi-meta"><span class="chip off">○ marcada para ${diasAtras(p.dias).toLocaleDateString("pt-BR")}</span></div>
    <div class="pi-dados">${esc(p.materia)} · ${p.n} questões · ${p.min} min · <span class="e" aria-hidden="true">❤️❤️❤️</span></div></div><div class="acao"><span class="pequeno">o professor ainda vai liberar</span></div></div>`).join("");
  boxF.innerHTML = [...PROVAS].reverse().map(p => `<div class="prova-item"><div class="info"><b>${esc(p.titulo)}</b>
    <div class="pi-meta"><span class="chip ok">✓ ${p.data.toLocaleDateString("pt-BR")}</span><span class="chip navy">acertou <b>${p.acertos}</b> de ${p.ids.length} · nota <b>${p.nota}</b></span></div>
    <div class="pi-dados">${esc(p.materia)} · ${p.ids.length} questões</div></div><div class="acao"><button type="button" class="leve" data-demo="${p.id}">Ver resultado</button></div></div>`).join("");
  boxF.onclick = e => { const b = e.target.closest("[data-demo]"); if (b) aoVerResultado(b.dataset.demo); };
}

// os mesmos dados que a tela de resultado lê do banco numa prova de verdade
export function resultadoDemo(id) {
  const p = PROVAS.find(x => x.id === id);
  if (!p) return null;
  const resp = {}, corr = {};
  p.itens.forEach((x, i) => { resp[p.ids[i]] = { resposta: x.r }; if (x.correcao) corr[p.ids[i]] = x.correcao; });
  return {
    prova: { id: p.id, titulo: p.titulo, materia: p.materia, resultadosLiberados: true },
    tentativa: { id: p.id, questoesIds: p.ids, finalizadaEm: p.data },
    qgs: p.itens.map(({ q, g }) => ({ q, g })), resp, corr
  };
}

// para conquistas, Estudos e mural
export const provasDemo = () => PROVAS.map(p => ({ id: p.id, titulo: p.titulo, materia: p.materia, nota: p.nota, data: p.data.getTime(), vidasPerdidas: p.id === "demo-logica" ? 1 : 0 }));

// aba Notas: a mesma conta usada no boletim de verdade
export function boletinsDemo() {
  const periodo = periodoLetivo(), corte = 50;
  const boletim = (materia, avaliacoes, manuais, recado) => {
    const lancadas = new Set(avaliacoes.filter(a => a.provaId || a.id in manuais).map(a => a.id));
    const notas = { ...manuais };
    avaliacoes.forEach(a => { if (a.provaId) notas[a.id] = PROVAS.find(p => p.id === a.provaId).nota; });
    const c = calcular({ avaliacoes, manuais: notas, lancadas, corte });
    return { materia, periodo, corte, fechado: false, liberado: true, media: c.media, situacao: c.situacao, falta: c.falta, itens: c.itens, conta: contaPorExtenso(avaliacoes), recado, recuperacao: [] };
  };
  const av = (id, sigla, nome, peso, extra = {}) => ({ id, sigla, nome, peso, ...extra });
  return [
    boletim(BD, [av("a", "MS1", "DDL", 20, { provaId: "demo-ddl" }), av("b", "MS2", "DML", 20, { provaId: "demo-dml" }), av("c", "MS3", "JOIN e agrupamento", 20, { provaId: "demo-join" }),
      av("d", "MS4", "Subconsultas", 20, { data: iso(diasAtras(-6)) }), av("e", "PROJ", "Projeto da biblioteca", 20)], { e: 95 }, "Seu projeto ficou muito bom. Revise HAVING antes da MS4."),
    boletim(MARC, [av("a", "P1", "Estrutura e Flexbox", 60, { provaId: "demo-html" }), av("b", "ATV", "Atividades", 40)], { b: 90 }, ""),
    boletim(LOG, [av("a", "P1", "Decisão e repetição", 70, { provaId: "demo-logica" }), av("b", "ATV", "Atividades", 30)], { b: 85 }, "")
  ];
}

// o que revisar: as questões que o aluno não acertou por inteiro
const paraRevisar = materia => PROVAS.filter(p => p.materia === materia).flatMap(p => p.itens.filter(x => x.correcao ? x.correcao.pontos < 1 : x.r !== x.g.correta)
  .map(x => ({ prova: p.id, titulo: p.titulo, texto: x.correcao ? x.correcao.comentario : x.g.explicacao })));

// aba Estudos: material por matéria (PDFs reais enviados na aba Bancos) + o que revisar
export async function materialDemo(box, aoVerResultado) {
  if (!box) return;
  box.classList.remove("oculto");
  box.innerHTML = `<h2>🗂 Material de estudo</h2><p class="pequeno">Carregando…</p>`;
  let materiais = [], erro = "";
  try { materiais = await listarMateriais(); } catch (e) { erro = traduzirErro(e); }
  materiais.sort((a, b) => a.titulo.localeCompare(b.titulo, "pt-BR", { numeric: true }));
  const grupos = [...new Set([BD, MARC, LOG, ...materiais.map(m => m.materia).filter(Boolean)])];
  if (materiais.some(m => !m.materia)) grupos.push("");
  box.innerHTML = `<h2>🗂 Material de estudo</h2>
    <p class="aviso-sim">🧪 Demonstração: esta área ainda não aparece para os alunos. Os PDFs são os da aba <b>Bancos</b>, separados pela matéria que você escolher lá.</p>
    ${erro ? `<p class="pequeno erro-texto">Não consegui listar os PDFs. ${esc(erro)}</p>` : ""}
    ${grupos.map(g => {
      const pdfs = materiais.filter(m => (m.materia || "") === g), rev = g ? paraRevisar(g) : [];
      if (!pdfs.length && !rev.length) return "";
      return `<h3>${esc(g || "Sem matéria definida")}</h3>
        ${pdfs.map(m => `<div class="prova-item"><div class="info"><b>📄 ${esc(m.titulo)}</b><div class="pi-dados">PDF · ${tamanhoTexto(m.tamanho)}</div></div><div class="acao"><button type="button" class="leve" data-pdf="${esc(m.id)}">Abrir</button></div></div>`).join("")}
        ${rev.length ? `<p class="pequeno"><b>🎯 Vale revisar:</b></p><ul>${rev.map(r => `<li class="pequeno">${esc(r.texto)} <button type="button" class="discreto mini" data-rev="${r.prova}">ver na prova</button></li>`).join("")}</ul>` : ""}`;
    }).join("")}`;
  box.querySelectorAll("[data-rev]").forEach(b => b.onclick = () => aoVerResultado(b.dataset.rev));
  box.querySelectorAll("[data-pdf]").forEach(b => b.onclick = async () => {
    const m = materiais.find(x => x.id === b.dataset.pdf);
    let leitor = null, fechado = false;
    await modal({ titulo: m.titulo, largo: true, ok: "Fechar", conteudo: `<div class="leitor-modal"><p class="pequeno">Carregando…</p></div>`,
      aoAbrir: async caixa => {
        const el = $(".leitor-modal", caixa);
        try { const { bytes } = await baixarMaterial(m.id); const l = await abrirLeitorPdf(el, bytes); if (fechado) l.destruir(); else leitor = l; }
        catch (e) { el.innerHTML = `<p class="erro-texto">Não foi possível abrir o PDF. ${esc(traduzirErro(e))}</p>`; }
      } });
    fechado = true; leitor?.destruir();
  });
}

// o Alex já entra no mural da turma (só na primeira vez; "Zerar simulação" volta a este ponto)
export function semearMural(cq) {
  if (localStorage.getItem("sim:semeado")) return;
  localStorage.setItem("sim:semeado", "1");
  if (localStorage.getItem("sim:vitrine")) return;
  localStorage.setItem("sim:vitrine", JSON.stringify({ nome: "Alex", apelido: "", avatar: null, status: "📚 Estudando", turmaId: "sim", nivel: cq?.nivel || 1,
    conquistas: (cq?.ganhas || []).slice(0, 3).map(m => ({ e: m.e, t: m.t, ...(m.nivelNome ? { nome: m.nivelNome } : {}) })),
    notas: provasDemo().slice(-1).map(p => ({ id: p.id, titulo: p.titulo, materia: p.materia, nota: Math.round(p.nota) })), atualizadoEm: null }));
}

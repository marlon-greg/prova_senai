// Dados FICTÍCIOS para o manual (nomes e e-mails inventados; nada real).
const nomes = ["Ana Beatriz Lima", "Bruno Henrique Souza", "Camila Ferreira Dias", "Diego Martins Rocha", "Eduarda Nunes Prado", "Felipe Araújo Costa", "Gabriela Moreira Reis", "Heitor Campos Lopes"];
const alunos = (pref, n) => nomes.slice(0, n).map((nome, i) => ({ nome, email: i < n - 1 ? `${nome.split(" ")[0].toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")}.${pref}@edu.senai.br` : null }));
const turma = (id, nome, uuid, dias, n) => [`turmas/${id}`, { nome, planejamento: { turmaId: uuid, codigo: nome, em: 1766000000000 }, diasAula: dias, alunos: n ? alunos(id.slice(-2), n) : [], emails: n ? alunos(id.slice(-2), n).filter(a => a.email).map(a => a.email) : [], nomesChave: [], vinculos: {}, semestreCurso: 2, criadoEm: { __ts: 1766000000000 } }];
export const DADOS = Object.fromEntries([
  ["equipe/professora.demo@docente.senai.br", { papel: "admin", nome: "Professora Demo" }],
  ["config/geral", { dominiosAlunos: ["edu.senai.br"] }],
  turma("plan-0001", "DETS-I-1A-27CTS", "u-0001", [1, 3], 8),
  turma("plan-0002", "DETS-I-2A-26CTS", "u-0002", [2, 4], 6),
  turma("plan-0003", "DETS-I-3A-26CTS", "u-0003", [5], 0),
]);

// bancos de questões (fictícios) e uma prova
const perguntas = ["Qual comando cria uma linha nova na tabela?", "Qual comando altera dados que já existem?", "Qual comando apaga linhas?", "Qual comando lê dados da tabela?", "Qual cláusula filtra as linhas?"];
const alts = ["INSERT", "UPDATE", "DELETE", "SELECT", "WHERE"];
const banco = (id, nome, materia, n) => {
  const d = [[`bancos/${id}`, { nome, materia, semestre: "2026/2", nQuestoes: n, temas: ["DML"], criadoEm: { __ts: 1765000000000 }, criadoPor: "professora.demo@docente.senai.br" }]];
  for (let i = 0; i < n; i++) { const q = `${id}_q${String(i + 1).padStart(3, "0")}`;
    d.push([`bancos/${id}/questoes/${q}`, { ordem: i + 1, tipo: "alternativa", enunciado: perguntas[i % 5], peso: 1, tema: "DML", alternativas: alts.slice(0, 4) }]);
    d.push([`bancos/${id}/gabaritos/${q}`, { explicacao: "Cada comando tem um papel.", correta: i % 4 }]); }
  return d;
};
for (const [k, v] of [...banco("b1", "Banco de Dados — DML (INSERT, UPDATE, DELETE, SELECT)", "Banco de Dados", 10), ...banco("b2", "Linguagem de Marcação — HTML básico", "Linguagem de Marcação", 8)]) DADOS[k] = v;
DADOS["provas/p1"] = { titulo: "Somativa 1 — DML", turmaId: "plan-0001", bancoId: "b1", bancoNome: "Banco de Dados — DML (INSERT, UPDATE, DELETE, SELECT)", nQuestoes: 5, dataAplicacao: "2026-12-22", liberada: true, resultadosLiberados: false, tempoMin: 40, criadoEm: { __ts: 1766100000000 }, criadoPor: "professora.demo@docente.senai.br", codigoAcesso: "" };
DADOS["provas/p2"] = { titulo: "Somativa 2 — HTML", turmaId: "plan-0002", bancoId: "b2", bancoNome: "Linguagem de Marcação — HTML básico", nQuestoes: 5, dataAplicacao: "2027-01-12", liberada: false, resultadosLiberados: false, tempoMin: 30, criadoEm: { __ts: 1766200000000 }, criadoPor: "professora.demo@docente.senai.br", codigoAcesso: "" };

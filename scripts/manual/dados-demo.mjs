// Dados FICTÍCIOS para o manual (nomes e e-mails inventados; nada real).
const nomes = ["Ana Beatriz Lima", "Bruno Henrique Souza", "Camila Ferreira Dias", "Diego Martins Rocha", "Eduarda Nunes Prado", "Felipe Araújo Costa", "Gabriela Moreira Reis", "Heitor Campos Lopes"];
const alunos = (pref, n) => nomes.slice(0, n).map((nome, i) => ({ nome, email: i < n - 1 ? `${nome.split(" ")[0].toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")}.${pref}@edu.senai.br` : null }));
const turma = (id, nome, uuid, dias, n) => [`turmas/${id}`, { nome, planejamento: { turmaId: uuid, codigo: nome, em: 1797536000000 }, diasAula: dias, alunos: n ? alunos(id.slice(-2), n) : [], emails: n ? alunos(id.slice(-2), n).filter(a => a.email).map(a => a.email) : [], nomesChave: [], vinculos: {}, semestreCurso: 2, criadoEm: { __ts: 1797536000000 } }];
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
  const d = [[`bancos/${id}`, { nome, materia, semestre: "2026/2", nQuestoes: n, temas: ["DML"], criadoEm: { __ts: 1796536000000 }, criadoPor: "professora.demo@docente.senai.br" }]];
  for (let i = 0; i < n; i++) { const q = `${id}_q${String(i + 1).padStart(3, "0")}`;
    d.push([`bancos/${id}/questoes/${q}`, { ordem: i + 1, tipo: "alternativa", enunciado: perguntas[i % 5], peso: 1, tema: "DML", alternativas: alts.slice(0, 4) }]);
    d.push([`bancos/${id}/gabaritos/${q}`, { explicacao: "Cada comando tem um papel.", correta: i % 4 }]); }
  return d;
};
for (const [k, v] of [...banco("b1", "Banco de Dados — DML (INSERT, UPDATE, DELETE, SELECT)", "Banco de Dados", 10), ...banco("b2", "Linguagem de Marcação — HTML básico", "Linguagem de Marcação", 8)]) DADOS[k] = v;
DADOS["provas/p1"] = { titulo: "Somativa 1 — DML", turmaId: "plan-0001", bancoId: "b1", bancoNome: "Banco de Dados — DML (INSERT, UPDATE, DELETE, SELECT)", nQuestoes: 5, dataAplicacao: "2026-12-14", dataProva: "2026-12-14", encerradaEm: { __ts: 1797900000000 }, liberada: false, resultadosLiberados: false, tempoMin: 40, criadoEm: { __ts: 1797636000000 }, criadoPor: "professora.demo@docente.senai.br", codigoAcesso: "" };
DADOS["provas/p2"] = { titulo: "Somativa 2 — HTML", turmaId: "plan-0002", bancoId: "b2", bancoNome: "Linguagem de Marcação — HTML básico", nQuestoes: 5, dataAplicacao: "2027-01-12", liberada: false, resultadosLiberados: false, tempoMin: 30, criadoEm: { __ts: 1797736000000 }, criadoPor: "professora.demo@docente.senai.br", codigoAcesso: "" };

// tentativas fictícias da prova p1 (7 alunos finalizaram; 1 ainda não)
const t0 = 1797936000000, notas = [100, 80, 60, 40, 80, 20, 60];
notas.forEach((n, i) => { const a = DADOS["turmas/plan-0001"].alunos[i], id = `t${i + 1}`, ac = n / 20;
  DADOS[`tentativas/${id}`] = { provaId: "p1", turmaId: "plan-0001", uid: id, email: a.email, nome: a.nome, questoesIds: [1, 2, 3, 4, 5].map(k => `b1_q00${k}`), iniciadaEm: { __ts: t0 + i * 60000 }, finalizadaEm: { __ts: t0 + 1800000 + i * 60000 },
    acertos: ac, totalQuestoes: 5, nota: n, notaPrevia: n, notaMaxima: 100, vidas: 3, aguardandoCorrecao: 0 }; });
// equipe fictícia
DADOS["equipe/prof.joao@docente.senai.br"] = { papel: "professor", nome: "João Exemplo" };
DADOS["equipe/aux.maria@docente.senai.br"] = { papel: "auxiliar", nome: "Maria Exemplo" };
// respostas de cada tentativa: os primeiros "acertos" certos, o resto errado (gabarito do banco b1: 0,1,2,3,0)
notas.forEach((n, i) => { const id = `t${i + 1}`, ac = n / 20;
  for (let k = 0; k < 5; k++) { const qid = `b1_q00${k + 1}`, certa = k % 4;
    DADOS[`tentativas/${id}/respostas/${qid}`] = { resposta: k < ac ? certa : (certa + 1) % 4, segundos: 40 + k * 12 }; } });
// projeto, acessibilidade e apontamentos fictícios
DADOS["projetos/pj1"] = { nome: "Sistema de biblioteca", turmaId: "plan-0001", turmaNome: "DETS-I-1A-27CTS", inicio: "2026-11-03", fim: "2027-02-20", equipes: [{ id: "e1", nome: "Equipe Azul", membros: ["ana.01@edu.senai.br", "bruno.01@edu.senai.br"] }, { id: "e2", nome: "Equipe Verde", membros: ["camila.01@edu.senai.br", "diego.01@edu.senai.br"] }], areas: [{ id: "daily", nome: "Daily", on: true, peso: 30 }, { id: "entrega", nome: "Entrega final", on: true, peso: 70 }], criadoEm: { __ts: 1797500000000 } };
DADOS["acessibilidade/eduarda.01@edu.senai.br"] = { email: "eduarda.01@edu.senai.br", nome: "Eduarda Nunes Prado", ativo: true, auxiliares: ["aux.maria@docente.senai.br"], tempoExtra: 50, criadoEm: { __ts: 1797500000000 } };
for (const [i, n, tx] of [[1, "Camila Ferreira Dias", "Acho que duas alternativas estão certas."], [2, "Diego Martins Rocha", "O enunciado está confuso."]])
  DADOS[`apontamentos/ap${i}`] = { qid: "b1_q003", provaId: "p1", provaTitulo: "Somativa 1 — DML", provaNome: "Somativa 1 — DML", bancoId: "b1", email: `${n.split(" ")[0].toLowerCase()}.01@edu.senai.br`, nome: n, tipo: "duas_certas", texto: tx, status: "aberto", criadoEm: { __ts: 1797950000000 + i } };

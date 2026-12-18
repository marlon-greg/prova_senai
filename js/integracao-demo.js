// Dados FICTÍCIOS no formato das coleções integ_* (para construir e testar antes de Celso/Daniel ligarem as APIs).
// Só é usado com ?integdemo=1 no painel (ou no aluno de demonstração). Nada daqui é gravado em integ_*.
const hoje = new Date(), dia = n => { const d = new Date(hoje); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
export function dadosDemo() {
  // Caso REAL do Celso: avaliacoes[] vazio; a somativa só aparece escrita em instrumentos/estratégias; capacidades em texto livre
  const respostaPBE = {
    contexto: { unidade_curricular: "Programação Back-End 2", semestre: "1º/2027" }, plano: { id: "plano-pbe-2" }, avaliacoes: [],
    encontros: [
      { ordem: 1, data: dia(-30), aulas: "1-7", capacidades: "11. Estabelecer envio de notificações;\r\n\r\n2. Demonstrar Pensamento Analítico.", instrumentos: "Exercícios.", estrategias: "" },
      { ordem: 2, data: dia(-20), aulas: "8-14", capacidades: "Desenvolver API (web services);Demonstrar Pensamento Analítico.", instrumentos: "Atividade Prática (Somativa 1).", estrategias: "" },
      { ordem: 3, data: dia(-10), aulas: "15-21", capacidades: "Estudo para SAEP", instrumentos: "", estrategias: "" },
      { ordem: 4, data: dia(5), aulas: "22-28", capacidades: "Revisão das capacidades do semestre.", instrumentos: "Somativa 2", estrategias: "" }
    ]
  };
  // resposta FICTÍCIA da API do Celso (um plano por turma+UC), no formato do api-planos.md
  const respostaCelso = uc => String(uc).toUpperCase() === "PBE-2" ? respostaPBE : String(uc).toUpperCase() !== "BD" ? null : ({
    contexto: { unidade_curricular: "Banco de Dados", semestre: "2º/2026", total_de_encontros: 3 },
    plano: { sa_formativa: "", sa_somativa: "" },
    encontros: [
      { ordem: 1, data: dia(-20), aulas: "1-7", capacidades: "7. Criar o modelo físico do banco", status: "realizada", conhecimentos: "2.1 Modelo físico" },
      { ordem: 2, data: dia(-13), aulas: "8-14", capacidades: "7. Criar o modelo físico do banco\n8. Manipular dados com SQL", conhecimentos: "2.8 SQL" },
      { ordem: 3, data: dia(-6), aulas: "15-21", capacidades: "9. Capacidade que não está no catálogo", conhecimentos: "3.1 Consultas" }
    ],
    avaliacoes: [
      { id: "av-bd-1", nome: "MS1: DDL e DML", tipo: "somativa", aulas_relacionadas: "1-14", data_aplicacao: dia(3), observacoes: "" },
      { id: "av-bd-2", nome: "Formativa: consultas", tipo: "formativa", aulas_relacionadas: "15 a 21", data_aplicacao: dia(10), observacoes: "" }
    ]
  });
  const meusCelso = () => [
    { turma: "DETS-2A", turma_id: "t-celso-1", uc: "BD", uc_nome: "Banco de Dados", semestre: "2º/2026", plano_id: "p1", papel: "principal", atualizado_em: new Date().toISOString() },
    { turma: "DETS-2A", turma_id: "t-celso-1", uc: "PBE-2", uc_nome: "Programação Back-End 2", semestre: "1º/2027", plano_id: "p3", papel: "principal", atualizado_em: new Date().toISOString() },
    { turma: "DETS-2A", turma_id: "t-celso-1", uc: "PSOF-1", uc_nome: "Programação de Sistemas", semestre: "1º/2027", plano_id: "p4", papel: "principal", atualizado_em: new Date().toISOString() },
    { turma: "DETS-I-9Z-26CTS", turma_id: "t-celso-9", uc: "BD", uc_nome: "Banco de Dados", semestre: "2º/2026", plano_id: "p2", papel: "auxiliar", atualizado_em: new Date().toISOString() }
  ];
  const catalogo = {
    capacidades: [
      { uc: "BD", tipo: "TECNICA", numero: 7, nome: "Criar o modelo físico do banco", ativo: true },
      { uc: "BD", tipo: "TECNICA", numero: 8, nome: "Manipular dados com SQL", ativo: true },
      { uc: "PBE", tipo: "TECNICA", numero: 11, nome: "Estabelecer envio de notificações", ativo: true },
      { uc: "PBE", tipo: "TECNICA", numero: 4, nome: "Desenvolver API (web services)", ativo: true },
      { uc: "PBE", tipo: "SOCIOEMOCIONAL", numero: 2, nome: "Demonstrar Pensamento Analítico", ativo: true },
      { uc: "BD", tipo: "SOCIOEMOCIONAL", numero: 1, nome: "Trabalhar em equipe", ativo: true }
    ],
    criterios: [
      { uc: "BD", capacidade: { tipo: "TECNICA", numero: 7 }, numero: 1, texto: "Cria tabelas com chaves primárias", ativo: true },
      { uc: "BD", capacidade: { tipo: "TECNICA", numero: 7 }, numero: 2, texto: "Define chaves estrangeiras", ativo: true },
      { uc: "BD", capacidade: { tipo: "TECNICA", numero: 7 }, numero: 3, texto: "Usa restrições (antigo critério)", ativo: false },
      { uc: "BD", capacidade: { tipo: "TECNICA", numero: 8 }, numero: 1, texto: "Escreve INSERT, UPDATE e DELETE corretos", ativo: true }
    ]
  };
  const iso = n => new Date(Date.now() - n * 864e5).toISOString();
  const status = {
    "ana@aluno.senai.br": { email: "ana@aluno.senai.br", respondidas: { "BD-TECNICA-7": iso(5), "BD-TECNICA-8": iso(5) }, naoConsigo: { "BD-TECNICA-8": 1 } },
    "bruno@aluno.senai.br": { email: "bruno@aluno.senai.br", respondidas: { "BD-TECNICA-7": iso(5) }, naoConsigo: {} },
    "carla@aluno.senai.br": { email: "carla@aluno.senai.br", respondidas: {}, naoConsigo: {} }
  };
  return { respostaCelso, meusCelso, catalogo, status, sync: { ok: true, em: new Date().toISOString(), demo: true } };
}

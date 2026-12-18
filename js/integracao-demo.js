// Dados FICTÍCIOS no formato das coleções integ_* (para construir e testar antes de Celso/Daniel ligarem as APIs).
// Só é usado com ?integdemo=1 no painel (ou no aluno de demonstração). Nada daqui é gravado em integ_*.
const hoje = new Date(), dia = n => { const d = new Date(hoje); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
export function dadosDemo() {
  const turmas = [
    { id: "t-celso-1", codigo: "DETS-I-1A-26CT-S", nome: "Desenvolvimento de Sistemas 1A", unidade: "Itu", serie: 1, grupo: "A", anoLetivo: 2026, ativo: true, turmaAnteriorId: null },
    { id: "t-celso-0", codigo: "DETS-I-1A-25CT-S", nome: "Desenvolvimento de Sistemas 1A (2025)", unidade: "Itu", serie: 1, grupo: "A", anoLetivo: 2025, ativo: false, turmaAnteriorId: null }
  ];
  const ucs = [{ id: "uc-bd", sigla: "BD", nome: "Banco de Dados", cargaHoraria: 120 }];
  const planos = [{
    id: "plano-bd-1a", turmaId: "t-celso-1", ucSigla: "BD", semestre: "2026-2", atualizadoEm: new Date().toISOString(), ativo: true,
    encontros: [
      { ordem: 1, data: dia(-20), capacidades: [{ tipo: "TECNICA", numero: 7 }] },
      { ordem: 2, data: dia(-13), capacidades: [{ tipo: "TECNICA", numero: 7 }, { tipo: "TECNICA", numero: 8 }] },
      { ordem: 3, data: dia(-6), capacidades: [{ tipo: "SOCIOEMOCIONAL", numero: 1 }] }
    ],
    avaliacoes: [
      { id: "av-bd-1", nome: "MS1: DDL e DML", tipo: "somativa", dataAplicacao: dia(3), aulasRelacionadas: [1, 2], linkAutoavaliacao: "" },
      { id: "av-bd-2", nome: "Formativa: consultas", tipo: "formativa", dataAplicacao: dia(10), aulasRelacionadas: [3] }
    ]
  }];
  const catalogo = {
    capacidades: [
      { uc: "BD", tipo: "TECNICA", numero: 7, nome: "Criar o modelo físico do banco", ativo: true },
      { uc: "BD", tipo: "TECNICA", numero: 8, nome: "Manipular dados com SQL", ativo: true },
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
  return { turmas, ucs, planos, catalogo, status, sync: { ok: true, em: new Date().toISOString(), demo: true }, emailsTurma: Object.keys(status).concat("davi@aluno.senai.br") };
}

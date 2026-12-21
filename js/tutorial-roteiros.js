// UMA FONTE só para o tutorial guiado (js/tutorial.js) e para o manual (manual.html): um bloco por tela do painel.
//   titulo / resumo: o que é a tela · passos: passo a passo escrito (manual) · tour: balões do tutorial { alvo: seletor CSS, t, h }
// Linguagem simples. O print de cada tela é img/manual/<chave>.png e o vídeo (quando existe) img/manual/video-<chave>.webm.
export const TELAS = {
  turmas: { titulo: "Turmas", resumo: "Aqui ficam as turmas e os alunos. As turmas vêm do Planejamento: você não cria turma à mão.",
    passos: ["Clique em <b>Atualizar do Planejamento</b> (alto, à direita) para trazer as suas turmas. Pode clicar de novo quando mudar algo lá.", "Clique numa turma para abrir e ver os alunos.", "Em <b>Editar</b>, cole a lista de alunos (um por linha, com o nome completo e, se tiver, o e-mail) e marque os dias de aula.", "Clique em <b>Salvar turma</b>.", "Aluno só com o nome fica “aguardando o 1º login” e se vincula sozinho quando entrar com a conta Google."],
    tour: [{ t: "Turmas", h: "Aqui ficam as turmas e os alunos de cada uma. As turmas vêm do Planejamento: você não precisa criar nenhuma." },
      { alvo: "#btnNovaTurma", t: "Atualizar do Planejamento", h: "Clique aqui para trazer as suas turmas do Planejamento. Pode clicar de novo sempre que mudar alguma coisa lá." },
      { alvo: "#ftBusca", t: "Pesquisar", h: "Digite o nome da turma, de um aluno ou o e-mail. Se achar o aluno, a turma abre sozinha." },
      { alvo: "#listaTurmas", t: "Suas turmas", h: "Cada turma é um bloco. Clique para abrir e ver os alunos. Em “Editar” você cola a lista de alunos e marca os dias de aula." }] },
  provas: { titulo: "Somativas", resumo: "As provas: criar, liberar para a turma e acompanhar.",
    passos: ["Clique em <b>Criar nova somativa</b>.", "Dê um título e escolha a turma, a matéria e a data.", "Escolha o banco de questões e quantas questões cada aluno recebe.", "Clique em <b>Criar somativa</b>. A prova nasce fechada.", "Na hora da prova, libere para a turma. No fim, encerre.", "Use a pesquisa e os filtros para achar uma prova.", "Se a prova exige <b>autoavaliação</b>, clique em <b>Autoavaliação</b> na prova: o painel mostra quem fez e quem não fez. Quem não fez fica barrado; use <b>Liberar com motivo</b> (o motivo fica registrado). Veja o 3º vídeo desta tela."],
    tour: [{ t: "Somativas", h: "Aqui você cria as provas, libera para a turma e acompanha." },
      { alvo: "#btnNovaProva", t: "Criar nova somativa", h: "Clique para criar uma prova: escolha a turma, a matéria, o banco de questões e a data." },
      { alvo: "#spBusca, #fpBusca", t: "Pesquisar", h: "Ache uma prova pelo nome, pela turma ou pelo banco." },
      { alvo: "#listaProvas", t: "Suas provas", h: "As provas ficam agrupadas por turma. Cada uma tem os botões para liberar, encerrar e ver os alunos." }] },
  bancos: { titulo: "Bancos de questões", resumo: "O conjunto de questões de onde as provas sorteiam.",
    passos: ["Clique em <b>Importar banco</b>.", "Escolha um dos <b>Bancos prontos</b> ou envie o seu arquivo.", "Confira e clique em importar.", "Em cada banco, abra <b>Tópicos</b> para dar um tópico a cada questão.", "Mais abaixo, envie os slides em PDF para consulta nas provas."],
    tour: [{ t: "Bancos de questões", h: "Os bancos ficam organizados por semestre, matéria e tópicos." },
      { alvo: "#btnImportarTopo", t: "Importar banco", h: "Traga um banco pronto ou envie o seu arquivo." },
      { alvo: "#bancosQuestoes", t: "Seus bancos", h: "Abra um banco para ver as questões e escolher o tópico de cada uma." }] },
  organizacao: { titulo: "Organização", resumo: "Turma → semestre → matéria → tópicos: o plano de cada matéria.",
    passos: ["Em <b>Plano de curso</b>, crie o plano do curso uma vez e marque as turmas dele.", "Em cada turma, clique na matéria para criar o cartão dela no semestre.", "No cartão, veja os tópicos, quantas questões há de cada um e as provas previstas.", "Use <b>+ Criar</b> numa prova prevista para já abrir a somativa."],
    tour: [{ t: "Organização", h: "Aqui você vê, para cada turma, as matérias e os tópicos do semestre." },
      { alvo: "#orgBusca", t: "Pesquisar", h: "Procure uma turma, matéria ou tópico." }, { alvo: "#orgArvore", t: "Turma e matérias", h: "Abra uma turma para ver as matérias dela e os cartões com os tópicos." }] },
  projetos: { titulo: "Projetos", resumo: "Projetos em equipe, com acompanhamento.",
    passos: ["Clique em <b>Novo projeto</b>.", "Preencha o nome, a turma, as datas e os critérios.", "Monte as equipes e acompanhe a entrega."],
    tour: [{ t: "Projetos", h: "Os projetos da turma e o andamento de cada equipe." }, { alvo: "#btnNovoProjeto", t: "Novo projeto", h: "Crie um projeto com nome, turma, datas e critérios." }, { alvo: "#projetosLista", t: "Lista de projetos", h: "Abra um projeto para ver as equipes." }] },
  resultados: { titulo: "Resultados", resumo: "As respostas e as notas de uma prova.",
    passos: ["Escolha a turma, o semestre, a matéria e a prova.", "Clique em <b>Carregar</b>. Durante a prova, ligue <b>Ao vivo</b>.", "Pesquise um aluno ou filtre pela situação (a revisar, nota abaixo de 50…).", "Corrija as dissertativas: clique em <b>Ver</b> no aluno, escreva os pontos e um comentário e salve (veja o 2º vídeo desta tela). Depois feche as notas.", "Exporte em CSV ou PDF pelo menu <b>Exportar</b>."],
    tour: [{ t: "Resultados", h: "Aqui você acompanha quem fez a prova e as notas." },
      { alvo: "#rTurma", t: "Escolha a turma", h: "Comece pela turma. Depois escolha o semestre, a matéria e a prova." }, { alvo: "#btnCarregarRes", t: "Carregar", h: "Clique para ver os resultados da prova escolhida." },
      { alvo: "#rAluno", t: "Pesquisar aluno", h: "Procure um aluno pelo nome." }] },
  notas: { titulo: "Notas", resumo: "A nota final de cada aluno na matéria: provas, notas digitadas e média.",
    passos: ["Escolha a turma, a matéria e o período.", "As somativas já aparecem como colunas.", "Em <b>Avaliações e média</b>, ajuste os pesos ou crie uma nota digitada.", "Digite numa célula para trocar uma nota.", "<b>Liberar</b> mostra a cada aluno só as notas dele. <b>Fechar</b> congela o semestre.", "A média do SENAI é 50."],
    tour: [{ t: "Notas", h: "A nota de cada aluno na matéria, reunindo as provas e as notas digitadas." }, { alvo: "#ntTurma", t: "Turma e matéria", h: "Escolha a turma, a matéria e o período." },
      { alvo: "#ntAcoes", t: "Ações", h: "Ajuste os pesos, libere as notas para os alunos ou feche o semestre." }, { alvo: "#notasConteudo", t: "A planilha", h: "Digite numa célula para trocar uma nota." }] },
  relatorios: { titulo: "Relatórios", resumo: "Médias, risco de reprovação e onde reforçar.",
    passos: ["Filtre por turma, semestre, matéria ou aluno.", "Veja o <b>risco de reprovação</b>: alunos com média abaixo de 50 e quanto precisam tirar.", "Use <b>Calcular por tópico</b> para ver onde a turma mais erra.", "Baixe em CSV ou PDF."],
    tour: [{ t: "Relatórios", h: "Médias e alertas para você agir a tempo." }, { alvo: "#painelNotas .btn-filtros", t: "Filtros", h: "Escolha turma, semestre e matéria." }, { alvo: "#rlConteudo", t: "Resultado", h: "Vermelho é média abaixo de 50 e amarelo abaixo de 70." }] },
  diario: { titulo: "Diário", resumo: "O diário das aulas agora é feito no sistema de aulas. Aqui fica o atalho e o relatório de cada somativa.",
    passos: ["Clique em <b>Abrir o Diário no sistema de aulas</b>: lá a auxiliar registra o dia e os professores comentam.", "Os registros são os mesmos de antes: nada se perdeu.", "Aqui, a auxiliar faz o relatório de cada somativa em <b>Resultados → aluno → Relatório desta somativa</b>."],
    tour: [{ t: "Diário", h: "O diário agora é feito no sistema de aulas. Esta tela leva você até lá." }, { alvo: "#aba-diario .card, #aba-diario a, #aba-diario button", t: "Abrir o diário", h: "Clique no botão para abrir o diário no sistema de aulas." }] },
  acessibilidade: { titulo: "Acessibilidade", resumo: "Ajustes para alunos que precisam: tempo extra, visual e prova adaptada.",
    passos: ["Clique em <b>Marcar acessibilidade</b>.", "Escolha a turma e o aluno e vincule a auxiliar de inclusão.", "Ajuste o visual, o tempo extra e as vidas.", "Na prova adaptada, sorteie as questões e adapte com a IA. Revise antes da prova."],
    tour: [{ t: "Acessibilidade", h: "Os alunos com adaptações e o que foi combinado para cada um." }, { alvo: "#btnAcessNovo", t: "Marcar acessibilidade", h: "Escolha o aluno e registre a necessidade dele." }, { alvo: "#acessLista", t: "Alunos marcados", h: "Abra um aluno para ajustar tempo, visual e prova adaptada." }] },
  historico: { titulo: "Somativas adaptadas", resumo: "O histórico de tudo o que foi adaptado.",
    passos: ["Procure por aluno, turma ou formato.", "Veja como cada questão foi adaptada, o porquê, quem adaptou e quando.", "Para mudar uma adaptação, abra o aluno na Acessibilidade."],
    tour: [{ t: "Somativas adaptadas", h: "O histórico das adaptações já feitas." }, { alvo: "#hBusca", t: "Pesquisar", h: "Procure por aluno, turma ou prova." }, { alvo: "#hLista", t: "Lista", h: "Cada linha mostra o que foi adaptado e por quê." }] },
  retorno: { titulo: "Erros e sugestões", resumo: "O que os alunos apontaram: erros nas questões e ideias para o sistema.",
    passos: ["Abra a aba <b>Erros</b>: um cartão por questão apontada.", "A IA sugere se vale dar o ponto e como corrigir o texto.", "Confira, marque os alunos e confirme dar o ponto ou não. A nota é recalculada.", "Em <b>Sugestões</b>, leia as ideias dos alunos."],
    tour: [{ t: "Erros e sugestões", h: "O aluno aponta um erro numa questão ou manda uma ideia. Tudo chega aqui." }, { alvo: "#retAbas", t: "Erros e sugestões", h: "Troque entre os erros das questões e as sugestões para o sistema." }, { alvo: "#retLista", t: "Cartões", h: "Um cartão para cada questão apontada." }] },
  gamificacao: { titulo: "Gamificação", resumo: "Liga e desliga as conquistas e a parte social dos alunos.",
    passos: ["Marque o que você quer ligar: conquistas, personagem, apontamentos, sugestões.", "A parte social começa desligada. O aluno só mostra o que escolher.", "Use <b>Ver como aluno</b> para testar sem gravar nada."],
    tour: [{ t: "Gamificação", h: "As conquistas e o lado social da página do aluno." }, { alvo: "#gamiOpcoes", t: "Opções", h: "Ligue ou desligue cada recurso." }] },
  meumascote: { titulo: "Meu mascote", resumo: "Escolha o seu mascote e como ele aparece para os alunos.",
    passos: ["Escolha o mascote.", "Veja como ele aparece.", "Salve."],
    tour: [{ t: "Meu mascote", h: "O mascote acompanha o aluno nas provas." }, { alvo: "#mascoteConteudo", t: "Escolha", h: "Escolha o mascote e veja como fica." }] },
  itens: { titulo: "Itens e estampas", resumo: "Itens que o aluno ganha ou compra para o personagem.",
    passos: ["Clique em <b>Novo item</b>.", "Dê um nome e escolha se ele precisa de uma meta.", "Ative para valer."],
    tour: [{ t: "Itens e estampas", h: "Estampas, bonés e outros itens do personagem." }, { alvo: "#btnNovoItem", t: "Novo item", h: "Crie um item." }, { alvo: "#itensLista", t: "Lista", h: "Os itens que já existem." }] },
  simulacao: { titulo: "Área de testes", resumo: "Um lugar seguro para testar, sem mexer em dado de aluno.",
    passos: ["Clique em <b>Entrar na área de testes</b>: tudo o que você criar ali é de teste.", "Teste uma prova como aluno escolhendo a prova e o jeito.", "Para voltar ao normal, saia da área de testes."],
    tour: [{ t: "Área de testes", h: "Aqui nada vale nota e nada aparece para os alunos." }, { alvo: "#simEntrar", t: "Entrar na área de testes", h: "Dentro dela, as telas mostram só dados de teste." }] },
  equipe: { titulo: "Equipe", resumo: "Quem pode entrar no painel e o que cada pessoa pode fazer.",
    passos: ["Clique em <b>Novo membro</b>.", "Escreva o e-mail da conta Google da pessoa e escolha o papel.", "<b>Admin</b> faz tudo; <b>professor</b> cria provas e corrige; <b>auxiliar</b> só vê resultados."],
    tour: [{ t: "Equipe", h: "As pessoas que usam o painel." }, { alvo: "#btnNovoMembro", t: "Novo membro", h: "Coloque o e-mail da pessoa e o papel." }, { alvo: "#listaEquipe", t: "A equipe", h: "Aqui estão todos e o papel de cada um." }] },
  config: { titulo: "Configuração", resumo: "Ajustes gerais do sistema.",
    passos: ["Em <b>Domínios</b>, escreva os e-mails aceitos para alunos.", "Em <b>Horário</b>, ajuste entrada, intervalos e saída das turmas.", "Clique em <b>Salvar</b>.", "A cópia de segurança e a chave da IA ficam aqui também."],
    tour: [{ t: "Configuração", h: "Ajustes que valem para todo o sistema." }, { alvo: "#cDominios", t: "Domínios de e-mail", h: "Quem tem e-mail desses endereços entra como aluno." }, { alvo: "#btnSalvarConfig", t: "Salvar", h: "Não esqueça de salvar depois de mudar." }] }
};
export const ORDEM = ["turmas", "provas", "bancos", "organizacao", "projetos", "resultados", "notas", "relatorios", "diario", "acessibilidade", "historico", "retorno", "gamificacao", "meumascote", "itens", "simulacao", "equipe", "config"];
export const GERAL = [{ alvo: ".menu-lateral", t: "Menu", h: "Cada item do menu é uma tela: provas, bancos de questões, turmas, resultados, notas…" },
  { alvo: "#btnAjuda", t: "Ajuda", h: "O botão ⓘ explica a tela em poucas linhas. O botão “Tutorial”, ao lado, mostra este passo a passo." }];

// ---------- LIÇÕES DO TUTORIAL: "O que você quer aprender a fazer?" ----------
// Cada lição é uma tarefa. Cada passo: { rota: chave da tela (muda de aba), clicar: seletor a clicar antes (abre drawer, carrega…),
//   alvo: seletor do que destacar (+ alvoTexto: o botão com esse texto), t, h, fechar: true (fecha o painel aberto antes) }.
// O passo cujo alvo não aparece em ~3 s é pulado (por exemplo, sem permissão).
export const LICOES = [
  { id: "turmas-atualizar", titulo: "Trazer as turmas do Planejamento", passos: [
    { rota: "turmas", alvo: "#btnNovaTurma", t: "Atualizar do Planejamento", h: "Clique neste botão para trazer as suas turmas do Planejamento. Faça de novo sempre que mudar algo lá." },
    { alvo: "#listaTurmas", t: "Suas turmas", h: "Cada bloco é uma turma. Você não cria turma à mão: ela vem do Planejamento." }] },
  { id: "alunos-importar", titulo: "Importar os alunos numa turma", passos: [
    { rota: "turmas", alvo: "#listaTurmas [data-edt]", t: "Editar a turma", h: "Em cada turma há o botão <b>Editar</b>. É nele que você coloca os alunos." },
    { clicar: "#listaTurmas [data-edt]", alvo: "#tEmails", t: "Cole a lista", h: "Cole um aluno por linha, com o nome completo e, se tiver, o e-mail. Pode copiar direto da planilha." },
    { alvo: "#tDias", t: "Dias de aula", h: "Marque os dias da semana em que a turma tem aula." },
    { alvo: "#tPrevia", t: "Conferência", h: "Aqui aparece quantos alunos o sistema entendeu e quem ainda não tem e-mail." },
    { alvoTexto: "Salvar turma", alvo: "button", t: "Salvar", h: "Clique em <b>Salvar turma</b>. Aluno só com o nome se vincula sozinho no primeiro login." }] },
  { id: "turmas-exportar", titulo: "Exportar a lista de alunos (Excel ou PDF)", passos: [
    { rota: "turmas", alvo: '[aria-controls="menuExportarTurmas"]', t: "Exportar", h: "Abra o menu <b>Exportar</b> e escolha Excel ou PDF. Sai uma aba (ou página) para cada turma." }] },
  { id: "banco-importar", titulo: "Importar um banco de questões", passos: [
    { rota: "bancos", alvo: "#btnImportarTopo", t: "Importar banco", h: "Clique aqui para trazer um banco de questões." },
    { clicar: "#btnImportarTopo", alvo: "#bancosProntos", t: "Bancos prontos", h: "Aqui estão bancos já prontos. Escolha um e importe com um clique." },
    { alvo: "#arqBanco", t: "Ou envie o seu arquivo", h: "Se você tem um banco seu (arquivo JSON), escolha o arquivo aqui." },
    { fechar: true, alvo: "#bancosQuestoes", t: "Seus bancos", h: "O banco novo aparece aqui. Abra para dar um tópico a cada questão." }] },
  { id: "prova-criar", titulo: "Criar uma prova (somativa)", passos: [
    { rota: "provas", alvo: "#btnNovaProva", t: "Criar nova somativa", h: "Clique aqui para começar uma prova nova." },
    { clicar: "#btnNovaProva", alvo: "#pTitulo", t: "Título", h: "Dê um nome para a prova. Exemplo: “Somativa 3 — SELECT”." },
    { alvo: "#pTurma", t: "Turma", h: "Escolha a turma que vai fazer a prova." },
    { alvo: "#pMateria", t: "Matéria", h: "Escolha a matéria. Ela define as capacidades e os bancos." },
    { alvo: "#pData", t: "Data", h: "A data em que a prova será aplicada." },
    { alvoTexto: "+ Adicionar bancos", alvo: "button", t: "Banco de questões", h: "Escolha de qual banco saem as questões e quantas cada aluno recebe." },
    { alvoTexto: "Criar somativa", alvo: "button", t: "Criar", h: "Clique em <b>Criar somativa</b>. A prova nasce fechada: nenhum aluno consegue abrir ainda." },
    { fechar: true, alvo: "#listaProvas", t: "Sua prova", h: "Ela aparece na lista da turma." }] },
  { id: "prova-liberar", titulo: "Liberar a prova na hora de aplicar", passos: [
    { rota: "provas", alvo: '[data-tg="liberada"]', t: "Liberar prova", h: "Na hora de aplicar, clique em <b>Liberar prova</b>. A turma passa a conseguir entrar." },
    { alvo: "[data-alunos]", t: "Ver alunos", h: "Durante a prova, <b>Ver alunos</b> abre o acompanhamento ao vivo." },
    { alvo: '[data-tg="liberada"]', t: "Encerrar", h: "No fim, o mesmo botão vira <b>Encerrar prova</b>." }] },
  { id: "auto-liberar", titulo: "Liberar um aluno que não fez a autoavaliação", passos: [
    { rota: "provas", alvo: "[data-autoaval]", t: "Autoavaliação", h: "Quando a prova exige autoavaliação, aparece este botão. Ele mostra quem fez e quem não fez." },
    { clicar: "[data-autoaval]", alvo: ".sp-linha", t: "Quem fez", h: "Cada aluno aparece com a situação. Quem não fez fica barrado: não consegue começar a prova." },
    { alvo: "[data-liberar]", t: "Liberar com motivo", h: "Para deixar o aluno fazer mesmo assim, clique aqui e escreva o motivo. Fica registrado com o seu nome e a hora." },
    { fechar: true, alvo: "#listaProvas", t: "Pronto", h: "A autoavaliação não é nota: serve só para você saber quem se preparou." }] },
  { id: "resultados-ver", titulo: "Ver os resultados de uma prova", passos: [
    { rota: "resultados", alvo: "#rTurma", t: "Escolha a prova", h: "Escolha a turma, o semestre, a matéria e a prova." },
    { alvo: "#btnCarregarRes", t: "Carregar", h: "Clique para ver os resultados. Durante a prova, ligue <b>Ao vivo</b> ao lado." },
    { clicar: "#btnCarregarRes", alvo: "#rSitChips", t: "Filtrar por situação", h: "Veja só quem finalizou, quem está em andamento, quem precisa de revisão ou ficou abaixo de 50." },
    { alvo: "#rAluno", t: "Pesquisar aluno", h: "Digite o nome para achar um aluno." },
    { alvo: '[aria-controls="menuExportar"]', t: "Exportar", h: "Baixe as notas em CSV ou PDF." }] },
  { id: "dissertativa-corrigir", titulo: "Corrigir uma questão dissertativa", passos: [
    { rota: "resultados", clicar: "#btnCarregarRes", alvo: "#rSitChips", t: "Resultados carregados", h: "Primeiro carregue a prova. Use o filtro <b>A revisar</b> para ver quem tem dissertativa esperando." },
    { clicar: "[data-ver]", alvo: '[id^="pt_"]', t: "Pontos", h: "Abra o aluno em <b>Ver</b>. Em cada dissertativa, escreva os pontos (de zero até o peso da questão)." },
    { alvo: '[id^="cm_"]', t: "Comentário", h: "Escreva um comentário curto: o aluno lê quando a nota for liberada." },
    { alvo: "[data-corr]", t: "Salvar a correção", h: "Clique em salvar e confirme. A nota do aluno é recalculada na hora." }] },
  { id: "notas-fechar", titulo: "Fechar as notas de uma prova", passos: [
    { rota: "resultados", clicar: "#btnCarregarRes", alvo: "#btnConferir", t: "Conferir notas", h: "Antes de fechar, <b>Conferir notas</b> procura erros e respostas ainda sem correção." },
    { alvo: "#btnFecharNotas", t: "Fechar notas", h: "Quando estiver tudo certo, <b>Fechar notas</b> grava a nota final de cada aluno." }] },
  { id: "notas-ver", titulo: "Ver e lançar as notas da turma", passos: [
    { rota: "notas", alvo: "#ntTurma", t: "Turma e matéria", h: "Escolha a turma, a matéria e o período." },
    { alvo: "#ntPuxar", t: "Puxar da prova", h: "Traz as notas das somativas como colunas da planilha." },
    { alvo: "#notasConteudo", t: "A planilha", h: "Digite numa célula para trocar uma nota. Apague para voltar à nota da prova." },
    { alvo: "#ntAvaliacoes", t: "Pesos e média", h: "Em <b>Avaliações e média</b> você ajusta os pesos e cria notas digitadas. A média do SENAI é 50." },
    { alvo: "#ntLiberar", t: "Liberar para os alunos", h: "Cada aluno passa a ver só as próprias notas." },
    { alvo: "#ntFechar", t: "Fechar semestre", h: "Congela tudo. A recuperação precisa estar corrigida antes." }] },
  { id: "relatorios-risco", titulo: "Descobrir quem está em risco de reprovar", passos: [
    { rota: "relatorios", alvo: "#vistaNotas", t: "Relatório de notas", h: "Esta é a vista das notas e das médias." },
    { alvo: "#painelNotas .btn-filtros", t: "Filtros", h: "Escolha turma, semestre e matéria." },
    { alvo: "#rlConteudo", t: "Risco de reprovação", h: "Aparecem os alunos com média abaixo de 50 e quanto precisam tirar na próxima prova." },
    { alvo: "#rlTopicos", t: "Por tópico", h: "<b>Calcular por tópico</b> mostra onde a turma mais erra, para você reforçar." }] },
  { id: "acess-marcar", titulo: "Marcar acessibilidade de um aluno", passos: [
    { rota: "acessibilidade", alvo: "#btnAcessNovo", t: "Marcar acessibilidade", h: "Clique aqui para marcar um aluno que precisa de adaptação." },
    { clicar: "#btnAcessNovo", alvo: "#acessTurmaSel", t: "Turma", h: "Escolha a turma e depois o aluno." },
    { alvo: "#acessAlunoSel", t: "Aluno", h: "Escolha o aluno da turma." },
    { fechar: true, alvo: "#acessLista", t: "Alunos marcados", h: "Abra um aluno para ajustar tempo extra, visual e a prova adaptada." }] },
  { id: "erros-ver", titulo: "Ver os erros que os alunos apontaram", passos: [
    { rota: "retorno", alvo: "#retAbas", t: "Erros e sugestões", h: "Troque entre os erros das questões e as sugestões para o sistema." },
    { alvo: "#retLista", t: "Um cartão por questão", h: "Abra o cartão: a IA sugere se vale dar o ponto. Confirme e a nota é recalculada para todos os alunos marcados." }] },
  { id: "equipe-novo", titulo: "Dar acesso a outro professor ou auxiliar", passos: [
    { rota: "equipe", alvo: "#btnNovoMembro", t: "Novo membro", h: "Clique aqui para incluir uma pessoa." },
    { clicar: "#btnNovoMembro", alvo: "#eEmail", t: "E-mail", h: "Escreva o e-mail da conta Google da pessoa." },
    { alvo: "#ePapel", t: "Papel", h: "<b>Admin</b> faz tudo; <b>professor</b> cria provas e corrige; <b>auxiliar</b> só vê resultados." },
    { fechar: true, alvo: "#listaEquipe", t: "A equipe", h: "A pessoa aparece aqui." }] },
  { id: "config-horario", titulo: "Mudar domínios de e-mail e horário", passos: [
    { rota: "config", alvo: "#cDominios", t: "Domínios", h: "Quem tem e-mail desses domínios entra como aluno." },
    { alvo: "#cHIni", t: "Horário", h: "Entrada, saída e intervalos das turmas." },
    { alvo: "#btnSalvarConfig", t: "Salvar", h: "Não esqueça de salvar." }] },
  { id: "testes-entrar", titulo: "Testar sem mexer em dados dos alunos", passos: [
    { rota: "simulacao", alvo: "#simEntrar", t: "Área de testes", h: "Dentro dela tudo é de teste: nada vale nota e nada aparece para os alunos." },
    { alvo: "#simTestar", t: "Testar como aluno", h: "Escolha uma prova e veja como o aluno a enxerga." }] },
  { id: "projeto-novo", titulo: "Criar um projeto em equipe", passos: [
    { rota: "projetos", alvo: "#btnNovoProjeto", t: "Novo projeto", h: "Clique aqui para criar um projeto." },
    { alvo: "#projetosLista", t: "Seus projetos", h: "Abra um projeto para ver as equipes e lançar notas." }] }
];
// uma lição "Conhecer a tela" para cada tela (vem do campo tour de TELAS)
export const LICOES_TELAS = ORDEM.map(k => ({ id: "tela-" + k, titulo: TELAS[k].titulo, passos: TELAS[k].tour.map((p, i) => i === 0 ? { ...p, rota: k } : p) }));

# Módulo Projetos — onde paramos (16/12/2026)

Nada deste módulo foi ligado ao sistema de verdade. Existe só o **simulador** (dados inventados):
- Página pronta: `docs/SIMULADOR-PROJETOS.html` (abre direto no navegador)
- Fontes: `docs/projetos-simulador/` → `cd docs/projetos-simulador && node build.js`
- Testes de clique: `node t9.js <caminho do playwright-core>` e `node t13.js <caminho>`
- Link privado: https://claude.ai/artifact/GUdZHjGaK2cQVhbEai4vZ8

## ✅ FEITO: aba Projetos (em construção) já está no sistema

> "E já deixa dito para o outro PC já inserir essa aba Projetos agora mesmo, não pronta ainda, lá no sistema. Para depois."

Colocar a aba **Projetos** no sistema de verdade (menu do professor em `admin.html` / `js/admin-*.js`, no mesmo padrão
das outras abas), mesmo incompleta: só a aba com um aviso de "em construção". Publicar. O recheio vem depois,
a partir do simulador.

## ✅ FEITO (simulador + sistema real): áreas da nota editáveis e requisitos opcionais
No real: `js/admin-projetos.js`, coleção `projetos` (regras em `firestore.rules`). Também no real: equipes (com ou sem e-mail), dailies (gerar datas, resposta do aluno), notas por área/aluno com descontos, quadro, liberação para o aluno e a aba Projetos do aluno. Também feitos: aba Resumo (alertas pelas dailies e dificuldades), pareceres do professor, relatos privados do aluno e relatório para copiar. **Ainda falta no real:** GitHub (importar commits/cards e alertas de commit), sugestões de desconto automáticas, sprints e documento/correções. Teste sem Firebase: `docs/teste-projetos/LEIA-ME.md`. As regras do Firestore novas (projetos/dailies/avaliacoes) ainda não foram testadas no emulador. O texto abaixo é o pedido original.

Nas palavras do pedido:
> "Eu quero BEM EDITÁVEL a questão das notas, do que eu quero avaliar, porque o professor do meu lado tá pedindo
> se ele não quiser avaliar apresentação; essa questão dos requisitos, se ele quiser subir, ou não ter, deixar
> mais geral. Quero bem manipulável isso na criação do projeto."

O que isso pede, na criação do projeto (e depois em Configurar → Critérios):
1. **Escolher as áreas da nota:** ligar/desligar cada uma (ex.: sem Apresentação), renomear e criar áreas novas. Os pesos das áreas ligadas somam 100.
2. **Requisitos opcionais:** o professor decide se importa/sobe os requisitos do projeto ou se não usa requisitos e avalia por critérios mais gerais.
3. Tudo editável por projeto, sem travar no modelo atual.

Como está hoje: 4 áreas fixas (Código, Documentação, Apresentação = média de grupo e individual, Desempenho), 25% cada;
só os pesos e os critérios são editáveis. Ver `PESOS`, `editor`, `final` em `app.js` e o passo 4 em `ui.js`.
Atenção ao desligar uma área: nota final, quadro de notas, telas do aluno, sugestões e relatório precisam ignorar a área.

## Como o usuário quer o visual (já reclamou de cada um)
- Cores do sistema; limpo, poucas rolagens, abas em formato de pasta e janelas modais; nada de várias etiquetas soltas.
- Largura máxima centralizada com linhas alinhadas em colunas. Não esticar nem jogar listas em grade.
- Sem curvas sobrando sob as abas, sem título repetindo o nome da aba. Empilhar em tela pequena.
- Link externo sempre como botão. Motivos de commit em tópicos com cor e legenda.
- Selecionar aluno por busca ou lista em janela, nunca botões soltos com nomes.
- Conferir com capturas em 1900, 1366, 820 e 390 px antes de entregar.

## O que já foi combinado
GitHub (organização, repositório e quadro por equipe) é onde o aluno trabalha; o sistema importa e guarda o que o GitHub
não tem: dailies, notas, alertas, correções de documentação, relatos (botão separado, fora da daily) e pareceres.
Depois das telas aprovadas: teste real com uma organização descartável no GitHub e uma equipe inventada.

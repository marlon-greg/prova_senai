# Revisão de UX/UI e testes — lista de tarefas

Feita em 16/12/2026. Marque ao concluir. Telas atrás do login do Google (painel e prova do aluno) **não** abrem em teste automático; revisar com a conta real.

## Feito
- [x] Módulo Projetos: editor de áreas da nota no celular (cada área em duas linhas, "%" não quebra).
- [x] Módulo Projetos: digitar peso/critério e clicar logo em seguida não perde mais o clique (a tela não é refeita ao sair do campo).
- [x] Testes de clique do simulador: `t9.js`, `t13.js` (largura 1900/1366/820/390), `t14.js` (áreas da nota) — rodam com `node tNN.js <caminho do playwright-core>` (Edge instalado).

## A fazer (passar tela por tela, logado, em 1366 e 390 px)
- [ ] Painel → cada aba: abrir em 390 px e procurar rolagem lateral, botões cortados, tabelas sem rolagem própria.
- [ ] Painel → Projetos: conferir com a turma real e o drawer em 390 px; depois equipes, importação do GitHub, dailies.
- [ ] Prova do aluno: tempo, saídas de tela cheia e aviso em popup legíveis no celular.
- [ ] Contraste (mínimo 4,5:1) nos 4 temas de acessibilidade em telas novas.
- [ ] Foco visível e ordem de Tab nos drawers e modais.
- [ ] Mensagens de erro do Firestore (`traduzirErro`) em português claro em todas as telas.
- [ ] Padronizar vazios (`vazio()`) com ação principal em toda lista.
- [ ] Revisar rótulos longos do menu lateral no modo curto (`data-curto`).

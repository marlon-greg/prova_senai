# Auditoria de UI/UX — 17/12/2026

## Inventário
Painel (17 abas), 25 chamadas de drawer, 117 confirmações, 45 tabelas, 35 estados vazios, área do aluno (7 seções), login, brModelo, demonstrações.

Antes da mudança: 300 cores distintas no CSS, 71 tamanhos de fonte, 33 raios, 68 sombras, 272 espaçamentos, 11 pontos de quebra, 34 campos sem `type` (saíam sem estilo), 101 botões sem classe (nasciam vermelhos).

## Problemas
| Problema | Onde | Gravidade | Corrigido? | Como |
|---|---|---|---|---|
| Campo sem `type` sem estilo | 34 campos, 6 arquivos | alta | sim | seletor do componente pega qualquer campo |
| Cancelar vermelho como o primário | todo drawer | alta | sim | `drawer()` classifica as ações |
| Vermelho e marinho competindo | botões, abas, seleção | alta | sim | ação/foco/seleção marinho; vermelho só marca e perigo |
| Selecionado muda de um lugar para outro | chips, pílulas, alternadores | alta | sim, nas classes listadas em `componentes.css` | três comportamentos |
| Abas em chips quebrando linha | projetos, sub-abas | média | sim | abas de pasta com rolagem |
| Borda de campo com contraste 1,4:1 | todo formulário | média | sim | 3:1 |
| Texto de apoio fraco | ajuda, rótulos, brModelo | média | sim nas telas medidas | tokens |
| Alvo pequeno no celular | menu, ícones, ajudas | média | maior parte | 44px no toque |
| Novo projeto: grade torta, sem seções, sem obrigatório nem erro | projetos | alta | sim | 4 seções, 2 colunas, erro no campo |
| Select cortando "Equipe e individual" | projetos | média | sim | coluna de 210px |
| 33/32/15/10/10 e pesos quebrados | projetos | média | sim (só sugestões novas) | múltiplos de 5 |
| "Apagar/Excluir", "Repartir/Dividir", "+ critério" | várias | média | sim, ver exceções | glossário |
| Legendas da Nova somativa parecendo botão | somativa | baixa | sim | título simples |
| Datas sem ano | projetos | baixa | sim | dd/mm/aaaa |

## Decisões
- Marinho como ação: vermelho já significa perigo. Para voltar, basta trocar `--acao`.
- Abas em pasta: é o formato que o professor pediu antes.
- Controles 40/44 e raio 8: base do contrato.
- Nenhuma regra de nota, dado, rota ou permissão mudou. Mudaram só os valores **sugeridos** ao criar projeto.

## Medidas (antes → depois)
| | antes | depois |
|---|---|---|
| Alturas de campo | 40, 30, 21 | 40/44 e 32 (compacto) |
| Raios de campo | 10, 8, 0 | 8, 999 (cargo); 0 só dentro do contador |
| Fontes em campo | Inter, Arial | Inter |
| Alvos abaixo do mínimo | 906 | 150 |
| Telas com rolagem lateral | 0 | 0 |
| Raios em px no `style.css` | 194 | 8 |
| Fontes em px no `style.css` | 75 | 2 |
| Cores hex no `style.css` | 647 | 497 |

Depois, nas telas capturadas: nenhum par de texto abaixo do contraste AA e nenhum controle sem nome.
Teclado nas 5 janelas, 3 larguras: foco preso, Esc fecha, anel visível.
Os alvos que ainda contam são, na maioria, "?" e "i" (têm área de toque de 44px que a medida não enxerga), além das barras do brModelo/diagramas e das amostras de cor.

Capturas: `.ui-capturas/antes` e `.ui-capturas/depois` (locais, fora do Git).

## Pendente
- **Estilo inline:** cerca de 465 `style="` em JS/HTML continuam. Trocar pede revisar tela por tela.
- **Cores soltas:** 497 no `style.css` (temas, mascotes, cartões) e as de `bancada-web`, `workbench`, brModelo e diagramas, que têm visual próprio de editor.
- **Sem captura nem medida:** prova em andamento e resultado, bancadas SQL/Web, detalhe do projeto (coberto só pelo teste de clique), drawers com dados reais, estados de erro e carregando.
- **Datas:** o formato único foi aplicado em Projetos; o resto não foi auditado.
- **"apagar"** continua em textos de questões de SQL (conteúdo didático), em `bancada-web.js`, `diagramas-req.js` e em nomes internos.
- **Login real do Google** e aparelho físico: não testados.

## Cross-sistema (conferir)
- [ ] Mesmos `design-tokens.css` e `componentes.css` nos dois
- [ ] Botão primário marinho e Cancelar neutro, na mesma ordem
- [ ] Mesmo verbo: Excluir × Remover
- [ ] Data dd/mm/aaaa e nota no mesmo formato
- [ ] Cabeçalho, menu lateral, toasts e badges iguais (depende do sistema de aulas)
- [ ] Links entre os sistemas com o mesmo visual

## Segunda rodada: largura, janelas e affordance
Medido em 1440, 1280, 1024, 768 e 375px, com o "Novo projeto" em 4, 6 e 8 áreas (nomes longos).
Antes: abas rolando no modal, menu rolando no tablet, chips rolando no celular, página estourando em Notas (375) e selects cortados. Depois: nenhuma rolagem lateral nem corte; sobram 3 selects de nome longo, com o texto inteiro na dica.
Capturas: `.ui-capturas/largura-antes` e `.ui-capturas/largura-depois`.

| Tela | Elemento | Antes | Depois |
|---|---|---|---|
| Todas | botão `.discreto` (Sair, Limpar filtros, Dividir, Voltar ao padrão) | texto cinza sem borda | borda leve e texto escuro |
| Todas | botão `.perigo` (Excluir, Remover) | texto vermelho solto | borda vermelha clara |
| Todas | botão só com ícone (⋯, ×) | sem forma | borda leve |
| Frases | links | sem sublinhado | sublinhado |
| Somativas | "Abrir" / "Encerrar" / "Alunos" | substantivo ou verbo sem objeto | "Liberar prova" / "Encerrar prova" / "Ver alunos", no rodapé do cartão |
| Projetos | cartão | ações soltas à direita | anatomia `.cartao`, "Abrir projeto" no rodapé |
| Projetos | "GitHub ↗", "Relatos (n)" | substantivo | "Abrir GitHub ↗", "Ver relatos (n)" |
| Nova somativa | − / + | sem fundo | fundo de botão |
| brModelo | 100% | sem borda | com borda |
| Início da prova | chips informativos | pareciam botões | badge sem borda |

Não mudou: ícones da barra do editor de código (imitam um IDE); clique na linha de conquista (há botão "Editar" ao lado).
O card "Professores" do exemplo é do sistema de aulas, corrigido lá pela outra sessão.

Não verificado: telas sem dados no teste (prova em andamento, resultados preenchidos, bancadas com exercício real) e Enter/Espaço botão a botão (são `<button>` e `<a>` nativos).

## Itens de lista clicáveis
| Elemento | Clicável? | Antes | Depois |
|---|---|---|---|
| Diário: "Últimos registros" | sim | texto corrido com linha divisória | `.item-acao` com chevron |
| Projetos: lista de dailies | sim | linha de tabela | `.item-acao` com chevron |
| Diário: "hoje" no calendário | sim | anel quase igual ao de selecionado | anel no número |
| Lista de dailies (professor e aluno) | — | ano repetido na data (erro da 1ª rodada) | dd/mm/aaaa |
| Notas: excluir avaliação | sim | botão sem efeito (erro da 1ª rodada) | funciona |

Mantidos: cartões de aluno, abas e itens do mascote, cartões de nota, retrospectiva e linhas de conquista.

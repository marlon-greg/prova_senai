# Design system — Somativas e Aulas SENAI

Este documento, `css/design-tokens.css` e `css/componentes.css` são o **contrato** dos dois sistemas.
Copiam-se literalmente. Mudou aqui, recopia lá.

## Princípios
1. Uma ação primária por visão. Cor de ação = marinho (`--acao`).
2. Vermelho = marca ou perigo. Nunca em "Cancelar", seleção ou foco.
3. Nada é comunicado só por cor: selecionado leva ✓, preenchimento ou aba ligada; erro leva texto.
4. Tela nova usa componente existente. Sem cor, raio, altura ou fonte escritos à mão.

## Tokens
| Grupo | Valores |
|---|---|
| Fonte | Inter (texto), Poppins (títulos); todo controle herda |
| Tamanhos | 12 · 13 · 14 · 16 · 17 · 20 · 24 |
| Pesos | 400 · 500 · 600 |
| Espaço | 4 · 8 · 12 · 16 · 24 · 32 (`--sp-*`) |
| Raio | 8 controle · 12 cartão · 16 janela · 999 chip |
| Janela | `--modal-sm` 480 · `--modal-md` 560 · `--modal-lg` 1120 |
| Altura de controle | 40 (44 no toque); compacto 32 (44 no toque) |
| Borda de controle | `--borda-campo`, 3:1 sobre branco |
| Foco | anel de 2px com folga de 2px (`--foco`) |

## Componentes

### Botão
Anatomia: ícone opcional + verbo (+ objeto). Estados: padrão, hover, foco, ativo, desabilitado.

| Classe | Use | Não use |
|---|---|---|
| (sem classe) ou `.primario` | a ação principal | mais de uma na mesma visão |
| `.leve` | secundária, Cancelar, Fechar | ação principal |
| `.discreto` | terciária (Dividir igualmente, Limpar); tem borda leve | ação importante |
| `.perigo` | excluir/remover; sólida só dentro da confirmação | cancelar |
| `.ok` | liberar/abrir para o aluno | "salvar" comum |
| `.icone` (`.mini`, `.remover`) | ação só com ícone; exige `aria-label` e `title` | quando cabe texto |

### Rodapé de modal e drawer
Alinhado à direita: **perigo (isolado à esquerda) → secundária → primária**. `ui.js/drawer()` monta sozinho.

### Campo (texto, número, data, seleção, área de texto)
Ordem: rótulo (sempre visível) → campo → ajuda `.ajuda-campo` → erro `.erro-campo`.
Obrigatório: `required` no campo e `.obrigatorio` no rótulo. Erro: `aria-invalid="true"`, texto que diz o que fazer e foco no campo.
Placeholder é exemplo, nunca rótulo. Código usa `.mono` ou `spellcheck="false"`.

### Seleção — três componentes diferentes
| Componente | Para | Selecionado |
|---|---|---|
| Chip `button.chip[aria-pressed]` | várias escolhas, filtros | fundo claro, borda marinho, ✓ |
| Segmentado `.seg` | uma escolha entre 2–4 | preenchido marinho |
| Abas `.abas` / `.abas-turmas` | trocar o conteúdo abaixo | pasta marinho ligada à linha; uma linha, com rolagem |

Checkbox = liga/desliga em lista. Interruptor `.switch` = efeito imediato.

### Badge
`.chip` (não clicável): `.ok` `.warn` `.err` `.info` `.off` `.navy`. Somas: "Soma dos pesos: 100%" / "Soma dos pontos: 100".

### Janelas (modal e drawer)
Todas centralizadas, cabeçalho e rodapé fixos, só o corpo rola, **só na vertical**. Esc fecha; foco preso e devolvido.

| Tamanho | Largura | Para |
|---|---|---|
| sm | `min(480px, 100%)` | confirmação |
| md | `min(560px, 100vw − 48px)` | 1 a 3 campos (`drawer()` padrão) |
| lg | `min(1120px, 100vw − 48px)` | formulário complexo (`drawer({ largo: true })`) |

Até 767px: tela cheia, uma coluna, botões do rodapé dividem a largura.
Formulário lg usa grade de 12 colunas (`.proj-form`, `.c4`, `.c2`), sem campo sozinho na linha, em seções numeradas.

### Master-detail (itens dinâmicos com conteúdo próprio)
Quando o usuário cria e renomeia os itens, **não use abas**. Lista vertical à esquerda (240–280px) com nome (até 2 linhas), badge e status (✓ / ⚠); conteúdo do item à direita. Até 768px a lista vira `select`.

### Cartão
`.cartao` > `.cartao-titulo` (600, 18px) · `.cartao-meta` (400, 14px, `--suave`) · `.cartao-badges` · `.cartao-acoes` (rodapé com divisor, à esquerda; perigo à direita).
Estados: hover nos botões, foco no cartão quando uma ação tem foco, `aria-selected`, `aria-disabled` (sem permissão: badge explica e as ações somem).
Uma ação principal evidente; as secundárias não disparam a principal. Permissão ("pode editar") é `.chip.info` com ícone, nunca verde.

### Vazio, carregando, aviso
`vazio({ texto, acao })`; "Carregando…"; `toast(texto, "ok"|"erro"|"info")`.

## Sem rolagem horizontal
Proibida em página, janela, formulário, abas, chips, menus e listas. Sem espaço, o conteúdo quebra, reorganiza ou troca de componente.
Única exceção: tabela de dados larga, com 1ª coluna fixa e sombra indicando que há mais (`.tem-lado`, ligada por `ui.js`). Editores de código e telas de desenho também rolam, porque o conteúdo é o próprio plano de trabalho.
Nome longo em `select` mostra o texto inteiro na dica. Menu do painel até 900px: botão "Menu" abre a grade.

## Affordance
1. O que clica parece clicável: borda ou fundo, cursor, hover, foco e desabilitado. Link de texto só dentro de frase, sublinhado.
2. O que não clica não parece botão: badge é pílula pequena, sem borda, sem hover.
3. Texto cinza solto nunca é ação.
4. Rótulo = verbo + objeto ("Ver alunos", "Abrir projeto").
5. Só ícone: `aria-label`, `title`, alvo 32px (44 no toque).
6. Cartão ou linha clicável tem um botão que faz o mesmo (é o que o teclado usa).

## Item de lista clicável
`<button|a class="item-acao">` (nunca `div` com clique) > `.item-texto` (`.item-titulo` 600, até 2 linhas; `.item-meta` 400 `--suave`) · badge opcional (não interativo) · chevron `ic("chevr")` à direita, **único** indicador de ação. Lista em `.item-lista`.
Estados: hover (fundo, borda `--acao`, sombra), foco padrão, `aria-current="true"` (borda 2px e fundo marinho claro), alvo ≥44px. Linha que não clica não leva chevron nem hover.
Cartão com várias ações continua `.cartao` com rodapé. Lista vazia: texto + ação "+ Nova …".
No calendário, "hoje" é anel no número; o dia selecionado é anel na célula.

## Texto
| Ação | Verbo | Nunca |
|---|---|---|
| destruir um registro | **Excluir** | Apagar, Deletar |
| tirar de uma lista (o registro continua) | **Remover** | Excluir |
| criar | **+ Novo / + Nova …** (só a primeira maiúscula) | Adicionar para registro novo |
| distribuir pesos ou pontos | **Dividir igualmente** | Repartir |
| sair sem salvar | **Cancelar** | Voltar |
| fechar janela só de leitura | **Fechar** | OK |

Termos: Somativa (não "prova" no painel), Turma, Projeto, Equipe, Individual, Daily (sempre explicada), Área, Critério, Peso (%), Pontos, Nota.
Capitalização de frase. Aspas tipográficas. Não citar botão que não está na tela.

## Dados
- Data: `dd/mm/aaaa`.
- Divisão sugerida: múltiplos de 5, resto no último item (`dividir()` em `projetos-calculo.js`).
- Percentual sem espaço: `25%`.

## Acessibilidade
WCAG 2.2 AA: texto 4,5:1; contorno e ícone 3:1; alvo de 44px no toque (mínimo 24px no mouse); foco visível; `prefers-reduced-motion`.

## Conferir
    PW=<playwright-core> OUT=<pasta> node docs/teste-ui/telas.js        # capturas e medidas (1440/768/375)
    PW=<playwright-core> OUT=<pasta> node docs/teste-ui/largura.js      # rolagem lateral e cortes (5 larguras, 4/6/8 áreas)
    PW=<playwright-core> node docs/teste-ui/affordance.js               # o que clica sem parecer, e o contrário

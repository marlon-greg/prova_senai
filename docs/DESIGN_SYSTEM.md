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
| Raio | 8 controle · 12 cartão · 16 modal/drawer · 999 chip |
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
| `.discreto` | terciária (Dividir igualmente, Limpar) | ação importante |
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

### Modal × drawer
Modal: confirmação curta. Drawer: formulário. Formulário longo é dividido em seções numeradas, com rodapé fixo.
Os dois fecham com Esc, prendem o foco e devolvem o foco.

### Vazio, carregando, aviso
`vazio({ texto, acao })`; "Carregando…"; `toast(texto, "ok"|"erro"|"info")`.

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
    PW=<caminho do playwright-core> OUT=<pasta> node docs/teste-ui/telas.js

Capturas em 1440/768/375 e medidas de altura, raio, fonte, contraste, nomes acessíveis, foco e rolagem lateral.

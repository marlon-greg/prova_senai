# Plano: abrir a aula do sistema de aulas dentro do sistema de provas

> Pedido do professor em 10/12/2026. **Construído e publicado no mesmo dia** (provas `6d71126`, aulas `b338675`).
> Diferença do plano: a aula vai copiada dentro da prova (`provas/{id}.aulasConsulta`), sem leitura nem login no quadro.
> Código: `js/aula-embutida.js` (provas) e `site/embutir.html` + `site/js/embutir.js` (aulas). Falta: aulas em Estudos.
> O texto abaixo é o plano original.

## O que o professor vê

- **Nova somativa → Material de consulta:** além dos PDFs, uma lista **Aulas** filtrada pela matéria da prova.
  Marca uma ou várias.
- O botão 👁 abre a aula exatamente como o aluno vai ver.

## O que o aluno vê

- No mesmo painel ao lado das questões, uma aba por material: `📄 DML.pdf` · `🖥 Aula 8 — JOIN`.
- A aula aparece só com os slides e ◀ ▶: sem menu, sem chat, sem sessão ao vivo, sem links para fora.
- Depois da prova, a mesma aula pode aparecer em **Estudos → Material de estudo**.

## O que precisa mudar

### 1. Sistema de aulas (`aulas_senai`)

1. Página nova `site/embutir.html?aula=<id>`: reaproveita `carregarDeck()` (`js/deck-aula.js`) e `js/deck.js`,
   em modo só leitura (sem presença, respostas, dúvidas ou anotações).
   Esconde as notas do professor (`aside.prof`).
2. `netlify.toml`: hoje manda `X-Frame-Options: SAMEORIGIN`, que **bloqueia** abrir o site dentro das provas.
   Para `/embutir.html`, trocar por `Content-Security-Policy: frame-ancestors 'self' https://marlon-greg.github.io`.
   Como a regra atual vale para `/*`, ela tem de deixar de cobrir essa página (cabeçalhos do Netlify se somam).

### 2. Sistema de provas (`prova_senai`)

1. Campo novo na prova: `aulasConsulta: [{ id, titulo }]`.
2. Formulário da prova: listar a coleção `aulas` (as regras já deixam a equipe ler) filtrada pela matéria/turma.
3. `prepararConsulta()` em `js/aluno.js`: uma aba de aula carrega o `iframe` que já existe (`#consultaFrame`)
   com `https://aulassenai.netlify.app/embutir.html?aula=<id>`.

## Pontos a testar antes de prometer

- **Login dentro do quadro.** São endereços diferentes (github.io e netlify.app); o navegador pode não repassar o
  login para o quadro. Saída recomendada: a página das provas lê a aula no banco (mesmo projeto Firebase, o aluno da
  turma já tem permissão) e envia o conteúdo para o quadro por `postMessage`, conferindo a origem dos dois lados.
- **Antifraude.** Clicar dentro do quadro tira o foco da página; o material de consulta já é tratado como exceção
  em `js/aluno.js`, conferir que vale para a aula também.
- **Links dentro dos slides** não podem abrir aba nova durante a prova: o `sandbox` do quadro das aulas fica sem
  `allow-popups`.

## Ordem sugerida

1. `embutir.html` + cabeçalho no Netlify, testado sozinho.
2. Quadro nas provas com uma aula fixa, no modo teste.
3. Escolha da aula no formulário da prova.
4. Material de estudo para o aluno (aulas + PDFs da matéria dele).

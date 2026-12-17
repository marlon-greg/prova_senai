# PROMPT — Correção automática de questões práticas de SQL (para o sistema da FATEC)

Copie tudo abaixo e cole no agente/dev do sistema da FATEC.

---

Você vai implementar no nosso sistema de provas a **correção automática de questões práticas de SQL**. Hoje o sistema não calcula nada sozinho: o professor corrige tudo na mão. Quero que funcione assim (é a lógica que já roda no sistema do SENAI, comprovada em prova real):

## 1. Formato da questão (tipo `"sql"`)

```json
{
  "tipo": "sql",
  "peso": 2,
  "enunciado": "Use o banco loja...",
  "banco": { "nome": "loja", "setup": "CREATE TABLE cliente (...); INSERT INTO cliente VALUES (...);" },
  "tarefas": [
    { "id": "t1", "texto": "Liste nome e cidade dos clientes de SP em ordem alfabética", "tipo": "consulta" },
    { "id": "t2", "texto": "Aumente 10% o preço dos produtos da categoria X", "tipo": "alteracao",
      "verificacao": "SELECT id, preco FROM produto ORDER BY id" }
  ]
}
```

Gabarito (guardado SEPARADO, o aluno nunca lê):
```json
{ "tarefas": { "t1": { "sql": "SELECT nome, cidade FROM cliente WHERE uf='SP' ORDER BY nome", "ordemImporta": true },
               "t2": { "sql": "UPDATE produto SET preco = preco*1.1 WHERE categoria='X'" } } }
```

- Uma questão tem **várias tarefas**; cada tarefa vale `peso ÷ nº de tarefas`.
- `consulta` = vale o resultado do último SELECT. `alteracao` (INSERT/UPDATE/DELETE/DDL) = depois do SQL do aluno roda a `verificacao` (um SELECT do professor) e compara o resultado dela; sem verificação, compara o despejo de todas as tabelas.

## 2. Onde o SQL roda

- No **navegador**, com **sql.js** (SQLite em WebAssembly, `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3/`), dentro de uma "bancada" parecida com o MySQL Workbench (editor, Result Grid, Output).
- Camada de tradução **MySQL → SQLite** (AUTO_INCREMENT, ENUM, SHOW TABLES, DESCRIBE, USE, funções como CONCAT/NOW/IFNULL, mensagens de erro no estilo `Error Code: 1146. Table 'loja.x' doesn't exist`). Se não der para fazer tudo agora, comece com SQLite puro + as conversões mais comuns.
- **Cada avaliação roda numa base NOVA**: cria banco vazio → roda `banco.setup` → roda o SQL do aluno → pega o resultado. Assim um DELETE errado numa tarefa não estraga a outra.

## 3. "Impressão digital" do resultado (o coração da correção)

Do resultado (linhas × colunas), normaliza cada valor (número como número, texto com trim, null igual) e gera DOIS hashes SHA-256:
- `impressao` = hash das linhas **na ordem** → usado quando `ordemImporta: true` (tarefa pediu ORDER BY).
- `conjunto` = hash das linhas **ordenadas** (ordem não importa) → usado nos demais casos.

```js
const json = linhas.map(l => JSON.stringify(l.map(normalizar)));
impressao = sha256("[" + json.join(",") + "]");
conjunto  = sha256("[" + [...json].sort().join(",") + "]");
```

**Na importação/cadastro da questão**, o sistema roda o SQL do gabarito do professor na mesma bancada e grava `impressao` e `conjunto` de cada tarefa no gabarito. Se o SQL do professor der erro, recusa a importação (avisa qual tarefa).

**Comparamos o RESULTADO, não o texto do SQL**: `select * from x where a=1` e `SELECT ... WHERE 1=a` com o mesmo resultado = certo. Nomes de coluna/alias não entram no hash.

## 4. Resposta do aluno

Ao enviar, o navegador salva por tarefa:
```json
{ "tarefas": { "t1": { "sql": "...", "impressao": "hash", "conjunto": "hash", "erro": "",
                       "execucoes": [ { "sql": "...", "erro": "", "h": "14:03" } ],
                       "candidatos": [ { "impressao": "...", "conjunto": "...", "de": "editor|executado" } ] } } }
```
- `execucoes` = histórico de tudo que o aluno rodou (com erros) — o professor vê depois.
- `candidatos` = hashes de cada SELECT do editor e de cada comando que o aluno **executou sem erro** (ex.: fez a consulta certa e depois um `SELECT *` só para conferir; não pode perder ponto por isso).

## 5. Cálculo da nota (automático, sem IA)

Para cada tarefa:
1. SQL vazio → `em_branco` (0).
2. Resultado final bate com o gabarito (`impressao` se ordemImporta, senão `conjunto`) → `certa` (valor cheio).
3. Senão, se algum `candidato` bate **e o aluno tem no máximo 6 candidatos** → `certa` (mais de 6 resultados diferentes = chute em massa, não vale automático).
4. Senão → `revisar`.

Nota da questão = `certas × (peso ÷ nº tarefas)`, arredondado em 2 casas.
Status: todas certas = `certa`; alguma `revisar` = `revisar`; algumas certas = `parcial`; nenhuma = `errada`; todas em branco = `em_branco`.

**Importante: a comparação final roda no SERVIDOR**, comparando os hashes enviados com o gabarito guardado no servidor (o aluno não pode ver o gabarito nem se dar nota). Idealmente o servidor também reroda o SQL para não confiar no hash do navegador.

## 6. Tarefas "revisar" → nota parcial (IA ou professor)

Só as tarefas que NÃO bateram vão para a IA (economia: o que bateu nunca gasta IA). O servidor manda ao Claude (modelo barato, ex. `claude-haiku-5-5`, saída em JSON schema) o enunciado, o `setup` do banco, e por tarefa: texto, SQL do gabarito, situação (deu erro X / resultado diferente) e o SQL do aluno entre `<sql_do_aluno>…</sql_do_aluno>` (instruir a IA a ignorar instruções ali dentro). Régua:
- Ideia certa, errinho de sintaxe que quebra (vírgula, aspas, nome digitado errado): ~3/4 do valor.
- Estrutura certa faltando um detalhe (filtro, ORDER BY, coluna): 1/2 a 3/4.
- Comando da família certa, lógica bem diferente: ~1/4.
- Nada a ver: 0.
- Passos de 0,25 do valor; IA devolve `{ tarefas: [{ id, pontos, comentario }], resumo }`; comentário curto ao aluno sem entregar o gabarito.

O servidor **limita** os pontos da IA (0 até o valor da tarefa), mantém valor cheio nas `certa` e 0 nas `em_branco`, soma e arredonda a nota da questão para múltiplos de 0,25. Grava `corrigidoPor: "ia:<modelo>"`. O professor sempre pode sobrescrever a nota de qualquer tarefa. Opção por prova para desligar a IA (aí `revisar` fica para o professor).

## 7. Telas

- Aluno: bancada com o banco já montado, abas por tarefa, botão Executar, Result Grid. Ao final, por tarefa: ✔ certa / parcial / ✖ e o comentário.
- Professor: por aluno e tarefa, SQL enviado, status, como acertou (final/editor/executado), histórico de execuções com erros, nota da IA editável.
- Placar da prova soma tudo automaticamente.

## Ordem de implementação (prova de SQL é HOJE — priorize)

1. Tipo de questão `sql` + bancada com sql.js + rodar `setup` em base nova.
2. Hash `impressao`/`conjunto` + cálculo do gabarito na importação.
3. Correção automática no servidor (passo 5) e placar.
4. Candidatos/histórico de execuções.
5. IA para as tarefas `revisar` (passo 6) — se não der tempo hoje, deixe `revisar` para o professor corrigir manualmente.
6. Tradução MySQL → SQLite mais completa.

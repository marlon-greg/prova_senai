# Integração Planejamento (Celso) + Autoavaliação (Daniel) no sistema de provas

Contrato geral: `aulas_senai/docs/INTEGRACAO.md` (seções 1, 2, 4 e 6). Aqui: o que foi feito deste lado e o **formato que assumimos** para as coleções `integ_*`.

## Camada fina
`js/integracao.js` é o único arquivo que as telas usam. Fonte: `integ_*` no Firestore ou, com `?integdemo=1` (painel), dados fictícios de `js/integracao-demo.js`.
Contas puras (testáveis no Node): `js/integracao-calculo.js`. Nunca chama Celso/Daniel, nunca grava em `integ_*`.

## Formato assumido de `integ_*` (confirmar com o sistema de aulas)
- `integ_turmas/{idCelso}`: `codigo, nome, ativo, serie, grupo, anoLetivo, turmaAnteriorId`.
- `integ_ucs/{id}`: `sigla, nome`.
- `integ_planos/{id}`: `turmaId, ucSigla, semestre, ativo, encontros[{ordem,data,capacidades:[{tipo,numero}]}], avaliacoes[{id,nome,tipo,dataAplicacao,aulasRelacionadas}]`. A capacidade da prova = união das capacidades dos encontros em `aulasRelacionadas`.
- `integ_catalogoDaniel/{ucSigla}`: `capacidades[{tipo,numero,nome,ativo}]`, `criterios[{capacidade:{tipo,numero},numero,texto,ativo}]` (também aceita um documento por item com `kind`).
- `integ_autoavaliacaoStatus/{emailMinusculo}`: `{ email, respondidas: { "BD-TECNICA-7": "<ISO da resposta>" }, naoConsigo: { "BD-TECNICA-8": n }, atualizadoEm }`. **Só entram em `respondidas` as capacidades respondidas.** Chave = `UC-TIPO-NÚMERO`. Uma coisa que o status por aluno precisa: ser por e-mail, não por turma.
- `integ_sync/ultimo`: `{ ok, em, erro }`.

## O que existe
1. **Pré-cadastro**: coleção nossa `provasPre/{avaliacaoId}` (id da avaliação do Celso). Nasce `pre-cadastrada`; o professor confirma (abre a "Nova somativa" já preenchida), edita data/nome ou descarta. Idempotente: se já foi confirmada, descartada ou editada, a sincronização não mexe. Painel: Somativas → "Previstas no planejamento".
2. **Capacidades e critérios** vêm do catálogo do Daniel ao confirmar; a prova guarda uma **cópia** em `provas/{id}.integ` (`capacidades`, `criterios`, `chavesCap`, `fotoEm`). Critério desativado depois não some da prova já criada.
3. **Alerta de autoavaliação**: `provas/{id}.integ.exigeAutoavaliacao`. Painel: botão "Autoavaliação" na prova (quem fez, quem não fez, quem marcou NÃO CONSIGO como atenção, liberar com motivo). Aluno: aviso na lista e ao abrir a prova.
   - **Trava nas regras** (`autoOk` em `firestore.rules`): sem a chave de cada capacidade em `integ_autoavaliacaoStatus/{email}.respondidas`, e sem `provas/{id}/liberacoesAuto/{email}`, a tentativa não nasce.
   - Liberação: `provas/{id}/liberacoesAuto/{email}` = `{email, motivo (≥5 letras), por, em}`; só criar (não edita nem apaga, exceto admin).
4. **Turma**: ligação pelo id interno do Celso, guardado em `turmas/{id}.integTurmaId` na 1ª confirmação (código é só atributo). Turma `ativo=false` não gera mais pré-cadastro, e nada é apagado.
5. **Regras**: `integ_*` só leitura (equipe; aluno só o próprio status), dentro do bloco `AULAS`. Escrita só pela conta de serviço.

## Limites conhecidos
- A regra confere que a capacidade **foi respondida**, não **quando**. O "antes da data da prova" é conferido na tela (resposta depois da data aparece como pendente), mas as regras não comparam datas por capacidade (não há laço nas regras).
- A tela "Nova somativa" ainda tem o seletor antigo de critérios (`criteriosOficiais`, plano de ensino). Os critérios da integração aparecem na confirmação; unir os dois fica para quando as coleções reais existirem.

## Testes
- Regras: `firebase emulators:exec --only firestore --project demo-teste "node docs/teste-ui/regras-integracao.js"` (17 casos).
- Painel com dados fictícios: abrir `admin.html?integdemo=1` → Somativas.

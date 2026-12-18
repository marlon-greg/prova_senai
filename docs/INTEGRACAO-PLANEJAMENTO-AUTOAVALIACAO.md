# Integração Planejamento (Celso) + Autoavaliação (Daniel) no sistema de provas

Contrato geral: `aulas_senai/docs/INTEGRACAO.md` (seções 1, 2, 4 e 6). Aqui: o que foi feito deste lado e o **formato que assumimos** para as coleções `integ_*`.

## Camada fina
`js/integracao.js` é o único arquivo que as telas usam. Fonte: `integ_*` no Firestore ou, com `?integdemo=1` (painel), dados fictícios de `js/integracao-demo.js`.
Contas puras (testáveis no Node): `js/integracao-calculo.js`. Nunca chama Celso/Daniel, nunca grava em `integ_*`.

## Mudança de 18/12 (API do Celso)
O Celso NÃO grava `integ_planos/turmas/ucs/turmaUcs` (essas coleções não serão preenchidas). A API dele é por professor logado:
`GET https://gestao-horario-escolar.vercel.app/api/planos?turma=<código>&uc=<SIGLA>` com o **ID token do Google** da pessoa (`js/planejamento-api.js`, copiado do aulas_senai). Um plano por turma+UC; 404 = sem plano ou sem acesso. Pendência: o Celso liberar CORS para o endereço de provas.
- Botão **"Buscar provas do Planejamento"** (Somativas → Previstas no planejamento): o professor marca turmas (as daqui) e matérias (siglas) e o sistema busca cada par.
- Cada avaliação vira `provasPre/{turmaId__UC__semestre__data__nome}` (a API não dá id; essa é a chave estável). Mudou nome ou data no Celso = é outro pré-cadastro.
- Capacidades da prova = união das capacidades dos encontros cujo `aulas` cruza com `aulas_relacionadas` (lê "1-7", "15 a 21", "1, 3 e 5"). Só TECNICA, e só as que existem no catálogo do Daniel. Se não der para ligar, o professor marca à mão ao confirmar.
- Turmas são as do provas (`turmas`); a UC vem do catálogo do Daniel + plano de curso.

## Formato lido de `integ_*` (confirmado com o sistema de aulas)
- `integ_catalogoDaniel`: um doc por item com `kind`. Capacidade: `{ucSigla,tipo,numero,descricao}`; critério: `{ucSigla,tipo,capacidade(número),numero,texto,explicacao,ativo}`.
- `integ_autoavaliacaoStatus/{email}`: `{email, respondidas:{"BD-TECNICA-7":ISO}, naoConsigo:{"BD-TECNICA-7":n}, atualizadoEm}` (só TECNICA, só respondidas).
- `integ_sync/ultimo`: `{em, ok, falhas[]}`.

## O que existe
1. **Pré-cadastro**: coleção nossa `provasPre`. Nasce `pre-cadastrada`; o professor confirma (abre a "Nova somativa" já preenchida), edita data/nome ou descarta. Idempotente: já confirmada, descartada ou editada, a busca não mexe. Painel: Somativas → "Previstas no planejamento".
2. **Capacidades e critérios** vêm do catálogo do Daniel ao confirmar; a prova guarda uma **cópia** em `provas/{id}.integ` (`capacidades`, `criterios`, `chavesCap`, `fotoEm`). Critério desativado depois não some da prova já criada.
3. **Alerta de autoavaliação**: `provas/{id}.integ.exigeAutoavaliacao`. Painel: botão "Autoavaliação" na prova (quem fez, quem não fez, quem marcou NÃO CONSIGO como atenção, liberar com motivo). Aluno: aviso na lista e ao abrir a prova.
   - **Trava nas regras** (`autoOk` em `firestore.rules`): sem a chave de cada capacidade em `integ_autoavaliacaoStatus/{email}.respondidas`, e sem `provas/{id}/liberacoesAuto/{email}`, a tentativa não nasce.
   - Liberação: `provas/{id}/liberacoesAuto/{email}` = `{email, motivo (≥5 letras), por, em}`; só criar (não edita nem apaga, exceto admin).
4. **Turma**: a do provas (`turmas/{id}`); a chave do pré-cadastro usa o id daqui, que não muda quando o código vira 2A no ano seguinte. Nada é apagado.
5. **Regras**: `integ_*` só leitura (equipe; aluno só o próprio status), dentro do bloco `AULAS`. Escrita só pela conta de serviço.

## Limites conhecidos
- A regra confere que a capacidade **foi respondida**, não **quando**. O "antes da data da prova" é conferido na tela (resposta depois da data aparece como pendente), mas as regras não comparam datas por capacidade (não há laço nas regras).
- A tela "Nova somativa" ainda tem o seletor antigo de critérios (`criteriosOficiais`, plano de ensino). Os critérios da integração aparecem na confirmação; unir os dois fica para quando as coleções reais existirem.

## Testes
- Regras: `firebase emulators:exec --only firestore --project demo-teste "node docs/teste-ui/regras-integracao.js"` (17 casos).
- Painel com dados fictícios: abrir `admin.html?integdemo=1` → Somativas → "Buscar provas do Planejamento" (turma + BD).

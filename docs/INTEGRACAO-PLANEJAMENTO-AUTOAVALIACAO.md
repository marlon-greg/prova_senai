# Integração Planejamento (Celso) + Autoavaliação (Daniel) no sistema de provas

Contrato geral: `aulas_senai/docs/INTEGRACAO.md` (seções 1, 2, 4 e 6). Aqui: o que foi feito deste lado e o **formato que assumimos** para as coleções `integ_*`.

## Camada fina
`js/integracao.js` é o único arquivo que as telas usam. Fonte: `integ_*` no Firestore ou, com `?integdemo=1` (painel), dados fictícios de `js/integracao-demo.js`.
Contas puras (testáveis no Node): `js/integracao-calculo.js`. Nunca chama Celso/Daniel, nunca grava em `integ_*`.

## Mudança de 18/12 (API do Celso)
O Celso NÃO grava `integ_planos/turmas/ucs/turmaUcs` (essas coleções não serão preenchidas). A API dele é por professor logado:
`GET https://gestao-horario-escolar.vercel.app/api/planos?turma=<código>&uc=<SIGLA>` com o **ID token do Google** da pessoa (`js/planejamento-api.js`, copiado do aulas_senai). Um plano por turma+UC; 404 = sem plano ou sem acesso. Pendência: o Celso liberar CORS para o endereço de provas.
- Botão **"Buscar provas do Planejamento"**: uma chamada a `GET /api/planos/meus` lista as turmas x UCs do professor (ligadas às turmas daqui pelo nome, sem contar maiúsculas, hífens e espaços); ele marca e o sistema busca `/api/planos?turma=&uc=&semestre=` de cada uma. A rota já está no ar com CORS liberado para o endereço do provas (testado pelo sistema de aulas); o ID token do Google ainda não foi testado em navegador real.
- Cada avaliação vira `provasPre/celso_<id da avaliação>` (`avaliacoes[].id` do Celso). Mudou nome ou data no Celso: atualiza, se o professor não editou.
- Capacidades da prova = união das capacidades dos encontros (não cancelados) cujo `aulas` cruza com `aulas_relacionadas` (lê "1-7", "15 a 21", "1, 3 e 5"). O texto é livre e a numeração não é garantida: só vira capacidade se o número existir no catálogo do Daniel **e** o nome da linha bater. Só TECNICA. Se não der para ligar, o professor marca à mão ao confirmar.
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

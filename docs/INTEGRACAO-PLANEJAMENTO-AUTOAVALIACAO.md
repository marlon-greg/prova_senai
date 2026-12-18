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
- **Plano real (PBE-2):** `avaliacoes[]` pode vir vazio. Aí cada encontro cujo texto de instrumentos/estratégias casa /somativa\s*(\d+)?/ vira "Somativa N" (data do encontro, chave `celso_<plano.id>-somN`); a tela avisa que foi lida dos encontros. Se o Celso mandar `avaliacoes[]`, ele tem prioridade (chave = `avaliacoes[].id`).
- **UC com sufixo = ano letivo** ("PBE-2"): a API é chamada com a sigla inteira; catálogo do Daniel e nome da matéria usam a base ("PBE", tabela `UC_BASE` igual à do sistema de aulas). O sufixo é o ano da turma e é conferido (`anoDaTurma`, `sufixoUc`, `ucCombinaComTurma`): PBE-2/PSOF-2 só valem em turma de 2º ano (ex.: DETS-I-2A-27CTS). Par com ano incompatível fica desabilitado na busca e não gera pré-cadastro.
- **Capacidades pelo NOME** (o texto é livre, com ou sem número, várias por linha, e os números se repetem entre técnicas e socioemocionais): entra a capacidade do catálogo do Daniel cujo nome (sem "Demonstrar") aparece no texto dos encontros. Com `aulas_relacionadas`: encontros cujas aulas cruzam; avaliação derivada: encontros desde a somativa anterior. Encontro cancelado não conta. O que não casar fica sem vínculo; o professor confere ao confirmar.
- **Autoavaliação só cobre capacidades técnicas** (o status do Daniel só traz técnicas): as socioemocionais ficam na prova mas não entram em `integ.chavesCap` nem na exigência.
- Login: o ID token fica na aba (sessionStorage, ~1 h) e, se o One Tap for bloqueado, aparece o botão "Continuar com o Google" (`js/planejamento-api.js`, igual ao aulas).
- Turmas são as do provas (`turmas`); a UC vem do catálogo do Daniel + plano de curso.

## Formato lido de `integ_*` (confirmado com o sistema de aulas)
- `integ_catalogoDaniel/{SIGLA}`: **um doc por UC** (sigla sem sufixo de ano). `capacidades[{tipo,numero,nome,descricao,ativo}]` (o texto da capacidade é `descricao`) e `criterios[{capacidade:{tipo,numero},numero,texto,explicacao,ativo,ref?}]`. O formato antigo (um doc por item, com `kind`) ainda é aceito por `normalizarCatalogo`.
- `integ_autoavaliacaoStatus/{emailMinúsculo}`: um doc por aluno, `{respondidas:{"BD-TECNICA-7":ISO}, naoConsigo:{…}}`. Só TECNICA; a capacidade entra em `respondidas` só quando todos os critérios ativos dela foram respondidos. Chave: `UC-TIPO-N`.
- `integ_sync/ultimo`: `{em, ok, falhas[]}`.
- Não usadas: `integ_planos`, `integ_turmas`, `integ_ucs`, `integ_turmaUcs`, `integ_aplicacoes`.

## O que existe
1. **Pré-cadastro**: coleção nossa `provasPre`. Nasce `pre-cadastrada`; o professor confirma (abre a "Nova somativa" já preenchida), edita data/nome ou descarta. Idempotente: já confirmada, descartada ou editada, a busca não mexe. Painel: Somativas → "Previstas no planejamento".
2. **Capacidades e critérios** vêm do catálogo do Daniel ao confirmar; a prova guarda uma **cópia** em `provas/{id}.integ` (`capacidades`, `criterios`, `chavesCap`, `fotoEm`). Critério desativado depois não some da prova já criada.
3. **Alerta de autoavaliação**: `provas/{id}.integ.exigeAutoavaliacao`. Painel: botão "Autoavaliação" na prova (quem fez, quem não fez, quem marcou NÃO CONSIGO como atenção, liberar com motivo). Aluno: aviso na lista e ao abrir a prova.
   - **Trava nas regras** (`autoOk` em `firestore.rules`): sem a chave de cada capacidade em `integ_autoavaliacaoStatus/{email}.respondidas`, e sem `provas/{id}/liberacoesAuto/{email}`, a tentativa não nasce.
   - **Sem dado não barra** (`autoConfiavel`): aluno sem doc de status só é barrado se o último sync tem `ok === true` **e** o doc da UC existe no catálogo. Sync com falha, ou sigla que mudou/sumiu do catálogo, não trava ninguém. Na tela aparece como "sem dado".
   - Liberação: `provas/{id}/liberacoesAuto/{email}` = `{email, motivo (≥5 letras), por, em}`; só criar (não edita nem apaga, exceto admin).
4. **Turma**: a do provas (`turmas/{id}`); a chave do pré-cadastro usa o id daqui, que não muda quando o código vira 2A no ano seguinte. Nada é apagado.
5. **Regras**: `integ_*` só leitura (equipe; aluno só o próprio status), dentro do bloco `AULAS`. Escrita só pela conta de serviço.

## Critérios e marcadores
Critérios com `ref` (vindos do Daniel) não trazem `grupo`/`sinal`; `extrasPeloTexto` (`js/plano-ensino.js`) deduz do texto (prazo, busca, grupo/equipe/dupla). A tabela antiga `EXTRAS` (bd.cr40…) vale só para docs sem `ref`. Os critérios oficiais (`criteriosOficiais`) ficam em cópia no navegador por 6 h, com fallback para a última cópia se o Firebase falhar.

## Limites conhecidos
- Ligar `CRITERIOS_OFICIAIS=1` no sistema de aulas troca os ids antigos (`bd.crNN`), que deixam de casar com provas/evidências já existentes, e o catálogo do Daniel tem só 1 critério socioemocional por capacidade (somem os sinais tempo/iniciativa/coopera e o marcador "grupo" do BD). Decisão do dono do sistema.
- O login do Google (ID token) para a API do Celso e os dados reais de `integ_*` ainda não foram testados; as coleções ficam vazias até o sync rodar.
- A regra confere que a capacidade **foi respondida**, não **quando**. O "antes da data da prova" é conferido na tela (resposta depois da data aparece como pendente), mas as regras não comparam datas por capacidade (não há laço nas regras).
- A tela "Nova somativa" ainda tem o seletor antigo de critérios (`criteriosOficiais`, plano de ensino). Os critérios da integração aparecem na confirmação; unir os dois fica para quando as coleções reais existirem.

## Testes
- Regras: `firebase emulators:exec --only firestore --project demo-teste "node docs/teste-ui/regras-integracao.js"` (20 casos, incluindo sigla fora do catálogo e sync com falha = não barra).
- Painel com dados fictícios: abrir `admin.html?integdemo=1` → Somativas → "Buscar provas do Planejamento" (turma + BD).

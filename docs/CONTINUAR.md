# Onde paramos (17/12/2026)

Para continuar em outro computador: atualize os dois repositórios (`git pull` em `prova_senai` e em `aulas_senai`) e peça para o assistente ler este arquivo.

## Feito e publicado

- **CSS dividido** nos dois sistemas: `css/style.css` virou índice; as partes estão em `css/estilo/`.
- **`admin.js` dividido** em `js/admin-*.js` (nos arquivos novos, o que roda na carga fica dentro de `naCarga`).
- **Laboratório de Redes 2** (commit `1acc965`): `ferramenta-redes.html` + `js/redes*.js` + `css/redes.css`. Área de trabalho dos computadores, IoT, Wi-Fi com alcance, atividades opcionais e questão de prova (`tipo: "diagrama"`, `diagrama: "rede"`).

## Falta conferir no laboratório

- Fazer uma prova inteira na turma de teste, com questão de rede, e entregar como aluno. A questão, a correção e o editor foram testados separados, com Firebase simulado.
- Conferir que o Worker de correção publicou na Cloudflare.
- Não há RIP/OSPF, NAT nem ACL.
- No teste de tela `docs/teste-ui/redes.js`, o guia de IoT termina em 4 de 6. Falta ver se é o teste (provável: cria a automação para o aparelho errado) ou o guia.

## Próxima tarefa (ainda não começada)

Ferramenta própria no estilo do Wokwi, em Ferramentas: Arduino, Raspberry Pi Pico, Raspberry Pi etc.

- Usada também **dentro das provas**: nascer com modo prova e correção objetiva (mesmo caminho da rede, ver `servidor/diagrama-correcao.js`).
- Sem missões nem carinhas nos equipamentos; atividades sugeridas/guias só se a pessoa quiser.
- Proposta feita, aguardando resposta: começar por Arduino Uno (C++) e Pico (MicroPython), com protoboard, fios, LED, botão, sensores, display e monitor serial. Raspberry Pi completo depois, simplificado (terminal e Python).

## Depois, sem pressa

Dividir `js/aluno.js` e `js/admin-somativas.js`.

## Como testar

- Lógica da rede: `node docs/teste-ui/redes-motor.mjs`
- Telas: `node docs/teste-ui/redes.js` (usa o Playwright e o Edge; ver os caminhos em `docs/teste-ui/base.js`)

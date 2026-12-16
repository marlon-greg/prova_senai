# Teste do módulo Projetos (painel e aluno) sem Firebase
Roda o código de verdade (`js/admin-projetos.js`, `js/aluno-projetos.js`) no Edge, com o Firestore trocado por um simulado em memória (`stubs.js`).
Cobre: criar projeto sem Apresentação, equipe com e sem e-mail, gerar dailies, desconto e nota, liberar notas, aluno respondendo a daily e vendo a nota.

    PW=<caminho do playwright-core> node docs/teste-projetos/run.js 1200   # largura da janela (ex.: 390)

Não testa as regras do `firestore.rules` (só o emulador do Firebase testa).

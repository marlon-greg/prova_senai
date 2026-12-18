// Teste das regras da integração (autoavaliação, integ_*, liberação auditável) no emulador do Firestore.
// Uso:  firebase emulators:exec --only firestore --project demo-teste "node docs/teste-ui/regras-integracao.js"
const HOST = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080", P = "demo-teste";
const B = `http://${HOST}/v1/projects/${P}/databases/(default)/documents`;
const jwt = email => { const b = o => Buffer.from(JSON.stringify(o)).toString("base64url"); return `${b({ alg: "none", typ: "JWT" })}.${b({ user_id: email.split("@")[0], sub: email.split("@")[0], email, email_verified: true, firebase: { sign_in_provider: "google.com" } })}.`; };
const val = v => v === null ? { nullValue: null } : typeof v === "string" ? { stringValue: v } : typeof v === "boolean" ? { booleanValue: v } : typeof v === "number" ? { integerValue: String(v) }
  : Array.isArray(v) ? { arrayValue: { values: v.map(val) } } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, val(x)])) } };
const campos = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, val(v)]));
async function escrever(token, caminho, dados, serverTs = []) {   // commit: permite o carimbo de hora do servidor
  const r = await fetch(`http://${HOST}/v1/projects/${P}/databases/(default)/documents:commit`, { method: "POST", headers: { Authorization: "Bearer " + token, "content-type": "application/json" },
    body: JSON.stringify({ writes: [{ update: { name: `projects/${P}/databases/(default)/documents/${caminho}`, fields: campos(dados) }, updateTransforms: serverTs.map(f => ({ fieldPath: f, setToServerValue: "REQUEST_TIME" })) }] }) });
  return r.status;
}
const ler = async (token, caminho) => (await fetch(`${B}/${caminho}`, { headers: { Authorization: "Bearer " + token } })).status;
const JOAO = jwt("joao@aluno.senai.br"), OWNER = "owner", PROF = jwt("prof@docente.senai.br"), ANA = jwt("ana@aluno.senai.br"), BRUNO = jwt("bruno@aluno.senai.br");
let falhas = 0; const ok = (nome, cond) => { console.log((cond ? "ok   " : "FALHA") + "  " + nome); if (!cond) falhas++; };
const novaTent = (uid, email, p) => ({ uid, email, nome: "x", provaId: p, bancoId: "b1", questoesIds: ["q1"], finalizadaEm: null, indiceAtual: 0 });
(async () => {
  await escrever(OWNER, "config/geral", { dominiosAlunos: ["aluno.senai.br"] });
  await escrever(OWNER, "equipe/prof@docente.senai.br", { papel: "professor" });
  await escrever(OWNER, "turmas/t1", { nome: "T1", emails: ["ana@aluno.senai.br", "bruno@aluno.senai.br", "joao@aluno.senai.br"] });
  await escrever(OWNER, "provas/p1", { liberada: true, turmaId: "t1", bancoId: "b1", nQuestoes: 1, integ: { exigeAutoavaliacao: true, ucSigla: "BD", chavesCap: ["BD-TECNICA-7"] } });
  await escrever(OWNER, "provas/p2", { liberada: true, turmaId: "t1", bancoId: "b1", nQuestoes: 1, integ: { exigeAutoavaliacao: true, ucSigla: "ANTIGA", chavesCap: ["ANTIGA-TECNICA-7"] } });
  await escrever(OWNER, "integ_sync/ultimo", { ok: true });
  await escrever(OWNER, "integ_catalogoDaniel/BD", { ucSigla: "BD" });
  await escrever(OWNER, "provas/p0", { liberada: true, turmaId: "t1", bancoId: "b1", nQuestoes: 1 });
  await escrever(OWNER, "integ_autoavaliacaoStatus/ana@aluno.senai.br", { email: "ana@aluno.senai.br", respondidas: { "BD-TECNICA-7": "2026-12-01T10:00:00Z" } });
  await escrever(OWNER, "integ_planos/pl1", { ucSigla: "BD" });
  const tent = (tok, u, e, p) => escrever(tok, `tentativas/${u}_${p}`, novaTent(u, e, p), ["iniciadaEm"]);
  ok("aluno que respondeu a autoavaliação começa a prova", await tent(ANA, "ana", "ana@aluno.senai.br", "p1") === 200);
  ok("aluno SEM autoavaliação é barrado pelas regras", await tent(BRUNO, "bruno", "bruno@aluno.senai.br", "p1") === 403);
  ok("prova sem exigência continua abrindo para quem não tem autoavaliação", await tent(BRUNO, "bruno", "bruno@aluno.senai.br", "p0") === 200);
  ok("sigla que sumiu do catálogo (troca de siglas) = sem dado, NÃO barra", await tent(BRUNO, "bruno", "bruno@aluno.senai.br", "p2") === 200);
  await escrever(OWNER, "integ_sync/ultimo", { ok: false });
  ok("sincronização com falha = sem dado, NÃO barra", await tent(JOAO, "joao", "joao@aluno.senai.br", "p1") === 200);
  await escrever(OWNER, "integ_sync/ultimo", { ok: true });
  ok("aluno logado lê integ_sync e o catálogo", await ler(BRUNO, "integ_sync/ultimo") === 200 && await ler(BRUNO, "integ_catalogoDaniel/BD") === 200);
  const lib = (tok, em, d) => escrever(tok, `provas/p1/liberacoesAuto/${em}`, d, ["em"]);
  ok("aluno não consegue se liberar sozinho", await lib(BRUNO, "bruno@aluno.senai.br", { email: "bruno@aluno.senai.br", motivo: "quero fazer", por: "bruno@aluno.senai.br" }) === 403);
  ok("professor: motivo curto é recusado", await lib(PROF, "bruno@aluno.senai.br", { email: "bruno@aluno.senai.br", motivo: "ab", por: "prof@docente.senai.br" }) === 403);
  ok("professor: não pode assinar com o nome de outro", await lib(PROF, "bruno@aluno.senai.br", { email: "bruno@aluno.senai.br", motivo: "fez em papel", por: "outro@docente.senai.br" }) === 403);
  ok("professor libera com motivo e nome", await lib(PROF, "bruno@aluno.senai.br", { email: "bruno@aluno.senai.br", motivo: "fez em papel com o professor", por: "prof@docente.senai.br" }) === 200);
  ok("liberação não pode ser reescrita (auditável)", await lib(PROF, "bruno@aluno.senai.br", { email: "bruno@aluno.senai.br", motivo: "mudei o motivo", por: "prof@docente.senai.br" }) === 403);
  ok("depois de liberado, o aluno começa a prova", await tent(BRUNO, "bruno", "bruno@aluno.senai.br", "p1") === 200);
  ok("professor NÃO escreve em integ_planos", await escrever(PROF, "integ_planos/pl1", { ucSigla: "X" }) === 403);
  ok("aluno NÃO escreve no próprio status de autoavaliação", await escrever(BRUNO, "integ_autoavaliacaoStatus/bruno@aluno.senai.br", { email: "bruno@aluno.senai.br", respondidas: { "BD-TECNICA-7": "2026-12-01" } }) === 403);
  ok("professor lê integ_planos", await ler(PROF, "integ_planos/pl1") === 200);
  ok("aluno NÃO lê integ_planos", await ler(ANA, "integ_planos/pl1") === 403);
  ok("aluno lê o PRÓPRIO status", await ler(ANA, "integ_autoavaliacaoStatus/ana@aluno.senai.br") === 200);
  ok("aluno NÃO lê o status de outro", await ler(BRUNO, "integ_autoavaliacaoStatus/ana@aluno.senai.br") === 403);
  ok("professor grava pré-cadastro", await escrever(PROF, "provasPre/av1", { status: "pre-cadastrada" }) === 200);
  ok("aluno NÃO grava pré-cadastro", await escrever(ANA, "provasPre/av2", { status: "pre-cadastrada" }) === 403);
  console.log(falhas ? `\n${falhas} FALHA(S)` : "\ntodas passaram"); process.exit(falhas ? 1 : 0);
})();

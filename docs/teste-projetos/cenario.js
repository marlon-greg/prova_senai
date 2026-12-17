module.exports=async(p,port)=>{
const ok=(n,v)=>console.log(v?'OK  ':'FALHOU',n),pausa=()=>p.waitForTimeout(250);
await p.goto(`http://localhost:${port}/docs/teste-projetos/harness.html`);await p.waitForFunction('window.pronto');
await p.evaluate(()=>{window.__turmas=[{id:'t1',nome:'DETS-2A',alunos:[{nome:'Ana Lima',email:'ana@aluno.senai.br'},{nome:'Bruno Souza',email:'bruno@aluno.senai.br'},{nome:'Carla Dias',email:null}]}];
 H.iniciarProjetos({eu:{email:'prof@senai.br',nome:'Prof. Marlon'},podeEditar:()=>true,listarTurmas:async()=>window.__turmas,alunosDaTurma:t=>t.alunos});H.carregarProjetos();});
await pausa();ok('lista vazia',(await p.textContent('#projetosLista')).includes('Nenhum projeto'));
// criar
await p.click('#btnNovoProjeto');await p.waitForSelector('#pjNome');
await p.fill('#pjNome','Sistema integrador');await p.selectOption('#pjTurma','t1');await p.fill('#pjIni','2026-11-02');await p.fill('#pjFim','2026-12-30');
await p.uncheck('[data-ar="2"][data-k=on]');   // sem Apresentação
await p.click('.drawer-rodape .primario');await pausa();
ok('projeto listado',(await p.textContent('#projetosLista')).includes('Sistema integrador'));
ok('chips sem Apresentação',!(await p.textContent('#projetosLista')).includes('Apresentação'));
// abrir → equipes
await p.click('[data-abrir]');await pausa();await p.click('[data-sub=equipes]');await pausa();
await p.click('[data-nova-eq]');await p.waitForSelector('#eqNome');await p.fill('#eqNome','Agenda de clínica');await p.fill('#eqRepo','github.com/org/e1');
await p.check('[data-al="ana@aluno.senai.br"]');await p.check('[data-al="bruno@aluno.senai.br"]');await p.check('[data-al="carla_dias"]');
await p.click('.drawer-rodape .primario');await pausa();
const proj=await p.evaluate(()=>[...window.__store.entries()].find(([k])=>/^projetos\/[^/]+$/.test(k))[1]);
ok('emails indexados',JSON.stringify(proj.emails)===JSON.stringify(['ana@aluno.senai.br','bruno@aluno.senai.br']));ok('nomesChave (sem e-mail)',JSON.stringify(proj.nomesChave)===JSON.stringify(['carla_dias']));
// dailies
await p.click('[data-sub=dailies]');await pausa();await p.click('[data-gerar]');await p.waitForSelector('.modal [data-r="1"]');await p.click('.modal [data-r="1"]');await pausa();
const nd=await p.evaluate(()=>[...window.__store.entries()].find(([k])=>/^projetos\/[^/]+$/.test(k))[1].dailies.length);ok('dailies geradas ('+nd+')',nd>=8);
// notas
await p.click('[data-sub=notas]');await pausa();
ok('sem Apresentação nas abas',!(await p.textContent('#projetoCorpo')).includes('Apresentação'));
await p.click('[data-desc="0"]');await p.waitForSelector('#dgMot');await p.fill('#dgMot','Falta validar o formulário');await p.click('.drawer-rodape .primario');await pausa();
ok('desconto aparece',(await p.textContent('#projetoCorpo')).includes('Falta validar'));
await p.click('[data-concluir]');await pausa();ok('área concluída',(await p.textContent('#projetoCorpo')).includes('/ 100'));
await p.selectOption('#pjQuem','ana@aluno.senai.br');await pausa();await p.click('[data-nq="1"]');await pausa();
ok('quadro com 3 alunos',(await p.locator('.pj-quadro tr').count())===4);
await p.check('#pjLib');await pausa();
const lib=await p.evaluate(()=>[...window.__store.entries()].find(([k])=>/^projetos\/[^/]+$/.test(k))[1].mostraNota);ok('notas liberadas',lib===true);
await p.screenshot({path:process.env.TEMP+'/prof.png',fullPage:true});
// resumo, parecer e relatório
await p.click('[data-sub=resumo]');await pausa();let t=await p.textContent('#projetoCorpo');
ok('resumo: quem não respondeu aparece como Intervir',t.includes('Intervir')&&t.includes('não respondeu'));
await p.click('[data-parecer]');await p.waitForSelector('#paTexto');await p.selectOption('#paPara','ana@aluno.senai.br');await p.fill('#paTexto','Priorize o login esta semana.');await p.click('.drawer-rodape .primario');await pausa();
ok('parecer listado',(await p.textContent('#projetoCorpo')).includes('Priorize o login'));
await p.click('[data-sub=relatorio]');await pausa();ok('relatório com aluno e nota',(await p.textContent('#pjRel')).includes('Ana Lima')&&(await p.textContent('#pjRel')).includes('Código: 94,6'));
// aluno
const pid=await p.evaluate(()=>[...window.__store.keys()].find(k=>/^projetos\/[^/]+$/.test(k)).split('/')[1]);
await p.evaluate(()=>{document.querySelector('#projetosLista').innerHTML='';H.desenharProjetosAluno(document.querySelector('#alunoBox'),{email:'ana@aluno.senai.br',nome:'Ana Lima'})});await pausa();await pausa();
ok('aluno vê o projeto',(await p.textContent('#alunoBox')).includes('Sistema integrador'));
await p.screenshot({path:process.env.TEMP+'/aluno_daily.png',fullPage:true});ok('aluno vê dailies pendentes',(await p.locator('[data-responder]').count())>0);
await p.click('[data-responder]');await p.waitForSelector('#dyTexto');await p.fill('#dyTexto','Fiz a tela de login');await p.click('#dyDif [data-dif="No código"]');await p.click('.drawer-rodape .primario');await pausa();
const r=await p.evaluate(()=>[...window.__store.entries()].filter(([k])=>k.includes('/dailies/')).map(([k,v])=>[k,v]));
ok('resposta gravada com id data__email',r.length===1&&/__ana@aluno\.senai\.br$/.test(r[0][0])&&r[0][1].dif==='No código');
ok('aluno vê parecer',(await p.textContent('#alunoBox')).includes('Priorize o login'));
await p.click('[data-relato]');await p.waitForSelector('#rlTexto');await p.fill('#rlTexto','Um colega não aparece.');await p.click('.drawer-rodape .primario');await pausa();
ok('relato gravado',(await p.evaluate(()=>[...window.__store.keys()].filter(k=>k.includes('/relatos/')).length))===1);
await p.click('#alunoBox [data-sub=notas]');await pausa();
await p.screenshot({path:process.env.TEMP+'/aluno_nota.png',fullPage:true});ok('aluno vê "Sua nota"',(await p.textContent('#alunoBox')).includes('Sua nota'));
ok('aluno sem Apresentação',!(await p.textContent('#alunoBox')).includes('Apresentação'));
// aluna só com nome não vê o parecer da Ana, mas vê o projeto
// aluno sem e-mail no cadastro entra pelo nome
await p.evaluate(()=>{document.querySelector('#alunoBox').innerHTML='';H.desenharProjetosAluno(document.querySelector('#alunoBox'),{email:'carla.dias@aluno.senai.br',nome:'Carla Dias'})});await pausa();await pausa();
ok('aluna só com nome também vê',(await p.textContent('#alunoBox')).includes('Sistema integrador'));
await p.evaluate(()=>{document.querySelector('#alunoBox').innerHTML='';H.desenharProjetosAluno(document.querySelector('#alunoBox'),{email:'zé@aluno.senai.br',nome:'Zé Outro'})});await pausa();await pausa();
ok('estranho não vê',!(await p.textContent('#alunoBox')).includes('Sistema integrador'));
await p.screenshot({path:process.env.TEMP+'/aluno.png',fullPage:true});
};

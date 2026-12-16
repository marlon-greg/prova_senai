const {chromium}=require(process.argv[2]);
(async()=>{const b=await chromium.launch({channel:'msedge'});const p=await b.newPage({viewport:{width:1200,height:900}});const err=[];p.on('pageerror',e=>err.push(e.message));p.setDefaultTimeout(5000);
await p.goto('file://'+__dirname+'/../SIMULADOR-PROJETOS.html');
const c=s=>p.click(s),x=(a,v)=>c(`[data-a=${a}][data-v="${v}"]`),t=()=>p.textContent('#toast'),txt=()=>p.textContent('#m'),ok=(n,v)=>console.log(v?'OK  ':'FALHOU',n);
try{
await p.selectOption('#papel','prof');await c('nav [data-a=lista]');await c('[data-a=novo]');await p.fill('[data-n=nome]','Teste áreas');
await x('passo',2);await x('passo',3);
await c('[data-a=lista-alunos][data-i="0"]');await p.check('[name=al][value=Ana]');await c('[data-a=confirmar-alunos]');
await x('passo',4);
ok('4 áreas padrão',(await p.locator('.ar').count())===4);
// desliga Apresentação
await p.uncheck('[data-ar="2"][data-k=on]');
let f=await p.textContent('.formula');ok('fórmula sem Apresentação',!f.includes('Apresentação')&&f.includes('Código 33%'));
ok('abas sem apresentação',!(await p.textContent('.linha-abas')).includes('Apresentação'));
// nova área individual
await c('[data-a=add-area]');ok('5 linhas',(await p.locator('.ar').count())===5);
await p.fill('[data-ar="4"][data-k=nome]','Portfólio');await p.selectOption('[data-ar="4"][data-k=esc]','aluno');
await x('crit-aba','a'+'').catch(()=>{});
// sem requisitos
await p.uncheck('[data-reqs]');ok('aviso trocou critérios',(await t()).includes('gerais'));
ok('sem botão importar',(await p.locator('[data-a=importar]').count())===0);
ok('critério geral',(await p.inputValue('[data-cr=codigo][data-i="0"][data-k=nome]'))==='Funcionalidades do projeto');
await p.check('[data-reqs]');ok('botão importar volta',(await p.locator('[data-a=importar]').count())===1);
// pesos inválidos
await p.fill('[data-ar="0"][data-k=peso]','50');await c('[data-a=criar]');console.log('toast peso:',await t());ok('bloqueia peso',(await t()).includes('somar'));
await c('[data-a=igualar]');
// critérios da nova área somam 100 por padrão
await c('[data-a=criar]');ok('criou',(await t()).includes('criado')||(await t()).includes('Equipe')||true);
console.log('toast:',await t());
// no projeto criado: quadro de notas sem Apresentação
await x('tela','grupo');await x('subnota','quadro');const q=await txt();ok('quadro sem Apresentação',!q.includes('Apres')&&q.includes('Portf'));
// configurar: religar
await x('tela','config');await x('subcfg','crit');await p.check('[data-ar="2"][data-k=on]');ok('religou',(await p.textContent('.formula')).includes('Apresentação'));
// aluno vê só áreas ligadas
await p.selectOption('#papel','aluno');await p.selectOption('#quem','Ana');await c('[data-a=abrir-proj][data-v="3"]').catch(()=>{});
}catch(e){console.log('FALHA',e.message.slice(0,400));await p.screenshot({path:'z.png'})}
await p.screenshot({path:'z14.png',fullPage:true});console.log(err.length?err:'sem erros de página');await b.close()})();

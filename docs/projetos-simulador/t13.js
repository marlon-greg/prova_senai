const {chromium}=require(process.argv[2]);
(async()=>{const b=await chromium.launch({channel:'msedge'});const err=[];
for(const w of [1900,1366,820,390]){const p=await b.newPage({viewport:{width:w,height:900}});p.on('pageerror',e=>err.push(e.message));p.setDefaultTimeout(5000);await p.goto('file://'+__dirname+'/../SIMULADOR-PROJETOS.html');
const c=s=>p.click(s),x=(a,v)=>c(`[data-a=${a}][data-v="${v}"]`),tab=v=>x('tela',v),sobra=[];
const ver=async n=>{const o=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);if(o>1)sobra.push(n+':'+o);if(w){await p.evaluate(()=>{document.querySelector('#toast').textContent='';scrollTo(0,0)});await p.screenshot({path:`w${w}_${n}.png`,fullPage:true})}};
await c('[data-a=abrir-proj][data-v="1"]');await ver('a_daily');await tab('doc');await ver('a_doc');await tab('notas');await ver('a_crit');
await p.selectOption('#papel','prof');await ver('lista');await c('[data-a=abrir-proj][data-v="1"]');await ver('alertas');await x('subres','cards');await ver('cards');await x('subres','desemp');await ver('desemp');
for(const t of ['dailies','sprints','grupo','doc','relatorio','config']){await tab(t);await ver(t)}await x('subcfg','crit');await ver('crit');
await c('nav [data-a=lista]');await c('[data-a=novo]');for(const n of [1,2,3,4]){await x('passo',n);await ver('n'+n)}
console.log(w,sobra.join(' ')||'sem rolagem lateral');await p.close()}
console.log(err.length?err:'sem erros');await b.close()})().catch(e=>console.log('FALHA',e.message.slice(0,300)));

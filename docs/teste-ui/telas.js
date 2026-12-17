// Abre o painel e a área do aluno com Firebase simulado; tira capturas e mede a consistência dos controles.
// Uso: PW=<playwright-core> OUT=<pasta> node docs/teste-ui/telas.js [1440,768,375]
const {chromium}=require(process.env.PW);const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'../..'),OUT=process.env.OUT||path.join(require('os').tmpdir(),'ui');fs.mkdirSync(OUT,{recursive:true});
const L=(process.argv[2]||'1440,768,375').split(',').map(Number);
const SEED={
 'turmas/t1':{nome:'DETS-2A',curso:'Desenvolvimento de Sistemas',semestre:2,dias:[1,3],alunos:[{nome:'Ana Lima',email:'ana@aluno.senai.br'},{nome:'Bruno Souza',email:'bruno@aluno.senai.br'},{nome:'Carla Dias'}],emails:['ana@aluno.senai.br','bruno@aluno.senai.br']},
 'bancos/b1':{nome:'Banco de Dados — DML',materia:'Banco de Dados',criadoPor:'marlon.frodrigues@docente.senai.br',questoes:[{id:'q1',tema:'UPDATE',tipo:'alternativa',enunciado:'Qual comando altera linhas?',alternativas:['UPDATE','ALTER','DROP','GRANT'],correta:0}]},
 'provas/p1':{titulo:'MS1 — Banco de Dados',turmaId:'t1',turmaNome:'DETS-2A',status:'rascunho',materia:'Banco de Dados',criadoPor:'marlon.frodrigues@docente.senai.br',bancoIds:['b1'],qtdPorAluno:10,duracaoMin:50},
 'equipe/colega@docente.senai.br':{papel:'auxiliar',nome:'Colega'},
 'projetos/x1':{nome:'Sistema integrador',turmaId:'t1',turmaNome:'DETS-2A',inicio:'2026-11-02',fim:'2026-12-30',usaReqs:true,dias:[1],freq:'semanal',dailyAuto:true,dailies:[],equipes:[{n:1,nome:'Agenda de clínica',membros:[{nome:'Ana Lima',email:'ana@aluno.senai.br',k:'ana@aluno.senai.br'}]}],emails:['ana@aluno.senai.br'],nomesChave:[],areas:[{id:'codigo',nome:'Código',peso:50,on:true,esc:'ambos',fixa:true},{id:'doc',nome:'Documentação',peso:50,on:true,esc:'grupo',fixa:true}],rubrica:{}}
};
const stubs=require('./stubs.js');
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':f.endsWith('.svg')?'image/svg+xml':f.endsWith('.png')?'image/png':'text/html;charset=utf-8'});r.end(d)})}).listen(0,async()=>{
 const base=`http://localhost:${srv.address().port}/`,b=await chromium.launch({channel:'msedge'}),rel={},aud={},erros=new Set(),teclado=[];
 const abrir=async(url,w,email)=>{const ctx=await b.newContext({viewport:{width:w,height:w<500?812:900},hasTouch:w<500,isMobile:w<500});
  await ctx.addInitScript(([s,email])=>{window.__store=new Map(Object.entries(s));window.__email=email},[SEED,email||null]);
  const p=await ctx.newPage();p.on('pageerror',e=>erros.add(url+': '+e.message.slice(0,160)));
  await p.route('https://www.gstatic.com/**',r=>{const u=r.request().url();r.fulfill({contentType:'text/javascript',body:u.includes('firebase-app')?stubs.app:u.includes('firebase-auth')?stubs.auth:stubs.fs})});
  await p.goto(base+url);await p.waitForTimeout(900);return p};
 const medir=async(p,nome)=>{rel[nome]=await p.evaluate(()=>{const vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>1&&r.height>1&&s.visibility!=='hidden'&&s.opacity!=='0'&&r.right>0&&r.left<innerWidth};
   const campos=[...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not([type=hidden]):not([type=color]),select')].filter(vis);
   const uniq=f=>[...new Set(campos.map(f))].join(' ');
   const curtos=[...document.querySelectorAll('button,a.btn,input,select')].filter(vis).filter(e=>{const r=e.getBoundingClientRect(),m=innerWidth<500?44:24;return !['checkbox','radio'].includes(e.type)&&(r.height<m-0.5||r.width<24)});
   return {alturas:uniq(e=>Math.round(e.getBoundingClientRect().height)),raios:uniq(e=>getComputedStyle(e).borderTopLeftRadius),fontes:uniq(e=>getComputedStyle(e).fontFamily.split(',')[0]),alvosPequenos:curtos.length,exemplos:curtos.slice(0,4).map(e=>(e.className||e.tagName)+':'+Math.round(e.getBoundingClientRect().height)),estouro:Math.max(0,document.documentElement.scrollWidth-innerWidth)}})};
 const auditar=async(p,nome)=>{aud[nome]=await p.evaluate(()=>{
  const vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>1&&r.height>1&&s.visibility!=='hidden'&&r.right>0&&r.left<innerWidth};
  const rgb=c=>{const m=c.match(/[\d.]+/g);return m&&c.startsWith('rgb')?{r:+m[0],g:+m[1],b:+m[2],a:m[3]===undefined?1:+m[3]}:null};
  const lum=c=>[c.r,c.g,c.b].map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
  const fundo=e=>{for(;e;e=e.parentElement){const s=getComputedStyle(e);if(s.backgroundImage.includes('gradient'))return null;const c=rgb(s.backgroundColor);if(c&&c.a>.9)return c;if(c&&c.a>0.05)return null}return{r:255,g:255,b:255}};
  const baixo=new Set();for(const e of document.querySelectorAll('body *')){if(!vis(e)||![...e.childNodes].some(n=>n.nodeType===3&&/[\p{L}\d]/u.test(n.textContent)))continue;if(e.closest(':disabled,[aria-disabled=true],.off,svg,.drawer-fundo'))continue;
   let op=1;for(let x=e;x;x=x.parentElement)op*=+getComputedStyle(x).opacity;if(op<1)continue;const s=getComputedStyle(e),a=rgb(s.color),b=fundo(e);if(!a||!b||a.a<1)continue;const [x,y]=[lum(a),lum(b)].sort((m,n)=>n-m),k=(x+.05)/(y+.05),grande=parseFloat(s.fontSize)>=24||(parseFloat(s.fontSize)>=18.6&&+s.fontWeight>=700);
   if(k<(grande?3:4.5))baixo.add((e.className||e.tagName)+' "'+e.textContent.trim().slice(0,20)+'" '+k.toFixed(1))}
  const sem=[...document.querySelectorAll('input,select,textarea,button')].filter(vis).filter(e=>e.tagName==='BUTTON'?!(e.textContent.trim()||e.getAttribute('aria-label')||e.title):!(e.labels?.length||e.getAttribute('aria-label')||e.getAttribute('aria-labelledby')||e.title||e.type==='hidden')).map(e=>e.id||e.className||e.tagName);
  const m=innerWidth<500?44:24;const peq=[...document.querySelectorAll('button')].filter(vis).filter(e=>Math.round(e.getBoundingClientRect().height)===34).slice(0,3).map(e=>e.outerHTML.slice(0,90)+' < '+e.parentElement.className);
  const nt=[...document.querySelectorAll('textarea')].filter(vis).filter(e=>!e.labels?.length&&!e.getAttribute('aria-label')).map(e=>e.outerHTML.slice(0,120));
  const bs=[...document.querySelectorAll('b')].filter(e=>/^(Peças|Zoom)$/.test(e.textContent)).slice(0,1).map(e=>e.parentElement.outerHTML.slice(0,120)+' | '+getComputedStyle(e).color);
  return{quem:bs.concat([...document.querySelectorAll('textarea')].filter(vis).filter(e=>!e.labels?.length&&!e.getAttribute('aria-label')).map(e=>e.outerHTML.slice(0,140))),contraste:[...baixo],semNome:sem,peq:peq.concat(nt)}})};
 const foto=async(p,nome,full=true)=>{await medir(p,nome);await auditar(p,nome);await p.screenshot({path:path.join(OUT,nome+'.png'),fullPage:full}).catch(e=>erros.add(nome+': '+e.message.slice(0,100)))};
 for(const w of L){
  const p=await abrir('admin.html',w,'marlon.frodrigues@docente.senai.br');
  const abas=await p.$$eval('.menu-lateral [data-aba]',x=>x.map(e=>e.dataset.aba));
  const ir=async a=>{await p.evaluate(a=>document.querySelector(`[data-aba="${a}"]`).click(),a);await p.waitForTimeout(450)};
  for(const a of abas){await ir(a);await foto(p,`${w}-painel-${a}`)}
  for(const [aba,btn,n] of [['provas','#btnNovaProva','nova-somativa'],['turmas','#btnNovaTurma','nova-turma'],['bancos','#btnImportarTopo','importar-banco'],['projetos','#btnNovoProjeto','novo-projeto'],['equipe','#btnNovoMembro','novo-membro']]){
   await ir(aba);if(!(await p.isVisible(btn).catch(()=>false))){erros.add('sem botão '+btn);continue}
   await p.click(btn);await p.waitForTimeout(600);await foto(p,`${w}-janela-${n}`,false);
   if(n==='novo-projeto'){await p.$eval('.drawer-corpo',e=>e.scrollTop=9999);await foto(p,`${w}-janela-${n}-fim`,false)}
   const tc=[];for(let i=0;i<14;i++){await p.keyboard.press('Tab');tc.push(await p.evaluate(()=>{const a=document.activeElement,s=getComputedStyle(a);return{dentro:!!a.closest('.drawer,.modal'),anel:s.boxShadow!=='none'||s.outlineStyle!=='none'}}))}
   await p.keyboard.press('Shift+Tab');await p.keyboard.press('Escape');await p.waitForTimeout(500);
   teclado.push(w+' '+n+': foco preso '+(tc.every(t=>t.dentro)?'sim':'NAO')+' · anel visível '+tc.filter(t=>t.anel).length+'/14 · Esc fecha '+(await p.$('.drawer.aberto')?'NAO':'sim'));
   for(let i=0;i<2&&await p.$('.modal-fundo');i++){await p.click('.modal-fundo [data-r="1"]').catch(()=>{});await p.waitForTimeout(300)}
   await p.evaluate(()=>document.querySelectorAll('.drawer [data-fechar]').forEach(x=>x.click()));await p.waitForTimeout(350)}
  await p.context().close();
  const a=await abrir('index.html',w,'ana@aluno.senai.br');await foto(a,`${w}-aluno-inicio`);
  for(const s of ['resultados','projetos','notas','estudos','turma','perfil']){const ok=await a.evaluate(s=>{const x=document.querySelector(`[data-ir="${s}"],[data-nav="${s}"],[data-sec="${s}"]`);x?.click();return !!x},s);if(ok){await a.waitForTimeout(450);await foto(a,`${w}-aluno-${s}`)}}
  await a.context().close();
  for(const [u,n] of [['index.html','login'],['ui-demo.html','ui-demo'],['demo-diagramas-req.html','demo-diagramas'],['brmodelo.html','brmodelo']]){const q=await abrir(u,w,null);await foto(q,`${w}-${n}`);await q.context().close()}
 }
 fs.writeFileSync(path.join(OUT,'auditoria.json'),JSON.stringify(aud,null,1));console.log(teclado.join('\n'));const todos=k=>[...new Set(Object.values(aud).flatMap(a=>a[k]))];console.log('contraste baixo ('+todos('contraste').length+'):',todos('contraste').slice(0,30).join(' | '));console.log('quem:',todos('quem').slice(0,4));console.log('detalhe:',todos('peq').slice(0,6));console.log('sem nome ('+todos('semNome').length+'):',todos('semNome').join(' '));
 fs.writeFileSync(path.join(OUT,'medidas.json'),JSON.stringify(rel,null,1));
 const junta=k=>[...new Set(Object.values(rel).flatMap(r=>String(r[k]).split(' ').filter(Boolean)))].join(' ');
 console.log('telas',Object.keys(rel).length,'\nalturas de campo:',junta('alturas'),'\nraios:',junta('raios'),'\nfontes:',junta('fontes'),'\nalvos pequenos:',Object.values(rel).reduce((s,r)=>s+r.alvosPequenos,0),'\ncom rolagem lateral:',Object.entries(rel).filter(([,r])=>r.estouro>1).map(([n,r])=>n+'(+'+r.estouro+')').join(' ')||'nenhuma');
 console.log([...erros].slice(0,12).join('\n'));await b.close();srv.close();
});

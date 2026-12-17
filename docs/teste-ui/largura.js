// Proíbe rolagem lateral e texto cortado: todas as abas, janelas e o "Novo projeto" com 4, 6 e 8 áreas.
// Uso: PW=<playwright-core> OUT=<pasta> node docs/teste-ui/largura.js [1440,1280,1024,768,375]
const {chromium}=require(process.env.PW),fs=require('fs'),path=require('path'),base=require('./base.js');
const OUT=process.env.OUT||path.join(require('os').tmpdir(),'ui-largura');fs.mkdirSync(OUT,{recursive:true});
const L=(process.argv[2]||'1440,1280,1024,768,375').split(',').map(Number);
const LONGOS=['Apresentação (individual) — banca final','Documentação técnica e manual do usuário','Participação nas reuniões','Testes automatizados e qualidade'];
(async()=>{
 const erros=new Set(),achados={},{abrir,fechar}=await base.iniciar(chromium,erros);
 const medir=async(p,nome)=>{const r=await p.evaluate(()=>{
  const vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>1&&r.height>1&&s.visibility!=='hidden'&&s.opacity!=='0'};
  const id=e=>(e.id?'#'+e.id:e.tagName.toLowerCase()+'.'+String(e.className).trim().split(/\s+/).join('.'));
  const o=[],de=document.documentElement;if(de.scrollWidth>de.clientWidth)o.push('PÁGINA +'+(de.scrollWidth-de.clientWidth));
  const c=document.createElement('canvas').getContext('2d');
  // com janela aberta, só ela interessa
  const raiz=document.querySelector('.modal-fundo')||[...document.querySelectorAll('.drawer')].pop()||document.body;
  for(const e of [raiz,...raiz.querySelectorAll('*')]){if(!vis(e)||e.matches('.sr-only,input,textarea,.m-t,script,style'))continue;const s=getComputedStyle(e);
   if(/auto|scroll/.test(s.overflowX)&&e.scrollWidth>e.clientWidth+1&&!e.matches('.tabela,.tabela-rolagem,.comp-wrap,.nt-rolagem,.dreq-rolagem,.bweb-cod'))o.push('rola de lado: '+id(e)+' +'+(e.scrollWidth-e.clientWidth));
   else if(s.overflowX==='hidden'&&s.textOverflow==='ellipsis'&&e.scrollWidth>e.clientWidth+1&&!e.title)o.push('cortado: '+id(e));
   if(e.tagName==='SELECT'&&e.selectedOptions[0]){c.font=s.fontWeight+' '+s.fontSize+' '+s.fontFamily;if(c.measureText(e.selectedOptions[0].textContent).width>e.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight)+2)o.push((e.title?'select longo, com dica: ':'select cortado: ')+id(e)+' "'+e.selectedOptions[0].textContent.slice(0,30)+'"')}
   if(e.tagName==='BUTTON'&&e.scrollWidth>e.clientWidth+2&&s.overflowX!=='visible')o.push('botão cortado: '+id(e));
   const rc=e.getBoundingClientRect();if(e.matches('button,select,a.btn')&&rc.right>innerWidth+1&&!e.closest('.bweb-cod,.tabela,.tabela-rolagem,.comp-wrap,.nt-rolagem,.dreq-rolagem'))o.push('fora da tela: '+id(e))}
  return [...new Set(o)]});if(r.length)achados[nome]=r};
 for(const w of L){
  const p=await abrir('admin.html',w,'marlon.frodrigues@docente.senai.br');
  const abas=await p.$$eval('.menu-lateral [data-aba]',x=>x.map(e=>e.dataset.aba));
  const ir=async a=>{await p.evaluate(a=>document.querySelector(`[data-aba="${a}"]`).click(),a);await p.waitForTimeout(350)};
  const sair=async()=>{await p.evaluate(()=>{document.querySelectorAll('.drawer [data-fechar]').forEach(x=>x.click())});await p.waitForTimeout(350);for(let i=0;i<2&&await p.$('.modal-fundo');i++){await p.click('.modal-fundo [data-r="1"]').catch(()=>{});await p.waitForTimeout(250)}};
  for(const a of abas){await ir(a);await medir(p,`${w}-${a}`)}
  for(const [aba,btn,n] of [['provas','#btnNovaProva','nova-somativa'],['turmas','#btnNovaTurma','nova-turma'],['bancos','#btnImportarTopo','importar-banco'],['equipe','#btnNovoMembro','novo-membro']]){await ir(aba);await p.evaluate(s=>document.querySelector(s).click(),btn);await p.waitForTimeout(500);await medir(p,`${w}-janela-${n}`);await sair()}
  for(const n of [4,6,8]){await ir('projetos');await p.evaluate(()=>document.querySelector('#btnNovoProjeto').click());await p.waitForSelector('#pjNome');await p.waitForTimeout(400);
   for(let i=4;i<n;i++){await p.click('[data-add-area]');const c=p.locator('.pj-ar input[data-k=nome]').last();await c.fill(LONGOS[i-4]);await c.press('Tab')}
   await p.waitForTimeout(200);await medir(p,`${w}-projeto-${n}`);await p.$eval('.drawer-corpo',e=>e.scrollTop=0);await p.screenshot({path:path.join(OUT,`${w}-projeto-${n}-topo.png`)});
   await p.$eval('.drawer-corpo',e=>e.scrollTop=e.scrollHeight);await p.screenshot({path:path.join(OUT,`${w}-projeto-${n}-fim.png`)});await sair()}
  await p.context().close();
  const a=await abrir('index.html',w,'ana@aluno.senai.br');await medir(a,`${w}-aluno`);await a.context().close();
  for(const u of ['ui-demo.html','demo-diagramas-req.html','brmodelo.html','demo-bancada-web.html']){const q=await abrir(u,w,null);await medir(q,`${w}-${u}`);await q.context().close()}
 }
 fs.writeFileSync(path.join(OUT,'largura.json'),JSON.stringify(achados,null,1));
 const g={};for(const [n,l] of Object.entries(achados))for(const x of l){const k=x.replace(/ \+\d+$/,'');(g[k]=g[k]||[]).push(n)}
 console.log(Object.keys(achados).length?Object.entries(g).map(([k,v])=>k+'  ×'+v.length+' ('+v.slice(0,3).join(', ')+')').join('\n'):'NENHUMA rolagem lateral nem texto cortado');
 console.log([...erros].slice(0,6).join('\n'));await fechar();
})();

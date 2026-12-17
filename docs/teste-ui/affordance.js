// Lista o que clica sem parecer clicável (sem borda, fundo, sublinhado) e o que parece botão sem clicar.
// Uso: PW=<playwright-core> node docs/teste-ui/affordance.js
const {chromium}=require(process.env.PW),base=require('./base.js');
(async()=>{
 const erros=new Set(),soltos={},falsos={},{abrir,fechar}=await base.iniciar(chromium,erros);
 const medir=async(p,tela)=>{const r=await p.evaluate(()=>{
  const vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>1&&r.height>1&&s.visibility!=='hidden'&&s.opacity!=='0'};
  const nome=e=>e.tagName.toLowerCase()+(e.className&&typeof e.className==='string'?'.'+e.className.trim().split(/\s+/).join('.'):'')+' "'+(e.textContent.trim()||e.getAttribute('aria-label')||'').replace(/\s+/g,' ').slice(0,28)+'"';
  const alfa=c=>{const m=c.match(/[\d.]+/g);return c.startsWith('rgb')?(m[3]===undefined?1:+m[3]):1};
  const forma=e=>{const s=getComputedStyle(e);const borda=['Top','Bottom','Left'].some(k=>parseFloat(s['border'+k+'Width'])>0&&s['border'+k+'Style']!=='none'&&alfa(s['border'+k+'Color'])>.1);
   let pai=e.parentElement,bp='';while(pai){bp=getComputedStyle(pai).backgroundColor;if(alfa(bp)>.1)break;pai=pai.parentElement}
   const fundo=alfa(s.backgroundColor)>.1&&s.backgroundColor!==bp;return borda||fundo||s.boxShadow!=='none'||s.textDecorationLine.includes('underline')||s.backgroundImage!=='none'};
  const a=[],f=[];
  for(const e of document.querySelectorAll('button,a[href],[role=button],summary,[onclick]')){if(!vis(e)||e.disabled||forma(e))continue;
   // contêineres que já dizem que abrem: menu lateral, abas, menus suspensos, só ícone, seta do summary
   if(e.closest('.menu-lateral,.menu,.abas-aluno,.visao-mini,.seg,summary'))continue;
   if(!e.textContent.trim()||e.querySelector('svg,[data-ic]')||e.tagName==='SUMMARY')continue;a.push(nome(e))}
  for(const e of document.querySelectorAll('span,small,b,div,p')){if(!vis(e)||e.closest('button,a,summary,label,[onclick],[role=button],[data-menu]'))continue;const s=getComputedStyle(e),t=e.textContent.trim();if(!t||t.length>40)continue;
   const borda=parseFloat(s.borderTopWidth)>0&&parseFloat(s.borderLeftWidth)>0&&alfa(s.borderTopColor)>.3&&parseFloat(s.borderTopLeftRadius)>0&&e.children.length===0;
   if((s.cursor==='pointer'&&!e.onclick)||(borda&&e.getBoundingClientRect().height>=28))f.push(nome(e))}
  return {a:[...new Set(a)],f:[...new Set(f)]}});
  for(const x of r.a)(soltos[x]=soltos[x]||new Set()).add(tela);for(const x of r.f)(falsos[x]=falsos[x]||new Set()).add(tela)};
 const p=await abrir('admin.html',1440,'marlon.frodrigues@docente.senai.br');
 const abas=await p.$$eval('.menu-lateral [data-aba]',x=>x.map(e=>e.dataset.aba));
 const ir=async a=>{await p.evaluate(a=>document.querySelector(`[data-aba="${a}"]`).click(),a);await p.waitForTimeout(350)};
 for(const a of abas){await ir(a);await p.evaluate(()=>document.querySelectorAll('.painel-coluna details').forEach(d=>d.open=true));await p.waitForTimeout(200);await medir(p,a)}
 for(const [aba,btn,n] of [['provas','#btnNovaProva','nova-somativa'],['turmas','#btnNovaTurma','nova-turma'],['projetos','#btnNovoProjeto','novo-projeto']]){await ir(aba);await p.evaluate(s=>document.querySelector(s).click(),btn);await p.waitForTimeout(500);await medir(p,n);await p.evaluate(()=>document.querySelectorAll('.drawer [data-fechar]').forEach(x=>x.click()));await p.waitForTimeout(350)}
 const a=await abrir('index.html',1440,'ana@aluno.senai.br');await medir(a,'aluno');
 for(const u of ['ui-demo.html','demo-diagramas-req.html','brmodelo.html','demo-bancada-web.html']){const q=await abrir(u,1440,null);await medir(q,u)}
 for(const [t,o] of [['CLICA E NÃO PARECE',soltos],['PARECE E NÃO CLICA',falsos]]){console.log('\n## '+t);for(const [k,v] of Object.entries(o))console.log(k+'  → '+[...v].slice(0,3).join(', '))}
 console.log([...erros].slice(0,4).join('\n'));await fechar();
})();

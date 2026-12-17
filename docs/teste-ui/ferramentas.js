// Testa a página Ferramentas: abas (criar, renomear, fechar salvando ou não), redimensionar no brModelo e cada editor.
// Uso: PW=<playwright-core> node docs/teste-ui/ferramentas.js
const {chromium}=require(process.env.PW),path=require('path'),os=require('os'),base=require('./base.js');
(async()=>{
 const erros=new Set(),{abrir,fechar}=await base.iniciar(chromium,erros),T=os.tmpdir();
 const abas=p=>p.$$eval('.ft-nome',x=>x.map(e=>e.textContent.trim()).join(' | '));
 const p=await abrir('brmodelo.html',1366);
 await p.selectOption('#exemplos','escola');await p.waitForTimeout(400);
 const geo=()=>p.evaluate(()=>{const r=[...document.querySelectorAll('.brm-svg g[data-id]')].find(g=>g.textContent==='Aluno').querySelector('rect');return [r.getAttribute('width'),r.getAttribute('height')].join('x')});
 await p.click('.brm-svg g[data-id] >> text="Aluno"');
 const antes=await geo(),h=await(await p.$('[data-tam]')).boundingBox();
 await p.mouse.move(h.x+h.width-6,h.y+h.height-6);await p.mouse.down();await p.mouse.move(h.x+80,h.y+40,{steps:5});await p.mouse.up();
 const arrastado=await geo();await p.click('[data-acao-i="tam:menor"]');const menor=await geo();await p.click('[data-acao-i="tam:auto"]');
 console.log('tamanho: antes',antes,'arrastado',arrastado,'menor',menor,'auto',await geo());
 await p.click('[data-acao-i="tam:maior"]');await p.screenshot({path:path.join(T,'f-brm.png')});
 console.log('abas:',await abas(p));
 await p.click('.ft-aba.ativa .ft-x');console.log('pergunta ao fechar:',await p.innerText('.ft-caixa'));
 const [dl]=await Promise.all([p.waitForEvent('download'),p.click('.ft-caixa button >> text=Salvar e fechar')]);
 console.log('baixou',dl.suggestedFilename(),'| abas:',await abas(p));
 await p.click('.ft-mais');await p.click('.ft-nome >> nth=1');await p.click('.ft-nome >> nth=1');await p.fill('.ft-renomear','Loja');await p.keyboard.press('Enter');
 await p.reload();await p.waitForTimeout(800);console.log('depois de recarregar:',await abas(p));
 for(const [u,sel] of [['ferramenta-sql.html','.bsql'],['ferramenta-web.html','.ft-editor > *'],['ferramenta-requisitos.html','.ft-editor > *'],['ferramentas.html','.ft-cartao']]){
  const q=await abrir(u,1366);await q.waitForTimeout(2500);console.log(u,'montou:',!!await q.$(sel));
  if(u==='ferramenta-sql.html'){await q.fill('textarea[data-campo-resposta]','SELECT 1 AS um;');await q.click('[data-acao="tudo"]');await q.waitForTimeout(600);console.log(' saída:',(await q.innerText('.bsql-grid')).replace(/\s+/g,' ').slice(0,60));
   await q.click('.ft-mais');await q.click('.ft-caixa button >> text=Banco vazio');await q.waitForTimeout(500);console.log(' abas:',await abas(q));await q.click('.ft-nome >> nth=0');await q.waitForTimeout(800);console.log(' script voltou:',await q.inputValue('textarea[data-campo-resposta]'))}
  if(u==='ferramenta-web.html'){const t=await q.$('.ft-editor textarea');console.log(' editor de texto:',!!t)}
  await q.screenshot({path:path.join(T,'f-'+u.replace('.html','.png'))})}
 console.log(T,'erros:',[...erros].join('\n')||'nenhum');await fechar();
})();

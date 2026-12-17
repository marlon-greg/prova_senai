// Capturas das páginas de ferramentas em várias larguras. Uso: PW=<playwright-core> node docs/teste-ui/ferramentas-fotos.js
const {chromium}=require(process.env.PW),path=require('path'),os=require('os'),fs=require('fs'),base=require('./base.js');
(async()=>{
 const erros=new Set(),{abrir,fechar}=await base.iniciar(chromium,erros),T=path.join(os.tmpdir(),'ft');fs.mkdirSync(T,{recursive:true});
 for(const w of [1366,1900,820,390]) for(const n of ['ferramentas','brmodelo','ferramenta-sql','ferramenta-web','ferramenta-requisitos']){
  const p=await abrir(n+'.html',w);await p.waitForTimeout(1500);
  if(n==='brmodelo'&&await p.$('#exemplos')){await p.selectOption('#exemplos','loja');await p.waitForTimeout(500)}
  const x=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);if(x>0)console.log(n,w,'rola de lado',x);
  await p.screenshot({path:path.join(T,w+'-'+n+'.png')});await p.context().close()}
 console.log(T,'erros:',[...erros].join('\n')||'nenhum');await fechar();
})();

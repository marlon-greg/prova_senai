// Testa o Laboratório de Redes pela tela: treino, área de trabalho, IoT, atividades, questão e modo prova.
// Uso: PW=<playwright-core> OUT=<pasta> node docs/teste-ui/redes.js
const {chromium}=require(process.env.PW||'D:/DOCUMENTOS/GITHUB/top_mix_diego/node_modules/playwright-core'),path=require('path'),os=require('os'),base=require('./base.js');
(async()=>{
 const erros=new Set(),{abrir,fechar}=await base.iniciar(chromium,erros),T=process.env.OUT||os.tmpdir();
 const p=await abrir('ferramenta-redes.html',1366);
 p.on('console',m=>{if(m.type()==='error')erros.add('console: '+m.text().slice(0,150))});
 const foto=(n,q=p)=>q.screenshot({path:path.join(T,'redes-'+n+'.png')});
 const dev=async n=>{const b=await p.locator(`.rd-dev[aria-label="${n}"] .rd-halo`).boundingBox();await p.mouse.click(b.x+b.width/2,b.y+b.height/2);await p.waitForTimeout(450)};
 const porta=async(n,q)=>{await dev(n);await p.click(`.rd-flutua [data-porta="${q}"]`)};
 const cfg=async(k,v)=>{const s=`.rd-painel [data-k="${k}"]`;await p.fill(s,v);await p.press(s,'Tab')};
 const cmd=async t=>{await p.fill('.rd-term input',t);await p.press('.rd-term input','Enter')};
 const cenario=async id=>{if(!await p.isVisible('.rd-guia'))await p.click('[data-guias]');if(await p.$('[data-voltar]'))await p.click('[data-voltar]');await p.click(`[data-guia="${id}"]`);if(await p.$(`[data-guia="${id}"] >> text=Clique de novo`))await p.click(`[data-guia="${id}"]`);await p.waitForTimeout(400)};
 console.log('guias fechadas no começo:',!await p.isVisible('.rd-guia'));await foto('1-inicio');
 await cenario('primeiro');
 await p.click('[data-cabo="cruzado"]');await porta('PC1','eth0');await porta('PC2','eth0');
 for(const [n,ip] of [['PC1','192.168.0.1'],['PC2','192.168.0.2']]){await dev(n);await p.click('[data-aba-rd="cfg"]');await cfg('eth0.ip',ip);await cfg('eth0.mask','255.255.255.0')}
 await dev('PC1');await p.click('[data-aba-rd="mesa"]');await p.click('.rd-painel [data-mesa=""]');await foto('2-mesa');
 await p.click('[data-app="terminal"]');await cmd('ping 192.168.0.2');await p.waitForTimeout(300);await p.click('.rd-pc [data-inicio]');
 await p.click('[data-app="msg"]');await p.fill('.rd-pc [name=para]','PC2');await p.fill('.rd-pc [name=texto]','oi');await p.click('.rd-pc button[type=submit]');
 console.log('mensagem:',await p.innerText('.rd-aviso'));await p.click('.rd-pc [data-sair]');
 console.log('passos:',await p.innerText('.rd-guia p b'));await foto('3-guia');
 // IoT
 await cenario('iot');
 await dev('Srv1');await p.click('[data-aba-rd="cfg"]');await p.check('[data-k="iot.ativo"]');
 for(const n of ['Lamp1','Vent1','Temp1']){await dev(n);await p.click('[data-aba-rd="cfg"]');await cfg('wifi0.ssid','SENAI-1');await p.check('[data-k="wifi0.dhcp"]');await cfg('iot.servidor','192.168.1.2')}
 console.log('cadastro:',await p.innerText('.rd-conteudo .rd-estado'));
 await dev('Cel1');await p.click('[data-aba-rd="mesa"]');await p.click('[data-mesa=""]');await p.click('[data-app="iot"]');await p.fill('.rd-pc [name=ip]','192.168.1.2');await p.fill('.rd-pc [name=senha]','admin');await p.click('.rd-pc button[type=submit]');
 await p.click('.rd-item:has-text("Lamp1") .rd-chave');await p.click('.rd-regra button');await foto('4-iot-celular');await p.click('.rd-pc [data-sair]');
 await dev('Temp1');await p.click('[data-aba-rd="hw"]');await p.$eval('[data-valor]',e=>{e.value=35;e.dispatchEvent(new Event('input',{bubbles:true}))});
 console.log('IoT passos:',await p.innerText('.rd-guia p b'));await foto('5-iot');
 // Wi-Fi e roteador
 await cenario('wifi');await dev('Note1');await p.click('[data-aba-rd="mesa"]');await p.click('[data-mesa=""]');await p.click('[data-app="wifi"]');await p.click('.rd-rede button');await foto('6-wifi');await p.click('.rd-pc [data-sair]');
 await dev('AP1');await p.click('[data-aba-rd="cfg"]');await p.selectOption('[data-k="banda"]','5');await foto('7-ap');
 await cenario('roteador');await dev('R1');await p.click('[data-aba-rd="term"]');
 for(const c of ['en','conf t','line vty 0 4','password abc','exit','int g0/0','ip address 192.168.1.1 255.255.255.0','no shut','end'])await cmd(c);
 await dev('PC1');await p.click('[data-aba-rd="cfg"]');await cfg('gw','192.168.1.1');await p.click('[data-aba-rd="mesa"]');await p.click('[data-mesa="terminal"]');await cmd('telnet 192.168.1.1');await cmd('abc');await cmd('en');
 console.log('telnet:',(await p.innerText('.rd-pc pre')).split('\n').slice(-3).join(' / '));await p.click('.rd-pc [data-sair]');
 // questão de prova
 await p.click('[data-voltar]');await p.click('[data-questao]');await p.fill('[name=enunciado]','Configure o roteador.');await foto('8-questao');
 const [dl]=await Promise.all([p.waitForEvent('download'),p.click('.rd-pc button[type=submit]')]);
 const banco=JSON.parse(require('fs').readFileSync(await dl.path(),'utf8'));
 console.log('questão:',banco.questoes[0].diagrama,banco.questoes[0].gabarito.verificacoes.length,'itens');
 // modo prova, como o aluno vê
 const a=await abrir('ui-demo.html',1366);await a.evaluate(async q=>{const {montarDiagramaProva}=await import('./js/diagrama-prova.js');document.body.innerHTML='<div id="t" style="max-width:1100px;margin:20px auto"></div>';window.api=montarDiagramaProva(document.getElementById('t'),{questao:q,onMudar:v=>window.v=v})},banco.questoes[0]);
 await a.waitForTimeout(900);await a.click('[data-cat="1"]');await a.click('[data-novo="switch"]');await foto('9-prova',a);
 console.log('prova: atividades escondidas:',!await a.$('[data-guias]'),'| resposta gravada:',await a.evaluate(()=>JSON.parse(window.api.valor()).dev.length));
 await a.evaluate(()=>window.api.travar());await a.waitForTimeout(600);console.log('travada:',!!await a.$('.rd.leitura'));
 const m=await abrir('ferramenta-redes.html',390);await m.click('[data-cat="2"]');await m.click('[data-novo="lampada"]');await foto('10-celular',m);
 console.log('rolagem lateral no celular:',await m.evaluate(()=>document.documentElement.scrollWidth>innerWidth));
 console.log('erros:',[...erros].join('\n')||'nenhum');await fechar();
})();

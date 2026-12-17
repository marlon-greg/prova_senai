// Testa o Laboratório de Redes pela tela: missões, cabos, configuração, terminal e hardware.
// Uso: PW=<playwright-core> OUT=<pasta> node docs/teste-ui/redes.js
const {chromium}=require(process.env.PW||'D:/DOCUMENTOS/GITHUB/top_mix_diego/node_modules/playwright-core'),path=require('path'),os=require('os'),base=require('./base.js');
(async()=>{
 const erros=new Set(),{abrir,fechar}=await base.iniciar(chromium,erros),T=process.env.OUT||os.tmpdir();
 const p=await abrir('ferramenta-redes.html',1366);
 const foto=n=>p.screenshot({path:path.join(T,'redes-'+n+'.png')});
 const dev=async n=>{const b=await p.locator(`.rd-dev[aria-label="${n}"] .rd-halo`).boundingBox();await p.mouse.click(b.x+b.width/2,b.y+b.height/2)};
 const porta=async(n,q)=>{await dev(n);await p.click(`.rd-flutua [data-porta="${q}"]`)};
 const cmd=async(t)=>{await p.fill('.rd-term input',t);await p.press('.rd-term input','Enter')};
 const cfg=async(k,v)=>{await p.fill(`.rd-painel [data-k="${k}"]`,v);await p.press(`.rd-painel [data-k="${k}"]`,'Tab')};
 await foto('1-inicio');
 await p.click('[data-missao="primeiro"]');
 await p.click('[data-cabo="direto"]');await porta('PC1','eth0');await porta('PC2','eth0');
 console.log('cabo errado →',await p.innerText('.rd-aviso'));
 await p.locator('[data-lig="0"] .rd-pega').click({force:true});await p.click('[data-tirar-cabo]');
 await p.click('[data-cabo="cruzado"]');await porta('PC1','eth0');await porta('PC2','eth0');
 for(const [n,ip] of [['PC1','192.168.0.1'],['PC2','192.168.0.2']]){await dev(n);await p.click('[data-aba-rd="cfg"]');await cfg('eth0.ip',ip);await cfg('eth0.mask','255.255.255.0')}
 await dev('PC1');await p.click('[data-aba-rd="term"]');await cmd('ping 192.168.0.2');await p.waitForTimeout(350);await foto('2-ping');
 console.log('missão 1:',(await p.innerText('.rd-missao')).replace(/\n+/g,' | ').slice(0,200));
 await p.click('.rd-barra [data-missoes]');await p.click('[data-missao="roteador"]');await p.click('[data-missao="roteador"]');
 await dev('R1');await p.click('[data-aba-rd="term"]');
 for(const c of ['en','conf t','int g0/0','ip address 192.168.1.1 255.255.255.0','no shut','int g0/1','ip address 192.168.2.1 255.255.255.0','no shut','end','show ip int brief'])await cmd(c);
 await foto('3-roteador');
 for(const [n,gw] of [['PC1','192.168.1.1'],['PC2','192.168.2.1']]){await dev(n);await p.click('[data-aba-rd="cfg"]');await cfg('gw',gw)}
 await dev('PC1');await p.click('[data-aba-rd="term"]');await cmd('tracert 192.168.2.10');await cmd('ping 192.168.2.10');await p.waitForTimeout(1200);await foto('4-vitoria');
 console.log('missão 3 venceu:',!!await p.$('.rd-missao.venceu'));
 await p.click('[data-aba-rd="hw"]');console.log('slot travado ligado:',await p.isDisabled('[data-slot="0"]'));
 await p.click('[data-energia]');await p.selectOption('[data-slot="0"]','wifi');await p.click('[data-energia]');console.log('portas:',(await p.innerText('.rd-portas')).replace(/\n+/g,' '));await foto('5-hardware');
 await p.reload();await p.waitForTimeout(900);console.log('depois de recarregar, aparelhos:',await p.locator('.rd-dev').count());
 const m=await abrir('ferramenta-redes.html',390);await m.click('[data-missao="vlan"]');await m.screenshot({path:path.join(T,'redes-6-celular.png')});
 console.log('rolagem lateral no celular:',await m.evaluate(()=>document.documentElement.scrollWidth>innerWidth));
 const i=await abrir('ferramentas.html',1366);await i.screenshot({path:path.join(T,'redes-7-capa.png')});
 console.log('erros:',[...erros].join('\n')||'nenhum');await fechar();
})();

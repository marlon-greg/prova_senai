const {chromium}=require(process.argv[2]);
(async()=>{const b=await chromium.launch({channel:'msedge'});for(const w of [1200,390]){const p=await b.newPage({viewport:{width:w,height:900}});await p.goto('file://'+__dirname+'/../SIMULADOR-PROJETOS.html');
await p.selectOption('#papel','prof');await p.click('nav [data-a=lista]');await p.click('[data-a=novo]');await p.click('[data-a=passo][data-v="4"]');await p.uncheck('[data-ar="2"][data-k=on]');await p.click('[data-a=add-area]');await p.screenshot({path:'ed'+w+'.png',fullPage:true});await p.close()}await b.close()})();

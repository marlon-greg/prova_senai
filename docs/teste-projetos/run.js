const {chromium}=require(process.env.PW);const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'../..');const st=require('./stubs.js');
const srv=http.createServer((q,r)=>{let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html'});r.end(d)})}).listen(0,async()=>{
const port=srv.address().port,b=await chromium.launch({channel:'msedge'});
const p=await b.newPage({viewport:{width:+process.argv[2]||1200,height:900}});const err=[];p.on('pageerror',e=>err.push(e.message));p.on('console',m=>{if(m.type()==='error')err.push('console: '+m.text())});
await p.route('https://www.gstatic.com/**',r=>{const u=r.request().url();const c=u.includes('firebase-app')?st.app:u.includes('firebase-auth')?st.auth:st.fs;r.fulfill({contentType:'text/javascript',body:c})});
await p.route('https://fonts.googleapis.com/**',r=>r.abort());
global.p=p;global.err=err;global.port=port;global.b=b;global.srv=srv;
try{await require('./cenario.js')(p,port)}catch(e){console.log('FALHA',e.message.slice(0,500));await p.screenshot({path:process.env.TEMP+'/falha.png',fullPage:true}).catch(()=>{})}
console.log(err.length?err.slice(0,5):'sem erros de página');await b.close();srv.close();});

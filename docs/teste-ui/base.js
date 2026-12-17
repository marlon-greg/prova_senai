// Servidor local + Firebase simulado, usado por telas.js e largura.js
const http=require('http'),fs=require('fs'),path=require('path');const ROOT=path.resolve(__dirname,'../..');
const SEED={
 'turmas/t1':{nome:'DETS-2A',curso:'Desenvolvimento de Sistemas',semestre:2,dias:[1,3],alunos:[{nome:'Ana Lima',email:'ana@aluno.senai.br'},{nome:'Bruno Souza',email:'bruno@aluno.senai.br'},{nome:'Carla Dias'}],emails:['ana@aluno.senai.br','bruno@aluno.senai.br']},
 'bancos/b1':{nome:'Banco de Dados — DML',materia:'Banco de Dados',criadoPor:'marlon.frodrigues@docente.senai.br',questoes:[{id:'q1',tema:'UPDATE',tipo:'alternativa',enunciado:'Qual comando altera linhas?',alternativas:['UPDATE','ALTER','DROP','GRANT'],correta:0}]},
 'provas/p1':{titulo:'MS1 — Banco de Dados',turmaId:'t1',turmaNome:'DETS-2A',status:'rascunho',materia:'Banco de Dados',criadoPor:'marlon.frodrigues@docente.senai.br',bancoIds:['b1'],qtdPorAluno:10,duracaoMin:50},
 'equipe/colega@docente.senai.br':{papel:'auxiliar',nome:'Colega'},
 'projetos/x1':{nome:'Sistema integrador',turmaId:'t1',turmaNome:'DETS-2A',inicio:'2026-11-02',fim:'2026-12-30',usaReqs:true,dias:[1],freq:'semanal',dailyAuto:true,dailies:[],equipes:[{n:1,nome:'Agenda de clínica',membros:[{nome:'Ana Lima',email:'ana@aluno.senai.br',k:'ana@aluno.senai.br'}]}],emails:['ana@aluno.senai.br'],nomesChave:[],areas:[{id:'codigo',nome:'Código',peso:50,on:true,esc:'ambos',fixa:true},{id:'doc',nome:'Documentação',peso:50,on:true,esc:'grupo',fixa:true}],rubrica:{}}
};
const stubs=require('./stubs.js');
const TIPO={'.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'};
exports.iniciar=async(chromium,erros)=>{
 const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':TIPO[path.extname(f)]||'text/html;charset=utf-8'});r.end(d)})});
 await new Promise(ok=>srv.listen(0,ok));const base='http://localhost:'+srv.address().port+'/',b=await chromium.launch({channel:'msedge'});
 const abrir=async(url,w,email)=>{const ctx=await b.newContext({viewport:{width:w,height:w<500?812:800},hasTouch:w<500,isMobile:w<500});
  await ctx.addInitScript(([s,email])=>{window.__store=new Map(Object.entries(s));window.__email=email},[SEED,email||null]);
  const p=await ctx.newPage();p.on('pageerror',e=>erros&&erros.add(url+': '+e.message.slice(0,160)));
  await p.route('https://www.gstatic.com/**',r=>{const u=r.request().url();r.fulfill({contentType:'text/javascript',body:u.includes('firebase-app')?stubs.app:u.includes('firebase-auth')?stubs.auth:stubs.fs})});
  await p.goto(base+url);await p.waitForTimeout(900);return p};
 return {abrir,fechar:async()=>{await b.close();srv.close()}};
};

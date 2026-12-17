// Confere a separação real × Área de testes com Firebase simulado.
// Uso: PW=<playwright-core> node docs/teste-ui/area.js
const {chromium}=require(process.env.PW),path=require('path'),base=require('./base.js');
const ADMIN='marlon.frodrigues@docente.senai.br';
(async()=>{
 const erros=new Set(),{abrir,fechar}=await base.iniciar(chromium,erros);
 const p=await abrir('admin.html',1366,ADMIN);
 await p.context().addInitScript(()=>{const S=window.__store,t=(k,v)=>S.set(k,v);
  t('turmas/sim-turma-1',{nome:'🧪 TESTE · DS-SIM-1A',teste:true,alunos:[{nome:'Alex Sim',email:'alex@simulacao.teste'}]});
  t('bancos/sim-b',{nome:'🧪 TESTE · SQL básico',materia:'Banco de Dados',teste:true});
  t('provas/sim-p',{titulo:'🧪 TESTE · Prova 1',turmaId:'sim-turma-1',teste:true,materia:'Banco de Dados',bancoIds:['sim-b']});
  t('acessibilidade/alex@simulacao.teste',{nome:'Alex Sim',ativo:true,teste:true});
  t('projetos/sim-x',{nome:'Projeto de mentira',turmaId:'sim-turma-1',equipes:[],inicio:'2026-11-02',fim:'2026-12-30'});
  t('tentativas/teste_u1_p1',{uid:'u1',provaId:'p1',teste:true,nome:'Prof. Marlon'});});
 await p.reload();await p.waitForTimeout(900);
 const ver=async rot=>{for(const a of ['provas','turmas','bancos','projetos','acessibilidade','diario','resultados','notas','relatorios','historico','simulacao']){
   await p.evaluate(a=>document.querySelector(`.menu-lateral [data-aba="${a}"]`).click(),a);await p.waitForTimeout(500);
   const r=await p.evaluate(a=>{const el=document.querySelector('#aba-'+a);const txt=el.innerText+' '+[...el.querySelectorAll('option')].map(o=>o.text).join(' ');return{teste:/🧪 TESTE ·|Alex Sim|de mentira/.test(txt),real:/DETS-2A|MS1 — Banco|Banco de Dados — DML|Sistema integrador|Ana Lima/.test(txt),txt:el.innerText.slice(0,90).replace(/\s+/g,' ')}},a);
   console.log(rot,a.padEnd(15),'teste:',r.teste?'SIM':'-  ','real:',r.real?'SIM':'-  ',a==='simulacao'?'':'| '+r.txt)}};
 await ver('REAL ');
 await p.evaluate(()=>document.querySelector('.menu-lateral [data-aba="simulacao"]').click());await p.waitForTimeout(400);
 await p.click('#simEntrar');await p.waitForTimeout(1200);
 await ver('TESTE');
 console.log('faixa:',!!await p.$('.faixa-area-teste'),'| menu:',await p.$$eval('.menu-lateral [data-aba]:not(.oculto)',x=>x.map(e=>e.dataset.aba).join(' ')));
 console.log('testes da equipe:',(await p.innerText('#simEquipeLista')).replace(/\s+/g,' '));
 await p.screenshot({path:path.join(require('os').tmpdir(),'area-teste.png')});console.log(require('os').tmpdir());
 console.log('erros:',[...erros].join('\n')||'nenhum');await fechar();
})();

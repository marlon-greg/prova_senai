const fs=require('fs');const est=fs.readFileSync('estilo.html','utf8').replace('</style>',
`.areas{display:grid;gap:6px;margin:10px 0}.ar{display:grid;grid-template-columns:28px minmax(0,1fr) 170px 96px 34px;gap:10px;align-items:center}.ar.off input[data-k=nome],.ar.off select{opacity:.55}.ar .liga input{width:20px;height:20px;min-height:0}.ar input,.ar select{min-height:36px}.peso input{width:64px}
.ar .peso{flex-wrap:nowrap;white-space:nowrap}
@media(max-width:700px){.ar{grid-template-columns:28px minmax(0,1fr) 96px;row-gap:6px}.ar>.mini,.ar>button{grid-column:3;grid-row:1;justify-self:end}.ar select{grid-column:2;grid-row:2}.ar .peso{grid-column:3;grid-row:2}.ar>span:empty{display:none}.ar{padding:10px 0;border-bottom:1px solid var(--borda)}}
.proj{display:block;width:100%;text-align:left;border:0;height:auto;padding:18px 20px}.proj h2{margin:0}
.tarefa{display:block;width:100%;text-align:left;padding:10px 14px;margin-bottom:8px}.tarefa span{display:block}.tarefa.on{background:var(--claro);border-color:var(--marinho-2);box-shadow:inset 0 0 0 1px var(--marinho-2)}
.form{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px}.form label>span{display:block}.form input,.form select{width:100%}
.nums.dois{grid-template-columns:repeat(2,1fr)}.abas{margin-top:8px;border-bottom:1px solid var(--borda-f);padding-bottom:8px}
pre{white-space:pre-wrap;background:var(--fundo);border-radius:10px;padding:14px;font-size:13px}code{background:#eef1f7;border-radius:4px;padding:0 4px}
.pessoa{gap:6px;padding:4px 6px 4px 12px;font-size:13px}.pessoa button{border:0;background:none;min-height:22px;padding:0 4px}
.achados button{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:0;border-bottom:1px solid var(--borda);border-radius:0;padding:6px 4px;min-height:46px}.achados button:hover:not(:disabled){background:var(--claro)}
.lista-al label{display:flex;align-items:center;gap:10px;padding:8px 4px;border-bottom:1px solid var(--borda);cursor:pointer}.lista-al input{min-height:0;width:18px;height:18px}
.eqh{background:var(--claro);border-radius:8px;padding:8px 12px}
.trilho{height:8px;border-radius:99px;background:#dfe5f0;margin:6px 0;overflow:hidden}.trilho i{display:block;height:100%}.b0{background:#12805c}.b1{background:#f5a524}.b3{background:#c8102e}
.desc{margin-top:6px;font-size:13px}.sug{display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;align-items:center;border:1px dashed #f5a524;background:#fffaf0;border-radius:10px;padding:8px 10px;margin-top:8px;font-size:13px}
.leg>div{margin:4px 0}.grande{font:600 30px Poppins,sans-serif;color:var(--marinho)}table{border-collapse:collapse;width:100%}td,th{text-align:left;padding:8px 6px;border-bottom:1px solid var(--borda)}.rol{overflow-x:auto}.crit{margin:6px 0}summary{cursor:pointer;font-weight:600;margin-top:14px}
button.lk{min-height:30px;padding:0 12px;font-size:13px;font-weight:600;color:var(--marinho-2);border:1px solid var(--borda-f);border-radius:8px;background:#fff;text-decoration:none;white-space:nowrap}button.lk:hover{background:var(--claro);border-color:var(--marinho-2)}button.lk code{background:none;padding:0}
.sub{display:flex;gap:6px;overflow-x:auto;border-bottom:1px solid var(--borda-f);margin:12px 0 0;flex-wrap:nowrap}
.sub button{flex:none;background:#fff;color:var(--marinho);border:1px solid var(--borda-f);border-bottom:0;border-radius:10px 10px 0 0;min-height:38px;padding:8px 16px;font-weight:600;line-height:1.35;height:auto}
.sub button.on{background:#1f3160;border-color:#1f3160;color:#fff}
.equipes button,.secoes button{text-align:left}.equipes b,.equipes small{display:block}.equipes b{font-size:14px}.equipes small{font-size:12px;font-weight:500;opacity:.8}
.pilulas{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 16px}.pilulas button{border-radius:99px;min-height:32px;padding:0 14px}.pilulas button.on{background:var(--marinho);border-color:var(--marinho);color:#fff;font-weight:600}
.secoes{margin-bottom:16px}.linha-abas{margin:0 0 14px}
.formula{background:var(--claro);border-radius:10px;padding:8px 12px;margin:8px 0;font-size:13px}
.topo{align-items:flex-start;margin-bottom:8px}.legenda{font-size:12px;border:1px solid var(--borda-f);border-radius:10px;padding:6px 10px}.legenda>div{margin:2px 0}
.crit input{min-height:34px}.luz{width:18px}.card>.linha>select{max-width:100%}
.formula{background:var(--claro);border-radius:10px;padding:8px 12px;margin:8px 0;font-size:13px}
.topo{align-items:flex-start;margin-bottom:8px}.legenda{font-size:12px;border:1px solid var(--borda-f);border-radius:10px;padding:6px 10px}.legenda>div{margin:2px 0}
.crit input{min-height:34px}.luz{width:18px}.card>.linha>select{max-width:100%}
/* abas encostadas no painel */
.sub:has(+.card),.linha:has(>.sub):has(+.card){margin-bottom:0}.sub+.card,.linha:has(>.sub)+.card{border-top-left-radius:0;border-top-right-radius:0;margin-top:0}
.linha:has(>.sub){align-items:flex-end;flex-wrap:nowrap;border-bottom:1px solid var(--borda-f)}.linha>.sub{border-bottom:0;margin:0}.linha:has(>.sub)>span{padding-bottom:6px}
.card>.sub:first-child{margin-top:0}
.legenda{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:4px 14px;border:0;border-radius:0;padding:0 0 10px;border-bottom:1px solid var(--borda)}
.caixa{border:1px solid var(--borda-f);border-radius:10px;margin-bottom:8px;overflow:hidden}.caixa .tarefa{border:0;border-radius:0;margin:0;box-shadow:none}.caixa.on{border-color:var(--marinho-2);box-shadow:inset 0 0 0 1px var(--marinho-2);background:var(--claro)}.caixa .tarefa.on{background:none;box-shadow:none}.rodape{display:flex;gap:14px;padding:6px 14px;border-top:1px solid var(--borda);font-size:13px}
.aluno>button.la{grid-template-columns:34px minmax(0,1fr) auto 14px}
.linha:has(>.sub)>button{margin-bottom:4px}
pre{font-family:Inter,'Segoe UI',Arial,sans-serif;line-height:1.6}
/* largura única e centralizada em todas as telas */
main{max-width:1180px;margin:0 auto;padding:24px}
.card{padding:20px 24px}
.lado{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:16px;align-items:start}
.duas{grid-template-columns:300px minmax(0,1fr);gap:16px}
.coluna{display:flex;flex-direction:column;gap:16px;min-width:0}.coluna>.card{margin:0}
.duas>.coluna:first-child .linha>*{flex:1 1 100%}
.duas>.coluna:first-child .linha.entre>*{flex:0 0 auto}.duas>.coluna:first-child .linha.entre>h2{flex:1;text-align:center}
/* linhas alinhadas em colunas */
.lc{display:grid;grid-template-columns:minmax(0,260px) minmax(80px,1fr) 76px 108px;gap:16px;align-items:center}.lc.aluno-c{grid-template-columns:minmax(0,260px) minmax(80px,1fr) 76px}
.lc .trilho{margin:0}.lc .pt{text-align:right;white-space:nowrap}
.reg{padding:12px 0}.reg .desc,.reg .sug{margin-top:8px}
.form{grid-template-columns:repeat(3,minmax(0,1fr))}
.pesos{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:12px 0 4px}.pesos label>span{display:flex;flex-wrap:nowrap;gap:6px}.pesos input{width:100%}
#ppara,#pcard{flex:1 1 220px;min-width:0}
.card .linha+.sub,.card p+.sub,.card .pesos~.sub{margin-top:16px}
.card .sub+*,.card .linha:has(>.sub)+*{margin-top:16px}
.lc.aluno-c>span:empty{min-width:0}
.modal .card h2{margin-bottom:10px}
.modal .card>:last-child:has(button){position:sticky;bottom:-20px;background:#fff;margin:8px 0 -20px;padding:12px 0 20px}
.modal .card>p:last-child:has(>button:only-child){text-align:right}
.aluno:has(.det){border:1px solid var(--borda-f);border-radius:12px;margin:8px 0;overflow:hidden}
.aluno:has(.det)>button.la{padding:12px 16px;background:var(--claro);border-bottom:1px solid var(--borda-f)}
.aluno>.det{padding:4px 16px 12px 62px;margin:0}
.assunto{padding:12px 0;border-bottom:1px solid var(--borda)}.assunto:last-child{border:0;padding-bottom:0}
.assunto>header{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:6px}
.assunto .item{display:grid;grid-template-columns:104px minmax(0,1fr);gap:12px;align-items:center;padding:3px 0}.assunto .item>:first-child{justify-self:start}
@media(max-width:700px){.aluno>.det{padding-left:16px}.assunto .item{grid-template-columns:minmax(0,1fr);gap:4px}}
.legenda-c{margin-left:auto;display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12px;color:#5b6478}.legenda-c>span{display:flex;align-items:center;gap:6px}
.ponto{width:10px;height:10px;border-radius:50%;flex:none;display:inline-block}.ponto.n0{background:#15805a}.ponto.n1{background:#f5a623}.ponto.n3{background:#c8102e}
.commit{display:grid;grid-template-columns:10px minmax(0,1fr) auto;gap:12px;align-items:start;padding:10px 0;border-top:1px solid var(--borda)}.commit>.ponto{margin-top:5px}
.commit ul{margin:4px 0 0;padding-left:18px;font-size:13px}.commit ul.n3{color:#a30d26;background:none}.commit ul.n1{color:#8a5a00;background:none}.commit ul.n0{background:none}
summary{cursor:pointer;padding:6px 0}
@media(max-width:1000px){.lado,.duas{grid-template-columns:minmax(0,1fr)}}
@media(max-width:700px){main{padding:12px}.card{padding:16px}.form{grid-template-columns:minmax(0,1fr)}.pesos{grid-template-columns:repeat(2,minmax(0,1fr))}
.lc,.lc.aluno-c{grid-template-columns:minmax(0,1fr) auto;gap:8px}.lc .trilho{grid-column:1/-1;order:3}.lc button{grid-column:1/-1;order:4;justify-self:start}}
@media(max-width:700px){.app{grid-template-rows:auto 1fr}.sub{flex-wrap:wrap;row-gap:4px}.linha:has(>.sub){flex-wrap:wrap}.linha:has(>.sub)>span{order:-1;width:100%}.linha:has(>.sub)>.sub{width:100%}.equipes button{flex:1 1 100%;border-radius:10px;border-bottom:1px solid var(--borda-f)}}
.kc input{width:100%;margin-top:6px;min-height:30px}
</style>`);
const html=`<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Simulador de Projetos</title>
<meta name="claude:search" content="Simulação com dados inventados do acompanhamento de projetos escolares: criação de projetos e equipes, daily do aluno, sprints, análise de commits, notas, relatório e um quadro Kanban que imita o GitHub.">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Poppins:wght@600&display=swap">
${est.trim()}
</head>
<body>
<div class="demo"><b>SIMULAÇÃO</b><span>Ver como</span>
<select class="mini" id="papel"><option value="aluno">Aluno</option><option value="prof">Professor</option><option value="git">GitHub (imitação)</option></select>
<select class="mini" id="quem" aria-label="Qual pessoa"></select>
<span class="esp"></span><span id="hoje"></span><button class="mini" data-a="avancar">Avançar 1 semana ⏩</button></div>
<div class="app"><nav id="menu"></nav><main id="m"></main></div>
<div id="modal"></div><div id="toast" role="status"></div>
<script>
${fs.readFileSync('app.js','utf8')}${fs.readFileSync('ui.js','utf8')}</script>
</body>
</html>
`;fs.writeFileSync('../SIMULADOR-PROJETOS.html',html);

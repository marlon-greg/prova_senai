'use strict';
const DIA=864e5,iso=t=>new Date(t).toISOString().slice(0,10),ms=d=>Date.parse(d+'T00:00:00Z'),mais=(d,n)=>iso(ms(d)+n*DIA),dif=(a,b)=>Math.round((ms(a)-ms(b))/DIA);
const br=d=>d.slice(8)+'/'+d.slice(5,7),wd=d=>new Date(ms(d)).getUTCDay();
const COLS=['A fazer','Fazendo','Revisão','Feito'],PT={P:1,M:2,G:3},NIV=['Em dia','Atenção','Cobrar','Intervir'],SEM=['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
const MESES=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const PROFS=['Prof. Marlon','Prof. B','Prof. C'];
const TURMAS={
 'DETS-I-2A':['Ana','Bruno','Carla','Diego','Elisa','Felipe','Gabi','Heitor','Igor','Julia','Kauã Ribeiro','Larissa Alves','Mateus Rocha','Nicole Ramos','Otávio Nunes','Priscila Gomes','Rafael Dias','Sofia Martins'],
 'DETS-I-2B':['Arthur Pires','Beatriz Moraes','Caio Teixeira','Débora Freitas','Enzo Cardoso','Fernanda Lopes','Guilherme Castro','Helena Barros','João Pedro Melo','Lívia Correia'],
 'DETS-I-1A':['André Vieira','Bianca Moura','Cauã Farias','Emanuele Duarte','Isabela Campos','Leonardo Prado','Manuela Siqueira','Vitor Hugo Sales']};
const NOMES={Ana:'Ana Beatriz Lima',Bruno:'Bruno Henrique Souza',Carla:'Carla Menezes',Diego:'Diego Fernandes',Elisa:'Elisa Carvalho',Felipe:'Felipe Azevedo',Gabi:'Gabriela Pinto',Heitor:'Heitor Monteiro',Igor:'Igor Batista',Julia:'Júlia Santana'};
const completo=n=>NOMES[n]||n,TURMA=Object.values(TURMAS).flat();
const limpo=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const FREQ={semanal:'Semanal',quinzenal:'Quinzenal',mensal:'Mensal'};
const textoDias=p=>(FREQ[p.freq]+', '+p.dias.map(d=>SEM[d]).join(' e ')).toLowerCase();
const TIPOS={ok:['Normal (código de verdade)',34,3,'implementa parte da tarefa'],vazio:['Vazio (nenhum arquivo)',0,0,'commit'],espacos:['Só espaços e linhas em branco',0,1,'ajustes'],minimo:['Uma linha qualquer',1,1,'update'],colado:['Muito código de uma vez',1500,12,'sistema completo']};
const conectado={};TURMA.forEach(n=>conectado[n]=!['Diego','Igor','Julia'].includes(n));

let hoje='2027-03-08',papel='aluno',aluno='Ana',prof=PROFS[0],pid=null,tela='',eq=1,aberto='',dia=null,mes=null,novo=null,rasc=null,relAlvo='equipe',seqSha=40;
const sha=()=>((++seqSha*2654435761)>>>0).toString(16).padStart(7,'0').slice(0,7);
const projetos=[],cards=[],commits=[],respostas=[],mudancas=[],pareceres=[],relatos=[],ajudas=[],fechos=[];

/* ---------- critérios e notas ---------- */
/* áreas da nota: cada projeto liga/desliga, renomeia e cria as suas */
const areasPadrao=()=>[{id:'codigo',nome:'Código',peso:25,on:true,esc:'grupo',fixa:1},{id:'doc',nome:'Documentação',peso:25,on:true,esc:'grupo',fixa:1},{id:'apres',nome:'Apresentação',peso:25,on:true,esc:'ambos',fixa:1},{id:'desemp',nome:'Desempenho',peso:25,on:true,esc:'aluno',fixa:1}];
const ESC={grupo:'Equipe',aluno:'Individual',ambos:'Equipe e individual'};
const partesDe=a=>a.esc==='ambos'?[{k:a.id+'G',esc:'grupo',nome:a.nome+' (equipe)'},{k:a.id+'I',esc:'aluno',nome:a.nome+' (individual)'}]:[{k:a.id,esc:a.esc,nome:a.nome}];
const areasOn=o=>o.areas.filter(a=>a.on),partes=o=>areasOn(o).flatMap(partesDe);
const parteDe=(o,k)=>o.areas.flatMap(partesDe).find(x=>x.k===k)||{k,esc:'grupo',nome:k};
const criterioGenerico=()=>[K('Critério 1',50),K('Critério 2',50)];
function garantir(o){o.areas.forEach(a=>partesDe(a).forEach(x=>{if(!o.rubrica[x.k])o.rubrica[x.k]=criterioGenerico();}));}
function normalizar(o){const on=areasOn(o);if(!on.length)return;const t=on.reduce((s,a)=>s+(+a.peso||0),0);let r=100;on.forEach((a,i)=>{const v=i===on.length-1?r:Math.round(t?(+a.peso||0)*100/t:100/on.length);a.peso=v;r-=v;});}
function semRequisitos(o){o.codEq={};o.rubrica.codigo=rubricaDe([]).codigo;if(o.desc){o.desc=o.desc.filter(d=>d.area!=='codigo');o.ignoradas.clear();}}
const GRAV={critica:['Crítica','não funciona ou é falha de segurança',.75,'n3'],alta:['Alta','funciona com falha importante',.35,'n2'],media:['Média','falha que não impede o uso',.18,'n1'],baixa:['Baixa','detalhe',.06,'']};
const TIPOSIS={web:['Sistema web com banco',['Cadastro','Login e permissões','Listagem e busca','Relatórios','Entrada e saída de estoque','Painel inicial']],pagina:['Página de divulgação',['Layout responsivo','Formulário de contato','Conteúdo e imagens','Acessibilidade']],app:['Aplicativo',['Telas e navegação','Login','Cadastro','Funciona sem internet','Notificações']]};
const K=(nome,pts,auto)=>({nome,pts,auto});
function fixos(){return{
  doc:[K('Introdução e ferramentas',10),K('Requisitos funcionais',20),K('Requisitos não funcionais',15),K('Regras de negócio',15),K('Diagrama de caso de uso',15),K('Diagrama do banco',15),K('Padrão e coerência',10)],
  apresG:[K('Slides',25),K('Problema e solução claros',25),K('Demonstração do sistema',25),K('Organização e tempo',25)],
  apresI:[K('Clareza e segurança',35),K('Domínio do conteúdo',35),K('Participação',30)],
  desemp:[K('Entrega',25,'entrega'),K('Contribuição técnica',25,'contrib'),K('Colaboração',25,'colab'),K('Constância',25,'const')]};}
function rubricaDe(funcs){
  const l=funcs.length?funcs:['Funcionalidades do projeto'],base=Math.floor(65/l.length);
  return{codigo:[...l.map((n,i)=>K(n,i?base:65-base*(l.length-1))),K('Roda sem erros',15),K('Organização e boas práticas',10,'org'),K('Versionamento (Git)',10,'git')],...fixos()};
}
const um=x=>(Math.round(x*10)/10).toString().replace('.',',');
const gravDe=f=>f>=.5?'critica':f>=.25?'alta':f>=.1?'media':'baixa';
const PRIO={P0:1.5,P1:1.2,P2:1};
const peso=c=>PT[c.tam]*PRIO[c.prio||'P2'];
const descontos=(p,area,crit,alvo)=>p.desc.filter(d=>d.area===area&&d.crit===crit&&d.alvo===String(alvo));
const crits=(p,a,alvo)=>a==='codigo'&&p.codEq[alvo]||p.rubrica[a];
const notaCrit=(p,area,i,alvo)=>Math.max(0,crits(p,area,alvo)[i].pts-descontos(p,area,i,alvo).reduce((s,d)=>s+d.pts,0));
const avaliada=(p,area,alvo)=>!!p.avaliado[area+'|'+alvo];
const notaArea=(p,area,alvo)=>avaliada(p,area,alvo)?crits(p,area,alvo).reduce((s,_,i)=>s+notaCrit(p,area,i,alvo),0):null;
function notasAreas(p,n){
  const e=equipeDe(p,n).n;
  return areasOn(p).map(a=>{const v=partesDe(a).map(x=>notaArea(p,x.k,x.esc==='grupo'?e:n));return[a.nome,v.some(x=>x===null)?null:v.reduce((s,x)=>s+x,0)/v.length,a.peso];});
}
function final(p,n){const q=notasAreas(p,n);if(!q.length||q.some(x=>x[1]===null))return null;const t=q.reduce((s,x)=>s+x[2],0)||1;return q.reduce((s,x)=>s+x[1]*x[2],0)/t;}
/* sugestões automáticas: só o que dá para medir */
function medir(p,auto,alvo){
  if(auto==='git'||auto==='org'){
    const e=p.equipes.find(q=>q.n===+alvo),cm=commits.filter(c=>c.proj===p.id&&c.eq===e.n);
    if(auto==='org')return e.lixo&&e.lixo.length?[.3,`No repositório há o que não deveria: ${e.lixo.join(', ')}`]:null;
    const ruins=cm.filter(c=>analisar(c).r.some(r=>r!=='sem card'&&r!=='muito código de uma vez'));
    return ruins.length?[ruins.length/cm.length,`${ruins.length} de ${cm.length} commits sem conteúdo ou com mensagem vaga`]:null;
  }
  const n=alvo,cs=meusCards(p,n),dev=cs.filter(c=>c.prazo<=hoje||c.col===3),val=meusCommits(p,n).filter(c=>analisar(c).conta);
  if(auto==='entrega'){const falta=dev.filter(c=>c.col<3),t=dev.reduce((s,c)=>s+peso(c),0);return falta.length?[falta.reduce((s,c)=>s+peso(c),0)/t,'Não entregou no prazo: '+falta.map(c=>`${c.titulo} (${c.prio||'P2'})`).join(', ')]:null;}
  if(auto==='contrib'){const e=equipeDe(p,n),tot=commits.filter(c=>c.proj===p.id&&c.eq===e.n&&analisar(c).conta).length;if(!tot)return null;if(!val.length)return[1,'Nenhum commit com conteúdo'];const parte=val.length/tot,justa=1/e.membros.length;return parte<justa/2?[.4,`${val.length} de ${tot} commits da equipe`]:null;}
  if(auto==='colab'){const ok=commits.some(c=>c.proj===p.id&&c.co===n)||ajudas.some(a=>a.proj===p.id&&a.quem===n&&a.ok);return ok?null:[.3,'Nenhuma ajuda a colega registrada'];}
  if(auto==='const'){const semanas=Math.max(1,Math.floor(dif(hoje,p.inicio)/7)+1),ativas=new Set(val.map(c=>Math.floor(dif(c.data,p.inicio)/7))).size;
    const e=equipeDe(p,n),ds=p.dailies.filter(d=>d.data<hoje&&d.equipes.includes(e.n)),resp_=ds.filter(d=>respostas.some(r=>r.proj===p.id&&r.aluno===n&&r.data===d.data)).length;
    const f=1-(Math.min(1,ativas/semanas)+(ds.length?resp_/ds.length:1))/2;return f>.05?[f,`Teve commit em ${ativas} de ${semanas} semanas e respondeu ${resp_} de ${ds.length} dailies`]:null;}
  return null;
}
function sugestoes(p,area,alvo){
  return crits(p,area,alvo).map((c,i)=>{if(!c.auto||descontos(p,area,i,alvo).length||p.ignoradas.has(area+'|'+i+'|'+alvo))return null;const m=medir(p,c.auto,alvo);if(!m)return null;const pts=Math.round(c.pts*m[0]*10)/10;return pts?{i,crit:c.nome,pts,motivo:m[1],grav:gravDe(m[0])}:null;}).filter(Boolean);
}
const desempSugerido=(p,n)=>100-sugestoes(p,'desemp',n).reduce((s,x)=>s+x.pts,0)-p.desc.filter(d=>d.area==='desemp'&&d.alvo===n).reduce((s,d)=>s+d.pts,0);

/* ---------- telas de nota ---------- */
let avaliar='',areaT='codigo',subNota='avaliar',critT='codigo',critEq=0,passo=1,eqNovo=0,subRes='alertas',verAluno='',mod=null;
const abasDe=(acao,lista,atual,cls='')=>`<div class="sub ${cls}">${lista.map(([v,t])=>`<button data-a="${acao}" data-v="${v}" class="${String(v)===String(atual)?'on':''}">${t}</button>`).join('')}</div>`;
const barra=f=>`<div class="trilho"><i style="width:${Math.round(f*100)}%" class="${f>=.85?'b0':f>=.6?'b1':'b3'}"></i></div>`;
const legenda=()=>`<div class="leg">${Object.values(GRAV).map(g=>`<div>${chip(g[0],g[3])} <span class="s">${g[1]}</span></div>`).join('')}</div>`;
const formula=o=>`<div class="formula"><b>Nota final (0 a 100)</b> = ${areasOn(o).map(a=>`${esc(a.nome)} ${a.peso}%`).join(' + ')||'nenhuma área ligada'}</div>`;
function blocoArea(p,area,alvo){
  const l=crits(p,area,alvo),sg=sugestoes(p,area,alvo),av_=avaliada(p,area,alvo),total=l.reduce((s,_,i)=>s+notaCrit(p,area,i,alvo),0);
  return `<div class="linha entre"><span class="s">${l.length} critérios</span><span class="linha">${av_?chip(um(total)+' / 100','n0'):chip('Ainda não avaliado')}<button class="mini ${av_?'':'p'}" data-a="avaliado" data-area="${area}" data-alvo="${alvo}">${av_?'Reabrir':'Concluir área'}</button></span></div>
  ${l.map((c,i)=>{const nc=notaCrit(p,area,i,alvo),s=sg.find(x=>x.i===i);return `<div class="reg"><div class="lc"><span>${esc(c.nome)}</span>${av_?barra(c.pts?nc/c.pts:1):'<div class="trilho"></div>'}<span class="pt"><b>${av_?um(nc):'–'}</b> <span class="s">/ ${c.pts}</span></span><button class="mini" data-a="descontar" data-area="${area}" data-i="${i}" data-alvo="${alvo}">+ desconto</button></div>
  ${descontos(p,area,i,alvo).map(d=>`<div class="linha entre desc"><span>${chip(GRAV[d.grav][0],GRAV[d.grav][3])} −${um(d.pts)} · ${esc(d.motivo)} <span class="s">(${d.prof})</span></span><button class="mini" data-a="tirar-desc" data-v="${d.id}" aria-label="Remover desconto">✕</button></div>`).join('')}
  ${s?`<div class="sug"><span>💡 Sugestão: −${um(s.pts)} · ${esc(s.motivo)}</span><span class="linha"><button class="mini" data-a="aceitar" data-area="${area}" data-i="${i}" data-alvo="${alvo}">Aceitar</button><button class="mini" data-a="ignorar" data-area="${area}" data-i="${i}" data-alvo="${alvo}">Ignorar</button></span></div>`:''}</div>`}).join('')}`;
}
const cel=x=>x===null?'<span class="s">–</span>':um(x);
const chaveNota=p=>`<label><input type="checkbox" data-mostra${p.mostraNota?' checked':''} style="min-height:0"> Liberar notas e descontos para os alunos</label>`;
function telaGrupo(p){
  const e=eqAtual(p),ps=partes(p),pg=ps.filter(x=>x.esc==='grupo'),pa=ps.filter(x=>x.esc==='aluno');
  const topo=abasDe('subnota',[['avaliar','Avaliar'],['quadro','Quadro de notas']],subNota);
  const opcoes=[...(pg.length?[['grupo','👥 A equipe toda']]:[]),...(pa.length?e.membros.map(n=>[n,completo(n)]):[])];
  if(!opcoes.length)return topo+`<div class="card">${vazio('Nenhuma área da nota está ligada. Ligue pelo menos uma em Configurar → Critérios.')}</div>`;
  if(subNota==='quadro'){const cab=notasAreas(p,e.membros[0]);return topo+`<div class="card">${formula(p)}<div class="rol"><table><tr><th>Aluno</th>${cab.map(x=>`<th>${esc(x[0])}</th>`).join('')}<th>Final</th></tr>${e.membros.map(n=>`<tr><td>${completo(n)}</td>${notasAreas(p,n).map(x=>`<td>${cel(x[1])}</td>`).join('')}<td><b>${cel(final(p,n))}</b></td></tr>`).join('')}</table></div><p class="s">A nota final aparece quando todas as áreas ligadas estiverem concluídas.</p><p>${chaveNota(p)}</p></div>`;}
  if(!opcoes.some(o=>o[0]===avaliar))avaliar=opcoes[0][0];
  const grupo=avaliar==='grupo',lista=grupo?pg:pa;if(!lista.some(x=>x.k===areaT))areaT=lista[0].k;
  return topo+`<div class="card"><div class="linha"><b>Avaliando:</b><select id="quemav">${op(opcoes,avaliar)}</select></div>
  ${abasDe('area',lista.map(x=>[x.k,x.nome]),areaT,'linha-abas')}${blocoArea(p,areaT,grupo?e.n:avaliar)}</div>`;
}
function telaNotas(p){
  const e=equipeDe(p,aluno),lib=p.mostraNota,nf=final(p,aluno),ps=partes(p);
  if(!ps.length)return `<div class="card">${vazio('O professor ainda não definiu as áreas da nota.')}</div>`;
  if(!ps.some(x=>x.k===areaT))areaT=ps[0].k;
  const alvo=parteDe(p,areaT).esc==='aluno'?aluno:e.n,av_=lib&&avaliada(p,areaT,alvo);
  return `<div class="card"><div class="linha entre"><div><h2>${lib?'Sua nota':'Como você será avaliado'}</h2>${lib?`<p class="grande">${nf===null?'Em avaliação':Math.round(nf)+' / 100'}</p>`:''}</div><button class="mini" data-a="ver-grav">O que é cada gravidade?</button></div>${formula(p)}
  ${abasDe('area',ps.map(x=>[x.k,x.nome]),areaT,'linha-abas')}
  ${crits(p,areaT,alvo).map((c,i)=>{const nc=notaCrit(p,areaT,i,alvo);return `<div class="reg"><div class="lc aluno-c"><span>${esc(c.nome)}</span>${av_?barra(Math.round((c.pts?nc/c.pts:1)*10)/10):'<span></span>'}<span class="pt s">vale ${c.pts}</span></div>${av_?descontos(p,areaT,i,alvo).map(d=>`<div class="desc">${chip(GRAV[d.grav][0],GRAV[d.grav][3])} ${esc(d.motivo)} <span class="s">· perdeu ${d.pts<1?'menos de 1 ponto':'cerca de '+Math.round(d.pts)+(Math.round(d.pts)>1?' pontos':' ponto')}</span></div>`).join(''):''}</div>`}).join('')}
  ${lib&&!av_?'<p class="s">Esta área ainda não foi avaliada.</p>':''}</div>`;
}
/* critérios: criação e Configurar */
const copia=l=>l.map(c=>({...c}));
function listaEdit(o,a){if(a==='codigo'&&critEq){o.codEq[critEq]=o.codEq[critEq]||copia(o.rubrica.codigo);return o.codEq[critEq];}return o.rubrica[a];}
function editor(o){
  garantir(o);
  const ps=partes(o);if(!ps.some(x=>x.k===critT))critT=(ps[0]||{k:'codigo'}).k;
  if(critEq&&!o.equipes.some(q=>q.n===critEq))critEq=0;
  const l=critT==='codigo'&&critEq?o.codEq[critEq]||o.rubrica.codigo:o.rubrica[critT]||[],t=l.reduce((s,c)=>s+(+c.pts||0),0),tp=areasOn(o).reduce((s,a)=>s+(+a.peso||0),0),reqs=o.usaReqs!==false;
  return `<h3>Áreas da nota</h3><p class="s">Ligue só o que você vai avaliar. Os pesos das áreas ligadas somam 100.</p>
  <div class="areas">${o.areas.map((a,i)=>`<div class="ar${a.on?'':' off'}"><label class="liga"><input type="checkbox" data-ar="${i}" data-k="on"${a.on?' checked':''} aria-label="Avaliar ${esc(a.nome)}"></label><input data-ar="${i}" data-k="nome" value="${esc(a.nome)}" aria-label="Nome da área"><select data-ar="${i}" data-k="esc" aria-label="Vale para">${op(Object.entries(ESC),a.esc)}</select><span class="linha peso"><input type="number" min="0" max="100" data-ar="${i}" data-k="peso" value="${a.on?a.peso:''}" placeholder="–"${a.on?'':' disabled'} aria-label="Peso">%</span>${a.fixa?'<span></span>':`<button class="mini" data-a="del-area" data-i="${i}" aria-label="Remover área">✕</button>`}</div>`).join('')}</div>
  <p class="linha"><button class="mini" data-a="add-area">+ Nova área</button><button class="mini" data-a="igualar">Dividir pesos igualmente</button>${chip('pesos somam '+tp+'%',tp===100?'n0':'n3').replace('<span','<span data-soma="areas"')}</p>
  <p><label><input type="checkbox" data-reqs${reqs?' checked':''} style="min-height:0"> Usar os requisitos do projeto nos critérios de código</label><br><span class="s">${reqs?'Você pode importar os requisitos da documentação ou escolher funcionalidades sugeridas.':'Sem requisitos: o código é avaliado por critérios mais gerais, que você edita abaixo.'}</span></p>
  ${formula(o)}
  ${ps.length?abasDe('crit-aba',ps.map(x=>[x.k,x.nome]),critT,'linha-abas'):vazio('Ligue pelo menos uma área.')}
  ${critT==='codigo'&&ps.length?`<div class="linha" style="margin-bottom:10px">${o.equipes.length>1?`<select id="criteq">${op([[0,'Todas as equipes'],...o.equipes.map(q=>[q.n,'Só a equipe '+q.n+(o.codEq[q.n]?' (própria)':'')])],critEq)}</select>`:''}${reqs?'<button data-a="sugeridas">☰ Sugeridas</button><button data-a="importar">⬇ Importar da documentação</button>':''}</div>`:''}
  ${ps.length?`<div class="linha entre"><span class="s">Dentro desta área os critérios somam 100.</span>${chip('soma '+um(t),t===100?'n0':'n3').replace('<span','<span data-soma="crit"')}</div>
  ${l.map((c,i)=>`<div class="linha crit"><input data-cr="${critT}" data-i="${i}" data-k="nome" value="${esc(c.nome)}" style="flex:1;min-width:150px" aria-label="Critério"><input type="number" min="0" max="100" data-cr="${critT}" data-i="${i}" data-k="pts" value="${c.pts}" style="width:76px" aria-label="Pontos"><span class="luz" title="${c.auto?'O sistema sugere descontos aqui':''}">${c.auto?'💡':''}</span><button class="mini" data-a="del-crit" data-i="${i}" aria-label="Remover">✕</button></div>`).join('')}
  <p class="linha"><button class="mini" data-a="add-crit">+ critério</button><button class="mini" data-a="repartir">Repartir pontos</button></p>`:''}`;
}
const funcsDe=l=>l.filter(c=>!c.auto&&c.nome!=='Roda sem erros').map(c=>c.nome);
function aplicarFuncs(nomes){const o=novo||proj(),l=rubricaDe(nomes).codigo;if(critEq)o.codEq[critEq]=l;else o.rubrica.codigo=l;if(!novo){const nn=critEq?[String(critEq)]:o.equipes.filter(q=>!o.codEq[q.n]).map(q=>String(q.n));o.desc=o.desc.filter(d=>!(d.area==='codigo'&&nn.includes(d.alvo)));o.ignoradas.clear();}}
function modalSugeridas(){
  modal(`<h2>Funcionalidades sugeridas</h2><select id="mtipo" style="width:100%">${op(Object.entries(TIPOSIS).map(([k,v])=>[k,v[0]]),mod.tipo)}</select>
  <div class="lista-al">${mod.itens.map((x,i)=>`<label><input type="checkbox" data-item="${i}"${x.on?' checked':''}><span>${esc(x.nome)}</span></label>`).join('')}</div>
  <div class="linha" style="margin-top:10px"><input id="outra" placeholder="Outra funcionalidade" style="flex:1"><button data-a="add-outra">Adicionar</button></div>
  <div class="linha entre" style="margin-top:12px"><button data-a="fechar">Cancelar</button><button class="p" data-a="usar-itens">Usar marcadas</button></div>`);
}
const itensTipo=(tipo,marcadas)=>[...new Set([...TIPOSIS[tipo][1],...marcadas])].map(nome=>({nome,on:marcadas.includes(nome)}));
const REQS={1:['Cadastrar pacientes','Agendar consulta','Cancelar consulta','Login por perfil'],2:['Cadastrar lanches','Registrar pedido','Acompanhar status do pedido','Login do atendente']};
function modalImportar(){
  modal(`<h2>Importar requisitos ${critEq?'da equipe '+critEq:''}</h2><p class="s">Link do documento ou da pasta da equipe.</p>
  <input id="linkdoc" style="width:100%" value="${esc(mod.link)}" placeholder="https://docs.google.com/...">
  <p><button data-a="buscar-reqs">Buscar requisitos</button></p>
  ${mod.itens.length?`<p class="s">Exemplo simulado. Marque o que vale nota.</p><div class="lista-al">${mod.itens.map((x,i)=>`<label><input type="checkbox" data-item="${i}"${x.on?' checked':''}><span>RF0${i+1} · ${esc(x.nome)}</span></label>`).join('')}</div>`:''}
  <details><summary>Ou colar o texto</summary><textarea id="reqs" placeholder="RF01 Cadastrar produtos"></textarea><p><button data-a="colar">Ler o texto</button></p></details>
  <div class="linha entre" style="margin-top:12px"><button data-a="fechar">Cancelar</button><button class="p" data-a="usar-itens">Usar marcados</button></div>`);
}
function agenda(p,desde){
  const r=[],meses=new Set(),base=mais(p.inicio,-((wd(p.inicio)+6)%7));
  for(let d=p.inicio;d&&d<=p.fim;d=mais(d,1)){
    if(!p.dias.includes(wd(d)))continue;
    if(p.freq==='quinzenal'&&Math.floor(dif(d,base)/7)%2)continue;
    if(p.freq==='mensal'){if(meses.has(d.slice(0,7)))continue;meses.add(d.slice(0,7));}
    if(!desde||d>=desde)r.push(d);
  }
  return r;
}
function janela(p,data){const prox=p.dailies.map(d=>d.data).filter(d=>d>data).sort()[0],min=mais(data,7);return prox&&prox>min?prox:min;}
function criarSprints(ini,fim,sem){const r=[];for(let d=ini,n=1;d<=fim;d=mais(d,sem*7),n++){const f=mais(d,sem*7-1);r.push({n,ini:d,fim:f>fim?fim:f});}return r;}
function montar(o){
  const p={id:projetos.length+1,mostraNota:false,desc:[],avaliado:{},codEq:{},areas:areasPadrao(),usaReqs:true,ignoradas:new Set(),docs:{},...o};p.rubrica=p.rubrica||rubricaDe(o.funcs||[]);garantir(p);
  p.sprints=criarSprints(p.inicio,p.fim,p.semSprint);
  p.dailies=p.auto?agenda(p).map(data=>({data,equipes:p.equipes.map(e=>e.n)})):[];
  p.equipes.forEach(e=>p.docs[e.n]={itens:[],versoes:[]});
  projetos.push(p);return p;
}
montar({funcs:['Cadastro','Login e permissões','Entrada e saída de estoque'],nome:'Sistema integrador',tipo:'semestre',turma:'DETS-I-2A',inicio:'2027-03-01',fim:'2027-07-02',dias:[1],freq:'semanal',semSprint:3,auto:true,equipes:[{n:1,nome:'Agenda de clínica',membros:['Ana','Bruno','Carla','Diego'],repo:'github.com/org-exemplo/equipe-1'},{n:2,nome:'Pedidos de lanchonete',membros:['Elisa','Felipe','Gabi','Heitor'],repo:'github.com/org-exemplo/equipe-2'}]});
montar({funcs:['Layout responsivo','Formulário de contato'],nome:'Página de divulgação',tipo:'pequeno',turma:'DETS-I-2A',inicio:'2027-03-01',fim:'2027-03-28',dias:[1],freq:'semanal',semSprint:1,auto:true,equipes:[{n:1,nome:'Vitrine',membros:['Ana','Elisa'],repo:'github.com/org-exemplo/vitrine'}]});
const C=(id,proj,eq,titulo,dono,tam,prazo,col,ativ,sprint=1)=>cards.push({id,proj,eq,titulo,dono,tam,prazo,col,ativ,sprint,adiado:0});
C(11,1,1,'Levantar requisitos','Ana','M','2027-03-05',3,'2027-03-01');C(12,1,1,'Tela de login','Ana','M','2027-03-12',1,'2027-03-08');
C(13,1,1,'Modelo do banco','Bruno','G','2027-03-15',1,'2027-03-08');C(14,1,1,'Protótipo das telas','Carla','M','2027-03-05',2,'2027-03-02');
C(15,1,1,'Cadastro de usuário','Diego','G','2027-03-19',1,'2027-03-01');C(16,1,1,'Plano de testes','Carla','P','2027-03-26',0,'2027-03-01',2);
C(21,1,2,'Levantar requisitos','Elisa','M','2027-03-05',3,'2027-03-01');C(22,1,2,'Modelo do banco','Felipe','G','2027-03-12',3,'2027-03-08');
C(23,1,2,'Tela inicial','Gabi','M','2027-03-15',2,'2027-03-08');C(24,1,2,'API de pedidos','Heitor','G','2027-03-19',1,'2027-03-08');
C(31,2,1,'Texto e imagens','Ana','P','2027-03-10',1,'2027-03-02',2);C(32,2,1,'Montar a página','Elisa','M','2027-03-12',1,'2027-03-08',2);
function commit(card,proj,eq,autor,data,tipo='ok',x={}){const t=TIPOS[tipo];commits.push({sha:sha(),card,proj,eq,autor,push:autor,data,aula:true,co:'',tipo,linhas:t[1],arquivos:t[2],msg:(card?`#${card} `:'')+t[3],...x});}
commit(11,1,1,'Ana','2027-03-01');commit(12,1,1,'Ana','2027-03-08');commit(13,1,1,'Bruno','2027-03-08','ok',{aula:false,push:'Carla'});commit(14,1,1,'Carla','2027-03-02','minimo');
commit(22,1,2,'Felipe','2027-03-08');commit(23,1,2,'Gabi','2027-03-08');commit(24,1,2,'Heitor','2027-03-08','ok',{co:'Elisa'});commit(21,1,2,'Elisa','2027-03-01');
const resp=(proj,aluno,data,cs,d='',texto='')=>respostas.push({proj,aluno,data,cards:cs,dif:d,texto,ajuda:''});
resp(1,'Ana','2027-03-01',[11,12],'','Vou fechar os requisitos e começar o login.');resp(1,'Bruno','2027-03-01',[13],'No código','Dúvida nas chaves estrangeiras.');resp(1,'Carla','2027-03-01',[14]);resp(1,'Diego','2027-03-01',[15],'Não entendi a tarefa');
projetos[0].equipes[0].lixo=['arquivo .env','pasta node_modules'];
[11,13,15,22].forEach(i=>cards.find(c=>c.id===i).prio='P0');[12,14,23,24].forEach(i=>cards.find(c=>c.id===i).prio='P1');
projetos[0].desc.push({id:1,area:'codigo',crit:2,alvo:'1',grav:'media',pts:4,motivo:'Rota antiga grava saída sem atualizar o saldo',prof:'Prof. B'});
projetos[0].avaliado={'codigo|1':true};
projetos[0].docs[1]={itens:[{t:'Revisar o requisito RF03, está ambíguo',resp:'Ana',st:0,por:'Prof. B'}],versoes:[{quem:'Ana',data:'2027-03-01',o:'Primeira versão dos requisitos'}]};

/* ---------- regras ---------- */
const $=s=>document.querySelector(s);
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const op=(l,sel)=>l.map(([v,t])=>`<option value="${v}"${String(v)===String(sel)?' selected':''}>${esc(t)}</option>`).join('');
const chip=(t,n='')=>`<span class="chip ${n}">${t}</span>`,av=n=>`<span class="av">${n[0]}</span>`;
const proj=()=>projetos.find(p=>p.id===pid);
const porId=id=>cards.find(c=>c.id===+id);
const equipeDe=(p,n)=>p.equipes.find(e=>e.membros.includes(n));
const eqAtual=p=>p.equipes.find(e=>e.n===eq)||p.equipes[0];
function analisar(c){
  const r=[];let conta=true;
  if(!c.arquivos){r.push('vazio');conta=false;}
  else if(!c.linhas){r.push('só espaços');conta=false;}
  else if(c.linhas<=2){r.push('mudança mínima');conta=false;}
  if(c.linhas>800)r.push('muito código de uma vez');
  if(/^(#\d+ )?(update|commit|ajustes?|teste|\.+)$/i.test(c.msg))r.push('mensagem genérica');
  if(!c.card)r.push('sem card');
  return{r,conta};
}
const meusCommits=(p,n)=>commits.filter(c=>c.proj===p.id&&(c.autor===n||c.co===n));
const agiu=(p,n,id,a,b)=>meusCommits(p,n).some(c=>c.card===id&&analisar(c).conta&&c.data>=a&&c.data<=b);
const meusCards=(p,n)=>cards.filter(c=>c.proj===p.id&&c.dono===n);
function alertas(p,n){
  const r=[],add=(niv,t,al)=>r.push({niv,t,al});
  meusCards(p,n).filter(c=>c.col<3).forEach(c=>{
    const nm=`“${c.titulo}”`,falta=dif(c.prazo,hoje),par=dif(hoje,c.ativ);
    if(falta<0)add(2,`${nm} venceu em ${br(c.prazo)}`,`O prazo que você marcou para ${nm} passou (${br(c.prazo)}).`);
    else if(falta<=4)add(0,`${nm} vence em ${br(c.prazo)}`,falta?`${nm} vence em ${falta} ${falta>1?'dias':'dia'}.`:`${nm} vence hoje.`);
    if(c.col>0&&par>=14)add(2,`${nm} parado há ${Math.floor(par/7)} semanas`,`${nm} está parado há um tempo.`);else if(c.col>0&&par>=7)add(1,`${nm} sem atividade há 1 semana`,`${nm} está sem commit há uma semana.`);
    if(c.prazo>p.fim)add(2,`${nm} com prazo depois do fim do projeto`,`${nm} tem prazo depois do fim do projeto.`);
    if(c.adiado>=3)add(3,`${nm} adiado ${c.adiado} vezes`);
  });
  respostas.filter(d=>d.proj===p.id&&d.aluno===n&&d.data<hoje).forEach(d=>d.cards.forEach(id=>{const c=porId(id);if(c.col<3&&!agiu(p,n,id,d.data,janela(p,d.data)))add(2,`Disse em ${br(d.data)} que faria “${c.titulo}” e não há commit válido`,`Você disse que faria “${c.titulo}” e não há commit.`);}));
  const rec=meusCommits(p,n).filter(c=>c.autor===n&&dif(hoje,c.data)<=7);
  const nulos=rec.filter(c=>!analisar(c).conta).length;
  if(nulos)add(2,`${nulos} ${nulos>1?'commits':'commit'} sem conteúdo`,`${nulos} ${nulos>1?'commits seus não têm conteúdo e não contam':'commit seu não tem conteúdo e não conta'}.`);
  if(rec.some(c=>c.linhas>800))add(1,'Muito código de uma vez: pedir que explique');
  if(rec.some(c=>!c.card))add(1,'Commit sem citar o card','Cite o número do card na mensagem do commit (ex.: #12).');
  if(rec.some(c=>!c.aula))add(1,'Commit fora do horário de aula');
  if(rec.some(c=>c.push!==n))add(1,'Commit enviado por outra pessoa');
  const e=equipeDe(p,n),ult=p.dailies.filter(d=>d.data<hoje&&d.equipes.includes(e.n)).map(d=>d.data).sort().pop();
  if(ult&&!respostas.some(d=>d.proj===p.id&&d.aluno===n&&d.data===ult))add(1,`Não respondeu a daily de ${br(ult)}`,`Você não respondeu a daily de ${br(ult)}.`);
  if(mudancas.some(m=>m.aluno===n&&porId(m.card).proj===p.id&&!m.motivo))add(1,'Mudança de prazo sem justificativa');
  if(!conectado[n])add(1,'Ainda não conectou o GitHub');
  if(r.filter(a=>a.niv===2).length>=2)add(3,'Vários problemas acumulados');
  return r.sort((a,b)=>b.niv-a.niv);
}
const nivel=(p,n)=>(alertas(p,n)[0]||{}).niv||0;
const media=v=>v.length?v.reduce((a,b)=>a+b,0)/v.length:null;
const fmt=x=>x===null?'–':x.toFixed(1).replace('.',',');
const soma=l=>l.reduce((s,c)=>s+PT[c.tam],0);
const sprintAtual=p=>p.sprints.find(s=>hoje>=s.ini&&hoje<=s.fim)||(hoje<p.inicio?p.sprints[0]:p.sprints[p.sprints.length-1]);
function resumoSprint(p,e,n){
  const s=p.sprints[n-1],cs=cards.filter(c=>c.proj===p.id&&c.eq===e&&c.sprint===n),tot=soma(cs),feito=soma(cs.filter(c=>c.col===3));
  const frac=Math.max(.1,Math.min(1,(dif(hoje,s.ini)+1)/(dif(s.fim,s.ini)+1)));
  return{cs,tot,feito,prev:Math.min(tot,Math.round(feito/frac))};
}

/* atualiza somas, fórmula e nomes das abas sem refazer a tela (refazer no blur engolia o clique seguinte) */
function refresco(o){
  const ps=partes(o),tp=areasOn(o).reduce((s,a)=>s+(+a.peso||0),0),l=critT==='codigo'&&critEq?o.codEq[critEq]||o.rubrica.codigo:o.rubrica[critT]||[],t=l.reduce((s,c)=>s+(+c.pts||0),0);
  const chipSet=(k,txt,ok)=>{const e=document.querySelector(`[data-soma=${k}]`);if(e){e.textContent=txt;e.className='chip '+(ok?'n0':'n3');}};
  chipSet('areas','pesos somam '+tp+'%',tp===100);chipSet('crit','soma '+um(t),t===100);
  const f=document.querySelector('.formula');if(f)f.innerHTML=formula(o).replace(/^<div[^>]*>|<\/div>$/g,'');
  const bs=document.querySelectorAll('.linha-abas button');if(bs.length===ps.length)bs.forEach((b,i)=>b.textContent=ps[i].nome);
  document.querySelectorAll('.ar [data-k=nome]').forEach((e,i)=>{if(o.areas[i])e.setAttribute('aria-label','Nome da área '+(i+1));});
}

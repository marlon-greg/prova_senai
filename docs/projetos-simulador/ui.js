let tt;const avisar=t=>{$('#toast').textContent=t;clearTimeout(tt);tt=setTimeout(()=>$('#toast').textContent='',2800);};
const vazio=t=>`<p class="s">${t}</p>`;
const estado=c=>{const a=analisar(c);return{cor:!a.conta?'n3':a.r.length?'n1':'n0',topicos:a.r};};
const urlDe=c=>'https://'+projetos.find(p=>p.id===c.proj).equipes.find(e=>e.n===c.eq).repo;
const lk=(t,u)=>`<button class="lk" data-a="link" data-v="${esc(u)}">${t} ↗</button>`;
const lCommit=c=>lk(`<code>${c.sha}</code>`,urlDe(c)+'/commit/'+c.sha),lIssue=c=>lk('issue #'+c.id,urlDe(c)+'/issues/'+c.id);
const linhaCommit=c=>{const e=estado(c);return `<div class="commit"><i class="ponto ${e.cor}"></i><div><span class="s">${br(c.data)} · ${c.autor}${c.co?' + '+c.co:''} · +${c.linhas} ${c.linhas===1?'linha':'linhas'}</span>${e.topicos.length?`<ul class="${e.cor}">${e.topicos.map(t=>`<li>${t}</li>`).join('')}</ul>`:''}</div>${lCommit(c)}</div>`};
const legCommits=()=>`<span class="legenda-c">${[['n0','conta'],['n1','conta, mas vale olhar'],['n3','não conta']].map(x=>`<span><i class="ponto ${x[0]}"></i>${x[1]}</span>`).join('')}</span>`;
const parecerHTML=x=>`<div class="parecer"><b>${x.de}</b> <span class="s">· ${br(x.data)} · ${x.para||'equipe toda'}${x.card?' · '+porId(x.card).titulo:''}</span><br>${esc(x.texto)}</div>`;

/* ---------- lista de projetos ---------- */
function telaLista(){
  const prof_=papel==='prof',l=projetos.filter(p=>prof_||equipeDe(p,aluno));
  return `<div class="linha entre"><h1>Projetos</h1>${prof_?'<button class="p" data-a="novo">+ Novo projeto</button>':''}</div><div style="height:16px"></div>
  ${!prof_&&!conectado[aluno]?`<div class="card linha entre"><span><b>Conecte seu GitHub</b><br><span class="s">É uma vez só. Sem isso seus commits não são reconhecidos.</span></span><button class="p" data-a="conectar">Conectar GitHub</button></div>`:''}
  ${l.map(p=>{const e=prof_?null:equipeDe(p,aluno),s=sprintAtual(p);return `<button class="card proj" data-a="abrir-proj" data-v="${p.id}"><span class="linha entre"><h2>${esc(p.nome)}</h2>${chip(p.tipo==='semestre'?'Semestre':'Pequeno')}</span><span class="s">${p.turma} · ${br(p.inicio)} a ${br(p.fim)} · sprint ${s.n} de ${p.sprints.length}${prof_?` · ${p.equipes.length} ${p.equipes.length>1?'equipes':'equipe'} · ${p.equipes.flatMap(q=>q.membros).filter(n=>nivel(p,n)>=2).length} para cobrar`:` · Equipe ${e.n}: ${esc(e.nome)}`}</span></button>`}).join('')||vazio('Você ainda não está em nenhum projeto.')}`;
}

/* ---------- novo projeto ---------- */
function proximo(){let d=hoje;while(wd(d)!==1)d=mais(d,1);return d;}
function padrao(tipo){const i=proximo();return{tipo,inicio:i,fim:mais(i,tipo==='semestre'?125:27),semSprint:tipo==='semestre'?3:1};}
function buscar(i,q){
  const box=$('#achados'+i),t=limpo(q.trim());
  if(!t){box.innerHTML='';return;}
  const l=TURMAS[novo.turma].filter(a=>limpo(completo(a)).includes(t)&&!novo.equipes[i].membros.includes(a)).slice(0,6);
  box.innerHTML=l.map(a=>{const em=novo.equipes.find(e=>e.membros.includes(a));return `<button data-a="membro" data-i="${i}" data-v="${a}"${em?' disabled':''}>${av(a)}<span>${completo(a)}</span>${em?`<span class="s">já está na equipe ${em.n}</span>`:''}</button>`}).join('')||'<p class="s">Nenhum aluno encontrado nesta turma.</p>';
}
function modalAlunos(i){
  const eqp=novo.equipes[i];
  modal(`<h2>Alunos da turma ${novo.turma}</h2><p class="s">Marque os integrantes da equipe ${eqp.n}.</p><div class="lista-al">${[...TURMAS[novo.turma]].sort((a,b)=>completo(a).localeCompare(completo(b),'pt')).map(a=>{const outra=novo.equipes.find(q=>q!==eqp&&q.membros.includes(a));return `<label><input type="checkbox" name="al" value="${a}"${eqp.membros.includes(a)?' checked':''}${outra?' disabled':''}><span>${completo(a)}</span>${outra?`<span class="s">equipe ${outra.n}</span>`:''}</label>`}).join('')}</div>
  <div class="linha entre" style="margin-top:12px"><button data-a="fechar">Cancelar</button><button class="p" data-a="confirmar-alunos" data-i="${i}">Confirmar</button></div>`);
}
function telaNovo(){
  const n=novo,qtd=n.auto&&n.inicio&&n.fim?agenda(n).length:0;
  const campo=(r,h)=>`<label><span class="s">${r}</span>${h}</label>`;
  if(eqNovo>=n.equipes.length)eqNovo=n.equipes.length-1;
  const e=n.equipes[eqNovo],i=eqNovo;
  let h;
  if(passo===1)h=`<div class="form">${campo('Nome',`<input data-n="nome" value="${esc(n.nome)}" placeholder="Ex.: Sistema integrador">`)}${campo('Tipo',`<select data-n="tipo">${op([['semestre','De semestre'],['pequeno','Pequeno']],n.tipo)}</select>`)}${campo('Turma',`<select data-n="turma">${op(Object.keys(TURMAS).map(t=>[t,t]),n.turma)}</select>`)}${campo('Início',`<input type="date" data-n="inicio" value="${n.inicio}">`)}${campo('Fim',`<input type="date" data-n="fim" value="${n.fim}">`)}${campo('Duração da sprint',`<select data-n="semSprint">${op([1,2,3,4].map(x=>[x,x+(x>1?' semanas':' semana')]),n.semSprint)}</select>`)}</div>`;
  else if(passo===2)h=`<h3>Dias da semana <span class="s">(pode marcar mais de um)</span></h3><div class="esc">${[1,2,3,4,5,6].map(d=>`<button class="mini ${n.dias.includes(d)?'on':''}" data-a="diasem" data-v="${d}" aria-pressed="${n.dias.includes(d)}">${SEM[d]}</button>`).join('')}</div>
  <h3>Frequência</h3><div class="esc">${Object.entries(FREQ).map(([k,t])=>`<button class="mini ${n.freq===k?'on':''}" data-a="freq" data-v="${k}">${t}</button>`).join('')}</div>
  <p><label><input type="checkbox" data-n="auto"${n.auto?' checked':''} style="min-height:0"> Criar as dailies automaticamente</label></p>
  <p class="s">${!n.auto?'Você criará uma a uma na aba Dailies.':`Serão ${qtd} dailies (${textoDias(n)}), de ${br(n.inicio)} a ${br(n.fim)}.`}</p>`;
  else if(passo===3)h=`<div class="linha">${abasDe('eqnovo',n.equipes.map((q,j)=>[j,'Equipe '+q.n]),i)}<button class="mini" data-a="mais-eq">+ Equipe</button>${n.equipes.length>1?'<button class="mini" data-a="menos-eq">Remover última</button>':''}</div>
  <div class="form">${campo('Nome da equipe',`<input data-e="${i}" data-k="nome" value="${esc(e.nome)}">`)}${campo('Repositório no GitHub',`<input data-e="${i}" data-k="repo" value="${esc(e.repo)}" placeholder="github.com/organizacao/repositorio">`)}${campo('Pasta da documentação',`<input data-e="${i}" data-k="docs" value="${esc(e.docs||'')}" placeholder="link do Google Drive">`)}</div>
  <p class="s" style="margin-top:12px">Integrantes</p><div class="linha" style="margin-bottom:8px">${e.membros.map(a=>`<span class="chip pessoa">${completo(a)}<button data-a="tirar" data-i="${i}" data-v="${a}" aria-label="Remover ${completo(a)}">✕</button></span>`).join('')||'<span class="s">Ninguém ainda.</span>'}</div>
  <div class="linha"><input type="search" data-busca="${i}" placeholder="🔍 Buscar aluno da turma ${n.turma}" autocomplete="off" style="flex:1;min-width:200px"><button data-a="lista-alunos" data-i="${i}">☰ Selecionar da lista</button></div><div class="achados" id="achados${i}"></div>`;
  else h=editor(n);
  return `<div class="linha entre"><h1>Novo projeto</h1><button data-a="cancelar">Cancelar</button></div>
  ${abasDe('passo',[[1,'1. Projeto'],[2,'2. Dailies'],[3,'3. Equipes'],[4,'4. Critérios']],passo,'linha-abas')}
  <div class="card">${h}</div><div class="linha entre">${passo>1?`<button data-a="passo" data-v="${passo-1}">‹ Voltar</button>`:'<span></span>'}${passo<4?`<button class="p" data-a="passo" data-v="${passo+1}">Avançar ›</button>`:'<button class="p" data-a="criar">Criar projeto</button>'}</div>`;
}
/* ---------- aluno ---------- */
function dailyAberta(p,e){return p.dailies.filter(d=>d.data<=hoje&&d.equipes.includes(e)).map(d=>d.data).sort().pop();}
function telaDaily(p){
  const e=equipeDe(p,aluno),data=dailyAberta(p,e.n),meus=meusCards(p,aluno).filter(c=>c.col<3),colegas=e.membros.filter(n=>n!==aluno);
  const avisos=alertas(p,aluno).filter(a=>a.al);
  const mu=mudancas.filter(m=>m.aluno===aluno&&porId(m.card).proj===p.id&&!m.motivo),aj=ajudas.filter(a=>a.proj===p.id&&a.quem===aluno&&a.ok===null);
  const pend=mu.map(m=>`<div class="reg">O prazo de <b>${porId(m.card).titulo}</b> mudou de ${br(m.de)} para ${br(m.para)}. Por quê?<div class="esc" style="margin-top:8px">${['Subestimei o tamanho','Dependia de colega','Faltei','Outro'].map(t=>`<button class="mini" data-a="just" data-i="${mudancas.indexOf(m)}" data-v="${t}">${t}</button>`).join('')}</div></div>`).join('')+aj.map(a=>`<div class="reg">${a.de} disse que você ajudou. <button class="mini" data-a="aj" data-i="${ajudas.indexOf(a)}" data-v="1">Confirmo</button> <button class="mini" data-a="aj" data-i="${ajudas.indexOf(a)}" data-v="">Não ajudei</button></div>`).join('');
  let h=(avisos.length?`<div class="card"><h2>Seus avisos</h2>${avisos.map(a=>`<div class="aviso-item n${a.niv||1}">${a.al}</div>`).join('')}</div>`:'')+(pend?`<div class="card"><h2>Falta responder</h2>${pend}</div>`:'');
  if(!data){const prox=p.dailies.map(d=>d.data).filter(d=>d>hoje).sort()[0];return h+`<div class="card"><h2>Nenhuma daily aberta</h2>${vazio(prox?'A próxima é em '+br(prox)+'.':'O professor ainda não criou a daily.')}</div>`;}
  const chave=p.id+aluno+data,feita=respostas.find(d=>d.proj===p.id&&d.aluno===aluno&&d.data===data);
  if(!rasc||rasc.chave!==chave)rasc=feita?{...feita,cards:[...feita.cards],chave}:{cards:[],dif:'',texto:'',ajuda:'',chave,data};
  const r=rasc;
  return h+`<div class="card"><div class="linha entre"><h2>Daily de ${br(data)}</h2>${feita?chip('Enviada ✓','n0'):chip('Pendente','n1')}</div>
  <h3>No que você vai trabalhar?</h3>${meus.map(c=>{const u=commits.filter(x=>x.card===c.id).pop();return `<div class="caixa ${r.cards.includes(c.id)?'on':''}"><button class="tarefa ${r.cards.includes(c.id)?'on':''}" data-a="dcard" data-v="${c.id}"><b>${c.titulo}</b><span class="s">${COLS[c.col]} · prazo ${br(c.prazo)}</span></button><div class="rodape">${lIssue(c)} ${u?lk('último commit, '+br(u.data),urlDe(u)+'/commit/'+u.sha):'<span class="s">nenhum commit ainda</span>'}</div></div>`}).join('')||vazio('Nenhum card aberto para você.')}
  <h3>Alguma dificuldade?</h3><div class="esc">${['Nenhuma','No código','Não entendi a tarefa','Esperando colega','Equipamento'].map((t,i)=>`<button data-a="dif" data-v="${i?t:''}" class="${r.dif===(i?t:'')?'on':''}">${t}</button>`).join('')}</div>
  <h3>Quer explicar? <span class="s">(opcional)</span></h3><textarea id="dtexto">${esc(r.texto)}</textarea>
  <h3>Alguém te ajudou?</h3><div class="esc">${['',...colegas].map(n=>`<button data-a="ajuda" data-v="${n}" class="${r.ajuda===n?'on':''}">${n||'Ninguém'}</button>`).join('')}</div>
  <p style="margin-top:22px"><button class="p" data-a="enviar" data-v="${data}">${feita?'Atualizar':'Enviar'} daily</button></p></div>`;
}
function telaPareceres(p){
  const e=equipeDe(p,aluno),l=pareceres.filter(x=>x.proj===p.id&&x.eq===e.n&&(!x.para||x.para===aluno)).reverse();
  return `<div class="card">${l.map(parecerHTML).join('')||vazio('Nenhum parecer ainda.')}</div>`;
}
/* ---------- documento ---------- */
function numerar(l){let a=1,b=0;return l.map((v,i)=>{if(i){if(v.novo){a++;b=0}else b++}return{...v,n:a+'.'+b,i}});}
function telaDoc(p,e,professor){
  const d=p.docs[e],membros=p.equipes.find(q=>q.n===e).membros,ST=['A corrigir','Corrigido, aguardando','Aprovado'],N=['n1','','n0'];
  return `<div class="card"><div class="linha entre"><span class="s">Documento da equipe no Google Docs</span><button data-a="abrir-doc">Abrir no Google Docs ↗</button></div>
  <div class="grade"><section><h3>Correções pedidas</h3>${d.itens.map((x,i)=>`<div class="reg linha entre"><div>${esc(x.t)}<div class="s">para ${x.resp} · pedido por ${x.por}</div></div><div class="linha">${chip(ST[x.st],N[x.st])}${!professor&&x.st===0&&x.resp===aluno?`<button class="mini" data-a="corrigi" data-i="${i}">Já corrigi</button>`:''}${professor&&x.st===1?`<button class="mini" data-a="aprovar" data-i="${i}">Aprovar</button><button class="mini" data-a="devolver" data-i="${i}">Devolver</button>`:''}</div></div>`).join('')||vazio('Nenhuma correção.')}
  ${professor?`<div class="linha" style="margin-top:12px"><input id="ct" placeholder="O que precisa corrigir?" style="flex:1;min-width:200px"><select id="cr">${op(membros.map(n=>[n,n]))}</select><button class="p" data-a="pedir">Pedir correção</button></div>`:''}
  </section><section><h3>Versões</h3>${numerar(d.versoes).reverse().map(v=>`<div class="reg linha entre"><div><b>${v.n}</b> · ${br(v.data)} · ${v.quem}<div class="s">${v.i?(v.novo?'Nova funcionalidade':'Ajuste'):'Versão inicial'}: ${esc(v.o)}</div></div>${professor&&v.i?`<button class="mini" data-a="tipo" data-i="${v.i}">Mudar para ${v.novo?'ajuste':'nova funcionalidade'}</button>`:''}</div>`).join('')||vazio('Nenhuma versão registrada.')}
  ${professor?'':`<div class="linha" style="margin-top:12px"><select id="vtipo"><option value="">Ajuste (1.0 → 1.1)</option><option value="1">Nova funcionalidade (1.1 → 2.0)</option></select><input id="vt" placeholder="O que mudou?" style="flex:1;min-width:180px"><button data-a="versao">Registrar versão</button></div>`}</section></div></div>`;
}

/* ---------- professor ---------- */
const legAlertas=()=>`<div class="legenda">${[[3,'Intervir','problemas acumulados'],[2,'Cobrar','prazo, parado ou prometeu e não fez'],[1,'Atenção','vale olhar']].map(x=>`<div>${chip(x[1],'n'+x[0])} <span class="s">${x[2]}</span></div>`).join('')}</div>`;
function telaResumo(p){
  const e=eqAtual(p),s=sprintAtual(p),r=resumoSprint(p,e.n,s.n),nomes=[...e.membros].sort((a,b)=>nivel(p,b)-nivel(p,a)),nr=relatos.filter(x=>x.proj===p.id&&x.eq===e.n).length;
  if(!e.membros.includes(verAluno))verAluno=nomes[0];
  let h=`<div class="nums"><div class="card"><b>${r.feito}/${r.tot}</b><span class="s">pontos na sprint ${s.n}</span></div><div class="card"><b>${r.prev}/${r.tot}</b><span class="s">previsão até ${br(s.fim)}</span></div><div class="card"><b>${e.membros.filter(n=>nivel(p,n)>=2).length}</b><span class="s">alunos para cobrar</span></div></div>
  <div class="linha entre">${abasDe('subres',[['alertas','Alertas'],['cards','Cards e commits'],...(p.areas.some(a=>a.on&&partesDe(a).some(x=>x.k==='desemp'))?[['desemp','Desempenho']]:[])],subRes)}<span class="linha">${e.repo?lk('Quadro no GitHub','https://'+e.repo+'/projects'):''}<button class="mini" data-a="ver-relatos">🔒 Relatos (${nr})</button></span></div><div class="card">`;
  if(subRes==='desemp'&&!p.areas.some(a=>a.on&&a.id==='desemp'))subRes='alertas';
  if(subRes==='alertas')h+=`${legAlertas()}${nomes.map(n=>{const a=alertas(p,n).filter(x=>x.niv&&x.t!=='Vários problemas acumulados'),niv=nivel(p,n),ab=aberto===n;return `<div class="aluno"><button data-a="abrir" data-v="${n}" class="la" aria-expanded="${ab}">${av(n)}<span><b>${completo(n)}</b><br><span class="s">${a[0]?a[0].t:'sem pendências'}</span></span>${chip(NIV[niv]+(a.length>1?' · '+a.length:''),'n'+niv)}<span class="s">${a.length?(ab?'▲':'▼'):''}</span></button>${ab&&a.length?`<div class="det">${detalhes(p,n,a)}</div>`:''}</div>`}).join('')}`;
  else if(subRes==='cards'){const cm=meusCommits(p,verAluno),soltos=cm.filter(c=>!c.card),meus=meusCards(p,verAluno);
    h+=`<div class="linha"><b>Aluno:</b><select id="veral">${op(e.membros.map(n=>[n,completo(n)]),verAluno)}</select>${legCommits()}</div>${meus.map(c=>{const l=commits.filter(x=>x.card===c.id);return `<div class="reg"><div class="linha entre"><span><b>${c.titulo}</b> <span class="s">· ${c.prio||'P2'} · prazo ${br(c.prazo)}</span></span><span class="linha">${chip(COLS[c.col],c.col===3?'n0':'')}${lIssue(c)}</span></div>${l.length?`<details><summary class="s">${l.length} ${l.length>1?'commits':'commit'}</summary>${l.map(linhaCommit).join('')}</details>`:'<div class="s">nenhum commit</div>'}</div>`}).join('')||vazio('Sem cards.')}${soltos.length?`<details><summary class="s">${soltos.length} sem card</summary>${soltos.map(linhaCommit).join('')}</details>`:''}`;}
  else h+=`<p class="s">Desempenho sugerido pelo sistema, de 0 a 100. Só vale depois que você aceitar em Notas.</p>${nomes.map(n=>`<div class="reg linha entre"><div class="linha">${av(n)}<b>${completo(n)}</b></div><div class="linha"><span>${um(desempSugerido(p,n))} / 100</span><button class="mini" data-a="ir-nota" data-v="${n}">Avaliar</button></div></div>`).join('')}`;
  return h+'</div>';
}
const equipesVistas=p=>[eqAtual(p)];
function telaDailies(p){
  const vistas=equipesVistas(p),uma=vistas.length===1,membros=vistas.flatMap(q=>q.membros),nums=vistas.map(q=>q.n);
  if(!dia)dia=p.dailies.map(x=>x.data).filter(d=>d<=hoje).sort().pop()||hoje;
  if(!mes)mes=dia.slice(0,7);
  const [ano,m]=mes.split('-').map(Number),prim=new Date(Date.UTC(ano,m-1,1)).getUTCDay(),nd=new Date(Date.UTC(ano,m,0)).getUTCDate();
  const tem=d=>p.dailies.some(x=>x.data===d&&x.equipes.some(n=>nums.includes(n))),resps=d=>respostas.filter(x=>x.proj===p.id&&x.data===d&&membros.includes(x.aluno));
  let cel=Array(prim).fill('<span></span>');
  for(let i=1;i<=nd;i++){const d=`${mes}-${String(i).padStart(2,'0')}`,cls=!tem(d)?'':resps(d).length?'tem':d<=hoje?'falta':'aula';cel.push(`<button class="${cls} ${d===dia?'sel':''}" data-a="dia" data-v="${d}">${i}</button>`);}
  let sug=agenda(p,hoje).find(d=>!tem(d));if(!sug){sug=hoje;while(tem(sug)&&sug<p.fim)sug=mais(sug,1);}
  const doDia=pareceres.filter(x=>x.proj===p.id&&nums.includes(x.eq)&&x.data===dia);
  const linha=n=>{const d=resps(dia).find(x=>x.aluno===n);return `<div class="reg"><div class="linha entre"><div class="linha">${av(n)}<b>${completo(n)}</b></div>${d?(d.dif?chip(d.dif,'n1'):''):chip('Não preencheu','n2')}</div>${d?`<p><span class="s">Vai fazer:</span> ${d.cards.map(i=>porId(i).titulo).join(', ')||'nada marcado'}</p>${d.texto?`<p>“${esc(d.texto)}”</p>`:''}${d.ajuda?`<p class="s">Ajuda de ${d.ajuda}</p>`:''}`:''}${doDia.filter(x=>x.para===n).map(parecerHTML).join('')}</div>`};
  const grupo=q=>{const on=p.dailies.some(x=>x.data===dia&&x.equipes.includes(q.n));return `${uma?'':`<h3 class="eqh">Equipe ${q.n} · ${esc(q.nome)}</h3>`}${!on?vazio('Sem daily para esta equipe nesta data.'):dia>hoje?vazio('Programada. Os alunos respondem no dia.'):q.membros.map(linha).join('')}${doDia.filter(x=>x.eq===q.n&&!x.para).map(parecerHTML).join('')}`};
  const destinos=vistas.flatMap(q=>[[q.n+':','Equipe '+q.n+' toda'],...q.membros.map(n=>[q.n+':'+n,'Só '+completo(n)+' (equipe '+q.n+')'])]);
  
  return `<div class="card"><h2>Criar daily</h2><div class="linha" style="margin-top:10px"><input type="date" id="nd" value="${sug}" min="${p.inicio}" max="${p.fim}"><select id="ndeq">${op([['','Todas as equipes'],...p.equipes.map(q=>[q.n,'Só equipe '+q.n])])}</select><button class="p" data-a="criar-daily">Criar</button><button data-a="gerar">Gerar todas até ${br(p.fim)}</button></div></div>
  <div class="duas"><div class="card"><div class="linha entre"><button class="mini" data-a="mes" data-v="-1" aria-label="Mês anterior">‹</button><h2>${MESES[m-1]} ${ano}</h2><button class="mini" data-a="mes" data-v="1" aria-label="Próximo mês">›</button></div>
  <div class="cal" style="margin-top:12px">${['D','S','T','Q','Q','S','S'].map(x=>`<span class="s">${x}</span>`).join('')}${cel.join('')}</div><p class="s">Verde: respondida · âmbar: sem resposta · cinza: programada</p></div>
  <div><div class="card"><div class="linha entre"><h2>Daily de ${br(dia)}</h2>${tem(dia)&&!resps(dia).length?`<button class="mini" data-a="apagar-daily">Apagar${uma&&p.equipes.length>1?' desta equipe':''}</button>`:''}</div>
  ${!tem(dia)?vazio('Não há daily nesta data.'):vistas.map(grupo).join('')}</div>
  <div class="card"><h2>Novo parecer</h2><div class="linha" style="margin:10px 0"><select id="ppara">${op(destinos)}</select><select id="pcard">${op([['','Sem card'],...cards.filter(c=>c.proj===p.id&&nums.includes(c.eq)).map(c=>[c.id,c.titulo+' (equipe '+c.eq+')'])])}</select></div>
  <textarea id="ptexto" placeholder="Escreva o parecer"></textarea><div class="linha entre" style="margin-top:8px"><label class="s"><input type="checkbox" id="pissue" style="min-height:0"> publicar também na issue (fica público)</label><button class="p" data-a="parecer">Enviar parecer</button></div></div></div></div>`;
}
function telaSprints(p){
  const e=eqAtual(p),atual=sprintAtual(p).n;
  return p.sprints.slice(0,atual+1).map(s=>{
    const r=resumoSprint(p,e.n,s.n),f=fechos.find(x=>x.proj===p.id&&x.eq===e.n&&x.n===s.n);
    let corpo;
    if(f)corpo=`<p><b>Review:</b> entregaram ${f.feito} de ${f.tot} pontos. ${esc(f.review)}</p><p class="s">Foi bem: ${esc(f.bem||'–')}<br>Melhorar: ${esc(f.melhor||'–')}<br>Próxima ação: ${esc(f.acao||'–')}</p>`;
    else corpo=r.cs.map(c=>`<div class="linha entre reg"><span>${c.titulo} <span class="s">· ${c.dono}</span></span>${chip(c.col===3?'Entregue':COLS[c.col],c.col===3?'n0':'')}</div>`).join('')||vazio('A equipe ainda não escolheu cards (no GitHub, campo Sprint).');
    return `<div class="card"><div class="linha entre"><h2>Sprint ${s.n} <span class="s">${br(s.ini)} a ${br(s.fim)}</span></h2>${f?chip('Fechada','n0'):chip(s.n===atual?'Em andamento':s.n>atual?'Próxima':'Aberta')}</div>${corpo}
    ${!f&&s.n<=atual?`<h3>Fechar sprint</h3><textarea id="rv${s.n}" placeholder="Review: o que foi apresentado"></textarea><div class="form" style="margin-top:8px"><input id="bm${s.n}" placeholder="Foi bem"><input id="ml${s.n}" placeholder="Melhorar"><input id="ac${s.n}" placeholder="Próxima ação"></div><p><button class="p" data-a="fechar-sprint" data-v="${s.n}">Fechar sprint ${s.n}</button></p>`:''}</div>`;
  }).join('');
}
function textoRelatorio(p){
  const e=eqAtual(p),alvos=relAlvo==='equipe'||!e.membros.includes(relAlvo)?e.membros:[relAlvo];
  let t=`RELATÓRIO · ${p.nome} · ${p.turma}\nEquipe ${e.n}: ${e.nome} · emitido em ${br(hoje)}\n`;
  
  alvos.forEach(n=>{const cs=meusCards(p,n),cm=meusCommits(p,n),val=cm.filter(c=>analisar(c).conta).length;
    t+=`\n${n}\n  ${notasAreas(p,n).map(x=>x[0]+': '+(x[1]===null?'–':um(x[1]))).join(' · ')} · Final: ${final(p,n)===null?'–':um(final(p,n))}\n  Cards entregues: ${cs.filter(c=>c.col===3).length} de ${cs.length}\n  Commits válidos: ${val} · sem conteúdo: ${cm.length-val}\n  Dailies respondidas: ${respostas.filter(d=>d.proj===p.id&&d.aluno===n).length}\n  Pendências: ${alertas(p,n).filter(a=>a.niv).map(a=>a.t).join('; ')||'nenhuma'}\n`;});
  return t;
}
function telaRelatorio(p){
  const e=eqAtual(p);
  return `<div class="card"><div class="linha entre"><select id="ralvo">${op([['equipe','Equipe inteira'],...e.membros.map(n=>[n,n])],relAlvo)}</select><button class="p" data-a="copiar">Copiar relatório</button></div><pre id="rtxt">${esc(textoRelatorio(p))}</pre></div>`;
}
let subCfg='geral';
function telaConfig(p){
  return `${abasDe('subcfg',[['geral','Geral'],['crit','Critérios']],subCfg)}${subCfg==='crit'?`<div class="card">${editor(p)}</div>`:''}<div${subCfg==='crit'?' hidden':''}><div class="card"><p>${chaveNota(p)}</p><p><label><input type="checkbox" data-auto${p.auto?' checked':''} style="min-height:0"> Criar dailies automaticamente (${textoDias(p)})</label></p></div>
  <div class="card"><h2>Equipe ${eqAtual(p).n} · ${esc(eqAtual(p).nome)}</h2><p class="s">${eqAtual(p).membros.map(n=>completo(n)+(conectado[n]?'':' (sem GitHub)')).join(', ')}<br>${esc(eqAtual(p).repo||'sem repositório')}</p></div></div>`;
}

/* ---------- GitHub imitado ---------- */
function telaGit(){
  const meus=projetos.filter(p=>equipeDe(p,aluno));
  if(!meus.length)return '<div class="gh">Este aluno não está em nenhum projeto.</div>';
  const p=meus.find(x=>x.id===pid)||meus[0];pid=p.id;const e=equipeDe(p,aluno);
  const cs=cards.filter(c=>c.proj===p.id&&c.eq===e.n);
  return `<div class="gh"><h2>Quadro da equipe ${e.n}</h2><p class="s">Imitação do GitHub, só para testar. Você age como ${aluno}.</p>
  <div class="linha">${meus.length>1?`<select class="mini" id="gproj">${op(meus.map(x=>[x.id,x.nome]),p.id)}</select>`:''}<b class="s">Próximo commit:</b><select class="mini" id="gtipo">${op(Object.entries(TIPOS).map(([k,v])=>[k,v[0]]))}</select></div>
  <div class="linha" style="margin:8px 0"><label><input type="checkbox" id="citar" checked style="min-height:0"> citar o nº da issue</label><label><input type="checkbox" id="casa" style="min-height:0"> fora da aula</label><span>junto com</span><select class="mini" id="co">${op([['','ninguém'],...e.membros.filter(n=>n!==aluno).map(n=>[n,n])])}</select></div>
  <div class="linha" style="margin-bottom:8px"><input id="ntit" placeholder="Nova issue: título" style="min-width:220px"><select class="mini" id="ntam">${op([['P','P'],['M','M'],['G','G']],'M')}</select><button class="mini" data-a="nova-issue">+ Criar issue para mim</button></div>
  <div class="k">${COLS.map((t,i)=>`<div class="col"><b>${t}</b>${cs.filter(c=>c.col===i).map(c=>`<div class="kc"><b>${c.titulo}</b><div class="s">#${c.id} · ${c.dono} · ${c.tam}</div><span class="s">Prioridade (pesa na nota)</span><select class="mini" data-prio="${c.id}" aria-label="Prioridade">${op([['P0','P0 · essencial'],['P1','P1 · importante'],['P2','P2 · se der']],c.prio||'P2')}</select>
  <select class="mini" data-col="${c.id}">${op(COLS.map((x,j)=>[j,x]),c.col)}</select><select class="mini" data-sprint="${c.id}">${op(p.sprints.map(s=>[s.n,'sprint '+s.n]),c.sprint)}</select><input type="date" data-prazo="${c.id}" value="${c.prazo}"><button class="mini" data-a="commit" data-v="${c.id}">⬆ commit e push</button>
  ${commits.filter(x=>x.card===c.id).slice(-3).map(x=>`<div class="s"><code>${x.sha}</code> ${x.autor} · +${x.linhas}</div>`).join('')}${pareceres.filter(x=>x.card===c.id&&x.issue).map(x=>`<div class="s">💬 ${x.de}: ${esc(x.texto)}</div>`).join('')}</div>`).join('')}</div>`).join('')}</div></div>`;
}

function modal(h){$('#modal').innerHTML=h?`<div class="modal"><div class="card">${h}</div></div>`:'';}
/* usa a largura disponível: listas viram colunas em tela grande e empilham em tela pequena */
function envolver(nos,cls){const g=document.createElement('div');g.className=cls;nos[0].before(g);g.append(...nos);return g;}
function arrumar(){
  const m=$('#m');
  const duas=m.querySelector('.duas');
  if(duas){const criar=duas.previousElementSibling,[cal,dir]=duas.children;envolver([cal],'coluna').append(criar);dir.className='coluna';return;}
  const cartoes=[...m.children].filter(x=>x.classList.contains('card'));
  if(papel==='aluno'&&tela==='daily'&&cartoes.length>1){const g=envolver(cartoes,'lado'),principal=cartoes.pop(),a=document.createElement('div');a.className='coluna';a.append(...cartoes);g.replaceChildren(principal,a);}
}
/* alertas de um aluno agrupados por assunto: cada tarefa, depois commits, daily e o resto */
function detalhes(p,n,lista){
  const grupos=new Map(),ordem=t=>t.startsWith('card:')?0:t==='Commits'?1:2;
  lista.forEach(x=>{
    const m=x.t.match(/“(.+?)”/);let chave,txt=x.t,tipo;
    if(m){chave='card:'+m[1];
      const d=x.t.match(/^Disse em (\S+) que faria/);
      if(d){tipo='Sem entrega';txt='Disse na daily de '+d[1]+' que faria e não há commit válido';}
      else{txt=x.t.replace(m[0],'').trim();tipo=/venc/.test(txt)?'Prazo':/adiado|prazo/.test(txt)?'Prazo':'Parado';txt=txt[0].toUpperCase()+txt.slice(1);}
    }else if(/commit|código/i.test(x.t)){chave='Commits';tipo='Commit';}
    else if(/daily/i.test(x.t)){chave='Daily';tipo='Daily';}
    else{chave='Outros';tipo=/GitHub/.test(x.t)?'Cadastro':'Prazo';}
    if(!grupos.has(chave))grupos.set(chave,[]);grupos.get(chave).push({tipo,txt,niv:x.niv});
  });
  return [...grupos].sort((a,b)=>ordem(a[0])-ordem(b[0])).map(([chave,itens])=>{
    const c=chave.startsWith('card:')&&meusCards(p,n).find(c=>c.titulo===chave.slice(5));
    const titulo=chave.startsWith('card:')?chave.slice(5):chave;
    const acao=c?lIssue(c):chave==='Commits'?`<button class="mini" data-a="ver-commits" data-v="${n}">Ver commits</button>`:'';
    return `<section class="assunto"><header><b>${titulo}</b>${acao}</header>${itens.map(i=>`<div class="item">${chip(i.tipo,'n'+i.niv)}<span>${i.txt}</span></div>`).join('')}</section>`;
  }).join('');
}
function desenhar(){
  const p=proj(),abas={aluno:[['daily','Daily'],['pareceres','Pareceres'],['doc','Documento'],['notas',p&&p.mostraNota?'Notas':'Critérios']],prof:[['resumo','Resumo'],['dailies','Dailies'],['sprints','Sprints'],['grupo','Notas'],['doc','Documento'],['relatorio','Relatório'],['config','Configurar']]};
  if(papel!=='git'&&p&&!abas[papel].some(x=>x[0]===tela))tela=abas[papel][0][0];
  $('#menu').innerHTML=`<div class="logo">${papel==='git'?'GitHub (imitação)':'SENAI · Somativa'}</div>`+(papel==='git'?'':`<button data-a="lista" class="on">Projetos</button>`);
  $('#papel').value=papel;
  $('#quem').innerHTML=papel==='prof'?op(PROFS.map(x=>[x,x]),prof):op(TURMA.map(n=>[n,n]),aluno);
  let h;
  if(papel==='git')h=telaGit();
  else if(novo&&papel==='prof')h=telaNovo();
  else if(!p||(papel==='aluno'&&!equipeDe(p,aluno))){pid=null;h=telaLista();}
  else{
    const e=papel==='aluno'?equipeDe(p,aluno):eqAtual(p);
    h=`<button class="mini" data-a="lista">‹ Projetos</button><div class="linha entre" style="margin-top:10px"><div><h1>${esc(p.nome)}</h1><span class="s">${papel==='aluno'?`Equipe ${e.n} · ${esc(e.nome)} · ${e.membros.join(', ')}`:`${p.turma} · ${br(p.inicio)} a ${br(p.fim)}`}</span></div>${papel==='aluno'?`<div class="linha"><button data-a="ver-git">Abrir GitHub ↗</button><button data-a="relato">🔒 Relatos</button></div>`:''}</div>
    ${papel==='prof'?`<div class="sub equipes">${p.equipes.map(q=>{const c=q.membros.filter(n=>nivel(p,n)>=2).length;return `<button data-a="eq" data-v="${q.n}" class="${q.n===e.n?'on':''}"><b>Equipe ${q.n} · ${esc(q.nome)}</b><small>${q.membros.length} ${q.membros.length>1?'alunos':'aluno'} · ${c?c+' para cobrar':'em dia'}</small></button>`}).join('')}</div>`:''}
    <div class="${papel==='prof'?'pilulas':'sub secoes'}">${abas[papel].map(([v,t])=>`<button data-a="tela" data-v="${v}" class="${tela===v?'on':''}">${t}</button>`).join('')}</div>`;
    if(papel==='aluno')h+=tela==='daily'?telaDaily(p):tela==='doc'?telaDoc(p,e.n,false):tela==='notas'?telaNotas(p):telaPareceres(p);
    else h+={resumo:telaResumo,dailies:telaDailies,sprints:telaSprints,grupo:telaGrupo,doc:x=>telaDoc(x,e.n,true),relatorio:telaRelatorio,config:telaConfig}[tela](p);
  }
  $('#m').innerHTML=h;arrumar();
  $('#hoje').textContent='Hoje: '+br(hoje)+'/'+hoje.slice(0,4);
}

const guardar=()=>{if(rasc&&$('#dtexto'))rasc.texto=$('#dtexto').value;};
document.addEventListener('click',ev=>{
  const b=ev.target.closest('button[data-a]');if(!b)return;
  const{a,v,i}=b.dataset;guardar();
  const val=s=>$(s).value.trim(),p=proj();
  const e=p&&(papel==='aluno'?equipeDe(p,aluno):eqAtual(p));
  const reset=()=>{aberto='';dia=null;mes=null;rasc=null;};
  switch(a){
    case'avancar':hoje=mais(hoje,7);dia=null;mes=null;rasc=null;avisar('Passou uma semana.');break;
    case'lista':pid=null;novo=null;reset();break;
    case'abrir-proj':pid=+v;eq=1;tela='';reset();break;
    case'novo':novo={nome:'',turma:'DETS-I-2A',codEq:{},areas:areasPadrao(),usaReqs:true,rubrica:rubricaDe(['Cadastro','Login e permissões']),dias:[1],freq:'semanal',auto:true,...padrao('semestre'),equipes:[{n:1,nome:'',repo:'',membros:[]}]};passo=1;eqNovo=0;critT='codigo';critEq=0;break;
    case'cancelar':novo=null;break;
    case'membro':novo.equipes[i].membros.push(v);desenhar();$(`[data-busca="${i}"]`).focus();return;
    case'lista-alunos':modalAlunos(i);return;
    case'confirmar-alunos':novo.equipes[i].membros=[...document.querySelectorAll('[name=al]:checked')].map(x=>x.value);modal('');break;
    case'tirar':novo.equipes[i].membros=novo.equipes[i].membros.filter(x=>x!==v);break;
    case'diasem':{const d=+v,j=novo.dias.indexOf(d);if(j<0)novo.dias.push(d);else if(novo.dias.length>1)novo.dias.splice(j,1);else return avisar('Marque pelo menos um dia.');novo.dias.sort();break;}
    case'freq':novo.freq=v;break;
    case'mais-eq':novo.equipes.push({n:novo.equipes.length+1,nome:'',repo:'',membros:[]});eqNovo=novo.equipes.length-1;break;
    case'menos-eq':delete novo.codEq[novo.equipes.pop().n];break;
    case'criar':{
      if(!novo.nome.trim())return avisar('Dê um nome ao projeto.');
      if(!novo.inicio||!novo.fim||novo.fim<=novo.inicio)return avisar('O fim precisa ser depois do início.');
      const cem=l=>l.reduce((s,c)=>s+(+c.pts||0),0)===100;garantir(novo);
      if(!areasOn(novo).length){passo=4;desenhar();return avisar('Ligue pelo menos uma área da nota.');}
      if(novo.areas.some(a=>!a.nome.trim())){passo=4;desenhar();return avisar('Toda área precisa de um nome.');}
      if(![...partes(novo).map(x=>novo.rubrica[x.k]),...(areasOn(novo).some(a=>a.id==='codigo')?Object.values(novo.codEq):[])].every(cem)){passo=4;desenhar();return avisar('Os critérios de cada área precisam somar 100.');}
      if(areasOn(novo).reduce((s,a)=>s+(+a.peso||0),0)!==100){passo=4;desenhar();return avisar('Os pesos das áreas ligadas precisam somar 100%.');}
      if(novo.equipes.some(q=>!q.membros.length))return avisar('Toda equipe precisa de integrantes.');
      novo.equipes.forEach(q=>q.nome=q.nome.trim()||'Equipe '+q.n);
      const np=montar(novo);novo=null;pid=np.id;eq=1;tela='resumo';reset();avisar('Projeto criado.');break;}
    case'conectar':conectado[aluno]=true;avisar('GitHub conectado.');break;
    case'tela':tela=v;break;
    case'link':modal(`<h2>Link para o GitHub</h2><p class="s">No sistema real abriria em outra aba:</p><pre>${esc(v)}</pre><p><button data-a="fechar">Fechar</button></p>`);return;
    case'ir-nota':avaliar=v;tela='grupo';break;
    case'avaliar':avaliar=v;break;
    case'avaliado':{const k=b.dataset.area+'|'+b.dataset.alvo;p.avaliado[k]=!p.avaliado[k];break;}
    case'descontar':{const{area,alvo}=b.dataset,c=crits(p,area,alvo)[i];modal(`<h2>Desconto em “${esc(c.nome)}”</h2><p class="s">Vale ${c.pts} pontos.</p><h3>Gravidade</h3><select id="dgrav" data-max="${c.pts}" style="width:100%">${op(Object.entries(GRAV).map(([k,g])=>[k,g[0]+': '+g[1]]),'media')}</select><h3>Pontos a tirar <span class="s">(sugerido, pode mudar)</span></h3><input id="dpts" type="number" step="0.1" min="0" max="${c.pts}" value="${Math.round(c.pts*GRAV.media[2]*10)/10}" style="width:100%"><h3>Motivo <span class="s">(o aluno vai ler)</span></h3><textarea id="dmot"></textarea><div class="linha entre" style="margin-top:12px"><button data-a="fechar">Cancelar</button><button class="p" data-a="salvar-desc" data-area="${area}" data-i="${i}" data-alvo="${alvo}">Descontar</button></div>`);return;}
    case'salvar-desc':{const{area,alvo}=b.dataset,pts=Math.min(+$('#dpts').value,crits(p,area,alvo)[i].pts);if(!(pts>0))return avisar('Informe quantos pontos.');if(!val('#dmot'))return avisar('Escreva o motivo.');p.desc.push({id:Date.now()+p.desc.length,area,crit:+i,alvo,grav:$('#dgrav').value,pts,motivo:val('#dmot'),prof});p.avaliado[area+'|'+alvo]=p.avaliado[area+'|'+alvo]||false;modal('');break;}
    case'aceitar':{const{area,alvo}=b.dataset,s=sugestoes(p,area,alvo).find(x=>x.i===+i);if(s)p.desc.push({id:Date.now()+p.desc.length,area,crit:+i,alvo,grav:s.grav,pts:s.pts,motivo:s.motivo,prof});break;}
    case'ignorar':p.ignoradas.add(b.dataset.area+'|'+i+'|'+b.dataset.alvo);break;
    case'tirar-desc':p.desc=p.desc.filter(d=>d.id!==+v);break;
    case'add-crit':listaEdit(novo||p,critT).push(K('Novo critério',0));break;
    case'del-crit':{const o=novo||p;listaEdit(o,critT).splice(i,1);if(!novo){o.desc=o.desc.filter(d=>!(d.area===critT&&d.crit===+i));o.desc.forEach(d=>{if(d.area===critT&&d.crit>+i)d.crit--;});o.ignoradas.clear();}break;}
    case'repartir':{const l=listaEdit(novo||p,critT),base=Math.floor(100/l.length);l.forEach((c,j)=>c.pts=j?base:100-base*(l.length-1));break;}
    case'add-area':{const o=novo||p;o.areas.push({id:'a'+Date.now().toString(36),nome:'Nova área',peso:0,on:true,esc:'grupo'});{const on=areasOn(o);on.forEach((x,j)=>x.peso=Math.floor(100/on.length)+(j<100%on.length?1:0));}garantir(o);break;}
    case'del-area':{const o=novo||p,a=o.areas[+i];partesDe(a).forEach(x=>{delete o.rubrica[x.k];if(o.desc)o.desc=o.desc.filter(d=>d.area!==x.k);});o.areas.splice(+i,1);normalizar(o);break;}
    case'igualar':{const o=novo||p,on=areasOn(o);on.forEach(a=>a.peso=0);on.forEach((a,j)=>a.peso=Math.floor(100/on.length)+(j<100%on.length?1:0));break;}
    case'passo':passo=+v;break;
    case'eqnovo':eqNovo=+v;break;
    case'subres':subRes=v;break;
    case'ver-commits':verAluno=v;subRes='cards';break;
    case'subnota':subNota=v;break;
    case'subcfg':subCfg=v;break;
    case'area':areaT=v;break;
    case'crit-aba':critT=v;break;
    case'ver-grav':modal(`<h2>Gravidade de um problema</h2>${legenda()}<p><button data-a="fechar">Fechar</button></p>`);return;
    case'sugeridas':{const o=novo||p,l=critEq&&o.codEq[critEq]||o.rubrica.codigo;mod={tipo:'web',itens:itensTipo('web',funcsDe(l))};modalSugeridas();return;}
    case'add-outra':if(!val('#outra'))return avisar('Escreva o nome.');mod.itens.push({nome:val('#outra'),on:true});modalSugeridas();return;
    case'importar':{const o=novo||p,q=o.equipes.find(x=>x.n===(critEq||1));mod={link:q&&q.docs||'',itens:[]};modalImportar();return;}
    case'buscar-reqs':mod.link=val('#linkdoc');if(!mod.link)return avisar('Cole o link do documento.');mod.itens=REQS[critEq===2?2:1].map(nome=>({nome,on:true}));modalImportar();return;
    case'colar':{const l=val('#reqs').split('\n').map(x=>x.replace(/^\s*(RF\s*-?\s*\d+|\d+[.)]|[-•*])\s*[:.-]?\s*/i,'').trim()).filter(Boolean);if(!l.length)return avisar('Cole pelo menos um requisito.');mod.itens=l.map(nome=>({nome,on:true}));modalImportar();return;}
    case'usar-itens':{const l=mod.itens.filter(x=>x.on).map(x=>x.nome);if(!l.length)return avisar('Marque pelo menos um.');aplicarFuncs(l);modal('');avisar(l.length+' critérios de código.');break;}
    case'eq':eq=+v;reset();break;
    case'filtro':filtroD=+v;break;
    case'ver-git':papel='git';break;
    case'abrir-doc':avisar('No sistema real, abriria o documento da equipe.');break;
    case'relato':modal(`<h2>Relato privado</h2><p class="s">Só os professores veem. Não muda a nota sozinho.</p><select id="rsobre">${op([['','Não citar colega'],...e.membros.filter(n=>n!==aluno).map(n=>[n,'Sobre '+n])])}</select><textarea id="rtexto" placeholder="O que está acontecendo?"></textarea><div class="linha entre" style="margin-top:12px"><button data-a="fechar">Cancelar</button><button class="p" data-a="relatar">Enviar</button></div>`);return;
    case'ver-relatos':modal(`<h2>Relatos da equipe ${e.n}</h2>${relatos.filter(x=>x.proj===p.id&&x.eq===e.n).map(x=>`<div class="reg"><b>${x.de}</b>${x.sobre?' sobre '+x.sobre:''} <span class="s">· ${br(x.data)}</span><p>${esc(x.texto)}</p></div>`).join('')||vazio('Nenhum relato.')}<p><button data-a="fechar">Fechar</button></p>`);return;
    case'fechar':modal('');return;
    case'relatar':if(!val('#rtexto'))return avisar('Escreva o relato.');relatos.push({proj:p.id,eq:e.n,de:aluno,sobre:$('#rsobre').value,texto:val('#rtexto'),data:hoje});modal('');avisar('Relato enviado.');break;
    case'dcard':{const l=rasc.cards,j=l.indexOf(+v);j<0?l.push(+v):l.splice(j,1);break;}
    case'dif':rasc.dif=v;break;
    case'ajuda':rasc.ajuda=v;break;
    case'enviar':{const j=respostas.findIndex(d=>d.proj===p.id&&d.aluno===aluno&&d.data===v);if(j>=0)respostas.splice(j,1);
      respostas.push({proj:p.id,aluno,data:v,cards:[...rasc.cards],dif:rasc.dif,texto:rasc.texto.trim(),ajuda:rasc.ajuda});
      if(rasc.ajuda&&!ajudas.some(x=>x.proj===p.id&&x.de===aluno&&x.quem===rasc.ajuda&&x.data===v))ajudas.push({proj:p.id,de:aluno,quem:rasc.ajuda,data:v,ok:null});
      avisar('Daily enviada.');break;}
    case'just':mudancas[i].motivo=v;avisar('Justificativa enviada.');break;
    case'aj':ajudas[i].ok=!!v;break;
    case'abrir':aberto=aberto===v?'':v;break;
    case'dia':dia=v;break;
    case'mes':{const[y,m]=mes.split('-').map(Number);mes=iso(Date.UTC(y,m-1+Number(v),1)).slice(0,7);break;}
    case'criar-daily':{const d=$('#nd').value;if(!d)return avisar('Escolha a data.');if(d<p.inicio||d>p.fim)return avisar('A data está fora do período do projeto.');const q=$('#ndeq').value?[+$('#ndeq').value]:p.equipes.map(x=>x.n),ex=p.dailies.find(x=>x.data===d);ex?ex.equipes=[...new Set([...ex.equipes,...q])]:p.dailies.push({data:d,equipes:q});dia=d;mes=d.slice(0,7);avisar('Daily criada.');break;}
    case'gerar':{const l=agenda(p,hoje).filter(d=>!p.dailies.some(x=>x.data===d));if(!l.length)return avisar('Já estavam todas criadas.');
      modal(`<h2>Gerar ${l.length} ${l.length>1?'dailies':'daily'}?</h2><p>De ${br(l[0])} a ${br(l[l.length-1])} (${textoDias(p)}), para todas as equipes.</p><div class="linha entre" style="margin-top:12px"><button data-a="fechar">Cancelar</button><button class="p" data-a="confirmar-gerar">Gerar</button></div>`);return;}
    case'confirmar-gerar':{const l=agenda(p,hoje).filter(d=>!p.dailies.some(x=>x.data===d));l.forEach(d=>p.dailies.push({data:d,equipes:p.equipes.map(x=>x.n)}));modal('');avisar(l.length+' dailies criadas.');break;}
    case'apagar-daily':{const x=p.dailies.find(d=>d.data===dia);const tirar=equipesVistas(p).map(q=>q.n);x.equipes=x.equipes.filter(n=>!tirar.includes(n));if(!x.equipes.length)p.dailies.splice(p.dailies.indexOf(x),1);break;}
    case'parecer':if(!val('#ptexto'))return avisar('Escreva o parecer.');{const[pe,pn]=$('#ppara').value.split(':');pareceres.push({proj:p.id,eq:+pe,de:prof,para:pn,card:+$('#pcard').value||0,texto:val('#ptexto'),data:dia,issue:$('#pissue').checked});}avisar('Parecer enviado.');break;
    case'fechar-sprint':{const n=+v,r=resumoSprint(p,e.n,n);if(!val('#rv'+n))return avisar('Escreva o que foi apresentado na review.');fechos.push({proj:p.id,eq:e.n,n,tot:r.tot,feito:r.feito,review:val('#rv'+n),bem:val('#bm'+n),melhor:val('#ml'+n),acao:val('#ac'+n)});avisar('Sprint fechada.');break;}
    case'pedir':if(!val('#ct'))return avisar('Descreva a correção.');p.docs[e.n].itens.push({t:val('#ct'),resp:$('#cr').value,st:0,por:prof});break;
    case'corrigi':p.docs[e.n].itens[i].st=1;break;
    case'aprovar':p.docs[e.n].itens[i].st=2;break;
    case'devolver':p.docs[e.n].itens[i].st=0;break;
    case'versao':if(!val('#vt'))return avisar('Diga o que mudou.');p.docs[e.n].versoes.push({novo:!!$('#vtipo').value,quem:aluno,data:hoje,o:val('#vt')});break;
    case'tipo':{const x=p.docs[e.n].versoes[i];x.novo=!x.novo;break;}
    case'copiar':{const falhou=()=>avisar('Não deu para copiar. Selecione o texto e copie.');try{navigator.clipboard.writeText(textoRelatorio(p)).then(()=>avisar('Relatório copiado.'),falhou);}catch(x){falhou();}return;}
    case'commit':{const c=porId(v);if(!conectado[aluno])return avisar('Conecte o GitHub primeiro (tela Projetos do aluno).');const tipo=$('#gtipo').value,co=$('#co').value,citar=$('#citar').checked;
      commit(citar?c.id:null,c.proj,c.eq,aluno,hoje,tipo,{aula:!$('#casa').checked,co,msg:(citar?`#${c.id} `:'')+TIPOS[tipo][3]});
      const x=commits[commits.length-1],an=analisar(x);if(citar&&an.conta&&(c.dono===aluno||c.dono===co)){c.ativ=hoje;if(c.col===0)c.col=1;}
      avisar(an.conta?'Commit registrado.':'Commit registrado, mas não conta: '+an.r[0]+'.');break;}
    case'nova-issue':{if(!val('#ntit'))return avisar('Escreva o título.');const q=equipeDe(p,aluno),id=Math.max(...cards.map(c=>c.id))+1;cards.push({id,proj:p.id,eq:q.n,titulo:esc(val('#ntit')),dono:aluno,tam:$('#ntam').value,prazo:sprintAtual(p).fim,col:0,ativ:hoje,sprint:sprintAtual(p).n,adiado:0});avisar('Issue criada no quadro.');break;}
  }
  desenhar();
});
document.addEventListener('keydown',ev=>{const i=ev.target.dataset.busca;if(i!==undefined&&ev.key==='Enter'){ev.preventDefault();const b=$('#achados'+i+' button:not([disabled])');if(b)b.click();}});
document.addEventListener('input',ev=>{
  const t=ev.target,d=t.dataset;if(!novo)return;
  if(d.busca!==undefined)buscar(+d.busca,t.value);else if(d.n==='nome')novo.nome=t.value;else if(d.e!==undefined)novo.equipes[d.e][d.k]=t.value;
});
document.addEventListener('change',ev=>{
  const t=ev.target,d=t.dataset,p=proj();
  if(t.id==='dgrav'){$('#dpts').value=Math.round(+t.dataset.max*GRAV[t.value][2]*10)/10;return;}
  if(d.cr){const c=listaEdit(novo||p,d.cr)[d.i];c[d.k]=d.k==='pts'?+t.value||0:t.value;refresco(novo||p);return;}
  if(d.ar!==undefined){const o=novo||p,a=o.areas[+d.ar];
    if(d.k==='on'){if(!t.checked&&areasOn(o).length===1){avisar('Deixe pelo menos uma área ligada.');desenhar();return;}a.on=t.checked;normalizar(o);}
    else if(d.k==='peso'){a.peso=+t.value||0;refresco(o);return;}else if(d.k==='nome'){a.nome=t.value;refresco(o);return;}else if(d.k==='esc'){a.esc=t.value;garantir(o);}
    desenhar();return;}
  if(d.reqs!==undefined){const o=novo||p;o.usaReqs=t.checked;if(!t.checked){semRequisitos(o);avisar('Critérios de código trocados pelos gerais.');}desenhar();return;}
  if(d.item!==undefined){mod.itens[d.item].on=t.checked;return;}
  if(t.id==='mtipo'){mod.tipo=t.value;mod.itens=itensTipo(t.value,mod.itens.filter(x=>x.on).map(x=>x.nome));modalSugeridas();return;}
  if(t.id==='quemav'){avaliar=t.value;desenhar();return;}
  if(t.id==='veral'){verAluno=t.value;desenhar();return;}
  if(t.id==='criteq'){critEq=+t.value;desenhar();return;}
  if(d.prio){porId(d.prio).prio=t.value;desenhar();return;}
  if(t.id==='papel'){papel=t.value;tela='';novo=null;if(papel!=='git')pid=null;rasc=null;}
  else if(t.id==='quem'){if(papel==='prof')prof=t.value;else{aluno=t.value;rasc=null;}}
  else if(d.n&&d.n!=='nome'){const k=d.n;novo[k]=k==='auto'?t.checked:k==='semSprint'?+t.value:t.value;if(k==='turma')novo.equipes.forEach(q=>q.membros=[]);if(k==='tipo')Object.assign(novo,padrao(t.value));}
  else if(t.id==='gproj')pid=+t.value;
  else if(t.id==='ralvo')relAlvo=t.value;
  else if(d.mostra!==undefined){p.mostraNota=t.checked;avisar(t.checked?'Alunos passam a ver a aba Notas.':'Notas ocultas dos alunos.');}
  else if(d.auto!==undefined){p.auto=t.checked;if(t.checked)agenda(p,hoje).forEach(x=>{if(!p.dailies.some(y=>y.data===x))p.dailies.push({data:x,equipes:p.equipes.map(q=>q.n)});});else p.dailies=p.dailies.filter(x=>x.data<=hoje);}
  else if(d.col){const c=porId(d.col);c.col=+t.value;c.ativ=hoje;avisar('Card movido.');}
  else if(d.sprint)porId(d.sprint).sprint=+t.value;
  else if(d.prazo){const c=porId(d.prazo);if(!t.value)return;mudancas.push({card:c.id,aluno:c.dono,de:c.prazo,para:t.value,motivo:''});if(t.value>c.prazo)c.adiado++;c.prazo=t.value;avisar(t.value<hoje?'Essa data já passou.':`${c.dono} vai precisar justificar.`);}
  else return;
  desenhar();
});
desenhar();

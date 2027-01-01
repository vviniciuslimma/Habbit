/* Annual goals use their own authenticated records, never the journal document. */
(()=>{
 const YEAR=2027,categories=['Vida pessoal','Carreira','Estudos','Saúde','Finanças','Experiências','Relacionamento'];
 const statusLabels={planned:'Planejada',active:'Em andamento',done:'Concluída'};
 let state={me:null,space:null,goals:[]},scope='personal',statusFilter='all',categoryFilter='all',loaded=false,error='',lastLoad=0,inFlight=null;
 const clone=value=>JSON.parse(JSON.stringify(value));
 const call=(action,data={})=>{if(!window.habbitGoalsRequest)throw Error('Entre na sua conta do Habbit para usar as metas de 2027.');return window.habbitGoalsRequest(action,data);};
 const number=value=>Number(value).toLocaleString('pt-BR',{maximumFractionDigits:2});
 const date=value=>value?parse(value).toLocaleDateString('pt-BR',{day:'2-digit',month:'short'}):'Sem prazo definido';
 const timestamp=value=>new Date(value).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
 const progress=d=>d.mode==='steps'?{current:d.steps.filter(s=>s.done).length,target:d.steps.length}:{current:d.current,target:d.target};
 const percent=d=>{const p=progress(d);return p.target?Math.min(100,Math.round(p.current/p.target*100)):0;};
 const amount=d=>{const p=progress(d);return d.mode==='steps'?`${p.current} de ${p.target} etapas`:d.unit==='R$'?`${money(p.current)} de ${money(p.target)}`:`${number(p.current)} de ${number(p.target)}${d.unit?' '+d.unit:''}`;};
 const automatic=g=>g?.scope==='personal'&&['0','1'].includes(g.workout_habit)&&Array.isArray(g.workout_months);
 const activity=g=>g.workout_habit==='0'?'musculação':'corrida';
 // While offline or waiting for the debounced document write, project pending
 // sessions on a copy. Only the server writes revisions and history.
 function pendingWorkout(g){
  if(!automatic(g)||!window.habbitDocumentPending?.())return g;
  const counts=Array(12).fill(0),seen=new Set();
  for(const session of db.sessions){
   if(session.habit!==g.workout_habit||!(session.seconds>0)||!session.date?.startsWith(YEAR+'-'))continue;
   const date=parse(session.date);
   if(!Number.isFinite(+date)||iso(date)!==session.date||session.id&&seen.has(session.id))continue;
   if(session.id)seen.add(session.id);
   counts[date.getMonth()]++;
  }
  const current=Math.min(g.details.target,counts.reduce((a,b)=>a+b,0));
  const status=current>=g.details.target?'done':current?'active':'planned';
  return {...g,workout_months:counts,details:{...g.details,current,status}};
 }
 const all=()=>state.goals.filter(g=>g.scope===scope).map(pendingWorkout);
 const find=id=>state.goals.find(g=>g.id===id);
 const paths={active:'<circle cx="12" cy="12" r="9" stroke-width="2.5" stroke-dasharray="3.2 3.87"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',user:'<circle cx="12" cy="7" r="4"/><path d="M4 22v-3a8 8 0 0 1 16 0v3"/>',users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>',edit:'<path d="m16 3 5 5-12 12-6 1 1-6L16 3Zm-2 2 5 5"/>',history:'<path d="M3 11a9 9 0 1 1 2.6 7M3 4v7h7m2-4v5l3 2"/>',trash:'<path d="M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15M10 10v7m4-7v7"/>',arrowRight:'<path d="M5 12h14m-6-6 6 6-6 6"/>'};
 const icon=id=>paths[id]?`<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[id]}</svg>`:uiIcon(id);

 const months=Array.from({length:12},(_,i)=>new Date(YEAR,i,1).toLocaleDateString('pt-BR',{month:'long'}));
 let selectedMonth=now().getFullYear()<YEAR?0:now().getFullYear()>YEAR?11:now().getMonth();
 const totals=new Map();
 function monthlyPlan(d){
  if(d.mode!=='number'||!d.notes)return null;
  // Recognize an explicit 12-month breakdown or a fixed monthly amount. Never guess quotas.
  const lines=d.notes.toLowerCase().split('\n').map(s=>s.trim());
  const values=months.map(m=>Number(lines.find(l=>l.startsWith(m+':'))?.split(':')[1].trim().match(/^(?:r\$\s*)?([\d.,]+)/)?.[1]?.replace(',','.')));
  const fixed=d.notes.match(/(?:^|\s)(?:R\$\s*)?(\d+(?:,\d+)?)\s+(?:[\p{L}]+\s+)?por mês/iu);
  if(values.every(Number.isNaN)&&fixed)values.fill(Number(fixed[1].replace(',','.')));
  if(!values.every(v=>v>=0)||Math.abs(values.reduce((n,v)=>n+v,0)-d.target)>1e-6)return null;
  return values;
 }
 function featured(){
  const priorities=['dumbbell','run','book'];
  return all().map(g=>{
   const plan=monthlyPlan(g.details),key=automatic(g)?(g.workout_habit==='0'?'dumbbell':'run'):habitIconKey({name:g.details.title}),rank=priorities.indexOf(key);
   return {g,plan,key,rank:automatic(g)?rank-3:rank<0?3:rank};
  }).filter(item=>item.plan).sort((a,b)=>a.rank-b.rank).slice(0,3);
 }
 // The immutable event time is the only date available for a progress change.
 function monthValues(history){
  const values=months.map(()=>0);
  for(const h of history){
   const when=new Date(h.created_at);
   if(when.getFullYear()!==YEAR||h.after_details.mode!=='number')continue;
   values[when.getMonth()]+=h.after_details.current-(h.before_details?.current||0);
  }
  return values;
 }
 function readMonths(){
  const node=document.querySelector('#goal-month');
  if(!node||document.body.classList.contains('auth-locked'))return;
  for(const {g} of featured()){
   if(automatic(g)||totals.get(g.id)?.revision===g.revision)continue;
   const entry={revision:g.revision};
   totals.set(g.id,entry);
   if(g.revision===1&&g.details.current===0){entry.values=months.map(()=>0);continue;}
   Promise.resolve().then(()=>call('history',{id:g.id})).then(history=>{
    entry.values=monthValues(history);
   }).catch(()=>{entry.failed=true}).finally(()=>{
    if(totals.get(g.id)!==entry||scope!==g.scope)return;
    const panel=document.querySelector('#goal-month');
    if(panel)updatePanel(panel);
   });
  }
 }
 function updatePanel(node){
  const active=node.contains(document.activeElement)?document.activeElement.id:null;
  node.innerHTML=monthPanel();
  if(active)document.getElementById(active)?.focus({preventScroll:true});
 }
 window.habbitGoalMonth=step=>{
  selectedMonth=Math.max(0,Math.min(11,selectedMonth+step));
  updatePanel(document.querySelector('#goal-month'));
 };
 function monthPanel(){
  const items=featured(),ratios=[],labels={dumbbell:'Musculação',run:'Corrida',book:'Leitura'};
  const rows=items.map(({g,key,plan},i)=>{
   const d=g.details,goal=plan[selectedMonth],record=totals.get(g.id);
   const value=automatic(g)?g.workout_months[selectedMonth]:g.revision===1&&d.current===0?0:record?.revision===g.revision?record.values?.[selectedMonth]:null;
   ratios.push(goal&&value!=null?value/goal:0);
   const canAdd=now().getFullYear()===YEAR&&selectedMonth===now().getMonth()&&d.current<d.target;
   const text=d.unit==='R$'?money:number;
   return `<div class="pulse-row"><i class="pulse-dot"></i>
    <span title="${esc(d.title)}">${esc(labels[key]||d.title)}</span>
    <span class="pulse-amount"><b>${value!=null?text(value):record?.failed?'—':'…'}</b> / ${text(goal)}</span>
    ${canAdd?`<button id="add-${g.id}" aria-label="${automatic(g)?`Registrar treino de ${activity(g)}`:`Registrar avanço em ${esc(d.title)}`}" onclick="habbitGoalProgress('${g.id}',true)">${icon('plus')}</button>`:''}
    </div>`;
  }).join('');
  return `<section class="goal-pulse dark-panel">${progressRings('goals',ratios)}
   <div class="pulse-data"><div class="pulse-head"><h2 aria-live="polite">Ritmo de ${months[selectedMonth]}</h2>
   <button id="month-prev" aria-label="Mês anterior" onclick="habbitGoalMonth(-1)" ${selectedMonth===0?'disabled':''}>${icon('arrowRight')}</button>
   <button id="month-next" aria-label="Próximo mês" onclick="habbitGoalMonth(1)" ${selectedMonth===11?'disabled':''}>${icon('arrowRight')}</button></div>
   <div>${rows}</div><small>${items.some(({g})=>automatic(g))?'Treinos pela data da sessão · Demais metas pela data de registro':'Avanços pela data de registro'}${items.some(({g})=>totals.get(g.id)?.failed)?' · Histórico indisponível para alguns valores':''}</small></div></section>`;
 }
 function overview(){
  const goals=all();
  if(!goals.length)return '';
  if(featured().length)return `<div id="goal-month">${monthPanel()}</div>`;
  const done=goals.filter(g=>g.details.status==='done').length;
  return `<section class="year-pulse dark-panel">${progressRings('year',[done/goals.length])}<div><h2>${done} de ${goals.length} ${goals.length===1?'meta concluída':'metas concluídas'}</h2><span>${goals.filter(g=>g.details.status==='active').length} em andamento</span></div></section>`;
 }
 function goalCard(g){
  const d=g.details,p=progress(d),pct=percent(d),next=d.mode==='steps'?d.steps.find(s=>!s.done)?.title:null;
  const late=d.status!=='done'&&d.due_date&&d.due_date<today();
  const key=automatic(g)?(g.workout_habit==='0'?'dumbbell':'run'):habitIconKey({name:d.title}),fallback={'Finanças':'wallet','Saúde':'heart','Carreira':'study','Relacionamento':'heart','Estudos':'book'};
  return `<article class="annual-goal annual-goal-${d.status}">
   <div class="goal-identity"><span class="goal-tile">${icon(key==='habit'?fallback[d.category]||'target':key)}</span>
   <div><h2><button class="goal-title" onclick="habbitGoalProgress('${g.id}')">${esc(d.title)}</button></h2><span>${esc(d.category)}${automatic(g)?' · Automática por treino':''}</span>${scope==='shared'?`<p class="goal-last-update">Atualizada por <b>${esc(g.updated_by_name)}</b></p>`:''}</div></div>
   <span class="goal-status goal-status-${d.status}">${icon(d.status==='done'?'habit':d.status==='active'?'active':'clock')}${statusLabels[d.status]}</span>
   <div class="goal-meter"><div class="goal-progress-label"><span>${esc(amount(d))}</span><strong>${pct}%</strong></div>
    <div class="goal-track" role="progressbar" aria-label="Progresso de ${esc(d.title)}" aria-valuemin="0" aria-valuemax="${p.target}" aria-valuenow="${p.current}" aria-valuetext="${esc(amount(d))}"><span style="width:${pct}%"></span></div></div>
   <div class="goal-card-actions"><button class="goal-icon-action" title="${automatic(g)?'Registrar treino':'Atualizar progresso'}" onclick="habbitGoalProgress('${g.id}')" aria-label="${automatic(g)?'Registrar treino para':'Atualizar progresso de'} ${esc(d.title)}">${icon(d.mode==='steps'?'checkin':'plus')}</button><button class="goal-icon-action" onclick="habbitGoalForm('${g.id}')" aria-label="Editar ${esc(d.title)}" title="Editar meta">${icon('edit')}</button><button class="goal-icon-action" onclick="habbitGoalHistory('${g.id}')" aria-label="Histórico de ${esc(d.title)}" title="Ver histórico">${icon('history')}</button></div>
   <details class="goal-info"><summary>Detalhes${late?' · Prazo vencido':''}${next?' · '+esc(next):''}</summary>
   ${d.notes?`<p class="goal-notes">${esc(d.notes)}</p>`:''}
   <div class="goal-deadline ${late?'goal-overdue':''}">${icon('calendar')}<span>${late?'Prazo passou em ':''}${date(d.due_date)}</span></div>
   <p class="goal-last-update">Última atualização <time datetime="${esc(g.updated_at)}">${timestamp(g.updated_at)}</time></p>
   </details>
  </article>`;
 }
 function sharing(){if(scope!=='shared')return '';return state.space?`<div class="goals-partner"><span class="goals-partner-icon">${icon('users')}</span><div><strong>Você e ${esc(state.space.partner_name)}</strong><p>Os dois podem criar metas e registrar cada conquista.</p></div><button class="tiny" onclick="habbitGoalsRefresh(true)">Atualizar</button></div>`:`<div class="goals-connect"><div class="goals-connect-icon">${icon('users')}</div><h2>Um espaço para os planos de vocês.</h2><p>Conectem suas contas para acompanhar as mesmas metas, cada um no seu Habbit.</p><div><button class="primary" onclick="habbitGoalsInvite()">Gerar convite</button><button onclick="habbitGoalsAccept()">Tenho um código</button></div><small>O convite compartilha apenas as metas criadas em Nossas metas.</small></div>`;}
 function body(){
  const toolbar=`<div class="goals-scope" role="group" aria-label="Visibilidade das metas"><button aria-pressed="${scope==='personal'}" onclick="habbitGoalsScope('personal')">${icon('user')}Minhas metas</button><button aria-pressed="${scope==='shared'}" onclick="habbitGoalsScope('shared')">${icon('users')}Nossas metas</button></div>`;
  if(!loaded)return toolbar+`<div class="goals-loading" role="status"><p>${esc(error||'Carregando seus planos para 2027…')}</p>${error?'<button onclick="habbitGoalsRefresh(true)">Tentar novamente</button>':''}${!window.habbitGoalsRequest?'<p><a href="https://vviniciuslimma.github.io/Habbit/#desafios">Entrar no Habbit para acessar minhas metas</a></p>':''}</div>`;
  const goals=all().filter(g=>(statusFilter==='all'||g.details.status===statusFilter)&&(categoryFilter==='all'||g.details.category===categoryFilter));
  return toolbar+`${error?`<p class="goal-error" role="status">${esc(error)} <button onclick="habbitGoalsRefresh(true)">Tentar novamente</button></p>`:''}`+sharing()+overview()+
  ((scope==='personal'||state.space)?`<div class="goals-filters"><h2>Metas do ano <small>${goals.length}</small></h2><label><select aria-label="Filtrar por situação" onchange="habbitGoalsFilter('status',this.value)"><option value="all">Situação</option>${Object.entries(statusLabels).map(([key,label])=>`<option value="${key}" ${statusFilter===key?'selected':''}>${label} (${all().filter(g=>g.details.status===key).length})</option>`).join('')}</select></label><label><select aria-label="Filtrar por categoria" onchange="habbitGoalsFilter('category',this.value)"><option value="all">Categoria</option>${categories.map(c=>`<option ${categoryFilter===c?'selected':''}>${c}</option>`).join('')}</select></label></div>`+
  (goals.length?`<div class="goals-grid">${goals.map(goalCard).join('')}</div>`:`<div class="goals-empty">${icon('target')}<h2>${all().length?'Nenhuma meta com esses filtros.':scope==='personal'?'O que você quer conquistar em 2027?':'Vocês ainda não criaram uma meta juntos.'}</h2><p>${all().length?'Tente outra situação ou categoria.':'Crie uma meta e divida o caminho em pequenos avanços.'}</p>${all().length?'<button onclick="habbitGoalsClearFilters()">Limpar filtros</button>':'<button class="primary" onclick="habbitGoalForm()">Criar primeira meta</button>'}</div>`):'');
 }
 function paint(){const node=document.querySelector('#annual-goals-body'),active=document.activeElement,action=node?.contains(active)?active.getAttribute('onclick'):null,selectLabel=node?.contains(active)&&active.tagName==='SELECT'?active.getAttribute('aria-label'):null;if(node){node.innerHTML=body();readMonths();if(action)[...node.querySelectorAll('button')].find(b=>b.getAttribute('onclick')===action)?.focus({preventScroll:true});if(selectLabel)[...node.querySelectorAll('select')].find(s=>s.getAttribute('aria-label')===selectLabel)?.focus({preventScroll:true});}const button=document.querySelector('#annual-goal-new');if(button)button.disabled=!loaded||(scope==='shared'&&!state.space);}
 async function refresh(force=false){
  if(document.body.classList.contains('auth-locked'))return false;
  if(inFlight){if(!force)return inFlight;await inFlight;return refresh(true);}
  if(!force&&loaded&&Date.now()-lastLoad<10000)return true;
  inFlight=Promise.resolve().then(async()=>{try{const result=await call('list');const changed=!loaded||error||JSON.stringify(state)!==JSON.stringify(result);state=result;for(const [id,entry] of totals)if(!find(id)||entry.failed)totals.delete(id);loaded=true;lastLoad=Date.now();error='';if(changed)paint();else readMonths();return true;}catch(e){error=e.message||'Não foi possível atualizar as metas. Tente novamente.';paint();return false;}finally{inFlight=null;}});
  return inFlight;
 }
 window.habbitGoalsPage=()=>`<div class="goals-page"><div class="pagehead goals-pagehead"><div><h1>Metas 2027</h1></div><button id="annual-goal-new" class="primary" onclick="habbitGoalForm()" ${!loaded||(scope==='shared'&&!state.space)?'disabled':''}>${icon('plus')}Nova meta</button></div><section id="annual-goals-body" aria-label="Metas do ano">${body()}</section><details class="goals-legacy"><summary>Hábitos e desafios de leitura</summary><div>${challenges()}</div></details></div>`;
 window.habbitGoalsMounted=()=>{if(page==='desafios'){if(loaded)readMonths();void refresh();}};
 window.habbitGoalsRefresh=refresh;
 window.habbitDocumentSynced=()=>{
  if(!loaded)return;
  lastLoad=0;
  if(page==='desafios')void refresh(true);
 };
 window.habbitGoalsScope=value=>{scope=value;statusFilter='all';categoryFilter='all';paint();};
 window.habbitGoalsFilter=(key,value)=>{if(key==='status')statusFilter=value;else categoryFilter=value;paint();};
 window.habbitGoalsClearFilters=()=>{statusFilter='all';categoryFilter='all';paint();};

 function showDialog(title,html,submit,label){
  modalForm(title,html+'<span id="goal-dialog-token" hidden></span><p id="goal-form-error" class="goal-error" role="alert" hidden></p>',()=>false);
  const form=document.querySelector('#form'),button=form.querySelector('button[type="submit"]'),dialog=document.querySelector('#modal'),token=form.querySelector('#goal-dialog-token');button.textContent=label||'Salvar meta';
  const current=()=>token.isConnected&&dialog.open;
  form.onsubmit=async event=>{
   event.preventDefault();if(button.disabled)return;
   const controls=[...form.querySelectorAll('button')];controls.forEach(c=>c.disabled=true);button.textContent='Salvando…';const errorNode=form.querySelector('#goal-form-error');errorNode.hidden=true;
   const preventCancel=e=>e.preventDefault();dialog.addEventListener('cancel',preventCancel);
   try{const result=await submit(form);if(result!==false){if(current())dialog.close();await refresh(true);toast(label==='Salvar progresso'?'Progresso atualizado.':label==='Conectar contas'?'Contas conectadas.':'Meta salva.');}}
   catch(e){if(current()){errorNode.textContent=e.message||'Não foi possível salvar. Tente novamente.';errorNode.hidden=false;errorNode.tabIndex=-1;errorNode.focus();}}
   finally{dialog.removeEventListener('cancel',preventCancel);if(token.isConnected){controls.forEach(c=>c.disabled=false);button.textContent=label||'Salvar meta';}}
  };
 }
 const input=(name,label,type,value,attrs='')=>`<label class="field">${label}<input name="${name}" type="${type}" value="${esc(value??'')}" ${attrs}></label>`;
 function stepRow(step,index){return `<div class="goal-step-row" data-step-id="${esc(step.id)}" data-done="${step.done}"><label class="field">Etapa ${index+1}<input name="step-title" value="${esc(step.title)}" required maxlength="200"></label><button type="button" class="goal-icon-action" aria-label="Remover etapa ${index+1}" onclick="habbitGoalRemoveStep(this)">${icon('trash')}</button></div>`;}
 function modeFields(d){return d.mode==='steps'?`<div id="goal-step-list">${(d.steps?.length?d.steps:[{id:uid(),title:'',done:false}]).map(stepRow).join('')}</div><button type="button" onclick="habbitGoalAddStep()">${icon('plus')}Adicionar etapa</button><p class="sub">Até 40 etapas. A conclusão é registrada em Atualizar progresso.</p>`:`<div class="goal-form-columns">${input('target','Valor da meta','number',d.target??'','required min="0.01" max="1000000000000" step="any"')}${input('current','Valor atual','number',d.current??0,'required min="0" max="1000000000000" step="any"')}</div>${input('unit','Unidade','text',d.unit||'','maxlength="24" placeholder="Ex.: livros, km ou R$"')}`;}
 window.habbitGoalChangeMode=()=>{const form=document.querySelector('#form');document.querySelector('#goal-mode-fields').innerHTML=modeFields({mode:form.elements.mode.value});};
 function renumber(){document.querySelectorAll('#goal-step-list .goal-step-row').forEach((row,index)=>{row.querySelector('label').firstChild.textContent=`Etapa ${index+1}`;row.querySelector('button').setAttribute('aria-label',`Remover etapa ${index+1}`);});}
 window.habbitGoalAddStep=()=>{const list=document.querySelector('#goal-step-list');if(list.children.length>=40)return toast('Use até 40 etapas por meta.');list.insertAdjacentHTML('beforeend',stepRow({id:uid(),title:'',done:false},list.children.length));list.lastElementChild.querySelector('input').focus();};
 window.habbitGoalRemoveStep=button=>{const list=document.querySelector('#goal-step-list');if(list.children.length<=1)return toast('Mantenha pelo menos uma etapa.');button.closest('.goal-step-row').remove();renumber();};
 async function saveGoal(g,details,chosenScope,createId){const request={scope:g?.scope||chosenScope,details};if(g){request.id=g.id;request.revision=g.revision;}else request.create_id=createId;return call('save',request);}
 window.habbitGoalForm=id=>{
  const g=id?find(id):null;if(id&&!g)return toast('Atualize as metas para editar.');
  if(!loaded)return toast('Aguarde o carregamento das metas.');
  if(!g&&scope==='shared'&&!state.space)return window.habbitGoalsAccept();
  const d=g?clone(g.details):{title:'',category:'Vida pessoal',mode:'number',current:0,status:'planned'},chosenScope=g?.scope||scope,createId=g?null:uid();
  const hint=automatic(g)?`O progresso vem das sessões de ${activity(g)}. Cada sessão conta no mês em que foi realizada.`:chosenScope==='shared'?`Visível para você e ${esc(state.space?.partner_name||'sua pessoa vinculada')}. Os dois podem editar.`:'Visível apenas para você.';
  showDialog(g?'Editar meta':'Nova meta de 2027',`<p class="goal-form-hint">${icon(chosenScope==='shared'?'users':'user')}${hint}</p>`+
   input('title','Título da meta','text',d.title,'required maxlength="160" placeholder="O que você quer conquistar?"')+
   `<div class="goal-form-columns"><label class="field">Categoria<select name="category">${categories.map(c=>`<option ${d.category===c?'selected':''}>${c}</option>`).join('')}</select></label>${input('due_date','Prazo (opcional)','date',d.due_date||'','min="2027-01-01" max="2027-12-31"')}</div>`+
   `<label class="field">Descrição (opcional)<textarea name="notes" maxlength="2000" rows="3">${esc(d.notes||'')}</textarea></label><label class="field">Como acompanhar<select name="mode" onchange="habbitGoalChangeMode()"><option value="number" ${d.mode==='number'?'selected':''}>Por quantidade ou valor</option><option value="steps" ${d.mode==='steps'?'selected':''}>Por etapas</option></select></label><div id="goal-mode-fields">${modeFields(d)}</div><label class="field">Situação<select name="status"><option value="planned" ${d.status==='planned'?'selected':''}>Planejada</option><option value="active" ${d.status!=='planned'?'selected':''}>Em andamento</option></select></label><p class="sub">Ao atingir 100%, a meta fica concluída automaticamente.</p>`,async form=>{
    const f=Object.fromEntries(new FormData(form));let details={title:f.title.trim(),category:f.category,due_date:f.due_date||null,notes:f.notes.trim(),mode:f.mode,status:f.status};
    if(automatic(g)){
     const target=Number(f.target),current=Math.min(target,g.workout_months.reduce((a,b)=>a+b,0));
     if(!Number.isInteger(target)||target<1)throw Error('Use uma quantidade inteira de treinos.');
     details={...details,mode:'number',unit:d.unit,target,current,status:current?'active':'planned'};
     if(monthlyPlan(d)&&!monthlyPlan(details))throw Error('Confira se os 12 valores mensais na descrição somam a meta anual.');
    }
    else if(f.mode==='number'){details={...details,target:Number(f.target),current:Number(f.current),unit:f.unit.trim()};if(!Number.isFinite(details.target)||!Number.isFinite(details.current)||details.target<=0||details.current<0||details.current>details.target)throw Error('O valor atual deve ficar entre zero e o valor da meta.');}
    else details.steps=[...form.querySelectorAll('.goal-step-row')].map(row=>({id:row.dataset.stepId,title:row.querySelector('input').value.trim(),done:row.dataset.done==='true'}));
    await saveGoal(g,details,chosenScope,createId);
   });
  if(automatic(g)){
   const controls=document.querySelector('#form').elements;
   for(const key of ['current','mode','status','unit'])controls[key].disabled=true;
   controls.target.step='1';
  }
 };
 window.habbitGoalProgress=(id,increment=false)=>{
  const g=find(id);if(!g)return;
  if(automatic(g)){
   if(g.workout_habit==='1')runForm();
   else modalForm('Registrar musculação',
     field('date','Data','date',today(),`required max="${today()}"`)+
     field('minutes','Duração em minutos','number','','min="1" step="0.1" required')+
     field('notes','Observações')+'<p class="sub">O treino será salvo no histórico e contará nas metas do mês e do ano.</p>',
     f=>addSession('0',f.date,+f.minutes*60,{notes:f.notes}));
   return;
  }
  const d=clone(g.details);
  const html=d.mode==='steps'?`<div class="goal-progress-checklist">${d.steps.map(s=>`<label><input type="checkbox" name="goal-step" value="${s.id}" ${s.done?'checked':''}><span>${esc(s.title)}</span></label>`).join('')}</div>`:input('current',increment?'Novo total anual':'Valor atual','number',increment&&d.unit!=='R$'?Math.min(d.target,d.current+1):d.current,`required min="0" max="${d.target}" step="any"`)+`<p class="sub">Meta: ${esc(d.unit==='R$'?money(d.target):number(d.target)+(d.unit?' '+d.unit:''))}</p>`;
  showDialog('Atualizar progresso',`<h3 class="goal-dialog-title">${esc(d.title)}</h3>${increment?`<p class="sub">Total anterior no ano · ${esc(amount(d))}</p>`:''}${html}<p class="sub">${g.scope==='shared'?'Seu nome aparecerá no histórico desta atualização.':'O avanço fica salvo no histórico da meta.'}</p>`,async form=>{
   if(d.mode==='steps'){const done=new Set(new FormData(form).getAll('goal-step'));d.steps=d.steps.map(s=>({...s,done:done.has(s.id)}));}
   else {d.current=Number(form.elements.current.value);if(!Number.isFinite(d.current)||d.current<0||d.current>d.target)throw Error('Informe um valor entre zero e o valor da meta.');}
   await saveGoal(g,d,g.scope);
  },'Salvar progresso');
 };
 function changes(entry){const before=entry.before_details,after=entry.after_details;if(!before)return `<p>Meta criada: ${esc(after.title)}</p>`;let rows=[];
  for(const [key,label] of [['title','Título'],['category','Categoria'],['notes','Descrição'],['due_date','Prazo'],['unit','Unidade'],['target','Meta'],['mode','Acompanhamento']])if(JSON.stringify(before[key])!==JSON.stringify(after[key])){const value=(d)=>key==='due_date'?date(d[key]):key==='mode'?(d[key]==='steps'?'Por etapas':'Por quantidade ou valor'):d[key]||'Não informado';rows.push(`${label}: ${esc(value(before))} → ${esc(value(after))}`);}
  if(after.workout_habit==='0'||after.workout_habit==='1')rows.push('Acompanhamento automático por sessões de '+(after.workout_habit==='0'?'musculação':'corrida')+'.');
  if(Array.isArray(after.workout_months)&&Array.isArray(before.workout_months)){
   after.workout_months.forEach((v,i)=>{
    if(v!==before.workout_months[i])rows.push(`${months[i]} · ${number(before.workout_months[i])} → ${number(v)}`);
   });
  }
  if(before.mode===after.mode&&before.mode==='number'&&before.current!==after.current)rows.push(`Progresso: ${esc(amount(before))} → ${esc(amount(after))}`);
  if(after.mode==='steps')for(const step of after.steps){const old=before.steps?.find(s=>s.id===step.id);if(!old)rows.push(`Etapa adicionada: ${esc(step.title)}`);else{if(old.title!==step.title)rows.push(`Etapa: ${esc(old.title)} → ${esc(step.title)}`);if(old.done!==step.done)rows.push(`${step.done?'Concluiu':'Reabriu'} a etapa: ${esc(step.title)}`);}}
  if(before.mode==='steps')for(const step of before.steps){if(!after.steps?.some(s=>s.id===step.id))rows.push(`Etapa removida: ${esc(step.title)}`);}
  if(before.status!==after.status)rows.push(`Situação: ${statusLabels[before.status]} → ${statusLabels[after.status]}`);
  return `<ul>${rows.map(row=>`<li>${row}</li>`).join('')}</ul>`;
 }
 window.habbitGoalHistory=async id=>{
  const g=find(id);if(!g)return;modalForm('Histórico da meta','<div id="goal-history-content" role="status">Carregando atualizações…</div>',()=>false);document.querySelector('#form > button[type="submit"]').hidden=true;
  const node=document.querySelector('#goal-history-content');
  try{const history=await call('history',{id});if(!node.isConnected||!document.querySelector('#modal').open)return;node.innerHTML=`<h3>${esc(g.details.title)}</h3><ol class="goal-history">${history.map(entry=>`<li><div><b>${esc(entry.actor_name)}</b><time datetime="${esc(entry.created_at)}">${timestamp(entry.created_at)}</time></div><span>${entry.action==='created'?'Criou a meta':entry.action==='progress'?'Atualizou o progresso':'Editou a meta'}</span>${changes(entry)}</li>`).join('')}</ol>`;}
  catch(e){if(node.isConnected&&document.querySelector('#modal').open)node.textContent=e.message;}
 };
 window.habbitGoalsInvite=()=>showDialog('Convidar para Nossas metas',`<p>Gere um código para a outra pessoa conectar a própria conta. Depois de aceitar, vocês poderão criar e editar metas juntos.</p><p class="sub">Uso único, válido por 7 dias. Gerar outro convite invalida o anterior.</p>`,async()=>{
  const invite=await call('invite');document.querySelector('#modal').close();modalForm('Seu convite para 2027',`<p>Compartilhe o código com a outra pessoa. Na outra conta: <b>Metas 2027 → Nossas metas → Tenho um código</b>.</p>${input('goal-code','Código de convite','text',invite.code,'readonly spellcheck="false"')}<button type="button" onclick="habbitGoalsCopyCode()">Copiar código</button><p class="sub">Válido até ${timestamp(invite.expires_at)}.</p>`,()=>false);document.querySelector('#form > button[type="submit"]').hidden=true;return false;
 },'Gerar convite');
 window.habbitGoalsCopyCode=async()=>{const input=document.querySelector('input[name="goal-code"]');try{await navigator.clipboard.writeText(input.value);toast('Código copiado.');}catch{input.select();toast('Selecione e copie o código.');}};
 window.habbitGoalsAccept=()=>showDialog('Conectar nossas metas',`<p>Depois de conectar, os dois poderão criar e editar as mesmas metas de 2027.</p>${input('code','Código recebido','text','','required minlength="32" maxlength="36" autocomplete="off" spellcheck="false"')}`,async form=>{await call('accept',{code:form.elements.code.value.trim()});scope='shared';},'Conectar contas');
 document.addEventListener('DOMContentLoaded',()=>{if(page==='desafios')render();window.habbitAuthReady?.then(()=>{if(page==='desafios')void refresh(true);});});
 window.addEventListener('focus',()=>{if(page==='desafios'){if(loaded)readMonths();void refresh();}});
 setInterval(()=>{if(page==='desafios'&&!document.hidden)void refresh();},15000);
})();

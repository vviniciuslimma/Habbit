// Private, read-only annual view. Dates are local calendar days, including leap days.
(()=>{
 const monthNames='Jan Fev Mar Abr Mai Jun Jul Ago Set Out Nov Dez'.split(' ');
 const weekdays='Dom Seg Ter Qua Qui Sex Sáb'.split(' ');
 const dayLabel=new Intl.DateTimeFormat('pt-BR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
 let selected=today(),mode='activity',account,shownDay;
 const longDate=date=>dayLabel.format(parse(date));
 const numberOf=(n,singular,plural)=>n+' '+(n===1?singular:plural);
 const valid=date=>date>='1000-01-01'&&validCheckinDate(date);
 const shift=(date,n)=>{const value=parse(date);value.setDate(value.getDate()+n);return iso(value)};
 const mood=date=>{
  const value=wellbeingEntry(date).mood;
  return Number.isInteger(value)&&value>=1&&value<=5?value:0;
 };
 const moodText=date=>moodLevels()[mood(date)-1]||'Sem registro';
 const duration=sec=>sec<60?Math.round(sec)+' s':sec<3600?Math.floor(sec/60)+' min':dur(sec);
 const button=(id,caption,icon,disabled=false)=>`<button type="button" id="${id}" aria-label="${caption}" title="${caption}" ${disabled?'disabled':''}>${icon}</button>`;
 const chevron=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>`;

 // Index the year once. A session and its related habit check count as one
 // activity. Additional sessions still appear separately in the day details.
 function yearData(year){
  const index=new Map(),prefix=year?year+'-':'';
  const get=date=>{
   if(typeof date!=='string'||!date.startsWith(prefix)||!valid(date))return;
   if(!index.has(date))index.set(date,{actions:new Set(),checks:new Set(),sessions:[],tasks:[],events:[],due:[],money:[],seconds:new Map()});
   return index.get(date);
  };
  for(const [key,done] of Object.entries(db.checks)){
   if(done!==true||key[10]!=='|')continue;
   const day=get(key.slice(0,10)),id=key.slice(11);
   if(day){day.checks.add(id);day.actions.add('activity:'+id)}
  }
  for(const s of db.sessions){
   const day=get(s.date);
   if(!day||!(s.seconds>0))continue;
   day.sessions.push(s);
   day.seconds.set(s.habit,(day.seconds.get(s.habit)||0)+s.seconds);
   day.actions.add('activity:'+s.habit);
  }
  for(const [date,well] of Object.entries(db.wellbeing||{})){
   if(mood(date))get(date)?.actions.add('mood');
   if(Number.isFinite(well.sleepMinutes))get(date)?.actions.add('sleep');
  }
  for(const [date,entry] of Object.entries(db.diary||{}))if(entry.body?.trim())get(date)?.actions.add('diary');
  for(const date of Object.keys(db.dailyCheckins||{}))get(date)?.actions.add('checkin');
  for(const task of personalTasks()){
   if(task.done&&task.completedOn){
    const day=get(task.completedOn);
    if(day){day.tasks.push(task);day.actions.add('task:'+task.id)}
   }
   if(!task.done||task.due!==task.completedOn)get(task.due)?.due.push(task);
  }
  for(const event of db.events)get(event.date)?.events.push(event);
  for(const entry of db.money){
   const day=get(entry.paid?entry.actualDate||entry.date:entry.date);
   if(day){day.money.push(entry);if(entry.paid)day.actions.add('money:'+entry.id)}
  }
  return index;
 }
 function description(date,day){
  const count=day?.actions.size||0;
  if(mode==='mood')return moodText(date);
  return count?numberOf(count,'registro','registros'):day?'Só planejamento':'Sem registros';
 }
 function mapHTML(year,index){
  const start=parse(year+'-01-01'),offset=start.getDay(),last=parse(year+'-12-31');
  const days=Math.round((last-start)/86400000)+1,weeks=Math.ceil((days+offset)/7),end=today();
  let cells='',labels='',total=0;
  for(let i=0;i<days;i++){
   const date=shift(year+'-01-01',i),column=Math.floor((i+offset)/7)+1,row=(i+offset)%7+2;
   const day=index.get(date),future=date>end,active=date===selected;
   if(date.endsWith('-01')){
    const m=Number(date.slice(5,7))-1;
    labels+=`<span class="map-month" style="grid-column:${column}/span 3">${monthNames[m]}</span>`;
   }
   const count=day?.actions.size||0,level=mode==='mood'?mood(date)||0:Math.min(4,count);
   if(!future&&level)total++;
   const label=longDate(date)+' · '+(future?'Data futura':description(date,day));
   cells+=`<button type="button" class="map-cell lv${future?0:level}" data-day="${date}" style="grid-row:${row};grid-column:${column}" aria-label="${label}" tabindex="${active?0:-1}" aria-pressed="${active}" ${date===end?'aria-current="date"':''} ${future?'disabled':''}></button>`;
  }
  const legend=mode==='mood'?moodLevels():['Sem registros','1','2','3','4 ou mais'];
  const counts=numberOf(total,'dia','dias')+(mode==='mood'?' com humor registrado':' com registros');
  return `<section class="year-map dark-panel" data-view="${mode}" aria-label="Mapa de ${year}">
   <div class="map-top"><h2>${counts}</h2>
    <div class="map-switch" role="group" aria-label="Colorir por">
    <button type="button" id="map-activity" aria-pressed="${mode==='activity'}">${uiIcon('chart')}Atividade</button>
    <button type="button" id="map-mood" aria-pressed="${mode==='mood'}">${uiIcon('heart')}Humor</button></div>
   </div>
   <div class="map-wrap">
    <div class="map-weekdays" aria-hidden="true">${weekdays.map((label,i)=>`<span style="grid-row:${i+2}">${i%2?label:''}</span>`).join('')}</div>
    <div class="map-scroll"><div class="map-matrix" role="group" aria-label="Dias de ${year}. Use as setas para navegar." style="--weeks:${weeks}">${labels}${cells}</div></div>
   </div>
   <div class="map-bottom">
    <span class="map-hint" aria-hidden="true"><span class="map-desktop">Selecione um dia para ver o resumo</span><span class="map-touch">Deslize para ver outros meses</span></span>
    <div class="map-legend">${legend.map((label,i)=>`<span><i class="lv${mode==='mood'?i+1:i}"></i>${label}</span>`).join('')}</div>
   </div>
  </section>`;
 }
 function face(value){
  const mouths=['M7 18q5-7 10 0','M8 16q4-3 8 0','M8 15h8','M8 15q4 4 8 0','M7 14q5 8 10 0Z'];
  if(!value)return uiIcon('heart');
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M8 9h.1M16 9h.1${mouths[value-1]}"/></svg>`;
 }
 function group(icon,title,items){
  if(!items.length)return '';
  return `<section class="day-group"><h3>${uiIcon(icon)}${title}</h3><ul>${items.map(x=>`<li>${x}</li>`).join('')}</ul></section>`;
 }
 function sessionRow(s){
  const name=s.name||habit(s.habit,s.date)?.name||({game:'Videogame',social:'Redes sociais'}[s.habit]||'Atividade');
  const distance=Number(s.distance);
  const exercises=(s.exercises||[]).map(x=>typeof x==='string'?x:[x.name,x.sets,x.reps,x.load].filter(Boolean).join(' · '));
  return `<div class="day-line"><b>${esc(name)}</b><span>${distance>0?distance.toLocaleString('pt-BR')+' km · ':''}${duration(s.seconds)}</span></div>
   ${s.notes?`<p>${esc(s.notes)}</p>`:''}
   ${exercises.length?`<details><summary>Exercícios</summary><p>${exercises.map(esc).join('<br>')}</p></details>`:''}`;
 }
 function dayHTML(date,record){
  const day=record||{checks:[],sessions:[],tasks:[],events:[],due:[],money:[]};
  const d=parse(date),entry=diaryEntry(date),well=wellbeingEntry(date),reviewed=!!db.dailyCheckins?.[date];
  const checked=new Set(day.checks);
  for(const [id,seconds] of day.seconds||[]){
   const h=habit(id,date);
   if(h?.minutes&&seconds>=h.minutes*60&&db.checks[date+'|'+id]!==false)checked.add(id);
  }
  const done=[...checked].map(id=>`<span class="day-check">${uiIcon('habit')}${esc(habit(id,date)?.name||'Hábito arquivado')}</span>`);
  const spent=day.sessions.reduce((s,x)=>s+x.seconds,0);
  const activity=group('habitos','Hábitos concluídos',done)+
   group('treinos','Treinos e sessões',day.sessions.map(sessionRow))+
   group('tarefas','Tarefas concluídas',day.tasks.map(t=>esc(t.title)))+
   group('agenda','Agenda',day.events.slice().sort((a,b)=>(a.time||'').localeCompare(b.time||'')).map(e=>`<b>${esc(e.title)}</b><p>${[e.time||'Dia inteiro',e.place,e.notes].filter(Boolean).map(esc).join(' · ')}</p>`))+
   group('checkin','Tarefas com prazo neste dia',day.due.map(t=>`${esc(t.title)}<p>${!t.done?'Pendente':t.completedOn?'Concluída em '+parse(t.completedOn).toLocaleDateString('pt-BR'):'Concluída, sem data de conclusão registrada'}</p>`));
  const finance=day.money.length?`<details class="day-money"><summary>${uiIcon('wallet')}Financeiro · ${numberOf(day.money.length,'lançamento','lançamentos')}</summary>${day.money.map(m=>`<div class="day-line"><span>${esc(m.title)} · ${m.paid?(m.type==='in'?'Recebido':'Pago'):'Pendente'}</span><b>${esc(money(m.value))}</b></div>`).join('')}</details>`:'';
  return `<section class="day-log card" aria-labelledby="map-date-title">
   <div class="day-head"><div class="day-stamp"><b>${String(d.getDate()).padStart(2,'0')}</b>${monthNames[d.getMonth()]}</div>
   <div><h2 id="map-date-title" aria-live="polite">${longDate(date)}</h2><span class="sub">${reviewed?'Check-in concluído':record?.actions.size?'Check-in em aberto':'Sem check-in'}${spent?' · '+duration(spent)+' em sessões':''}</span></div>
   <div class="day-nav">${button('map-prev','Dia anterior',chevron,date==='1000-01-01')}${button('map-next','Próximo dia',chevron,date>=today())}</div></div>
   <div class="day-columns"><div>
    <div class="day-well"><div><span class="mood-icon lv${mood(date)}">${face(mood(date))}</span><div>Humor<strong>${moodText(date)}</strong></div></div>
    <div><span class="mood-icon">${uiIcon('bemestar')}</span><div>Sono<strong>${Number.isFinite(well.sleepMinutes)?sleepLabel(well.sleepMinutes):'Sem registro'}</strong></div></div></div>
    <button class="day-review" id="map-review">${uiIcon('checkin')}${reviewed?'Rever check-in':'Fazer check-in'}</button>
    <section class="day-diary"><h3>${uiIcon('diario')}Diário</h3>${entry.title?`<b>${esc(entry.title)}</b>`:''}<p>${esc(entry.body||'Nenhuma anotação salva neste dia.')}</p><button id="map-diary">${entry.body?'Abrir no diário':'Escrever no diário'}</button></section>
   </div><div>${activity||(!finance?`<div class="day-blank">${uiIcon('mapa')}<h3>${record?.actions.size?'Sem atividades registradas':'Dia sem registros'}</h3><p>Use o check-in para registrar como foi o dia.</p></div>`:'')}${finance}</div></div>
  </section>`;
 }
 let currentIndex;
 function pageHTML(){
  if(account!==diaryAccount()||!valid(selected)){account=diaryAccount();selected=today();mode='activity'}
  shownDay=today();
  const year=Number(selected.slice(0,4));
  currentIndex=yearData(year);
  return `<div class="map-page">
   <div class="pagehead"><div><h1>Mapa do ano</h1></div>
   <div class="map-years">${button('map-back','Ano anterior',chevron,year===1000)}<strong>${year}</strong>${button('map-forward','Próximo ano',chevron,year===now().getFullYear())}</div></div>
   ${mapHTML(year,currentIndex)}
   <div class="map-jump">
    <button id="map-today">Hoje</button>
    <button id="map-last">Último registro</button>
    <label>Ir para<input type="date" aria-label="Ir para a data" min="1000-01-01" max="${today()}" value="${selected}" id="map-date"></label>
   </div>
   <div id="day-details">${dayHTML(selected,currentIndex.get(selected))}</div>
   <details class="map-help"><summary>Como são calculadas as cores?</summary><p>Na visão de atividade, cada hábito ou tipo de sessão conta uma vez por dia. Uma corrida e a marcação do hábito de correr, por exemplo, ocupam um único registro. Sono, humor, diário, check-in, tarefas concluídas com data e lançamentos pagos ou recebidos também contam. Compromissos e prazos ficam no resumo, sem aumentar a intensidade.</p><p>Na visão de humor, a cor representa apenas o humor que você registrou. Um dia vazio continua disponível para consulta e preenchimento. Os dias futuros ficam bloqueados.</p></details>
  </div>`;
 }
 function reveal(focus){
  const scroller=document.querySelector('.map-scroll'),cell=document.querySelector('.map-cell[aria-pressed=true]');
  if(!scroller||!cell)return;
  const x=cell.getBoundingClientRect(),box=scroller.getBoundingClientRect();
  if(x.left<box.left+4||x.right>box.right-4)scroller.scrollLeft+=x.left-box.left-box.width/2+x.width/2;
  if(focus)cell.focus({preventScroll:true});
 }
 function replacePage(focusId){
  const content=document.querySelector('#content');
  content.innerHTML=pageHTML();mounted();
  const el=focusId&&document.getElementById(focusId);
  if(el&&!el.disabled)el.focus({preventScroll:true});
 }
 function choose(date,byKey=false){
  if(!valid(date))return;
  const last=selected;selected=date;
  if(date.slice(0,4)!==last.slice(0,4)){
   replacePage();reveal(byKey);return;
  }
  for(const key of [last,selected]){
   const cell=document.querySelector(`[data-day="${key}"]`);
   cell.setAttribute('aria-pressed',String(key===selected));cell.tabIndex=key===selected?0:-1;
  }
  const panel=document.getElementById('day-details'),active=document.activeElement;
  const focusId=panel.contains(active)&&active.id;
  document.getElementById('map-date').value=selected;
  panel.innerHTML=dayHTML(selected,currentIndex.get(selected));
  if(focusId)document.getElementById(focusId)?.focus({preventScroll:true});
  reveal(byKey);
 }
 function changeYear(step){
  const year=parse(selected).getFullYear()+step;
  if(year<1000||year>now().getFullYear())return;
  const idx=yearData(year),last=[...idx.keys()].filter(d=>idx.get(d).actions.size).sort().at(-1);
  selected=year===now().getFullYear()?today():last||year+'-12-31';
  replacePage(step===1?'map-forward':'map-back');
 }
 function mounted(){
  const root=document.querySelector('.map-page');
  if(!root){currentIndex=null;return}
  const hint=root.querySelector('.map-hint'),matrix=root.querySelector('.map-matrix');
  const originalHint=hint.innerHTML;
  function showHint(e){
   const cell=e.target.closest('.map-cell');
   if(cell&&!cell.disabled)hint.textContent=cell.getAttribute('aria-label');
   else hint.innerHTML=originalHint;
  }
  matrix.onpointerover=e=>{if(e.pointerType==='mouse')showHint(e)};
  matrix.onfocusin=showHint;
  matrix.onpointerleave=matrix.onfocusout=()=>hint.innerHTML=originalHint;
  root.onclick=e=>{
   const b=e.target.closest('button');if(!b||b.disabled)return;
   if(b.dataset.day){choose(b.dataset.day);return}
   switch(b.id){
    case 'map-back':changeYear(-1);break;
    case 'map-forward':changeYear(1);break;
    case 'map-activity':case 'map-mood':mode=b.id.slice(4);replacePage(b.id);break;
    case 'map-today':choose(today());break;
    case 'map-last':{
     const dates=mode==='mood'?Object.keys(db.wellbeing||{}).filter(d=>valid(d)&&mood(d)):
      [...yearData()].filter(([,day])=>day.actions.size).map(([date])=>date);
     const latest=dates.sort().at(-1);
     if(latest)choose(latest);else toast(mode==='mood'?'Ainda não há registros de humor.':'Ainda não há registros.');break;
    }
    case 'map-prev':choose(shift(selected,-1));break;
    case 'map-next':choose(shift(selected,1));break;
    case 'map-review':openCheckin(selected);break;
    case 'map-diary':diaryDate=selected;diaryNotice='';location.hash='diario';break;
   }
  };
  root.onkeydown=e=>{
   if(!e.target.dataset.day)return;
   const delta={ArrowLeft:-7,ArrowRight:7,ArrowUp:-1,ArrowDown:1}[e.key];
   if(delta){e.preventDefault();choose(shift(e.target.dataset.day,delta),true)}
  };
  document.getElementById('map-date').onchange=e=>{
   const date=e.target.value;
   if(valid(date))choose(date);else{e.target.value=selected;toast('Escolha uma data válida até hoje.')}
  };
  reveal(false);
 }
 window.habbitMapPage=pageHTML;
 window.habbitMapMounted=mounted;
 const rollover=()=>{
  if(!document.querySelector('.map-page')||shownDay===today())return;
  if(selected===shownDay)selected=today();
  replacePage();
 };
 setInterval(rollover,60000);
 window.addEventListener('focus',rollover);
 window.addEventListener('resize',()=>{if(document.querySelector('.map-page'))reveal(false)});
 document.addEventListener('DOMContentLoaded',()=>{
  if(window.habbitAuthReady)window.habbitAuthReady.then(()=>reveal(false));
  else if(page==='mapa')render();
 });
})();

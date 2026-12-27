const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const source=fs.readFileSync(process.env.HABBIT_APP||path.join(__dirname,'../docs/app.js'),'utf8');
const fixture=()=>({
  habits:[{id:'2',name:'Leitura fictícia',icon:'▤',days:[1,3],target:2,minutes:15}],
  plans:{'2026-12-21':[{id:'2',name:'Leitura fictícia',days:[1,3],target:2,minutes:15}]},
  checks:{'2026-12-21|2':true},sessions:[{id:'session',habit:'2',date:'2026-12-21',seconds:900}],
  events:[{id:'event',title:'Evento fictício',date:'2026-12-21',time:'',place:'',notes:''}],
  money:[{id:'money',title:'Conta fictícia',type:'out',date:'2026-12-21',value:10,paid:false}],
  workouts:[{id:'workout',name:'Treino fictício',exercises:['Supino | 3 | 10 | 5 kg',{name:'Remada',sets:'3',reps:'10',load:'5 kg'}]}],
  goals:{reading:300,ratio:20},initial:25,created:'2026-12-21'
});
function context(){
  const key='habbit-v2:account-test',previous={...fixture(),timer:{habit:'2',elapsed:17,start:null}};
  const events=[],elements=new Map(),storage=new Map([[key,JSON.stringify(previous)]]);
  const el=s=>{
    if(!elements.has(s))elements.set(s,{innerHTML:'',textContent:'',style:{},classList:{toggle(){}},dataset:{},setAttribute(){},append(){},prepend(){},insertAdjacentHTML(){},remove(){}});
    return elements.get(s);
  };
  let failWrite=false,accept=true,renderFails=false,failSync=false;
  const ctx=vm.createContext({
    Date,JSON,crypto:webcrypto,location:{hash:'#inicio'},
    window:{addEventListener(){},habbitStorageKey:key,habbitOnSave(){events.push('sync');if(failSync)throw Error('sync indisponível')},habbitUpdateLayout(){events.push('render');if(renderFails){renderFails=false;throw Error('render') }}},
    document:{querySelector:el,querySelectorAll:()=>[],body:el('body'),createElement:el,addEventListener(){}},
    localStorage:{getItem:k=>storage.get(k)??null,setItem(k,v){if(k===key){events.push('write');if(failWrite)throw Error('quota')}storage.set(k,v)}},
    setInterval(){},setTimeout(){},clearTimeout(){},alert(){},confirm(){events.push('confirm');return accept},
    fetch(){throw Error('Rede proibida em teste')}
  });
  vm.runInContext(source,ctx);
  events.length=0;
  const snapshot=()=>vm.runInContext('JSON.stringify({db,timer})',ctx);
  const runFile=async (text)=>{ctx.file={text};await vm.runInContext('restore({target:{files:[file]}})',ctx);return el('#toast').textContent};
  const run=(candidate)=>runFile(async()=>JSON.stringify(candidate));
  return {ctx,events,storage,key,snapshot,run,runFile,failWrite:()=>failWrite=true,cancel:()=>accept=false,failRender:()=>renderFails=true,failSync:()=>failSync=true};
}
for(const [name,change] of [
  ['plano semanal nulo',v=>v.plans['2026-12-21']=null],
  ['plano futuro malformado',v=>v.plans['2099-01-01']=[null]],
  ['hábitos sem dias',v=>delete v.habits[0].days],
  ['sessão sem data',v=>delete v.sessions[0].date],
  ['lançamento inválido',v=>v.money[0].value='abc'],
  ['treino sem exercícios',v=>delete v.workouts[0].exercises],
  ['tarefas pessoais inválidas',v=>v.personalTasks=[{id:'task',title:'Teste',subtasks:[null]}]],
  ['sono e humor inválido',v=>v.wellbeing={'2026-12-21':null}],
  ['temporizador inválido',v=>v.timer={habit:'2',elapsed:0,start:null,countdown:'oops'}],
  ['mapa de marcações inválido',v=>v.checks=[]]
]){
  test('rejeita '+name+' sem alterar nem sincronizar os dados anteriores',async()=>{
    const h=context(),before=h.snapshot(),stored=h.storage.get(h.key),candidate=fixture();change(candidate);
    assert.equal(await h.run(candidate),'Arquivo de backup inválido.');
    assert.equal(h.storage.get(h.key),stored);
    assert.equal(h.snapshot(),before);
    assert.deepEqual(h.events,[]);
  });
}
test('backup válido sem campos opcionais é salvo após renderizar e só depois sincronizado',async()=>{
  const h=context(),candidate=fixture();
  assert.equal(await h.run(candidate),'Backup restaurado.');
  assert.deepEqual(h.events,['confirm','render','write','sync']);
  assert.deepEqual(JSON.parse(h.storage.get(h.key)),{...candidate,timer:{habit:'2',elapsed:0,start:null}});
});
test('backup válido preserva dados opcionais e formatos legados de exercício',async()=>{
  const h=context(),candidate={...fixture(),homeLayout:[{id:'habits',visible:true}],wellbeing:{'2026-12-21':{sleepMinutes:420,mood:4}},dailyCheckins:{'2026-12-21':{reviewedAt:'2026-12-21T15:00:00Z'}},diary:{'2026-12-21':{title:'Dia',body:'Texto fictício'}},personalTasks:[{id:'task',title:'Tarefa',due:'',subtasks:[{title:'Etapa',done:false}],done:false}],challengePlans:{'2026-12-21':20},workoutDrafts:{workout:{completed:{'0|0':true},started:100}},timer:{habit:'2',elapsed:75,start:null,countdown:{habit:'2',duration:120,elapsed:30,start:null,finished:false},rest:{duration:30,remaining:20,start:null,finished:false}}};
  assert.equal(await h.run(candidate),'Backup restaurado.');
  assert.deepEqual(JSON.parse(h.storage.get(h.key)),candidate);
});
test('cancelar não altera nem sincroniza dados',async()=>{
  const h=context(),before=h.snapshot(),stored=h.storage.get(h.key);h.cancel();
  await h.run(fixture());
  assert.equal(h.snapshot(),before);assert.equal(h.storage.get(h.key),stored);assert.deepEqual(h.events,['confirm']);
});
test('erro na renderização restaura a memória e não persiste nem sincroniza',async()=>{
  const h=context(),before=h.snapshot(),stored=h.storage.get(h.key);h.failRender();
  assert.notEqual(await h.run(fixture()),'Backup restaurado.');
  assert.equal(h.snapshot(),before);assert.equal(h.storage.get(h.key),stored);
  assert(!h.events.includes('write'));assert(!h.events.includes('sync'));
});
test('erro de armazenamento restaura a memória e não sincroniza',async()=>{
  const h=context(),before=h.snapshot(),stored=h.storage.get(h.key);h.failWrite();
  assert.notEqual(await h.run(fixture()),'Backup restaurado.');
  assert.equal(h.snapshot(),before);assert.equal(h.storage.get(h.key),stored);assert(!h.events.includes('sync'));
});
test('falha no aviso de sincronização não invalida backup já gravado',async()=>{
  const h=context();h.failSync();const candidate=fixture();
  assert.match(await h.run(candidate),/sincroniz/i);
  assert.deepEqual(JSON.parse(h.storage.get(h.key)),{...candidate,timer:{habit:'2',elapsed:0,start:null}});
});

test('JSON truncado é rejeitado sem confirmação, escrita ou sincronização',async()=>{
  const h=context(),before=h.snapshot(),stored=h.storage.get(h.key);
  assert.equal(await h.runFile(async()=>'{"habits":['),'Arquivo de backup inválido.');
  assert.equal(h.snapshot(),before);assert.equal(h.storage.get(h.key),stored);assert.deepEqual(h.events,[]);
});
test('arquivo anterior sem minutos opcionais aceita hábitos arquivados e planos históricos',async()=>{
  const h=context(),candidate=fixture();
  candidate.habits[0].archivedOn='2026-12-22';delete candidate.habits[0].minutes;
  delete candidate.plans['2026-12-21'][0].minutes;
  delete candidate.sessions[0].id;
  candidate.timer=null;
  assert.equal(await h.run(candidate),'Backup restaurado.');
  assert.deepEqual(JSON.parse(h.storage.get(h.key)),{...candidate,timer:{habit:'2',elapsed:0,start:null}});
});
test('mudança de conta durante leitura assíncrona cancela a importação para a nova conta',async()=>{
  const h=context(),before=h.snapshot(),stored=h.storage.get(h.key);
  assert.match(await h.runFile(async()=>{h.ctx.window.habbitStorageKey='other-account';return JSON.stringify(fixture())}),/conta mudou/i);
  assert.equal(h.snapshot(),before);assert.equal(h.storage.get(h.key),stored);assert(!h.storage.has('other-account'));assert.deepEqual(h.events,[]);
});
test('restaurar na tela do diário não grava o formulário anterior como rascunho da versão restaurada',async()=>{
  const h=context(),date=vm.runInContext('today()',h.ctx);
  vm.runInContext("page='diario';diaryDate=today()",h.ctx);
  const selector=h.ctx.document.querySelector;
  h.ctx.document.querySelector=s=>s==='#diary-form'?{dataset:{date,account:h.key},querySelector:()=>({value:'Texto da versão anterior'})}:selector(s);
  const candidate={...fixture(),diary:{[date]:{title:'Novo título',body:'Novo texto fictício',updatedAt:new Date().toISOString()}}};
  const draftKey=vm.runInContext('diaryDraftKey(today())',h.ctx);
  assert.equal(await h.run(candidate),'Backup restaurado.');
  assert(!h.storage.has(draftKey));
  assert.equal(JSON.parse(h.storage.get(h.key)).diary[date].body,'Novo texto fictício');
});
test('rollback na tela do diário não captura formulário de versão provisória',async()=>{
  const h=context(),date=vm.runInContext('today()',h.ctx);
  vm.runInContext("page='diario';diaryDate=today()",h.ctx);
  const selector=h.ctx.document.querySelector;
  h.ctx.document.querySelector=s=>s==='#diary-form'?{dataset:{date,account:h.key},querySelector:()=>({value:'Texto fictício de formulário'})}:selector(s);
  const draftKey=vm.runInContext('diaryDraftKey(today())',h.ctx);
  h.failRender();
  assert.notEqual(await h.run(fixture()),'Backup restaurado.');
  assert(!h.storage.has(draftKey));
  assert(!h.events.includes('sync'));
});
test('restaurar no check-in não captura os campos visíveis da versão anterior',async()=>{
  const h=context(),date=vm.runInContext('today()',h.ctx);
  vm.runInContext("page='checkin';checkinDate=today()",h.ctx);
  const selector=h.ctx.document.querySelector;
  h.ctx.document.querySelector=s=>s==='#daily-checkin-form'?{dataset:{date}}:selector(s);
  h.ctx.FormData=function(){return [['hours','2'],['sleepMinutes','15'],['mood','1']]};
  const candidate={...fixture(),wellbeing:{[date]:{sleepMinutes:420,mood:5}}};
  assert.equal(await h.run(candidate),'Backup restaurado.');
  assert.equal(vm.runInContext('Object.keys(checkinDrafts).length',h.ctx),0);
  assert.equal(vm.runInContext('checkinValues(today()).hours',h.ctx),'7');
});

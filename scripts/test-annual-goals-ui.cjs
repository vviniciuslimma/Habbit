const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const root=path.resolve(process.env.HABBIT_UI_ROOT||'dist');
const server=http.createServer((req,res)=>{const name=req.url.split('?')[0];const file=path.join(root,name==='/'?'index.html':name);if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}try{res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.ttf')?'font/ttf':'text/html');res.end(fs.readFileSync(file));}catch{res.writeHead(404).end();}});
let browser;
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1366,height:900}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const me=randomUUID(),space={id:randomUUID(),partner_name:'Vitória'},goals=[],histories={};let failNext=false,listGate=null,historyGate=null,saveGate=null,dropAfterSave=false;
 await page.exposeFunction('goalsTestRequest',async(action,data={})=>{
  if(failNext&&action==='save'){failNext=false;throw Error('Esta meta foi atualizada em outro aparelho. Revise a versão mais recente antes de salvar.');}
  if(action==='list'){const snapshot={me,space,year:2027,goals:structuredClone(goals)};if(listGate){const gate=listGate;listGate=null;gate.started();await gate.wait;}return snapshot;}
  if(action==='history'){if(historyGate){const gate=historyGate;historyGate=null;gate.started();await gate.wait;}return structuredClone(histories[data.id]||[]);}
  if(action==='save'){
   const existing=goals.find(g=>g.id===(data.id||data.create_id)),before=existing?.details||null;if(existing&&!data.id)return existing;
   const d=structuredClone(data.details),done=d.mode==='steps'?d.steps.every(s=>s.done):d.current>=d.target,active=d.mode==='steps'?d.steps.some(s=>s.done):d.current>0;
   d.status=done?'done':active||d.status==='active'||d.status==='done'?'active':'planned';
   const g={id:existing?.id||data.create_id||randomUUID(),scope:data.scope,details:d,revision:(existing?.revision||0)+1,updated_by:me,updated_by_name:'Vini',created_at:new Date().toISOString(),updated_at:new Date().toISOString()};
   if(existing)goals[goals.indexOf(existing)]=g;else goals.unshift(g);
   (histories[g.id]??=[]).unshift({revision:g.revision,actor_name:'Vini',action:before?'progress':'created',before_details:before,after_details:d,created_at:g.updated_at});if(dropAfterSave){dropAfterSave=false;throw Error('Sem conexão. Tente salvar novamente.');}if(saveGate){const gate=saveGate;saveGate=null;gate.started();await gate.wait;}return g;
  }
  throw Error('Unexpected test action '+action);
 });
 await page.addInitScript(()=>{window.habbitGoalsRequest=(...args)=>window.goalsTestRequest(...args);window.habbitDisplayName='Vini';});
 await page.goto(`http://127.0.0.1:${server.address().port}/#desafios`);
 await page.getByRole('heading',{name:'Metas 2027',exact:true}).waitFor({timeout:5000});
 await page.getByRole('button',{name:'Nova meta',exact:true}).click();
 await page.getByLabel('Título da meta').fill('Ler <livros> em 2027');
 await page.getByLabel('Valor da meta').fill('12');
 await page.getByLabel('Unidade').fill('livros');
 dropAfterSave=true;
 await page.getByRole('button',{name:'Salvar meta',exact:true}).click();
 await page.getByRole('alert').filter({hasText:'Sem conexão'}).waitFor();
 assert.equal(await page.getByLabel('Título da meta').inputValue(),'Ler <livros> em 2027');
 await page.getByRole('button',{name:'Salvar meta',exact:true}).click();
 await page.getByRole('heading',{name:'Ler <livros> em 2027'}).waitFor();
 assert.equal(goals.length,1,'Retry duplicated the creation');
 assert.equal(goals[0].scope,'personal');
 await page.getByRole('button',{name:'Atualizar progresso de Ler <livros> em 2027'}).click();
 await page.getByLabel('Valor atual').fill('3');
 await page.getByRole('button',{name:'Salvar progresso',exact:true}).click();
 await page.getByText('25%',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Histórico de Ler <livros> em 2027'}).click();
 await page.getByRole('heading',{name:'Histórico da meta'}).waitFor();
 await page.getByText('Vini',{exact:true}).first().waitFor();
 await page.getByRole('button',{name:'Fechar janela'}).click();
 await page.getByRole('button',{name:'Nossas metas',exact:true}).click();
 await page.getByText('Vocês ainda não criaram uma meta juntos.').waitFor();
 await page.getByRole('button',{name:'Nova meta',exact:true}).click();
 await page.getByLabel('Título da meta').fill('Nossa viagem');
 await page.getByLabel('Como acompanhar').selectOption('steps');
 await page.getByLabel('Etapa 1',{exact:true}).fill('Escolher destino');
 await page.getByRole('button',{name:'Adicionar etapa'}).click();
 await page.getByLabel('Etapa 2',{exact:true}).fill('Reservar hospedagem');
 await page.getByRole('button',{name:'Salvar meta',exact:true}).click();
 assert.equal(goals[0].scope,'shared');
 await page.getByRole('button',{name:'Atualizar progresso de Nossa viagem'}).click();
 await page.getByLabel('Escolher destino',{exact:true}).check();
 await page.getByRole('button',{name:'Salvar progresso',exact:true}).click();
 await page.getByText('50%',{exact:true}).waitFor();
 // A failed save must retain the typed text and never append fake history.
 await page.getByRole('button',{name:'Editar Nossa viagem',exact:true}).click();
 await page.getByLabel('Título da meta').fill('Nossa viagem revisada');failNext=true;
 await page.getByRole('button',{name:'Salvar meta',exact:true}).click();
 await page.getByRole('alert').filter({hasText:'atualizada em outro aparelho'}).waitFor();
 assert.equal(await page.getByLabel('Título da meta').inputValue(),'Nossa viagem revisada');
 assert.equal(goals[0].details.title,'Nossa viagem');
 await page.getByRole('button',{name:'Fechar janela'}).click();
 await page.getByLabel('Filtrar por situação').selectOption('done');
 await page.getByText('Nenhuma meta com esses filtros.').waitFor();
 await page.getByLabel('Filtrar por situação').selectOption('all');
 // A pre-write list must never replace a successfully saved goal.
 let releaseList,startList;
 const listStarted=new Promise(resolve=>startList=resolve);
 listGate={started:startList,wait:new Promise(resolve=>releaseList=resolve)};
 const oldList=page.evaluate(()=>habbitGoalsRefresh(true));await listStarted;
 await page.getByRole('button',{name:'Editar Nossa viagem',exact:true}).click();
 await page.getByLabel('Título da meta').fill('Nossa viagem atualizada');
 await page.getByRole('button',{name:'Salvar meta',exact:true}).click();
 await page.locator('#modal').waitFor({state:'hidden'});releaseList();await oldList;
 await page.getByRole('heading',{name:'Nossa viagem atualizada',exact:true}).waitFor({timeout:3000});
 // Closing one history and opening another must ignore the older response.
 let releaseHistory,startHistory;
 const historyStarted=new Promise(resolve=>startHistory=resolve);
 historyGate={started:startHistory,wait:new Promise(resolve=>releaseHistory=resolve)};
 const privateId=goals.find(g=>g.scope==='personal').id,sharedId=goals.find(g=>g.scope==='shared').id;
 const oldHistory=page.evaluate(id=>habbitGoalHistory(id),privateId);await historyStarted;
 await page.getByRole('button',{name:'Fechar janela'}).click();
 await page.evaluate(id=>habbitGoalHistory(id),sharedId);
 releaseHistory();await oldHistory;
 await page.locator('#goal-history-content').getByRole('heading',{name:'Nossa viagem atualizada',exact:true}).waitFor({timeout:3000});
 await page.getByRole('button',{name:'Fechar janela'}).click();
 // Escape cannot discard an operation whose result is still pending.
 let releaseSave,startSave;
 const saveStarted=new Promise(resolve=>startSave=resolve);
 saveGate={started:startSave,wait:new Promise(resolve=>releaseSave=resolve)};
 await page.getByRole('button',{name:'Editar Nossa viagem atualizada',exact:true}).click();
 await page.getByLabel('Título da meta').fill('Viagem de 2027');
 await page.getByRole('button',{name:'Salvar meta',exact:true}).click();await saveStarted;
 await page.keyboard.press('Escape');assert(await page.locator('#modal').isVisible(),'Escape discarded pending save');
 releaseSave();await page.locator('#modal').waitFor({state:'hidden'});
 await page.getByRole('heading',{name:'Viagem de 2027',exact:true}).waitFor();
 // Responsive layout and both themes; no page-level horizontal overflow.
 for(const width of [1366,768,390,320]){
  await page.setViewportSize({width,height:900});
  for(const theme of ['light','dark']){
   await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`Overflow at ${width}/${theme}`);
  }
 }
 await page.setViewportSize({width:1366,height:900});
 await page.screenshot({path:'/tmp/habbit-metas-2027-desktop.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});
 await page.screenshot({path:'/tmp/habbit-metas-2027-mobile.png',fullPage:true});
 // Lavender: infer only complete schedules and calculate net changes by month, independently per scope.
 await page.clock.setFixedTime(new Date('2027-01-14T16:00:00Z'));
 const sample=(title,notes,target,current)=>({id:randomUUID(),revision:2,scope:'personal',updated_at:'2027-01-14T16:00:00Z',
  details:{title,category:'Saúde',mode:'number',current,target,unit:'unidades',status:'active',notes}});
 const months='Janeiro Fevereiro Março Abril Maio Junho Julho Agosto Setembro Outubro Novembro Dezembro'.split(' ');
 const gym=sample('Musculação',months.map((name,i)=>`${name}: ${i<6?5:7} treinos`).join('\n'),72,6);
 const books=sample('Ler livros','Ler 2 livros por mês.',24,1);
 const incomplete=sample('Corrida','Janeiro: 6 treinos',100,3);
 const change=(dt,prev,current)=>({created_at:dt,before_details:{mode:'number',current:prev},after_details:{mode:'number',current}});
 histories[gym.id]=[change('2027-02-11T15:00:00Z',4,6),change('2027-01-11T15:00:00Z',0,4)];
 histories[books.id]=[change('2027-01-11T15:00:00Z',0,1)];
 goals.push(gym,books,incomplete);
 await page.getByRole('button',{name:'Minhas metas'}).click();
 await page.evaluate(()=>habbitGoalsRefresh(true));
 await page.getByText('4 / 5',{exact:true}).waitFor({timeout:3000});
 assert.equal(await page.locator('.pulse-row').count(),2);
 await page.getByRole('button',{name:'Registrar avanço em Ler livros'}).click();
 assert.equal(await page.getByLabel('Novo total anual').inputValue(),'2');
 await page.getByRole('button',{name:'Fechar janela'}).click();
 assert.equal(books.details.current,1);
 await page.locator('#month-next').click();
 await page.getByText('2 / 5',{exact:true}).waitFor({timeout:3000});
 assert.equal(await page.locator('.pulse-row button').count(),0);
 await page.getByRole('button',{name:'Nossas metas'}).click();
 assert.equal(await page.locator('#goal-month').count(),0);
 await page.getByRole('button',{name:'Minhas metas'}).click();
 // Session-linked goals use workout dates, including pending local changes.
 await page.locator('#month-prev').click();
 gym.workout_habit='0';gym.workout_months=[4,2,...Array(10).fill(0)];
 const runner=sample('Correr durante o ano','6 corridas por mês.',72,0);
 runner.workout_habit='1';runner.workout_months=Array(12).fill(0);
 goals.push(runner);
 await page.evaluate(()=>habbitGoalsRefresh(true));
 await page.getByRole('button',{name:'Editar Musculação',exact:true}).click();
 for(const key of ['current','mode','status','unit'])assert(await page.locator(`#form [name="${key}"]`).isDisabled());
 await page.getByRole('button',{name:'Fechar janela'}).click();
 await page.evaluate(()=>{
  db.sessions=[];
  for(let i=0;i<6;i++)db.sessions.push({id:'fixture'+i,date:i<4?'2027-01-02':'2027-02-02',habit:'0',seconds:600});
  window.habbitDocumentPending=()=>true;
 });
 await page.getByRole('button',{name:'Registrar treino de corrida',exact:true}).click();
 await page.locator('#form [name="distance"]').fill('5');
 await page.locator('#form [name="minutes"]').fill('30');
 await page.locator('#form [type="submit"]').click();
 await page.getByText('1 / 6',{exact:true}).waitFor({timeout:3000});
 await page.getByRole('button',{name:'Registrar treino de musculação',exact:true}).click();
 await page.getByRole('heading',{name:'Registrar musculação'}).waitFor({timeout:3000});
 await page.locator('#form [name="minutes"]').fill('45');
 await page.locator('#form [type="submit"]').click();
 await page.getByText('5 / 5',{exact:true}).waitFor({timeout:3000});
 assert.equal(await page.locator('.annual-goal').filter({hasText:'Musculação'}).getByRole('progressbar').getAttribute('aria-valuenow'),'7');
 assert.equal(await page.evaluate(()=>db.sessions.length),8);
 assert.equal(gym.details.current,6,'Manual update posted for linked goal');
 await page.evaluate(()=>{db.sessions.push({...db.sessions.at(-1)});render()});
 assert.equal(await page.locator('.pulse-amount').first().innerText(),'5 / 5');
 await page.evaluate(()=>{db.sessions=db.sessions.slice(0,-2);render()});
 assert.equal(await page.locator('.pulse-amount').first().innerText(),'4 / 5');
 runner.workout_months[0]=1;runner.details.current=1;runner.revision++;
 await page.evaluate(()=>{window.habbitDocumentPending=()=>false;habbitDocumentSynced()});
 await page.getByText('1 de 72 unidades',{exact:true}).waitFor({timeout:3000});
 await page.locator('#month-next').click();
 assert.equal(await page.locator('.pulse-amount').first().innerText(),'2 / 5');
 await page.getByRole('button',{name:'Nossas metas'}).click();
 assert.equal(await page.locator('.goal-identity').filter({hasText:'Automática por treino'}).count(),0);
 await page.getByRole('button',{name:'Minhas metas'}).click();
 console.log('PASS: workout shortcuts, annual/monthly pending counts, de-duplication, removal, sync refresh and manual-edit guard.');
 // All routes must remain usable with the toolbar on mobile, desktop and tablet.
 for(const width of [320,390,768,1024,1366]){
  await page.setViewportSize({width,height:850});
  for(const id of await page.evaluate(()=>links.map(l=>l[0]))){
   await page.evaluate(id=>location.hash=id,id);
   await page.waitForSelector(`body[data-page="${id}"] #content h1`,{timeout:3000});
   for(const theme of ['light','dark']){
    await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`Overflow on ${id}, ${width}/${theme}`);
   }
  }
 }
 await page.locator('.theme-toggle').click();
 assert(await page.evaluate(()=>['light','dark'].includes(localStorage.getItem('habbit-theme'))&&localStorage.getItem('habbit-theme')===document.documentElement.dataset.theme));
 console.log('PASS: monthly targets and deltas, confirmed updates, scope isolation, navigation and both themes on all 12 pages.');
 assert.deepEqual(errors,[]);
 console.log('PASS: private/shared creation, numeric/checklist progress, history, escaped titles, filters, stale form retention and 320–1366px light/dark layouts.');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{await browser?.close();server.close();});

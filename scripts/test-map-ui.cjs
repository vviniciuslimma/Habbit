// Exercise the generated GitHub Pages build, with simulated accounts and no network.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const root=path.resolve('docs');
const base='https://habbit.test/';
const sdk=`window.supabase={createClient(){
 const user={id:sessionStorage.getItem('test-account')||'a'};
 return {auth:{onAuthStateChange(){},async getSession(){return {data:{session:{user}}}},async getUser(){return {data:{user}}}},
  async rpc(name,{p_initial}){return {data:{data:p_initial}}}};
}};`;
function fixture(){
 return {
  habits:[{id:'1',name:'Corrida',days:[1],minutes:20,target:3},{id:'2',name:'Leitura',days:[],minutes:10,target:4}],
  goals:{reading:300,ratio:20},plans:{},initial:0,workouts:[],
  checks:{'2026-12-31|1':true,'2026-12-29|2':false},
  sessions:[{id:'run',date:'2026-12-31',seconds:1800,habit:'1',distance:5,notes:'No parque'},
   {id:'read',date:'2026-12-29',seconds:900,habit:'2'}],
  events:[{id:'event',date:'2026-12-30',time:'12:00',title:'Almoço'}],
  personalTasks:[{id:'old',title:'Antiga',done:true,due:'2026-12-30',subtasks:[]},
   {id:'new',title:'Tarefa de teste',done:false,due:'2026-12-27',subtasks:[]}],
  money:[{id:'expense',title:'Livro',type:'out',paid:true,date:'2026-12-21',actualDate:'2026-12-22',value:20}],
  wellbeing:{'2026-12-26':{sleepMinutes:455,mood:4}},diary:{'2026-12-26':{body:'Domingo <teste>'}}
 };
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({timezoneId:'America/Sao_Paulo',viewport:{width:1366,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(5000);
  await page.clock.setFixedTime(new Date('2027-01-01T01:00:00-03:00'));
  let account='a',revision=1,doc=fixture();
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin+'/'===base){
    const file=path.join(root,url.pathname==='/'?'index.html':url.pathname);
    assert.ok(file.startsWith(root+path.sep));
    return route.fulfill({path:file});
   }
   if(url.hostname==='cdn.jsdelivr.net')return route.fulfill({body:sdk,contentType:'text/javascript'});
   const method=url.pathname.split('/').pop();
   const send=json=>route.fulfill({json,headers:{'Access-Control-Allow-Origin':'*'}});
   if(method==='habbit_account_read')return send({data:doc,revision});
   if(method==='habbit_account_write'){
    const {p_data,p_revision}=route.request().postDataJSON();
    assert.equal(account,'a');assert.equal(p_revision,revision);
    doc=p_data;return send({revision:++revision});
   }
   if(method==='habbit_tasks_list')return send({connections:[],tasks:[]});
   if(method==='habbit_goals')return send({goals:[]});
   errors.push('Unexpected request '+method);return route.abort();
  });
  const ready=()=>page.waitForFunction(()=>!document.body.classList.contains('auth-locked')&&document.querySelector('.syncstatus')?.innerText.includes('Sincronizado'));
  const date=()=>page.inputValue('#map-date');
  const detail=()=>page.innerText('#day-details');
  const cell=d=>page.locator(`[data-day="${d}"]`);
  const openMap=()=>page.click('#nav a[href="#mapa"]');
  await page.goto(base);await ready();
  await page.click('.map-home a[href="#mapa"]');
  assert.equal(await date(),'2027-01-01');
  assert.equal(await page.locator('.map-cell:disabled').count(),364);
  assert.equal(await page.isDisabled('#map-next'),true);
  await page.click('#map-last');
  assert.equal(await date(),'2026-12-31');
  assert.match(await detail(),/5 km · 30 min/);
  assert.match(await cell('2026-12-31').getAttribute('aria-label'),/1 registro$/);
  await cell('2026-12-30').click();
  assert.match(await detail(),/Almoço/);assert.match(await detail(),/sem data de conclusão/);
  assert.match(await cell('2026-12-30').getAttribute('class'),/lv0/);
  await cell('2026-12-29').click();assert.doesNotMatch(await detail(),/Hábitos concluídos/);
  await cell('2026-12-22').click();await page.click('.day-money summary');assert.match(await detail(),/Livro/);
  await page.click('#map-mood');await page.click('#map-last');
  assert.equal(await date(),'2026-12-26');assert.match(await detail(),/7h35/);assert.match(await detail(),/Domingo <teste>/);
  assert.equal(await page.locator('teste').count(),0);
  await page.fill('#map-date','2024-02-29');
  assert.equal(await page.locator('.map-cell').count(),366);
  await cell('2024-02-29').press('ArrowDown');assert.equal(await date(),'2024-03-01');
  await page.fill('#map-date','2026-12-27');await page.click('#map-review');
  assert.equal(await page.getByLabel('Data do check-in').inputValue(),'2026-12-27');
  await page.getByLabel('Tarefa de teste').check();
  await page.fill('#daily-checkin-form [name=hours]','8');
  await page.click('.mood-options label:last-child span');
  await page.click('.checkin-finish button');await openMap();
  assert.equal(await date(),'2026-12-27');assert.match(await detail(),/Muito feliz/);
  assert.match(await detail(),/Tarefas concluídas/);assert.match(await detail(),/Tarefa de teste/);
  assert.match(await cell('2026-12-27').getAttribute('class'),/lv5/);
  await page.click('#map-diary');assert.equal(await page.inputValue('#diary-date'),'2026-12-27');
  await page.fill('#diary-body','Uma nota privada.');await page.click('#diary-save');
  await openMap();assert.match(await detail(),/Uma nota privada/);
  await ready();
  assert.equal(doc.personalTasks[1].completedOn,'2026-12-27');
  assert.equal(doc.diary['2026-12-27'].body,'Uma nota privada.');
  assert.equal(await page.evaluate(()=>validBackup(db)),true);
  await page.reload();await ready();await page.click('#map-back');
  await cell('2026-12-27').click();assert.match(await detail(),/Uma nota privada/);
  await page.click('#map-review');await page.getByLabel('Tarefa de teste').uncheck();
  await openMap();await ready();
  assert.equal(doc.personalTasks[1].completedOn,undefined);
  assert.doesNotMatch(await detail(),/Tarefas concluídas/);
  console.log('PASS: Hoje, last entry, diary, check-in, task dates, sync, leap year and activity counts.');
  for(const width of [320,390,768,860,1024,1366]){
   await page.setViewportSize({width,height:900});
   for(const theme of ['light','dark']){
    await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
    for(const mode of ['activity','mood']){
     await page.click('#map-'+mode);
     assert.ok(await page.evaluate(()=>{
      const box=s=>document.querySelector(s).getBoundingClientRect();
      const cell=box('.map-cell[aria-pressed=true]'),scroll=box('.map-scroll');
      return document.documentElement.scrollWidth<=innerWidth&&cell.left>=scroll.left-1&&cell.right<=scroll.right+1;
     }),width+' '+theme+' '+mode);
    }
   }
  }
  assert.equal(await page.evaluate(()=>JSON.stringify(db).includes('Uma nota privada')),true);
  await page.evaluate(()=>sessionStorage.setItem('test-account','b'));
  account='b';doc=fixture();doc.diary={};doc.wellbeing={};
  await page.reload();await ready();await page.fill('#map-date','2026-12-27');
  assert.doesNotMatch(await detail(),/Uma nota privada/);
  assert.equal(await page.locator('#day-details .day-well strong').first().innerText(),'Sem registro');
  assert.deepEqual(errors,[]);
  console.log('PASS: account isolation, direct #mapa route, 320–1366px, both themes and both views.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

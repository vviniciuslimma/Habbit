import vm from 'node:vm';import fs from 'node:fs';import assert from 'node:assert/strict';import {webcrypto} from 'node:crypto';
const elements=new Map(),storage=new Map();const el=key=>{if(!elements.has(key))elements.set(key,{innerHTML:'',textContent:'',style:{}});return elements.get(key)};
const context=vm.createContext({Date,JSON,crypto:webcrypto,window:{addEventListener(){},habbitStorageKey:'habbit-v2:account-a'},location:{hash:'#habitos'},document:{querySelector:el,body:{classList:{toggle(){}}}},localStorage:{getItem:()=>null,setItem:(k,v)=>storage.set(k,v)},setInterval(){},setTimeout(){},clearTimeout(){},alert:()=>{},confirm:()=>true});vm.runInContext(fs.readFileSync('dist/app.js','utf8'),context);
vm.runInContext(`
 const past=parse(wid());past.setDate(past.getDate()-7);const previousWeek=iso(past);
 const future=parse(wid());future.setDate(future.getDate()+7);const futureWeek=iso(future);
 db.plans[previousWeek]=db.habits.map(h=>({...h}));db.plans[futureWeek]=db.habits.map(h=>({...h}));
 const oldPlan=JSON.stringify(db.plans[previousWeek]);
 if(!createPersonalHabit({name:'  Meditar  ',icon:'✦',schedule:'fixed',day1:'on',day3:'on',day5:'on',minutes:'15'}))throw Error('Could not create fixed habit');
 const h=db.habits.at(-1);
 if(h.name!=='Meditar'||h.target!==3||h.days.join(',')!=='1,3,5'||h.minutes!==15)throw Error('Wrong fixed configuration');
 if(JSON.stringify(db.plans[previousWeek])!==oldPlan)throw Error('Historical plan was changed');
 const yesterday=now();yesterday.setDate(yesterday.getDate()-1);
 if(plan(iso(yesterday)).some(x=>x.id===h.id))throw Error('New habit appeared in past days');
 if(!db.plans[futureWeek].some(x=>x.id===h.id))throw Error('New habit missing from future plan');
 if(createPersonalHabit({name:'meditar',schedule:'flexible',target:'3',minutes:'0'})!==false)throw Error('Duplicate allowed');
 if(createPersonalHabit({name:'New',schedule:'fixed',minutes:'0'})!==false)throw Error('Missing fixed days allowed');
 if(!createPersonalHabit({name:'Caminhar',schedule:'flexible',target:'5',minutes:'20'}))throw Error('Flexible habit failed');
 save();
`,context);
assert(storage.has('habbit-v2:account-a'));assert(!storage.has('habbit-v2:account-b'));assert(!storage.has('habbit-v1'));
console.log('PASS: personal habits, fixed/flexible schedules, daily minimum, validation, preserved history, account-scoped saving.');

vm.runInContext(`
 const selected=new Date(2026,11,1);
 db.sessions=[{habit:'2',date:'2026-12-02',seconds:3600},{habit:'0',date:'2026-12-01',seconds:1800},{habit:'1',date:'2026-12-01',seconds:900},{habit:'2',date:'2026-11-30',seconds:600}];
 const totals=monthTotals(selected);
 if(totals.total!==6300||totals.sessions!==3||totals.groups.Treinos!==2700)throw Error('Monthly grouping or boundary failed');
 if(monthTotals(new Date(2026,10,1)).total!==600)throw Error('Previous month totals failed');
 const exercise=workoutParts('Supino | 3 séries | 10 / 8 / 8 | 20 kg');
 if(exercise.name!=='Supino'||setTotal(exercise.sets)!==3||exercise.reps!=='10 / 8 / 8')throw Error('Legacy exercise parsing failed');
 if(setTotal('999')!==20||setTotal('')!==1)throw Error('Set limit failed');
 const copied=weekSource(today());copied[0].days.push(99);
 if(plan(today())[0].days.includes(99))throw Error('Week source mutated saved plan');
 db.workoutDrafts={sample:{completed:{},started:Date.now()}};
 const oldSelector=document.querySelector;document.querySelector=s=>s==='#training-cards'?{dataset:{workout:'sample'}}:oldSelector(s);
 const setButton={setAttribute(){},textContent:''};markSet(0,1,setButton);
 if(!db.workoutDrafts.sample.completed['0|1']||!setButton.textContent.includes('✓'))throw Error('Set completion not saved');
 markSet(0,1,setButton);if(db.workoutDrafts.sample.completed['0|1'])throw Error('Set reopening failed');
 document.querySelector=oldSelector;
`,context);
console.log('PASS: monthly boundaries, combined training totals, exercise compatibility, week copy isolation, persistent set toggles.');

vm.runInContext(`
 const archiveId=db.habits[0].id,checksBefore=JSON.stringify(db.checks),plansBefore=JSON.stringify(db.plans);
 archiveHabit(archiveId);
 if(currentHabits().some(h=>h.id===archiveId)||activeHabits().some(h=>h.id===archiveId))throw Error('Archived habit remains active');
 if(JSON.stringify(db.checks)!==checksBefore||JSON.stringify(db.plans)!==plansBefore)throw Error('Archive changed history');
 archiveHabit(archiveId);if(!activeHabits().some(h=>h.id===archiveId))throw Error('Reactivation failed');
 const firstId=db.habits[0].id;moveHabit(firstId,1);if(db.habits[1].id!==firstId)throw Error('Reorder failed');
 db.personalTasks=[{id:'task-test',title:'Review',due:today(),done:false,subtasks:[{title:'One',done:false},{title:'Two',done:false}]}];
 togglePersonal('task-test',0);if(db.personalTasks[0].done)throw Error('Completed parent too early');
 togglePersonal('task-test',1);if(!db.personalTasks[0].done)throw Error('Parent completion failed');
 togglePersonal('task-test');if(db.personalTasks[0].subtasks.some(s=>s.done))throw Error('Reopening failed');
 const results=searchIndex();if(!results.some(r=>r.type==='Tarefa pessoal'&&r.title==='Review'))throw Error('Personal task missing from search');
`,context);
console.log('PASS: archive preserves history, reactivation, reorder, subtasks and search indexing.');

vm.runInContext(`
 habitPeriod='week';habitWeek='2026-12-28';const dates=periodDates().map(iso);if(dates.length!==7||dates[0]!=='2026-12-28'||dates[6]!=='2027-01-03')throw Error('Week boundary failed');
 if(!grid().includes('weekly-grid'))throw Error('Weekly markup failed');habitPeriod='month';
 const testId=db.habits.find(h=>!h.minutes).id,key=today()+'|'+testId;db.checks[key]=false;
 toggle(testId);if(db.checks[key]!==true)throw Error('Toggle failed');undoLastAction();if(db.checks[key]!==false)throw Error('Undo failed');
 archiveHabit(testId);undoLastAction();if(db.habits.find(h=>h.id===testId).archivedOn)throw Error('Archive undo failed');
 toggle(testId);db.checks[key]=false;undoLastAction();if(db.checks[key]!==false)throw Error('Undo overwrote newer change');
 db.habits[0].color='#123abc';if(habitColor(db.habits[0].id)!=='#123abc')throw Error('Color failed');
 month=new Date(2026,11,1);db.events=[{id:'event',title:'Test',date:'2026-12-10',time:'10:00'}];if(!agendaList().includes('Test'))throw Error('Agenda list failed');
`,context);console.log('PASS: week crossing years, undo and conflict protection, custom colors, agenda list.');

vm.runInContext(`
 timer={habit:'2',elapsed:73,start:null};const c=countdownState();c.duration=6;c.elapsed=2;c.start=Date.now()-2000;
 if(Math.abs(countdownElapsed()-4)>.1||countdownClock()!=='00:00:02')throw Error('Countdown calculation failed');
 c.start=Date.now()-20000;checkCountdown();if(!c.finished||c.start!==null||c.elapsed!==6||countdownClock()!=='00:00:00')throw Error('Countdown end failed');
 if(timer.elapsed!==73)throw Error('Countdown modified stopwatch');
 checkCountdown();if(c.elapsed!==6)throw Error('Repeated expiration changed timer');
 c.finished=false;c.elapsed=2;c.start=null;const paused=countdownElapsed();if(paused!==2)throw Error('Pause failed');
 save();
 if(!timeDock().includes('Cronômetro')||!timeDock().includes('Temporizador'))throw Error('Independent dock controls missing');
`,context);console.log('PASS: countdown math, expiration, pause, local persistence and independent stopwatch.');

assert.equal(JSON.parse(storage.get('habbit-v2:account-a')).timer.countdown.elapsed,2);

vm.runInContext(`
 habitFilter={group:'study',ids:null};if(filteredHabits().some(h=>habitGroup(h)!=='study'))throw Error('Category filter failed');
 habitFilter={group:'all',ids:[db.habits[0].id]};if(filteredHabits().length!==1)throw Error('Selection filter failed');habitFilter={group:'all',ids:null};
 const reviewStart=wid(),reviewDate=parse(reviewStart);db.created=reviewStart;db.sessions=[{habit:'2',date:reviewStart,seconds:3600}];const review=weekReviewData(reviewStart);if(review.total!==3600||!review.rows.length)throw Error('Weekly summary failed');
 const earlier=parse(reviewStart);earlier.setDate(earlier.getDate()-1);if(weekReviewData(startWeek(earlier)).total!==0)throw Error('Weekly boundary leaked');
 db.events=[{id:'timed',title:'Timed',date:today(),time:'15:00'},{id:'early',title:'Early',date:today(),time:'09:00'}];const timeline=dayTimelineItems();if(timeline.findIndex(x=>x.title==='Early')>timeline.findIndex(x=>x.title==='Timed'))throw Error('Timeline order failed');
 const sessionCount=db.sessions.length;timer.rest={duration:60,remaining:30,start:Date.now()-10000};if(Math.abs(restRemaining()-20)>1)throw Error('Rest countdown failed');timer.rest.start=null;if(restRemaining()!==30)throw Error('Rest pause failed');if(db.sessions.length!==sessionCount)throw Error('Rest logged as focus time');
`,context);console.log('PASS: habit filters, weekly boundaries, timeline ordering, rest isolation.');

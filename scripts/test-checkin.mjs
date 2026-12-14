import vm from 'node:vm';import fs from 'node:fs';import assert from 'node:assert/strict';import {webcrypto} from 'node:crypto';
const elements=new Map(),storage=new Map();const el=key=>{if(!elements.has(key))elements.set(key,{innerHTML:'',textContent:'',style:{}});return elements.get(key)};
const context=vm.createContext({Date,JSON,crypto:webcrypto,window:{addEventListener(){},habbitStorageKey:'habbit-v2:account-a'},location:{hash:'#habitos'},document:{querySelector:el,body:{classList:{toggle(){}}}},localStorage:{getItem:()=>null,setItem:(k,v)=>storage.set(k,v)},setInterval(){},setTimeout(){},clearTimeout(){},alert:()=>{},confirm:()=>true});vm.runInContext(fs.readFileSync('dist/app.js','utf8'),context);

vm.runInContext(`
 const day=today();
 if(!validCheckinDate(day)||validCheckinDate('2026-02-31')||validCheckinDate('9999-01-01'))throw Error('Date validation');
 db.wellbeing={};db.dailyCheckins={};
 const before=JSON.stringify({checks:db.checks,sessions:db.sessions,tasks:db.personalTasks});
 if(!submitCheckinWellbeing({date:day,hours:'7',sleepMinutes:'30',mood:'4'},true))throw Error('Save failed');
 if(db.wellbeing[day].sleepMinutes!==450||db.wellbeing[day].mood!==4||!db.dailyCheckins[day].reviewedAt)throw Error('Missing wellbeing or review');
 if(JSON.stringify({checks:db.checks,sessions:db.sessions,tasks:db.personalTasks})!==before)throw Error('Review completed pending activities');
 if(checkinValues(day).hours!=='7'||checkinValues(day).sleepMinutes!=='30')throw Error('Prefill failed');
 const snapshot=JSON.stringify(db.wellbeing);
 if(submitCheckinWellbeing({date:day,hours:'25',sleepMinutes:'0',mood:'3'},true))throw Error('Invalid sleep accepted');
 if(JSON.stringify(db.wellbeing)!==snapshot)throw Error('Invalid input mutated wellbeing');
 checkinDrafts[checkinDraftKey(day)]={hours:'8',sleepMinutes:'10',mood:'5'};
 if(checkinValues(day).hours!=='8')throw Error('Draft lost');
 window.habbitStorageKey='habbit-v2:account-b';
 if(checkinValues(day).hours==='8')throw Error('Draft crossed account');
 window.habbitStorageKey='habbit-v2:account-a';
 if(!checkinPage().includes('Finalizar')&&!checkinPage().includes('Atualizar revisão'))throw Error('Page missing');
`,context);
assert(storage.has('habbit-v2:account-a'));
assert(!storage.has('habbit-v1'));
console.log('PASS: daily check-in, date validation, sleep/mood, review isolation, account-scoped drafts and saving.');

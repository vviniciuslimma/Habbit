import vm from 'node:vm';import fs from 'node:fs';import assert from 'node:assert/strict';import {webcrypto} from 'node:crypto';
const elements=new Map(),storage=new Map();const el=key=>{if(!elements.has(key))elements.set(key,{innerHTML:'',textContent:'',style:{}});return elements.get(key)};
const context=vm.createContext({Date,JSON,crypto:webcrypto,window:{addEventListener(){},habbitStorageKey:'habbit-v2:account-a'},location:{hash:'#habitos'},document:{querySelector:el,body:{classList:{toggle(){}}}},localStorage:{getItem:()=>null,setItem:(k,v)=>storage.set(k,v)},setInterval(){},setTimeout(){},clearTimeout(){},alert:()=>{},confirm:()=>true});vm.runInContext(fs.readFileSync('dist/app.js','utf8'),context);
vm.runInContext(`
 db.wellbeing={};const date=today();
 if(!writeWellbeing({date,hours:'6',sleepMinutes:'30',mood:'4'}))throw Error('Wellbeing save failed');
 if(db.wellbeing[date].sleepMinutes!==390||db.wellbeing[date].mood!==4)throw Error('Wrong wellbeing values');
 const before=JSON.stringify(db.wellbeing);
 if(writeWellbeing({date,hours:'24',sleepMinutes:'1',mood:'3'})!==false||writeWellbeing({date,hours:'7',sleepMinutes:'0',mood:'6'})!==false||writeWellbeing({date:'2999-01-01',hours:'7',sleepMinutes:'0',mood:'3'})!==false)throw Error('Invalid wellbeing accepted');
 if(JSON.stringify(db.wellbeing)!==before)throw Error('Invalid input mutated history');
 if(!writeWellbeing({date,hours:'',sleepMinutes:'',mood:'2'})||db.wellbeing[date].sleepMinutes!==null)throw Error('Mood only failed');
 if(!writeWellbeing({date,hours:'0',sleepMinutes:'0',mood:''}))throw Error('Zero sleep invalid');
 month=new Date(parse(date).getFullYear(),parse(date).getMonth(),1);if(!wellbeingChart('sleep').includes('well-point')||!wellbeingChart('mood').includes('Nenhum registro neste mês.'))throw Error('Chart missing-value behavior failed');
 db.homeLayout=[{id:'timer',visible:true},{id:'month',visible:false}];delete db.boardLayoutRevision;if(!homeOrder().find(x=>x.id==='month').visible)throw Error('Monthly board not restored');
 db.boardLayoutRevision=2;if(homeOrder().find(x=>x.id==='month').visible)throw Error('Explicit layout preference ignored');
 if(!monthBlock().includes('habitgrid')||monthBlock().includes('Mostrar quadro'))throw Error('Habit board remains collapsed');
`,context);console.log('PASS: sleep/mood validation, partial entry, history preservation, missing data charts and restored habit board.');

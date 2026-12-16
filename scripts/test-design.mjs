import vm from 'node:vm';import fs from 'node:fs';import assert from 'node:assert/strict';import {webcrypto} from 'node:crypto';
const elements=new Map(),storage=new Map();const el=key=>{if(!elements.has(key))elements.set(key,{innerHTML:'',textContent:'',style:{}});return elements.get(key)};
const context=vm.createContext({Date,JSON,crypto:webcrypto,window:{addEventListener(){},habbitStorageKey:'habbit-v2:account-a'},location:{hash:'#habitos'},document:{querySelector:el,body:{classList:{toggle(){}}}},localStorage:{getItem:()=>null,setItem:(k,v)=>storage.set(k,v)},setInterval(){},setTimeout(){},clearTimeout(){},alert:()=>{},confirm:()=>true});vm.runInContext(fs.readFileSync('dist/app.js','utf8'),context);
vm.runInContext(`
const iconCases=[['Musculação','dumbbell'],['Corrida','run'],['Leitura','book'],['Estudo','study'],['Codar','code'],['Idiomas','languages'],['Organização financeira','wallet'],['Escrever no diário','journal'],['Arrumar a cama','bed']];
const storedBefore=JSON.stringify(db);
for(const [name,key] of iconCases){if(habitIconKey({name,icon:'○'})!==key)throw Error('Wrong semantic icon: '+name)}
if(habitIconKey({name:'Meu hábito',icon:'book'})!=='book')throw Error('Explicit icon ignored');
if(!habitSymbol({name:'Meu hábito',icon:'auto'}).includes('<svg'))throw Error('Missing fallback icon');
if(JSON.stringify(db)!==storedBefore)throw Error('Presentation mutated stored data');
if(!iconPaths.bemestar||!iconPaths.checkin||iconPaths.bemestar===iconPaths.habitos)throw Error('Navigation icons remain generic');
if(!createPersonalHabit({name:'Praticar JavaScript',icon:'code',schedule:'flexible',target:'3',minutes:'20'}))throw Error('Semantic icon habit creation failed');
if(db.habits.at(-1).icon!=='code')throw Error('Semantic selection not retained');
if((customizedHome().match(/class="card checkin-home"/g)||[]).length!==1)throw Error('Check-in duplicated');
if(habitProgress(db.habits.at(-1)).includes('continue-habit'))throw Error('Duplicated start action');
`,context);
const css=fs.readFileSync('dist/design.css','utf8');assert(css.includes('prefers-reduced-motion'));assert(css.includes('body.mobile-menu-open aside'));assert(fs.readFileSync('dist/index.html','utf8').includes('href="design.css"'));
console.log('PASS: semantic icons, explicit icon choices, read-only presentation, persisted new icons and one check-in entry.');

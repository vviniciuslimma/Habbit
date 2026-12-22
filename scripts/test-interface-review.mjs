import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
class FixedDate extends Date {constructor(...args){super(...(args.length?args:['2026-12-22T12:00:00-03:00']))}static now(){return new Date('2026-12-22T12:00:00-03:00').getTime()}}
const elements=new Map();const el=key=>{if(!elements.has(key))elements.set(key,{innerHTML:'',textContent:'',style:{}});return elements.get(key)};
const context=vm.createContext({Date:FixedDate,JSON,crypto:webcrypto,window:{addEventListener(){},habbitStorageKey:'habbit-review-test'},location:{hash:'#habitos'},document:{querySelector:el,body:{classList:{toggle(){}}}},localStorage:{getItem:()=>null,setItem(){}},setInterval(){},setTimeout(){},clearTimeout(){},alert(){},confirm:()=>true});
vm.runInContext(fs.readFileSync('dist/app.js','utf8'),context);
const check=code=>assert.equal(vm.runInContext(code,context),true);
check(`defaultHomeLayout().findIndex(x=>x.id==='review')<defaultHomeLayout().findIndex(x=>x.id==='month')`);
vm.runInContext(`db.homeLayout=[{id:'timer',visible:true},{id:'habits',visible:true},{id:'review',visible:false},{id:'month',visible:false},{id:'timeline',visible:false},{id:'wellbeing',visible:false}];db.boardLayoutRevision=2;`,context);
check(`(()=>{const before=JSON.stringify(db),html=customizedHome();return before===JSON.stringify(db)&&html.indexOf('home-timer')<html.indexOf('home-habits')&&!html.includes('home-review')&&!html.includes('home-month')})()`);
vm.runInContext(`db.habits=[{id:'read',name:'Ler <um livro>',icon:'book',minutes:0,target:5,days:[]}];db.plans={};db.checks={'2026-12-21|read':true};`,context);
check(`(()=>{const before=JSON.stringify(db),html=weeklyRhythm('2026-12-21');return before===JSON.stringify(db)&&(html.match(/class="rhythm-day /g)||[]).length===7&&html.includes('21 de dezembro: 1 hábito concluído')&&(html.match(/dia futuro/g)||[]).length===5})()`);
check(`(weeklyRhythm('2026-12-28').match(/dia futuro/g)||[]).length===7`);
check(`(()=>{const html=calendarAgenda();return (html.match(/<button type="button" class="calday /g)||[]).length===31&&!html.includes('role="button"')})()`);
check(`(()=>{const html=grid();return html.includes('sem conclusão registrada')&&!html.includes('class="cell missed"')&&html.includes('&lt;um livro&gt;')})()`);
console.log('PASS: weekly overview priority, preserved custom order/visibility, read-only seven-day graph, future dates, native calendar buttons and unfilled past habits.');

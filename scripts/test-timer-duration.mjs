import vm from 'node:vm';import fs from 'node:fs';import assert from 'node:assert/strict';import {webcrypto} from 'node:crypto';
const elements=new Map(),storage=new Map();const el=key=>{if(!elements.has(key))elements.set(key,{innerHTML:'',textContent:'',style:{}});return elements.get(key)};
const context=vm.createContext({Date,JSON,crypto:webcrypto,window:{addEventListener(){},habbitStorageKey:'habbit-v2:account-a'},location:{hash:'#habitos'},document:{querySelector:el,body:{classList:{toggle(){}}}},localStorage:{getItem:()=>null,setItem:(k,v)=>storage.set(k,v)},setInterval(){},setTimeout(){},clearTimeout(){},alert:()=>{},confirm:()=>true});vm.runInContext(fs.readFileSync('dist/app.js','utf8'),context);
vm.runInContext(`
 timer.countdown={habit:'2',duration:1500,elapsed:0,start:null,finished:false};
 if(!setCountdownDuration({hours:5,minutes:0,seconds:0})||countdownState().duration!==18000||countdownClock()!=='05:00:00')throw Error('Five hours failed');
 if(!countdownCard().includes('countdown-hours')||!countdownCard().includes('countdown-seconds'))throw Error('Missing duration fields');
 if(!setCountdownDuration({hours:1,minutes:30,seconds:15})||countdownState().duration!==5415)throw Error('Mixed units failed');
 if(!setCountdownDuration({hours:0,minutes:0,seconds:6})||countdownState().duration!==6)throw Error('Existing second precision lost');
 if(!setCountdownDuration({hours:24,minutes:0,seconds:0}))throw Error('24h boundary rejected');
 for(const parts of [{hours:24,minutes:1},{hours:0,minutes:0},{hours:-1},{minutes:60},{seconds:60},{hours:1.5},{hours:'invalid'}]){if(setCountdownDuration(parts,false))throw Error('Invalid duration accepted');if(countdownState().duration!==86400)throw Error('Invalid input changed duration');}
 countdownState().elapsed=60;const saved=JSON.stringify(timer.countdown);if(setCountdownDuration({hours:5}))throw Error('Paused session changed');if(JSON.stringify(timer.countdown)!==saved)throw Error('Session state lost');
 countdownState().elapsed=0;countdownState().start=Date.now();if(setCountdownDuration({hours:5}))throw Error('Running session changed');
`,context);
console.log('PASS: hours/minutes/seconds, five-hour entry, second precision, boundaries and active session preservation.');

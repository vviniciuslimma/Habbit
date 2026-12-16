import vm from 'node:vm';import fs from 'node:fs';import assert from 'node:assert/strict';import {webcrypto} from 'node:crypto';
const elements=new Map(),storage=new Map();const el=key=>{if(!elements.has(key))elements.set(key,{innerHTML:'',textContent:'',style:{}});return elements.get(key)};
const context=vm.createContext({Date,JSON,crypto:webcrypto,window:{addEventListener(){},habbitStorageKey:'habbit-v2:account-a'},location:{hash:'#habitos'},document:{querySelector:el,body:{classList:{toggle(){}}}},localStorage:{getItem:()=>null,setItem:(k,v)=>storage.set(k,v)},setInterval(){},setTimeout(){},clearTimeout(){},alert:()=>{},confirm:()=>true});vm.runInContext(fs.readFileSync('dist/app.js','utf8'),context);
vm.runInContext(fs.readFileSync('dist/eevee.js','utf8'),context);
const answer=q=>context.window.habbitEeveeAnswer(q);
const setup=source=>vm.runInContext(source,context);
setup(`
 const eeveeDay=today(),eeveeMonth=eeveeDay.slice(0,7),eeveeOld=iso(new Date(now().getFullYear(),now().getMonth()-1,1));
 db.money=[
 {id:'a',title:'Mercado',category:'Alimentação',type:'out',paid:true,value:10.1,date:eeveeDay},
 {id:'b',title:'Lanche',category:'Alimentação',type:'out',paid:true,value:20.2,date:eeveeOld,actualDate:eeveeDay},
 {id:'c',title:'Luz pendente',type:'out',paid:false,value:100,date:eeveeDay},
 {id:'d',title:'Salário',type:'in',paid:true,value:500,date:eeveeDay},
 {id:'e',title:'Freelance',type:'in',paid:false,value:80,date:eeveeDay},
 {id:'f',title:'Anterior',type:'out',paid:true,value:1000,date:eeveeOld},
 ];db.initial=100;
 db.wellbeing={[eeveeDay]:{sleepMinutes:450},[eeveeOld]:{sleepMinutes:300}};
 db.sessions=[{habit:'3',date:eeveeDay,seconds:3600},{habit:'3',date:eeveeOld,seconds:4000}];
 db.checks={[eeveeDay+'|0']:true,[eeveeDay+'|1']:true};
`);
assert.match(answer('Quanto gastei neste mês?').text,/30,30/);
assert.match(answer('Quanto gastei com alimentação neste mês?').text,/30,30/);
assert.match(answer('Quanto gastei em alimentação neste mês?').text,/30,30/);
assert.match(answer('Quanto gastei com transporte neste mês?').text,/0,00/);
assert.match(answer('Quanto recebi neste mês?').text,/500,00/);
assert.match(answer('Quanto tenho a receber neste mês?').text,/80,00/);
assert.match(answer('Quais contas vencem nesta semana?').text,/100,00/);
assert.match(answer('Qual meu saldo atual?').text,/-R\$\s*430,30/);
assert.match(answer('Qual meu saldo no mês passado?').text,/saldo atual/);
assert.match(answer('Qual foi minha média de sono neste mês?').text,/7h 30min/);
assert.match(answer('Quantas horas dormi hoje?').text,/7h 30min/);
assert.match(answer('Quanto tempo estudei hoje?').text,/1h 0min/);
assert.match(answer('Quantas vezes treinei hoje?').text,/1 dia /);
assert.match(answer('Quanto gastei e recebi neste mês?').text,/por vez/);
assert.match(answer('Quanto gastei nos últimos 90 dias?').text,/Qual período/);
assert.match(answer('Quanto gastei em 31\/02\/2026?').text,/não é válida/);
assert.match(answer('Quanto gastei no mês retrasado?').text,/Qual período/);
assert.match(answer('Em que categoria gastei mais neste mês?').text,/totais de um período/);
assert.match(answer('Quanto gastei desde 01/12/2026?').text,/duas datas/);
assert.match(answer('Quanto gastei de novembro a dezembro?').text,/data inicial/);
assert.match(answer('Quanto gastei hoje e ontem?').text,/período por vez/);
const before=setup('JSON.stringify(db)');answer('Adicione uma compra de 20 reais');assert.equal(setup('JSON.stringify(db)'),before);
setup("db.money=[];db.sessions=[];db.wellbeing={};db.checks={};");
assert.match(answer('Quanto gastei neste mês?').text,/Não encontrei/);
assert.match(answer('Quanto dormi ontem?').text,/não tem horas de sono/);
console.log('PASS: finance cents, effective payment dates, pending separation, category filters, sleep, time, unique training days, unsupported/invalid dates and read-only queries.');
let said=[],cancelCount=0,mic;
context.window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
context.window.speechSynthesis={cancel(){cancelCount++},speak(u){said.push(u.text)},getVoices(){return [{lang:'pt-BR'}]}};
context.window.SpeechRecognition=class{constructor(){mic=this}start(){}stop(){this.onend?.()}abort(){this.onend?.()}};
setup("page='eevee';");
const input=el('#eevee-question');input.dataset={account:'habbit-v2:account-a'};input.value='';
context.window.eeveeAsk('Quanto gastei neste mês?');
assert.equal(said.length,1);
assert.match(el('#eevee-messages').innerHTML,/Você/);
context.window.eeveeStart();
assert.equal(mic.lang,'pt-BR');
const result=Object.assign([{transcript:'Quanto recebi neste mês?'}],{isFinal:true});
mic.onresult({results:[result]});mic.onend();
assert.equal(said.length,2,'Voice query should send once and read answer');
assert.match(said[1],/recebimentos/);
context.window.eeveeStart();
const abandoned=mic;
setup("window.habbitStorageKey='habbit-v2:account-b'");
context.window.habbitEeveeBeforeRender();
abandoned.onresult({results:[result]});abandoned.onend();
assert.equal(said.length,2,'Old-account microphone callback must not answer');
assert(!context.window.habbitEeveePage().includes('class="eevee-turn"'),'Conversation must not cross accounts');
assert(cancelCount>0);
context.window.eeveeAsk('<script>alert(1)</script>');
assert(!el('#eevee-messages').innerHTML.includes('<script>'));
context.window.eeveeStart();setup("page='inicio'");context.window.habbitEeveeBeforeRender();
assert.equal(el('#eevee-question').readOnly,false);
console.log('PASS: automatic speech, voice input, stale microphone rejection, account-scoped conversation, escaped output and navigation cleanup.');

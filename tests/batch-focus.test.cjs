const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const Batch=require('../src/batch.js');
const SAE=require('../src/core.js');
const src=fs.readFileSync(path.join(__dirname,'../garimpo/garimpo.js'),'utf8');
const functions=src.slice(src.indexOf('async function sourceTab('),src.indexOf('async function startBatch('))+
 '\n'+src.slice(src.indexOf('async function readAffiliateShare('),src.indexOf('chrome.storage.onChanged.addListener'));
const p={id:'1',name:'Body',source_tab_id:10},link='https://onelink.shein.com/64/example';
let focus=false,active=false,winFocused=false,stopping=false,waits=[],reads=0,clicks=0,saved=[],timer;
const chrome={tabs:{get:async()=>({id:10,windowId:1,active,url:'https://m.shein.com/br/affiliate/items'}),update:()=>{throw new Error('tab focus stolen');}},windows:{get:async()=>({focused:winFocused}),update:()=>{throw new Error('window focus stolen');}},scripting:{executeScript:async({func})=>{if(func.name==='readAffiliateShare'){reads++;return [{result:{raw:'Body\n'+link}}];}return [{result:focus}];}}};
const context=vm.createContext({chrome,SAE:{load:async()=>saved,save:async list=>{saved=list;},parseShare:SAE.parseShare,merge:SAE.merge},document:{visibilityState:'visible',hasFocus:()=>focus,getElementById:()=>({closest:()=>({querySelector:()=>({textContent:'Ganhe',click:()=>{clicks++;}})})})},location:new URL('https://m.shein.com/br/affiliate/items'),navigator:{clipboard:{readText:async()=>'old'}},setTimeout:fn=>{timer?.();fn();}});
vm.runInContext(functions,context);
const run=code=>vm.runInContext(code,context);
context.p=p;context.controls={shouldStop:async()=>stopping,setWaiting:async id=>waits.push(id)};
(async()=>{
 timer=()=>{active=focus=winFocused=true;};
 await run('processItem(p,controls)');
 assert.deepEqual(waits,[10,null]);assert.equal(reads,1);assert.equal(saved[0].affiliate_url,link);
 saved=[];waits=[];reads=0;active=false;focus=false;winFocused=false;stopping=false;timer=()=>{stopping=true;};
 const stopped=await run('processItem(p,controls)');assert.equal(stopped.stopped,true);assert.equal(reads,0);assert.deepEqual(waits,[10]);
 // If the document is not focused, do not click Ganhe or read the clipboard.
 assert.equal((await run("readAffiliateShare('1','Body')")).waiting,true);assert.equal(clicks,0);
 focus=true;timer=()=>{focus=false;};
 const lost=await run("readAffiliateShare('1','Body')");assert.match(lost.error,/not focused/);assert.equal(clicks,1);
 let states=[];
 const result=await Batch.run(Batch.make([p],'job'),{persist:async j=>states.push(j),shouldStop:async()=>false,process:async(_,controls)=>{await controls.setWaiting(10);return {stopped:true};}});
 assert.equal(result.status,'stopped');assert.equal(result.items[0].status,'pending');assert.equal(result.waitingFor,null);
 const waiting=states.find(j=>j.waitingFor===10);assert.equal(Batch.badge(waiting).text,'1');assert.match(Batch.badge(waiting).title,/Pausado/);assert.equal(Batch.badge(result).text,'');
 console.log('OK: pausa sem roubar foco, retomada, interrupção, proteção do clipboard e contador.');
})().catch(e=>{console.error(e);process.exitCode=1;});

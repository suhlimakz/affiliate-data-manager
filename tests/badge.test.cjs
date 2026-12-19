const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const Batch=require('../src/batch.js');
let job={...Batch.make([{id:'1',name:'A'},{id:'2',name:'B'}],'job'),runnerTabId:7},exists=true,held=true,badge={};
const event=()=>({addListener(fn){this.fn=fn;}});
global.chrome={storage:{local:{get:async()=>({[Batch.key]:job})},onChanged:event()},tabs:{get:async()=>{if(!exists)throw Error('closed');return {url:'chrome-extension://id/garimpo/index.html'};},onRemoved:event(),onUpdated:event()},runtime:{getURL:p=>'chrome-extension://id/'+p,onStartup:event(),onInstalled:event(),onMessage:event()},action:{setBadgeBackgroundColor:async({color})=>{badge.color=color;},setBadgeText:async({text})=>{badge.text=text;},setTitle:async({title})=>{badge.title=title;}}};
const context=vm.createContext({Batch,chrome:global.chrome,navigator:{locks:{query:async()=>({held:held?[{name:Batch.lock}]:[]})}},importScripts(){}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../background.js'),'utf8'),context);
const sync=()=>vm.runInContext('pending',context);
(async()=>{
 chrome.storage.onChanged.fn({[Batch.key]:{}},'local');await sync();assert.equal(badge.text,'2');
 job={...Batch.set(job,'1','success'),waitingFor:10};chrome.storage.onChanged.fn({[Batch.key]:{}},'local');await sync();assert.equal(badge.text,'1');assert.equal(badge.color,'#b56b16');
 exists=false;chrome.tabs.onRemoved.fn(7);await sync();assert.equal(badge.text,'');
 job={...job,mode:'network'};chrome.tabs.onRemoved.fn(7);await sync();assert.equal(badge.text,'1');
 exists=true;held=false;chrome.runtime.onStartup.fn();await sync();assert.equal(badge.text,'');
 held=true;job={...job,status:'finished'};chrome.storage.onChanged.fn({[Batch.key]:{}},'local');await sync();assert.equal(badge.text,'');
 console.log('OK: badge com contagem, pausa, limpeza ao fechar, reiniciar ou terminar.');
})().catch(e=>{console.error(e);process.exitCode=1;});

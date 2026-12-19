const assert=require('node:assert/strict'),vm=require('node:vm');
const {beginNetworkShare,readNetworkShare}=require('../src/network-share.js');
const id='13639446',link='https://onelink.shein.com/64/example?ismg_ol=test',endpoint='https://m.shein.com/example/generate';
let clicks=0,timers=new Set(),action;
const button={textContent:'Ganhe',disabled:false,getAttribute:()=>null,click:()=>{clicks++;action();}};
const location=new URL('https://m.shein.com/br/affiliate/items');
const document={visibilityState:'visible',getElementById:()=>({closest:()=>({querySelector:()=>button})})};
let nativeCalls=0,bodyReads=0;
const response={clone:()=>({json:async()=>{bodyReads++;return {code:'0',info:{oneLink:link,memberId:'not retained'}};}})};
const nativeFetch=async()=>{nativeCalls++;return response;};
class FakeXHR{
 constructor(){this.cb=[];this.responseType='json';this.response={code:'0',info:{oneLink:link}};}
 open(){}
 send(){for(const cb of this.cb)cb();}
 addEventListener(t,cb){if(t==='load')this.cb.push(cb);}
}
const originalOpen=FakeXHR.prototype.open,originalSend=FakeXHR.prototype.send;
const window={fetch:nativeFetch,XMLHttpRequest:FakeXHR};
const context=vm.createContext({window,location,document,URL,Request,Promise,Date,setTimeout:fn=>{timers.add(fn);return fn;},clearTimeout:fn=>timers.delete(fn)});
const begin=token=>vm.runInContext('('+beginNetworkShare.toString()+')("'+id+'","'+token+'")',context);
const read=(token,cancel=false)=>vm.runInContext('('+readNetworkShare.toString()+')("'+token+'",'+cancel+')',context);
async function flush(){for(let i=0;i<8;i++)await Promise.resolve();}
(async()=>{
 action=()=>{};
 assert.equal(begin('a').waiting,true);assert.equal(clicks,0);
 document.visibilityState='hidden';
 action=()=>{
  window.fetch(endpoint,{method:'POST',body:JSON.stringify({goodsId:999})});
  window.fetch('https://other.example/generate',{method:'POST',body:JSON.stringify({goodsId:Number(id)})});
  return window.fetch(endpoint,{method:'POST',body:JSON.stringify({goodsId:Number(id),uid:'not retained'})});
 };
 assert.equal(begin('b').started,true);assert.equal(clicks,1);
 await flush();const result=read('b');assert.equal(result.link,link);assert.equal(result.goodsId,id);assert.deepEqual(Object.keys(result).sort(),['goodsId','link']);assert.equal(bodyReads,1);assert.equal(nativeCalls,3);assert.equal(window.fetch,nativeFetch);assert.equal(FakeXHR.prototype.open,originalOpen);assert.equal(FakeXHR.prototype.send,originalSend);assert.equal(timers.size,0);
 action=()=>{const xhr=new FakeXHR();xhr.open('POST',endpoint);xhr.send(JSON.stringify({goodsId:Number(id)}));};
 assert.equal(begin('c').started,true);assert.equal(read('c').link,link);assert.equal(clicks,2);assert.equal(FakeXHR.prototype.send,originalSend);
 action=()=>{};assert.equal(begin('d').started,true);assert.equal(read('d').pending,true);assert.match(read('d',true).error,/Tempo esgotado/);assert.equal(window.fetch,nativeFetch);
 console.log('OK: captura fetch/XHR, filtro goodsId, restauração das funções, clique apenas oculto e cancelamento.');
})().catch(e=>{console.error(e);process.exitCode=1;});

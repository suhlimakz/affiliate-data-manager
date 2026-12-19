const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const Batch=require('../src/batch.js'),SAE=require('../src/core.js'),Prospect=require('../src/prospect.js');
const link='https://onelink.shein.com/64/example',p={id:'123',name:'Body',source_tab_id:10,price:49};
let storage={sae_prospect_v1:[p],mm_products_v1:[]},events=[],beginCount=0,reads=0;
const chrome={storage:{local:{get:async key=>({[key]:structuredClone(storage[key])}),set:async data=>{storage={...storage,...structuredClone(data)};if(data[Batch.key])events.push(structuredClone(data[Batch.key]));}}},tabs:{get:async()=>({url:'https://m.shein.com/br/affiliate/items'})},scripting:{executeScript:async({func,args,world})=>{assert.equal(world,'MAIN');if(func.name==='beginNetworkShare'){beginCount++;return [{result:{started:true}}];}if(args[1]===true)return [{result:{error:'already ended'}}];reads++;return [{result:{link,goodsId:'123'}}];}}};
global.chrome=chrome;
const context=vm.createContext({chrome,SAE,Batch,Prospect:{load:async()=>[p]},crypto:{randomUUID:()=>String(Math.random())},navigator:{locks:{request:async(_name,_opts,fn)=>fn({})}},beginNetworkShare:function beginNetworkShare(){},readNetworkShare:function readNetworkShare(){},setTimeout:(fn,ms)=>ms<10000?fn():1,clearTimeout:()=>{}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/background-batch.js'),'utf8'),context);
(async()=>{
 let replies=[];context.respond=value=>replies.push(value);
 await vm.runInContext("BackgroundBatch.start(['123'],respond)",context);
 assert.equal(replies.length,1);assert.equal(replies[0].ok,true);
 assert.equal(storage.mm_products_v1[0].affiliate_url,link);
 assert.equal(storage.mm_products_v1[0].promotional_text,'');
 assert.equal(storage[Batch.key].status,'finished');assert.equal(storage[Batch.key].mode,'network');assert.equal(storage[Batch.key].items[0].status,'success');
 assert.ok(events.some(j=>j.status==='running'));assert.equal(beginCount,1);assert.equal(reads,1);
 // Re-run must skip the already saved product, no additional click.
 await vm.runInContext("BackgroundBatch.start(['123'],respond)",context);assert.equal(beginCount,1);
 console.log('OK: lote sem aba do garimpo, armazenamento, progresso persistido, link limpo e deduplicação.');
})().catch(e=>{console.error(e);process.exitCode=1;});

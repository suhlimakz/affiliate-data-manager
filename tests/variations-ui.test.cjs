const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const SAE=require('../src/core.js'),Variations=require('../src/variations.js');
const html=fs.readFileSync(require.resolve('../variations/index.html'),'utf8');
class Element{
 constructor(){this.children=[];this.value='';this.textContent='';this.hidden=false;this.handlers={};}
 replaceChildren(...children){this.children=children;}
 append(...children){this.children.push(...children);}
 addEventListener(event,handler){this.handlers[event]=handler;}
}
const elements=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
const $=id=>{assert.ok(elements[id],id);return elements[id];};
for(const k of ['type','source','period'])$(k).value='all';$('latest').checked=true;
let listener,fail=false,reads=0;
const make=i=>({id:String(i),name:'<b>Produto</b>',price:80,value_history:[{at:'2026-12-19T10:00:00Z',source:'capture',changes:{price:{before:100,after:80}}}]});
let items=Array.from({length:51},(_,i)=>make(i));
const chrome={storage:{local:{get:async key=>{assert.equal(key,'mm_products_v1');reads++;if(fail)throw Error('bad');return {mm_products_v1:structuredClone(items)};},set:()=>{throw Error('read-only');}},onChanged:{addListener:fn=>listener=fn}}};
const context=vm.createContext({SAE,Variations,chrome,document:{getElementById:$,createElement:()=>new Element()},Intl});
vm.runInContext(fs.readFileSync(require.resolve('../variations/variations.js'),'utf8'),context);
const tick=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
 await tick();assert.equal($('count').textContent,'51');assert.equal($('priceDrops').textContent,'51');assert.equal($('rows').children.length,50);
 assert.equal($('rows').children[0].children[1].textContent,'<b>Produto</b>');
 $('next').handlers.click();assert.equal($('rows').children.length,1);assert.equal($('next').disabled,true);
 $('prev').handlers.click();assert.equal($('rows').children.length,50);
 $('type').value='price:up';$('type').handlers.change();assert.equal($('count').textContent,'0');assert.equal($('empty').hidden,false);
 $('clear').handlers.click();assert.equal($('count').textContent,'51');
 items=[make(99)];listener({mm_products_v1:{}},'local');await tick();assert.equal($('count').textContent,'1');
 const n=reads;listener({unrelated:{}},'local');await tick();assert.equal(reads,n);
 fail=true;await $('refresh').handlers.click();assert.equal($('content').hidden,true);assert.match($('feedback').textContent,/Não foi possível/);
 fail=false;items=[];await $('refresh').handlers.click();assert.equal($('content').hidden,false);assert.equal($('count').textContent,'0');
 console.log('OK: history UI filtering, pagination, live refresh, escaping, empty state and read-only operation.');
})().catch(e=>{console.error(e);process.exitCode=1;});

const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const SAE=require('../src/core.js'),Analytics=require('../src/analytics.js');
const html=fs.readFileSync(require.resolve('../analytics/index.html'),'utf8');
class Element{
 constructor(){this.children=[];this.value='';this.textContent='';this.hidden=false;this.style={};this.handlers={};}
 replaceChildren(...children){this.children=children;}
 append(...children){this.children.push(...children);}
 setAttribute(){}
 addEventListener(event,handler){this.handlers[event]=handler;}
}
const elements=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
const $=id=>{assert.ok(elements[id],id);return elements[id];};
for(const id of ['category','link','publication','exportMode'])$(id).value='all';
let state={mm_products_v1:[{id:'1',name:'<script>Produto</script>',category:'Moda',price:100,commission:12},{id:'2',name:'Sapato',price:0,commission:null}]},listener,reads=0,fail=false;
const chrome={storage:{local:{get:async keys=>{assert.deepEqual(keys,Analytics.keys);reads++;if(fail)throw Error('Falha');return structuredClone(state);},set:()=>{throw Error('Dashboard must not write');}},onChanged:{addListener:fn=>listener=fn}}};
const context=vm.createContext({SAE,Analytics,chrome,document:{getElementById:$,createElement:()=>new Element()},Intl});
vm.runInContext(fs.readFileSync(require.resolve('../analytics/analytics.js'),'utf8'),context);
const tick=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
 await tick();assert.equal($('total').textContent,'2');assert.equal($('content').hidden,false);assert.match($('commission').textContent,/12,00/);
 assert.equal($('ranking').children[0].children[0].textContent,'<script>Produto</script>');
 assert.equal($('categories').children.length,2);
 $('category').value='cat:moda';$('category').handlers.change();assert.equal($('total').textContent,'1');
 $('clear').handlers.click();assert.equal($('category').value,'all');assert.equal($('total').textContent,'2');
 $('query').value='no matches';$('query').handlers.input();assert.equal($('total').textContent,'0');assert.equal($('commission').textContent,'—');assert.equal($('rankingEmpty').hidden,false);
 $('clear').handlers.click();state.mm_products_v1.push({id:'3',name:'Novo',commission:5,category:'Dança'});
 listener({mm_products_v1:{}},'local');await tick();assert.equal($('total').textContent,'3');
 const prev=reads;listener({unrelated:{}},'local');await tick();assert.equal(reads,prev);
 fail=true;await $('refresh').handlers.click();assert.equal($('content').hidden,true);assert.match($('feedback').textContent,/Não foi possível/);
 fail=false;state={};await $('refresh').handlers.click();assert.equal($('total').textContent,'0');assert.equal($('content').hidden,false);
 console.log('OK: dashboard UI rendering, combined filters, refresh, empty and error states, no storage writes.');
})().catch(e=>{console.error(e);process.exitCode=1;});

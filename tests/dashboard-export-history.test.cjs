const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const SAE=require('../src/core.js');
const html=fs.readFileSync(path.join(__dirname,'../dashboard/index.html'),'utf8');
let downloaded,downloadName;
class Element{
 constructor(){this.value='';this.children=[];this.classList={toggle(){}};}
 get options(){return this.children;}
 replaceChildren(...children){this.children=children;}
 append(...children){this.children.push(...children);}
 addEventListener(){}
 setAttribute(){}
 showModal(){this.open=true;}
 close(){this.open=false;}
 focus(){}
 click(){downloadName=this.download;}
}
const elements=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
const get=id=>{assert.ok(elements[id],'Missing element '+id);return elements[id];};
const link='https://onelink.shein.com/64/example';
const product={id:'1',name:'Body',price:49.9,category:'Moda',affiliate_url:link,promotional_text:'Oferta\n'+link};
const other={id:'2',name:'Pet',price:30,affiliate_url:'',promotional_text:''};
let storage={mm_products_v1:[product,other]};
global.chrome={storage:{local:{get:async key=>({[key]:structuredClone(storage[key])}),set:async obj=>{storage={...storage,...structuredClone(obj)};}},onChanged:{addListener(){}}}};
const context=vm.createContext({SAE,Batch:{lock:'test'},chrome:global.chrome,document:{getElementById:get,createElement:()=>new Element()},navigator:{locks:{request:async(_name,_options,fn)=>fn({})}},confirm:()=>true,Blob,URL:{createObjectURL:blob=>{downloaded=blob;return 'blob:test';},revokeObjectURL(){}},setTimeout:fn=>fn()});
const run=code=>vm.runInContext(code,context);
const row=key=>get('csvColumns').children.find(r=>r.children[0].children[1].children[0].textContent===key);
const previewHeaders=()=>get('csvPreview').children[0].children[0].children.map(c=>c.textContent);
const previewRows=()=>get('csvPreview').children[1].children.map(r=>r.children.map(c=>c.textContent));
const check=key=>{const c=row(key).children[0].children[0];c.checked=true;c.onchange();};
(async()=>{
 get('filter').value=get('categoryFilter').value=get('publicationFilter').value=get('exportFilter').value='all';get('sort').value='recent';
 run(fs.readFileSync(path.join(__dirname,'../dashboard/dashboard.js'),'utf8'));await run('reload()');await run('refreshExportHistory()');
 run("selected.add('1');updateSelection()");await get('export').onclick();
 let h=storage[SAE.exportHistoryKey];assert.equal(h.events.length,1);assert.equal(h.events[0].ids[0],'1');assert.equal(h.events[0].filename,downloadName);
 assert.equal(h.events[0].columns,18);assert.equal(h.index[0].count,1);assert.ok((await downloaded.text()).includes(link));
 context.confirm=()=>false;await get('export').onclick();assert.equal(storage[SAE.exportHistoryKey].events.length,1);
 context.confirm=()=>true;await get('export').onclick();assert.equal(storage[SAE.exportHistoryKey].index[0].count,2);
 get('exportFilter').value='never';run('render()');assert.equal(get('resultCount').textContent,'1 de 2 produtos');assert.equal(run('visible[0].id'),'2');
 get('exportFilter').value='exported';run('render()');assert.equal(run('visible[0].id'),'1');
 storage.mm_products_v1[0].updated_at='2099-01-01T00:00:00Z';await run('reload()');get('exportFilter').value='changed';run('render()');assert.equal(run('visible[0].id'),'1');
 get('clearFilters').onclick();assert.equal(get('exportFilter').value,'all');
 await get('exportHistoryOpen').onclick();assert.equal(get('exportHistoryDialog').open,true);assert.equal(get('exportHistoryRows').children.length,2);
 context.confirm=()=>false;await get('exportHistoryClear').onclick();assert.equal(storage[SAE.exportHistoryKey].events.length,2);
 context.confirm=()=>true;await get('exportHistoryClear').onclick();assert.equal(storage[SAE.exportHistoryKey].events.length,0);assert.equal(storage[SAE.exportHistoryKey].index.length,0);assert.equal(storage.mm_products_v1.length,2);assert.equal(storage.mm_products_v1[0].affiliate_url,link);
 get('exportHistoryClose').onclick();assert.equal(get('exportHistoryDialog').open,false);
 // Record failure after requesting download must not falsely claim that history was saved.
 run("selected.add('2');updateSelection()");const original=global.chrome.storage.local.set;global.chrome.storage.local.set=async()=>{throw Error('quota');};
 await get('export').onclick();assert.match(get('feedback').textContent,/Download solicitado, mas não foi possível registrar/);global.chrome.storage.local.set=original;
 console.log('OK: histórico na interface, download, confirmação de repetição, filtros, limpeza e aviso de falha de registro.');
})().catch(e=>{console.error(e);process.exitCode=1;});

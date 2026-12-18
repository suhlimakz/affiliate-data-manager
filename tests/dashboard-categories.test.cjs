const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const SAE=require('../src/core.js');

// Lightweight DOM/storage doubles; exercises dashboard event handlers without Chrome.
const html=fs.readFileSync(path.join(__dirname,'../dashboard/index.html'),'utf8');
class Element{
 constructor(){this.value='';this.children=[];this.hidden=false;this.classList={toggle:(_name,hidden)=>{this.hidden=hidden;}};}
 get options(){return this.children;}
 replaceChildren(...children){this.children=children;}
 append(child){this.children.push(child);}
 addEventListener(){}
 setAttribute(){}
 showModal(){this.open=true;}
 close(){this.open=false;}
 focus(){}
}
const elements=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
assert.match(html,/<select id="category">/);
assert.match(html,/<button id="clearFilters"[^>]*>Limpar filtros/);
const get=id=>{assert.ok(elements[id],'Missing element '+id);return elements[id];};
let storage={mm_products_v1:[
 {id:'1',name:'Body',category:'Moda',collected_at:'2026-12-17T10:00:00Z',affiliate_url:'https://onelink.shein.com/64/example',promotional_text:''},
 {id:'2',name:'Pet',category:'',affiliate_url:'',promotional_text:''}
],sae_categories_v1:['Moda','Pets','Verão']};
global.chrome={storage:{local:{get:async key=>({[key]:structuredClone(storage[key])}),set:async obj=>{storage={...storage,...structuredClone(obj)};}},onChanged:{addListener(){}}}};
const context=vm.createContext({SAE,Batch:{lock:'test'},chrome:global.chrome,document:{getElementById:get,createElement:()=>new Element()},navigator:{locks:{request:async(_name,_options,fn)=>fn({})}},confirm:()=>true});
const run=code=>vm.runInContext(code,context);
const event={preventDefault(){}};
(async()=>{
 get('filter').value=get('categoryFilter').value=get('publicationFilter').value='all';get('sort').value='recent';
 run(fs.readFileSync(path.join(__dirname,'../dashboard/dashboard.js'),'utf8'));await run('reload()');
 assert.deepEqual(get('category').options.map(o=>o.textContent),['Sem categoria','Moda','Pets','Verão','+ Criar nova categoria']);
 run("edit('1')");assert.equal(get('category').value,'cat:moda');
 get('category').value='cat:pets';get('category').onchange();assert.equal(get('newCategoryName').disabled,true);
 await get('editForm').onsubmit(event);assert.equal(storage.mm_products_v1[0].category,'Pets');assert.equal(storage.mm_products_v1[0].affiliate_url,'https://onelink.shein.com/64/example');
 run("edit('1')");get('category').value='new';get('category').onchange();assert.equal(get('newCategoryName').required,true);assert.equal(get('newCategoryField').hidden,false);
 get('newCategoryName').value='Acessórios';await get('editForm').onsubmit(event);
 assert.equal(storage.mm_products_v1[0].category,'Acessórios');assert.ok(storage.sae_categories_v1.includes('Acessórios'));
 assert.ok(get('category').options.some(o=>o.textContent==='Acessórios'));
 run("edit('1')");get('category').value='';get('category').onchange();await get('editForm').onsubmit(event);assert.equal(storage.mm_products_v1[0].category,'');
 get('search').value='Body';get('filter').value='linked';get('categoryFilter').value='cat:pets';get('publicationFilter').value='published';get('sort').value='price';run('render()');
 assert.equal(get('resultCount').textContent,'0 de 2 produtos');get('clearFilters').onclick();
 assert.equal(get('search').value,'');assert.equal(get('filter').value,'all');assert.equal(get('categoryFilter').value,'all');assert.equal(get('publicationFilter').value,'all');assert.equal(get('sort').value,'recent');assert.equal(get('resultCount').textContent,'2 de 2 produtos');
 console.log('OK: lista de categorias existentes, atribuição, criação, remoção e limpeza de filtros no dashboard simulado.');
})().catch(e=>{console.error(e);process.exitCode=1;});

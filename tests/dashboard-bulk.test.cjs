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
 assert.equal(get('bulkOpen').disabled,true);
 run("selected.add('1');selected.add('2');updateSelection()");
 assert.equal(get('bulkOpen').disabled,false);assert.equal(get('bulkOpen').textContent,'Editar selecionados (2)');
 get('bulkOpen').onclick();assert.ok(get('bulkDialog').open);assert.equal(get('bulkCategoryAction').value,'keep');
 assert.ok(get('bulkCategory').options.some(o=>o.value==='Pets'));
 get('bulkCategoryAction').value='assign';get('bulkCategoryAction').onchange();assert.equal(get('bulkCategoryField').hidden,false);
 get('bulkCategory').value='Pets';get('bulkAddTags').value='Heels, Look';get('bulkPublication').value='published';
 await get('bulkForm').onsubmit(event);
 assert.equal(get('bulkDialog').open,false);assert.equal(storage.mm_products_v1[0].category,'Pets');assert.equal(storage.mm_products_v1[1].category,'Pets');assert.equal(storage.mm_products_v1[0].status,'published');assert.deepEqual(storage.mm_products_v1[1].tags,['Heels','Look']);assert.equal(storage.mm_products_v1[0].affiliate_url,'https://onelink.shein.com/64/example');
 get('bulkOpen').onclick();get('bulkAddTags').value='Nova';get('bulkCancel').onclick();assert.deepEqual(storage.mm_products_v1[1].tags,['Heels','Look']);
 get('bulkOpen').onclick();get('bulkCategoryAction').value='new';get('bulkCategoryAction').onchange();get('bulkNewCategory').value='Looks';await get('bulkForm').onsubmit(event);assert.ok(storage.sae_categories_v1.includes('Looks'));
 get('manageCategories').onclick();assert.ok(get('categoryManager').open);get('manageCategory').value='Looks';get('manageCategory').onchange();assert.match(get('manageCount').textContent,/2 produto/);
 get('renameCategoryName').value='Dança';await get('renameCategoryForm').onsubmit(event);assert.equal(storage.mm_products_v1[0].category,'Dança');assert.ok(!storage.sae_categories_v1.includes('Looks'));
 get('manageCategory').value='Dança';get('manageCategory').onchange();
 // Cancel deletion first: no writes, then explicitly confirm.
 context.confirm=()=>false;await get('deleteCategory').onclick();assert.equal(storage.mm_products_v1[0].category,'Dança');
 context.confirm=()=>true;await get('deleteCategory').onclick();assert.equal(storage.mm_products_v1.length,2);assert.equal(storage.mm_products_v1[0].category,'');assert.ok(!storage.sae_categories_v1.includes('Dança'));assert.equal(storage.mm_products_v1[0].affiliate_url,'https://onelink.shein.com/64/example');
 console.log('OK: dashboard de edição em massa, seleção, cancelamento, gestão de categorias e confirmação de exclusão.');
})().catch(e=>{console.error(e);process.exitCode=1;});

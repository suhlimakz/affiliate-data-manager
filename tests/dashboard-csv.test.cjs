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
 get('filter').value=get('categoryFilter').value=get('publicationFilter').value='all';get('sort').value='recent';
 for(const file of ['dashboard.js','csv-settings.js'])run(fs.readFileSync(path.join(__dirname,'../dashboard',file),'utf8'));
 await run('reload()');run("selected.add('1');updateSelection()");
 await get('configureCsv').onclick();assert.equal(get('csvDialog').open,true);assert.equal(get('csvColumns').children.length,18);assert.ok(previewRows()[0].includes('Body'));assert.equal(previewRows().length,1);
 get('csvSelectNone').onclick();assert.equal(get('csvSave').disabled,true);
 check('name');check('affiliate_url');check('price');
 // Change heading and move price above name.
 const header=row('affiliate_url').children[1];header.value='Link';header.oninput();
 while(get('csvColumns').children.indexOf(row('price'))>0)row('price').children[2].children[0].onclick();
 get('csvDelimiter').value=',';get('csvDelimiter').onchange();get('csvDecimal').value=',';get('csvDecimal').onchange();get('csvBom').checked=false;get('csvBom').onchange();
 assert.deepEqual(previewHeaders(),['price','name','Link']);assert.deepEqual(previewRows(),[['49,9','Body',link]]);
 get('csvHeader').checked=false;get('csvHeader').onchange();assert.deepEqual(previewHeaders(),['Coluna 1','Coluna 2','Coluna 3']);assert.deepEqual(previewRows(),[['49,9','Body',link]]);get('csvHeader').checked=true;get('csvHeader').onchange();
 await get('csvSave').onclick();assert.equal(get('csvDialog').open,false);assert.equal(storage[SAE.csvKey].columns.filter(c=>c.enabled).length,3);
 await get('export').onclick();assert.equal(await downloaded.text(),'price,name,Link\r\n"49,9","Body","'+link+'"');assert.match(downloadName,/shein-affiliate-exporter-.*\.csv$/);
 await get('configureCsv').onclick();assert.equal(get('csvDelimiter').value,',');assert.equal(row('affiliate_url').children[1].value,'Link');get('csvReset').onclick();assert.equal(get('csvColumns').children.filter(r=>r.children[0].children[0].checked).length,18);get('csvCancel').onclick();
 await get('configureCsv').onclick();assert.equal(get('csvDelimiter').value,',');get('csvReset').onclick();await get('csvSave').onclick();
 assert.deepEqual(storage[SAE.csvKey],SAE.defaultCsvSettings());
 assert.deepEqual(storage.mm_products_v1,[product,other]);
 console.log('OK: modal CSV, prévia, seleção de colunas, ordem, cabeçalhos, salvar/cancelar, download e restaurar padrão.');
})().catch(e=>{console.error(e);process.exitCode=1;});

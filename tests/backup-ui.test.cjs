const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const Backup=require('../src/backup.js');
const html=fs.readFileSync(path.join(__dirname,'../backup/index.html'),'utf8');
class Element{constructor(){this.value='';this.checked=false;this.hidden=false;this.children=[];this.classList={toggle(){}};}replaceChildren(){this.children=[];}append(...c){this.children.push(...c);}click(){downloads.push(this.download);}}
const els=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
let storage={mm_products_v1:[{id:'1',name:'Current'}]},downloads=[],blocked=false;
Object.defineProperty(global,'navigator',{value:{locks:{request:async(_name,_options,fn)=>fn(blocked?null:{})}},configurable:true});
global.chrome={storage:{local:{get:async keys=>Object.fromEntries(keys.filter(k=>Object.hasOwn(storage,k)).map(k=>[k,structuredClone(storage[k])])),set:async obj=>Object.assign(storage,structuredClone(obj))}}};
const context=vm.createContext({Backup,document:{getElementById:id=>els[id],createElement:()=>new Element()},URL:{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},Blob,setTimeout:f=>f(),confirm:()=>true});
(async()=>{
 els.restoreMode.value='merge';vm.runInContext(fs.readFileSync(path.join(__dirname,'../backup/backup-ui.js'),'utf8'),context);
 await els.downloadBackup.onclick();assert.match(downloads[0],/backup-.*json$/);
 const input=JSON.stringify(Backup.create({mm_products_v1:[{id:'2',name:'Imported'}]}));els.backupFile.files=[{size:input.length,text:async()=>input}];
 await els.backupFile.onchange();assert.equal(els.restorePanel.hidden,false);assert.equal(els.confirmPanel.hidden,false);assert.equal(els.restore.disabled,false);assert.equal(downloads.length,1);
 // Merge: one confirmation, no mandatory safety file.
 context.confirm=()=>false;await els.restore.onclick();assert.equal(storage.mm_products_v1.length,1);
 context.confirm=()=>true;await els.restore.onclick();assert.equal(storage.mm_products_v1.length,2);assert.equal(downloads.length,1);
 els.restoreMode.value='settings';await els.restoreMode.onchange();assert.match(els.modeHint.textContent,/histórico permanecem intactos/);assert.equal(els.restore.disabled,false);assert.equal(els.safetyPanel.hidden,true);
 await els.restore.onclick();assert.equal(storage.mm_products_v1.length,2);assert.match(els.restoreStatus.textContent,/Produtos e histórico preservados/);assert.equal(downloads.length,1);
 // Optional download remains available.
 els.restoreMode.value='merge';await els.restoreMode.onchange();await els.prepareRestore.onclick();assert.match(downloads[1],/seguranca-.*json$/);assert.equal(els.restore.disabled,false);
 // Replace: mandatory safety download and confirmation.
 els.restoreMode.value='replace';await els.restoreMode.onchange();assert.equal(els.confirmPanel.hidden,false);assert.equal(els.restore.disabled,true);assert.equal(els.safetyPanel.hidden,true);
 await els.restore.onclick();assert.equal(storage.mm_products_v1.length,2);
 await els.prepareRestore.onclick();assert.match(downloads[2],/seguranca-.*json$/);assert.equal(els.safetyPanel.hidden,false);assert.equal(els.restore.disabled,true);
 els.safetyConfirmed.checked=true;els.safetyConfirmed.onchange();assert.equal(els.restore.disabled,false);
 await els.restore.onclick();assert.deepEqual(storage.mm_products_v1.map(x=>x.id),['2']);
 // A stale preview must never be silently restored.
 els.restoreMode.value='merge';await els.restoreMode.onchange();storage.mm_products_v1.push({id:'3',name:'New'});
 await els.restore.onclick();assert.match(els.restoreStatus.textContent,/mudaram após a prévia/);assert.equal(els.refreshPreview.hidden,false);assert.equal(els.restore.disabled,true);
 await els.refreshPreview.onclick();assert.equal(els.restore.disabled,false);assert.equal(downloads.length,3);
 // Busy lock errors leave a retry action without starting downloads.
 blocked=true;await els.restoreMode.onchange();assert.equal(els.refreshPreview.hidden,false);assert.equal(els.restore.disabled,true);blocked=false;await els.refreshPreview.onclick();assert.equal(els.restore.disabled,false);
 els.backupFile.files=[{size:4,text:async()=>'{bad'}];await els.backupFile.onchange();assert.equal(els.restorePanel.hidden,true);assert.match(els.fileStatus.textContent,/JSON inválido/);
 console.log('OK: prévia automática, restauração direta, backup opcional/obrigatório, conflito e confirmação.');
})().catch(e=>{console.error(e);process.exitCode=1;});

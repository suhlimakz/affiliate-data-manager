const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const P=require('../src/prospect.js'),Profiles=require('../src/filter-profiles.js');
Object.defineProperty(global,'crypto',{value:require('node:crypto').webcrypto,configurable:true});
Object.defineProperty(global,'navigator',{value:{locks:{request:async(_name,fn)=>fn()}},configurable:true});
let storage={};
global.chrome={storage:{local:{get:async key=>({[key]:structuredClone(storage[key])}),set:async obj=>Object.assign(storage,structuredClone(obj))},onChanged:{addListener(){}}}};
const html=fs.readFileSync(path.join(__dirname,'../garimpo/index.html'),'utf8');
class Element{
 constructor(){this.value='';this.children=[];this.checked=false;this.classList={toggle(){}};}
 replaceChildren(...children){this.children=children;}
 addEventListener(){}
 showModal(){this.open=true;}
 close(){this.open=false;}
}
const els=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
const $=id=>{assert.ok(els[id],id);return els[id];};
let ui={...P.defaults},rendered=0;
const context=vm.createContext({FilterProfiles:Profiles,chrome:global.chrome,$,document:{createElement:()=>new Element()},readForm:()=>({...ui}),setForm:f=>{ui={...f};},render:()=>rendered++,selected:new Set(['1']),applied:{...P.defaults},confirm:()=>true});
const event={preventDefault(){}};
(async()=>{
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../garimpo/profiles-ui.js'),'utf8'),context);
 await vm.runInContext('refreshProfiles()',context);
 assert.equal($('profileApply').disabled,true);assert.equal($('profileNew').disabled,false);
 ui={...P.defaults,minPrice:25,sort:'rate',query:'heels'};$('hideSaved').checked=true;$('searchScope').value='current';
 $('profileNew').onclick();assert.equal($('profileDialog').open,true);$('profileName').value='Dança';
 await $('profileForm').onsubmit(event);assert.equal($('profileDialog').open,false);assert.equal($('profileApply').disabled,false);assert.equal((await Profiles.load()).length,1);
 ui={...P.defaults};$('hideSaved').checked=false;
 await $('profileApply').onclick();assert.equal(ui.minPrice,25);assert.equal(ui.query,'heels');assert.equal(ui.sort,'rate');assert.equal($('hideSaved').checked,true);assert.equal($('searchScope').value,'current');assert.equal(context.selected.size,0);assert.equal(rendered,1);
 $('profileRename').onclick();$('profileName').value='Looks';await $('profileForm').onsubmit(event);assert.equal((await Profiles.load())[0].name,'Looks');
 ui.minPrice=40;context.confirm=()=>false;await $('profileUpdate').onclick();assert.equal((await Profiles.load())[0].filters.minPrice,25);
 context.confirm=()=>true;await $('profileUpdate').onclick();assert.equal((await Profiles.load())[0].filters.minPrice,40);
 $('profileNew').onclick();$('profileCancel').onclick();assert.equal((await Profiles.load()).length,1);
 context.confirm=()=>false;await $('profileDelete').onclick();assert.equal((await Profiles.load()).length,1);
 context.confirm=()=>true;await $('profileDelete').onclick();assert.equal((await Profiles.load()).length,0);assert.equal(ui.minPrice,40);assert.equal($('profileApply').disabled,true);
 console.log('OK: interface de perfis, aplicar, atualizar, renomear, excluir, preservar escopo e cancelar seleção antiga.');
})().catch(e=>{console.error(e);process.exitCode=1});

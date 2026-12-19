const assert=require('node:assert/strict');
const SAE=require('../src/core.js');
const link='https://onelink.shein.com/64/example?ismg_ol=example_01_KOC-C';
const raw='Oferta!\nPreço[R$49,90]\n'+link+'\u200b';
const product={id:'42',name:'Produto "especial"; teste',price:49.9,discount:20,commission:9.98,extra_commission:0,affiliate_url:raw,category:'Moda',tags:['Promoção','Verão'],status:'published',collected_at:'2026-12-17T12:00:00.000Z'};
let store={};
global.chrome={storage:{local:{get:async key=>({[key]:structuredClone(store[key])}),set:async obj=>{store={...store,...structuredClone(obj)};}}}};
function config(keys,other={}){
 const initial=SAE.defaultCsvSettings();
 return {...initial,...other,columns:keys.map(c=>typeof c==='string'?{key:c,header:c,enabled:true}:c)};
}
(async()=>{
 const defaults=SAE.defaultCsvSettings();
 assert.equal(defaults.columns.length,18);assert.deepEqual(await SAE.loadCsvSettings(),defaults);
 assert.equal(SAE.csv([product],defaults),SAE.csv([product]));
 assert.equal(SAE.csv([product],config(['affiliate_url','name','price'])), '\uFEFFaffiliate_url;name;price\r\n"'+link+'";"Produto ""especial""; teste";"49.9"');
 const custom=config([{key:'price',header:'Preço, R$',enabled:true},{key:'affiliate_url',header:'Link',enabled:true},{key:'id',header:'Código',enabled:false}],{delimiter:',',decimal:',',bom:false});
 assert.equal(SAE.csv([product],custom),'"Preço, R$",Link\r\n"49,9","'+link+'"');
 assert.equal(SAE.csv([product],config(['id','price'],{delimiter:'\t',includeHeader:false,bom:false})),'"42"\t"49.9"');
 assert.equal(SAE.csv([],config(['id'],{bom:false})),'id');
 assert.equal(SAE.csv([],config(['id'],{includeHeader:false,bom:false})),'');
 assert.equal(SAE.csv([product],config(['promotional_text'])), '\uFEFFpromotional_text\r\n"'+raw+'"');
 assert.equal(SAE.csv([{...product,name:'=SUM(1+1)'}],config([{key:'name',header:'=A1',enabled:true}])), '\uFEFF\'=A1\r\n"\'=SUM(1+1)"');
 assert.equal(SAE.csv([product],config([{key:'name',header:'Nome "curto"',enabled:true}])), '\uFEFF"Nome ""curto"""\r\n"Produto ""especial""; teste"');
 assert.throws(()=>SAE.csv([product],config([])),/pelo menos uma/);
 assert.throws(()=>SAE.csv([product],config(['unknown'])),/inválidos/);
 assert.throws(()=>SAE.csv([product],config(['id','id'])),/repetidos/);
 assert.throws(()=>SAE.csv([product],config([{key:'name',header:' ',enabled:true}])),/cabeçalho/);
 assert.throws(()=>SAE.csv([product],config([{key:'name',header:'Preço',enabled:true},{key:'price',header:'preco',enabled:true}])),/diferentes/);
 await SAE.saveCsvSettings(custom);
 const saved=await SAE.loadCsvSettings();
 assert.equal(saved.columns.length,18);
 assert.deepEqual(saved.columns.filter(c=>c.enabled).map(c=>c.key),['price','affiliate_url']);
 assert.equal(SAE.csv([product],saved),SAE.csv([product],custom));
 assert.equal(saved.delimiter,',');assert.equal(saved.decimal,',');assert.equal(saved.bom,false);
 // Invalid saves do not overwrite the previous configuration.
 await assert.rejects(SAE.saveCsvSettings(config([])),/pelo menos uma/);
 assert.deepEqual(await SAE.loadCsvSettings(),saved);
 await SAE.saveCsvSettings(defaults);assert.deepEqual(await SAE.loadCsvSettings(),defaults);
 store[SAE.csvKey]={columns:[]};assert.deepEqual(await SAE.loadCsvSettings(),defaults);
 console.log('OK: personalização de colunas, cabeçalhos, ordem, separadores, segurança, persistência e padrão.');
})().catch(e=>{console.error(e);process.exitCode=1;});

const assert=require('node:assert/strict');
const SAE=require('../src/core.js');
const link='https://onelink.shein.com/64/example?ismg_ol=example_01_KOC-C';
const raw='Oferta SHEIN!\u200b\nPreço[R$57,99]\nProduto\n'+link+'\u200b\u00a0';
let stored=[{id:'1',affiliate_url:raw}];
global.chrome={storage:{local:{get:async()=>({mm_products_v1:stored}),set:async x=>{stored=x.mm_products_v1;}}}};
(async()=>{assert.equal(SAE.parseShare(raw),link);const [p]=await SAE.load();assert.equal(p.affiliate_url,link);assert.equal(stored[0].affiliate_url,link);assert.equal(p.promotional_text,raw.trim());assert.equal(SAE.merge([], [{id:'2',affiliate_url:raw}])[0].affiliate_url,link);assert.ok(SAE.csv([{id:'2',affiliate_url:raw}]).includes('"'+link+'";"Oferta'));assert.equal(SAE.parseShare(link+'\n'+link),link);console.log('OK: limpeza, migracao e CSV');})().catch(e=>{console.error(e);process.exitCode=1;});

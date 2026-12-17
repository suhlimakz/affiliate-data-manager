const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const SAE=require('../src/core.js');
(()=>{
 const card=(id,name,price,chosen,extra={})=>{
 const fields={
  'check-commodity-card_goodsName__':name,
  'check-commodity-card_amount__':price,
  'check-commodity-card_pickContent__':chosen,
  ...extra
 };
 return {querySelector(sel){
  if(sel==='[id^="beatingHeart"]')return id?{id:'beatingHeart'+id}:null;
  if(sel.includes('imageContainer__'))return {getAttribute:key=> key==='data-src'?'http://img.ltwebstatic.com/example.jpg':'data:image/png;base64,123'};
  const key=sel.match(/"([^"]+)"/)?.[1];return fields[key]?{textContent:fields[key]}:null;
 }};
 };
 const cards=[
 card('146309700','INAWLY Body preto','R$85,90','Escolher',{'check-commodity-card_newAmount__':'R$17,18','check-commodity-card_extraCommissionText__':'+ R$30,00 Extra','card-item_review__':'(1000+)'}),
 card('13088167','Sandália','R$1.161,59','Escolhido',{'check-commodity-card_discounts__':'-20%'}),
 card(null,'','','')
 ];
 const context={location:new URL('https://m.shein.com/br/affiliate/items'),URL,document:{querySelectorAll:sel=>{assert.equal(sel,'[class*="check-commodity-card_commodityCard__"]');return cards;}}};
 const result=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/extractor.js'),'utf8')+'\ncollectShein();',context);
 assert.equal(result.products.length,2);assert.equal(result.skipped,1);
 const [first,second]=result.products;
 assert.equal(first.id,'146309700');assert.equal(first.price,85.9);assert.equal(first.commission,17.18);assert.equal(first.extra_commission,30);assert.equal(first.image_url,'https://img.ltwebstatic.com/example.jpg');assert.equal(first.chosen,false);assert.equal(first.discount,null);
 assert.equal(second.price,1161.59);assert.equal(second.chosen,true);assert.equal(second.discount,20);assert.equal(second.commission,null);
 const link='https://onelink.shein.com/64/example?ismg_ol=example';
 assert.equal(SAE.parseShare('Oferta!\n'+link),link);
 assert.throws(()=>SAE.parseShare('https://example.org'));
 assert.throws(()=>SAE.parseShare(link+' '+link+'2'));
 const merged=SAE.merge([{...first,affiliate_url:link,category:'Body'}],[{...first,price:70},second]);assert.equal(merged.length,2);assert.equal(merged[0].affiliate_url,link);assert.equal(merged[0].price,70);assert.equal(merged[0].category,'Body');
 assert.match(SAE.csv([{...first,name:'"Teste";\nproduto'}]),/"""Teste"";\nproduto"/);
 assert.match(SAE.csv([{...first,name:'=1+1'}]),/"'=1\+1"/);
 console.log('OK: extração, valores monetários, favoritos, imagem, deduplicação, links e CSV.');
})();

const assert=require('node:assert/strict');
const SAE=require('../src/core.js');
const now='2026-12-19T15:00:00Z';
const link='https://onelink.shein.com/64/a?ismg_ol=x';
const items=[
 {id:'1',name:'Body',category:'Moda',tags:['Promoção','Heels'],status:'pending',price:12,affiliate_url:link,promotional_text:'Texto '+link,updated_at:'old'},
 {id:'2',name:'Sapato',category:'Pets',tags:['HEELS','Look'],status:'archived',price:33,affiliate_url:'',updated_at:'old'},
 {id:'3',name:'Bolsa',category:'Moda',tags:[],status:'published',updated_at:'old'},
];
const cats=['Moda','Pets','Vazio'];
const fields={categoryAction:'keep',category:'',addTags:'',removeTags:'',publication:'keep'};
const edit=(ids,patch)=>SAE.bulkEdit(items,cats,ids,{...fields,...patch},now);
const original=structuredClone(items);
let result=edit(['1','2'],{categoryAction:'assign',category:'moda',addTags:'Heels, Coleção',removeTags:'promocao',publication:'published'});
assert.equal(result.changed,2);assert.equal(result.total,2);
assert.deepEqual(result.products[0].tags,['Heels','Coleção']);
assert.deepEqual(result.products[1].tags,['HEELS','Look','Coleção']);
assert.equal(result.products[1].category,'Moda');assert.equal(result.products[0].status,'published');
assert.equal(result.products[0].affiliate_url,link);assert.equal(result.products[0].promotional_text,'Texto '+link);assert.equal(result.products[0].price,12);assert.equal(result.products[0].updated_at,now);assert.strictEqual(result.products[2],items[2]);
assert.deepEqual(items,original);
result=edit(['1'],{categoryAction:'clear'});assert.equal(result.products[0].category,'');assert.deepEqual(result.products[0].tags,items[0].tags);assert.equal(result.products[0].status,'pending');assert.ok(result.categories.includes('Moda'));
result=edit(['1','2'],{categoryAction:'new',category:'  Nova  '});assert.ok(result.categories.includes('Nova'));assert.equal(result.products[0].category,'Nova');
result=edit(['1'],{categoryAction:'new',category:'MODA'});assert.equal(result.changed,0);assert.equal(result.products[0].updated_at,'old');assert.equal(result.categories.filter(c=>SAE.fold(c)==='moda').length,1);
result=edit(['1'],{removeTags:'ausente',addTags:'HEELS'});assert.equal(result.changed,0);
assert.throws(()=>edit(['1'],{}),/Escolha pelo menos/);
assert.throws(()=>edit(['1','999'],{addTags:'x'}),/não existe mais/);
assert.throws(()=>edit(['1'],{addTags:'promoção',removeTags:'promocao'}),/adicionada e removida/);
assert.throws(()=>edit(['1'],{categoryAction:'assign',category:'não existe'}),/Categoria não encontrada/);
assert.throws(()=>edit(['1'],{publication:'wrong'}),/Status inválido/);
result=SAE.changeCategory(items,cats,'Moda','rename','Looks',now);
assert.equal(result.changed,2);assert.equal(result.products[0].category,'Looks');assert.equal(result.products[2].category,'Looks');assert.ok(!result.categories.includes('Moda'));assert.ok(result.categories.includes('Looks'));assert.strictEqual(result.products[1],items[1]);
result=SAE.changeCategory(items,cats,'Moda','rename','MODA',now);assert.equal(result.products[0].category,'MODA');assert.equal(result.categories.filter(c=>SAE.fold(c)==='moda').length,1);
assert.throws(()=>SAE.changeCategory(items,cats,'Moda','rename','pêts',now),/já existe/);
result=SAE.changeCategory(items,cats,'Vazio','rename','Reserva',now);assert.equal(result.changed,0);assert.ok(result.categories.includes('Reserva'));
result=SAE.changeCategory(items,cats,'Moda','delete','',now);assert.equal(result.changed,2);assert.equal(result.products.length,3);assert.equal(result.products[0].category,'');assert.equal(result.products[0].affiliate_url,link);assert.equal(result.products[0].price,12);assert.ok(!result.categories.includes('Moda'));
result=SAE.changeCategory(items,cats,'Vazio','delete','',now);assert.equal(result.changed,0);assert.ok(!result.categories.includes('Vazio'));
let writes=[];global.chrome={storage:{local:{set:async obj=>writes.push(obj)}}};
(async()=>{await SAE.saveOrganization(result.products,result.categories);assert.equal(writes.length,1);assert.equal(writes[0].mm_products_v1.length,3);assert.ok(!writes[0].sae_categories_v1.includes('Vazio'));console.log('OK: edição em massa, tags, status, categoria, renomeação, exclusão, preservação de dados e gravação conjunta.');})().catch(e=>{console.error(e);process.exitCode=1;});

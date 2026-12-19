const assert=require('node:assert/strict');
const SAE=require('../src/core.js');
const Analytics=require('../src/analytics.js');
const link='https://onelink.shein.com/64/example';
const products=[
 {id:'1',name:'Body',price:100,commission:10,extra_commission:2,affiliate_url:'Oferta '+link,category:'Moda',status:'published',updated_at:'2026-12-10'},
 {id:'2',name:'Calça',price:50,commission:10,extra_commission:null,category:'móda',status:'archived',updated_at:'2026-12-15'},
 {id:'3',name:'Bolsa',price:0,commission:0,extra_commission:0,status:'unknown',affiliate_url:'https://example.com'},
 {id:'4',name:'Sapato',price:100,commission:null,extra_commission:-3,category:'Dança',promotional_text:'Oferta '+link},
 {id:'5',name:'Meia',price:50,commission:-2,category:'Dança'}
];
const state={mm_products_v1:products,[SAE.categoryKey]:['Moda','Dança','Vazia'],[SAE.exportHistoryKey]:{events:[],index:[{id:'1',last:'2026-12-12'},{id:'2',last:'2026-12-12'},{id:'deleted',last:'2026-12-12'}]}};
const original=structuredClone(state);
const snapshot=Analytics.fromStorage(state);
assert.deepEqual(state,original);
const m=Analytics.calculate(snapshot);
assert.equal(m.total,5);assert.equal(m.linked,2);assert.equal(m.coverage,40);
assert.deepEqual(m.commission,{count:3,total:20});assert.deepEqual(m.extra,{count:2,total:2});assert.deepEqual(m.rate,{count:2,average:15});
assert.deepEqual(m.statuses,{pending:3,published:1,archived:1});
assert.deepEqual(m.exports,{never:3,exported:1,changed:1});
assert.equal(m.categories.find(c=>c.label==='Moda').count,2);
assert.equal(m.categories.find(c=>c.label==='Sem categoria').commission.total,0);
assert.equal(m.categories.find(c=>c.label==='Dança').commission.total,null);
assert.ok(!m.categories.some(c=>c.label==='Vazia'));
assert.deepEqual(m.ranking.map(p=>p.id),['1','2','3']);
assert.equal(Analytics.calculate(snapshot,{category:'cat:moda',link:'linked',publication:'published',exportMode:'exported'}).total,1);
assert.equal(Analytics.calculate(snapshot,{exportMode:'exported'}).total,2);
assert.equal(Analytics.calculate(snapshot,{exportMode:'changed'}).total,1);
assert.equal(Analytics.calculate(snapshot,{query:'calca'}).total,1);
assert.equal(Analytics.calculate(snapshot,{category:'none'}).total,1);
const empty=Analytics.calculate(Analytics.fromStorage({}));
assert.equal(empty.total,0);assert.equal(empty.coverage,null);assert.equal(empty.commission.total,null);assert.equal(empty.rate.average,null);
assert.throws(()=>Analytics.fromStorage({mm_products_v1:{}}),/Coleção/);
assert.throws(()=>Analytics.fromStorage({[SAE.exportHistoryKey]:{}}),/Histórico/);
assert.equal(Analytics.rate({price:0,commission:5}),null);
assert.equal(Analytics.rate({price:10,commission:0}),0);
assert.equal(Analytics.rate({price:10,commission:-1}),null);
const big=Analytics.fromStorage({mm_products_v1:Array.from({length:20},(_,i)=>({id:String(i),commission:i}))});
assert.equal(Analytics.calculate(big).ranking.length,10);
assert.equal(Analytics.calculate(big).ranking[0].commission,19);
console.log('OK: dashboard statistics, estimates, filters, missing values, export statuses, ranking and read-only snapshot.');

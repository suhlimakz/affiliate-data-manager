const assert=require('node:assert/strict');
const P=require('../src/prospect.js');
const SAE=require('../src/core.js');
const sample=[
 {id:'1',name:'Body de dança',price:50,commission:10,extra_commission:0,discount:10,chosen:false},
 {id:'2',name:'Body preto',price:100,commission:15,extra_commission:30,discount:40,chosen:false},
 {id:'3',name:'Salto',price:70,commission:20,extra_commission:5,discount:20,chosen:true},
 {id:'4',name:'Meia',price:30,commission:0,extra_commission:null,discount:0,chosen:false},
 {id:'5',name:'Top',price:null,commission:null,extra_commission:null,discount:null,chosen:null},
 {id:'6',name:'Joelheira',price:0,commission:2,extra_commission:null,discount:null,chosen:false},
];
const ids=x=>x.items.map(p=>p.id);
assert.deepEqual(ids(P.filter(sample)),['2','1','6']);
assert.deepEqual(ids(P.filter(sample,{minPrice:40,maxPrice:80})),['1']);
assert.deepEqual(ids(P.filter(sample,{minCommission:12})),['2']);
assert.deepEqual(ids(P.filter(sample,{minRate:20})),['1']);
assert.deepEqual(ids(P.filter(sample,{minDiscount:25})),['2']);
assert.deepEqual(ids(P.filter(sample,{extraOnly:true})),['2']);
assert.deepEqual(ids(P.filter(sample,{limit:1,sort:'priceAsc'})),['6']);
assert.equal(P.filter(sample,{limit:1}).total,3);
assert.deepEqual(ids(P.filter(sample,{sort:'rate'})),['1','2','6']);
assert.deepEqual(ids(P.filter(sample,{sort:'discount'})),['2','1','6']);
assert.deepEqual(ids(P.filter(sample,{sort:'extra'})),['2','1','6']);
assert.deepEqual(ids(P.filter(sample,{sort:'priceDesc'})),['2','1','6']);
assert.deepEqual(ids(P.filter(sample,{query:'danca'})),['1']);
assert.equal(P.filter(sample,{ignoreChosen:false,ignoreZero:false}).total,6);
assert.equal(P.rate(sample[5]),null);
assert.throws(()=>P.filter(sample,{minPrice:10,maxPrice:2}));
assert.throws(()=>P.filter(sample,{limit:0}));
assert.throws(()=>P.filter(sample,{minRate:-1}));
assert.deepEqual(P.merge(sample,[{...sample[0],price:42}]).map(x=>x.price),[42,100,70,30,null,0]);
assert.equal(SAE.merge([{...sample[0],affiliate_url:'https://onelink.shein.com/64/example',category:'Dance'}],[sample[0]])[0].affiliate_url,'https://onelink.shein.com/64/example');
console.log('OK: filtros, limites, ordenação, percentual, dados ausentes, deduplicação e preservação de links.');

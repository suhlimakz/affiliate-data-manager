// Read-only statistics of the local collection, never sales or realized income.
const Analytics = (() => {
  const core = typeof module !== 'undefined' ? require('./core.js') : SAE;
  const productKey='mm_products_v1';
  const keys=[productKey,core.categoryKey,core.exportHistoryKey];
  const known=n=>Number.isFinite(n)&&n>=0;
  const rate=p=>known(p.price)&&p.price>0&&known(p.commission)&&Number.isFinite(100*(p.commission/p.price))?100*(p.commission/p.price):null;
  function money(items,field){
    const values=items.map(p=>p[field]).filter(known);
    return {count:values.length,total:values.length?values.reduce((a,b)=>a+b,0):null};
  }
  function fromStorage(data){
    const products=data[productKey]===undefined?[]:data[productKey];
    if(!Array.isArray(products)||products.some(p=>!p||typeof p!=='object'))throw Error('Coleção local inválida.');
    const history=data[core.exportHistoryKey]===undefined?core.emptyExportHistory():data[core.exportHistoryKey];
    if(!history||!Array.isArray(history.index)||!Array.isArray(history.events)||history.index.some(p=>!p||typeof p!=='object'))throw Error('Histórico local inválido.');
    const items=products.map(p=>{
      let link='';
      for(const value of [p.affiliate_url,p.promotional_text]){try{link=core.parseShare(value);break;}catch{}}
      return {...p,affiliate_url:link};
    });
    return {items,categories:core.categories(data[core.categoryKey],items),history};
  }
  function calculate(snapshot,filters={}){
    const index=core.exportIndex(snapshot.history);
    const items=core.filterExports(core.filterProducts(snapshot.items,filters),filters.exportMode,index);
    const groups=new Map();
    const labels=new Map(snapshot.categories.map(c=>[core.fold(c),c]));
    const statuses={pending:0,published:0,archived:0};
    const exports={never:0,exported:0,changed:0};
    let linked=0;
    for(const p of items){
      if(p.affiliate_url)linked++;
      statuses[core.status(p.status)]++;
      exports[core.exportStatus(p,index)]++;
      const key=core.fold(p.category);
      if(!groups.has(key))groups.set(key,{label:labels.get(key)||String(p.category??'').trim()||'Sem categoria',items:[]});
      groups.get(key).items.push(p);
    }
    const rates=items.map(rate).filter(n=>n!==null);
    const categories=[...groups.values()].map(g=>({label:g.label,count:g.items.length,commission:money(g.items,'commission')}))
      .sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label,'pt-BR'));
    const ranking=items.filter(p=>known(p.commission)).sort((a,b)=>b.commission-a.commission||String(a.id).localeCompare(String(b.id))).slice(0,10)
      .map(p=>({...p,rate:rate(p),categoryLabel:labels.get(core.fold(p.category))||'Sem categoria'}));
    return {total:items.length,linked,coverage:items.length?100*linked/items.length:null,commission:money(items,'commission'),extra:money(items,'extra_commission'),
      rate:{count:rates.length,average:rates.length?rates.reduce((a,b)=>a+b,0)/rates.length:null},statuses,exports,categories,ranking};
  }
  return {keys,fromStorage,calculate,rate};
})();
if(typeof module!=='undefined')module.exports=Analytics;

// Local history view. No requests, writes or changes to the collection.
const Variations=(()=>{
 const S=typeof module!=='undefined'?require('./core.js'):SAE;
 const fields={price:'Preço',commission:'Comissão base',extra_commission:'Comissão extra'};
 const valid=n=>Number.isFinite(n)&&n>=0;
 const date=v=>Date.parse(v);
 function list(items,filters={},now=Date.now()){
  const {query='',type='all',source='all',period='all',latest=true}=filters;
  const rows=[];
  for(const p of S.filterProducts(items,{query})){
   const seen=new Set();
   const events=(Array.isArray(p.value_history)?p.value_history:[]).filter(e=>e&&Number.isFinite(date(e.at))&&['capture','manual'].includes(e.source)&&e.changes).sort((a,b)=>date(b.at)-date(a.at));
   for(const e of events)for(const field of S.variationFields){
    const c=e.changes[field];if(!c||!valid(c.before)||!valid(c.after)||c.before===c.after)continue;
    if(latest&&seen.has(field))continue;
    seen.add(field);
    // Latest means latest across all sources, even when the filtered source would hide it.
    const direction=c.after<c.before?'down':'up';
    if(type!=='all'&&type!==field+':'+direction)continue;
    if(source!=='all'&&e.source!==source)continue;
    if(period!=='all'&&(date(e.at)<now-Number(period)*86400000||date(e.at)>now))continue;
    rows.push({id:p.id,name:p.name,category:p.category,field,direction,source:e.source,at:e.at,before:c.before,after:c.after,current:valid(p[field])?p[field]:null,difference:c.after-c.before,percent:c.before>0?100*((c.after-c.before)/c.before):null});
   }
  }
  return rows.sort((a,b)=>date(b.at)-date(a.at)||String(a.id).localeCompare(String(b.id))||a.field.localeCompare(b.field));
 }
 function summary(rows){
  return {count:rows.length,products:new Set(rows.map(r=>String(r.id))).size,priceDrops:rows.filter(r=>r.field==='price'&&r.direction==='down').length,commissionIncreases:rows.filter(r=>r.field!=='price'&&r.direction==='up').length};
 }
 return {fields,list,summary};
})();
if(typeof module!=='undefined')module.exports=Variations;

// Estado do lote é independente da coleção e não muda o formato do CSV.
const Batch=(()=>{
 const key='sae_batch_v1', stopKey='sae_batch_stop_v1', lock='sae-affiliate-processing';
 const load=async()=> (await chrome.storage.local.get(key))[key]||null;
 const save=async job=>chrome.storage.local.set({[key]:job});
 const requestStop=async id=>chrome.storage.local.set({[stopKey]:id});
 const stopped=async id=>(await chrome.storage.local.get(stopKey))[stopKey]===id;
 const make=(products,id)=>({id,status:'running',items:[...new Map(products.map(p=>[p.id,{id:p.id,name:p.name,status:'pending',error:''}])).values()]});
 const set=(job,id,status,error='')=>({...job,items:job.items.map(p=>p.id===id?{...p,status,error}:p)});
 const counts=job=>{const c={total:job?.items.length||0,success:0,failed:0,pending:0,processing:0};for(const p of job?.items||[])if(p.status in c)c[p.status]++;return c;};
 const badge=job=>{
  if(job?.status!=='running')return {text:'',title:'SHEIN Affiliate Exporter',color:'#193c31'};
  const c=counts(job), remaining=c.pending+c.processing, waiting=!!job.waitingFor;
  return {text:remaining>999?'999+':String(remaining),title:'SHEIN Affiliate Exporter · '+(c.success+c.failed)+'/'+c.total+' processados'+(waiting?(job.mode==='network'?' · Pausado: mude para outra aba':' · Pausado: volte à aba SHEIN'):' · Processando'),color:waiting?'#b56b16':'#193c31'};
 };
 const retryIds=job=>(job?.items||[]).filter(p=>p.status!=='success').map(p=>p.id);
 async function run(job,handlers){
  await handlers.persist(job);
  for(const item of job.items){
   if(await handlers.shouldStop()){job={...job,status:'stopped',waitingFor:null};await handlers.persist(job);return job;}
   job=set(job,item.id,'processing');await handlers.persist(job);
   try{
    const result=await handlers.process(item,{shouldStop:handlers.shouldStop,setWaiting:async tabId=>{
     if((job.waitingFor||null)===(tabId||null))return;
     job={...job,waitingFor:tabId||null};await handlers.persist(job);
    }});
    if(result?.stopped){job={...set(job,item.id,'pending'),status:'stopped',waitingFor:null};await handlers.persist(job);return job;}
    job=set(job,item.id,'success');
   }
   catch(e){job=set(job,item.id,'failed',e?.message||String(e));}
   job={...job,waitingFor:null};await handlers.persist(job);
  }
  job={...job,status:'finished',waitingFor:null};await handlers.persist(job);return job;
 }
 return {key,stopKey,lock,load,save,requestStop,stopped,make,set,counts,retryIds,run,badge};
})();
if(typeof module!=='undefined')module.exports=Batch;

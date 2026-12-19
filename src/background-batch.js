// Service-worker runner. All progress is persisted by Batch, independently of the garimpo tab.
const BackgroundBatch=(()=>{
 const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const sourcePattern=/^https:\/\/m\.shein\.com\/br\/affiliate(?:[/?#]|$)/;
 async function inject(tabId,func,args){
  let timer;
  try{
   const [entry]=await Promise.race([chrome.scripting.executeScript({target:{tabId},world:'MAIN',func,args,injectImmediately:true}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Tempo esgotado ao acessar a aba SHEIN.')),10000);})]);
   if(!entry?.result)throw new Error('A página não retornou o resultado da captura.');
   return entry.result;
  }finally{clearTimeout(timer);}
 }
 async function process(p,controls){
  const latest=await SAE.load();
  if(latest.some(x=>x.id===p.id&&x.affiliate_url))return;
  if(!p.source_tab_id)throw new Error('Capture novamente na pesquisa SHEIN.');
  const tabId=p.source_tab_id,token=crypto.randomUUID();
  let attempted=false, result;
  try{
   for(;;){
    if(await controls.shouldStop())return {stopped:true};
    let tab;try{tab=await chrome.tabs.get(tabId);}catch{throw new Error('Aba de origem indisponível. Capture novamente na pesquisa SHEIN.');}
    if(!sourcePattern.test(tab.url||''))throw new Error('Aba de origem indisponível.');
    attempted=true;result=await inject(tabId,beginNetworkShare,[String(p.id),token,Date.now()+10000]);
    if(result.error)throw new Error(result.error);
    if(result.started){await controls.setWaiting(null);break;}
    if(!result.waiting)throw new Error('Não foi possível iniciar a captura em segundo plano.');
    await controls.setWaiting(tabId);
    await sleep(850);
   }
   const deadline=Date.now()+22000;
   do{
    await sleep(500);
    result=await inject(tabId,readNetworkShare,[token]);
    if(result.error)throw new Error(result.error);
    if(result.link)break;
   }while(result.pending&&Date.now()<deadline);
   if(!result?.link||String(result.goodsId)!==String(p.id))throw new Error('Nenhuma resposta correspondente ao produto. Tente pelo método de área de transferência.');
   const link=SAE.parseShare(result.link);
   if(link!==result.link)throw new Error('Resposta sem link comissionado válido.');
   const fresh=await SAE.load();
   if(fresh.some(x=>x.id!==p.id&&x.affiliate_url===link))throw new Error('Link duplicado.');
   await SAE.save(SAE.merge(fresh,[{...p,affiliate_url:link,promotional_text:''}]));
  }finally{
   if(attempted)await inject(tabId,readNetworkShare,[token,true]).catch(()=>{});
  }
 }
 async function start(ids,respond){
  if(!navigator.locks){respond({ok:false,error:'Atualize o Chrome para processar em segundo plano.'});return;}
  let acknowledged=false;
  const reply=value=>{if(!acknowledged){acknowledged=true;try{respond(value);}catch{}}};
  try{
   await navigator.locks.request(Batch.lock,{ifAvailable:true},async lock=>{
    if(!lock){reply({ok:false,error:'Já existe um lote em execução. Aguarde ou interrompa.'});return;}
    const byId=new Map((await Prospect.load()).map(p=>[String(p.id),p]));
    const chosen=[...new Set(ids.map(String))].map(id=>byId.get(id)||{id,name:'Produto '+id});
    if(!chosen.length){reply({ok:false,error:'Nenhum produto selecionado.'});return;}
    let job={...Batch.make(chosen,crypto.randomUUID()),mode:'network'};
    try{
     await Batch.save(job);reply({ok:true,id:job.id});
     await Batch.run(job,{persist:async j=>{job=j;await Batch.save(j);},shouldStop:()=>Batch.stopped(job.id),process:(item,controls)=>process(byId.get(String(item.id))||item,controls)});
    }catch(e){
     // Do not repeat an uncertain click after a worker interruption.
     job={...job,status:'stopped',waitingFor:null,items:job.items.map(p=>p.status==='processing'?{...p,status:'pending'}:p)};
     await Batch.save(job).catch(()=>{});reply({ok:false,error:e?.message||'Falha ao iniciar lote.'});
    }
   });
  }catch(e){reply({ok:false,error:e.message});}
 }
 return {process,start};
})();
if(typeof module!=='undefined')module.exports=BackgroundBatch;

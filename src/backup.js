// Portable local backups; only explicit durable keys are eligible.
const Backup=(()=>{
 const S=typeof module!=='undefined'?require('./core.js'):SAE;
 const F=typeof module!=='undefined'?require('./filter-profiles.js'):FilterProfiles;
 const B=typeof module!=='undefined'?require('./batch.js'):Batch;
 const format='shein-affiliate-exporter-backup',schema=1;
 const productKey='mm_products_v1',targetKey='sae_capture_target',stayKey='sae_capture_stay';
 const settingsLock='sae-backup-preferences';
 const keys=[productKey,S.categoryKey,S.csvKey,S.exportHistoryKey,F.key,targetKey,stayKey];
 const settingsKeys=[S.categoryKey,S.csvKey,F.key,targetKey,stayKey];
 const maxBytes=12*1024*1024;
 const valid=(condition,msg)=>{if(!condition)throw new Error(msg);};
 const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 const str=(v,max=45000)=>typeof v==='string'&&v.length<=max;
 const timestamp=v=>str(v,64)&&Number.isFinite(Date.parse(v));
 const id=v=>str(v,30)&&/^\d+$/.test(v);
 const arrays=(v,max,label)=>{valid(Array.isArray(v)&&v.length<=max,label+' inválido ou excede o limite.');return v;};
 function valueHistory(value){
  return arrays(value,S.variationLimit,'Histórico de valores').map(e=>{
   valid(object(e)&&timestamp(e.at)&&['capture','manual'].includes(e.source)&&object(e.changes),'Variação inválida.');
   const fields=Object.keys(e.changes);
   valid(fields.length>0&&fields.every(k=>S.variationFields.includes(k)),'Campo de variação inválido.');
   const changes={};
   for(const k of S.variationFields)if(Object.hasOwn(e.changes,k)){
    const c=e.changes[k];
    valid(object(c)&&[c.before,c.after].every(n=>Number.isFinite(n)&&n>=0)&&c.before!==c.after,'Valores de variação inválidos.');
    changes[k]={before:c.before,after:c.after};
   }
   return {at:e.at,source:e.source,changes};
  });
 }
 function products(value){
  const seen=new Set();
  return arrays(value,100000,'Lista de produtos').map(p=>{
   valid(object(p)&&id(p.id)&&str(p.name)&&p.name.trim()&&!seen.has(p.id),'Produto com ID, nome inválido ou duplicado.');
   seen.add(p.id);const out={id:p.id,name:p.name};
   for(const k of ['price','discount','commission','extra_commission'])if(Object.hasOwn(p,k)){
    valid(p[k]===null||(typeof p[k]==='number'&&Number.isFinite(p[k])&&p[k]>=0),'Valor numérico inválido no produto '+p.id+'.');out[k]=p[k];
   }
   for(const k of ['reviews','source','category','affiliate_url','promotional_text','image_url'])if(Object.hasOwn(p,k)){
    valid(str(p[k]),'Campo inválido no produto '+p.id+'.');out[k]=p[k];
   }
   if(out.affiliate_url){valid(S.parseShare(out.affiliate_url)===out.affiliate_url,'Link comissionado inválido no produto '+p.id+'.');}
   if(out.image_url){let good=false;try{const u=new URL(out.image_url);good=u.protocol==='https:'&&u.hostname.endsWith('.ltwebstatic.com')&&!u.username&&!u.password;}catch{}valid(good,'Imagem inválida no produto '+p.id+'.');}
   for(const k of ['collected_at','updated_at'])if(Object.hasOwn(p,k)){valid(p[k]===''||timestamp(p[k]),'Data inválida no produto '+p.id+'.');out[k]=p[k];}
   if(Object.hasOwn(p,'chosen')){valid(p.chosen===null||typeof p.chosen==='boolean','Estado inválido.');out.chosen=p.chosen;}
   if(Object.hasOwn(p,'tags')){valid(str(p.tags)||Array.isArray(p.tags)&&p.tags.every(t=>str(t,1000)),'Tags inválidas.');out.tags=S.tags(p.tags);}
   if(Object.hasOwn(p,'status')){valid(Object.hasOwn(S.statuses,p.status),'Status inválido.');out.status=p.status;}
   if(Object.hasOwn(p,'value_history'))out.value_history=valueHistory(p.value_history);
   return out;
  });
 }
 function categories(value,items){
  valid(Array.isArray(value)&&value.every(v=>str(v,1000)),'Categorias inválidas.');
  return S.categories(value,items);
 }
 function history(value){
  valid(object(value),'Histórico inválido.');
  const seen=new Set();
  const index=arrays(value.index,100000,'Índice de exportações').map(p=>{
   valid(object(p)&&id(p.id)&&!seen.has(p.id)&&timestamp(p.last)&&Number.isSafeInteger(p.count)&&p.count>=1,'Registro de produto exportado inválido.');
   seen.add(p.id);return {id:p.id,last:p.last,count:p.count};
  });
  const events=arrays(value.events,100,'Histórico de exportações').map(e=>{
   valid(object(e)&&timestamp(e.at)&&str(e.filename,500)&&Number.isInteger(e.columns)&&e.columns>=1&&e.columns<=18,'Registro de exportação inválido.');
   const ids=arrays(e.ids,100000,'IDs do registro');valid(ids.length>0&&ids.every(i=>id(i)&&seen.has(i))&&new Set(ids).size===ids.length,'IDs de exportação inválidos.');
   return {at:e.at,filename:e.filename,columns:e.columns,ids:[...ids]};
  });
  const indexMap=new Map(index.map(p=>[p.id,p])),counts=new Map();
  for(const e of events)for(const i of e.ids){counts.set(i,(counts.get(i)||0)+1);valid(Date.parse(indexMap.get(i).last)>=Date.parse(e.at),'Data do índice de exportações incompatível.');}
  for(const [i,count] of counts)valid(indexMap.get(i).count>=count,'Contagem de exportações incompatível.');
  return {events,index};
 }
 function data(raw){
  valid(object(raw)&&keys.every(k=>Object.hasOwn(raw,k)),'Backup incompleto.');
  const items=products(raw[productKey]);
  valid(Number.isInteger(raw[targetKey])&&raw[targetKey]>=1&&raw[targetKey]<=10000&&typeof raw[stayKey]==='boolean','Preferências de captura inválidas.');
  return {[productKey]:items,[S.categoryKey]:categories(raw[S.categoryKey],items),[S.csvKey]:S.validateCsvSettings(raw[S.csvKey]),[S.exportHistoryKey]:history(raw[S.exportHistoryKey]),[F.key]:F.validate(raw[F.key]),[targetKey]:raw[targetKey],[stayKey]:raw[stayKey]};
 }
 function fromStorage(raw){
  return data({[productKey]:raw[productKey]??[],[S.categoryKey]:raw[S.categoryKey]??[],[S.csvKey]:raw[S.csvKey]??S.defaultCsvSettings(),[S.exportHistoryKey]:raw[S.exportHistoryKey]??S.emptyExportHistory(),[F.key]:raw[F.key]??[],[targetKey]:raw[targetKey]??50,[stayKey]:raw[stayKey]??false});
 }
 function create(raw,at=new Date().toISOString()){
  return {format,schema,version:'1.11.0',createdAt:at,data:fromStorage(raw)};
 }
 function parse(text){
  valid(typeof text==='string'&&new TextEncoder().encode(text).length<=maxBytes,'Arquivo de backup muito grande.');
  let doc;try{doc=JSON.parse(text);}catch{throw new Error('Arquivo JSON inválido.');}
  valid(object(doc)&&doc.format===format&&doc.schema===schema&&timestamp(doc.createdAt),'Arquivo incompatível com esta versão da extensão.');
  return {...doc,data:data(doc.data)};
 }
 function eventKey(e){return JSON.stringify([e.at,e.filename,e.columns,[...e.ids].sort()]);}
 function mergeHistory(a,b){
  const all=new Map();for(const e of [...a.events,...b.events])all.set(eventKey(e),e);
  const ordered=[...all.values()].sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
  const index=new Map();
  for(const p of [...a.index,...b.index]){
   const old=index.get(p.id);index.set(p.id,{id:p.id,last:old&&Date.parse(old.last)>Date.parse(p.last)?old.last:p.last,count:Math.max(old?.count||0,p.count)});
  }
  const counts=new Map();for(const e of ordered)for(const id of e.ids)counts.set(id,(counts.get(id)||0)+1);
  for(const [id,count] of counts){const p=index.get(id);p.count=Math.max(p.count,count);}
  return {events:ordered.slice(0,100),index:[...index.values()]};
 }
 function plan(raw,backup,mode){
  const current=fromStorage(raw),incoming=data(backup);
  if(mode==='replace')return incoming;
  // Settings-only restore changes only the category index and preferences.
  // Preserve existing categories, including categories assigned to current products.
  if(mode==='settings')return {...current,[S.categoryKey]:S.categories([...current[S.categoryKey],...incoming[S.categoryKey]],current[productKey]),[S.csvKey]:incoming[S.csvKey],[F.key]:incoming[F.key],[targetKey]:incoming[targetKey],[stayKey]:incoming[stayKey]};
  valid(mode==='merge','Modo de restauração inválido.');
  const items=new Map(current[productKey].map(p=>[p.id,p]));
  for(const p of incoming[productKey]){
   if(!items.has(p.id)){items.set(p.id,p);continue;}
   const local=items.get(p.id);
   if(!p.value_history?.length)continue;
   const unique=new Map([...(p.value_history||[]),...(local.value_history||[])].map(e=>[JSON.stringify(e),e]));
   items.set(p.id,{...local,value_history:[...unique.values()].sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)).slice(0,S.variationLimit)});
  }
  const profiles=[...current[F.key]],byId=new Set(profiles.map(p=>p.id)),byName=new Set(profiles.map(p=>S.fold(p.name)));
  for(const p of incoming[F.key])if(!byId.has(p.id)&&!byName.has(S.fold(p.name))){profiles.push(p);byId.add(p.id);byName.add(S.fold(p.name));}
  const out={...current,[productKey]:[...items.values()],[S.categoryKey]:S.categories([...current[S.categoryKey],...incoming[S.categoryKey]],[...items.values()]),[F.key]:profiles,[S.exportHistoryKey]:mergeHistory(current[S.exportHistoryKey],incoming[S.exportHistoryKey])};
  for(const k of [S.csvKey,targetKey,stayKey])if(!Object.hasOwn(raw,k))out[k]=incoming[k];
  return data(out);
 }
 function counts(d){return {products:d[productKey].length,categories:d[S.categoryKey].length,profiles:d[F.key].length,events:d[S.exportHistoryKey].events.length,tracked:d[S.exportHistoryKey].index.length};}
 function fingerprint(raw){return JSON.stringify(keys.map(k=>[k,raw[k]]));}
 async function withLocks(fn){
  if(!navigator.locks)throw new Error('O navegador não oferece o bloqueio necessário.');
  const locks=[B.lock,S.exportLock,'sae-filter-profiles',settingsLock];
  const acquire=i=>i===locks.length?fn():navigator.locks.request(locks[i],{ifAvailable:true},l=>{if(!l)throw new Error('Há uma operação em andamento. Aguarde e tente novamente.');return acquire(i+1);});
  return acquire(0);
 }
 const read=()=>chrome.storage.local.get(keys);
 async function prepare(doc,mode){
  return withLocks(async()=>{const raw=await read();return {safety:create(raw),next:plan(raw,doc.data,mode),fingerprint:fingerprint(raw),mode};});
 }
 async function restore(prepared,doc){
  return withLocks(async()=>{const raw=await read();valid(fingerprint(raw)===prepared.fingerprint,'Os dados mudaram após a prévia. Atualize a prévia e tente novamente.');const next=plan(raw,doc.data,prepared.mode);const writes=prepared.mode==='settings'?Object.fromEntries(settingsKeys.map(k=>[k,next[k]])):next;await chrome.storage.local.set(writes);return counts(next);});
 }
 return {format,schema,keys,maxBytes,settingsLock,create,parse,plan,counts,prepare,restore,read,withLocks};
})();
if(typeof module!=='undefined')module.exports=Backup;

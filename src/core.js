const SAE = (() => {
  const key = 'mm_products_v1';
  const load = async () => {
    const stored = (await chrome.storage.local.get(key))[key] || [];
    const clean = stored.map(normalizeLink);
    if(JSON.stringify(stored)!==JSON.stringify(clean)) await save(clean);
    return clean;
  };
  const save = async products => chrome.storage.local.set({[key]:products.map(normalizeLink)});
  const variationFields=['price','commission','extra_commission'];
  const variationLimit=30;
  const validAmount=n=>Number.isFinite(n)&&n>=0;
  // Only comparable, known values count as variations. New products establish a baseline.
  function withVariations(prior,next,source,at){
    const changes={};
    for(const field of variationFields){
      const before=prior?.[field],after=next[field];
      if(validAmount(before)&&validAmount(after)&&before!==after)changes[field]={before,after};
    }
    const history=Array.isArray(prior?.value_history)?prior.value_history:[];
    const result={...next};delete result.value_history;
    if(Object.keys(changes).length)result.value_history=[{at,source,changes},...history].slice(0,variationLimit);
    else if(history.length)result.value_history=history;
    return result;
  }
  function observedValues(prior,incoming){
    const stale=Number.isFinite(Date.parse(prior?.collected_at))&&Number.isFinite(Date.parse(incoming.collected_at))&&Date.parse(incoming.collected_at)<Date.parse(prior.collected_at);
    const values={};
    for(const field of variationFields){
      if(stale||!validAmount(incoming[field])){
        if(prior&&Object.hasOwn(prior,field))values[field]=prior[field];
        else if(Object.hasOwn(incoming,field))values[field]=null;
      }else values[field]=incoming[field];
    }
    return {values,stale};
  }
  function merge(old, incoming, now=new Date().toISOString()) {
    const map = new Map(old.map(p => [p.id,p]));
    for(const p of incoming) {
      const prior = map.get(p.id);
      const {values,stale}=observedValues(prior,p);
      const next={...prior,...p,...values,affiliate_url:prior?.affiliate_url || p.affiliate_url || '', promotional_text:prior?.promotional_text || p.promotional_text || '',category:prior?.category ?? p.category ?? '', tags:tags(prior?.tags ?? p.tags), status:status(prior?.status ?? p.status), updated_at:now};
      if(stale)next.collected_at=prior.collected_at;
      map.set(p.id,withVariations(prior,next,'capture',now));
    }
    return [...map.values()].map(normalizeLink);
  }
  // Explicit refresh: never add products, request links or edit classification.
  function refreshValues(items,incoming,now=new Date().toISOString()){
    const byId=new Map(incoming.map(p=>[String(p.id),p]));
    let matched=0,updated=0,variations=0,stale=0;
    const products=items.map(prior=>{
      const observation=byId.get(String(prior.id));if(!observation)return prior;
      matched++;
      const result=observedValues(prior,observation);
      if(result.stale){stale++;return prior;}
      const fields=variationFields.filter(k=>validAmount(result.values[k])&&result.values[k]!==prior[k]);
      if(!fields.length)return prior;
      updated++;variations+=fields.filter(k=>validAmount(prior[k])).length;
      return withVariations(prior,{...prior,...Object.fromEntries(fields.map(k=>[k,result.values[k]])),updated_at:now,
        ...(Number.isFinite(Date.parse(observation.collected_at))?{collected_at:observation.collected_at}:{})},'capture',now);
    });
    return {products,matched,updated,variations,stale};
  }
  function parseShare(raw) {
    const urls = [...new Set((String(raw ?? "").match(/https:\/\/onelink\.shein\.com\/[^\s<>"'\u200b-\u200f\u202a-\u202e\u2060\ufeff]+/gi) || []).map(u=>u.replace(/[),.;!]+$/g,"")))];
    if(urls.length !== 1) throw new Error('Cole um texto com exatamente um link onelink.shein.com.');
    const u = new URL(urls[0]);
    if(u.hostname !== 'onelink.shein.com' || !u.pathname.split('/').filter(Boolean).length) throw new Error('Link SHEIN inválido.');
    return u.href;
  }
  function normalizeLink(p) {
    const raw = String(p.affiliate_url ?? '').trim();
    const promo = String(p.promotional_text ?? '');
    let link = '';
    for(const candidate of [raw,promo]) {
      try { link = parseShare(candidate); break; } catch {}
    }
    return {...p, affiliate_url:link, promotional_text:promo || (raw && raw!==link ? raw : '')};
  }
  const statuses=Object.freeze({pending:'Pendente',published:'Publicado',archived:'Arquivado'});
  const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLocaleLowerCase('pt-BR');
  function uniqueLabels(values) {
    const labels=new Map();
    for(const value of values){const label=String(value??'').trim();if(label&&!labels.has(fold(label)))labels.set(fold(label),label);}
    return [...labels.values()];
  }
  const tags=value=>uniqueLabels(Array.isArray(value)?value:String(value??'').split(/[,;]/));
  const status=value=>Object.hasOwn(statuses,value)?value:'pending';
  const updatedAt=p=>p.updated_at||p.collected_at||'';
  const categoryKey='sae_categories_v1';
  const categories=(saved,items)=>uniqueLabels([...(Array.isArray(saved)?saved:[]),...items.map(p=>p.category)]).sort((a,b)=>a.localeCompare(b,'pt-BR'));
  const loadCategories=async items=>categories((await chrome.storage.local.get(categoryKey))[categoryKey],items);
  const saveCategories=async list=>chrome.storage.local.set({[categoryKey]:uniqueLabels(list)});
  // Save products and the category index in one storage write under the existing batch lock.
  const saveOrganization=async (items,list)=>chrome.storage.local.set({[key]:items.map(normalizeLink),[categoryKey]:categories(list,items)});
  function categoryLabel(raw){
    const label=String(raw??'').trim();
    if(!label||!fold(label))throw new Error('Informe o nome da categoria.');
    if(label.length>100)throw new Error('O nome da categoria deve ter até 100 caracteres.');
    return label;
  }
  function bulkEdit(items,saved,ids,fields,now=new Date().toISOString()){
    const chosen=new Set(ids);
    if(!chosen.size)throw new Error('Selecione pelo menos um produto.');
    if([...chosen].some(id=>!items.some(p=>p.id===id)))throw new Error('Um produto selecionado não existe mais. Feche e selecione novamente.');
    let list=categories(saved,items),category=null;
    if(fields.categoryAction==='clear')category='';
    else if(fields.categoryAction==='assign'){
      const found=list.find(c=>fold(c)===fold(fields.category));
      if(!found)throw new Error('Categoria não encontrada. Confirme a seleção novamente.');
      category=found;
    }else if(fields.categoryAction==='new'){
      const label=categoryLabel(fields.category);
      category=list.find(c=>fold(c)===fold(label))||label;
      if(!list.includes(category))list=[...list,category];
    }else if(fields.categoryAction!=='keep')throw new Error('Ação de categoria inválida.');
    const add=tags(fields.addTags),remove=tags(fields.removeTags),removeKeys=new Set(remove.map(fold));
    if(add.some(t=>removeKeys.has(fold(t))))throw new Error('Uma tag não pode ser adicionada e removida na mesma operação.');
    const publication=fields.publication;
    if(publication!=='keep'&&!Object.hasOwn(statuses,publication))throw new Error('Status inválido.');
    if(category===null&&!add.length&&!remove.length&&publication==='keep')throw new Error('Escolha pelo menos uma alteração.');
    let changed=0;
    const products=items.map(p=>{
      if(!chosen.has(p.id))return p;
      const update={};
      if(category!==null&&String(p.category??'')!==category)update.category=category;
      if(add.length||remove.length){
        const before=tags(p.tags),after=tags([...before.filter(t=>!removeKeys.has(fold(t))),...add]);
        if(JSON.stringify(before)!==JSON.stringify(after))update.tags=after;
      }
      if(publication!=='keep'&&status(p.status)!==publication)update.status=publication;
      if(!Object.keys(update).length)return p;
      changed++;return {...p,...update,updated_at:now};
    });
    return {products,categories:categories(list,products),changed,total:chosen.size};
  }
  function changeCategory(items,saved,oldName,action,newName,now=new Date().toISOString()){
    const list=categories(saved,items),prior=list.find(c=>fold(c)===fold(oldName));
    if(!prior)throw new Error('Categoria não encontrada. Atualize a lista.');
    let next='';
    if(action==='rename'){
      next=categoryLabel(newName);
      if(list.some(c=>fold(c)!==fold(prior)&&fold(c)===fold(next)))throw new Error('Essa categoria já existe.');
      if(next===prior)return {products:items,categories:list,changed:0,category:next,noChange:true};
    }else if(action!=='delete')throw new Error('Ação de categoria inválida.');
    let changed=0;
    const products=items.map(p=>{
      if(fold(p.category)!==fold(prior))return p;
      changed++;return {...p,category:next,updated_at:now};
    });
    const remaining=list.filter(c=>fold(c)!==fold(prior));
    if(next)remaining.push(next);
    return {products,categories:categories(remaining,products),changed,category:next,noChange:false};
  }
  function filterProducts(items,filters={}) {
    const {query='',link='all',category='all',publication='all'}=filters;
    return items.filter(p=>fold([p.name,p.id,p.category,...tags(p.tags)].join(' ')).includes(fold(query))
      &&(link==='all'||(link==='linked'?!!p.affiliate_url:!p.affiliate_url))
      &&(category==='all'||(category==='none'?!fold(p.category):fold(p.category)===category.slice(4)))
      &&(publication==='all'||status(p.status)===publication));
  }
  function editProduct(p,fields,now=new Date().toISOString()) {
    const name=String(fields.name??'').trim();
    if(!name)throw new Error('Informe o nome do produto.');
    const number=(key,label,max=Infinity)=>{
      const value=String(fields[key]??'').trim();
      if(!value)return null;
      const n=Number(value);
      if(!Number.isFinite(n)||n<0||n>max)throw new Error('Informe um valor válido para '+label+'.');
      return n;
    };
    return withVariations(p,{...p,name,price:number('price','preço'),discount:number('discount','desconto',100),
      commission:number('commission','comissão'),extra_commission:number('extra_commission','comissão extra'),
      category:String(fields.category??'').trim(),tags:tags(fields.tags),status:status(fields.status),updated_at:now},'manual',now);
  }
  const exportHistoryKey='sae_export_history_v1',exportLock='sae-export-history',historyLimit=100;
  const emptyExportHistory=()=>({events:[],index:[]});
  async function loadExportHistory(){
    const state=(await chrome.storage.local.get(exportHistoryKey))[exportHistoryKey];
    if(state===undefined)return emptyExportHistory();
    if(!state||!Array.isArray(state.events)||!Array.isArray(state.index))throw new Error('Histórico de exportações inválido.');
    return state;
  }
  const saveExportHistory=async state=>chrome.storage.local.set({[exportHistoryKey]:state});
  const exportIndex=state=>new Map(state.index.map(p=>[String(p.id),p]));
  function exportStatus(p,index){
    const previous=index.get(String(p.id));if(!previous)return 'never';
    const changed=Date.parse(updatedAt(p))>Date.parse(previous.last);
    return changed?'changed':'exported';
  }
  function filterExports(items,mode,index){
    if(!['never','exported','changed'].includes(mode))return items;
    return items.filter(p=>{const state=exportStatus(p,index);return mode==='exported'?state!=='never':mode===state;});
  }
  function recordExport(state,items,filename,columns,at=new Date().toISOString()){
    const ids=[...new Set(items.map(p=>String(p.id)))];
    if(!ids.length)throw new Error('Selecione produtos para a exportação.');
    if(!Number.isInteger(columns)||columns<1||!Number.isFinite(Date.parse(at)))throw new Error('Registro de exportação inválido.');
    const index=exportIndex(state);
    for(const id of ids){
      const prior=index.get(id);
      index.set(id,{id,last:at,count:(prior?.count||0)+1});
    }
    // Keep the last 100 detailed events, but retain the product index for earlier exports.
    return {events:[{at,filename,columns,ids},...state.events].slice(0,historyLimit),index:[...index.values()]};
  }
  const columns=Object.freeze(['id','name','price','discount','commission','extra_commission','reviews','image_url','affiliate_url','promotional_text','category','chosen','source','collected_at','store','tags','status','updated_at']);
  const csvLabels=Object.freeze({id:'ID do produto',name:'Nome do produto',price:'Preço',discount:'Desconto (%)',commission:'Comissão',extra_commission:'Comissão extra',reviews:'Avaliações',image_url:'URL da imagem',affiliate_url:'Link comissionado (URL limpa)',promotional_text:'Texto promocional completo',category:'Categoria',chosen:'Escolhido na SHEIN',source:'Origem',collected_at:'Data da coleta',store:'Loja',tags:'Tags',status:'Status de publicação',updated_at:'Última atualização'});
  const csvKey='sae_csv_settings_v1';
  const defaultCsvSettings=()=>({columns:columns.map(key=>({key,header:key,enabled:true})),delimiter:';',decimal:'.',includeHeader:true,bom:true});
  // Validate stored/draft settings, allowing only known columns and supported formats.
  function validateCsvSettings(settings) {
    if(!settings||!Array.isArray(settings.columns))throw new Error('Configuração de CSV inválida.');
    const seen=new Set(), headers=new Set(), normalized=[];
    for(const c of settings.columns){
      if(!c||!columns.includes(c.key)||seen.has(c.key))throw new Error('A lista de colunas contém campos inválidos ou repetidos.');
      seen.add(c.key);
      const header=String(c.header??'').trim(), enabled=c.enabled===true;
      if(enabled && settings.includeHeader!==false){
        if(!header)throw new Error('Informe o cabeçalho de cada coluna selecionada.');
        if(headers.has(fold(header)))throw new Error('Os cabeçalhos das colunas selecionadas devem ser diferentes.');
        headers.add(fold(header));
      }
      normalized.push({key:c.key,header,enabled});
    }
    if(!normalized.some(c=>c.enabled))throw new Error('Selecione pelo menos uma coluna para exportar.');
    // Keep every supported field available for later reactivation.
    for(const key of columns)if(!seen.has(key))normalized.push({key,header:key,enabled:false});
    const delimiter=[';',',','\t'].includes(settings.delimiter)?settings.delimiter:';';
    return {columns:normalized,delimiter,decimal:settings.decimal===','?',':'.',includeHeader:settings.includeHeader!==false,bom:settings.bom!==false};
  }
  const loadCsvSettings=async()=>{
    const value=(await chrome.storage.local.get(csvKey))[csvKey];
    if(value==null)return defaultCsvSettings();
    try{return validateCsvSettings(value);}catch{return defaultCsvSettings();}
  };
  const saveCsvSettings=async settings=>chrome.storage.local.set({[csvKey]:validateCsvSettings(settings)});
  const csvTable = (items, settings=defaultCsvSettings()) => {
    const cfg=validateCsvSettings(settings), active=cfg.columns.filter(c=>c.enabled);
    const safe=v=>{
      let s=String(v??'');
      if (/^[\s]*[=+@-]/.test(s) && typeof v !== 'number')s="'"+s;
      return s;
    };
    const value=(p,k)=>{
      const v=k==='store'?'SHEIN':k==='tags'?tags(p.tags).join(', '):k==='status'?status(p.status):k==='updated_at'?updatedAt(p):p[k];
      if(cfg.decimal===','&&typeof v==='number'&&['price','discount','commission','extra_commission'].includes(k))return String(v).replace('.',',');
      return safe(v);
    };
    return {headers:cfg.includeHeader?active.map(c=>safe(c.header)):[],rows:items.map(normalizeLink).map(p=>active.map(c=>value(p,c.key))),columnCount:active.length};
  };
  const csv = (items, settings=defaultCsvSettings()) => {
    const cfg=validateCsvSettings(settings), sep=cfg.delimiter, table=csvTable(items,cfg);
    const quote=s=>'"'+s.replaceAll('"','""')+'"';
    const header=s=>s.includes(sep)||/["\r\n]/.test(s)?quote(s):s;
    const lines=[];
    if(cfg.includeHeader)lines.push(table.headers.map(header).join(sep));
    for(const row of table.rows)lines.push(row.map(quote).join(sep));
    return (cfg.bom?'\uFEFF':'')+lines.join('\r\n');
  };
  return {variationFields,variationLimit,refreshValues,loadExportHistory,saveExportHistory,emptyExportHistory,exportHistoryKey,exportLock,exportIndex,exportStatus,filterExports,recordExport,load,save,saveOrganization,bulkEdit,changeCategory,merge,parseShare,csv,csvTable,statuses,fold,tags,status,updatedAt,categories,loadCategories,saveCategories,categoryKey,filterProducts,editProduct,csvLabels,csvKey,defaultCsvSettings,validateCsvSettings,loadCsvSettings,saveCsvSettings};
})();
if (typeof module !== 'undefined') module.exports = SAE;

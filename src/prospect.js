// Módulo de garimpo: independente da coleção principal.
const Prospect = (() => {
  const key = 'mm_prospect_v1', captureKey='sae_capture_scope_v1', captureLock='sae-prospect-capture';
  const defaults = {limit:50, minPrice:null,maxPrice:null,minCommission:null,minRate:null,minDiscount:null,extraOnly:false,ignoreChosen:true,ignoreZero:true,sort:'commission',query:''};
  const load = async () => (await chrome.storage.local.get(key))[key] || [];
  const save = async items => chrome.storage.local.set({[key]:items});
  const merge = (previous, incoming) => [...new Map([...previous,...incoming].map(p=>[p.id,p])).values()];
  // Atualiza itens conhecidos mesmo ao atingir a meta, sem remover capturas anteriores.
  function mergeLimited(previous,incoming,limit){
    if(!Number.isInteger(limit)||limit<1||limit>10000)throw new Error('Meta deve ser um inteiro entre 1 e 10.000.');
    const map=new Map(previous.map(p=>[p.id,p]));
    for(const p of incoming)if(map.has(p.id)||map.size<limit)map.set(p.id,p);
    return [...map.values()];
  }
  // The capture goal applies to one search, not to the entire saved preview history.
  function searchSignature(url,term='',tabId='') {
    const u=new URL(url);
    const normalize=s=>String(s??'').trim().replace(/\s+/g,' ').toLocaleLowerCase('pt-BR');
    const params=[...u.searchParams].filter(([k])=>/^(?:q|query|keyword|keywords|search|search_?words?|search_?keyword|search_?key|search_?term|search_?text|search_?str|word|kw|goods_?name|product_?name|cat_?id|category_?id|category)$/i.test(k)).map(([k,v])=>[k.toLowerCase(),normalize(v)]).sort((a,b)=>a[0].localeCompare(b[0])||a[1].localeCompare(b[1]));
    return JSON.stringify([String(tabId),u.pathname,normalize(term),params]);
  }
  const currentItems=(items,scope)=>{
    if(!scope||!Array.isArray(scope.ids))return items;
    const byId=new Map(items.map(p=>[String(p.id),p]));
    return scope.ids.map(id=>byId.get(String(id))).filter(Boolean);
  };
  function captureSearch(previous,scope,incoming,limit,signature,force=false) {
    const changed=force||!scope||scope.signature!==signature;
    const current=changed?[]:currentItems(previous,scope);
    const accepted=mergeLimited(current,incoming,limit);
    const items=merge(previous,accepted);
    // Keep earlier captures available for retry, without silently evicting products.
    if(items.length>10000)throw new Error('Limite total do garimpo atingido (10.000 produtos). Salve os desejados e use Limpar garimpo antes de continuar.');
    const nextScope={signature,generation:(scope?.generation||0)+(changed?1:0),ids:accepted.map(p=>String(p.id))};
    return {items,scope:nextScope,current:accepted,added:accepted.length-current.length,changed};
  }
  const loadScope=async()=> (await chrome.storage.local.get(captureKey))[captureKey]||null;
  const loadCapture=async()=>{const data=await chrome.storage.local.get([key,captureKey]);return {items:data[key]||[],scope:data[captureKey]||null};};
  async function capture(incoming,limit,signature,force=false){
    return navigator.locks.request(captureLock,async()=>{
      const {items:previous,scope}=await loadCapture();
      const result=captureSearch(previous,scope,incoming,limit,signature,force);
      await chrome.storage.local.set({[key]:result.items,[captureKey]:result.scope});
      return result;
    });
  }
  async function clear(){
    await navigator.locks.request(captureLock,async()=>chrome.storage.local.set({[key]:[],[captureKey]:null}));
  }
  const rate = p => Number.isFinite(p.price) && p.price>0 && Number.isFinite(p.commission) ? 100*p.commission/p.price : null;
  const normalize = s => String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const min = (v,b) => b==null || (Number.isFinite(v)&&v>=b);
  const max = (v,b) => b==null || (Number.isFinite(v)&&v<=b);
  function filter(items, opts={}) {
    const f={...defaults,...opts};
    if(!Number.isInteger(f.limit)||f.limit<1||f.limit>10000) throw new Error('Quantidade deve ser um inteiro de 1 a 10.000.');
    for(const k of ['minPrice','maxPrice','minCommission','minRate','minDiscount']) if(f[k]!=null&&(!Number.isFinite(f[k])||f[k]<0)) throw new Error('Preencha filtros numéricos não negativos.');
    if(f.minPrice!=null&&f.maxPrice!=null&&f.minPrice>f.maxPrice) throw new Error('Preço mínimo não pode exceder o máximo.');
    const q=normalize(f.query);
    const eligible=items.filter(p=>normalize(p.name+' '+p.id).includes(q)&&
      (!f.ignoreChosen||p.chosen===false)&&
      (!f.ignoreZero||(Number.isFinite(p.commission)&&p.commission>0))&&
      (!f.extraOnly||(Number.isFinite(p.extra_commission)&&p.extra_commission>0))&&
      min(p.price,f.minPrice)&&max(p.price,f.maxPrice)&&min(p.commission,f.minCommission)&&min(rate(p),f.minRate)&&min(p.discount,f.minDiscount));
    const value=(p,sort)=>sort==='rate'?rate(p):sort==='discount'?p.discount:sort==='priceAsc'||sort==='priceDesc'?p.price:sort==='extra'?p.extra_commission:p.commission;
    if(f.sort!=='original')eligible.sort((a,b)=>{
      const x=value(a,f.sort), y=value(b,f.sort);
      if(!Number.isFinite(x))return Number.isFinite(y)?1:0;
      if(!Number.isFinite(y))return -1;
      return f.sort==='priceAsc'?x-y:y-x;
    });
    return {total:eligible.length,items:eligible.slice(0,f.limit)};
  }
  return {key,captureKey,defaults,load,save,merge,mergeLimited,searchSignature,currentItems,captureSearch,loadScope,loadCapture,capture,clear,rate,filter};
})();
if(typeof module!=='undefined')module.exports=Prospect;

// Módulo de garimpo: independente da coleção principal.
const Prospect = (() => {
  const key = 'mm_prospect_v1';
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
  return {key,defaults,load,save,merge,mergeLimited,rate,filter};
})();
if(typeof module!=='undefined')module.exports=Prospect;

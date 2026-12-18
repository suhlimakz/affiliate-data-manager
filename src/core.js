const SAE = (() => {
  const key = 'mm_products_v1';
  const load = async () => {
    const stored = (await chrome.storage.local.get(key))[key] || [];
    const clean = stored.map(normalizeLink);
    if(JSON.stringify(stored)!==JSON.stringify(clean)) await save(clean);
    return clean;
  };
  const save = async products => chrome.storage.local.set({[key]:products.map(normalizeLink)});
  function merge(old, incoming) {
    const map = new Map(old.map(p => [p.id,p]));
    for(const p of incoming) {
      const prior = map.get(p.id);
      map.set(p.id,{...prior,...p,affiliate_url:prior?.affiliate_url || p.affiliate_url || '', promotional_text:prior?.promotional_text || p.promotional_text || '',category:prior?.category ?? p.category ?? '', tags:tags(prior?.tags ?? p.tags), status:status(prior?.status ?? p.status), updated_at:new Date().toISOString()});
    }
    return [...map.values()].map(normalizeLink);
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
    return {...p,name,price:number('price','preço'),discount:number('discount','desconto',100),
      commission:number('commission','comissão'),extra_commission:number('extra_commission','comissão extra'),
      category:String(fields.category??'').trim(),tags:tags(fields.tags),status:status(fields.status),updated_at:now};
  }
  const columns=['id','name','price','discount','commission','extra_commission','reviews','image_url','affiliate_url','promotional_text','category','chosen','source','collected_at','store','tags','status','updated_at'];
  const csv = items => {
    const quote = v => {
      let s = String(v ?? '');
      if (/^[\s]*[=+@-]/.test(s) && typeof v !== 'number') s="'"+s;
      return '"'+s.replaceAll('"','""')+'"';
    };
    return '\uFEFF'+[columns.join(';'),...items.map(normalizeLink).map(p=>columns.map(k=>quote(k==='store'?'SHEIN':k==='tags'?tags(p.tags).join(', '):k==='status'?status(p.status):k==='updated_at'?updatedAt(p):p[k])).join(';'))].join('\r\n');
  };
  return {load,save,merge,parseShare,csv,statuses,fold,tags,status,updatedAt,categories,loadCategories,saveCategories,categoryKey,filterProducts,editProduct};
})();
if (typeof module !== 'undefined') module.exports = SAE;

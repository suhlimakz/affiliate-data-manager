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
      map.set(p.id,{...prior,...p,affiliate_url:prior?.affiliate_url || p.affiliate_url || '', promotional_text:prior?.promotional_text || p.promotional_text || '',category:prior?.category || ''});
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
  const columns=['id','name','price','discount','commission','extra_commission','reviews','image_url','affiliate_url','promotional_text','category','chosen','source','collected_at','store'];
  const csv = items => {
    const quote = v => {
      let s = String(v ?? '');
      if (/^[\s]*[=+@-]/.test(s) && typeof v !== 'number') s="'"+s;
      return '"'+s.replaceAll('"','""')+'"';
    };
    return '\uFEFF'+[columns.join(';'),...items.map(normalizeLink).map(p=>columns.map(k=>quote(k==='store'?'SHEIN':p[k])).join(';'))].join('\r\n');
  };
  return {load,save,merge,parseShare,csv};
})();
if (typeof module !== 'undefined') module.exports = SAE;

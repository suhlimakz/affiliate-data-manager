const SAE = (() => {
  const key = 'mm_products_v1';
  const load = async () => (await chrome.storage.local.get(key))[key] || [];
  const save = async products => chrome.storage.local.set({[key]:products});
  function merge(old, incoming) {
    const map = new Map(old.map(p => [p.id,p]));
    for(const p of incoming) {
      const prior = map.get(p.id);
      map.set(p.id,{...prior,...p,affiliate_url:prior?.affiliate_url || p.affiliate_url || '', promotional_text:prior?.promotional_text || p.promotional_text || '',category:prior?.category || ''});
    }
    return [...map.values()];
  }
  function parseShare(raw) {
    const urls = [...new Set(raw.match(/https:\/\/onelink\.shein\.com\/[^\s<>"']+/gi) || [])].map(u=>u.replace(/[),.;!\u200b]+$/g,''));
    if(urls.length !== 1) throw new Error('Cole um texto com exatamente um link onelink.shein.com.');
    const u = new URL(urls[0]);
    if(u.hostname !== 'onelink.shein.com' || !u.pathname.split('/').filter(Boolean).length) throw new Error('Link SHEIN inválido.');
    return u.href;
  }
  const columns=['id','name','price','discount','commission','extra_commission','reviews','image_url','affiliate_url','promotional_text','category','chosen','source','collected_at','store'];
  const csv = items => {
    const quote = v => {
      let s = String(v ?? '');
      if (/^[\s]*[=+@-]/.test(s) && typeof v !== 'number') s="'"+s;
      return '"'+s.replaceAll('"','""')+'"';
    };
    return '\uFEFF'+[columns.join(';'),...items.map(p=>columns.map(k=>quote(k==='store'?'SHEIN':p[k])).join(';'))].join('\r\n');
  };
  return {load,save,merge,parseShare,csv};
})();
if (typeof module !== 'undefined') module.exports = SAE;

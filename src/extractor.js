// Executado somente mediante ação da usuária, na página aberta.
function collectShein() {
  if (location.hostname !== 'm.shein.com' || !/^\/br\/affiliate(?:\/|$)/.test(location.pathname))
    return {error:'Abra o painel de afiliados da SHEIN antes de coletar.'};
  const selector = '[class*="check-commodity-card_commodityCard__"]';
  const text = (card, cls) => card.querySelector('[class*="'+cls+'"]')?.textContent.trim().replace(/\s+/g,' ') || '';
  const money = s => {
    const match = s.match(/R\$\s*([\d.]+,\d{2})/);
    return match ? Number(match[1].replace(/\./g,'').replace(',','.')) : null;
  };
  const products = [];
  let skipped = 0;
  for (const card of document.querySelectorAll(selector)) {
    const id = card.querySelector('[id^="beatingHeart"]')?.id.match(/^beatingHeart(\d+)$/)?.[1];
    const name = text(card,'check-commodity-card_goodsName__');
    if (!id || !name) { skipped++; continue; }
    const img = card.querySelector('[class*="check-commodity-card_imageContainer__"] img');
    let image_url = '';
    for (const candidate of [img?.getAttribute('data-src'), img?.getAttribute('src')]) {
      try { const url = new URL(candidate || '', location.href); if (candidate && url.hostname.endsWith('.ltwebstatic.com') && ['http:','https:'].includes(url.protocol)) {url.protocol='https:';image_url=url.href;break;} } catch {}
    }
    const state = text(card,'check-commodity-card_pickContent__');
    const disc = text(card,'check-commodity-card_discounts__').match(/-?\s*(\d+(?:[.,]\d+)?)\s*%/);
    products.push({
      id, name, image_url, price:money(text(card,'check-commodity-card_amount__')),
      discount:disc ? Number(disc[1].replace(',','.')) : null,
      commission:money(text(card,'check-commodity-card_newAmount__')),
      extra_commission:money(text(card,'check-commodity-card_extraCommissionText__')),
      reviews:text(card,'card-item_review__'), chosen:state === 'Escolhido' ? true : state === 'Escolher' ? false : null,
      source:location.pathname, collected_at:new Date().toISOString()
    });
  }
  // Read only a visible search field; the popup also checks URL search parameters.
  let searchTerm='';
  if(typeof document.querySelector==='function'){
    for(const field of document.querySelectorAll('input')){
      const hint=[field.type,field.placeholder,field.name,field.id,field.getAttribute('aria-label')].join(' ');
      if(['search','text'].includes(field.type)&&(field.type==='search'||/search|pesquis|busc|procur|keyword/i.test(hint))&&field.getClientRects().length&&field.value?.trim()){
        searchTerm=field.value.trim().slice(0,200);break;
      }
    }
  }
  return {products, skipped, searchTerm};
}

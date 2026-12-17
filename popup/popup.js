const $=id=>document.getElementById(id);
async function refresh(){const p=await SAE.load();$('count').textContent=p.length;$('links').textContent=p.filter(x=>x.affiliate_url).length;}
$('affiliate').onclick=()=>chrome.tabs.create({url:'https://m.shein.com/br/affiliate'});
$('favorites').onclick=()=>chrome.tabs.create({url:'https://m.shein.com/br/affiliate/items'});
$('manage').onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL('dashboard/index.html')});
$('chosen').onclick=async()=>{
  $('chosen').disabled=true;
  $('status').textContent='Lendo produtos da página…';
  try {
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(!tab?.url || !/^https:\/\/m\.shein\.com\/br\/affiliate(?:[/?#]|$)/.test(tab.url)) throw new Error('Abra uma página do painel de afiliados antes de coletar.');
    const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:collectShein});
    if(result.error) throw new Error(result.error);
    const items=result.products.filter(p=>!$('only').checked || p.chosen===true);
    if(!items.length) throw new Error('Nenhum produto '+($('only').checked?'marcado ':'')+'encontrado. Aguarde a lista carregar ou confira o filtro.');
    const old=await SAE.load(), merged=SAE.merge(old,items);
    await SAE.save(merged); await refresh();
    $('status').textContent=items.length+' encontrados · '+(merged.length-old.length)+' novos'+(result.skipped?' · '+result.skipped+' cards incompletos':'')+'.';
  } catch(e){$('status').textContent=e.message;} finally{$('chosen').disabled=false;}
};
refresh();

// A coleta tradicional permanece independente do garimpo.
$('prospectOpen').onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL('garimpo/index.html')});
$('prospectCapture').onclick=async()=>{
  $('prospectCapture').disabled=true;
  $('status').textContent='Capturando produtos do garimpo…';
  try {
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(!tab?.url||!/^https:\/\/m\.shein\.com\/br\/affiliate(?:[/?#]|$)/.test(tab.url))throw new Error('Abra a pesquisa do painel de afiliados antes de capturar.');
    const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:collectShein});
    if(!result||result.error)throw new Error(result?.error||'Não foi possível ler a página.');
    if(!result.products.length)throw new Error('Nenhum produto encontrado. Aguarde o carregamento.');
    const previous=await Prospect.load();
    const merged=Prospect.merge(previous,result.products.map(p=>({...p,source_tab_id:tab.id})));
    await Prospect.save(merged);
    $('status').textContent=result.products.length+' encontrados · '+(merged.length-previous.length)+' novos no garimpo.';
    await chrome.tabs.create({url:chrome.runtime.getURL('garimpo/index.html')});
  }catch(e){$('status').textContent=e.message;}finally{$('prospectCapture').disabled=false;}
};

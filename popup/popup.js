const $=id=>document.getElementById(id);
async function refresh(){const p=await MM.load();$('count').textContent=p.length;$('links').textContent=p.filter(x=>x.affiliate_url).length;}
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
    const old=await MM.load(), merged=MM.merge(old,items);
    await MM.save(merged); await refresh();
    $('status').textContent=items.length+' encontrados · '+(merged.length-old.length)+' novos'+(result.skipped?' · '+result.skipped+' cards incompletos':'')+'.';
  } catch(e){$('status').textContent=e.message;} finally{$('chosen').disabled=false;}
};
refresh();

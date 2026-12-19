const $=id=>document.getElementById(id);
async function refresh(){const p=await SAE.load();$('count').textContent=p.length;$('links').textContent=p.filter(x=>x.affiliate_url).length;}
$('affiliate').onclick=()=>chrome.tabs.create({url:'https://m.shein.com/br/affiliate'});
$('favorites').onclick=()=>chrome.tabs.create({url:'https://m.shein.com/br/affiliate/items'});
$('manage').onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL('dashboard/index.html')});
async function collectLocal(refreshOnly=false){
  $('chosen').disabled=true;$('refreshValues').disabled=true;
  $('status').textContent='Lendo produtos da página…';
  try {
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(!tab?.url || !/^https:\/\/m\.shein\.com\/br\/affiliate(?:[/?#]|$)/.test(tab.url)) throw new Error('Abra uma página do painel de afiliados antes de coletar.');
    const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:collectShein});
    if(result.error) throw new Error(result.error);
    const items=result.products.filter(p=>refreshOnly||!$('only').checked || p.chosen===true);
    if(!items.length) throw new Error('Nenhum produto '+(!refreshOnly&&$('only').checked?'marcado ':'')+'encontrado. Aguarde a lista carregar ou confira o filtro.');
    await navigator.locks.request(Batch.lock,{ifAvailable:true},async lock=>{
      if(!lock)throw new Error('Há um lote em processamento. Aguarde ou interrompa pelo painel.');
      const old=await SAE.load();
      if(refreshOnly){
        const result=SAE.refreshValues(old,items);
        if(result.updated)await SAE.save(result.products);
        $('status').textContent=result.matched+' cadastrados encontrados · '+result.updated+' atualizados · '+result.variations+' variações registradas'+(result.stale?' · '+result.stale+' capturas antigas ignoradas':'')+'.';
        return;
      }
      const merged=SAE.merge(old,items);
      await SAE.save(merged);await refresh();
      $('status').textContent=items.length+' encontrados · '+(merged.length-old.length)+' novos'+(result.skipped?' · '+result.skipped+' cards incompletos':'')+'.';
    });
  } catch(e){$('status').textContent=e.message;} finally{$('chosen').disabled=false;$('refreshValues').disabled=false;}
}
$('chosen').onclick=()=>collectLocal();
$('refreshValues').onclick=()=>collectLocal(true);
refresh();

// A coleta tradicional permanece independente do garimpo.
$('prospectOpen').onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL('garimpo/index.html')});
async function captureProspect(force=false){
  $('prospectCapture').disabled=true;$('prospectNew').disabled=true;
  $('status').textContent='Capturando produtos do garimpo…';
  try {
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(!tab?.url||!/^https:\/\/m\.shein\.com\/br\/affiliate(?:[/?#]|$)/.test(tab.url))throw new Error('Abra a pesquisa do painel de afiliados antes de capturar.');
    const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:collectShein});
    if(!result||result.error)throw new Error(result?.error||'Não foi possível ler a página.');
    if(!result.products.length)throw new Error('Nenhum produto encontrado. Aguarde o carregamento.');
    const target=Number($('target').value);
    const signature=Prospect.searchSignature(tab.url,result.searchTerm,tab.id);
    const captured=await Prospect.capture(result.products.map(p=>({...p,source_tab_id:tab.id})),target,signature,force);
    $('status').textContent=(captured.changed?'Nova pesquisa · ':'')+result.products.length+' encontrados · '+captured.added+' novos na pesquisa.'+(captured.current.length>=target?' Meta atingida. Para outra busca, use Capturar nova pesquisa se necessário.':'');
    await navigator.locks.request('sae-backup-preferences',{},()=>chrome.storage.local.set({sae_capture_target:target,sae_capture_stay:$('stay').checked}));
    await showCapture();
    if(!$('stay').checked)await chrome.tabs.create({url:chrome.runtime.getURL('garimpo/index.html')});
  }catch(e){$('status').textContent=e.message;}finally{$('prospectCapture').disabled=false;$('prospectNew').disabled=false;}
}
$('prospectCapture').onclick=()=>captureProspect(false);
$('prospectNew').onclick=()=>captureProspect(true);

let displayedJob=null;
async function showCapture(){const {items,scope}=await Prospect.loadCapture(),products=Prospect.currentItems(items,scope);const target=Number($('target').value);$('captureProgress').textContent=products.length+' / '+(target||'—')+' nesta pesquisa'+(target>0&&products.length>=target?' · meta atingida':'');}
async function showBatch(){
 displayedJob=await Batch.load();const c=Batch.counts(displayedJob);
 const held=navigator.locks&&(await navigator.locks.query()).held.some(l=>l.name===Batch.lock);
 const active=displayedJob?.status==='running'&&held;
 $('batchPanel').classList.toggle('hidden',!displayedJob);
 if(!displayedJob)return;
 const stopRequested=active&&await Batch.stopped(displayedJob.id);
 $('batchSummary').textContent=(active?(stopRequested?'Interrupção solicitada':displayedJob.waitingFor?(displayedJob.mode==='network'?'Pausado — mude para outra aba':'Pausado — volte à aba SHEIN'):(displayedJob.mode==='network'?'Processando em segundo plano':'Processando')):(displayedJob.status==='finished'?'Concluído':'Interrompido'))+' · '+(c.success+c.failed)+'/'+c.total+' · '+c.success+' com link · '+c.failed+' falhas';
 $('batchProgress').max=Math.max(c.total,1);$('batchProgress').value=c.success+c.failed;
 $('stopBatch').disabled=!active||stopRequested;
 $('resumeSource').classList.toggle('hidden',!active||!displayedJob.waitingFor||stopRequested||displayedJob.mode==='network');
}
$('target').oninput=showCapture;
$('viewBatch').onclick=async()=>{const tabs=await chrome.tabs.query({});const t=tabs.find(t=>t.url===chrome.runtime.getURL('garimpo/index.html'));if(t){await chrome.windows.update(t.windowId,{focused:true});await chrome.tabs.update(t.id,{active:true});}else await chrome.tabs.create({url:chrome.runtime.getURL('garimpo/index.html')});};
$('resumeSource').onclick=async()=>{
 try{const job=await Batch.load();if(!job?.waitingFor)return;const tab=await chrome.tabs.get(job.waitingFor);if(!/^https:\/\/m\.shein\.com\/br\/affiliate(?:[/?#]|$)/.test(tab.url||''))throw new Error('Aba de origem indisponível.');await chrome.windows.update(tab.windowId,{focused:true});await chrome.tabs.update(tab.id,{active:true});}
 catch(e){$('status').textContent=e.message;}
};
$('stopBatch').onclick=async()=>{if(displayedJob?.status==='running'){await Batch.requestStop(displayedJob.id);await showBatch();}};
chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&(changes[Batch.key]||changes[Batch.stopKey]))showBatch().catch(e=>$('status').textContent=e.message);});
(async()=>{const settings=await chrome.storage.local.get(['sae_capture_target','sae_capture_stay']);$('target').value=settings.sae_capture_target??50;$('stay').checked=settings.sae_capture_stay??false;await showCapture();await showBatch();})().catch(e=>$('status').textContent=e.message);

chrome.runtime.sendMessage({type:'sae-refresh-badge'}).catch(()=>{});

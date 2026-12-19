const $=id=>document.getElementById(id);
const money=n=>Number.isFinite(n)?n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):'—';
const percent=n=>Number.isFinite(n)?n.toLocaleString('pt-BR',{maximumFractionDigits:2})+'%':'—';
let products=[], captureScope=null, visible=[], selected=new Set(), applied={...Prospect.defaults}, localIds=new Set(), linkedIds=new Set(), currentJob=null,batchActive=false;
const inputs=['limit','minPrice','maxPrice','minCommission','minRate','minDiscount'];
const checks=['ignoreChosen','ignoreZero','extraOnly'];
function readForm(){const f={query:$('query').value,sort:$('sort').value};for(const k of inputs)f[k]=$(k).value===''?null:Number($(k).value);for(const k of checks)f[k]=$(k).checked;return f;}
function setForm(f){for(const k of [...inputs,'query','sort'])$(k).value=f[k]??'';for(const k of checks)$(k).checked=f[k];}
function selection(){ $('save').textContent='Salvar selecionados ('+selected.size+')';$('save').disabled=saving||batchActive||!selected.size;$('selectAll').disabled=!visible.length;$('selectAll').textContent=visible.length&&visible.every(p=>selected.has(p.id))?'Desmarcar exibidos':'Selecionar exibidos'; }
function cell(tr,s){const td=document.createElement('td');td.textContent=s;tr.append(td);return td;}
function render(){
 const scoped=$('searchScope').value==='all'?products:Prospect.currentItems(products,captureScope);
 const result=Prospect.filter($('hideSaved').checked?scoped.filter(p=>!linkedIds.has(p.id)):scoped,applied);visible=result.items;
 // Seleção é restrita à prévia atual para não salvar itens ocultos acidentalmente.
 selected=new Set(visible.filter(p=>selected.has(p.id)).map(p=>p.id));
 $('total').textContent=scoped.length;$('eligible').textContent=result.total;$('showing').textContent=visible.length;
 $('summary').textContent=visible.length+' de '+result.total+' elegíveis'+(result.total>visible.length?' · limite aplicado':'');
 $('empty').classList.toggle('hidden',!!visible.length);
 $('empty').textContent=scoped.length?'Nenhum resultado com estes critérios.':'Capture resultados da pesquisa pelo botão Capturar para garimpo, na extensão.';
 $('rows').replaceChildren();
 for(const p of visible){
  const tr=document.createElement('tr'), cb=document.createElement('input');cb.type='checkbox';cb.checked=selected.has(p.id);cb.setAttribute('aria-label','Selecionar '+p.name);cb.onchange=()=>{cb.checked?selected.add(p.id):selected.delete(p.id);selection();};cell(tr,'').append(cb);
  const td=cell(tr,'');if(p.image_url){const img=document.createElement('img');img.src=p.image_url;img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';td.append(img);}else td.textContent='—';
  const name=cell(tr,p.name);name.className='name';const detail=document.createElement('small');detail.textContent='ID '+p.id+(linkedIds.has(p.id)?' · Com link':localIds.has(p.id)?' · Na coleção, sem link':'');name.append(detail);
  cell(tr,money(p.price));cell(tr,percent(p.discount));cell(tr,money(p.commission));cell(tr,percent(Prospect.rate(p)));cell(tr,money(p.extra_commission));cell(tr,p.chosen===true?'Escolhido':p.chosen===false?'Não escolhido':'Desconhecido');$('rows').append(tr);
 }
 selection();
}
async function reload(){const capture=await Prospect.loadCapture();if(captureScope?.signature!==capture.scope?.signature||captureScope?.generation!==capture.scope?.generation){$('searchScope').value='current';selected.clear();}products=capture.items;captureScope=capture.scope;const local=await SAE.load();localIds=new Set(local.map(p=>p.id));linkedIds=new Set(local.filter(p=>p.affiliate_url).map(p=>p.id));render();}
$('filters').onsubmit=event=>{event.preventDefault();try{const f=readForm();Prospect.filter(products,f);applied=f;selected.clear();$('filterError').textContent='';render();}catch(e){$('filterError').textContent=e.message;}};
$('reset').onclick=()=>{applied={...Prospect.defaults};setForm(applied);$('hideSaved').checked=false;selected.clear();$('filterError').textContent='';render();};
$('selectAll').onclick=()=>{const all=visible.every(p=>selected.has(p.id));selected=new Set(all?[]:visible.map(p=>p.id));render();};
$('affiliate').onclick=()=>chrome.tabs.create({url:'https://m.shein.com/br/affiliate'});
$('clear').onclick=async()=>{if(!confirm('Limpar apenas os produtos do garimpo? A coleção principal e os corações da SHEIN não mudam.'))return;await Prospect.clear();selected.clear();$('feedback').textContent='Garimpo limpo.';await reload();};
let saving=false;
async function refreshBatch(){
 currentJob=await Batch.load();
 const c=Batch.counts(currentJob);
 const held=navigator.locks ? (await navigator.locks.query()).held.some(l=>l.name===Batch.lock) : saving;
 const active=currentJob?.status==='running'&&held;batchActive=!!active;selection();$('batchMode').disabled=!!active||saving;
 const requested=active&&await Batch.stopped(currentJob.id);
 $('batchPanel').classList.toggle('hidden',!currentJob);
 $('stopBatch').disabled=!active||requested;
 $('retryBatch').disabled=active||saving||!Batch.retryIds(currentJob).length;
 if(!currentJob)return;
 const label=active?(requested?'Interrupção solicitada (após o produto atual)':currentJob.waitingFor?(currentJob.mode==='network'?'Pausado — mude para outra aba para continuar':'Pausado — volte à aba da SHEIN para continuar'):(currentJob.mode==='network'?'Processando em segundo plano':'Processando')):currentJob.status==='finished'?'Concluído':'Interrompido';
 $('batchSummary').textContent=label+' · '+(c.success+c.failed)+'/'+c.total+' processados · '+c.success+' com link · '+c.failed+' falhas · '+(c.pending+c.processing)+' pendentes';
 $('resumeSource').classList.toggle('hidden',!active||!currentJob.waitingFor||requested||currentJob.mode==='network');
 $('batchProgress').max=Math.max(c.total,1);$('batchProgress').value=c.success+c.failed;
 $('batchErrors').replaceChildren();
 for(const p of currentJob.items.filter(p=>p.status==='failed')){
  const error=BatchErrors.describe(p.error);
  const li=document.createElement('li');li.className='batch-error-card';
  const heading=document.createElement('strong');heading.className='batch-error-heading';heading.textContent='Não foi possível obter o link comissionado';li.append(heading);
  const name=document.createElement('div');name.className='batch-error-name';name.textContent='Produto: '+BatchErrors.shortName(p.name);name.title=p.name||'';li.append(name);
  const id=document.createElement('small');id.textContent='ID: '+p.id;li.append(id);
  const reason=document.createElement('p');reason.textContent='Motivo: '+error.message;li.append(reason);
  const help=document.createElement('p');help.textContent='Como resolver: '+error.help;li.append(help);
  const details=document.createElement('details');const summary=document.createElement('summary');summary.textContent='Detalhes técnicos';details.append(summary);
  const fullName=document.createElement('p');fullName.textContent='Produto completo: '+(p.name||'—');details.append(fullName);
  const technical=document.createElement('pre');technical.textContent=error.technical;details.append(technical);li.append(details);
  $('batchErrors').append(li);
 }
}
async function sourceTab(id){
 let tab;
 try{tab=await chrome.tabs.get(id);}catch{throw new Error('Aba de origem indisponível. Capture novamente na pesquisa SHEIN.');}
 if(!/^https:\/\/m\.shein\.com\/br\/affiliate(?:[/?#]|$)/.test(tab.url||''))throw new Error('Aba de origem indisponível.');
 return tab;
}
async function waitForSource(id,controls){
 for(;;){
  if(await controls.shouldStop())return false;
  const tab=await sourceTab(id);
  const win=await chrome.windows.get(tab.windowId);
  if(tab.active&&win.focused){
   const [{result:focused}]=await chrome.scripting.executeScript({target:{tabId:id},func:()=>document.visibilityState==='visible'&&document.hasFocus()});
   if(focused){await controls.setWaiting(null);return true;}
  }
  await controls.setWaiting(id);
  await new Promise(resolve=>setTimeout(resolve,750));
 }
}
async function processItem(p,controls){
 const latest=await SAE.load();
 if(latest.some(x=>x.id===p.id&&x.affiliate_url))return;
 if(!p.source_tab_id)throw new Error('Capture novamente na pesquisa SHEIN.');
 let result;
 for(;;){
  if(!await waitForSource(p.source_tab_id,controls)||await controls.shouldStop())return {stopped:true};
  [{result}]=await chrome.scripting.executeScript({target:{tabId:p.source_tab_id},func:readAffiliateShare,args:[p.id,p.name]});
  if(!result?.waiting)break;
  await controls.setWaiting(p.source_tab_id);
 }
 if(!result?.raw)throw new Error(result?.error||'Link não obtido.');
 const link=SAE.parseShare(result.raw);
 const fresh=await SAE.load();
 if(fresh.some(x=>x.id!==p.id&&x.affiliate_url===link))throw new Error('Link duplicado.');
 await SAE.save(SAE.merge(fresh,[{...p,affiliate_url:link,promotional_text:result.raw}]));
}
async function startClipboardBatch(chosen){
 if(saving||!chosen.length)return;
 if(!navigator.locks){$('feedback').textContent='Este navegador não oferece o bloqueio de processamento. Atualize o Chrome.';return;}
 saving=true;selection();
 try{
  await navigator.locks.request(Batch.lock,{ifAvailable:true},async lock=>{
   if(!lock){$('feedback').textContent='Já existe um lote em execução. Aguarde ou use Interromper.';return;}
   const origin=await chrome.tabs.getCurrent();
   const job={...Batch.make(chosen,crypto.randomUUID()),runnerTabId:origin?.id,mode:'clipboard'};
   const byId=new Map(chosen.map(p=>[p.id,p]));
   const result=await Batch.run(job,{persist:async j=>{await Batch.save(j);await refreshBatch();},shouldStop:()=>Batch.stopped(job.id),process:(item,controls)=>processItem(byId.get(item.id),controls)});
    selected=new Set(Batch.retryIds(result));
    const c=Batch.counts(result);
    $('feedback').textContent=c.success+' produtos com link. '+c.failed+' falhas. '+(c.pending+c.processing)+' pendentes.';

  });
 }catch(e){$('feedback').textContent=e.message;}
 finally{saving=false;await reload();await refreshBatch();}
}
async function startBatch(chosen){
 if(saving||batchActive||!chosen.length)return;
 if($('batchMode').value==='clipboard')return startClipboardBatch(chosen);
 saving=true;selection();$('batchMode').disabled=true;
 try{
  const result=await chrome.runtime.sendMessage({type:'sae-start-network',ids:chosen.map(p=>p.id)});
  if(!result?.ok)throw new Error(result?.error||'Não foi possível iniciar o processamento em segundo plano.');
  $('feedback').textContent='Lote iniciado. Você pode fechar o garimpo; mantenha a aba SHEIN aberta em segundo plano. Acompanhe pelo ícone.';
 }catch(e){$('feedback').textContent=e.message;}
 finally{saving=false;await reload();await refreshBatch();}
}
$('save').onclick=async()=>{const chosen=visible.filter(p=>selected.has(p.id));await startBatch(chosen);};
$('resumeSource').onclick=async()=>{
 try{const job=await Batch.load();if(!job?.waitingFor)return;const tab=await sourceTab(job.waitingFor);await chrome.windows.update(tab.windowId,{focused:true});await chrome.tabs.update(tab.id,{active:true});}
 catch(e){$('feedback').textContent=e.message;}
};
$('stopBatch').onclick=async()=>{if(currentJob?.status==='running'){await Batch.requestStop(currentJob.id);await refreshBatch();}};
$('retryBatch').onclick=async()=>{
 const last=await Batch.load(), ids=new Set(Batch.retryIds(last));if(!ids.size)return;
 const latest=await Prospect.load(), byId=new Map(latest.map(p=>[p.id,p]));
 // Não perde falhas de cards que não foram recapturados: reporta-as no novo lote.
 const chosen=(last.items||[]).filter(p=>ids.has(p.id)).map(p=>byId.get(p.id)||{id:p.id,name:p.name});
 await startBatch(chosen);
};
$('searchScope').onchange=()=>{selected.clear();render();};
$('hideSaved').onchange=()=>{selected.clear();render();};
async function readAffiliateShare(id,name){
 if(location.hostname!=='m.shein.com'||!/^\/br\/affiliate(?:\/|$)/.test(location.pathname))return {error:'Página inválida.'};
 if(document.visibilityState!=='visible'||!document.hasFocus())return {waiting:true};
 const heart=document.getElementById('beatingHeart'+id);
 const card=heart?.closest('[class*="check-commodity-card_commodityCard__"]');
 const button=card?.querySelector('[class*="check-commodity-card_button__"]');
 if(!button||!button.textContent.includes('Ganhe'))return {error:'Produto ou botão Ganhe não encontrado; recapture a página.'};
 const normalize=s=>s.normalize('NFKC').replace(/[\s\u200b]+/g,' ').trim().toLowerCase();
 let clicked=false;
 try{
  const before=await navigator.clipboard.readText();
  if(!document.hasFocus())return {waiting:true};
  button.click();clicked=true;
  for(let i=0;i<20;i++){
   await new Promise(r=>setTimeout(r,250));if(!document.hasFocus())return {error:'Falha ao ler a área de transferência: Document is not focused.'};const raw=await navigator.clipboard.readText();
   if(raw!==before&&normalize(raw).includes(normalize(name))&&/https:\/\/onelink\.shein\.com\//i.test(raw))return {raw};
  }
  return {error:'Ganhe não retornou um novo texto correspondente ao produto.'};
 }catch(e){if(!clicked&&!document.hasFocus())return {waiting:true};return {error:'Falha ao ler a área de transferência: '+e.message};}
}
chrome.storage.onChanged.addListener((changes,area)=>{if(area!=='local')return;if(changes[Prospect.key]||changes[Prospect.captureKey]||changes.mm_products_v1)reload().catch(e=>$('feedback').textContent=e.message);if(changes[Batch.key]||changes[Batch.stopKey])refreshBatch().catch(e=>$('feedback').textContent=e.message);});
setForm(applied);refreshBatch().catch(e=>$('feedback').textContent=e.message);reload().catch(e=>$('feedback').textContent=e.message);

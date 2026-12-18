const $=id=>document.getElementById(id);
const money=n=>Number.isFinite(n)?n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):'—';
const percent=n=>Number.isFinite(n)?n.toLocaleString('pt-BR',{maximumFractionDigits:2})+'%':'—';
let products=[], visible=[], selected=new Set(), applied={...Prospect.defaults}, localIds=new Set(), linkedIds=new Set(), currentJob=null;
const inputs=['limit','minPrice','maxPrice','minCommission','minRate','minDiscount'];
const checks=['ignoreChosen','ignoreZero','extraOnly'];
function readForm(){const f={query:$('query').value,sort:$('sort').value};for(const k of inputs)f[k]=$(k).value===''?null:Number($(k).value);for(const k of checks)f[k]=$(k).checked;return f;}
function setForm(f){for(const k of [...inputs,'query','sort'])$(k).value=f[k]??'';for(const k of checks)$(k).checked=f[k];}
function selection(){ $('save').textContent='Salvar selecionados ('+selected.size+')';$('save').disabled=saving||!selected.size;$('selectAll').disabled=!visible.length;$('selectAll').textContent=visible.length&&visible.every(p=>selected.has(p.id))?'Desmarcar exibidos':'Selecionar exibidos'; }
function cell(tr,s){const td=document.createElement('td');td.textContent=s;tr.append(td);return td;}
function render(){
 const result=Prospect.filter($('hideSaved').checked?products.filter(p=>!linkedIds.has(p.id)):products,applied);visible=result.items;
 // Seleção é restrita à prévia atual para não salvar itens ocultos acidentalmente.
 selected=new Set(visible.filter(p=>selected.has(p.id)).map(p=>p.id));
 $('total').textContent=products.length;$('eligible').textContent=result.total;$('showing').textContent=visible.length;
 $('summary').textContent=visible.length+' de '+result.total+' elegíveis'+(result.total>visible.length?' · limite aplicado':'');
 $('empty').classList.toggle('hidden',!!visible.length);
 $('empty').textContent=products.length?'Nenhum resultado com estes critérios.':'Capture resultados da pesquisa pelo botão Capturar para garimpo, na extensão.';
 $('rows').replaceChildren();
 for(const p of visible){
  const tr=document.createElement('tr'), cb=document.createElement('input');cb.type='checkbox';cb.checked=selected.has(p.id);cb.setAttribute('aria-label','Selecionar '+p.name);cb.onchange=()=>{cb.checked?selected.add(p.id):selected.delete(p.id);selection();};cell(tr,'').append(cb);
  const td=cell(tr,'');if(p.image_url){const img=document.createElement('img');img.src=p.image_url;img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';td.append(img);}else td.textContent='—';
  const name=cell(tr,p.name);name.className='name';const detail=document.createElement('small');detail.textContent='ID '+p.id+(linkedIds.has(p.id)?' · Com link':localIds.has(p.id)?' · Na coleção, sem link':'');name.append(detail);
  cell(tr,money(p.price));cell(tr,percent(p.discount));cell(tr,money(p.commission));cell(tr,percent(Prospect.rate(p)));cell(tr,money(p.extra_commission));cell(tr,p.chosen===true?'Escolhido':p.chosen===false?'Não escolhido':'Desconhecido');$('rows').append(tr);
 }
 selection();
}
async function reload(){products=await Prospect.load();const local=await SAE.load();localIds=new Set(local.map(p=>p.id));linkedIds=new Set(local.filter(p=>p.affiliate_url).map(p=>p.id));render();}
$('filters').onsubmit=event=>{event.preventDefault();try{const f=readForm();Prospect.filter(products,f);applied=f;selected.clear();$('filterError').textContent='';render();}catch(e){$('filterError').textContent=e.message;}};
$('reset').onclick=()=>{applied={...Prospect.defaults};setForm(applied);selected.clear();$('filterError').textContent='';render();};
$('selectAll').onclick=()=>{const all=visible.every(p=>selected.has(p.id));selected=new Set(all?[]:visible.map(p=>p.id));render();};
$('affiliate').onclick=()=>chrome.tabs.create({url:'https://m.shein.com/br/affiliate'});
$('clear').onclick=async()=>{if(!confirm('Limpar apenas os produtos do garimpo? A coleção principal e os corações da SHEIN não mudam.'))return;await Prospect.save([]);selected.clear();$('feedback').textContent='Garimpo limpo.';await reload();};
let saving=false;
async function refreshBatch(){
 currentJob=await Batch.load();
 const c=Batch.counts(currentJob);
 const held=navigator.locks ? (await navigator.locks.query()).held.some(l=>l.name===Batch.lock) : saving;
 const active=currentJob?.status==='running'&&held;
 const requested=active&&await Batch.stopped(currentJob.id);
 $('batchPanel').classList.toggle('hidden',!currentJob);
 $('stopBatch').disabled=!active||requested;
 $('retryBatch').disabled=active||saving||!Batch.retryIds(currentJob).length;
 if(!currentJob)return;
 const label=active?(requested?'Interrupção solicitada (após o produto atual)':'Processando'):currentJob.status==='finished'?'Concluído':'Interrompido';
 $('batchSummary').textContent=label+' · '+(c.success+c.failed)+'/'+c.total+' processados · '+c.success+' com link · '+c.failed+' falhas · '+(c.pending+c.processing)+' pendentes';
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
async function processItem(p){
 const latest=await SAE.load();
 if(latest.some(x=>x.id===p.id&&x.affiliate_url))return;
 if(!p.source_tab_id)throw new Error('Capture novamente na pesquisa SHEIN.');
 const tab=await chrome.tabs.get(p.source_tab_id);
 if(!/^https:\/\/m\.shein\.com\/br\/affiliate(?:[/?#]|$)/.test(tab.url||''))throw new Error('Aba de origem indisponível.');
 await chrome.windows.update(tab.windowId,{focused:true});await chrome.tabs.update(tab.id,{active:true});
 const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:readAffiliateShare,args:[p.id,p.name]});
 if(!result?.raw)throw new Error(result?.error||'Link não obtido.');
 const link=SAE.parseShare(result.raw);
 const fresh=await SAE.load();
 if(fresh.some(x=>x.id!==p.id&&x.affiliate_url===link))throw new Error('Link duplicado.');
 await SAE.save(SAE.merge(fresh,[{...p,affiliate_url:link,promotional_text:result.raw}]));
}
async function startBatch(chosen){
 if(saving||!chosen.length)return;
 if(!navigator.locks){$('feedback').textContent='Este navegador não oferece o bloqueio de processamento. Atualize o Chrome.';return;}
 saving=true;selection();
 try{
  await navigator.locks.request(Batch.lock,{ifAvailable:true},async lock=>{
   if(!lock){$('feedback').textContent='Já existe um lote em execução. Aguarde ou use Interromper.';return;}
   const origin=await chrome.tabs.getCurrent();
   const job=Batch.make(chosen,crypto.randomUUID());
   const byId=new Map(chosen.map(p=>[p.id,p]));
   try{
    const result=await Batch.run(job,{persist:async j=>{await Batch.save(j);await refreshBatch();},shouldStop:()=>Batch.stopped(job.id),process:item=>processItem(byId.get(item.id))});
    selected=new Set(Batch.retryIds(result));
    const c=Batch.counts(result);
    $('feedback').textContent=c.success+' produtos com link. '+c.failed+' falhas. '+(c.pending+c.processing)+' pendentes.';
   }finally{
    if(origin?.id){await chrome.windows.update(origin.windowId,{focused:true}).catch(()=>{});await chrome.tabs.update(origin.id,{active:true}).catch(()=>{});}
   }
  });
 }catch(e){$('feedback').textContent=e.message;}
 finally{saving=false;await reload();await refreshBatch();}
}
$('save').onclick=async()=>{const chosen=visible.filter(p=>selected.has(p.id));await startBatch(chosen);};
$('stopBatch').onclick=async()=>{if(currentJob?.status==='running'){await Batch.requestStop(currentJob.id);await refreshBatch();}};
$('retryBatch').onclick=async()=>{
 const last=await Batch.load(), ids=new Set(Batch.retryIds(last));if(!ids.size)return;
 const latest=await Prospect.load(), byId=new Map(latest.map(p=>[p.id,p]));
 // Não perde falhas de cards que não foram recapturados: reporta-as no novo lote.
 const chosen=(last.items||[]).filter(p=>ids.has(p.id)).map(p=>byId.get(p.id)||{id:p.id,name:p.name});
 await startBatch(chosen);
};
$('hideSaved').onchange=()=>{selected.clear();render();};
async function readAffiliateShare(id,name){
 if(location.hostname!=='m.shein.com'||!/^\/br\/affiliate(?:\/|$)/.test(location.pathname))return {error:'Página inválida.'};
 const heart=document.getElementById('beatingHeart'+id);
 const card=heart?.closest('[class*="check-commodity-card_commodityCard__"]');
 const button=card?.querySelector('[class*="check-commodity-card_button__"]');
 if(!button||!button.textContent.includes('Ganhe'))return {error:'Produto ou botão Ganhe não encontrado; recapture a página.'};
 const normalize=s=>s.normalize('NFKC').replace(/[\s\u200b]+/g,' ').trim().toLowerCase();
 try{
  const before=await navigator.clipboard.readText();button.click();
  for(let i=0;i<20;i++){
   await new Promise(r=>setTimeout(r,250));const raw=await navigator.clipboard.readText();
   if(raw!==before&&normalize(raw).includes(normalize(name))&&/https:\/\/onelink\.shein\.com\//i.test(raw))return {raw};
  }
  return {error:'Ganhe não retornou um novo texto correspondente ao produto.'};
 }catch(e){return {error:'Falha ao ler a área de transferência: '+e.message};}
}
chrome.storage.onChanged.addListener((changes,area)=>{if(area!=='local')return;if(changes[Prospect.key]||changes.mm_products_v1)reload().catch(e=>$('feedback').textContent=e.message);if(changes[Batch.key]||changes[Batch.stopKey])refreshBatch().catch(e=>$('feedback').textContent=e.message);});
setForm(applied);refreshBatch().catch(e=>$('feedback').textContent=e.message);reload().catch(e=>$('feedback').textContent=e.message);

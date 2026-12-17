const $=id=>document.getElementById(id);
const money=n=>Number.isFinite(n)?n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):'—';
const percent=n=>Number.isFinite(n)?n.toLocaleString('pt-BR',{maximumFractionDigits:2})+'%':'—';
let products=[], visible=[], selected=new Set(), applied={...Prospect.defaults}, localIds=new Set();
const inputs=['limit','minPrice','maxPrice','minCommission','minRate','minDiscount'];
const checks=['ignoreChosen','ignoreZero','extraOnly'];
function readForm(){const f={query:$('query').value,sort:$('sort').value};for(const k of inputs)f[k]=$(k).value===''?null:Number($(k).value);for(const k of checks)f[k]=$(k).checked;return f;}
function setForm(f){for(const k of [...inputs,'query','sort'])$(k).value=f[k]??'';for(const k of checks)$(k).checked=f[k];}
function selection(){ $('save').textContent='Salvar selecionados ('+selected.size+')';$('save').disabled=saving||!selected.size;$('selectAll').disabled=!visible.length;$('selectAll').textContent=visible.length&&visible.every(p=>selected.has(p.id))?'Desmarcar exibidos':'Selecionar exibidos'; }
function cell(tr,s){const td=document.createElement('td');td.textContent=s;tr.append(td);return td;}
function render(){
 const result=Prospect.filter(products,applied);visible=result.items;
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
  const name=cell(tr,p.name);name.className='name';const detail=document.createElement('small');detail.textContent='ID '+p.id+(localIds.has(p.id)?' · Já na coleção local':'');name.append(detail);
  cell(tr,money(p.price));cell(tr,percent(p.discount));cell(tr,money(p.commission));cell(tr,percent(Prospect.rate(p)));cell(tr,money(p.extra_commission));cell(tr,p.chosen===true?'Escolhido':p.chosen===false?'Não escolhido':'Desconhecido');$('rows').append(tr);
 }
 selection();
}
async function reload(){products=await Prospect.load();localIds=new Set((await SAE.load()).map(p=>p.id));render();}
$('filters').onsubmit=event=>{event.preventDefault();try{const f=readForm();Prospect.filter(products,f);applied=f;selected.clear();$('filterError').textContent='';render();}catch(e){$('filterError').textContent=e.message;}};
$('reset').onclick=()=>{applied={...Prospect.defaults};setForm(applied);selected.clear();$('filterError').textContent='';render();};
$('selectAll').onclick=()=>{const all=visible.every(p=>selected.has(p.id));selected=new Set(all?[]:visible.map(p=>p.id));render();};
$('affiliate').onclick=()=>chrome.tabs.create({url:'https://m.shein.com/br/affiliate'});
$('clear').onclick=async()=>{if(!confirm('Limpar apenas os produtos do garimpo? A coleção principal e os corações da SHEIN não mudam.'))return;await Prospect.save([]);selected.clear();$('feedback').textContent='Garimpo limpo.';await reload();};
let saving=false;
$('save').onclick=async()=>{
 if(saving)return;
 const chosen=visible.filter(p=>selected.has(p.id));if(!chosen.length)return;
 saving=true;$('save').disabled=true;
 const origin=await chrome.tabs.getCurrent();let ok=0;const failed=[];
 try{
  const old=await SAE.load();const known=new Map(old.map(p=>[p.id,p]));
  for(const p of chosen){
   if(known.get(p.id)?.affiliate_url){ok++;continue;}
   try{
    if(!p.source_tab_id)throw new Error('Capture novamente na pesquisa SHEIN.');
    const tab=await chrome.tabs.get(p.source_tab_id);
    if(!/^https:\/\/m\.shein\.com\/br\/affiliate(?:[/?#]|$)/.test(tab.url||''))throw new Error('Aba de origem indisponível.');
    await chrome.windows.update(tab.windowId,{focused:true});await chrome.tabs.update(tab.id,{active:true});
    const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:readAffiliateShare,args:[p.id,p.name]});
    if(!result?.raw)throw new Error(result?.error||'Link não obtido.');
    const link=SAE.parseShare(result.raw);
    const latest=await SAE.load();if(latest.some(x=>x.id!==p.id&&x.affiliate_url===link))throw new Error('Link duplicado.');
    await SAE.save(SAE.merge(latest,[{...p,affiliate_url:link,promotional_text:result.raw}]));ok++;
   }catch(e){failed.push(p.id+': '+e.message);}
  }
 }finally{
  if(origin?.id){await chrome.windows.update(origin.windowId,{focused:true}).catch(()=>{});await chrome.tabs.update(origin.id,{active:true}).catch(()=>{});}
  saving=false;selected=new Set(chosen.filter(p=>failed.some(f=>f.startsWith(p.id+':'))).map(p=>p.id));await reload();
  $('feedback').textContent=ok+' produtos com link. '+(failed.length?'Falhas: '+failed.join(' | '):'');
 }
};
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
chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&(changes[Prospect.key]||changes.mm_products_v1))reload();});
setForm(applied);reload().catch(e=>$('feedback').textContent=e.message);

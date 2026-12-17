const $=id=>document.getElementById(id);
const money=n=>Number.isFinite(n)?n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):'—';
const percent=n=>Number.isFinite(n)?n.toLocaleString('pt-BR',{maximumFractionDigits:2})+'%':'—';
let products=[], visible=[], selected=new Set(), applied={...Prospect.defaults}, localIds=new Set();
const inputs=['limit','minPrice','maxPrice','minCommission','minRate','minDiscount'];
const checks=['ignoreChosen','ignoreZero','extraOnly'];
function readForm(){const f={query:$('query').value,sort:$('sort').value};for(const k of inputs)f[k]=$(k).value===''?null:Number($(k).value);for(const k of checks)f[k]=$(k).checked;return f;}
function setForm(f){for(const k of [...inputs,'query','sort'])$(k).value=f[k]??'';for(const k of checks)$(k).checked=f[k];}
function selection(){ $('save').textContent='Salvar selecionados ('+selected.size+')';$('save').disabled=!selected.size;$('selectAll').disabled=!visible.length;$('selectAll').textContent=visible.length&&visible.every(p=>selected.has(p.id))?'Desmarcar exibidos':'Selecionar exibidos'; }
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
$('save').onclick=async()=>{const chosen=visible.filter(p=>selected.has(p.id));if(!chosen.length)return;$('save').disabled=true;try{const old=await SAE.load();const merged=SAE.merge(old,chosen);await SAE.save(merged);selected.clear();$('feedback').textContent=chosen.length+' produtos salvos ou atualizados na coleção local · '+(merged.length-old.length)+' novos.';await reload();}catch(e){$('feedback').textContent=e.message;selection();}};
chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&(changes[Prospect.key]||changes.mm_products_v1))reload();});
setForm(applied);reload().catch(e=>$('feedback').textContent=e.message);

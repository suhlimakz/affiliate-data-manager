const $=id=>document.getElementById(id);
let products=[], selected=new Set(), editing=null, visible=[];
const brl=n=>n==null?'—':n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
function cell(row,value,cls){const td=document.createElement('td');if(cls)td.className=cls;td.textContent=value;row.append(td);return td;}
function render(){
 $('total').textContent=products.length;$('linked').textContent=products.filter(p=>p.affiliate_url).length;$('pending').textContent=products.filter(p=>!p.affiliate_url).length;
 const q=$('search').value.toLocaleLowerCase('pt-BR');
 visible=products.filter(p=>(p.name+' '+p.id).toLocaleLowerCase('pt-BR').includes(q) && ($('filter').value==='all'||($('filter').value==='linked'?p.affiliate_url:!p.affiliate_url)));
 visible.sort((a,b)=>$('sort').value==='price'?(a.price??Infinity)-(b.price??Infinity):$('sort').value==='commission'?(b.commission??-1)-(a.commission??-1):b.collected_at.localeCompare(a.collected_at));
 $('rows').replaceChildren();$('empty').classList.toggle('hidden',!!visible.length);
 for(const p of visible){const tr=document.createElement('tr');let td=cell(tr,'');const cb=document.createElement('input');cb.type='checkbox';cb.checked=selected.has(p.id);cb.setAttribute('aria-label','Selecionar '+p.name);cb.onchange=()=>{cb.checked?selected.add(p.id):selected.delete(p.id);updateSelection();};td.append(cb);
 td=cell(tr,'');if(p.image_url){let img=document.createElement('img');img.src=p.image_url;img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';td.append(img);}else td.textContent='—';
 td=cell(tr,p.name,'name');const small=document.createElement('small');small.textContent='ID '+p.id+' · '+(p.chosen===true?'Escolhido':p.chosen===false?'Não escolhido':'Estado desconhecido')+(p.reviews?' · '+p.reviews+' avaliações':'');td.append(small);
 cell(tr,brl(p.price));cell(tr,p.discount==null?'—':p.discount+'%');cell(tr,brl(p.commission));cell(tr,brl(p.extra_commission));
 td=cell(tr,'');const btn=document.createElement('button');btn.textContent=p.affiliate_url?'Editar link':'Adicionar link';btn.onclick=()=>edit(p.id);td.append(btn);cell(tr,p.category||'—');$('rows').append(tr);}
 updateSelection();
}
function updateSelection(){const n=visible.filter(p=>selected.has(p.id)).length;$('all').checked=!!visible.length&&n===visible.length;$('all').indeterminate=n>0&&n<visible.length;$('export').textContent='Exportar selecionados ('+selected.size+')';$('export').disabled=!selected.size;$('remove').disabled=!selected.size;}
function edit(id){const p=products.find(x=>x.id===id);editing=id;$('productName').textContent=p.name;$('share').value=p.promotional_text||p.affiliate_url||'';$('category').value=p.category||'';$('error').textContent='';$('editor').showModal();}
$('cancel').onclick=()=>$('editor').close();
$('save').onclick=async()=>{try{const latest=await SAE.load(), p=latest.find(x=>x.id===editing);if(!p)throw new Error('Produto não encontrado.');const raw=$('share').value.trim();p.affiliate_url=raw?SAE.parseShare(raw):'';if(p.affiliate_url&&latest.some(x=>x.id!==p.id&&x.affiliate_url===p.affiliate_url))throw new Error('Este link já está registrado em outro produto. Confira antes de salvar.');p.promotional_text=raw;p.category=$('category').value.trim();await SAE.save(latest);$('editor').close();$('feedback').textContent='Dados atualizados. Confira se o link corresponde ao produto.';await reload();}catch(e){$('error').textContent=e.message;}};
$('all').onchange=()=>{for(const p of visible)$('all').checked?selected.add(p.id):selected.delete(p.id);render();};
for(const id of ['search','filter','sort'])$(id).addEventListener(id==='search'?'input':'change',render);
$('open').onclick=()=>chrome.tabs.create({url:'https://m.shein.com/br/affiliate/items'});
$('remove').onclick=async()=>{if(!confirm('Excluir '+selected.size+' produtos da extensão? Isso não altera os favoritos da SHEIN.'))return;await SAE.save((await SAE.load()).filter(p=>!selected.has(p.id)));selected.clear();await reload();};
$('export').onclick=()=>{const list=products.filter(p=>selected.has(p.id));if(!list.length)return;const url=URL.createObjectURL(new Blob([SAE.csv(list)],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='shein-affiliate-exporter-'+new Date().toISOString().slice(0,10)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('feedback').textContent=list.length+' produtos exportados.';};
async function reload(){products=await SAE.load();selected=new Set([...selected].filter(id=>products.some(p=>p.id===id)));render();}
chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&changes.mm_products_v1)reload();});reload();

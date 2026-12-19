const $=id=>document.getElementById(id);
let exportHistory=SAE.emptyExportHistory(), historyIndex=new Map(), historyReady=false, exportBusy=false, historyRevision=0;
let products=[], categoryList=[], selected=new Set(), editing=null, editSnapshot=null, visible=[], busy=false, revision=0;
const brl=n=>n==null?'—':Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
function dateLabel(value){const d=new Date(value);return value&&!isNaN(d)?d.toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'—';}
function cell(row,value,cls){const td=document.createElement('td');if(cls)td.className=cls;td.textContent=value;row.append(td);return td;}
function option(value,label){const o=document.createElement('option');o.value=value;o.textContent=label;return o;}
function populateCategories(){
 const filter=$('categoryFilter'), previous=filter.value;
 filter.replaceChildren(option('all','Todas'),option('none','Sem categoria'),...categoryList.map(c=>option('cat:'+SAE.fold(c),c)));
 filter.value=[...filter.options].some(o=>o.value===previous)?previous:'all';
 const category=$('category'), previousCategory=category.value;
 category.replaceChildren(option('','Sem categoria'),...categoryList.map(c=>option('cat:'+SAE.fold(c),c)),option('new','+ Criar nova categoria'));
 category.value=[...category.options].some(o=>o.value===previousCategory)?previousCategory:'';
 toggleNewCategory();
 if($('categoryManager').open)populateCategoryManager();
}
function toggleNewCategory(){
 const create=$('category').value==='new';
 $('newCategoryField').classList.toggle('hidden',!create);
 $('newCategoryName').disabled=!create;
 $('newCategoryName').required=create;
}
function render(){
 $('total').textContent=products.length;$('linked').textContent=products.filter(p=>p.affiliate_url).length;$('pending').textContent=products.filter(p=>!p.affiliate_url).length;
 visible=SAE.filterProducts(products,{query:$('search').value,link:$('filter').value,category:$('categoryFilter').value,publication:$('publicationFilter').value});
 visible=SAE.filterExports(visible,$('exportFilter').value,historyIndex);
 const sort=$('sort').value;
 visible.sort((a,b)=>sort==='price'?(a.price??Infinity)-(b.price??Infinity):sort==='commission'?(b.commission??-1)-(a.commission??-1):sort==='updated'?String(SAE.updatedAt(b)).localeCompare(String(SAE.updatedAt(a))):String(b.collected_at??'').localeCompare(String(a.collected_at??'')));
 const ids=new Set(visible.map(p=>p.id));selected=new Set([...selected].filter(id=>ids.has(id)));
 $('rows').replaceChildren();$('empty').classList.toggle('hidden',!!visible.length);
 $('empty').textContent=products.length?'Nenhum produto corresponde aos filtros.':'Nenhum produto. Abra o painel SHEIN e use a extensão para coletar.';
 $('resultCount').textContent=visible.length+' de '+products.length+' produtos';
 for(const p of visible){
  const tr=document.createElement('tr');let td=cell(tr,'');const cb=document.createElement('input');cb.type='checkbox';cb.checked=selected.has(p.id);cb.setAttribute('aria-label','Selecionar '+p.name);cb.onchange=()=>{cb.checked?selected.add(p.id):selected.delete(p.id);updateSelection();};td.append(cb);
  td=cell(tr,'');if(p.image_url){const img=document.createElement('img');img.src=p.image_url;img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';td.append(img);}else td.textContent='—';
  td=cell(tr,p.name,'name');const small=document.createElement('small');small.textContent='ID '+p.id+' · '+(p.chosen===true?'Escolhido':p.chosen===false?'Não escolhido':'Estado desconhecido')+(p.reviews?' · '+p.reviews+' avaliações':'');td.append(small);
  cell(tr,brl(p.price));cell(tr,p.discount==null?'—':p.discount+'%');cell(tr,brl(p.commission));cell(tr,brl(p.extra_commission));
  td=cell(tr,'','org-link');const badge=document.createElement('small');badge.textContent=p.affiliate_url?'Com link':'Sem link';td.append(badge);
  const btn=document.createElement('button');btn.textContent='Editar produto';btn.onclick=()=>edit(p.id);td.append(btn);
  cell(tr,p.category||'—');td=cell(tr,'','org-tags');const labels=SAE.tags(p.tags);
  if(!labels.length)td.textContent='—';else for(const tag of labels){const span=document.createElement('span');span.className='tag';span.textContent=tag;td.append(span);}
  td=cell(tr,'');const status=document.createElement('span');status.className='tag publication-'+SAE.status(p.status);status.textContent=SAE.statuses[SAE.status(p.status)];td.append(status);
  cell(tr,dateLabel(SAE.updatedAt(p)),'org-date');
  const history=historyIndex.get(String(p.id)),exp=cell(tr,'','org-date');
  if(!historyReady)exp.textContent='Indisponível';else if(!history)exp.textContent='Não registrado';else{exp.textContent=dateLabel(history.last);const info=document.createElement('small');info.textContent=SAE.exportStatus(p,historyIndex)==='changed'?'Atualizado após exportação':history.count+' exportação(ões)';exp.append(info);}
  $('rows').append(tr);
 }
 updateSelection();
}
function updateSelection(){const n=visible.filter(p=>selected.has(p.id)).length;$('all').checked=!!visible.length&&n===visible.length;$('all').indeterminate=n>0&&n<visible.length;$('export').textContent='Exportar selecionados ('+selected.size+')';$('export').disabled=busy||exportBusy||!selected.size;$('remove').disabled=busy||!selected.size;$('bulkOpen').disabled=busy||!selected.size;$('bulkOpen').textContent='Editar selecionados ('+selected.size+')';}
function edit(id){
 const p=products.find(x=>x.id===id);if(!p||busy)return;
 editing=id;editSnapshot=JSON.stringify(p);$('productId').textContent='ID '+p.id;$('productName').value=p.name||'';
 for(const k of ['price','discount','commission','extra_commission'])$(k).value=p[k]??'';
 $('share').value=p.promotional_text||p.affiliate_url||'';$('category').value=p.category?'cat:'+SAE.fold(p.category):'';$('newCategoryName').value='';toggleNewCategory();$('tags').value=SAE.tags(p.tags).join(', ');$('publication').value=SAE.status(p.status);$('error').textContent='';$('editor').showModal();
}
async function mutate(fn){
 if(busy)return;
 busy=true;$('save').disabled=true;$('categorySave').disabled=true;$('bulkSave').disabled=true;$('renameCategory').disabled=true;$('deleteCategory').disabled=true;updateSelection();
 try{
  if(!navigator.locks)throw new Error('Atualize o Chrome para salvar com segurança.');
  await navigator.locks.request(Batch.lock,{ifAvailable:true},async lock=>{if(!lock)throw new Error('Há um processamento em andamento. Aguarde o término do lote e tente novamente.');await fn();});
 }finally{busy=false;$('save').disabled=false;$('categorySave').disabled=false;$('bulkSave').disabled=false;updateSelection();if($('categoryManager').open)updateCategoryManager(false);}
}
function canonicalCategory(value,list){return list.find(c=>SAE.fold(c)===SAE.fold(value))||value.trim();}
function selectedCategory(list){
 const value=$('category').value;
 if(value==='new'){
  const name=$('newCategoryName').value.trim();
  if(!name)throw new Error('Informe o nome da nova categoria.');
  return canonicalCategory(name,list);
 }
 if(!value)return '';
 const name=list.find(c=>'cat:'+SAE.fold(c)===value);
 if(!name)throw new Error('Categoria não encontrada. Selecione novamente.');
 return name;
}
$('category').onchange=()=>{toggleNewCategory();if($('category').value==='new')$('newCategoryName').focus();};
$('cancel').onclick=()=>{if(!busy)$('editor').close();};
$('editor').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
$('editForm').onsubmit=async e=>{
 e.preventDefault();if(busy)return;$('error').textContent='';
 try{
  await mutate(async()=>{
   const latest=await SAE.load(),p=latest.find(x=>x.id===editing);if(!p)throw new Error('Produto não encontrado.');
   if(JSON.stringify(p)!==editSnapshot)throw new Error('Este produto foi atualizado em outra aba. Cancele e abra a edição novamente para evitar sobrescrever os dados.');
   const fields={name:$('productName').value,category:'',tags:$('tags').value,status:$('publication').value};
   for(const k of ['price','discount','commission','extra_commission'])fields[k]=$(k).value;
   const cats=await SAE.loadCategories(latest);fields.category=selectedCategory(cats);
   const updated=SAE.editProduct(p,fields);
   const raw=$('share').value.trim();
   if(raw!==(p.promotional_text||p.affiliate_url||'').trim()){
    updated.affiliate_url=raw?SAE.parseShare(raw):'';updated.promotional_text=raw;
    if(updated.affiliate_url&&latest.some(x=>x.id!==p.id&&x.affiliate_url===updated.affiliate_url))throw new Error('Este link já está registrado em outro produto. Confira antes de salvar.');
   }
   await SAE.saveCategories(SAE.categories(cats,[updated]));
   await SAE.save(latest.map(x=>x.id===editing?updated:x));
  });
  $('editor').close();$('feedback').textContent='Produto atualizado. Confira se o link corresponde ao produto.';await reload();
 }catch(e){$('error').textContent=e.message;}
};
$('newCategory').onclick=()=>{if(busy)return;$('categoryName').value='';$('categoryError').textContent='';$('categoryEditor').showModal();};
$('categoryCancel').onclick=()=>{if(!busy)$('categoryEditor').close();};
$('categoryEditor').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
$('categoryForm').onsubmit=async e=>{
 e.preventDefault();if(busy)return;$('categoryError').textContent='';
 try{
  await mutate(async()=>{
   const name=$('categoryName').value.trim();if(!name)throw new Error('Informe o nome da categoria.');
   const cats=await SAE.loadCategories(await SAE.load());
   if(cats.some(c=>SAE.fold(c)===SAE.fold(name)))throw new Error('Essa categoria já existe.');
   await SAE.saveCategories([...cats,name]);
  });
  $('categoryEditor').close();$('feedback').textContent='Categoria criada. Você pode atribuí-la ao editar um produto.';await reload();
 }catch(e){$('categoryError').textContent=e.message;}
};
$('all').onchange=()=>{for(const p of visible)$('all').checked?selected.add(p.id):selected.delete(p.id);render();};
for(const id of ['search','filter','sort','categoryFilter','publicationFilter','exportFilter'])$(id).addEventListener(id==='search'?'input':'change',render);
$('clearFilters').onclick=()=>{
 $('search').value='';$('filter').value='all';$('categoryFilter').value='all';$('publicationFilter').value='all';$('exportFilter').value='all';$('sort').value='recent';render();
};
$('open').onclick=()=>chrome.tabs.create({url:'https://m.shein.com/br/affiliate/items'});
$('remove').onclick=async()=>{
 if(busy||!selected.size||!confirm('Excluir '+selected.size+' produtos da extensão? O histórico de variações dos produtos também será excluído. Isso não altera os favoritos da SHEIN.'))return;
 const ids=new Set(selected);
 try{await mutate(async()=>{const latest=await SAE.load();await SAE.saveCategories(await SAE.loadCategories(latest));await SAE.save(latest.filter(p=>!ids.has(p.id)));});selected.clear();$('feedback').textContent='Produtos selecionados excluídos.';await reload();}catch(e){$('feedback').textContent=e.message;}
};
$('export').onclick=async()=>{
 const list=products.filter(p=>selected.has(p.id));if(!list.length||busy||exportBusy)return;
 exportBusy=true;updateSelection();
 let requested=false;
 try{
  if(!navigator.locks)throw new Error('O navegador não oferece o bloqueio necessário para registrar exportações.');
  await navigator.locks.request(SAE.exportLock,{},async()=>{
   const latest=await SAE.loadExportHistory(),index=SAE.exportIndex(latest);
   const repeated=list.filter(p=>index.has(String(p.id))).length;
   if(repeated&&!confirm(repeated+' de '+list.length+' produtos já têm exportação registrada. Deseja exportar novamente?'))return;
   const settings=await SAE.loadCsvSettings(),columns=settings.columns.filter(c=>c.enabled).length;
   const at=new Date().toISOString(),filename='shein-affiliate-exporter-'+at.replace(/[:.]/g,'-')+'.csv';
   const state=SAE.recordExport(latest,list,filename,columns,at);
   const url=URL.createObjectURL(new Blob([SAE.csv(list,settings)],{type:'text/csv;charset=utf-8'}));
   try{const a=document.createElement('a');a.href=url;a.download=filename;a.click();requested=true;}
   finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}
   await SAE.saveExportHistory(state);
   $('feedback').textContent=list.length+' produtos · '+columns+' colunas · download solicitado e registrado no histórico.';
  });
  await refreshExportHistory();
 }catch(e){$('feedback').textContent=requested?'Download solicitado, mas não foi possível registrar o histórico: '+e.message:'Não foi possível exportar o CSV: '+e.message;}
 finally{exportBusy=false;updateSelection();}
};
function renderExportHistory(){
 $('exportHistoryRows').replaceChildren();
 $('exportHistorySummary').textContent=historyReady?exportHistory.events.length+' exportação(ões) recentes · '+historyIndex.size+' produto(s) com registro.':'Histórico indisponível.';
 for(const entry of exportHistory.events){
  const tr=document.createElement('tr');cell(tr,dateLabel(entry.at));cell(tr,entry.filename);
  const td=cell(tr,String(entry.ids.length));const details=document.createElement('details'),summary=document.createElement('summary'),ids=document.createElement('p');
  summary.textContent='IDs dos produtos';ids.textContent=entry.ids.join(', ');details.append(summary,ids);td.append(details);
  cell(tr,String(entry.columns));$('exportHistoryRows').append(tr);
 }
 $('exportHistoryClear').disabled=exportBusy||!historyReady||!historyIndex.size;
}
async function refreshExportHistory(){
 const rev=++historyRevision;
 try{const h=await SAE.loadExportHistory();if(rev!==historyRevision)return;exportHistory=h;historyIndex=SAE.exportIndex(h);historyReady=true;$('exportHistoryError').textContent='';}
 catch(e){if(rev!==historyRevision)return;historyReady=false;exportHistory=SAE.emptyExportHistory();historyIndex=new Map();$('exportHistoryError').textContent=e.message;}
 $('exportFilter').disabled=!historyReady;if(!historyReady)$('exportFilter').value='all';
 render();if($('exportHistoryDialog').open)renderExportHistory();
}
$('exportHistoryOpen').onclick=async()=>{await refreshExportHistory();renderExportHistory();$('exportHistoryDialog').showModal();};
$('exportHistoryClose').onclick=()=>{$('exportHistoryDialog').close();};
$('exportHistoryClear').onclick=async()=>{
 if(exportBusy||!historyReady||!historyIndex.size||!confirm('Limpar todos os registros de exportação e as marcações dos produtos? Os produtos, arquivos CSV e status de publicação não serão excluídos.'))return;
 exportBusy=true;renderExportHistory();updateSelection();
 try{await navigator.locks.request(SAE.exportLock,{},()=>SAE.saveExportHistory(SAE.emptyExportHistory()));await refreshExportHistory();$('exportHistorySummary').textContent='Histórico e marcações limpos.';}
 catch(e){$('exportHistoryError').textContent='Não foi possível limpar o histórico: '+e.message;}
 finally{exportBusy=false;renderExportHistory();updateSelection();}
};
async function reload(){const rev=++revision;try{const fresh=await SAE.load(),cats=await SAE.loadCategories(fresh);if(rev!==revision)return;products=fresh;categoryList=cats;populateCategories();render();}catch(e){$('feedback').textContent='Não foi possível carregar os produtos: '+e.message;}}
let bulkIds=[];
function updateBulkCategory(){
 const action=$('bulkCategoryAction').value;
 $('bulkCategoryField').classList.toggle('hidden',action!=='assign');$('bulkCategory').disabled=action!=='assign';$('bulkCategory').required=action==='assign';
 $('bulkNewField').classList.toggle('hidden',action!=='new');$('bulkNewCategory').disabled=action!=='new';$('bulkNewCategory').required=action==='new';
}
$('bulkCategoryAction').onchange=updateBulkCategory;
$('bulkOpen').onclick=()=>{
 if(busy||!selected.size)return;
 bulkIds=[...selected];
 $('bulkCount').textContent=bulkIds.length+' produtos selecionados. Apenas os campos alterados serão atualizados.';
 $('bulkCategory').replaceChildren(option('','Selecione uma categoria'),...categoryList.map(c=>option(c,c)));
 $('bulkCategory').value='';$('bulkCategoryAction').value='keep';$('bulkNewCategory').value='';
 $('bulkAddTags').value='';$('bulkRemoveTags').value='';$('bulkPublication').value='keep';$('bulkError').textContent='';
 updateBulkCategory();$('bulkDialog').showModal();
};
$('bulkCancel').onclick=()=>{if(!busy)$('bulkDialog').close();};
$('bulkDialog').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
$('bulkForm').onsubmit=async e=>{
 e.preventDefault();if(busy)return;$('bulkError').textContent='';
 try{
  const fields={categoryAction:$('bulkCategoryAction').value,category:$('bulkCategoryAction').value==='new'?$('bulkNewCategory').value:$('bulkCategory').value,addTags:$('bulkAddTags').value,removeTags:$('bulkRemoveTags').value,publication:$('bulkPublication').value};
  let result;
  await mutate(async()=>{
   const latest=await SAE.load(),cats=await SAE.loadCategories(latest);
   result=SAE.bulkEdit(latest,cats,bulkIds,fields);
   if(result.changed)await SAE.saveOrganization(result.products,result.categories);
  });
  $('bulkDialog').close();$('feedback').textContent=result.changed+' de '+result.total+' produtos atualizados.'+(result.changed<result.total?' Os demais já tinham os valores solicitados.':'');await reload();
 }catch(e){$('bulkError').textContent=e.message;}
};
function updateCategoryManager(resetName=true){
 const name=$('manageCategory').value;
 const count=name?products.filter(p=>SAE.fold(p.category)===SAE.fold(name)).length:0;
 $('manageCount').textContent=name?count+' produto(s) associado(s).':'Nenhuma categoria cadastrada.';
 if(resetName)$('renameCategoryName').value=name;
 $('renameCategoryName').disabled=!name||busy;$('renameCategory').disabled=!name||busy;$('deleteCategory').disabled=!name||busy;
}
function populateCategoryManager(){
 const field=$('manageCategory'),prior=field.value;
 field.replaceChildren(...(categoryList.length?categoryList.map(c=>option(c,c)):[option('','Nenhuma categoria')]));
 const next=categoryList.find(c=>SAE.fold(c)===SAE.fold(prior))||categoryList[0]||'';
 field.value=next;updateCategoryManager(next!==prior);
}
$('manageCategories').onclick=()=>{
 if(busy)return;$('manageError').textContent='';$('manageCategory').value='';populateCategoryManager();updateCategoryManager();$('categoryManager').showModal();
};
$('manageCategory').onchange=()=>{$('manageError').textContent='';updateCategoryManager();};
$('manageClose').onclick=()=>{if(!busy)$('categoryManager').close();};
$('categoryManager').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
async function manageCategoryAction(action){
 if(busy)return;
 const oldName=$('manageCategory').value,newName=$('renameCategoryName').value;
 if(!oldName)return;$('manageError').textContent='';
 try{
  let result,cancelled=false;
  await mutate(async()=>{
   const latest=await SAE.load(),cats=await SAE.loadCategories(latest);
   result=SAE.changeCategory(latest,cats,oldName,action,newName);
   if(action==='delete'&&!confirm('Excluir a categoria "'+oldName+'"? '+result.changed+' produto(s) ficarão sem categoria. Nenhum produto será excluído.')){cancelled=true;return;}
   if(!result.noChange)await SAE.saveOrganization(result.products,result.categories);
  });
  if(cancelled)return;
  await reload();
  if(result.category){$('manageCategory').value=result.category;updateCategoryManager();}
  $('feedback').textContent=result.noChange?'O nome da categoria permanece igual.':(action==='rename'?'Categoria renomeada. ':'Categoria excluída. ')+result.changed+' produto(s) atualizado(s).';
  $('manageError').textContent=result.noChange?'Nenhuma alteração.':action==='rename'?'Categoria renomeada.':'Categoria excluída. Os produtos foram preservados.';
 }catch(e){$('manageError').textContent=e.message;}
}
$('renameCategoryForm').onsubmit=e=>{e.preventDefault();return manageCategoryAction('rename');};
$('deleteCategory').onclick=()=>manageCategoryAction('delete');
chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&(changes.mm_products_v1||changes[SAE.categoryKey]))reload();if(area==='local'&&changes[SAE.exportHistoryKey])refreshExportHistory();});reload();refreshExportHistory();

// Draft settings are isolated until the user explicitly saves.
let csvDraft=null,csvSaving=false,csvOpening=false;
function csvPreview(){
 const count=csvDraft.columns.filter(c=>c.enabled).length;
 $('csvCount').textContent=count+' de '+csvDraft.columns.length+' colunas selecionadas';
 const sample=products.filter(p=>selected.has(p.id));
 const rows=(sample.length?sample:visible).slice(0,2);
 $('csvPreviewHint').textContent=rows.length?(sample.length?'Até 2 produtos selecionados.':'Até 2 produtos visíveis. Isso não altera a seleção.'):'Nenhum produto visível. A prévia mostra somente o cabeçalho, quando ativo.';
 const preview=$('csvPreview');preview.replaceChildren();
 try{
  const table=SAE.csvTable(rows,csvDraft);
  const head=document.createElement('thead'),headerRow=document.createElement('tr');
  const headers=table.headers.length?table.headers:Array.from({length:table.columnCount},(_,i)=>'Coluna '+(i+1));
  for(const text of headers){const th=document.createElement('th');th.scope='col';th.textContent=text;headerRow.append(th);}
  head.append(headerRow);preview.append(head);
  const body=document.createElement('tbody');
  for(const row of table.rows){const tr=document.createElement('tr');for(const value of row){const td=document.createElement('td');td.textContent=value;tr.append(td);}body.append(tr);}
  preview.append(body);
  if(!table.headers.length)$('csvPreviewHint').textContent+=' · Os nomes Coluna 1, Coluna 2 etc. são apenas visuais; o arquivo não terá cabeçalho.';
  $('csvError').textContent='';$('csvSave').disabled=csvSaving;
 }catch(e){$('csvError').textContent=e.message;$('csvSave').disabled=true;}
}
function csvMove(index,step){
 const target=index+step;
 if(target<0||target>=csvDraft.columns.length)return;
 [csvDraft.columns[index],csvDraft.columns[target]]=[csvDraft.columns[target],csvDraft.columns[index]];
 const buttons=renderCsvColumns();
 const el=buttons[target][step===-1?0:1];
 (el.disabled?buttons[target][step===-1?1:0]:el).focus();
 csvPreview();
}
function renderCsvColumns(){
 const list=$('csvColumns');list.replaceChildren();
 const moveButtons=[];
 csvDraft.columns.forEach((column,index)=>{
  const row=document.createElement('div');row.className='csv-column';
  const label=document.createElement('label');label.className='csv-field';
  const check=document.createElement('input');check.type='checkbox';check.checked=column.enabled;
  const name=document.createElement('span');name.textContent=SAE.csvLabels[column.key];
  const key=document.createElement('small');key.textContent=column.key;name.append(key);label.append(check,name);
  const header=document.createElement('input');header.type='text';header.value=column.header;header.disabled=!column.enabled||!csvDraft.includeHeader;header.setAttribute('aria-label','Cabeçalho de '+SAE.csvLabels[column.key]);
  check.onchange=()=>{column.enabled=check.checked;header.disabled=!column.enabled||!csvDraft.includeHeader;csvPreview();};
  header.oninput=()=>{column.header=header.value;csvPreview();};
  const moves=document.createElement('div');moves.className='csv-moves';
  const up=document.createElement('button'),down=document.createElement('button');
  for(const [button,step,label] of [[up,-1,'Mover para cima'],[down,1,'Mover para baixo']]){
   button.type='button';button.textContent=step<0?'↑':'↓';button.title=label;button.setAttribute('aria-label',label+': '+SAE.csvLabels[column.key]);button.disabled=index+step<0||index+step>=csvDraft.columns.length;button.onclick=()=>csvMove(index,step);moves.append(button);
  }
  moveButtons.push([up,down]);row.append(label,header,moves);list.append(row);
 });
 return moveButtons;
}
function renderCsvSettings(){
 $('csvDelimiter').value=csvDraft.delimiter==='\t'?'tab':csvDraft.delimiter;
 $('csvDecimal').value=csvDraft.decimal;$('csvHeader').checked=csvDraft.includeHeader;$('csvBom').checked=csvDraft.bom;
 renderCsvColumns();csvPreview();
}
$('configureCsv').onclick=async()=>{
 if(csvOpening||csvSaving)return;
 csvOpening=true;
 try{csvDraft=await SAE.loadCsvSettings();renderCsvSettings();$('csvDialog').showModal();}
 catch(e){$('feedback').textContent='Não foi possível carregar a configuração do CSV: '+e.message;}
 finally{csvOpening=false;}
};
$('csvDelimiter').onchange=()=>{csvDraft.delimiter=$('csvDelimiter').value==='tab'?'\t':$('csvDelimiter').value;csvPreview();};
$('csvDecimal').onchange=()=>{csvDraft.decimal=$('csvDecimal').value;csvPreview();};
$('csvHeader').onchange=()=>{csvDraft.includeHeader=$('csvHeader').checked;renderCsvColumns();csvPreview();};
$('csvBom').onchange=()=>{csvDraft.bom=$('csvBom').checked;csvPreview();};
$('csvSelectAll').onclick=()=>{csvDraft.columns.forEach(c=>c.enabled=true);renderCsvSettings();};
$('csvSelectNone').onclick=()=>{csvDraft.columns.forEach(c=>c.enabled=false);renderCsvSettings();};
$('csvReset').onclick=()=>{csvDraft=SAE.defaultCsvSettings();renderCsvSettings();};
$('csvCancel').onclick=()=>{if(!csvSaving)$('csvDialog').close();};
$('csvDialog').addEventListener('cancel',e=>{if(csvSaving)e.preventDefault();});
$('csvSave').onclick=async()=>{
 if(csvSaving)return;
 try{
  const settings=SAE.validateCsvSettings(csvDraft);
  csvSaving=true;$('csvSave').disabled=true;
  await navigator.locks.request('sae-backup-preferences',{},()=>SAE.saveCsvSettings(settings));
  $('csvDialog').close();$('feedback').textContent='Configuração de CSV salva · '+settings.columns.filter(c=>c.enabled).length+' colunas.';
 }catch(e){$('csvError').textContent=e.message;}
 finally{csvSaving=false;$('csvSave').disabled=false;}
};

// Uses the garimpo's existing form and render pipeline. No automatic application on opening.
let profiles=[],profileBusy=false,profileReady=false,profileAction=null,profileTarget=null,profileDraft=null,profileRevision=0;
function profileMessage(text,error=false){$('profileStatus').textContent=text;$('profileStatus').classList.toggle('profile-error',error);}
function profileControls(){
 const enabled=profileReady&&!profileBusy;
 const has=profiles.some(p=>p.id===$('profileSelect').value);
 $('profileSelect').disabled=!enabled;$('profileNew').disabled=!enabled;
 for(const id of ['profileApply','profileUpdate','profileRename','profileDelete'])$(id).disabled=!enabled||!has;
 $('profileSave').disabled=profileBusy;$('profileCancel').disabled=profileBusy;
}
async function refreshProfiles(preferred){
 const rev=++profileRevision;
 try{
  const list=await FilterProfiles.load();if(rev!==profileRevision)return;
  const prior=preferred===undefined?$('profileSelect').value:preferred;
  profiles=list;const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent='Nenhum perfil selecionado';
  $('profileSelect').replaceChildren(placeholder,...list.map(p=>{const opt=document.createElement('option');opt.value=p.id;opt.textContent=p.name;return opt;}));
  $('profileSelect').value=list.some(p=>p.id===prior)?prior:'';
  profileReady=true;
 }catch(e){if(rev!==profileRevision)return;profileReady=false;profileMessage('Não foi possível ler os perfis: '+e.message,true);}
 finally{if(rev===profileRevision)profileControls();}
}
function currentProfile(){return profiles.find(p=>p.id===$('profileSelect').value);}
function snapshotFilters(){return FilterProfiles.normalize({...readForm(),hideSaved:$('hideSaved').checked});}
function openProfileDialog(action){
 if(profileBusy||!profileReady)return;
 try{
  profileAction=action;profileTarget=action==='rename'?currentProfile()?.id:null;
  if(action==='rename'&&!profileTarget)return;
  profileDraft=action==='new'?snapshotFilters():null;
  $('profileDialogTitle').textContent=action==='new'?'Salvar novo perfil':'Renomear perfil';
  $('profileName').value=action==='rename'?currentProfile().name:'';
  $('profileError').textContent='';$('profileDialog').showModal();
 }catch(e){profileMessage(e.message,true);}
}
$('profileSelect').onchange=profileControls;
$('profileNew').onclick=()=>openProfileDialog('new');
$('profileRename').onclick=()=>openProfileDialog('rename');
$('profileCancel').onclick=()=>{if(!profileBusy)$('profileDialog').close();};
$('profileDialog').addEventListener('cancel',e=>{if(profileBusy)e.preventDefault();});
$('profileForm').onsubmit=async e=>{
 e.preventDefault();if(profileBusy)return;
 profileBusy=true;profileControls();$('profileError').textContent='';
 try{
  const profile=profileAction==='new'?await FilterProfiles.create($('profileName').value,profileDraft):await FilterProfiles.rename(profileTarget,$('profileName').value);
  $('profileDialog').close();await refreshProfiles(profile.id);profileMessage('Perfil "'+profile.name+'" '+(profileAction==='new'?'salvo.':'renomeado.'));
 }catch(e){$('profileError').textContent=e.message;}
 finally{profileBusy=false;profileControls();}
};
$('profileApply').onclick=async()=>{
 if(profileBusy||!profileReady)return;const id=currentProfile()?.id;if(!id)return;
 profileBusy=true;profileControls();
 try{
  const latest=(await FilterProfiles.load()).find(p=>p.id===id);
  if(!latest)throw new Error('Perfil não encontrado. Atualize a lista.');
  const {hideSaved,...filters}=FilterProfiles.normalize(latest.filters);
  setForm(filters);$('hideSaved').checked=hideSaved;applied=filters;
  selected.clear();$('filterError').textContent='';render();
  profileMessage('Perfil aplicado: '+latest.name+'.');
 }catch(e){profileMessage(e.message,true);}
 finally{profileBusy=false;profileControls();}
};
$('profileUpdate').onclick=async()=>{
 const p=currentProfile();if(profileBusy||!profileReady||!p)return;
 try{
  const filters=snapshotFilters();
  if(!confirm('Substituir os filtros do perfil "'+p.name+'" pelos valores atuais do formulário?'))return;
  profileBusy=true;profileControls();
  const updated=await FilterProfiles.update(p.id,filters);await refreshProfiles(updated.id);profileMessage('Perfil "'+updated.name+'" atualizado.');
 }catch(e){profileMessage(e.message,true);}
 finally{profileBusy=false;profileControls();}
};
$('profileDelete').onclick=async()=>{
 const p=currentProfile();if(profileBusy||!profileReady||!p)return;
 if(!confirm('Excluir o perfil "'+p.name+'"? Os produtos e filtros atuais não serão alterados.'))return;
 profileBusy=true;profileControls();
 try{await FilterProfiles.remove(p.id);await refreshProfiles('');profileMessage('Perfil excluído.');}
 catch(e){profileMessage(e.message,true);}
 finally{profileBusy=false;profileControls();}
};
chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&changes[FilterProfiles.key])refreshProfiles();});
profileControls();refreshProfiles();

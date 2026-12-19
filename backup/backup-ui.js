const $=id=>document.getElementById(id);
let doc=null,prepared=null,busy=false,safetyDownloaded=false;
function message(id,text,error=false){$(id).textContent=text;$(id).classList.toggle('backup-error',error);}
function summary(id,data){
 const names={products:'Produtos',categories:'Categorias',profiles:'Perfis',events:'Exportações recentes',tracked:'IDs exportados'};
 const box=$(id);box.replaceChildren();
 for(const [key,label] of Object.entries(names)){const tile=document.createElement('div'),n=document.createElement('b'),s=document.createElement('small');n.textContent=data[key];s.textContent=label;tile.append(n,s);box.append(tile);}
}
function controls(){
 const replace=$('restoreMode').value==='replace';
 $('downloadBackup').disabled=busy;$('backupFile').disabled=busy;$('restoreMode').disabled=busy;$('prepareRestore').disabled=busy||!prepared;
 $('refreshPreview').disabled=busy||!doc;
 $('safetyConfirmed').disabled=busy||!safetyDownloaded;
 $('restore').disabled=busy||!prepared||(replace&&(!safetyDownloaded||!$('safetyConfirmed').checked));
 $('prepareRestore').textContent=replace?'Baixar backup de segurança':'Baixar backup de segurança (opcional)';
 $('restore').textContent=$('restoreMode').value==='settings'?'Restaurar configurações':'Restaurar dados';
 $('safetyHint').textContent=replace?'Para substituir dados, baixe o backup de segurança e confirme que ele foi salvo.':'Você pode restaurar agora ou baixar um backup de segurança antes.';
 $('safetyPanel').hidden=!(replace&&safetyDownloaded);
}
function invalidate(){prepared=null;safetyDownloaded=false;$('confirmPanel').hidden=true;$('safetyConfirmed').checked=false;controls();}
async function preview(){
 invalidate();$('refreshPreview').hidden=true;
 try{prepared=await Backup.prepare(doc,$('restoreMode').value);summary('resultSummary',Backup.counts(prepared.next));$('confirmPanel').hidden=false;}
 catch(e){$('refreshPreview').hidden=false;message('restoreStatus','Não foi possível calcular a prévia: '+e.message,true);}
 controls();
}
function hint(){
 const descriptions={merge:'Produtos, categorias e perfis atuais têm prioridade em conflitos. Preferências já configuradas são mantidas; o histórico é combinado sem duplicar lotes.',replace:'Substitui a coleção, categorias, perfis, histórico e preferências pelo arquivo. Dados atuais ausentes do backup serão removidos.',settings:'Restaura a configuração CSV, os perfis de filtros e as preferências de captura do backup (substituindo as atuais). Combina categorias sem duplicar. Produtos, tags, status, links e histórico permanecem intactos.'};
 $('modeHint').textContent=descriptions[$('restoreMode').value]||'';
}
function download(backup,safety=false){
 const at=backup.createdAt.replace(/[:.]/g,'-'),filename='shein-affiliate-exporter-'+(safety?'seguranca-':'backup-')+at+'.json';
 const blob=new Blob([JSON.stringify(backup)],{type:'application/json;charset=utf-8'});
 if(blob.size>Backup.maxBytes)throw new Error('Backup excede o tamanho máximo suportado.');
 const url=URL.createObjectURL(blob);
 try{const a=document.createElement('a');a.href=url;a.download=filename;a.click();}
 finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}
 return filename;
}
$('downloadBackup').onclick=async()=>{
 if(busy)return;busy=true;controls();message('downloadStatus','Preparando…');
 try{const snapshot=await Backup.withLocks(async()=>Backup.create(await Backup.read()));message('downloadStatus','Download solicitado: '+download(snapshot));}
 catch(e){message('downloadStatus','Não foi possível gerar o backup: '+e.message,true);}
 finally{busy=false;controls();}
};
$('backupFile').onchange=async()=>{
 if(busy)return;doc=null;invalidate();$('refreshPreview').hidden=true;$('restorePanel').hidden=true;message('restoreStatus','');const f=$('backupFile').files?.[0];if(!f){message('fileStatus','Nenhum arquivo selecionado.');return;}
 busy=true;controls();
 try{if(f.size>Backup.maxBytes)throw new Error('Arquivo de backup muito grande.');doc=Backup.parse(await f.text());summary('backupSummary',Backup.counts(doc.data));$('restorePanel').hidden=false;message('fileStatus','Backup válido · criado em '+new Date(doc.createdAt).toLocaleString('pt-BR'));await preview();}
 catch(e){doc=null;message('fileStatus',e.message,true);}
 finally{busy=false;controls();}
};
$('restoreMode').onchange=async()=>{
 if(busy||!doc)return;
 busy=true;controls();hint();message('restoreStatus','');try{await preview();}finally{busy=false;controls();}
};
$('refreshPreview').onclick=async()=>{
 if(busy||!doc)return;busy=true;controls();message('restoreStatus','');try{await preview();}finally{busy=false;controls();}
};
$('prepareRestore').onclick=async()=>{
 if(busy||!doc||!prepared)return;
 busy=true;controls();message('restoreStatus','Preparando backup de segurança…');
 try{
  // Refresh the snapshot so the optional/required download matches the preview.
  await preview();if(!prepared)return;
  const filename=download(prepared.safety,true);safetyDownloaded=true;
  message('restoreStatus','Backup de segurança solicitado: '+filename);
 }catch(e){message('restoreStatus',e.message,true);}
 finally{busy=false;controls();}
};
$('safetyConfirmed').onchange=controls;
$('restore').onclick=async()=>{
 if(busy||!prepared||!doc||(prepared.mode==='replace'&&(!safetyDownloaded||!$('safetyConfirmed').checked)))return;
 const prompts={replace:'Substituir os dados permanentes atuais pelo backup?',merge:'Mesclar os dados do backup com os atuais?',settings:'Restaurar somente as configurações? Os perfis e preferências serão substituídos; as categorias serão combinadas. Produtos e histórico não serão alterados.'};
 if(!confirm(prompts[prepared.mode]))return;
 busy=true;controls();message('restoreStatus','Restaurando…');
 try{const mode=prepared.mode,result=await Backup.restore(prepared,doc);invalidate();message('restoreStatus',mode==='settings'?'Configurações restauradas. Produtos e histórico preservados. '+result.categories+' categorias e '+result.profiles+' perfis.':'Restauração concluída: '+result.products+' produtos, '+result.categories+' categorias e '+result.profiles+' perfis.');}
 catch(e){invalidate();$('refreshPreview').hidden=false;message('restoreStatus','Restauração não concluída: '+e.message,true);}
 finally{busy=false;controls();}
};
hint();controls();

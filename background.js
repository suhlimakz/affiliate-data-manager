// Badge reflects persisted progress, including while the popup is closed.
importScripts('src/batch.js','src/core.js','src/prospect.js','src/network-share.js','src/background-batch.js');
let pending=Promise.resolve();
function refreshBadge(){
 pending=pending.catch(()=>{}).then(async()=>{
  let job=await Batch.load();
  if(job?.status==='running'){
   try{if(job.mode!=='network'){if(!job.runnerTabId)throw new Error('No runner');const tab=await chrome.tabs.get(job.runnerTabId);if(tab.url&&tab.url!==chrome.runtime.getURL('garimpo/index.html'))job=null;}
    if(navigator.locks&&!(await navigator.locks.query()).held.some(l=>l.name===Batch.lock))job=null;}
   catch{job=null;}
  }
  const badge=Batch.badge(job);
  await chrome.action.setBadgeBackgroundColor({color:badge.color});
  await chrome.action.setBadgeText({text:badge.text});
  await chrome.action.setTitle({title:badge.title});
 }).catch(()=>{});
 return pending;
}
chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&changes[Batch.key])refreshBadge();});
chrome.tabs.onRemoved.addListener(()=>refreshBadge());
chrome.tabs.onUpdated.addListener((_id,change)=>{if(change.status==='complete'||change.url)refreshBadge();});
chrome.runtime.onStartup.addListener(()=>refreshBadge());
chrome.runtime.onInstalled.addListener(()=>refreshBadge());

// Only the extension's own garimpo page may start a batch.
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
 if(sender.id!==chrome.runtime.id)return;
 if(message?.type==='sae-refresh-badge'&&(sender.url===chrome.runtime.getURL('popup/index.html')||sender.url===chrome.runtime.getURL('garimpo/index.html'))){refreshBadge().then(()=>respond({ok:true}));return true;}
 if(message?.type!=='sae-start-network'||sender.url!==chrome.runtime.getURL('garimpo/index.html'))return;
 if(!Array.isArray(message.ids)||message.ids.length<1||message.ids.length>10000||message.ids.some(id=>!/^\d+$/.test(String(id)))){respond({ok:false,error:'Seleção inválida.'});return;}
 BackgroundBatch.start(message.ids,respond).catch(()=>{});return true;
});

// Runs in the page only when requested for one selected product. It observes the
// normal Ganhe action; it never constructs or repeats SHEIN requests or reads clipboard.
function beginNetworkShare(id, token, notAfter=Date.now()+10000) {
 if(Date.now()>=notAfter)return {error:"A tentativa expirou antes de iniciar."};
 if(location.hostname!=='m.shein.com'||!/^\/br\/affiliate(?:\/|$)/.test(location.pathname))return {error:'Aba de origem indisponível.'};
 if(document.visibilityState!=='hidden')return {waiting:true};
 if(!/^\d+$/.test(id)||typeof token!=='string')return {error:'Produto inválido.'};
 const card=document.getElementById('beatingHeart'+id)?.closest('[class*="check-commodity-card_commodityCard__"]');
 const button=card?.querySelector('[class*="check-commodity-card_button__"]');
 if(!button||!button.textContent.includes('Ganhe')||button.disabled||button.getAttribute('aria-disabled')==='true')return {error:'Produto ou botão Ganhe não encontrado; recapture a página.'};
 const slot='__saeNetworkShareV1';
 const previous=window[slot];
 if(previous?.active&&Date.now()<previous.expires)return {error:'Já existe uma observação deste produto em andamento.'};
 if(previous?.active)previous.finish({error:'Observação anterior expirou.'});
 const state={token,active:true,expires:Date.now()+20000,result:null};
 const nativeFetch=window.fetch, proto=window.XMLHttpRequest?.prototype;
 const nativeOpen=proto?.open,nativeSend=proto?.send;
 const requests=new WeakMap();
 let timer,fetchWrapper,openWrapper,sendWrapper;
 function restore(){
  clearTimeout(timer);
  if(window.fetch===fetchWrapper)window.fetch=nativeFetch;
  if(proto?.open===openWrapper)proto.open=nativeOpen;
  if(proto?.send===sendWrapper)proto.send=nativeSend;
 }
 state.finish=result=>{if(!state.active)return;state.active=false;state.result=result;restore();};
 window[slot]=state;
 function endpoint(url,method){
  try{const u=new URL(url,location.href);return String(method||'GET').toUpperCase()==='POST'&&u.protocol==='https:'&&(u.hostname==='shein.com'||u.hostname.endsWith('.shein.com'))&&/(?:^|\/)generate\/?$/.test(u.pathname);}
  catch{return false;}
 }
 function isProduct(body){
  try{return String(JSON.parse(body).goodsId)===id;}catch{return false;}
 }
 function accept(data){
  if(!state.active)return;
  if(Date.now()>state.expires){state.finish({error:'Tempo esgotado ao observar o link.'});return;}
  if(String(data?.code)!=='0'){state.finish({error:'A SHEIN não confirmou a geração do link.'});return;}
  try{
   const raw=data?.info?.oneLink;
   if(typeof raw!=='string')throw Error();
   const u=new URL(raw);
   if(u.protocol!=='https:'||u.hostname!=='onelink.shein.com'||u.username||u.password||!u.pathname.split('/').filter(Boolean).length)throw Error();
   state.finish({link:u.href,goodsId:id});
  }catch{state.finish({error:'Resposta sem link comissionado válido.'});}
 }
 try{
  if(typeof nativeFetch==='function'){
   fetchWrapper=function(input,init){
    // Only inspect the body of the specific generation endpoint. Never retain headers.
    let match=null;
    try{
     const url=typeof input==='string'||input instanceof URL?String(input):input.url;
     const method=init?.method||input?.method||'GET';
     if(state.active&&endpoint(url,method)){
      if(typeof init?.body==='string')match=Promise.resolve(isProduct(init.body));
      else if(init?.body==null&&input instanceof Request)match=input.clone().text().then(isProduct,()=>false);
     }
    }catch{}
    const result=Reflect.apply(nativeFetch,this,arguments);
    if(match)Promise.resolve(result).then(async response=>{
     try{if(!state.active)return;
      // Clone promptly; leave original response and promise untouched for the site.
      const copy=response.clone();
      if(await match&&state.active)accept(await copy.json());
     }catch{}
    },()=>{});
    return result;
   };
   window.fetch=fetchWrapper;
  }
  if(proto&&typeof nativeOpen==='function'&&typeof nativeSend==='function'){
   openWrapper=function(method,url){
    if(state.active&&endpoint(url,method))requests.set(this,true);else requests.delete(this);
    return Reflect.apply(nativeOpen,this,arguments);
   };
   sendWrapper=function(body){
    if(state.active&&requests.has(this)&&typeof body==='string'&&isProduct(body)){
     this.addEventListener('load',()=>{try{if(state.active)accept(this.responseType==='json'?this.response:JSON.parse(this.responseText));}catch{}},{once:true});
    }
    return Reflect.apply(nativeSend,this,arguments);
   };
   proto.open=openWrapper;proto.send=sendWrapper;
  }
  if(!fetchWrapper&&!sendWrapper)throw Error('Nenhum mecanismo de observação disponível.');
  if(Date.now()>=notAfter){state.finish({error:'A tentativa expirou antes de iniciar.'});return state.result;}
  if(document.visibilityState!=='hidden'){state.finish({waiting:true});delete window[slot];return {waiting:true};}
  timer=setTimeout(()=>state.finish({error:'Tempo esgotado ao observar o link da página.'}),20000);
  button.click();
  return {started:true};
 }catch{
  state.finish({error:'Não foi possível observar a ação Ganhe.'});
  return state.result;
 }
}
function readNetworkShare(token,cancel=false){
 const slot='__saeNetworkShareV1',state=window[slot];
 if(!state||state.token!==token)return {error:'A observação foi perdida; recapture a página.'};
 if(state.active&&(cancel||Date.now()>state.expires))state.finish({error:'Tempo esgotado ao observar o link da página.'});
 if(state.active)return {pending:true};
 const result=state.result;delete window[slot];return result;
}
if(typeof module!=='undefined')module.exports={beginNetworkShare,readNetworkShare};

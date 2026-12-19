// Local filter profiles. No product or capture storage is modified.
const FilterProfiles=(()=>{
 const P=typeof module!=='undefined'?require('./prospect.js'):Prospect;
 const key='sae_filter_profiles_v1',lock='sae-filter-profiles',maxProfiles=100;
 const order=['commission','rate','extra','discount','priceAsc','priceDesc','original'];
 const fold=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLocaleLowerCase('pt-BR');
 function name(raw){const n=String(raw??'').trim();if(!n||!fold(n))throw new Error('Informe um nome para o perfil.');if(n.length>80)throw new Error('O nome deve ter até 80 caracteres.');return n;}
 function normalize(raw){
  if(!raw||typeof raw!=='object')throw new Error('Filtros inválidos.');
  const f={...P.defaults};
  for(const k of Object.keys(P.defaults))if(Object.hasOwn(raw,k))f[k]=raw[k];
  if(typeof f.query!=='string'||f.query.length>2000)throw new Error('A busca deve ter até 2.000 caracteres.');
  if(!order.includes(f.sort))throw new Error('Ordenação inválida.');
  for(const k of ['extraOnly','ignoreChosen','ignoreZero'])if(typeof f[k]!=='boolean')throw new Error('Opção de filtro inválida.');
  if(raw.hideSaved!==undefined&&typeof raw.hideSaved!=='boolean')throw new Error('Opção de ocultar produtos inválida.');
  P.filter([],f);
  return {...f,hideSaved:raw.hideSaved===true};
 }
 function validate(list){
  if(list===undefined)return [];
  if(!Array.isArray(list)||list.length>maxProfiles)throw new Error('Lista de perfis inválida.');
  const ids=new Set(),names=new Set();
  return list.map(p=>{
   if(!p||typeof p.id!=='string'||!p.id||ids.has(p.id))throw new Error('ID de perfil inválido ou repetido.');
   const label=name(p.name),k=fold(label);if(names.has(k))throw new Error('Nomes de perfil repetidos.');
   ids.add(p.id);names.add(k);
   return {id:p.id,name:label,filters:normalize(p.filters)};
  });
 }
 async function load(){return validate((await chrome.storage.local.get(key))[key]);}
 async function mutate(action){
  if(!navigator.locks)throw new Error('O navegador não oferece o bloqueio necessário para salvar os perfis.');
  return navigator.locks.request(lock,async()=>{
   const list=await load(),result=action(list);
   await chrome.storage.local.set({[key]:validate(result.list)});
   return result.profile;
  });
 }
 function unique(list,label,except){if(list.some(p=>p.id!==except&&fold(p.name)===fold(label)))throw new Error('Já existe um perfil com esse nome.');}
 async function create(label,filters){
  const n=name(label),f=normalize(filters);
  return mutate(list=>{if(list.length>=maxProfiles)throw new Error('Limite de 100 perfis atingido.');unique(list,n);const profile={id:crypto.randomUUID(),name:n,filters:f};return {list:[...list,profile],profile};});
 }
 function find(list,id){const p=list.find(p=>p.id===id);if(!p)throw new Error('Perfil não encontrado. Atualize a lista.');return p;}
 async function update(id,filters){
  const f=normalize(filters);
  return mutate(list=>{const profile={...find(list,id),filters:f};return {list:list.map(p=>p.id===id?profile:p),profile};});
 }
 async function rename(id,label){
  const n=name(label);
  return mutate(list=>{const old=find(list,id);unique(list,n,id);const profile={...old,name:n};return {list:list.map(p=>p.id===id?profile:p),profile};});
 }
 async function remove(id){return mutate(list=>{const profile=find(list,id);return {list:list.filter(p=>p.id!==id),profile};});}
 return {key,normalize,validate,load,create,update,rename,remove};
})();
if(typeof module!=='undefined')module.exports=FilterProfiles;

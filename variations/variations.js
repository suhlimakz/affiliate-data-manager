(()=>{
 const $=id=>document.getElementById(id);
 const money=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
 const percent=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1});
 const value=n=>Number.isFinite(n)?money.format(n):'—';
 const fields=['query','type','source','period'];
 const text=(id,s)=>{$(id).textContent=String(s);};
 const el=(tag,s)=>{const n=document.createElement(tag);if(s!==undefined)n.textContent=String(s);return n;};
 const pageSize=50;
 let items=[],rows=[],page=0,revision=0,ready=false;
 function renderPage(){
  const count=Math.ceil(rows.length/pageSize);page=Math.max(0,Math.min(page,count-1));
  $('rows').replaceChildren(...rows.slice(page*pageSize,(page+1)*pageSize).map(r=>{
   const row=el('tr'),date=el('td',new Date(r.at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}));
   date.append(el('small',r.source==='capture'?'Coleta SHEIN':'Edição manual'));
   const product=el('td',r.name||'Produto sem nome');product.append(el('small','ID '+r.id+(r.category?' · '+r.category:'')));
   const favorable=r.field==='price'?r.direction==='down':r.direction==='up';
   const change=el('td',(r.difference>0?'+':'−')+value(Math.abs(r.difference)));
   change.className=favorable?'variation-positive':'variation-negative';
   if(Number.isFinite(r.percent))change.append(el('small',(r.percent>0?'+':'')+percent.format(r.percent)+'%'));
   row.append(date,product,el('td',Variations.fields[r.field]),el('td',value(r.before)),el('td',value(r.after)),change,el('td',value(r.current)));
   return row;
  }));
  $('empty').hidden=!!rows.length;$('prev').disabled=page===0;$('next').disabled=page+1>=count;
  text('page',count?'Página '+(page+1)+' de '+count:'Nenhum registro');
 }
 function render(){
  if(!ready)return;
  rows=Variations.list(items,{...Object.fromEntries(fields.map(k=>[k,$(k).value])),latest:$('latest').checked});
  const s=Variations.summary(rows);text('count',s.count);text('products',s.products+' produtos distintos');text('priceDrops',s.priceDrops);text('commissionIncreases',s.commissionIncreases);
  page=0;renderPage();
 }
 async function refresh(){
  const current=++revision;
  try{
   const raw=(await chrome.storage.local.get('mm_products_v1')).mm_products_v1??[];
   if(current!==revision)return;
   if(!Array.isArray(raw)||raw.some(p=>!p||typeof p!=='object'))throw Error('Coleção local inválida.');
   items=raw;ready=true;render();$('content').hidden=false;text('feedback','');
  }catch(e){if(current!==revision)return;ready=false;$('content').hidden=true;text('feedback','Não foi possível carregar o histórico. '+(e?.message||''));}
 }
 for(const k of fields)$(k).addEventListener(k==='query'?'input':'change',render);
 $('latest').addEventListener('change',render);
 $('clear').addEventListener('click',()=>{for(const k of fields)$(k).value=k==='query'?'':'all';$('latest').checked=true;render();});
 $('prev').addEventListener('click',()=>{page--;renderPage();});
 $('next').addEventListener('click',()=>{page++;renderPage();});
 $('refresh').addEventListener('click',refresh);
 chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&Object.hasOwn(changes,'mm_products_v1'))refresh();});
 refresh();
})();

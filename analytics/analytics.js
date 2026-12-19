(() => {
  const $=id=>document.getElementById(id);
  const currency=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
  const decimal=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1});
  const money=n=>Number.isFinite(n)&&n>=0?currency.format(n):'—';
  const percent=n=>Number.isFinite(n)?decimal.format(n)+'%':'—';
  const text=(id,value)=>{$(id).textContent=String(value);};
  const el=(tag,value,cls)=>{const node=document.createElement(tag);if(value!==undefined)node.textContent=String(value);if(cls)node.className=cls;return node;};
  const fields=['query','category','link','publication','exportMode'];
  let snapshot=null,revision=0;
  function track(count,total,cls=''){
    const bar=el('div',undefined,'analytics-track'),fill=el('div',undefined,'analytics-fill '+cls);
    fill.style.width=(total?100*count/total:0)+'%';bar.setAttribute('aria-hidden','true');bar.append(fill);return bar;
  }
  function distribution(id,counts,labels,total){
    $(id).replaceChildren(...Object.entries(counts).map(([key,n])=>{
      const row=el('div',undefined,'analytics-bar-row');row.append(el('span',labels[key]),track(n,total,key),el('b',n));return row;
    }));
  }
  function render(){
    if(!snapshot)return;
    const filters=Object.fromEntries(fields.map(k=>[k,$(k).value]));
    const m=Analytics.calculate(snapshot,filters);
    text('scope',m.total+' de '+snapshot.items.length+' produtos da coleção local'+(m.total===0?' · Nenhum produto no recorte.':''));
    text('total',m.total);text('totalDetail',(m.total-m.linked)+' sem link');
    text('linked',m.linked);text('coverage',m.coverage===null?'Sem produtos':percent(m.coverage)+' da seleção');
    text('commission',money(m.commission.total));text('commissionDetail',m.commission.count+' de '+m.total+' com valor conhecido');
    text('extra',money(m.extra.total));text('extraDetail',m.extra.count+' de '+m.total+' com valor conhecido');
    text('rate',percent(m.rate.average));text('rateDetail',m.rate.count+' de '+m.total+' com preço e comissão válidos');
    distribution('statuses',m.statuses,SAE.statuses,m.total);
    distribution('exports',m.exports,{never:'Sem registro',exported:'Exportados sem atualização posterior',changed:'Atualizados após exportação'},m.total);
    $('categories').replaceChildren(...m.categories.map(c=>{
      const row=el('tr'),cell=el('td');cell.append(track(c.count,m.total),el('small',percent(100*c.count/m.total)));
      row.append(el('td',c.label),el('td',c.count),cell,el('td',money(c.commission.total)),el('td',c.commission.count+' de '+c.count));return row;
    }));
    $('categoriesEmpty').hidden=!!m.categories.length;
    $('ranking').replaceChildren(...m.ranking.map(p=>{
      const row=el('tr'),name=el('td',p.name||'Produto sem nome');name.append(el('small','ID '+p.id));
      row.append(name,el('td',p.categoryLabel),el('td',money(p.price)),el('td',money(p.commission)),el('td',percent(p.rate)),el('td',p.affiliate_url?'Com link':'Sem link'));return row;
    }));
    $('rankingEmpty').hidden=!!m.ranking.length;
  }
  async function refresh(){
    const current=++revision;
    try{
      const next=Analytics.fromStorage(await chrome.storage.local.get(Analytics.keys));
      if(current!==revision)return;
      snapshot=next;
      const previous=$('category').value;
      const options=[['all','Todas'],['none','Sem categoria'],...snapshot.categories.map(c=>['cat:'+SAE.fold(c),c])];
      $('category').replaceChildren(...options.map(([v,label])=>{const o=el('option',label);o.value=v;return o;}));
      $('category').value=options.some(([v])=>v===previous)?previous:'all';
      render();$('content').hidden=false;text('feedback','');
    }catch(e){
      if(current!==revision)return;
      snapshot=null;$('content').hidden=true;text('feedback','Não foi possível carregar os dados locais. Tente atualizar. '+(e?.message||''));
    }
  }
  for(const k of fields)$(k).addEventListener(k==='query'?'input':'change',render);
  $('clear').addEventListener('click',()=>{for(const k of fields)$(k).value=k==='query'?'':'all';render();});
  $('refresh').addEventListener('click',refresh);
  chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&Analytics.keys.some(k=>Object.hasOwn(changes,k)))refresh();});
  refresh();
})();

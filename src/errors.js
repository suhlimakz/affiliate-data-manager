// Tradução apenas para apresentação. O erro técnico original permanece no lote.
const BatchErrors=(()=>{
 const rules=[
  [/tempo esgotado ao observar|nenhuma resposta correspondente|observação foi perdida|não foi possível observar|não confirmou a geração|resposta sem link comissionado/i,
   'A captura em segundo plano não conseguiu identificar o link correspondente ao produto.',
   'Confira se o produto permanece carregado, deixe a aba SHEIN em segundo plano e tente novamente. Se persistir, selecione Área de transferência no garimpo e repita as falhas.'],
  [/document is not focused|document.*not focused|lost focus/i,
   'A aba da SHEIN perdeu o foco durante a captura.',
   'Mantenha a aba da SHEIN e o navegador ativos durante o processamento e tente novamente.'],
  [/notallowederror|permission denied|read permission denied|clipboard.*denied|not allowed|acesso.*negado/i,
   'O navegador não permitiu acessar a área de transferência.',
   'Confira as permissões da extensão e mantenha a aba ativa antes de tentar novamente.'],
  [/no tab with id|tab.*closed|tab not found/i,
   'A aba original da pesquisa foi fechada ou não está disponível.',
   'Abra novamente a pesquisa de afiliados, recapture o produto e tente novamente.'],
  [/aba de origem indisponível|página inválida|capture novamente na pesquisa/i,
   'A página original da pesquisa está indisponível.',
   'Abra a pesquisa de afiliados, recapture os produtos e tente novamente.'],
  [/produto ou botão ganhe não encontrado/i,
   'O produto não está carregado na página da SHEIN ou o botão Ganhe está indisponível.',
   'Localize o produto na pesquisa, aguarde o carregamento e recapture antes de tentar novamente.'],
  [/link duplicado|link já.*outro produto/i,
   'Este link já está associado a outro produto.',
   'Confira o produto e o link antes de tentar novamente.'],
  [/ganhe não retornou um novo texto correspondente|tempo de espera excedido|timeout/i,
   'Não foi recebido um novo link correspondente ao produto dentro do tempo esperado.',
   'Confira se o botão Ganhe está disponível e mantenha a página ativa durante a tentativa.'],
  [/exatamente um link|link shein inválido|link não obtido|link não identificado/i,
   'Não foi identificado um único link comissionado válido no conteúdo recebido.',
   'Confira o conteúdo retornado pelo botão Ganhe e tente novamente.'],
  [/falha ao ler a área de transferência|clipboard|readtext/i,
   'Não foi possível ler a área de transferência.',
   'Confira as permissões da extensão, mantenha a página ativa e tente novamente.']
 ];
 function describe(error){
  const technical=String(error||'Sem mensagem técnica registrada.');
  const rule=rules.find(([pattern])=>pattern.test(technical));
  const [,message,help]=rule||[null,'Não foi possível obter o link comissionado.','Confira a página da SHEIN e tente novamente. Se a falha persistir, consulte os detalhes técnicos.'];
  return {message,help,technical};
 }
 function shortName(name,max=90){
  const text=String(name||'Produto sem nome').trim();
  const chars=Array.from(text);
  if(chars.length<=max)return text;
  const clipped=chars.slice(0,max-1).join('');
  const boundary=clipped.lastIndexOf(' ');
  return (boundary>=Math.floor(max*.6)?clipped.slice(0,boundary):clipped).trimEnd()+'…';
 }
 return {describe,shortName};
})();
if(typeof module!=='undefined')module.exports=BatchErrors;

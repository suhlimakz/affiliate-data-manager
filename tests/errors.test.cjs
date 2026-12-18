const assert=require('node:assert/strict');
const E=require('../src/errors.js');
const original="Falha ao ler a área de transferência: Failed to execute 'readText' on 'Clipboard': Document is not focused.";
const result=E.describe(original);
assert.equal(result.message,'A aba da SHEIN perdeu o foco durante a captura.');
assert.equal(result.technical,original);
assert.match(result.help,/tente novamente/);
const cases=[
 ['NotAllowedError: Permission denied',/não permitiu/],
 ['No tab with id: 42',/aba original/],
 ['Aba de origem indisponível.',/página original/],
 ['Capture novamente na pesquisa SHEIN.',/página original/],
 ['Página inválida.',/página original/],
 ['Produto ou botão Ganhe não encontrado; recapture a página.',/não está carregado/],
 ['Link duplicado.',/outro produto/],
 ['Ganhe não retornou um novo texto correspondente ao produto.',/tempo esperado/],
 ['Cole um texto com exatamente um link onelink.shein.com.',/um único link/],
 ['Link não obtido.',/um único link/],
 ['Falha ao ler a área de transferência: erro.',/ler a área de transferência/],
 ['Falha desconhecida',/Não foi possível obter/]
];
for(const [input,pattern] of cases){const r=E.describe(input);assert.match(r.message,pattern);assert.equal(r.technical,input);assert.ok(r.help);}
const name='1 Peça Protetor Auricular Anti-Ruído para Animais de Estimação, Universal para Todas as Raças de Cães, Adequado para Poodles, Golden Retrievers, Chow Chows e Mais; Acalma o Estresse e a Ansiedade do Animal de Estimação, Protege as Orelhas Durante Trovões, Fogos de Artifício, Natação e Passeios, Secagem Rápida e Respirável, Elástico Ajustável';
assert.ok(E.shortName(name).endsWith('…'));assert.ok(Array.from(E.shortName(name)).length<=90);assert.equal(E.shortName('Body preto'),'Body preto');
console.log('OK: erros amigáveis, detalhes técnicos e nomes longos.');

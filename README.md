# SHEIN Affiliate Exporter — v1.11.0

Extensão experimental (Chrome Manifest V3), sem servidor, para organizar produtos do painel de afiliados SHEIN. Não é uma extensão oficial da SHEIN.

## Instalação no Windows / Chrome

1. Extraia o ZIP em uma pasta permanente (não instale dentro do ZIP).
2. Abra `chrome://extensions` no Chrome.
3. Ative **Modo do desenvolvedor**.
4. Clique em **Carregar sem compactação** e selecione a pasta `shein-affiliate-exporter`, que contém o arquivo `manifest.json`.
5. Fixe a extensão pelo menu de extensões (ícone de quebra-cabeça).

## Fluxo de teste

1. Entre normalmente na sua conta em https://m.shein.com/br/affiliate.
2. Abra https://m.shein.com/br/affiliate/items e escolha **Minhas escolhas**.
3. Abra a extensão e clique em **Coletar produtos da página**. O filtro Somente produtos marcados vem ativo; desmarque para coletar produtos da pesquisa.
4. Role a página manualmente e repita a coleta quando for necessário. Ela só lê os cards que o site carregou no HTML naquele momento e acumula os IDs sem duplicar.
5. Abra **Gerenciar produtos** para conferir os dados.
6. Na SHEIN, clique em **Ganhe** no produto desejado; volte para o gerenciador e clique em **Editar produto** no produto correspondente. Cole o texto inteiro (Ctrl+V), confira o produto e salve.
7. Marque os produtos que deseja exportar e clique em **Exportar selecionados**. O CSV usa UTF-8 com BOM e ponto e vírgula, com valores de preço em formato numérico decimal com ponto.

## Atualização de uma versão anterior

1. Exporte um CSV de backup na versão atual, com todas as colunas no formato padrão.
2. Extraia o novo ZIP em uma pasta temporária. Copie **o conteúdo** da pasta interna `shein-affiliate-exporter` para a pasta original que já está carregada no Chrome. Aceite substituir os arquivos existentes.
3. Em `chrome://extensions`, clique em **Recarregar** no cartão da extensão. Confira a versão 1.11.0.
4. Não desinstale nem renomeie a pasta física da instalação existente: mantenha o mesmo caminho para preservar a identidade e os dados locais. O nome exibido no Chrome será atualizado. As chaves internas de armazenamento anteriores são mantidas por compatibilidade. Para novas instalações, use a pasta shein-affiliate-exporter.

## Garimpo

1. Pesquise no painel de afiliados SHEIN. Abra a extensão e clique em **Capturar para garimpo**.
2. Configure a **Meta por pesquisa** no popup. Marque **Continuar na pesquisa** para evitar abrir o garimpo a cada captura. Role manualmente e repita a captura: os IDs são acumulados até a meta da pesquisa atual. Uma nova busca identificada pelo endereço ou campo de pesquisa inicia outra contagem, mesmo se a meta anterior foi atingida. Se a SHEIN trocar os resultados sem expor a busca, clique em **Capturar nova pesquisa**. No garimpo, a prévia mostra **Pesquisa atual** por padrão; selecione **Todas as capturas** para acessar os itens anteriores. Os IDs anteriores permanecem disponíveis para retentativas; a coleção principal não muda. O limite global é de 10.000 IDs capturados ou a cota de armazenamento do Chrome.
3. Defina filtros por nome/ID, preço, comissão em R$, percentual estimado, desconto e comissão extra. Por padrão são exibidos até 50 produtos não escolhidos com comissão positiva, ordenados por maior comissão.
4. Clique em **Aplicar filtros**, marque os itens ou use **Selecionar exibidos**, depois **Salvar selecionados**. Isso tenta obter o link pelo botão Ganhe na aba de origem e grava os produtos com link na coleção local. Mantenha a pesquisa aberta e os cards carregados. Falhas são informadas e podem ser repetidas.
5. Acompanhe o progresso por produto no garimpo ou no popup da extensão. **Interromper** encerra após o produto em curso, conservando os links já salvos; o último lote permanece no armazenamento local. **Tentar novamente falhas e pendentes** processa somente os itens não concluídos do último lote. Recapture os cards ausentes antes de repetir; o botão Ganhe continua dependendo de o card estar no HTML da aba original. Escolha o modo de captura antes de salvar. O ícone indica a quantidade pendente (verde enquanto processa, âmbar enquanto aguarda a aba apropriada). A extensão não troca automaticamente de aba. Veja as opções abaixo.
6. O produto é identificado como já cadastrado ou com link na tabela. **Ocultar produtos já com link** remove os produtos concluídos da prévia.
7. Em **Meus produtos locais**, você pode cadastrar os links e exportar o CSV como antes.
8. **Limpar garimpo** limpa somente a área de prévia. Não apaga a coleção local.
9. O percentual é estimado: comissão anunciada dividida pelo preço, sem comissão extra. Produtos sem valores conhecidos são excluídos dos filtros ativos; para incluir comissões desconhecidas, desligue o filtro correspondente.

### Perfis de filtros (v1.7.0)

- No garimpo, configure os filtros desejados e clique em **Salvar novo perfil**. Dê um nome como "Comissão alta" ou "Até R$ 80".
- O perfil guarda os valores do formulário: busca local por nome/ID, quantidade, limites de preço, comissão, percentual estimado, desconto, ordenação e todas as opções de inclusão/ocultação. Ele é salvo localmente (até 100 perfis).
- Em outra pesquisa, escolha o perfil na lista **Perfis salvos** e clique em **Aplicar perfil**. Os critérios são preenchidos e aplicados imediatamente; a seleção anterior é limpa para não salvar produtos ocultos.
- **Atualizar** substitui os critérios do perfil selecionado pelos valores atuais do formulário, após confirmação; **Renomear** altera só o nome; **Excluir** remove apenas o perfil, sem alterar a captura ou os filtros atuais.
- **Restaurar padrões** limpa os filtros e não exclui os perfis. Não há aplicação automática ao iniciar o garimpo. Os perfis não armazenam a pesquisa/aba de origem, escopo de capturas (atual/todas), seleção de produtos, meta de captura ou modo de processamento de links.
- Nomes equivalentes (ignorando caixa e acentuação) não são duplicados. A gravação tem bloqueio próprio, sem interferir no lote de links.

### Modos de captura

- **Segundo plano (experimental)**: o lote é executado pelo service worker, não pela tela do garimpo. A aba SHEIN de origem precisa permanecer aberta, com os produtos carregados, em uma aba inativa. Após iniciar, pode fechar o garimpo e acompanhar pelo ícone. Ao voltar à aba SHEIN de origem, o lote aguarda que ela fique oculta novamente. Não precisa manter DevTools aberto.
- O modo experimental observa temporariamente a resposta da ação Ganhe no próprio contexto da página, sem reproduzir a requisição. Só aceita o link associado ao ID do produto selecionado. Não acessa o clipboard nem armazena dados de autenticação. Se a página não disponibilizar a resposta dessa forma, o item falha; não há repetição automática do clique.
- **Área de transferência**: método anterior preservado, com garimpo aberto e SHEIN em foco. Se navegar para outra aba, ele pausa. Use **Voltar à aba SHEIN** ou retorne manualmente. É possível alternar o modo antes de repetir falhas e pendentes.
- No modo segundo plano, o link limpo é salvo; a resposta não contém o texto promocional completo, então essa coluna pode ficar vazia quando não existe texto anterior. A própria SHEIN ainda pode tentar copiar o texto ao receber a resposta. Evite usar a área de transferência até confirmar como ela se comporta em segundo plano.
- O progresso é persistido; se o navegador encerrar ou interromper o service worker, os itens já salvos são preservados e os pendentes podem ser repetidos manualmente. O lote não reinicia sozinho após uma interrupção inesperada.

A extensão mantém clipboardRead para o modo alternativo e acesso a m.shein.com para o salvamento; mantém a mesma chave de armazenamento da coleção principal. Nenhuma configuração de conta ou favorito da SHEIN é modificada.

## Organização de produtos (v1.4.0)

- Em **Gerenciar produtos**, crie categorias personalizadas pelo botão **Nova categoria**, ou selecione **Criar nova categoria** na lista ao editar um produto. As categorias existentes aparecem na lista de seleção. Categorias ficam disponíveis mesmo sem produtos associados.
- Em **Editar produto**, altere nome, preço, desconto, comissão, comissão extra, categoria, tags separadas por vírgula, status de publicação e texto/link de divulgação. Valores vazios permanecem desconhecidos e os dados são locais.
- Os status são **Pendente**, **Publicado** e **Arquivado**. Pendente é o padrão para registros antigos ou novos e é independente da existência de link. Publicado/Arquivado são classificações manuais, sem publicar conteúdo externamente.
- Combine filtros por categoria, status e link e a busca por nome, ID, categoria ou tag. Use **Limpar filtros** para restaurar a busca, os filtros e a ordenação padrão. A seleção é limitada aos resultados visíveis; exporte ou exclua os itens selecionados.
- A última atualização registra uma edição ou nova coleta na coleção local (registros anteriores usam a data da coleta, quando disponível). Uma nova coleta pode atualizar nome e valores comerciais, preservando categoria, tags, status e link já registrado.
- O CSV preserva as colunas existentes na mesma ordem e acrescenta `tags`, `status` (pending/published/archived) e `updated_at` (ISO 8601). Esse formato completo continua sendo o padrão.

## Edição em massa e gerenciamento de categorias (v1.6.0)

1. Abra **Gerenciar produtos**. Use os filtros e marque os produtos que deseja alterar (ou o checkbox do cabeçalho para selecionar todos os resultados visíveis).
2. Clique em **Editar selecionados**. O contador informa quantos produtos serão afetados.
3. Escolha as alterações: manter, remover, atribuir ou criar categoria; adicionar/remover tags separadas por vírgulas; alterar o status de publicação. Campos não preenchidos e opções **Manter atual** não modificam seus dados.
4. Clique em **Aplicar alterações**. O gerenciador informa quantos produtos foram efetivamente atualizados. Nome, preço, comissão, imagem, links e texto promocional são preservados. Tags já existentes não são duplicadas; a mesma tag não pode ser adicionada e removida na mesma operação.
5. Em **Gerenciar categorias**, selecione uma categoria, consulte a quantidade de produtos associados e renomeie ou exclua. Renomear atualiza todos os produtos associados, inclusive fora do filtro atual. Excluir exige confirmação e deixa os produtos sem categoria, sem apagar nenhum deles. Nomes equivalentes (ignorando caixa e acentuação) não podem gerar duplicações.

A edição usa a seleção registrada ao abrir a janela e os dados mais recentes no momento de salvar, sob o bloqueio de processamento já utilizado pela extensão. As operações só atualizam a data de modificação dos produtos que mudaram. Caso um produto da seleção seja excluído em outra aba, a operação é interrompida para evitar alterações parciais inesperadas.

A integração com o Google foi adiada. Esta versão não inclui Apps Script, OAuth, Google Picker, credenciais nem novas permissões. Se instalou uma versão de diagnóstico, substitua os arquivos da instalação com esta versão mantendo o caminho original; remova os arquivos exclusivos dos diagnósticos não utilizados (pasta `google` ou `google-sheets`, arquivos `src/sheets.js` e `dashboard/sheets-settings.js`, se existirem). Não é necessário desinstalar a extensão.

## Exportação CSV personalizada (v1.5.0)

1. Em **Gerenciar produtos**, clique em **Configurar CSV**.
2. Marque as colunas que deseja exportar. Use as setas para definir a ordem e personalize os nomes dos cabeçalhos. O campo original aparece abaixo do nome.
3. Se necessário, altere o separador (ponto e vírgula, vírgula ou tabulação), o separador decimal dos valores numéricos, a inclusão do cabeçalho e do BOM UTF-8.
4. Confira a prévia em tabela de até dois produtos selecionados (ou visíveis quando não há seleção) e clique em **Salvar configuração**. A configuração é persistida localmente e não altera os produtos.
5. Selecione os produtos e clique em **Exportar selecionados**. A exportação utiliza a última configuração salva.
6. **Restaurar padrão** recupera todas as 18 colunas, ordem e cabeçalhos originais, ponto e vírgula, decimal com ponto, cabeçalho e BOM. Salve para aplicar. **Cancelar** descarta alterações não salvas.

A coluna de link comissionado continua contendo somente a URL, independentemente do cabeçalho definido. A personalização não altera a captura, a coleção ou a classificação dos produtos. Para backup completo, restaure o padrão antes de exportar. Nenhuma integração com Google Sheets foi adicionada.

## Histórico e controle de exportações (v1.8.0)

- Acesse **Gerenciar produtos** e exporte os selecionados como antes. Cada download solicitado pela extensão é registrado com data/hora, nome sugerido do arquivo, IDs dos produtos e quantidade de colunas. O nome sugerido agora inclui o horário UTC para facilitar a identificação de arquivos do mesmo dia.
- A coluna **Última exportação** mostra a data e o número de exportações registradas, ou sinaliza um produto atualizado após a última exportação (compara as datas de atualização e exportação; não compara o conteúdo dos CSVs).
- O filtro **Exportação CSV** permite listar todos, sem exportação registrada, já exportados e atualizados após exportação. É combinável com os filtros anteriores e restaurado por **Limpar filtros**.
- A tentativa de reexportar produtos já registrados exige confirmação. Isso não impede reexportações intencionais, incluindo produtos atualizados.
- **Histórico CSV** exibe os últimos 100 registros e os IDs de cada lote. A contagem e última data por ID são mantidas mesmo quando registros antigos saem da lista. O histórico guarda metadados, não cópias dos CSVs.
- **Limpar histórico e marcações** exige confirmação, elimina todos os registros locais e não altera arquivos baixados, produtos ou status de publicação.
- Exportações anteriores à v1.8.0 não são conhecidas. A extensão não confirma a gravação no disco: se cancelar o download na interface do navegador, o registro pode permanecer. Se a gravação do histórico falhar depois do download solicitado, será mostrado um aviso. A exportação não implica publicação ou sincronização com o Google.

## Backup e restauração (v1.9.0)

1. Abra **Gerenciar produtos > Gerenciar backup** e clique em **Baixar backup JSON**. O arquivo contém a coleção permanente (inclusive links comissionados e texto promocional), categorias, tags, status, configuração CSV, perfis de filtros, histórico de exportação e preferências de meta/continuação da captura.
2. Escolha um arquivo JSON gerado pela extensão. A prévia é lida localmente e não altera os dados. Arquivos incompatíveis, registros inválidos, IDs repetidos e arquivos acima de 12 MiB são recusados.
3. Escolha **Mesclar** (padrão): mantém produtos atuais quando o ID coincide; combina categorias e perfis sem duplicar nomes/IDs, mantém preferências locais já configuradas e importa as ausentes. Combina registros de exportação distintos. Para contagens antigas não detalhadas, conserva a maior contagem conhecida ou a quantidade de registros distintos conhecidos, o que for maior, sem somar contagens possivelmente sobrepostas.
4. Ou escolha **Substituir**: substitui exclusivamente os dados permanentes incluídos no arquivo; registros atuais ausentes serão removidos. **Somente configurações** restaura CSV, perfis e preferências de captura do backup, substituindo as preferências atuais, e combina categorias atuais e importadas sem duplicar. Não grava nem altera produtos ou histórico de exportações.
5. A prévia do resultado é calculada automaticamente ao selecionar o arquivo ou alterar o modo. Em **Mesclar** ou **Somente configurações**, clique em **Restaurar dados/configurações** e confirme; o backup de segurança é opcional. Em **Substituir**, clique primeiro em **Baixar backup de segurança**, confirme que ele foi realmente salvo no computador, marque a caixa e restaure. Se os dados mudarem após a prévia ou houver operação protegida em andamento, use **Atualizar prévia** e tente novamente. No modo Substituir, um novo backup de segurança será necessário.
6. Depois, volte ao gerenciador. Os dados permanentes são gravados juntos em uma operação de armazenamento local. A capacidade de armazenamento do navegador continua aplicável.

O backup não é criptografado: guarde-o em local seguro. Ele não inclui arquivos CSV já baixados, credenciais, cookies, IDs de abas, histórico temporário de capturas do garimpo ou estado dos lotes. Esses dados temporários não são modificados pela restauração, e não se deve retomar lotes antigos sem conferir os produtos. A extensão solicita o download, mas não consegue confirmar a gravação em disco. Não há envio externo nem novas permissões.

## Dashboard da coleção (v1.10.0)

- Abra **Dashboard** pelo popup ou pela tela **Gerenciar produtos**. Os indicadores usam somente a coleção local, não capturas temporárias do garimpo.
- Combine busca, categoria, link, status de publicação e histórico de exportação; **Limpar filtros** volta à visão de toda a coleção.
- Confira quantidade de produtos e links, soma das comissões base anunciadas e extras separadamente (uma venda hipotética por item com valor conhecido), e média simples das taxas de comissão base sobre preço. Campos ausentes não são zeros; os cartões mostram a quantidade de valores conhecidos.
- Veja a distribuição de status e exportações, agrupamento por categoria e os dez produtos com maior comissão base conhecida. Os números refletem o recorte selecionado, inclusive os produtos arquivados quando não há filtro de publicação.
- Os dados se atualizam quando a coleção, categorias ou histórico mudam. O dashboard não altera registros, não captura novas informações da SHEIN e não informa vendas, cliques ou ganhos realizados. Não há novas permissões nem integração Google.

## Histórico de variações (v1.11.0)

1. Abra o painel de afiliados SHEIN e carregue os produtos desejados. No popup, clique em **Atualizar produtos cadastrados**. Sem depender do filtro de favoritos, compara os IDs visíveis com a coleção local e atualiza apenas preço, comissão base e comissão extra conhecidos, sem inserir itens, gerar links ou alterar categorias/status.
2. Abra **Histórico de variações** pelo popup ou gerenciador. Consulte quedas/aumentos, valores anterior, novo e salvo atual, diferença absoluta e percentual (quando a referência é positiva).
3. Use busca, tipo, origem e período. Por padrão, mostra apenas a última alteração de cada campo por produto, antes de aplicar os filtros; desmarque para consultar todos os registros disponíveis. As contagens refletem os registros filtrados, não vendas.
4. Coleta tradicional e edição manual também registram alterações comparáveis, com origem indicada. Uma primeira coleta ou a passagem de valor desconhecido para conhecido não gera variação. Uma coleta com campo desconhecido não substitui o último valor conhecido; observações mais antigas que a última coleta registrada não atualizam os três valores monitorados. A atualização dedicada não altera produtos sem mudança de valor.
5. São conservados até 30 eventos por produto. Produtos excluídos perdem seu histórico. O backup JSON inclui esse campo; na mesclagem, mantém valores locais e combina eventos distintos até o limite. Backups anteriores são aceitos; versões antigas da extensão podem descartar o novo campo ao importar. O CSV mantém as colunas anteriores.

Não há monitoramento automático de preços, acesso a vendas ou alerta externo. Valores indicados são os últimos coletados ou editados; podem estar desatualizados ou depender de condições comerciais. Para confirmar uma oferta, consulte a SHEIN.

## Dados

ID interno observado no atributo beatingHeart, nome, preço, desconto, comissão anunciada, extra, quantidade de avaliações (texto), imagem, estado do coração, origem e data da coleta. Link e texto promocional são incluídos quando obtidos pelo botão Ganhe ou fornecidos manualmente; categoria opcional.

A coluna `affiliate_url` contém somente a URL comissionada; `promotional_text` preserva o texto original. Registros antigos são normalizados ao carregar a coleção. Campos desconhecidos ficam vazios. Comissões são estimativas anunciadas, não garantia de pagamento. Preços podem mudar. O CSV é um formato intermediário, ainda não adaptado à planilha do Universo Heels Dance.

## Segurança e limitações

- Usa permissões activeTab, scripting e storage. Não solicita cookies ou senhas. A v1.11.0 não acrescenta novas permissões. A leitura da área de transferência ocorre apenas no modo alternativo durante o salvamento solicitado.
- Não faz login, não rola automaticamente, não clica em corações; aciona Ganhe durante o salvamento solicitado, não contorna controles de acesso.
- Os dados ficam no armazenamento local da extensão; desinstalar a extensão pode apagá-los. Exporte backups.
- O link deve ser conferido com o produto escolhido; o formato onelink não permite validar o destino apenas pelo texto.
- A extração foi baseada nos exemplos HTML enviados e testada com objetos que simulam o DOM; ainda precisa de teste no painel autenticado real.
- Confirme as regras específicas do programa de afiliados antes de usar a coleta ou ativar qualquer automação de ações. A permissão de coleta automatizada não foi confirmada.

## Testes

`node tests/test.cjs` (requer apenas Node.js). O teste usa objetos que simulam os seletores do DOM baseados nas amostras recebidas e não acessa a conta SHEIN. Não substitui um teste em navegador real.

Testes de variações: `node tests/variations.test.cjs`, `node tests/variations-ui.test.cjs` e `node tests/refresh-values-popup.test.cjs`.

Testes do dashboard: `node tests/analytics.test.cjs` e `node tests/analytics-ui.test.cjs`.

Testes de backup: `node tests/backup.test.cjs` e `node tests/backup-ui.test.cjs`.

Testes do histórico: `node tests/export-history.test.cjs` e `node tests/dashboard-export-history.test.cjs`.

Testes de perfis: `node tests/filter-profiles.test.cjs` e `node tests/filter-profiles-ui.test.cjs`.

Testes de edição em massa: `node tests/bulk-edit.test.cjs` e `node tests/dashboard-bulk.test.cjs`.

Testes adicionais: `node tests/prospect.test.cjs`, `node tests/link-clean.test.cjs`, `node tests/batch.test.cjs`, `node tests/errors.test.cjs`, `node tests/organization.test.cjs`, `node tests/dashboard-categories.test.cjs`, `node tests/csv-settings.test.cjs`, `node tests/dashboard-csv.test.cjs`, `node tests/batch-focus.test.cjs`, `node tests/badge.test.cjs`, `node tests/network-share.test.cjs`, `node tests/background-batch.test.cjs` e `node tests/search-capture.test.cjs`. O acompanhamento de lote usa Web Locks para evitar processamentos simultâneos no Chrome. As falhas de captura apresentam motivo e orientação em português; o nome completo e a mensagem original ficam em Detalhes técnicos. A rolagem continua manual e a nova versão deve ser validada no navegador antes da publicação.

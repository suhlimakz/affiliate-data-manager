# SHEIN Affiliate Exporter — v1.4.0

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

1. Exporte um CSV de backup na versão atual.
2. Extraia o novo ZIP em uma pasta temporária. Copie **o conteúdo** da pasta interna `shein-affiliate-exporter` para a pasta original que já está carregada no Chrome. Aceite substituir os arquivos existentes.
3. Em `chrome://extensions`, clique em **Recarregar** no cartão da extensão. Confira a versão 1.4.0.
4. Não desinstale nem renomeie a pasta física da instalação existente: mantenha o mesmo caminho para preservar a identidade e os dados locais. O nome exibido no Chrome será atualizado. As chaves internas de armazenamento anteriores são mantidas por compatibilidade. Para novas instalações, use a pasta shein-affiliate-exporter.

## Garimpo

1. Pesquise no painel de afiliados SHEIN. Abra a extensão e clique em **Capturar para garimpo**.
2. Configure a **Meta de produtos acumulados** no popup. Marque **Continuar na pesquisa** para evitar abrir o garimpo a cada captura. Role manualmente e repita a captura: os IDs são acumulados até a meta e os já capturados podem ser atualizados. A meta se aplica à coleção de garimpo, não à coleção principal; se já houver mais que a meta, os anteriores não são apagados. Abra o garimpo quando terminar.
3. Defina filtros por nome/ID, preço, comissão em R$, percentual estimado, desconto e comissão extra. Por padrão são exibidos até 50 produtos não escolhidos com comissão positiva, ordenados por maior comissão.
4. Clique em **Aplicar filtros**, marque os itens ou use **Selecionar exibidos**, depois **Salvar selecionados**. Isso tenta obter o link pelo botão Ganhe na aba de origem e grava os produtos com link na coleção local. Mantenha a pesquisa aberta e os cards carregados. Falhas são informadas e podem ser repetidas.
5. Acompanhe o progresso por produto no garimpo ou no popup da extensão. **Interromper** encerra após o produto em curso, conservando os links já salvos; o último lote permanece no armazenamento local. **Tentar novamente falhas e pendentes** processa somente os itens não concluídos do último lote. Recapture os cards ausentes antes de repetir; o botão Ganhe continua dependendo de o card estar no HTML da aba original. Evite trocar de aba ou usar a área de transferência durante a obtenção do link.
6. O produto é identificado como já cadastrado ou com link na tabela. **Ocultar produtos já com link** remove os produtos concluídos da prévia.
7. Em **Meus produtos locais**, você pode cadastrar os links e exportar o CSV como antes.
8. **Limpar garimpo** limpa somente a área de prévia. Não apaga a coleção local.
9. O percentual é estimado: comissão anunciada dividida pelo preço, sem comissão extra. Produtos sem valores conhecidos são excluídos dos filtros ativos; para incluir comissões desconhecidas, desligue o filtro correspondente.

A extensão solicita clipboardRead e acesso a m.shein.com para obter links durante o salvamento; mantém a mesma chave de armazenamento da coleção principal. Nenhuma configuração de conta ou favorito da SHEIN é modificada.

## Organização de produtos (v1.4.0)

- Em **Gerenciar produtos**, crie categorias personalizadas pelo botão **Nova categoria**, ou selecione **Criar nova categoria** na lista ao editar um produto. As categorias existentes aparecem na lista de seleção. Categorias ficam disponíveis mesmo sem produtos associados.
- Em **Editar produto**, altere nome, preço, desconto, comissão, comissão extra, categoria, tags separadas por vírgula, status de publicação e texto/link de divulgação. Valores vazios permanecem desconhecidos e os dados são locais.
- Os status são **Pendente**, **Publicado** e **Arquivado**. Pendente é o padrão para registros antigos ou novos e é independente da existência de link. Publicado/Arquivado são classificações manuais, sem publicar conteúdo externamente.
- Combine filtros por categoria, status e link e a busca por nome, ID, categoria ou tag. Use **Limpar filtros** para restaurar a busca, os filtros e a ordenação padrão. A seleção é limitada aos resultados visíveis; exporte ou exclua os itens selecionados.
- A última atualização registra uma edição ou nova coleta na coleção local (registros anteriores usam a data da coleta, quando disponível). Uma nova coleta pode atualizar nome e valores comerciais, preservando categoria, tags, status e link já registrado.
- O CSV preserva as colunas existentes na mesma ordem e acrescenta `tags`, `status` (pending/published/archived) e `updated_at` (ISO 8601). O formato de exportação continua fixo; não há configuração personalizada de colunas nesta versão.

## Dados

ID interno observado no atributo beatingHeart, nome, preço, desconto, comissão anunciada, extra, quantidade de avaliações (texto), imagem, estado do coração, origem e data da coleta. Link e texto promocional são incluídos quando obtidos pelo botão Ganhe ou fornecidos manualmente; categoria opcional.

A coluna `affiliate_url` contém somente a URL comissionada; `promotional_text` preserva o texto original. Registros antigos são normalizados ao carregar a coleção. Campos desconhecidos ficam vazios. Comissões são estimativas anunciadas, não garantia de pagamento. Preços podem mudar. O CSV é um formato intermediário, ainda não adaptado à planilha do Universo Heels Dance.

## Segurança e limitações

- Usa permissões activeTab, scripting e storage. Não solicita cookies ou senhas. A v1.4.0 não acrescenta novas permissões. A leitura da área de transferência ocorre durante o salvamento solicitado.
- Não faz login, não rola automaticamente, não clica em corações; aciona Ganhe durante o salvamento solicitado, não contorna controles de acesso.
- Os dados ficam no armazenamento local da extensão; desinstalar a extensão pode apagá-los. Exporte backups.
- O link deve ser conferido com o produto escolhido; o formato onelink não permite validar o destino apenas pelo texto.
- A extração foi baseada nos exemplos HTML enviados e testada com objetos que simulam o DOM; ainda precisa de teste no painel autenticado real.
- Confirme as regras específicas do programa de afiliados antes de usar a coleta ou ativar qualquer automação de ações. A permissão de coleta automatizada não foi confirmada.

## Testes

`node tests/test.cjs` (requer apenas Node.js). O teste usa objetos que simulam os seletores do DOM baseados nas amostras recebidas e não acessa a conta SHEIN. Não substitui um teste em navegador real.

Testes adicionais: `node tests/prospect.test.cjs`, `node tests/link-clean.test.cjs`, `node tests/batch.test.cjs`, `node tests/errors.test.cjs`, `node tests/organization.test.cjs` e `node tests/dashboard-categories.test.cjs`. O acompanhamento de lote usa Web Locks para evitar processamentos simultâneos no Chrome. As falhas de captura apresentam motivo e orientação em português; o nome completo e a mensagem original ficam em Detalhes técnicos. A rolagem continua manual e a nova versão deve ser validada no navegador antes da publicação.

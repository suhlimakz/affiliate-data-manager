# Affiliate Data Manager
[![Continuous Integration](https://github.com/suhlimakz/affiliate-data-manager/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/suhlimakz/affiliate-data-manager/actions/workflows/ci.yml)
[![Latest Release](https://img.shields.io/github/v/release/suhlimakz/affiliate-data-manager)](https://github.com/suhlimakz/affiliate-data-manager/releases/latest)

[English](README.md) · [Português (Brasil)](README.pt-BR.md)

<img src="icons/icon-128.png" alt="Ícone do Affiliate Data Manager" width="88">

Extensão local para navegadores Chromium voltada à extração, organização, análise e exportação de dados de produtos de afiliados. A implementação atual oferece suporte ao painel brasileiro de afiliados da SHEIN.

**Projeto independente e experimental.** Não é uma extensão oficial da SHEIN, nem possui vínculo ou endosso da empresa. A interface está atualmente em português brasileiro.

## Visão geral

O garimpo de produtos de afiliados envolve a coleta de identificadores, preços, comissões, links promocionais e informações de publicação em diferentes pesquisas. Manter esses dados consistentes e evitar registros duplicados se torna mais difícil à medida que a coleção cresce.

O Affiliate Data Manager reúne essas tarefas em um fluxo de trabalho local. Ele coleta cards de produtos já carregados no navegador, normaliza valores comerciais, deduplica produtos pelo ID e oferece ferramentas de gerenciamento, análise e exportação CSV configurável.

O projeto demonstra princípios práticos de Engenharia de Dados em um ambiente de extensão de navegador: extração, transformação, identificação de registros, atualização incremental, qualidade de dados, gerenciamento de estado, exportações reproduzíveis e testes automatizados.

## Destaques do Portfólio

- Extração e transformação de dados.
- Processamento incremental de dados.
- Validação e deduplicação de registros.
- Persistência local e recuperação de dados.
- Análise de dados e exportações configuráveis.
- Testes automatizados e integração contínua (CI).

## Funcionalidades

| Área | Recursos |
| --- | --- |
| Coleta de dados | Captura de cards carregados, deduplicação por ID, pesquisas independentes e atualização de produtos cadastrados. |
| Garimpo | Filtros por preço, comissão, percentual estimado, desconto, nome e ID; perfis de filtros reutilizáveis. |
| Links de afiliados | Captura a pedido do usuário, normalização de URLs, processamento em lote, progresso, interrupção e retentativas manuais. |
| Gerenciamento de dados | Edição de produtos, categorias, tags, status de publicação e alterações em massa. |
| Exportação CSV | Seleção de colunas, cabeçalhos, ordem, separadores, decimais, BOM UTF-8 e prévia dos registros. |
| Controle de exportações | Registro de solicitações de exportação e identificação de produtos atualizados desde a última exportação registrada. |
| Analytics | Indicadores da coleção, distribuições por categoria e status e ranking por comissão. |
| Histórico de variações | Acompanhamento de alterações de preços e comissões conhecidos, incluindo valores anteriores, diferenças e origem. |
| Backup e restauração | Exportação de backups JSON validados e restauração por mesclagem, substituição ou somente configurações. |

## Fluxo de processamento de dados

```mermaid
flowchart LR
    A["Cards de afiliados carregados"] --> B["Extrair campos"]
    B --> C["Normalizar e deduplicar"]
    C --> D["Coleção local de produtos"]
    D --> E["Filtrar e organizar"]
    D --> F["Analytics e variações"]
    E --> G["Exportação CSV configurável"]
    D --> H["Backup e restauração JSON"]
```

1. **Extrair:** ler informações dos produtos na página de afiliados aberta pelo usuário.
2. **Transformar:** normalizar valores monetários e URLs comissionadas; distinguir valores desconhecidos de zero.
3. **Validar e consolidar:** identificar registros pelo ID do produto e evitar duplicidades.
4. **Persistir:** salvar registros e configurações no armazenamento local da extensão.
5. **Analisar:** calcular estatísticas da coleção e comparar valores comerciais conhecidos ao longo do tempo.
6. **Exportar:** gerar arquivos CSV configuráveis ou backups JSON para uso posterior.

A captura de links comissionados ocorre separadamente, por solicitação do usuário. Categorias, tags, status de publicação e links existentes são preservados nas atualizações compatíveis dos produtos.

## Modelo de dados e qualidade

A coleção contém o ID observado do produto, nome, preço, desconto, comissão base anunciada, comissão extra, texto de avaliações, imagem, estado de favorito, origem e data de coleta. URLs comissionadas, texto promocional original, categorias, tags, status de publicação e datas de atualização podem ser acrescentados ao registro local.

- O ID do produto é a chave de deduplicação.
- Valores comerciais desconhecidos permanecem ausentes, não são convertidos para zero.
- `affiliate_url` contém a URL limpa; `promotional_text` preserva o texto original recebido, quando disponível.
- Os status de publicação são classificações manuais: pendente, publicado e arquivado. Eles não publicam conteúdo externamente.
- O CSV padrão contém 18 colunas, utiliza UTF-8 com BOM, separador ponto e vírgula e ponto decimal para valores numéricos. O formato é personalizável.
- O histórico de preços e comissões mantém até 30 eventos por produto. Um valor recém-conhecido não é tratado como variação, e observações antigas não sobrescrevem valores monitorados mais recentes.
- Os indicadores utilizam dados coletados localmente. Os totais de comissão estimam uma venda hipotética por produto com valor conhecido; comissões base e extras são exibidas separadamente. Essas estimativas não representam ganhos confirmados, vendas, cliques ou pagamentos.

## Arquitetura técnica

[Consulte a arquitetura técnica detalhada](docs/architecture.pt-BR.md)

| Componente | Responsabilidade |
| --- | --- |
| `manifest.json` / `background.js` | Configuração Manifest V3 e service worker em segundo plano. |
| `popup/` | Captura de páginas e navegação pela coleção. |
| `garimpo/` | Garimpo, escopo de pesquisa, filtros e captura de links em lote. |
| `dashboard/` | Gerenciamento e edição de produtos, categorias e exportação CSV configurável. |
| `analytics/` e `variations/` | Análise da coleção e histórico de valores comerciais, em modo de consulta. |
| `backup/` | Interface de backup e restauração JSON. |
| `src/` | Extração, normalização, processamento em lote, filtros, analytics, backup e lógica compartilhada. |
| `tests/` | Testes automatizados de lógica de domínio e interfaces simuladas do navegador. |

### Tecnologias

- JavaScript, HTML e CSS.
- APIs de extensões Chromium, Manifest V3, service workers e armazenamento local.
- Web Locks para coordenar operações protegidas de processamento em lote.
- CSV e JSON para intercâmbio de dados.
- Node.js para testes automatizados.

Não há servidor de aplicação separado, banco de dados externo nem integração Google Sheets na implementação atual.

## Screenshots

Todas as capturas utilizam dados fictícios para demonstração.

### Dashboard Analítico

![Dashboard Analítico](docs/screenshots/analytics-dashboard.png)

### Gerenciamento de Produtos

![Gerenciamento de Produtos](docs/screenshots/product-management.png)

### Histórico de Variações

![Histórico de Variações](docs/screenshots/price-commission-history.png)

### Capturas Complementares

- [Exportação CSV](docs/screenshots/csv-export.png)
- [Histórico de exportações](docs/screenshots/export-history.png)
- [Backup e restauração](docs/screenshots/backup-restore.png)

## Instalação

1. Clone ou baixe este repositório e extraia-o em uma pasta permanente.
2. Abra `chrome://extensions` no Chrome ou `brave://extensions` no Brave.
3. Ative o **Modo do desenvolvedor**.
4. Escolha **Carregar sem compactação** e selecione a pasta que contém `manifest.json`.
5. Se desejar, fixe a extensão pelo menu de extensões do navegador.

### Primeiro uso

1. Entre manualmente na sua conta habilitada no programa de afiliados e abra o painel brasileiro da SHEIN em <https://m.shein.com/br/affiliate>.
2. Abra a extensão e utilize **Coletar produtos da página** ou inicie o garimpo com **Capturar para garimpo**.
3. Role manualmente a página e repita a captura quando necessário. Somente cards já disponibilizados na página são coletados.
4. No garimpo, configure uma meta de pesquisa, aplique filtros, selecione produtos e solicite a captura dos links. A aba de origem deve permanecer aberta com os cards correspondentes carregados.
5. Abra **Gerenciar produtos** para conferir, editar e organizar os registros.
6. Selecione os registros e utilize **Exportar selecionados** para baixar um CSV. Configure o formato de exportação, se necessário.
7. Abra **Dashboard**, **Histórico de variações** ou **Gerenciar backup** para analisar a coleção, consultar mudanças ou criar backups.

Também é possível copiar o texto promocional manualmente usando a ação **Ganhe** da SHEIN, colá-lo no formulário de edição do produto correspondente e salvar. Sempre confira se a URL pertence ao produto selecionado.

### Modos de captura de links

- **Segundo plano (experimental):** o service worker processa o lote solicitado enquanto a aba de origem está aberta, inativa e mantém os produtos carregados. A extensão observa temporariamente a resposta da ação normal **Ganhe** da SHEIN, sem reproduzir a requisição ou armazenar dados de autenticação. Se a resposta estiver indisponível ou não puder ser associada ao produto selecionado, o item falha.
- **Área de transferência:** o modo alternativo exige que o garimpo permaneça aberto e a aba SHEIN de origem esteja em foco. O processamento pausa quando a aba necessária está indisponível. A leitura da área de transferência ocorre somente durante o salvamento solicitado.

O progresso é persistido; produtos já salvos são preservados em caso de interrupção. Itens pendentes e com falha podem ser repetidos manualmente, mas lotes interrompidos não reiniciam automaticamente. A extensão não troca de aba nem rola a página automaticamente.

### Atualização de uma instalação existente

Faça um backup da coleção com a ferramenta de backup JSON e, se necessário, exporte um CSV completo no formato padrão. Para atualizar uma instalação sem compactação, substitua os arquivos da instalação no diretório original, mantendo o mesmo caminho físico da pasta e perfil do navegador, e recarregue a extensão. Não desinstale a extensão anterior nem renomeie o diretório instalado caso queira preservar os dados locais.

Para novas instalações, utilize a nova pasta do projeto. Os identificadores internos de armazenamento e do formato de backup são mantidos por compatibilidade. Confira os dados restaurados ou atualizados antes de prosseguir.

## Testes automatizados

Execute a suíte completa na raiz do projeto com Node.js:

```bash
node --test tests/*.cjs
```

Na etapa de validação da nova identidade, **27 arquivos de testes passaram sem falhas**. Os cenários incluem extração e normalização, deduplicação, progresso em lote e recuperação de falhas, captura por área de transferência e resposta de rede, filtros, edição em massa, geração de CSV, backup e restauração, analytics e variações.

Os testes utilizam DOM e APIs de navegador simulados; não fazem login na SHEIN nem verificam o comportamento real da plataforma. A validação no navegador continua necessária para mudanças de release.

## Privacidade, permissões e limitações

A extensão salva dados da coleção no perfil do navegador e não inclui um backend remoto próprio. Não solicita senhas ou cookies, não faz login pelo usuário, não modifica favoritos e não contorna controles de acesso.

| Permissão | Finalidade |
| --- | --- |
| `activeTab` | Acesso temporário à aba ativa após interação do usuário. |
| `scripting` | Executar scripts de extração e captura de links na aba relevante. |
| `storage` | Armazenar produtos, configurações, estado dos lotes e histórico localmente. |
| `clipboardRead` | Permitir o modo alternativo de captura pela área de transferência, solicitado pelo usuário. |
| `https://m.shein.com/*` | Permitir interação com o domínio móvel de afiliados suportado. |

Limitações importantes:

- O suporte atual é ao painel brasileiro de afiliados; a compatibilidade depende da estrutura e do comportamento atual da plataforma.
- A extensão não realiza monitoramento autônomo de preços, rolagem automática, login, publicação externa ou acompanhamento de vendas.
- O garimpo possui limite de 10.000 IDs capturados ou da cota de armazenamento do navegador; até 100 perfis de filtros podem ser salvos.
- O histórico de exportações registra as últimas 100 solicitações de download, não comprova que o arquivo foi gravado no disco.
- Backups JSON não são criptografados e podem conter links comissionados e texto promocional. Guarde-os em local seguro. Não incluem credenciais, cookies ou estado temporário de captura/lote.
- Preços e comissões estimados podem ficar desatualizados; confirme ofertas atuais e destinos dos links na plataforma.
- A autorização para coleta automatizada não foi confirmada. Consulte as regras específicas do programa de afiliados e requisitos aplicáveis antes de utilizar a coleta ou automação.

## Roadmap

Possíveis melhorias futuras, que não fazem parte da implementação atual:

- Documentação detalhada da arquitetura técnica e demonstração visual.
- Revisão de permissões mínimas e acesso opcional à área de transferência.
- Integração contínua para a suíte de testes automatizados.
- Avaliação de integração com Google Sheets e de outras plataformas de afiliados.
- Avaliação da publicação na Chrome Web Store após revisão de compatibilidade e políticas.

## Direitos autorais e licença

Copyright © 2026 Suélen Lima. Todos os direitos reservados.

Este repositório está disponível publicamente para avaliação
de portfólio. Nenhuma licença de código aberto é concedida.

Consulte [COPYRIGHT.md](COPYRIGHT.md) para mais detalhes.

# Arquitetura técnica — Affiliate Data Manager

[English](architecture.md) · [README do projeto](../README.pt-BR.md)

## 1. Escopo e objetivos da arquitetura

O Affiliate Data Manager é uma extensão de funcionamento local para navegadores Chromium, desenvolvida com JavaScript, HTML e CSS, utilizando Manifest V3. A implementação atual atende ao painel brasileiro de afiliados da SHEIN. Não é um coletor genérico, uma plataforma de dados remota nem uma integração oficial da SHEIN.

O projeto atende a quatro objetivos: coleta confiável e identificação dos registros, preservação dos dados organizados localmente, rastreabilidade das atualizações comerciais e exportações portáveis. Não depende de servidor de aplicação ou banco de dados externo. O armazenamento do navegador e a página autenticada aberta pelo usuário definem seu limite de operação.

## 2. Arquitetura de componentes

```mermaid
flowchart TD
    U["Usuário"] --> P["Popup"]
    U --> G["Garimpo"]
    U --> M["Gerenciador"]
    U --> A["Analytics e variações"]
    U --> B["Backup e restauração"]
    P -->|"Captura solicitada"| E["Extrator de página"]
    S["Página de afiliados SHEIN"] --> E
    E --> P
    P --> C["Core: normalizar, mesclar, atualizar"]
    P --> D["Garimpo: pesquisas e filtros"]
    G --> D
    G -->|"Produtos selecionados"| W["Service worker / execução em lote"]
    G -->|"Modo alternativo"| L["Captura pela área de transferência"]
    W --> N["Observador temporário de respostas"]
    N --> S
    W --> C
    L --> C
    M --> C
    C --> T["chrome.storage.local"]
    D --> T
    W --> T
    T --> A
    T <--> B
    M --> X["Arquivo CSV"]
    B <--> Y["Backup JSON"]
```

| Componente | Implementação | Responsabilidade |
| --- | --- | --- |
| Entrada da extensão | [manifest.json](../manifest.json), [background.js](../background.js) | Permissões, popup, service worker, validação de mensagens e contador de progresso. |
| Captura | [popup/popup.js](../popup/popup.js), [src/extractor.js](../src/extractor.js) | Validar origem, coletar cards carregados no DOM e encaminhar captura ou atualização. |
| Garimpo | [src/prospect.js](../src/prospect.js), [garimpo/](../garimpo/) | Dataset de exploração separado, pesquisas, metas, filtros e seleção. |
| Núcleo de domínio | [src/core.js](../src/core.js) | Mesclagem, normalização, persistência local, categorização, CSV e histórico de exportações. |
| Processamento em lote | [src/batch.js](../src/batch.js), [src/background-batch.js](../src/background-batch.js), [src/network-share.js](../src/network-share.js) | Progresso por produto, interrupção, observação de links, limite de tempo e itens elegíveis para retentativa. |
| Gerenciamento | [dashboard/](../dashboard/) | Interface de busca, edição, seleção, categorias e exportação. |
| Filtros | [src/filter-profiles.js](../src/filter-profiles.js) | Validação e persistência de configurações reutilizáveis de garimpo. |
| Analytics | [src/analytics.js](../src/analytics.js), [analytics/](../analytics/) | Cálculos somente de leitura sobre uma visão da coleção local. |
| Variações | [src/variations.js](../src/variations.js), [variations/](../variations/) | Consulta de histórico, filtros e métricas comparativas. |
| Backup | [src/backup.js](../src/backup.js), [backup/](../backup/) | Validação do esquema portável, planejamento da restauração e checagem de conflitos. |
| Tratamento de erros | [src/errors.js](../src/errors.js) | Explicações de falhas de captura e detalhes técnicos para o usuário. |

O código separa as interfaces do navegador, a extração de páginas, as funções de domínio e o armazenamento. Vários módulos de domínio também oferecem exportações CommonJS para testes automatizados com Node.js.

## 3. Aquisição e transformação de dados

### 3.1 Modos de coleta

- **Coleta direta:** o popup executa o extrator na página ativa de afiliados. Cards válidos são mesclados na coleção permanente; o filtro opcional de produtos marcados restringe a entrada.
- **Garimpo:** cards carregados são salvos em um dataset temporário separado, com assinatura da pesquisa e meta. Filtros e seleção não alteram a coleção permanente.
- **Atualizar produtos cadastrados:** a atualização dedicada cruza IDs visíveis com registros existentes e altera somente valores conhecidos de preço, comissão base e comissão extra. Não insere registros nem gera links.

O extrator lê o DOM carregado naquele momento. Exige ID válido e nome não vazio; cards incompletos são contados e ignorados. Valores monetários brasileiros são convertidos em números; quantias não reconhecidas permanecem nulas; URLs de imagens são restritas ao host de imagens esperado e normalizadas para HTTPS. A rolagem é manual.

### 3.2 Mesclagem incremental e qualidade dos dados

A chave do registro é o ID observado do produto, representado como string. A mesclagem com Map evita duplicidades. Links, categorias, tags e status de publicação existentes têm prioridade sobre registros recém-coletados. Valores monitorados conhecidos são preservados quando o valor recebido está ausente ou quando a observação é mais antiga.

Alterações comerciais são registradas somente quando os valores anterior e novo são conhecidos, finitos, não negativos e diferentes. Coletas e edições manuais podem gerar eventos de variação; a atualização dedicada não regrava registros sem alteração.

Essas regras melhoram a consistência, mas não garantem a exatidão da fonte nem constituem um registro contábil de transações financeiras.

## 4. Modelo lógico de dados e persistência

Este é um modelo lógico dos registros JSON mantidos no navegador, não um esquema de banco relacional. Identificadores legados são preservados intencionalmente para manter compatibilidade com instalações e backups existentes.

| Chave de armazenamento local | Conteúdo | Ciclo de vida |
| --- | --- | --- |
| `mm_products_v1` | Registros permanentes de produtos e histórico limitado de valores | Permanente |
| `sae_categories_v1` | Catálogo de categorias | Permanente |
| `sae_csv_settings_v1` | Configuração das colunas e formato de exportação | Permanente |
| `sae_export_history_v1` | Eventos detalhados e índice de exportações por produto | Permanente |
| `sae_filter_profiles_v1` | Filtros de garimpo reutilizáveis | Permanente |
| `sae_capture_target`, `sae_capture_stay` | Meta de captura e preferência de interface | Permanente |
| `mm_prospect_v1`, `sae_capture_scope_v1` | Registros do garimpo e escopo da pesquisa atual | Fluxo temporário |
| `sae_batch_v1`, `sae_batch_stop_v1` | Progresso do último lote e solicitação de interrupção | Fluxo temporário |

| Grupo de campos do produto | Exemplos | Observações |
| --- | --- | --- |
| Identidade | `id`, `name` | ID determina a identidade do registro. |
| Observações comerciais | `price`, `discount`, `commission`, `extra_commission` | Numérico ou nulo para desconhecidos. |
| Origem e metadados | `reviews`, `image_url`, `chosen`, `source`, `collected_at` | Dados observados; datas em ISO 8601. |
| Conteúdo de afiliados | `affiliate_url`, `promotional_text` | URL limpa e texto original, quando disponível. |
| Classificação local | `category`, `tags`, `status`, `updated_at` | Atributos gerenciados pelo usuário e data de modificação. |
| Histórico de valores | `value_history` | Até 30 eventos por produto, com data, origem e valores alterados. |

O CSV disponibiliza 18 campos por padrão, incluindo a loja derivada; o histórico de variações permanece no registro do produto e no backup JSON. O garimpo mantém até 10.000 IDs capturados, os perfis de filtro até 100 entradas e o histórico de exportação até 100 eventos detalhados. Seu índice mantém contagens além da retenção dos eventos detalhados. A capacidade efetiva também depende da cota de armazenamento do navegador.

## 5. Captura de links e concorrência

```mermaid
stateDiagram-v2
    [*] --> Pendente
    Pendente --> Processando: item selecionado
    Processando --> Aguardando: estado da aba indisponível
    Aguardando --> Processando: estado da aba restaurado
    Processando --> Sucesso: link válido salvo ou existente
    Processando --> Falha: erro de validação ou captura
    Processando --> Pendente: interrupção antes da conclusão
    Falha --> Pendente: usuário solicita retentativa
    Sucesso --> [*]
```

**Modo experimental em segundo plano:** a interface do garimpo envia os IDs selecionados ao service worker da extensão. O worker verifica a aba de origem e executa um observador temporário no contexto JavaScript principal da página. O site realiza sua ação normal de compartilhamento; o observador associa o ID do produto e valida a URL HTTPS comissionada retornada. As funções de rede observadas são restauradas ao final. Não há reprodução de requisições, persistência de cabeçalhos de autenticação ou leitura da área de transferência nesse modo.

**Modo alternativo pela área de transferência:** o garimpo permanece aberto e a página de origem precisa estar em foco. A ação de compartilhamento solicitada e a leitura da área de transferência são executadas apenas para o produto selecionado. Se o estado necessário da aba estiver indisponível, o processamento pausa.

O processamento em lote persiste o estado por item e oferece interrupção cooperativa e retentativa manual. Registros já salvos permanecem disponíveis após interrupção; uma ação incerta não é repetida automaticamente. O contador no ícone reflete o progresso persistido enquanto o popup está fechado.

Web Locks coordenam alterações protegidas na coleção e execuções em lote. Há bloqueios separados para histórico de exportação, captura de garimpo, perfis e preferências de backup. A restauração adquire os bloqueios pertinentes e verifica uma representação da visão original antes de gravar. Esses mecanismos reduzem conflitos de atualização concorrente; não constituem transações ACID de banco de dados nem garantem a disponibilidade do service worker.

## 6. Saídas e semântica analítica

- **CSV:** projeção configurável das colunas, cabeçalhos e ordem, separador, formato decimal e BOM opcional. Valores textuais iniciados por caracteres de fórmulas de planilha recebem um prefixo de proteção; valores e cabeçalhos recebem o escape CSV necessário.
- **Controle de exportações:** cada download solicitado registra data, nome sugerido do arquivo, IDs e quantidade de colunas. A comparação entre última alteração e última exportação registrada identifica produtos atualizados; não compara os bytes do arquivo nem comprova a conclusão do download.
- **Analytics:** visão somente de leitura da coleção permanente, não do garimpo temporário. Inclui quantidade de produtos, cobertura de links, distribuições por categoria/status/exportação e ranking por comissão base anunciada. Valores desconhecidos são excluídos dos totais e percentuais de valores conhecidos. O percentual é comissão base dividida por preço positivo; a média é simples. Os totais modelam uma venda hipotética por produto, não receita realizada.
- **Variações:** consultas somente de leitura sobre alterações comerciais registradas, origem e período. A diferença é novo menos anterior; o percentual está indisponível quando o valor anterior é zero. A visão de últimas alterações seleciona a última mudança por campo antes de aplicar os filtros.

## 7. Backup e recuperação

Backups utilizam um envelope JSON versionado com identificador de formato, número de esquema, versão da aplicação, data de criação e dados permanentes permitidos. O identificador existente e o esquema 1 são mantidos por compatibilidade.

- A importação valida estrutura, IDs, campos numéricos, datas, URLs e limites; arquivos superiores a 12 MiB são recusados.
- A mesclagem mantém os valores locais quando os IDs coincidem e combina categorias, perfis e eventos de histórico compatíveis.
- A substituição sobrescreve os dados permanentes incluídos; a interface exige confirmação e backup de segurança.
- A restauração somente de configurações atualiza preferências e combina categorias sem substituir registros de produtos ou histórico de exportações.
- A prévia não grava dados. A restauração verifica novamente a visão original e salva os dados planejados por uma única chamada de armazenamento.
- Backups excluem estados temporários de garimpo e lotes, IDs de abas, credenciais e cookies. Não são criptografados e podem conter links comissionados pessoais e texto promocional.

## 8. Limites de segurança e operação

O manifesto restringe o acesso de host a `https://m.shein.com/*`, com permissões activeTab, scripting, storage e clipboardRead. Os scripts validam os caminhos de afiliados antes de atuar; o service worker valida a origem das mensagens e os IDs selecionados. Não há login automático, publicação externa, rolagem automática ou reprodução de requisições.

A versão atual não possui backend de aplicação, monitoramento automático de preços, atribuição de vendas nem integração Google Sheets. O DOM e o formato de respostas de compartilhamento podem mudar sem aviso, o armazenamento do navegador é limitado e o service worker pode ser suspenso. Uma URL comissionada limpa não comprova seu destino final; o usuário deve conferi-lo. A autorização da plataforma para coleta automatizada não foi confirmada.

## 9. Estratégia de testes e evolução

Execute na raiz do repositório:

```bash
node --test tests/*.cjs
```

Na validação da nova identidade, 27 arquivos de testes passaram sem falhas. Os testes cobrem funções de domínio e interfaces simuladas do navegador, incluindo extração, deduplicação, observações ausentes e antigas, processamento em lote, formatação CSV, conflitos de backup, filtros, analytics e histórico de variações. Não fazem login na plataforma de afiliados nem comprovam a compatibilidade real.

As próximas prioridades técnicas são CI, testes de regressão no navegador, revisão de permissões mínimas e avaliação de uma camada de adaptadores separada para outras plataformas. São propostas de evolução, não funcionalidades implementadas.

=================================================================================================================
PROJETO: Cantinho da Boneca (MyDoll)
ARQUIVO: readme.txt
OBJETIVO: Memória técnica e operacional do projeto para continuidade entre sessões de chat com a IA.
          Sempre que o desenvolvedor iniciar um novo chat, este arquivo será anexado para contexto imediato.
=================================================================================================================

-----------------------------------------------------------------------------------------------------------------
1. REGRAS INEGOCIÁVEIS E PROTOCOLO DE TRABALHO
-----------------------------------------------------------------------------------------------------------------
- NUNCA ALTERAR, EXCLUIR, MELHORAR OU MODIFICAR QUALQUER PARTE DO CÓDIGO, ESTRUTURA OU ARQUIVOS QUE NÃO SEJA O
  FOCO DIRETO E ESTRITO DA ALTERAÇÃO OU PROBLEMA SOLICITADO, SEM AUTORIZAÇÃO EXPRESSA.
- REGRA DE OURO: Nunca gerar código sem antes descrever o motivo/plano e receber autorização expressa do usuário.
- IDIOMA OFICIAL: Português do Brasil (na nossa lingua não existe: ecrã, ficheiro...)
- METODOLOGIA "DESIGN FIRST": As interfaces visuais, regras de UX e estruturas de banco são definidas e validadas
  antes da codificação.
- INTEGRIDADE DE DADOS NO BANCO: Sempre inserir/atualizar registros na base de dados (`mydoll_db`) com campos
  formatáveis (CPF, CEP, telefone/WhatsApp) SEM máscara de edição (apenas dígitos).
- UX FLUIDA E RESPONSIVA: Evitar quebras de layout, adotar feedback visual (spinners/loaders/mensagens claras) e
  prevenir toques ou cliques acidentais em dispositivos móveis.
- CABEÇALHO OBRIGATÓRIO: Todos os módulos criados ou atualizados devem conter obrigatoriamente o cabeçalho
  padronizado no topo do arquivo, com Data de Criação, Título, Função e Histórico de Alterações atualizados:

- Sempre que reiniciar um chat DESCARTAR todos os anexos, fontes, scripts, templates... que tenham sido usados no último chat.

  # ==============================================================================
  # PROJETO: <nome do projeto>
  # MÓDULO: <nome do modulo>
  # DATA DE CRIAÇÃO: <DD/MM/AA>
  # TÍTULO: <titulo do modulo>
  # FUNÇÃO: <detalhar a função do modulo>
  #
  # HISTÓRICO DE ALTERAÇÕES:
  # <DD/MM/AA: Descrição da correção/implementação>
  # ==============================================================================

-----------------------------------------------------------------------------------------------------------------
2. VISÃO GERAL DO PROJETO E REGRAS DE NEGÓCIO
-----------------------------------------------------------------------------------------------------------------
- PRODUTO: E-commerce híbrido "Cantinho da Boneca" (MyDoll) voltado a roupinhas, acessórios, kits e camisetas
  interativas para bonecas, dividido em 3 frentes comerciais controladas por origem (`origem_tipo`):
  1) `ESTOQUE_PROPRIO` ("Cantinho da Boneca"): Pronta entrega artesanal própria.
  2) `MYDOLL_DTF` ("Estampa"): Camisetas personalizadas e moda interativa (com campo opcional de estampa).
  3) `AFILIADO` ("Parceiro"): Curadoria com redirecionamento externo (Amazon, Mercado Livre, Shopee) e registro
     de cliques (`/api/afiliados/clique`).
- FLUXO DE PUBLICAÇÃO:
  - O operador gerencia produtos, variações (P, M, G), estoques e fotos no painel administrativo local
    (`run_admin.py` -> `app/admin.py`).
  - Ao acionar "Atualizar Vitrine", o backoffice exporta os catálogos JSON (`site/data/produtos.json`,
    `site/data/produtos_estoque_proprio.json`, `site/data/produtos_mydoll_dtf.json`,
    `site/data/produtos_afiliado.json`), espelha as imagens PNG otimizadas em `site/assets/produtos/` e realiza
    `git add`, `git commit` e `git push origin main` para publicação automática via Cloudflare Pages.
- FLUXO DE CHECKOUT E PAGAMENTO:
  - Carrinho persistido em `localStorage` (`mydoll_carrinho`), com validação de estoque em tempo real antes de
    montar a vitrine (`GET /api/produtos/estoque`).
  - Consulta de endereço via ViaCEP e autopreenchimento de cadastro prévio por CPF (`POST /api/clientes/buscar-cpf`).
  - Formas de pagamento: `PIX` (gera BR Code EMV Copia e Cola com CRC16; exibe QR Code apenas no desktop e apenas
    Copia e Cola no mobile) e `PAGSEGURO`.
  - Após o `commit` no MySQL (`clientes`, `pedidos`, `pedido_itens`), dispara e-mail transacional assíncrono de
    confirmação ao cliente e cópia para a loja (`app/notificacoes_email.py`).

-----------------------------------------------------------------------------------------------------------------
3. ARQUITETURA, AMBIENTE E VARIÁVEIS DE CONFIGURAÇÃO (.env)
-----------------------------------------------------------------------------------------------------------------
- AMBIENTE DE DESENVOLVIMENTO:
  - Host: Windows 11 com VS Code (Dark Mode) e terminal integrado Linux Ubuntu (WSL2).
  - Backend: Python 3 + Flask (`run_admin.py` rodando na porta local `5000`).
  - Banco de Dados: MySQL (`mydoll_db`) na porta `3307` (driver `mysql-connector-python`).
  - Tratamento de Imagens: `rembg` / Pillow (`scripts/tratar_imagens_produtos.py`) gerando PNGs com fundo
    transparente e auto-crop (máx. 1000x1000 px) em `app/static/assets/produtos/` e `site/assets/produtos/`.
- INFRAESTRUTURA DE PRODUÇÃO:
  - Vitrine Estática (CDN): Cloudflare Pages (`https://cantinhodaboneca.com.br`), conectada ao repositório
    GitHub `avernax-droid/MyDoll` (branch `main`).
  - API Pública: `https://api.cantinhodaboneca.com.br` -> roteada pelo Cloudflare Tunnel `mydoll-api`
    (ID: `6901dd3a-9864-4773-932a-5ee0e3ea2980`) para `http://127.0.0.1:5000`.
- CHAVES DO ARQUIVO `.env` (sem valores sensíveis):
  - `DB_HOST`, `DB_PORT` (3307), `DB_USER`, `DB_PASSWORD`, `DB_NAME` (`mydoll_db`)
  - `FLASK_SECRET_KEY`, `ADMIN_USER`, `ADMIN_PASSWORD`
  - `MODO`: `manutencao` (exige senha no overlay `#overlayConstrucao`) ou `producao` (vitrine aberta)
  - `ORIGEM_CANTINHO_BONECA`: `sim` | `nao` (habilita/oculta frente `ESTOQUE_PROPRIO`)
  - `ORIGEM_ESTAMPA`: `sim` | `nao` (habilita/oculta frente `MYDOLL_DTF`)
  - `ORIGEM_PARCERIA`: `sim` | `nao` (habilita/oculta frente `AFILIADO`)
  - `PASTA_IMAGENS_PRODUTOS`: `/home/userverna/MyDoll/app/static/assets/produtos`
  - `WHATSAPP_VENDAS`, `LOJA_CHAVE_PIX`, `LOJA_LINK_PAGSEGURO` e credenciais SMTP Gmail

-----------------------------------------------------------------------------------------------------------------
4. CONTRATO DAS APIS PÚBLICAS (app/loja_api.py) E PADRÕES DE FRONTEND (site/)
-----------------------------------------------------------------------------------------------------------------
- ENDPOINTS REST (`/api` com CORS habilitado para `cantinhodaboneca.com.br`, `*.pages.dev` e `localhost:8080`):
  - `GET  /api/acesso/status`     -> Retorna `manutencao` (bool), `modo` e mapa `origens_ativas`.
  - `POST /api/acesso/validar`    -> Valida senha administrativa no modo manutenção via `hmac.compare_digest`.
  - `GET  /api/produtos/estoque`  -> Retorna estoque atualizado por produto/variação e status ativo/origem.
  - `POST /api/frete/cotar`       -> Calcula frete estimado e prazo por CEP (8 dígitos) e peso total em gramas.
  - `POST /api/clientes/buscar-cpf` -> Busca cliente cadastrado pelo CPF (11 dígitos) para autopreenchimento.
  - `POST /api/pedidos`           -> Valida CPF/e-mail/estoque/origem ativa, baixa estoque, grava cliente/pedido/
                                     itens em transação e dispara e-mail assíncrono.
  - `POST /api/pedidos/consultar` -> Consulta histórico e rastreio em "Meus Pedidos" por CPF ou `codigo_pedido`.
  - `POST /api/afiliados/clique`  -> Registra clique de saída para marketplaces parceiros.
- DECISÕES DE UX E CACHE CONSOLIDADAS NA VITRINE (`site/`):
  - Paleta Dark-Contrast: fundo `#0F1115`, cards `#181B22`, destaque amarelo solar `#FBBF24`, âmbar `#D97706`.
  - Página inicial (`#vitrineEntradaOrigens`): mascote/androide apresenta carrossel contínuo com as capas das
    origens ativas; navegação para cada frente ocorre exclusivamente pelo botão lupa sem quadro (`.origem-lupa-btn`).
  - Grades responsivas `.origens-grid.cols-2` e `.origens-grid.cols-1` ajustam os cartões quando frentes são
    desativadas via `.env`.
  - Versionamento de cache: sempre incrementar `?v=AAAAMMDD-N` nas tags `<link>` e `<script>` de `site/index.html`
    ao alterar `style.css` ou `vitrine.js`.

-----------------------------------------------------------------------------------------------------------------
5. CATÁLOGO DE MÓDULOS DO PROJETO (Gerado por: python3 scripts/modulos.py)
-----------------------------------------------------------------------------------------------------------------
ARQUIVO                                    | TÍTULO                                           | FUNÇÃO
---------------------------------------------------------------------------------------------------------------------------------------------------------------------
app/admin.py                               | Controlador do Painel Administrativo Local       | Gerencia as rotas locais em Flask para autenticação por login/senha, Hub pós-login com seleção de origem, cadastro de produtos por origem, grade de variações (P, M, G), galeria múltipla de imagens por produto, exclusão no MySQL, exportação para JSON estático e atualização da vitrine via Git.
app/loja_api.py                            | API Pública da Vitrine (Acesso, Estoque, Frete, Checkout e Pedidos) | Disponibiliza endpoints JSON com suporte a CORS para a vitrine estática (cantinhodaboneca.com.br): controle de modo manutenção/ produção (.env MODO / ADMIN_PASSWORD), habilitação das 3 frentes comerciais (.env ORIGEM_CANTINHO_BONECA, ORIGEM_ESTAMPA, ORIGEM_PARCERIA), consulta de estoque em tempo real, cotação de frete por CEP/peso, consulta e persistência de clientes por CPF (sem máscara), gravação de pedidos e itens nas tabelas normalizadas do MySQL (mydoll_db), criação de checkout dinâmico via API PagBank/PagSeguro, recebimento de webhook de pagamento, envio de e-mail após o commit e consulta de Meus Pedidos.
app/notificacoes_email.py                  | Serviço de Envio de E-mails Transacionais (Confirmação de Pedido) | Envia e-mail HTML/Texto via SMTP Gmail (smtp.gmail.com:587) para o cliente e cópia para a loja imediatamente após a gravação do pedido no MySQL, exibindo o link de pagamento PagSeguro e o resumo da compra.
app/templates/admin_cadastro.html          | Interface do Painel Administrativo Local         | Tela guiada para manutenção de produtos da origem selecionada: lista lateral de SKUs cadastrados com imagem e ficha completa para edição, inclusão ou exclusão de produtos, incluindo grade P, M e G e galeria de múltiplas imagens.
app/templates/home.html                    | Tela Inicial Pós-Login (Hub Administrativo)      | Exibe menus suspensos verticais no topo esquerdo ("Origem" e "Backoffice", habilitado apenas após escolha da origem), botão "Sair" no topo direito e marca "MyDoll" em itálico grande no centro da tela.
app/templates/login.html                   | Tela de Autenticação do Painel Administrativo    | Solicita usuário e senha configurados no arquivo .env antes de liberar o acesso ao painel Cadastro Produtos, mantendo o bloqueio visual para dispositivos móveis.
run_admin.py                               | Inicializador do Painel Administrativo Local     | Carrega as variáveis de ambiente (.env) e inicia o servidor Flask local para gerenciamento do catálogo unificado do MyDoll.
scripts/modulos.py                         | Gerador de Catálogo de Módulos do Projeto (Python, HTML, JS, CSS e SQL) | Varre recursivamente todas as pastas do projeto em ordem alfabética, extraindo caminho relativo, título/identificador e função/descrição dos cabeçalhos padronizados em arquivos .py, .html (Jinja2 e HTML estático), .js, .css e .sql, gerando saída tabulada para terminal ou redirecionamento (ex.: python3 modulos.py > modulos.txt).
scripts/schema.py                          | Exportador de Schema das Tabelas da Base de Dados (mydoll_db) | Conecta ao banco de dados MySQL do projeto (mydoll_db) e consulta o INFORMATION_SCHEMA.COLUMNS para listar todas as tabelas, colunas, tipos de dados, restrições de chave (PK, AI, FK) e ordem estrutural, gerando saída formatada em colunas para terminal ou redirecionamento (ex.: python3 schema.py > schema.txt).
scripts/tratar_imagens_produtos.py         | scripts/tratar_imagens_produtos.py               | Processa em lote as imagens dos produtos cadastrados: 1. Faz backup completo de app/static/assets/produtos/ em backup_imagens_originais/<timestamp>/. 2. Ignora automaticamente imagens vinculadas a produtos AFILIADO (Guia de Compras) para não destruir fotos ambientadas, salvo quando executado com --incluir-afiliados. 3. Remove o fundo via rembg (isnet-general-use/u2net com alpha_matting) gerando PNG com transparência real. 4. Aplica auto-crop (recorte das bordas transparentes vazias), redimensiona para no máximo 1000x1000 px e aprimora nitidez/contraste. 5. Salva o .png otimizado na pasta mestre do backoffice e espelha em site/assets/produtos/, removendo os .jpeg/.jpg antigos. 6. Atualiza os nomes de arquivo nas tabelas produtos.imagem_principal e produto_imagens.arquivo no MySQL (mydoll_db).
site/css/style_base.css                    | Base Global, Cabeçalho, Filtros, Botões e Steppers da Vitrine | Define os tokens de cor Dark-Contrast, reset, estrutura base do documento e container, barra superior (.topbar), barra de filtros (.filtros-bar), botões reutilizáveis, controles de quantidade e utilitário de ocultação (.hidden).
site/css/style_catalogo_modais.css         | Estilos do Catálogo, Cards, Modais, Gaveta do Carrinho e Rodapé | Estiliza o painel/modal informativo do Guia de Compras (#guiaComprasIntro e #modalGuiaCompras), logotipo do parceiro no botão "Ver oferta" (.btn-oferta-loja-logo), vitrine principal (.vitrine-main), grade e cards de produtos, modal de detalhes, modal de checkout, modal Meus Pedidos, gaveta lateral do carrinho e rodapé (.footer).
site/css/style_entrada.css                 | Estilos da Tela de Entrada, Mascote MyStore, Carrossel e Origens | Estiliza a vitrine inicial (#vitrineEntradaOrigens), o quadro hero (.apresentador-hero) com o mascote e título MyStore, o seletor de categorias inicial, o botão do Guia de Compras, o carrossel contínuo de miniaturas por origem e a grade de cartões de origem.
site/css/style_mobile.css                  | Estilos Responsivos Mobile-First da Vitrine (max-width: 760px) | Define os ajustes responsivos para dispositivos móveis (@media max-width: 760px), incluindo cabeçalho compacto, alinhamento horizontal do logo circular à esquerda com o título MyStore, carrossel ajustado, grade de produtos em 2 colunas, modais e rodapé adaptados para telas pequenas.
site/index.html                            | site/index.html                                  | Vitrine principal estática (Cloudflare Pages) com paleta Dark-Contrast, controle de acesso em modo manutenção, faixa contínua de miniaturas por origem apresentada pelo personagem do logo, filtro por categoria, modal de detalhes, carrinho, checkout PagSeguro e consulta de Meus Pedidos.
site/js/vitrine_carrinho_pedidos.js        | Carrinho, Frete, Checkout PagSeguro e Consulta de Meus Pedidos | Gerencia os itens do carrinho em localStorage, alteração de quantidades, cotação de frete por CEP, busca de endereço via ViaCEP, autopreenchimento de cadastro por CPF, submissão e confirmação de pedidos via PagSeguro (#modalCheckout) e consulta de status e rastreio em Meus Pedidos (#modalMeusPedidos).
site/js/vitrine_core.js                    | Núcleo da Vitrine Estática (Estado, Acesso, Navegação SPA, Carrossel e Grade) | Gerencia o estado global da vitrine, verificação de modo manutenção e origens ativas via API, navegação SPA por histórico, modal informativo do Guia de Compras, carregamento dos catálogos JSON, sincronização de estoque em tempo real, carrossel contínuo por origem e renderização dos cards de produtos.
site/js/vitrine_produto.js                 | Modal de Detalhes do Produto, Galeria, Zoom e Redirecionamento Afiliado | Controla a abertura e fechamento do modal de detalhes do produto (#modalProduto), seleção de miniaturas, navegação entre fotos, zoom ampliado em tela cheia (#modalZoomImagemOverlay), registro de cliques de afiliado e exibição do logo do marketplace parceiro entre o texto "Ver oferta" e o ícone da lupa.
sql/pedidos_schema.sql                     | Estrutura das Tabelas de Pedidos e Itens do Pedido | Cria as tabelas `pedidos` e `pedido_itens` no banco `mydoll_db`.

-----------------------------------------------------------------------------------------------------------------
6. SCHEMA DA BASE DE DADOS mydoll_db (Gerado por: python3 scripts/schema.py)
-----------------------------------------------------------------------------------------------------------------
TABELA                    COLUNA                    TIPO                                                         CHAVE      ORD_TABELA           ORD_COLUNA   ORDEM_TIPO
---------------------------------------------------------------------------------------------------------------------------------------------------------------------
clientes                  id                        int                                                          PK,AI      clientes             1            0
                          nome_completo             varchar(150)                                                 -          clientes             2            0
                          cpf                       varchar(14)                                                  -          clientes             3            0
                          email                     varchar(150)                                                 -          clientes             4            0
                          telefone_whatsapp         varchar(20)                                                  -          clientes             5            0
                          cep                       varchar(9)                                                   -          clientes             6            0
                          logradouro                varchar(150)                                                 -          clientes             7            0
                          numero                    varchar(20)                                                  -          clientes             8            0
                          complemento               varchar(100)                                                 -          clientes             9            0
                          bairro                    varchar(100)                                                 -          clientes             10           0
                          cidade                    varchar(100)                                                 -          clientes             11           0
                          uf                        char(2)                                                      -          clientes             12           0
                          criado_em                 timestamp                                                    -          clientes             13           0
                          atualizado_em             timestamp                                                    -          clientes             14           0
----------                ----------                ----------                                                   ---------- clientes             999          1
cliques_afiliados         id                        int                                                          PK,AI      cliques_afiliados    1            0
                          produto_id                int                                                          FK         cliques_afiliados    2            0
                          sku                       varchar(30)                                                  -          cliques_afiliados    3            0
                          plataforma_afiliado       enum('AMAZON','MERCADO_LIVRE','SHOPEE')                      -          cliques_afiliados    4            0
                          ip_hash                   varchar(64)                                                  -          cliques_afiliados    5            0
                          criado_em                 timestamp                                                    -          cliques_afiliados    6            0
----------                ----------                ----------                                                   ---------- cliques_afiliados    999          1
pedido_itens              id                        int                                                          PK,AI      pedido_itens         1            0
                          pedido_id                 int                                                          FK         pedido_itens         2            0
                          produto_id                int                                                          FK         pedido_itens         3            0
                          variacao_id               int                                                          FK         pedido_itens         4            0
                          sku_vendido               varchar(40)                                                  -          pedido_itens         5            0
                          titulo_produto            varchar(180)                                                 -          pedido_itens         6            0
                          tamanho_selecionado       varchar(20)                                                  -          pedido_itens         7            0
                          personalizacao_texto      varchar(100)                                                 -          pedido_itens         8            0
                          quantidade                int                                                          -          pedido_itens         9            0
                          preco_unitario            decimal(10,2)                                                -          pedido_itens         10           0
                          subtotal                  decimal(10,2)                                                -          pedido_itens         11           0
----------                ----------                ----------                                                   ---------- pedido_itens         999          1
pedidos                   id                        int                                                          PK,AI      pedidos              1            0
                          codigo_pedido             varchar(30)                                                  -          pedidos              2            0
                          cliente_id                int                                                          FK         pedidos              3            0
                          subtotal_produtos         decimal(10,2)                                                -          pedidos              4            0
                          valor_frete               decimal(10,2)                                                -          pedidos              5            0
                          valor_total               decimal(10,2)                                                -          pedidos              6            0
                          peso_total_gramas         int                                                          -          pedidos              7            0
                          transportadora_servico    varchar(60)                                                  -          pedidos              8            0
                          prazo_entrega_dias        int                                                          -          pedidos              9            0
                          cep_entrega               varchar(9)                                                   -          pedidos              10           0
                          endereco_entrega_resumo   varchar(255)                                                 -          pedidos              11           0
                          forma_pagamento           enum('PIX','PAGSEGURO')                                      -          pedidos              12           0
                          status_pagamento          enum('AGUARDANDO','PAGO','CANCELADO','EXPIRADO')             FK         pedidos              13           0
                          status_pedido             enum('RECEBIDO','EM_SEPARACAO','ENVIADO','ENTREGUE','CANCELADO') FK         pedidos              14           0
                          pix_txid                  varchar(35)                                                  -          pedidos              15           0
                          pix_payload               text                                                         -          pedidos              16           0
                          pagseguro_referencia      varchar(100)                                                 -          pedidos              17           0
                          pagseguro_link            text                                                         -          pedidos              18           0
                          codigo_rastreio           varchar(50)                                                  -          pedidos              19           0
                          observacoes_cliente       varchar(255)                                                 -          pedidos              20           0
                          criado_em                 timestamp                                                    -          pedidos              21           0
                          atualizado_em             timestamp                                                    -          pedidos              22           0
----------                ----------                ----------                                                   ---------- pedidos              999          1
produto_imagens           id                        int                                                          PK,AI      produto_imagens      1            0
                          produto_id                int                                                          FK         produto_imagens      2            0
                          arquivo                   varchar(255)                                                 -          produto_imagens      3            0
                          ordem                     int                                                          -          produto_imagens      4            0
                          criado_em                 timestamp                                                    -          produto_imagens      5            0
----------                ----------                ----------                                                   ---------- produto_imagens      999          1
produto_variacoes         id                        int                                                          PK,AI      produto_variacoes    1            0
                          produto_id                int                                                          FK         produto_variacoes    2            0
                          tamanho                   varchar(20)                                                  -          produto_variacoes    3            0
                          medida_boneca             varchar(80)                                                  -          produto_variacoes    4            0
                          sku_variacao              varchar(40)                                                  -          produto_variacoes    5            0
                          estoque_qtd               int                                                          -          produto_variacoes    6            0
                          preco_override            decimal(10,2)                                                -          produto_variacoes    7            0
                          ordem                     tinyint unsigned                                             -          produto_variacoes    8            0
                          criado_em                 timestamp                                                    -          produto_variacoes    9            0
                          atualizado_em             timestamp                                                    -          produto_variacoes    10           0
----------                ----------                ----------                                                   ---------- produto_variacoes    999          1
produtos                  id                        int                                                          PK,AI      produtos             1            0
                          sku                       varchar(30)                                                  -          produtos             2            0
                          titulo                    varchar(180)                                                 -          produtos             3            0
                          slug                      varchar(200)                                                 -          produtos             4            0
                          origem_tipo               enum('MYDOLL_DTF','ESTOQUE_PROPRIO','AFILIADO')              -          produtos             5            0
                          categoria                 varchar(80)                                                  -          produtos             6            0
                          tamanho_boneca            varchar(150)                                                 -          produtos             7            0
                          material                  varchar(80)                                                  -          produtos             8            0
                          conteudo_embalagem        text                                                         -          produtos             9            0
                          descricao                 text                                                         -          produtos             10           0
                          comprimento_cm            decimal(6,2)                                                 -          produtos             11           0
                          largura_cm                decimal(6,2)                                                 -          produtos             12           0
                          altura_cm                 decimal(6,2)                                                 -          produtos             13           0
                          peso_gramas               int                                                          -          produtos             14           0
                          preco                     decimal(10,2)                                                -          produtos             15           0
                          estoque_qtd               int                                                          -          produtos             16           0
                          link_afiliado             varchar(500)                                                 -          produtos             17           0
                          plataforma_afiliado       enum('AMAZON','MERCADO_LIVRE','SHOPEE')                      -          produtos             18           0
                          imagem_principal          varchar(255)                                                 -          produtos             19           0
                          aviso_legal               varchar(255)                                                 -          produtos             20           0
                          destaque                  tinyint(1)                                                   -          produtos             21           0
                          ativo                     tinyint(1)                                                   -          produtos             22           0
                          criado_em                 timestamp                                                    -          produtos             23           0
                          atualizado_em             timestamp                                                    -          produtos             24           0
----------                ----------                ----------                                                   ---------- produtos             999          1

-----------------------------------------------------------------------------------------------------------------
7. OPERAÇÃO DIÁRIA E TROUBLESHOOTING
-----------------------------------------------------------------------------------------------------------------
A) PROCEDIMENTO AO LIGAR/REINICIAR O COMPUTADOR (WINDOWS 11 / WSL2):
- Serviços que iniciam automaticamente ao abrir o Ubuntu (WSL2):
  - `cloudflared.service` (systemd) reconecta o túnel `mydoll-api` (`6901dd3a-9864-4773-932a-5ee0e3ea2980`)
    usando `/home/userverna/.cloudflared/config.yml` -> `http://127.0.0.1:5000`.
  - MySQL na porta `3307`.
  - Vitrine estática na Cloudflare Pages permanece online 24h (e mantém `#overlayConstrucao` bloqueado em modo
    fail-closed caso a API local ainda não esteja rodando).
- Ação manual obrigatória ao abrir o terminal Ubuntu no VS Code:
  1) Iniciar o servidor Flask local (porta 5000):
       cd ~/MyDoll && source venv/bin/activate && python run_admin.py
  2) (Opcional) Validar saúde externa da API:
       curl -i -sS "https://api.cantinhodaboneca.com.br/api/acesso/status" | head -n 20

B) TROUBLESHOOTING: ALTERAÇÃO NA VITRINE NÃO APARECE EM PRODUÇÃO (CLOUDFLARE PAGES):
- Causas comuns: falha transitória na etapa "initialize" do build no Cloudflare Pages (que mantém o último deploy
  verde no ar por segurança) ou cache local do navegador.
- Passo a passo para resolver:
  1) Confirmar commit local enviado ao GitHub:
       cd ~/MyDoll && git log -n 2 --stat
  2) Verificar se a CDN já recebeu a alteração:
       curl -sS "https://cantinhodaboneca.com.br/?nocache=$(date +%s)" | grep -n "20261207"
  3) Se o `curl` ainda trouxer versão antiga, acessar no painel Cloudflare:
     Workers & Pages -> `cantinhodaboneca` -> aba `Deployments` -> abrir o commit mais recente em `main` e clicar
     em "Retry deployment" se estiver com falha.
  4) Limpar cache do navegador na aba da loja com `Ctrl + Shift + R`.

C) ATUALIZAÇÃO DESTE DOCUMENTO (readme.txt):
- Sempre que novos módulos forem criados ou tabelas alteradas, atualizar as seções 5 e 6 rodando:
    cd ~/MyDoll && source venv/bin/activate && python3 scripts/modulos.py && python3 scripts/schema.py
=================================================================================================================

RAIZ projeto:
```
├── DOC
│   ├── memória
│   ├── projeto_MyDoll.txt
│   └── readme.txt
├── app
│   ├── __init__.py
│   ├── __pycache__
│   │   ├── __init__.cpython-312.pyc
│   │   ├── admin.cpython-312.pyc
│   │   ├── loja_api.cpython-312.pyc
│   │   └── notificacoes_email.cpython-312.pyc
│   ├── admin.py
│   ├── loja_api.py
│   ├── notificacoes_email.py
│   ├── static
│   │   ├── assets
│   │   ├── css
│   │   ├── dtf_pranchas
│   │   └── js
│   └── templates
│       ├── admin_cadastro.html
│       ├── home.html
│       └── login.html
├── backup_imagens_originais
│   └── 20261203_162732
│       ├── 0104AZ-toalha-de-banho-com-capuz-em-tecido--1-b8557b.jpeg
│       ├── 0104AZ-toalha-de-banho-com-capuz-em-tecido--2-51d841.jpeg
│       ├── 0104AZ-toalha-de-banho-com-capuz-em-tecido--3-fecd7a.jpeg
│       ├── 0104RS-toalha-de-banho-com-capuz-em-tecido--1-78c2a3.jpeg
│       ├── 0104RS-toalha-de-banho-com-capuz-em-tecido--2-92d681.jpeg
│       ├── 0104RS-toalha-de-banho-com-capuz-em-tecido--3-6fa65a.jpeg
│       ├── 03018-mamadeira-magica-rosa-com-leitinho-q-1-16c4df.jpeg
│       ├── 03018-mamadeira-magica-rosa-com-leitinho-q-2-1ec98a.jpeg
│       ├── 03018-mamadeira-magica-rosa-com-leitinho-q-3-be26be.jpeg
│       ├── 03018-mamadeira-magica-rosa-com-leitinho-que-d.jpeg
│       ├── 03038-conjunto-camisa-xadrez-amarela-e-short-e.jpeg
│       ├── 03038-kit-papinha-para-bonecas-com-pratinho-di.jpeg
│       ├── 03038-kit-papinha-para-bonecas.jpeg
│       ├── 04037-conjunto-camisa-xadrez-amarela-e-short-e.jpeg
│       ├── 04037-conjunto-camisa-xadrez-amarela-e-short-p.jpeg
│       ├── 0409S-MR-sapatinho-em-courino-para-bonecas-ti-1-7073cd.jpeg
│       ├── 0409S-PK-sapatinho-em-courino-para-bonecas-ti-1-1ba476.jpeg
│       ├── 0409S-VM-sapatinho-em-courino-para-bonecas-ti-1-49f930.jpeg
│       ├── 0409S-VM-sapatinho-em-courino-para-bonecas-ti-1-f01e9a.jpeg
│       ├── 0409S-sapatinho-em-courino-para-bonecas-ti-1-97a084.jpeg
│       ├── 1-roupa-boneco-short-camisa.jpeg
│       ├── 1210CJX-M-conjunto-camisa-xadrez-amarela-e-short-e.jpeg
│       ├── 1210CMN-G-conjunto-camiseta-estampa-nautica-e-shor.jpeg
│       ├── 1210FPP-G-fantasia-peter-pan-verde-com-blusa-c-1-3fae6e.jpeg
│       ├── 1210KSMRS-G-kit-maternidade-para-bonecas-com-cas-1-3bf873.jpeg
│       ├── 1210KSMRS-G-kit-maternidade-para-bonecas-com-cas-10-998d22.jpeg
│       ├── 1210KSMRS-G-kit-maternidade-para-bonecas-com-cas-2-6f8ef5.jpeg
│       ├── 1210KSMRS-G-kit-maternidade-para-bonecas-com-cas-3-32d804.jpeg
│       ├── 1210KSMRS-G-kit-maternidade-para-bonecas-com-cas-4-8656ba.jpeg
│       ├── 1210KSMRS-G-kit-maternidade-para-bonecas-com-cas-5-47e605.jpeg
│       ├── 1210KSMRS-G-kit-maternidade-para-bonecas-com-cas-6-d13f74.jpeg
│       ├── 1210KSMRS-G-kit-maternidade-para-bonecas-com-cas-7-e3dcc8.jpeg
│       ├── 1210KSMRS-G-kit-maternidade-para-bonecas-com-cas-8-4830d1.jpeg
│       ├── 1210KSMRS-G-kit-maternidade-para-bonecas-com-cas-9-78233a.jpeg
│       ├── 1210SA-G-conjunto-salopete-floral-azul-turque-1-4a3713.jpeg
│       ├── 1904JC-kit-jardineira-corujinha-verde-poa-c-1-41a853.jpeg
│       ├── 1904JC-kit-jardineira-corujinha-verde-poa-com-t.jpeg
│       ├── 1904VR-kit-vestido-rosa-poa-com-calcinha-fi-1-3caeda.jpeg
│       ├── 1904VR-kit-vestido-rosa-poa-com-calcinha-fi-2-0c036e.jpeg
│       └── 3110CVMP-canguru-carregador-de-bonecas-estamp-1-a98be9.jpeg
├── modulos
├── run_admin.py
├── scripts
│   ├── gerar_prancha_dtf.py
│   ├── modulos.py
│   ├── schema.py
│   └── tratar_imagens_produtos.py
├── site
│   ├── assets
│   │   ├── logo
│   │   ├── lojas
│   │   └── produtos
│   ├── css
│   │   ├── style_base.css
│   │   ├── style_catalogo_modais.css
│   │   ├── style_entrada.css
│   │   └── style_mobile.css
│   ├── data
│   │   ├── produtos.json
│   │   ├── produtos_afiliado.json
│   │   └── produtos_estoque_proprio.json
│   ├── index.html
│   └── js
│       ├── vitrine_carrinho_pedidos.js
│       ├── vitrine_core.js
│       └── vitrine_produto.js
├── sql
│   ├── pedidos_schema.sql
│   └── schema.sql
└── venv
    ├── bin
    │   ├── Activate.ps1
    │   ├── activate
    │   ├── activate.csh
    │   ├── activate.fish
    │   ├── dotenv
    │   ├── f2py
    │   ├── flask
    │   ├── idna
    │   ├── imageio_download_bin
    │   ├── imageio_remove_bin
    │   ├── jsonschema
    │   ├── lsm2bin
    │   ├── normalizer
    │   ├── numba
    │   ├── numpy-config
    │   ├── onnxruntime_test
    │   ├── pip
    │   ├── pip3
    │   ├── pip3.12
    │   ├── pymatting
    │   ├── python -> python3.12
    │   ├── python3 -> python3.12
    │   ├── python3.12 -> /usr/bin/python3.12
    │   ├── rembg
    │   ├── tiff2fsspec
    │   ├── tiffcomment
    │   ├── tifffile
    │   └── tqdm
    ├── include
    │   └── python3.12
    ├── lib
    │   └── python3.12
    ├── lib64 -> lib
    └── pyvenv.cfg
    ```
    
para executar localmente: cd ~/MyDoll && python3 -m http.server 8080 -d site
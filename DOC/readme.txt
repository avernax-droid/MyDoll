-----------------------------------------------------------------------------------------------------------------
OBJETIVO DESTE ARQUIVO:
- Manter a memória do projeto para ser utilizada principalmente pela IA.
- Sempre que o desenvolvedor iniciar um novo chat com a IA, este arquivo será anexado para conhecimento da IA.
------------------------------------------------------------------------------------------------------------------

NUNCA ALTERAR, EXCLUIR, MELHORAR OU MODIFICAR QUALQUER PARTE DO CÓDIGO, ESTRUTURA OU ARQUIVOS QUE NÃO SEJA O FOCO DIRETO E ESTRITO DA 
ALTERAÇÃO OU PROBLEMA SOLICITADO, SEM AUTORIZAÇÃO EXPRESSA.

Regra: Nunca gerar codigo sem antes descrever o motivo e ser autorizado.

lingua oficial: portugues do Brasil.
Sempre inserir/atualizar registros na base de dados os campos como: CEP, CPF... sem mascara de edção.

2. AMBIENTE E TECNOLOGIAS
- Linguagem/Framework: Python com Flask.
- Bibliotecas Core: mysql-connector-python, user-agents (detecção mobile), dotenv.
- Banco de Dados: MySQL (Banco: mydoll_db).
- Infraestrutura: Ngrok (para túnel de testes web/mobile).
- Ambiente de Desenvolvimento: Host em Windows 11 utilizando VS Code (Tema Dark Mode) com terminal integrado em Linux - Ubuntu.
- Metodologia: "Design First" (As interfaces visuais, regras de UX e estruturas de banco são definidas antes da codificação).

- Sempre atualize o cabeçalho de documentação dos módulos (Data de Criação, Título, Função e Histórico de Alterações) ao fornecer um código 
  atualizado.
- Siga a metodologia "Design First": planeje a UX/UI e a estrutura antes de codar a lógica profunda.
- Mantenha a UX fluida: evite quebras de layout, adote feedback visual (spinners/loaders) e previna toques/cliques acidentais em dispositivos 
  móveis.

Todos os módulos criados ou atualizados devem conter obrigatoriamente o seguinte cabeçalho no topo do arquivo:[cite: 2]

```
# ==============================================================================
# PROJETO: <nome do projeto>
# MÓDULO: <nome do modulo>
# DATA DE CRIAÇÃO: <DD/MM/AA>
# TÍTULO: <titulo do modulo>
# FUNÇÃO: <detalhar a função do modudo> 
#
# HISTÓRICO DE ALTERAÇÕES:
# <DD/MM/AA: Descrição correção/implentação... da>
# ==============================================================================
```

Base de Dados
```text
TABELA                    COLUNA                    TIPO                                                         CHAVE      ORD_TABELA           ORD_COLUNA   ORDEM_TIPO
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
```

-----------------------------------------------------------------------------------------------------------------
INFRAESTRUTURA CLOUDFLARE TUNNEL (mydoll-api) & MODO MANUTENÇÃO (05/12/2026)
-----------------------------------------------------------------------------------------------------------------
1. RESUMO DA SOLUÇÃO APLICADA:
- Vitrine Pública: hospedada na Cloudflare Pages (https://cantinhodaboneca.com.br).
  - site/index.html: o overlay #overlayConstrucao ("Site em Construção") inicia visível por padrão (sem classe hidden),
    garantindo bloqueio imediato antes mesmo da resposta da API.
  - site/js/vitrine.js: a função verificarAcessoVitrine() utiliza sessionStorage ('mydoll_vitrine_acesso_liberado')
    para exigir senha a cada nova sessão/aba e opera em modo fail-closed (mantém o bloqueio caso a API esteja
    inacessível ou retorne MODO=manutencao no .env).
- API Pública: https://api.cantinhodaboneca.com.br -> redirecionada pelo Cloudflare Tunnel 'mydoll-api' para
  http://127.0.0.1:5000 (aplicação Flask iniciada por run_admin.py).
- Correção do Cloudflare Tunnel (Erros 1033 e 503):
  - O serviço systemd (cloudflared.service) estava apontando para um túnel antigo sem rotas ('mygym-wsl') e sem
    o arquivo de ingress local.
  - O serviço foi reinstalado com o token do túnel 'mydoll-api' (ID: 6901dd3a-9864-4773-932a-5ee0e3ea2980) e
    configurado em /etc/systemd/system/cloudflared.service para carregar as regras locais:
    ExecStart=/usr/bin/cloudflared --no-autoupdate --config /home/userverna/.cloudflared/config.yml tunnel run --token-file /etc/cloudflared/token
  - Conteúdo ativo em /home/userverna/.cloudflared/config.yml:
      tunnel: 6901dd3a-9864-4773-932a-5ee0e3ea2980
      credentials-file: /home/userverna/.cloudflared/6901dd3a-9864-4773-932a-5ee0e3ea2980.json
      ingress:
        - hostname: api.cantinhodaboneca.com.br
          service: http://127.0.0.1:5000
        - service: http_status:404

2. PROCEDIMENTO QUANDO O DESKTOP (WINDOWS 11) FOR REINICIADO:
- O que JÁ volta automaticamente ao abrir o Ubuntu (WSL2):
  - O serviço cloudflared.service (enabled no systemd) reconecta o túnel 'mydoll-api' automaticamente.
  - O MySQL (porta 3307) reinicia como serviço.
  - A vitrine estática na Cloudflare Pages permanece online 24h (e mantém a tela de login bloqueada enquanto o
    túnel ou o backend não estiverem no ar).
- O que DEVE ser feito manualmente ao ligar o computador:
  1) Abrir o terminal Ubuntu no VS Code (isso inicializa o WSL2 e o systemd com o cloudflared.service).
  2) Ativar o ambiente virtual e iniciar o servidor Flask (porta 5000):
       cd ~/MyDoll
       source venv/bin/activate
       python run_admin.py
  3) (Opcional) Confirmar que a API está acessível externamente:
       curl -i -sS "https://api.cantinhodaboneca.com.br/api/acesso/status" | head -n 20
     (Deve retornar HTTP/2 200 com {"manutencao": true, "modo": "manutencao", "ok": true}).
-----------------------------------------------------------------------------------------------------------------

-----------------------------------------------------------------------------------------------------------------
TROUBLESHOOTING: ALTERAÇÃO NA VITRINE NÃO APARECE EM PRODUÇÃO (CLOUDFLARE PAGES) (05/12/2026)
-----------------------------------------------------------------------------------------------------------------
1. COMO O DEPLOY FUNCIONA:
- Ao clicar em "Atualizar Vitrine" no painel administrativo (rota /atualizar-vitrine em app/admin.py), o backend
  executa automaticamente:
    git add site/
    git commit -m "Atualiza vitrine (...) - DD/MM/AAAA HH:MM"
    git push origin main
- O push para o repositório GitHub (avernax-droid/MyDoll) dispara o build automático do projeto 'cantinhodaboneca'
  no Cloudflare Pages, que leva em média 15 a 45 segundos para entrar no ar em https://cantinhodaboneca.com.br.

2. POR QUE A ALTERAÇÃO PODE NÃO APARECER APÓS ATUALIZAR A VITRINE:
- Falha transitória de inicialização do build no Cloudflare Pages (ex.: etapa "initialize" falha com status
  "failure" / "No deployment available" antes mesmo de clonar o repositório).
- Por segurança, quando um build falha, o Cloudflare Pages mantém a produção apontando para o último deployment
  verde bem-sucedido, fazendo com que https://cantinhodaboneca.com.br continue exibindo a versão anterior.
- Cache local do navegador carregando HTML/JS antigo.

3. PASSO A PASSO PARA DIAGNOSTICAR E RESOLVER:
  1) Confirmar no terminal Ubuntu se o commit mais recente enviou os arquivos alterados em site/:
       cd ~/MyDoll && git log -n 2 --stat
     (Deve listar os arquivos modificados de site/, como site/index.html, site/js/vitrine.js ou site/data/produtos.json).

  2) Verificar se a versão publicada na CDN já contém a alteração (substituindo o termo buscado):
       curl -sS "https://cantinhodaboneca.com.br/?nocache=$(date +%s)" | grep -n "20261205"

  3) Se o curl não retornar a versão nova, abrir o painel do Cloudflare Pages:
     - Acessar: Workers & Pages -> cantinhodaboneca -> aba Deployments.
     - Verificar o status do commit mais recente da branch 'main':
       * Se estiver em andamento (Building/Queued), aguardar a conclusão.
       * Se estiver com alerta vermelho (failure / No deployment available), clicar em "Details" na linha do
         commit e clicar no botão azul "Retry deployment" para reprocessar o build até ficar verde ("success").

  4) Forçar recarregamento sem cache no navegador:
     - Na aba de https://cantinhodaboneca.com.br, pressionar Ctrl + Shift + R (ou testar em janela anônima
       com Ctrl + Shift + N).
-----------------------------------------------------------------------------------------------------------------

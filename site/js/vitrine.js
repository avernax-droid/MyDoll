/*
================================================================================
ARQUIVO: site/js/vitrine.js
PROJETO: Cantinho da Boneca (MyDoll)
AUTOR: Antonio Verna Neto
DATA CRIAÇÃO: 03/12/26
DESCRIÇÃO: Lógica da vitrine estática conectada aos arquivos data/produtos_*.json
           e data/produtos.json, e aos endpoints de acesso, estoque em tempo
           real, frete, checkout PagSeguro e Meus Pedidos (/api/...).
HISTÓRICO DE MODIFICAÇÕES:
  - 03/12/26: Criação inicial com suporte ao schema do banco MyDoll.
  - 03/12/26: Conectado ao formato real de site/data/produtos.json.
  - 03/12/26: Substituição de "Sacola" por "Carrinho".
  - 03/12/26: Remoção dos chips de origem e correção da busca sem acentos.
  - 03/12/26: Inclusão de variação, personalização e botão Adicionar ao
              Carrinho dentro do modal de detalhes.
  - 03/12/26: Remoção dos botões de ação dos cards; itens sem preço exibem
              apenas "Preço em definição".
  - 03/12/26: Implementada função voltarPaginaInicial() ligada à marca no topo,
              ao botão "Início" e ao carrinho.
  - 03/12/26: Adicionado botão "Voltar para a Página Inicial" dentro do modal
              de produto e botão contextual (#btnVoltarFiltro).
  - 03/12/26: Aplicado fundo gradiente escuro e object-fit contain tanto na
              foto principal quanto nas miniaturas do modal de detalhes.
  - 03/12/26: Implementados fluxo completo de Checkout (ViaCEP, frete, Pix/
              PagSeguro, navegação com Enter) e consulta de Meus Pedidos.
  - 03/12/26: Adicionados controles de alterar quantidade (- / +) e excluir
              item tanto no Carrinho quanto no Resumo do Checkout, além do
              campo CPF obrigatório em "1. Seus Dados".
  - 03/12/26: Adicionadas máscaras visuais para CPF (000.000.000-00),
              WhatsApp ((00) 00000-0000) e CEP (00000-000), validação dos
              dígitos verificadores do CPF, validação de formato de e-mail e
              mensagens de erro específicas apontando o campo exato.
  - 03/12/26: Implementado gerador de Pix Copia e Cola (BR Code EMV + CRC16)
              e QR Code visual para cantinhodabonecacdb@gmail.com com valor
              do pedido e feedback visual no botão Copiar.
  - 04/12/26: Removido botão secundário "Copiar Chave E-mail", adicionada
              detecção isMobileDispositivo() para ocultar QR Code Pix no
              celular (mantendo apenas Pix Copia e Cola) e compactar o modal
              de detalhes do produto (.produto-modal-grid / .produto-modal-foto).
  - 04/12/26: Atualizada consulta de Meus Pedidos para utilizar o CPF do
              comprador (#buscaPedidoCpf) com máscara automática
              000.000.000-00 e validação matemática de dígitos verificadores.
  - 04/12/26: Permitida consulta em Meus Pedidos informando apenas o CPF,
              apenas o Nº do Pedido ou ambos, e implementado autopreenchimento
              de dados pessoais e endereço ao digitar CPF já cadastrado no
              checkout (buscarCadastroPorCpfCheckout).
  - 04/12/26: Ativada API_BASE_URL = 'https://api.cantinhodaboneca.com.br',
              limpeza dos campos e resultados ao abrir Meus Pedidos e bind
              direto no botão #btnConsultarPedidos para disparo imediato no mobile.
  - 04/12/26: Implementada sincronização de estoque em tempo real antes de
              montar a vitrine (GET /api/produtos/estoque), exibindo o selo
              "ESGOTADO" sobre a imagem do card e limitando o carrinho ao
              estoque disponível.
  - 04/12/26: Adicionada verificação de modo manutenção/produção antes de
              carregar a vitrine (GET /api/acesso/status e POST /api/acesso/validar)
              com bloqueio via #overlayConstrucao quando em manutenção.
  - 05/12/26: Garantido bloqueio obrigatório em MODO=manutencao usando
              sessionStorage por visita/aba e comportamento fail-closed em
              verificarAcessoVitrine() caso a API esteja indisponível.
  - 05/12/26: Adicionado botão de alternância de visibilidade da senha
              (#btnToggleSenhaConstrucao) no overlay de manutenção.
  - 07/12/26: Integrada apresentação das 3 frentes, alternância entre entrada
              de origens e catálogo, e carregamento por origem com fallback
              para data/produtos.json.
  - 07/12/26: Adicionado carrossel contínuo de miniaturas por origem
              apresentado pelo androide, interrompido somente ao selecionar
              um dos cartões das 3 frentes.
  - 07/12/26: Ocultado o quadro quando a origem não possui imagens e mantido
              o trilho em giro contínuo até a escolha de um cartão.
  - 07/12/26: Filtrado ciclo do carrossel apenas entre origens com imagens
              disponíveis (obterOrigensComImagens), omitindo origens vazias
              imediatamente para manter a vitrine sempre ativa sem tempos mortos.
  - 07/12/26: Restringido extrairImagensDeProdutos() para exibir no carrossel
              exclusivamente a imagem marcada como capa de cada produto.
  - 07/12/26: Vinculada navegação para a frente selecionada exclusivamente ao
              clique no botão lupa (.origem-lupa-btn) de cada cartão e removida
              referência ao botão redundante #btnVoltarFiltro.
  - 07/12/26: Aplicado controle de exposição/venda por origem via .env
              (origens_ativas retornadas por /api/acesso/status), ocultando
              cartões, carrossel e produtos de origens desabilitadas.
  - 10/12/26: Removida lógica de Pix EMV/QR Code e unificado checkout
              exclusivamente para PAGSEGURO com botão direto para o link
              gerado pela API PagBank/PagSeguro.
  - 11/12/26: Alterado texto do botão de ação dos produtos afiliados no
              modal de detalhes de "Ver na <plataforma>" para "Ver oferta ↗".
  - 11/12/26: No modal de detalhes do produto, removida a linha de categoria/SKU,
              dado destaque principal (btn-primary) ao botão "Ver oferta ↗",
              reposicionado o aviso legal antes do botão "Ver oferta ↗" e
              adicionadas setas "←" "→" e lupa de zoom para ampliar as fotos.
  - 11/12/26: Nos produtos afiliados, removidos selo da plataforma, contador de
              fotos e texto "Preço em definição" dos cards; ocultado o título
              "Parceiro" acima da grade; ajustado filtro de categorias para
              Bonecas, Acessórios, Brinquedos e Jogos; suavizada tipografia do
              botão "Ver oferta" com ícone de lupa após o texto.
  - 11/12/26: Removida a linha de categoria e SKU (.card-meta) dos cards de
              produtos afiliados e alterado o botão do modal de detalhes de
              "← Voltar para a Página Inicial" para "← Voltar" (fechando o modal
              para retornar à tela anterior).
  - 11/12/26: Implementado controle de navegação via History API (history.pushState
              e evento popstate) para que o botão Voltar (<) do celular retroceda
              entre zoom, modais, gaveta do carrinho, catálogo e página inicial
              antes de encerrar o site.
  - 11/12/26: Renomeada frente AFILIADO para "Guia de Compras", exibindo o
              painel explicativo #guiaComprasIntro antes de listar produtos e
              liberando a grade após seleção de categoria (com suporte ao botão
              Voltar do celular para retornar à introdução do Guia de Compras).
  - 11/12/26: Implementada função voltarTelaAnterior() ligada ao botão
              #btnPaginaInicial ("← Voltar") para retornar à tela
              imediatamente anterior (introdução do Guia de Compras quando em
              categoria filtrada, ou Página Inicial nos demais casos) e
              removidos listeners dos botões extras de categoria.
  - 13/12/26: Adicionada função atualizarVisibilidadeAcoesTopbar() para
              ocultar os botões Carrinho e Meus Pedidos (.topbar-actions)
              quando a frente ativa for Guia de Compras (AFILIADO) e mantê-los
              visíveis nas demais frentes de venda direta.
  - 13/12/26: Reposicionado bloco de ação (acaoModalHtml: preço, aviso legal e
              botão Ver oferta / Adicionar ao Carrinho) na coluna esquerda do
              modal de detalhes (abrirDetalhes) logo abaixo das miniaturas de
              fotos, garantindo visibilidade imediata no desktop e posicionamento
              entre miniaturas e título no mobile.
  - 13/12/26: Removido botão redundante "← Voltar" na base da coluna direita
              do modal de detalhes do produto (abrirDetalhes), mantendo o
              fechamento pelo botão "✕" no topo, tecla Esc e Voltar do celular.
================================================================================
*/

const API_BASE_URL = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ? 'http://127.0.0.1:5000'
  : 'https://api.cantinhodaboneca.com.br';
const DATA_JSON_URL = 'data/produtos.json';
const STORAGE_KEY_ACESSO = 'mydoll_vitrine_acesso_liberado';
const INTERVALO_CARROSSEL_MS = 6000;

const ORDEM_ORIGENS_CARROSSEL = ['ESTOQUE_PROPRIO', 'MYDOLL_DTF', 'AFILIADO'];

const ORIGENS_CONFIG = {
  ESTOQUE_PROPRIO: {
    titulo: 'Cantinho da Boneca',
    arquivoJson: 'data/produtos_estoque_proprio.json'
  },
  MYDOLL_DTF: {
    titulo: 'Estampa',
    arquivoJson: 'data/produtos_mydoll_dtf.json'
  },
  AFILIADO: {
    titulo: 'Guia de Compras',
    arquivoJson: 'data/produtos_afiliado.json'
  }
};

const CATEGORIAS_PADRAO_LOJA = [
  'Camisetas Interativas',
  'Kits - Roupinhas',
  'Acessórios',
  'Sapatinhos',
  'Kits - Alimentação',
  'Kits - Maternidade'
];

const CATEGORIAS_PARCEIRO = [
  'Bonecas',
  'Acessórios',
  'Brinquedos',
  'Jogos'
];

const estado = {
  produtos: [],
  produtosPorOrigem: {},
  origensAtivas: {
    ESTOQUE_PROPRIO: true,
    MYDOLL_DTF: true,
    AFILIADO: true
  },
  geradoEm: null,
  origemSelecionada: null,
  catalogoAberto: false,
  filtroCategoria: 'TODAS',
  termoBusca: '',
  indiceCarrossel: 0,
  origemCarrosselAtual: null,
  timerCarrossel: null,
  carrinho: JSON.parse(localStorage.getItem('mydoll_carrinho') || '[]'),
  pedidosLocais: JSON.parse(localStorage.getItem('mydoll_pedidos_locais') || '[]'),
  freteSelecionado: null,
  cepCotado: '',
  variacoesEscolhidas: {},
  ultimoCpfConsultadoCheckout: '',
  modalGaleria: {
    fotos: [],
    indiceAtual: 0,
    titulo: ''
  }
};

// Controle de pilha de navegação SPA para interceptar o botão Voltar (<) do celular
const pilhaHistoricoSpa = [];
let ignorarProximoPopstate = 0;

function inicializarHistoricoSpa() {
  if (!window.history || typeof window.history.replaceState !== 'function') return;
  try {
    window.history.replaceState({ mydollSpa: true, nivel: 0, tela: 'inicio' }, '');
  } catch (_) {
    // Ambientes sem suporte a History API
  }
}

function registrarPassoHistorico(tela, dados = {}) {
  if (!window.history || typeof window.history.pushState !== 'function') return;
  if (pilhaHistoricoSpa.length > 0 && pilhaHistoricoSpa[pilhaHistoricoSpa.length - 1].tela === tela) {
    return;
  }
  const nivel = pilhaHistoricoSpa.length + 1;
  pilhaHistoricoSpa.push({ tela, ...dados });
  try {
    window.history.pushState({ mydollSpa: true, nivel, tela, ...dados }, '');
  } catch (_) {
    // Fallback silencioso
  }
}

function sincronizarVoltarHistorico(qtdPassos = 1) {
  if (!window.history || typeof window.history.back !== 'function') return;
  const passos = Math.min(qtdPassos, pilhaHistoricoSpa.length);
  if (passos <= 0) return;
  for (let i = 0; i < passos; i++) {
    pilhaHistoricoSpa.pop();
  }
  ignorarProximoPopstate += 1;
  try {
    window.history.go(-passos);
  } catch (_) {
    ignorarProximoPopstate = Math.max(0, ignorarProximoPopstate - 1);
  }
}

function executarFechamentoZoomVisual() {
  const overlay = document.getElementById('modalZoomImagemOverlay');
  if (overlay) {
    overlay.classList.add('hidden');
    overlay.style.display = 'none';
  }
}

function executarFechamentoModalVisual() {
  executarFechamentoZoomVisual();
  const modal = document.getElementById('modalProduto');
  if (modal) modal.classList.add('hidden');
}

function executarFechamentoCarrinhoVisual() {
  const drawer = document.getElementById('drawerCarrinho');
  if (drawer) drawer.classList.add('hidden');
}

function executarFechamentoCheckoutVisual() {
  const modal = document.getElementById('modalCheckout');
  if (modal) modal.classList.add('hidden');
}

function executarFechamentoMeusPedidosVisual() {
  const modal = document.getElementById('modalMeusPedidos');
  if (modal) modal.classList.add('hidden');
}

function retornarParaIntroGuiaCompras() {
  estado.filtroCategoria = 'TODAS';
  estado.termoBusca = '';
  const selectCat = document.getElementById('selectCategoria');
  if (selectCat) selectCat.value = 'TODAS';
  const campoBusca = document.getElementById('campoBusca');
  if (campoBusca) campoBusca.value = '';
  renderizarVitrine();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

window.addEventListener('popstate', () => {
  if (ignorarProximoPopstate > 0) {
    ignorarProximoPopstate -= 1;
    return;
  }

  let telaRemovida = null;
  if (pilhaHistoricoSpa.length > 0) {
    telaRemovida = pilhaHistoricoSpa.pop();
  }

  const zoomOverlay = document.getElementById('modalZoomImagemOverlay');
  if (zoomOverlay && !zoomOverlay.classList.contains('hidden')) {
    executarFechamentoZoomVisual();
    return;
  }

  const modalProd = document.getElementById('modalProduto');
  if (modalProd && !modalProd.classList.contains('hidden')) {
    executarFechamentoModalVisual();
    return;
  }

  const modalChk = document.getElementById('modalCheckout');
  if (modalChk && !modalChk.classList.contains('hidden')) {
    executarFechamentoCheckoutVisual();
    return;
  }

  const modalPed = document.getElementById('modalMeusPedidos');
  if (modalPed && !modalPed.classList.contains('hidden')) {
    executarFechamentoMeusPedidosVisual();
    return;
  }

  const drawerCar = document.getElementById('drawerCarrinho');
  if (drawerCar && !drawerCar.classList.contains('hidden')) {
    executarFechamentoCarrinhoVisual();
    return;
  }

  if (
    telaRemovida &&
    telaRemovida.tela === 'guia_categoria' &&
    estado.catalogoAberto &&
    estado.origemSelecionada === 'AFILIADO'
  ) {
    retornarParaIntroGuiaCompras();
    return;
  }

  if (estado.catalogoAberto) {
    mostrarTelaOrigens();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
});

function isOrigemHabilitada(origemKey) {
  if (!origemKey) return true;
  if (!estado.origensAtivas || typeof estado.origensAtivas[origemKey] === 'undefined') {
    return true;
  }
  return Boolean(estado.origensAtivas[origemKey]);
}

function atualizarVisibilidadeAcoesTopbar(origemKey) {
  const topbarActions = document.querySelector('#secaoCatalogoProdutos .topbar-actions');
  if (!topbarActions) return;
  const ocultarAcoes = origemKey === 'AFILIADO';
  topbarActions.classList.toggle('hidden', ocultarAcoes);
}

function aplicarVisibilidadeCartoesOrigens() {
  const grid = document.getElementById('gridOrigens');
  if (!grid) return;

  let visiveis = 0;
  grid.querySelectorAll('.origem-card').forEach(card => {
    const origemKey = card.getAttribute('data-origem');
    const ativa = isOrigemHabilitada(origemKey);
    card.classList.toggle('hidden', !ativa);
    if (ativa) visiveis += 1;
  });

  grid.classList.toggle('cols-2', visiveis === 2);
  grid.classList.toggle('cols-1', visiveis === 1);
}

function atualizarOpcoesCategoriaPorOrigem(origemKey) {
  const selectCat = document.getElementById('selectCategoria');
  if (!selectCat) return;

  const listaCategorias = (origemKey === 'AFILIADO')
    ? CATEGORIAS_PARCEIRO
    : CATEGORIAS_PADRAO_LOJA;

  selectCat.innerHTML = [
    '<option value="TODAS" selected disabled hidden>Categorias</option>',
    ...listaCategorias.map(cat => `<option value="${cat}">${cat}</option>`)
  ].join('');
  selectCat.value = 'TODAS';
}

function selecionarCategoriaVitrine(categoria) {
  const selectCat = document.getElementById('selectCategoria');
  const valorCategoria = categoria || 'TODAS';

  if (
    estado.origemSelecionada === 'AFILIADO' &&
    valorCategoria !== 'TODAS' &&
    estado.filtroCategoria === 'TODAS' &&
    !estado.termoBusca
  ) {
    registrarPassoHistorico('guia_categoria', { categoria: valorCategoria });
  }

  estado.filtroCategoria = valorCategoria;
  if (selectCat) {
    selectCat.value = valorCategoria;
  }
  renderizarVitrine();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function isMobileDispositivo() {
  return window.innerWidth <= 760 || /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '');
}

function normalizarTexto(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function somenteDigitos(valor) {
  return String(valor || '').replace(/\D/g, '');
}

function formatarCpf(valor) {
  const d = somenteDigitos(valor).slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9, 11)}`;
}

function formatarWhatsapp(valor) {
  const d = somenteDigitos(valor).slice(0, 11);
  if (d.length === 0) return '';
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7, 11)}`;
}

function formatarCep(valor) {
  const d = somenteDigitos(valor).slice(0, 8);
  if (d.length <= 5) return d;
  return `${d.slice(0, 5)}-${d.slice(5, 8)}`;
}

function validarCpf(cpfBruto) {
  const cpf = somenteDigitos(cpfBruto);
  if (cpf.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false;

  let soma = 0;
  for (let i = 0; i < 9; i++) {
    soma += parseInt(cpf.charAt(i), 10) * (10 - i);
  }
  let resto = (soma * 10) % 11;
  if (resto === 10) resto = 0;
  if (resto !== parseInt(cpf[9], 10)) return false;

  soma = 0;
  for (let i = 0; i < 10; i++) {
    soma += parseInt(cpf[i], 10) * (11 - i);
  }
  resto = (soma * 10) % 11;
  if (resto === 10) resto = 0;
  return resto === parseInt(cpf[10], 10);
}

function validarEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
}

async function verificarAcessoVitrine() {
  const overlay = document.getElementById('overlayConstrucao');
  if (!overlay) return true;

  localStorage.removeItem(STORAGE_KEY_ACESSO);
  overlay.classList.remove('hidden');

  let emManutencao = true;
  if (API_BASE_URL) {
    try {
      const resp = await fetch(`${API_BASE_URL}/api/acesso/status?t=${Date.now()}`, {
        cache: 'no-store'
      });
      if (resp.ok) {
        const json = await resp.json();
        emManutencao = Boolean(json.manutencao);
        if (json.origens_ativas && typeof json.origens_ativas === 'object') {
          estado.origensAtivas = {
            ...estado.origensAtivas,
            ...json.origens_ativas
          };
        }
      }
    } catch (_) {
      emManutencao = true;
    }
  }

  aplicarVisibilidadeCartoesOrigens();

  if (!emManutencao) {
    sessionStorage.removeItem(STORAGE_KEY_ACESSO);
    overlay.classList.add('hidden');
    return true;
  }

  if (sessionStorage.getItem(STORAGE_KEY_ACESSO) === '1') {
    overlay.classList.add('hidden');
    return true;
  }

  overlay.classList.remove('hidden');
  const inputSenha = document.getElementById('inputSenhaConstrucao');
  const btnToggleSenha = document.getElementById('btnToggleSenhaConstrucao');
  const iconeOlhoAberto = document.getElementById('iconeOlhoAberto');
  const iconeOlhoFechado = document.getElementById('iconeOlhoFechado');
  const erroBox = document.getElementById('erroAcessoConstrucao');
  const form = document.getElementById('formAcessoConstrucao');
  const btnEntrar = document.getElementById('btnEntrarConstrucao');

  const atualizarEstadoVisibilidadeSenha = (visivel) => {
    if (!inputSenha) return;
    inputSenha.type = visivel ? 'text' : 'password';
    if (iconeOlhoAberto) iconeOlhoAberto.classList.toggle('hidden', visivel);
    if (iconeOlhoFechado) iconeOlhoFechado.classList.toggle('hidden', !visivel);
    if (btnToggleSenha) {
      const rotulo = visivel ? 'Ocultar senha' : 'Mostrar senha';
      btnToggleSenha.setAttribute('aria-label', rotulo);
      btnToggleSenha.setAttribute('title', rotulo);
    }
  };

  if (btnToggleSenha && inputSenha) {
    btnToggleSenha.addEventListener('click', () => {
      const seraVisivel = inputSenha.type === 'password';
      atualizarEstadoVisibilidadeSenha(seraVisivel);
      inputSenha.focus();
    });
  }

  if (!form) return false;
  if (inputSenha) inputSenha.focus();

  return new Promise((resolve) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (erroBox) erroBox.classList.add('hidden');

      const senha = inputSenha ? inputSenha.value : '';
      if (!senha) {
        if (erroBox) {
          erroBox.textContent = 'Informe a senha de acesso.';
          erroBox.classList.remove('hidden');
        }
        if (inputSenha) inputSenha.focus();
        return;
      }

      if (btnEntrar) {
        btnEntrar.disabled = true;
        btnEntrar.textContent = 'Verificando...';
      }

      try {
        const resp = await fetch(`${API_BASE_URL}/api/acesso/validar`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ senha })
        });
        const json = await resp.json();

        if (resp.ok && json.ok) {
          if (json.origens_ativas && typeof json.origens_ativas === 'object') {
            estado.origensAtivas = {
              ...estado.origensAtivas,
              ...json.origens_ativas
            };
            aplicarVisibilidadeCartoesOrigens();
          }
          sessionStorage.setItem(STORAGE_KEY_ACESSO, '1');
          overlay.classList.add('hidden');
          resolve(true);
          return;
        }

        if (erroBox) {
          erroBox.textContent = json.erro || 'Senha incorreta. Tente novamente.';
          erroBox.classList.remove('hidden');
        }
        if (inputSenha) {
          inputSenha.value = '';
          atualizarEstadoVisibilidadeSenha(false);
          inputSenha.focus();
        }
      } catch (_) {
        if (erroBox) {
          erroBox.textContent = 'Não foi possível validar a senha agora. Tente novamente.';
          erroBox.classList.remove('hidden');
        }
      } finally {
        if (btnEntrar) {
          btnEntrar.disabled = false;
          btnEntrar.textContent = 'Entrar na Vitrine';
        }
      }
    });
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  inicializarHistoricoSpa();
  await verificarAcessoVitrine();
  bindEventos();
  habilitarEnterComoTab();
  atualizarBadgeCarrinho();
  await prepararMiniaturasCarrosselOrigens();
  mostrarTelaOrigens();
});

function habilitarEnterComoTab() {
  document.addEventListener('keydown', (e) => {
    const zoomOverlay = document.getElementById('modalZoomImagemOverlay');
    const zoomAberto = zoomOverlay && !zoomOverlay.classList.contains('hidden');
    const modalProd = document.getElementById('modalProduto');
    const modalProdAberto = modalProd && !modalProd.classList.contains('hidden');

    if (e.key === 'Escape') {
      if (zoomAberto) {
        e.preventDefault();
        window.fecharZoomImagemModal();
        return;
      }
      if (modalProdAberto) {
        e.preventDefault();
        fecharModal();
        return;
      }
    }

    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && (zoomAberto || modalProdAberto)) {
      const ativoTag = document.activeElement ? document.activeElement.tagName : '';
      if (ativoTag !== 'INPUT' && ativoTag !== 'TEXTAREA') {
        e.preventDefault();
        window.navegarFotoModal(e.key === 'ArrowRight' ? 1 : -1);
        return;
      }
    }

    if (e.key !== 'Enter') return;
    const alvo = e.target;
    if (!alvo || !alvo.classList || !alvo.classList.contains('enter-next')) return;

    const form = alvo.closest('form');
    if (!form) return;
    e.preventDefault();

    const campos = Array.from(form.querySelectorAll('input.enter-next:not([disabled])'));
    const idx = campos.indexOf(alvo);
    if (idx >= 0 && idx < campos.length - 1) {
      campos[idx + 1].focus();
    } else {
      const btnSubmit = form.querySelector('button[type="submit"]');
      if (btnSubmit) btnSubmit.focus();
    }
  });
}

function extrairImagensDeProdutos(produtosLista) {
  const imagens = [];
  const vistas = new Set();

  for (const prod of produtosLista) {
    const capa = String(
      prod.imagem || (Array.isArray(prod.imagens) && prod.imagens.length > 0 ? prod.imagens[0] : '')
    ).trim();

    if (!capa || capa.includes('logo_android.png') || vistas.has(capa)) {
      continue;
    }

    vistas.add(capa);
    imagens.push({
      src: capa,
      titulo: prod.titulo || ''
    });
  }

  return imagens;
}

function obterOrigensComImagens() {
  return ORDEM_ORIGENS_CARROSSEL.filter(
    origemKey =>
      isOrigemHabilitada(origemKey) &&
      Array.isArray(estado.produtosPorOrigem[origemKey]) &&
      estado.produtosPorOrigem[origemKey].length > 0
  );
}

async function prepararMiniaturasCarrosselOrigens() {
  let catalogoGeral = [];
  try {
    const respGeral = await fetch(`${DATA_JSON_URL}?t=${Date.now()}`);
    if (respGeral.ok) {
      const payloadGeral = await respGeral.json();
      catalogoGeral = Array.isArray(payloadGeral) ? payloadGeral : (payloadGeral.produtos || []);
    }
  } catch (_) {
    catalogoGeral = [];
  }

  for (const origemKey of ORDEM_ORIGENS_CARROSSEL) {
    if (!isOrigemHabilitada(origemKey)) {
      estado.produtosPorOrigem[origemKey] = [];
      continue;
    }

    const cfg = ORIGENS_CONFIG[origemKey];
    let itensOrigem = [];

    if (cfg && cfg.arquivoJson) {
      try {
        const respOrig = await fetch(`${cfg.arquivoJson}?t=${Date.now()}`);
        if (respOrig.ok) {
          const payloadOrig = await respOrig.json();
          const lista = Array.isArray(payloadOrig) ? payloadOrig : (payloadOrig.produtos || []);
          itensOrigem = lista.filter(p => p.origem_tipo === origemKey);
        }
      } catch (_) {
        itensOrigem = [];
      }
    }

    if (itensOrigem.length === 0 && catalogoGeral.length > 0) {
      itensOrigem = catalogoGeral.filter(p => p.origem_tipo === origemKey);
    }

    estado.produtosPorOrigem[origemKey] = extrairImagensDeProdutos(itensOrigem);
  }

  renderizarSlideCarrossel(true);
}

function renderizarSlideCarrossel(forcarMontagem = false) {
  const boxCarrossel = document.getElementById('carrosselOrigensApresentacao');
  const tituloEl = document.getElementById('carrosselTituloOrigem');
  const indicadoresEl = document.getElementById('carrosselIndicadores');
  const trilhoEl = document.getElementById('carrosselTrilhoImagens');

  if (!boxCarrossel || !trilhoEl) return;

  const origensAtivas = obterOrigensComImagens();

  if (origensAtivas.length === 0) {
    boxCarrossel.classList.add('hidden');
    trilhoEl.innerHTML = '';
    estado.origemCarrosselAtual = null;
    document.querySelectorAll('#gridOrigens .origem-card').forEach(card => {
      card.classList.remove('ativo');
    });
    return;
  }

  if (estado.indiceCarrossel >= origensAtivas.length) {
    estado.indiceCarrossel = 0;
  }

  const origemKey = origensAtivas[estado.indiceCarrossel];
  const cfg = ORIGENS_CONFIG[origemKey];
  const imagensOrigem = estado.produtosPorOrigem[origemKey] || [];

  boxCarrossel.classList.remove('hidden');

  document.querySelectorAll('#gridOrigens .origem-card').forEach(card => {
    card.classList.toggle('ativo', card.getAttribute('data-origem') === origemKey);
  });

  if (indicadoresEl) {
    if (origensAtivas.length > 1) {
      indicadoresEl.innerHTML = origensAtivas.map((_, idx) => `
        <span class="carrossel-dot ${idx === estado.indiceCarrossel ? 'ativo' : ''}" data-idx="${idx}"></span>
      `).join('');
    } else {
      indicadoresEl.innerHTML = '';
    }
  }

  if (!forcarMontagem && estado.origemCarrosselAtual === origemKey && trilhoEl.children.length > 0) {
    return;
  }

  estado.origemCarrosselAtual = origemKey;

  if (tituloEl && cfg) {
    tituloEl.textContent = cfg.titulo;
  }

  let baseFaixa = [...imagensOrigem];
  while (baseFaixa.length < 8) {
    baseFaixa = baseFaixa.concat(imagensOrigem);
  }
  const itensDuplicados = [...baseFaixa, ...baseFaixa];

  trilhoEl.innerHTML = itensDuplicados.map(img => `
    <div class="carrossel-mini-item" title="${img.titulo}">
      <img src="${img.src}" alt="${img.titulo}" loading="lazy">
      <span class="carrossel-mini-titulo">${img.titulo}</span>
    </div>
  `).join('');
}

function iniciarCicloCarrossel() {
  pararCicloCarrossel();
  if (estado.catalogoAberto) return;

  renderizarSlideCarrossel(false);

  const origensAtivas = obterOrigensComImagens();
  if (origensAtivas.length <= 1) {
    return;
  }

  estado.timerCarrossel = setInterval(() => {
    if (estado.catalogoAberto) return;
    const ativasAgora = obterOrigensComImagens();
    if (ativasAgora.length <= 1) {
      pararCicloCarrossel();
      return;
    }
    estado.indiceCarrossel = (estado.indiceCarrossel + 1) % ativasAgora.length;
    renderizarSlideCarrossel(true);
  }, INTERVALO_CARROSSEL_MS);
}

function pararCicloCarrossel() {
  if (estado.timerCarrossel) {
    clearInterval(estado.timerCarrossel);
    estado.timerCarrossel = null;
  }
}

function mostrarTelaOrigens() {
  estado.catalogoAberto = false;
  estado.origemSelecionada = null;
  estado.filtroCategoria = 'TODAS';
  estado.termoBusca = '';

  aplicarVisibilidadeCartoesOrigens();
  atualizarOpcoesCategoriaPorOrigem(null);
  atualizarVisibilidadeAcoesTopbar(null);

  const entrada = document.getElementById('vitrineEntradaOrigens');
  const catalogo = document.getElementById('secaoCatalogoProdutos');
  const guiaIntro = document.getElementById('guiaComprasIntro');
  if (entrada) entrada.classList.remove('hidden');
  if (catalogo) catalogo.classList.add('hidden');
  if (guiaIntro) guiaIntro.classList.add('hidden');

  const campoBusca = document.getElementById('campoBusca');
  if (campoBusca) campoBusca.value = '';

  iniciarCicloCarrossel();
}

async function abrirFrenteOrigem(origemKey) {
  if (!ORIGENS_CONFIG[origemKey] || !isOrigemHabilitada(origemKey)) return;

  pararCicloCarrossel();
  estado.origemSelecionada = origemKey;
  estado.catalogoAberto = true;
  estado.filtroCategoria = 'TODAS';
  estado.termoBusca = '';

  registrarPassoHistorico('catalogo', { origem: origemKey });
  atualizarOpcoesCategoriaPorOrigem(origemKey);
  atualizarVisibilidadeAcoesTopbar(origemKey);

  const campoBusca = document.getElementById('campoBusca');
  if (campoBusca) campoBusca.value = '';

  const entrada = document.getElementById('vitrineEntradaOrigens');
  const catalogo = document.getElementById('secaoCatalogoProdutos');
  if (entrada) entrada.classList.add('hidden');
  if (catalogo) catalogo.classList.remove('hidden');

  await carregarProdutosDaOrigem(origemKey);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

window.voltarPaginaInicial = function (e) {
  if (e) e.preventDefault();
  executarFechamentoModalVisual();
  executarFechamentoCheckoutVisual();
  executarFechamentoMeusPedidosVisual();
  executarFechamentoCarrinhoVisual();
  if (pilhaHistoricoSpa.length > 0) {
    sincronizarVoltarHistorico(pilhaHistoricoSpa.length);
  }
  mostrarTelaOrigens();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.voltarTelaAnterior = function (e) {
  if (e) e.preventDefault();
  executarFechamentoModalVisual();
  executarFechamentoCheckoutVisual();
  executarFechamentoMeusPedidosVisual();
  executarFechamentoCarrinhoVisual();

  if (
    estado.catalogoAberto &&
    estado.origemSelecionada === 'AFILIADO' &&
    (estado.filtroCategoria !== 'TODAS' || Boolean(estado.termoBusca))
  ) {
    if (
      pilhaHistoricoSpa.length > 0 &&
      pilhaHistoricoSpa[pilhaHistoricoSpa.length - 1].tela === 'guia_categoria'
    ) {
      sincronizarVoltarHistorico(1);
    }
    retornarParaIntroGuiaCompras();
    return;
  }

  window.voltarPaginaInicial();
};

function bindEventos() {
  const brandHome = document.getElementById('brandHome');
  if (brandHome) brandHome.addEventListener('click', window.voltarPaginaInicial);

  const btnPaginaInicial = document.getElementById('btnPaginaInicial');
  if (btnPaginaInicial) btnPaginaInicial.addEventListener('click', window.voltarTelaAnterior);

  const btnContinuarComprando = document.getElementById('btnContinuarComprando');
  if (btnContinuarComprando) btnContinuarComprando.addEventListener('click', window.voltarPaginaInicial);

  document.querySelectorAll('#gridOrigens .origem-lupa-btn').forEach(btnLupa => {
    const origemKey = btnLupa.getAttribute('data-origem');
    btnLupa.addEventListener('click', (e) => {
      e.stopPropagation();
      abrirFrenteOrigem(origemKey);
    });
  });

  const selectCat = document.getElementById('selectCategoria');
  if (selectCat) {
    selectCat.addEventListener('change', (e) => {
      selecionarCategoriaVitrine(e.target.value);
    });
  }

  const campoBusca = document.getElementById('campoBusca');
  if (campoBusca) {
    const atualizarBusca = async () => {
      const novoTermo = normalizarTexto(campoBusca.value);
      const termoAnterior = estado.termoBusca;
      estado.termoBusca = novoTermo;

      if (
        estado.catalogoAberto &&
        estado.origemSelecionada === 'AFILIADO' &&
        estado.filtroCategoria === 'TODAS' &&
        !termoAnterior &&
        novoTermo
      ) {
        registrarPassoHistorico('guia_categoria', { busca: novoTermo });
      }

      if (!estado.catalogoAberto && novoTermo) {
        pararCicloCarrossel();
        estado.catalogoAberto = true;
        estado.origemSelecionada = null;
        registrarPassoHistorico('catalogo', { origem: 'BUSCA' });
        atualizarOpcoesCategoriaPorOrigem(null);
        atualizarVisibilidadeAcoesTopbar(null);
        const entrada = document.getElementById('vitrineEntradaOrigens');
        const catalogo = document.getElementById('secaoCatalogoProdutos');
        if (entrada) entrada.classList.add('hidden');
        if (catalogo) catalogo.classList.remove('hidden');
        if (estado.produtos.length === 0) {
          await carregarProdutosDaOrigem(null);
          return;
        }
      }

      if (estado.catalogoAberto) {
        renderizarVitrine();
      }
    };
    campoBusca.addEventListener('input', atualizarBusca);
    campoBusca.addEventListener('search', atualizarBusca);
    campoBusca.addEventListener('keyup', atualizarBusca);
  }

  document.getElementById('btnAbrirCarrinho').addEventListener('click', abrirCarrinho);
  document.getElementById('btnFecharCarrinho').addEventListener('click', fecharCarrinho);
  document.getElementById('btnFecharModal').addEventListener('click', fecharModal);

  const btnIrCheckout = document.getElementById('btnIrCheckout');
  if (btnIrCheckout) btnIrCheckout.addEventListener('click', abrirCheckout);

  const btnFecharCheckout = document.getElementById('btnFecharCheckout');
  if (btnFecharCheckout) btnFecharCheckout.addEventListener('click', fecharCheckout);

  const btnMeusPedidos = document.getElementById('btnMeusPedidos');
  if (btnMeusPedidos) btnMeusPedidos.addEventListener('click', abrirMeusPedidos);

  const btnFecharMeusPedidos = document.getElementById('btnFecharMeusPedidos');
  if (btnFecharMeusPedidos) btnFecharMeusPedidos.addEventListener('click', fecharMeusPedidos);

  const inputCep = document.getElementById('inputCepFrete');
  inputCep.addEventListener('input', () => {
    inputCep.value = formatarCep(inputCep.value);
  });
  inputCep.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      document.getElementById('btnCalcularFrete').click();
    }
  });

  document.getElementById('btnCalcularFrete').addEventListener('click', () => {
    cotarFretePorCep(inputCep.value);
  });

  const chkCpf = document.getElementById('chkCpf');
  if (chkCpf) {
    chkCpf.addEventListener('input', async () => {
      chkCpf.value = formatarCpf(chkCpf.value);
      chkCpf.style.borderColor = '';
      const cpfLimpo = somenteDigitos(chkCpf.value);
      const statusEl = document.getElementById('chkCpfStatus');

      if (cpfLimpo.length < 11) {
        estado.ultimoCpfConsultadoCheckout = '';
        if (statusEl) statusEl.textContent = '';
        return;
      }

      if (!validarCpf(cpfLimpo)) {
        if (statusEl) {
          statusEl.style.color = '#FCA5A5';
          statusEl.textContent = '(CPF inválido)';
        }
        return;
      }

      if (estado.ultimoCpfConsultadoCheckout !== cpfLimpo) {
        estado.ultimoCpfConsultadoCheckout = cpfLimpo;
        await buscarCadastroPorCpfCheckout(cpfLimpo);
      }
    });
  }

  const buscaPedidoCpf = document.getElementById('buscaPedidoCpf');
  if (buscaPedidoCpf) {
    const aplicarMascaraBuscaCpf = () => {
      buscaPedidoCpf.value = formatarCpf(buscaPedidoCpf.value);
      buscaPedidoCpf.style.borderColor = '';
    };
    buscaPedidoCpf.addEventListener('input', aplicarMascaraBuscaCpf);
    buscaPedidoCpf.addEventListener('keyup', aplicarMascaraBuscaCpf);
  }

  const buscaPedidoCodigo = document.getElementById('buscaPedidoCodigo');
  if (buscaPedidoCodigo) {
    buscaPedidoCodigo.addEventListener('input', () => {
      buscaPedidoCodigo.style.borderColor = '';
    });
  }

  const chkWhatsapp = document.getElementById('chkWhatsapp');
  if (chkWhatsapp) {
    chkWhatsapp.addEventListener('input', () => {
      chkWhatsapp.value = formatarWhatsapp(chkWhatsapp.value);
    });
  }

  const chkCep = document.getElementById('chkCep');
  if (chkCep) {
    chkCep.addEventListener('input', async () => {
      chkCep.value = formatarCep(chkCep.value);
      const cepLimpo = somenteDigitos(chkCep.value);
      if (cepLimpo.length === 8) {
        await buscarEnderecoViaCep(cepLimpo);
        await cotarFretePorCep(cepLimpo);
        atualizarResumoCheckout();
      }
    });
  }

  const chkUf = document.getElementById('chkUf');
  if (chkUf) {
    chkUf.addEventListener('input', () => {
      chkUf.value = chkUf.value.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 2);
    });
  }

  const formCheckout = document.getElementById('formCheckout');
  if (formCheckout) {
    formCheckout.addEventListener('submit', submeterPedidoCheckout);
  }

  const formConsultarPedidos = document.getElementById('formConsultarPedidos');
  if (formConsultarPedidos) {
    formConsultarPedidos.addEventListener('submit', consultarPedidosCliente);
  }

  const btnConsultarPedidos = document.getElementById('btnConsultarPedidos');
  if (btnConsultarPedidos) {
    btnConsultarPedidos.addEventListener('click', (e) => {
      e.preventDefault();
      consultarPedidosCliente(e);
    });
  }
}

async function buscarCadastroPorCpfCheckout(cpfLimpo) {
  const statusEl = document.getElementById('chkCpfStatus');
  if (statusEl) {
    statusEl.style.color = 'var(--primary)';
    statusEl.textContent = '(buscando cadastro...)';
  }

  let cadastro = null;

  if (API_BASE_URL) {
    try {
      const resp = await fetch(`${API_BASE_URL}/api/clientes/buscar-cpf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cpf: cpfLimpo })
      });
      const json = await resp.json();
      if (resp.ok && json.ok && json.encontrado && json.cadastro) {
        cadastro = json.cadastro;
      }
    } catch (_) {
      // fallback local abaixo
    }
  }

  if (!cadastro) {
    const locais = JSON.parse(localStorage.getItem('mydoll_pedidos_locais') || '[]');
    const anterior = locais.find(p => somenteDigitos(p.cliente_cpf) === cpfLimpo);
    if (anterior) {
      cadastro = {
        cliente: {
          nome: anterior.cliente_nome || '',
          cpf: cpfLimpo,
          whatsapp: anterior.cliente_whatsapp || '',
          email: anterior.cliente_email || ''
        },
        endereco: anterior.endereco || {
          cep: anterior.cep || '',
          logradouro: anterior.logradouro || '',
          numero: anterior.numero || '',
          complemento: anterior.complemento || '',
          bairro: anterior.bairro || '',
          cidade: anterior.cidade || '',
          uf: anterior.uf || ''
        }
      };
    }
  }

  if (!cadastro) {
    if (statusEl) {
      statusEl.style.color = 'var(--text-muted)';
      statusEl.textContent = '(novo cadastro)';
    }
    return;
  }

  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el && val) el.value = val;
  };

  const cli = cadastro.cliente || {};
  const end = cadastro.endereco || {};

  setVal('chkNome', cli.nome);
  if (cli.whatsapp) setVal('chkWhatsapp', formatarWhatsapp(cli.whatsapp));
  setVal('chkEmail', cli.email);

  const cepLimpo = somenteDigitos(end.cep);
  if (cepLimpo.length === 8) {
    setVal('chkCep', formatarCep(cepLimpo));
  }
  setVal('chkUf', (end.uf || '').toUpperCase());
  setVal('chkLogradouro', end.logradouro);
  setVal('chkNumero', end.numero);
  setVal('chkComplemento', end.complemento);
  setVal('chkBairro', end.bairro);
  setVal('chkCidade', end.cidade);

  if (statusEl) {
    statusEl.style.color = '#10B981';
    statusEl.textContent = '(cadastro localizado!)';
  }

  if (cepLimpo.length === 8) {
    await cotarFretePorCep(cepLimpo);
    atualizarResumoCheckout();
  }
}

async function sincronizarEstoqueTempoReal(listaProdutos) {
  if (!API_BASE_URL || !Array.isArray(listaProdutos) || listaProdutos.length === 0) {
    return listaProdutos.filter(prod => isOrigemHabilitada(prod.origem_tipo));
  }

  try {
    const resp = await fetch(`${API_BASE_URL}/api/produtos/estoque?t=${Date.now()}`);
    if (!resp.ok) {
      return listaProdutos.filter(prod => isOrigemHabilitada(prod.origem_tipo));
    }
    const json = await resp.json();
    if (json.origens_ativas && typeof json.origens_ativas === 'object') {
      estado.origensAtivas = {
        ...estado.origensAtivas,
        ...json.origens_ativas
      };
      aplicarVisibilidadeCartoesOrigens();
    }
    if (!json.ok || !json.estoque) {
      return listaProdutos.filter(prod => isOrigemHabilitada(prod.origem_tipo));
    }

    const mapa = json.estoque;
    return listaProdutos
      .filter(prod => {
        if (!isOrigemHabilitada(prod.origem_tipo)) return false;
        const info = mapa[String(prod.id)];
        return !info || info.ativo !== false;
      })
      .map(prod => {
        const info = mapa[String(prod.id)];
        if (!info) return prod;

        const atualizado = {
          ...prod,
          estoque_qtd: Number(info.estoque_qtd ?? prod.estoque_qtd ?? 0)
        };

        if (Array.isArray(prod.variacoes) && prod.variacoes.length > 0 && info.variacoes) {
          atualizado.variacoes = prod.variacoes.map(v => {
            const qtdVar = info.variacoes[v.tamanho];
            return qtdVar !== undefined
              ? { ...v, estoque_qtd: Number(qtdVar) }
              : v;
          });
        }

        return atualizado;
      });
  } catch (_) {
    return listaProdutos.filter(prod => isOrigemHabilitada(prod.origem_tipo));
  }
}

function sanitizarCarrinhoComEstoqueAtual() {
  if (!Array.isArray(estado.carrinho) || estado.carrinho.length === 0) return;

  let alterou = false;
  const carrinhoAjustado = [];

  for (const item of estado.carrinho) {
    const prod = estado.produtos.find(p => Number(p.id) === Number(item.produto_id));
    if (!prod) {
      carrinhoAjustado.push(item);
      continue;
    }

    if (!isOrigemHabilitada(prod.origem_tipo)) {
      alterou = true;
      continue;
    }

    const disp = obterEstoqueDisponivelProduto(prod, item.variacao_nome || null);
    if (disp <= 0) {
      alterou = true;
      continue;
    }

    if (Number(item.quantidade) > disp) {
      item.quantidade = disp;
      alterou = true;
    }
    carrinhoAjustado.push(item);
  }

  if (alterou) {
    estado.carrinho = carrinhoAjustado;
    salvarCarrinho();
  }
}

async function carregarProdutosDaOrigem(origemKey) {
  const grid = document.getElementById('gridProdutos');
  const guiaIntro = document.getElementById('guiaComprasIntro');
  if (origemKey && !isOrigemHabilitada(origemKey)) {
    mostrarTelaOrigens();
    return;
  }

  if (origemKey === 'AFILIADO') {
    if (guiaIntro) guiaIntro.classList.remove('hidden');
    if (grid) {
      grid.innerHTML = '';
      grid.classList.add('hidden');
    }
  } else {
    if (guiaIntro) guiaIntro.classList.add('hidden');
    if (grid) {
      grid.classList.remove('hidden');
      grid.innerHTML = `<p style="color: var(--text-muted); grid-column: 1 / -1;">Carregando produtos...</p>`;
    }
  }

  try {
    let payload = null;
    const cfg = origemKey ? ORIGENS_CONFIG[origemKey] : null;

    if (cfg && cfg.arquivoJson) {
      const respOrigem = await fetch(`${cfg.arquivoJson}?t=${Date.now()}`);
      if (respOrigem.ok) {
        payload = await respOrigem.json();
      }
    }

    if (!payload) {
      const respGeral = await fetch(`${DATA_JSON_URL}?t=${Date.now()}`);
      if (!respGeral.ok) throw new Error(`HTTP ${respGeral.status}`);
      payload = await respGeral.json();
    }

    let lista = Array.isArray(payload) ? payload : (payload.produtos || []);
    if (origemKey) {
      const filtradosOrigem = lista.filter(p => p.origem_tipo === origemKey);
      if (filtradosOrigem.length > 0 || (payload && payload.origem_tipo === origemKey)) {
        lista = filtradosOrigem;
      }
    } else {
      lista = lista.filter(p => isOrigemHabilitada(p.origem_tipo));
    }

    estado.geradoEm = payload.gerado_em || null;
    const listaComEstoqueReal = await sincronizarEstoqueTempoReal(lista);

    estado.produtos = [...listaComEstoqueReal].sort(
      (a, b) => Number(Boolean(b.destaque)) - Number(Boolean(a.destaque))
    );

    sanitizarCarrinhoComEstoqueAtual();
    renderizarVitrine();
  } catch (err) {
    console.error('Erro ao carregar produtos:', err);
    if (grid && origemKey !== 'AFILIADO') {
      grid.innerHTML = `<p style="color: var(--text-muted); grid-column: 1 / -1;">Catálogo em atualização. Tente novamente em instantes.</p>`;
    }
  }
}

function formatarMoeda(valor) {
  return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function obterEstoqueDisponivelProduto(prod, tamanhoEscolhido = null) {
  if (!prod) return 0;
  if (prod.origem_tipo === 'AFILIADO') return 9999;

  if (Array.isArray(prod.variacoes) && prod.variacoes.length > 0) {
    if (tamanhoEscolhido) {
      const varObj = prod.variacoes.find(v => v.tamanho === tamanhoEscolhido);
      return varObj ? Math.max(0, Number(varObj.estoque_qtd) || 0) : 0;
    }
    return prod.variacoes.reduce((acc, v) => acc + Math.max(0, Number(v.estoque_qtd) || 0), 0);
  }

  return Math.max(0, Number(prod.estoque_qtd) || 0);
}

function obterEstadoCompraProduto(prod) {
  const temVariacoes = Array.isArray(prod.variacoes) && prod.variacoes.length > 0;
  const estoqueTotal = obterEstoqueDisponivelProduto(prod, null);
  const esgotado = prod.origem_tipo !== 'AFILIADO' && estoqueTotal <= 0;
  const semPreco = prod.preco === null || prod.preco === undefined || Number(prod.preco) <= 0;

  let varAtivaObj = null;
  let varEscolhida = null;

  if (temVariacoes) {
    varEscolhida = estado.variacoesEscolhidas[prod.id] ||
      (prod.variacoes.find(v => Number(v.estoque_qtd) > 0) || prod.variacoes[0]).tamanho;
    estado.variacoesEscolhidas[prod.id] = varEscolhida;
    varAtivaObj = prod.variacoes.find(v => v.tamanho === varEscolhida) || null;
  }

  const estoqueSelecionado = temVariacoes
    ? obterEstoqueDisponivelProduto(prod, varEscolhida)
    : estoqueTotal;

  const precoEfetivo = (varAtivaObj && varAtivaObj.preco_override !== null && varAtivaObj.preco_override !== undefined)
    ? varAtivaObj.preco_override
    : prod.preco;

  return { esgotado, semPreco, varEscolhida, varAtivaObj, precoEfetivo, estoqueSelecionado };
}

function renderizarVitrine() {
  const grid = document.getElementById('gridProdutos');
  const tituloSecao = document.getElementById('tituloSecao');
  const guiaIntro = document.getElementById('guiaComprasIntro');
  const contadorEl = document.getElementById('contadorProdutos');
  const termo = estado.termoBusca;
  const isGuiaCompras = estado.origemSelecionada === 'AFILIADO';
  const exibirSomenteIntroGuia = isGuiaCompras && estado.filtroCategoria === 'TODAS' && !termo;
  const nomeOrigem = estado.origemSelecionada && ORIGENS_CONFIG[estado.origemSelecionada]
    ? ORIGENS_CONFIG[estado.origemSelecionada].titulo
    : 'Catálogo de Produtos';

  if (guiaIntro) {
    guiaIntro.classList.toggle('hidden', !exibirSomenteIntroGuia);
  }

  if (tituloSecao) {
    const headerVitrine = tituloSecao.closest('.vitrine-header');
    if (exibirSomenteIntroGuia) {
      tituloSecao.textContent = '';
      tituloSecao.classList.add('hidden');
      if (headerVitrine) headerVitrine.classList.add('hidden');
    } else {
      tituloSecao.classList.remove('hidden');
      if (headerVitrine) headerVitrine.classList.remove('hidden');

      if (estado.filtroCategoria !== 'TODAS') {
        tituloSecao.textContent = isGuiaCompras
          ? estado.filtroCategoria
          : `${nomeOrigem} — ${estado.filtroCategoria}`;
      } else if (termo) {
        tituloSecao.textContent = `Resultado da busca: "${termo}"`;
      } else {
        tituloSecao.textContent = nomeOrigem;
      }
    }
  }

  if (exibirSomenteIntroGuia) {
    if (contadorEl) {
      contadorEl.textContent = '';
      contadorEl.classList.add('hidden');
    }
    if (grid) {
      grid.innerHTML = '';
      grid.classList.add('hidden');
    }
    return;
  }

  if (contadorEl) contadorEl.classList.remove('hidden');
  if (grid) grid.classList.remove('hidden');

  const filtrados = estado.produtos.filter(p => {
    if (!isOrigemHabilitada(p.origem_tipo)) return false;
    const matchCat = estado.filtroCategoria === 'TODAS' || p.categoria === estado.filtroCategoria;
    if (!matchCat) return false;
    if (!termo) return true;

    const textoIndexado = normalizarTexto(
      `${p.titulo || ''} ${p.sku || ''} ${p.categoria || ''} ${p.tamanho_boneca || ''} ${p.material || ''}`
    );
    return textoIndexado.includes(termo);
  });

  if (contadorEl) {
    contadorEl.textContent = `${filtrados.length} ${filtrados.length === 1 ? 'item' : 'itens'}`;
  }

  if (filtrados.length === 0) {
    grid.innerHTML = `<p style="color: var(--text-muted); grid-column: 1 / -1;">Nenhum produto encontrado para esta seleção ou pesquisa.</p>`;
    return;
  }

  grid.innerHTML = filtrados.map(prod => montarCardProduto(prod)).join('');
}

function montarCardProduto(prod) {
  const { esgotado, semPreco, varEscolhida, precoEfetivo } = obterEstadoCompraProduto(prod);
  const imgPrincipal = prod.imagem || (prod.imagens && prod.imagens[0]) || 'assets/logo/logo_android.png';
  const isAfiliado = prod.origem_tipo === 'AFILIADO';

  let badgeHtml = '';
  if (prod.origem_tipo === 'MYDOLL_DTF') {
    badgeHtml = `<span class="badge-origem badge-dtf">Personalizável</span>`;
  } else if (isAfiliado) {
    badgeHtml = '';
  } else {
    badgeHtml = `<span class="badge-origem badge-proprio">${prod.destaque ? '★ Destaque' : 'Pronta Entrega'}</span>`;
  }

  let variacoesHtml = '';
  if (prod.variacoes && prod.variacoes.length > 0) {
    variacoesHtml = `
      <div class="card-variacoes">
        ${prod.variacoes.map(v => `
          <button type="button"
            title="${v.medida_boneca || v.tamanho}"
            class="var-pill ${v.tamanho === varEscolhida ? 'selected' : ''} ${Number(v.estoque_qtd) <= 0 ? 'sem-estoque' : ''}"
            ${Number(v.estoque_qtd) <= 0 ? 'disabled' : ''}
            onclick="selecionarVariacao(${prod.id}, '${v.tamanho}')">
            ${v.tamanho}
          </button>
        `).join('')}
      </div>
    `;
  }

  let precoHtml = '';
  if (esgotado) {
    precoHtml = `<div class="card-price" style="color:var(--text-muted); font-size:0.86rem;">Esgotado</div>`;
  } else if (semPreco) {
    precoHtml = isAfiliado ? '' : `<div class="card-price consulta">Preço em definição</div>`;
  } else {
    precoHtml = `<div class="card-price">${formatarMoeda(precoEfetivo)}</div>`;
  }

  const metaHtml = isAfiliado
    ? ''
    : `<div class="card-meta">
         <span>${prod.categoria}</span>
         <span>SKU: ${prod.sku}</span>
       </div>`;

  const qtdFotos = prod.imagens ? prod.imagens.length : 0;

  return `
    <article class="card-produto">
      <div class="card-thumb" onclick="abrirDetalhes(${prod.id})">
        ${badgeHtml}
        <img src="${imgPrincipal}" alt="${prod.titulo}" loading="lazy" style="${esgotado ? 'opacity:0.45;' : ''}">
        ${!isAfiliado && qtdFotos > 1 && !esgotado ? `<span style="position:absolute; bottom:6px; right:6px; background:rgba(15,17,21,0.82); color:#FFFFFF; font-size:0.68rem; padding:2px 6px; border-radius:5px; border:1px solid var(--border-subtle);">+${qtdFotos - 1} fotos</span>` : ''}
        ${esgotado ? '<div class="badge-esgotado">ESGOTADO</div>' : ''}
      </div>
      <div class="card-body">
        ${metaHtml}
        <h3 class="card-title" onclick="abrirDetalhes(${prod.id})">${prod.titulo}</h3>
        <div class="card-compat" title="${prod.tamanho_boneca || ''}">${prod.tamanho_boneca || ''}</div>
        ${variacoesHtml}
        ${precoHtml ? `<div class="card-footer">${precoHtml}</div>` : ''}
      </div>
    </article>
  `;
}

window.selecionarVariacao = function (produtoId, tamanho, atualizarModal = false) {
  estado.variacoesEscolhidas[produtoId] = tamanho;
  renderizarVitrine();
  if (atualizarModal) {
    abrirDetalhes(produtoId, false);
  }
};

window.abrirAfiliado = async function (produtoId) {
  const prod = estado.produtos.find(p => p.id === produtoId);
  if (!prod) return;

  if (API_BASE_URL) {
    fetch(`${API_BASE_URL}/api/afiliados/clique`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        produto_id: prod.id,
        sku: prod.sku,
        plataforma_afiliado: prod.plataforma_afiliado
      })
    }).catch(() => {});
  }
  window.open(prod.link_afiliado, '_blank', 'noopener');
};

window.adicionarCarrinho = function (produtoId) {
  const prod = estado.produtos.find(p => p.id === produtoId);
  if (!prod || !isOrigemHabilitada(prod.origem_tipo)) return;

  const { esgotado, semPreco, estoqueSelecionado } = obterEstadoCompraProduto(prod);
  if (esgotado || semPreco || estoqueSelecionado <= 0) return;

  const tamanhoEscolhido = estado.variacoesEscolhidas[prod.id] || null;
  const variacaoObj = (prod.variacoes && tamanhoEscolhido)
    ? prod.variacoes.find(v => v.tamanho === tamanhoEscolhido)
    : null;

  const precoUnit = (variacaoObj && variacaoObj.preco_override !== null && variacaoObj.preco_override !== undefined)
    ? Number(variacaoObj.preco_override)
    : Number(prod.preco);

  const inputPersModal = document.getElementById(`modal-pers-${prod.id}`);
  const personalizacao = inputPersModal ? inputPersModal.value.trim() : '';

  const chaveItem = `${prod.id}-${tamanhoEscolhido || 'base'}-${personalizacao}`;
  const existente = estado.carrinho.find(i => i.chave === chaveItem);

  const qtdJaNoCarrinho = estado.carrinho
    .filter(i => Number(i.produto_id) === Number(prod.id) && (i.variacao_nome || null) === tamanhoEscolhido)
    .reduce((acc, i) => acc + Number(i.quantidade || 0), 0);

  if (qtdJaNoCarrinho >= estoqueSelecionado) {
    alert(`Estoque máximo atingido para este item (${estoqueSelecionado} unidade(s) disponível(is)).`);
    return;
  }

  if (existente) {
    existente.quantidade += 1;
  } else {
    estado.carrinho.push({
      chave: chaveItem,
      produto_id: prod.id,
      sku: prod.sku,
      titulo: prod.titulo,
      variacao_nome: tamanhoEscolhido || '',
      personalizacao_texto: personalizacao,
      peso_gramas: prod.peso_gramas || 250,
      preco_unitario: precoUnit,
      quantidade: 1
    });
  }

  salvarCarrinho();
  executarFechamentoModalVisual();
  if (pilhaHistoricoSpa.length > 0 && pilhaHistoricoSpa[pilhaHistoricoSpa.length - 1].tela === 'produto') {
    pilhaHistoricoSpa[pilhaHistoricoSpa.length - 1] = { tela: 'carrinho' };
    renderizarCarrinho();
    document.getElementById('drawerCarrinho').classList.remove('hidden');
  } else {
    abrirCarrinho();
  }
};

function salvarCarrinho() {
  localStorage.setItem('mydoll_carrinho', JSON.stringify(estado.carrinho));
  atualizarBadgeCarrinho();
}

function atualizarBadgeCarrinho() {
  const totalQtd = estado.carrinho.reduce((acc, item) => acc + item.quantidade, 0);
  document.getElementById('badgeCarrinho').textContent = totalQtd;
}

function abrirCarrinho() {
  renderizarCarrinho();
  const drawer = document.getElementById('drawerCarrinho');
  if (drawer && drawer.classList.contains('hidden')) {
    registrarPassoHistorico('carrinho');
  }
  if (drawer) drawer.classList.remove('hidden');
}

function fecharCarrinho() {
  const drawer = document.getElementById('drawerCarrinho');
  const estavaAberto = drawer && !drawer.classList.contains('hidden');
  executarFechamentoCarrinhoVisual();
  if (estavaAberto && pilhaHistoricoSpa.length > 0 && pilhaHistoricoSpa[pilhaHistoricoSpa.length - 1].tela === 'carrinho') {
    sincronizarVoltarHistorico(1);
  }
}

function renderizarCarrinho() {
  const container = document.getElementById('listaItensCarrinho');
  const btnIrCheckout = document.getElementById('btnIrCheckout');

  if (estado.carrinho.length === 0) {
    container.innerHTML = `<p style="color: var(--text-muted); text-align:center; margin-top: 24px;">Seu carrinho está vazio.</p>`;
    document.getElementById('valorSubtotal').textContent = 'R$ 0,00';
    document.getElementById('valorTotalCarrinho').textContent = 'R$ 0,00';
    if (btnIrCheckout) btnIrCheckout.disabled = true;
    return;
  }

  if (btnIrCheckout) btnIrCheckout.disabled = false;

  container.innerHTML = estado.carrinho.map((item, idx) => `
    <div class="carrinho-item">
      <div style="flex:1;">
        <strong style="font-size:0.86rem; display:block;">${item.titulo}</strong>
        <span style="font-size:0.76rem; color:var(--text-muted);">
          ${item.variacao_nome ? `Tam: ${item.variacao_nome} • ` : ''}Unit.: ${formatarMoeda(item.preco_unitario)}
          ${item.personalizacao_texto ? `<br>Estampa: "${item.personalizacao_texto}"` : ''}
        </span>
        <div class="carrinho-item-controles">
          <div class="qtd-stepper">
            <button type="button" class="qtd-btn" aria-label="Diminuir quantidade" onclick="alterarQuantidadeItem(${idx}, -1)">−</button>
            <span class="qtd-valor">${item.quantidade}</span>
            <button type="button" class="qtd-btn" aria-label="Aumentar quantidade" onclick="alterarQuantidadeItem(${idx}, 1)">+</button>
          </div>
          <button type="button" class="btn-danger-mini" onclick="removerItemCarrinho(${idx})">Excluir</button>
        </div>
      </div>
      <div style="text-align:right; flex-shrink:0;">
        <strong style="color:var(--primary); font-size:0.9rem; display:block;">${formatarMoeda(item.preco_unitario * item.quantidade)}</strong>
      </div>
    </div>
  `).join('');

  atualizarTotaisCarrinho();
}

window.alterarQuantidadeItem = async function (index, delta) {
  const item = estado.carrinho[index];
  if (!item) return;

  const novaQtd = Number(item.quantidade) + delta;
  if (novaQtd <= 0) {
    estado.carrinho.splice(index, 1);
  } else {
    if (delta > 0) {
      const prod = estado.produtos.find(p => Number(p.id) === Number(item.produto_id));
      if (prod) {
        const disp = obterEstoqueDisponivelProduto(prod, item.variacao_nome || null);
        if (novaQtd > disp) {
          alert(`Estoque máximo disponível para este item: ${disp} unidade(s).`);
          return;
        }
      }
    }
    item.quantidade = novaQtd;
  }

  salvarCarrinho();

  if (estado.carrinho.length === 0) {
    estado.freteSelecionado = null;
    renderizarCarrinho();
    fecharCheckout();
    return;
  }

  if (estado.cepCotado && estado.cepCotado.length === 8) {
    await cotarFretePorCep(estado.cepCotado);
  }

  renderizarCarrinho();
  const modalChk = document.getElementById('modalCheckout');
  if (modalChk && !modalChk.classList.contains('hidden')) {
    atualizarResumoCheckout();
  }
};

window.removerItemCarrinho = async function (index) {
  estado.carrinho.splice(index, 1);
  salvarCarrinho();

  if (estado.carrinho.length === 0) {
    estado.freteSelecionado = null;
    renderizarCarrinho();
    fecharCheckout();
    return;
  }

  if (estado.cepCotado && estado.cepCotado.length === 8) {
    await cotarFretePorCep(estado.cepCotado);
  }

  renderizarCarrinho();
  const modalChk = document.getElementById('modalCheckout');
  if (modalChk && !modalChk.classList.contains('hidden')) {
    atualizarResumoCheckout();
  }
};

function calcularPesoTotalCarrinho() {
  return estado.carrinho.reduce((acc, i) => acc + ((Number(i.peso_gramas) || 250) * i.quantidade), 0);
}

function calcularSubtotalCarrinho() {
  return estado.carrinho.reduce((acc, i) => acc + (i.preco_unitario * i.quantidade), 0);
}

function atualizarTotaisCarrinho() {
  const subtotal = calcularSubtotalCarrinho();
  const frete = estado.freteSelecionado ? Number(estado.freteSelecionado.valor) : 0;
  document.getElementById('valorSubtotal').textContent = formatarMoeda(subtotal);
  document.getElementById('valorFreteResumo').textContent = estado.freteSelecionado ? formatarMoeda(frete) : 'A calcular';
  document.getElementById('valorTotalCarrinho').textContent = formatarMoeda(subtotal + frete);
}

function calcularFreteLocalFallback(cepLimpo, pesoGramas) {
  const prefixo = parseInt(cepLimpo.slice(0, 2), 10);
  const pesoKg = Math.max(0.2, pesoGramas / 1000);
  let base = 24.90;
  let prazo = 7;
  let servico = 'PAC (Centro-Oeste)';

  if (prefixo >= 1 && prefixo <= 19) {
    base = 14.90;
    prazo = 3;
    servico = 'Envio Expresso Estadual (SP)';
  } else if ((prefixo >= 20 && prefixo <= 39) || (prefixo >= 80 && prefixo <= 99)) {
    base = 19.90;
    prazo = 5;
    servico = 'PAC / Envio Regional (Sul/Sudeste)';
  } else if (prefixo >= 40 && prefixo <= 69) {
    base = 29.90;
    prazo = 9;
    servico = 'PAC (Norte/Nordeste)';
  }

  const adicional = Math.max(0, Math.floor((pesoKg - 0.5) * 4)) * 1.50;
  return {
    servico,
    prazo_dias: prazo,
    valor: Number((base + adicional).toFixed(2))
  };
}

async function cotarFretePorCep(cepBruto) {
  const cep = somenteDigitos(cepBruto);
  const box = document.getElementById('resultadoFrete');
  if (cep.length !== 8) {
    if (box) box.textContent = 'Informe um CEP válido com 8 dígitos.';
    return null;
  }

  const pesoTotal = calcularPesoTotalCarrinho() || 300;
  let cotacao = null;

  if (API_BASE_URL) {
    try {
      const resp = await fetch(`${API_BASE_URL}/api/frete/cotar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cep, peso_gramas: pesoTotal })
      });
      const json = await resp.json();
      if (resp.ok && json.ok) {
        cotacao = json.cotacao;
      }
    } catch (_) {
      // fallback local abaixo
    }
  }

  if (!cotacao) {
    cotacao = calcularFreteLocalFallback(cep, pesoTotal);
  }

  estado.freteSelecionado = cotacao;
  estado.cepCotado = cep;

  const inputDrawer = document.getElementById('inputCepFrete');
  if (inputDrawer) inputDrawer.value = formatarCep(cep);

  if (box) {
    box.textContent = `${cotacao.servico} — ${formatarMoeda(cotacao.valor)} (até ${cotacao.prazo_dias} dias úteis)`;
  }
  atualizarTotaisCarrinho();
  return cotacao;
}

async function buscarEnderecoViaCep(cep) {
  try {
    const resp = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
    if (!resp.ok) return;
    const data = await resp.json();
    if (data.erro) return;

    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el && val) el.value = val;
    };
    setVal('chkLogradouro', data.logradouro);
    setVal('chkBairro', data.bairro);
    setVal('chkCidade', data.localidade);
    setVal('chkUf', data.uf);

    const numEl = document.getElementById('chkNumero');
    if (numEl) numEl.focus();
  } catch (_) {
    // Usuário pode preencher manualmente caso ViaCEP falhe
  }
}

function limparDestaquesErroCheckout() {
  document.querySelectorAll('#formCheckout input').forEach((inp) => {
    inp.style.borderColor = '';
  });
}

function abrirCheckout() {
  if (estado.carrinho.length === 0) return;

  executarFechamentoCarrinhoVisual();
  const modal = document.getElementById('modalCheckout');
  if (!modal) return;

  if (pilhaHistoricoSpa.length > 0 && pilhaHistoricoSpa[pilhaHistoricoSpa.length - 1].tela === 'carrinho') {
    pilhaHistoricoSpa[pilhaHistoricoSpa.length - 1] = { tela: 'checkout' };
  } else if (modal.classList.contains('hidden')) {
    registrarPassoHistorico('checkout');
  }

  limparDestaquesErroCheckout();
  const erroBox = document.getElementById('checkoutErroBox');
  if (erroBox) {
    erroBox.textContent = '';
    erroBox.classList.add('hidden');
  }

  const chkCep = document.getElementById('chkCep');
  if (chkCep && estado.cepCotado && !chkCep.value) {
    chkCep.value = formatarCep(estado.cepCotado);
    buscarEnderecoViaCep(estado.cepCotado);
  }

  atualizarResumoCheckout();
  modal.classList.remove('hidden');

  const chkCpf = document.getElementById('chkCpf');
  if (chkCpf) chkCpf.focus();
}

function fecharCheckout() {
  const modal = document.getElementById('modalCheckout');
  const estavaAberto = modal && !modal.classList.contains('hidden');
  executarFechamentoCheckoutVisual();
  if (estavaAberto && pilhaHistoricoSpa.length > 0 && pilhaHistoricoSpa[pilhaHistoricoSpa.length - 1].tela === 'checkout') {
    sincronizarVoltarHistorico(1);
  }
}

function atualizarResumoCheckout() {
  const listaBox = document.getElementById('checkoutResumoItens');
  if (listaBox) {
    listaBox.innerHTML = estado.carrinho.map((item, idx) => `
      <div class="checkout-item-card">
        <div class="checkout-item-linha">
          <span>${item.titulo}${item.variacao_nome ? ` (${item.variacao_nome})` : ''}</span>
          <strong style="color:var(--primary); flex-shrink:0;">${formatarMoeda(item.preco_unitario * item.quantidade)}</strong>
        </div>
        <div class="checkout-item-acoes">
          <div class="qtd-stepper">
            <button type="button" class="qtd-btn" aria-label="Diminuir quantidade" onclick="alterarQuantidadeItem(${idx}, -1)">−</button>
            <span class="qtd-valor">${item.quantidade}</span>
            <button type="button" class="qtd-btn" aria-label="Aumentar quantidade" onclick="alterarQuantidadeItem(${idx}, 1)">+</button>
          </div>
          <button type="button" class="btn-danger-mini" onclick="removerItemCarrinho(${idx})">Excluir</button>
        </div>
      </div>
    `).join('');
  }

  const subtotal = calcularSubtotalCarrinho();
  const frete = estado.freteSelecionado ? Number(estado.freteSelecionado.valor) : 0;
  const total = subtotal + frete;

  document.getElementById('chkSubtotal').textContent = formatarMoeda(subtotal);
  document.getElementById('chkFreteLabel').textContent = estado.freteSelecionado
    ? `Frete (${estado.freteSelecionado.servico})`
    : 'Frete';
  document.getElementById('chkFreteValor').textContent = estado.freteSelecionado
    ? formatarMoeda(frete)
    : 'Informe o CEP';
  document.getElementById('chkTotal').textContent = formatarMoeda(total);
}

async function submeterPedidoCheckout(e) {
  e.preventDefault();
  const erroBox = document.getElementById('checkoutErroBox');
  const btnConfirmar = document.getElementById('btnConfirmarPedido');

  limparDestaquesErroCheckout();
  erroBox.classList.add('hidden');

  const apontarErroCampo = (campoId, mensagem) => {
    erroBox.textContent = mensagem;
    erroBox.classList.remove('hidden');
    if (campoId) {
      const el = document.getElementById(campoId);
      if (el) {
        el.style.borderColor = '#EF4444';
        el.focus();
      }
    }
  };

  if (estado.carrinho.length === 0) {
    apontarErroCampo(null, 'Seu carrinho está vazio.');
    return;
  }

  const cpf = somenteDigitos(document.getElementById('chkCpf').value);
  const nome = document.getElementById('chkNome').value.trim();
  const whatsapp = somenteDigitos(document.getElementById('chkWhatsapp').value);
  const email = document.getElementById('chkEmail').value.trim().toLowerCase();
  const cep = somenteDigitos(document.getElementById('chkCep').value);
  const uf = document.getElementById('chkUf').value.trim().toUpperCase();
  const logradouro = document.getElementById('chkLogradouro').value.trim();
  const numero = document.getElementById('chkNumero').value.trim();
  const complemento = document.getElementById('chkComplemento').value.trim();
  const bairro = document.getElementById('chkBairro').value.trim();
  const cidade = document.getElementById('chkCidade').value.trim();
  const formaPagamento = 'PAGSEGURO';

  if (!validarCpf(cpf)) {
    apontarErroCampo('chkCpf', 'CPF inválido. Verifique os 11 dígitos digitados.');
    return;
  }

  if (nome.length < 3 || !nome.includes(' ')) {
    apontarErroCampo('chkNome', 'Informe seu nome e sobrenome completos.');
    return;
  }

  if (whatsapp.length < 10 || whatsapp.length > 11) {
    apontarErroCampo('chkWhatsapp', 'WhatsApp inválido. Informe o DDD + número com 10 ou 11 dígitos.');
    return;
  }

  if (!validarEmail(email)) {
    apontarErroCampo('chkEmail', 'E-mail inválido. Informe no formato nome@dominio.com.');
    return;
  }

  if (cep.length !== 8) {
    apontarErroCampo('chkCep', 'CEP inválido. Informe os 8 dígitos do CEP de entrega.');
    return;
  }

  if (uf.length !== 2) {
    apontarErroCampo('chkUf', 'Informe a sigla do Estado (UF) com 2 letras.');
    return;
  }

  if (!logradouro) {
    apontarErroCampo('chkLogradouro', 'Informe o nome da rua ou avenida.');
    return;
  }

  if (!numero) {
    apontarErroCampo('chkNumero', 'Informe o número do endereço de entrega.');
    return;
  }

  if (!bairro) {
    apontarErroCampo('chkBairro', 'Informe o bairro de entrega.');
    return;
  }

  if (!cidade) {
    apontarErroCampo('chkCidade', 'Informe a cidade de entrega.');
    return;
  }

  if (!estado.freteSelecionado || estado.cepCotado !== cep) {
    await cotarFretePorCep(cep);
    atualizarResumoCheckout();
  }

  btnConfirmar.disabled = true;
  btnConfirmar.textContent = 'Registrando pedido...';

  const payload = {
    cliente: { nome, cpf, whatsapp, email },
    endereco: { cep, logradouro, numero, complemento, bairro, cidade, uf },
    forma_pagamento: formaPagamento,
    itens: estado.carrinho
  };

  let pedidoConfirmado = null;

  if (API_BASE_URL) {
    try {
      const resp = await fetch(`${API_BASE_URL}/api/pedidos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await resp.json();
      if (!resp.ok || !json.ok) {
        btnConfirmar.disabled = false;
        btnConfirmar.textContent = 'Confirmar Pedido e Ir para PagSeguro';
        apontarErroCampo(null, json.erro || 'Não foi possível concluir o pedido.');
        return;
      }
      pedidoConfirmado = json.pedido;
    } catch (_) {
      // Fallback local caso o servidor esteja temporariamente inacessível
    }
  }

  if (!pedidoConfirmado) {
    const subtotal = calcularSubtotalCarrinho();
    const freteVal = estado.freteSelecionado ? Number(estado.freteSelecionado.valor) : 0;
    const agora = new Date();
    const dataFmt = agora.toLocaleDateString('pt-BR') + ' ' + agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const randHex = Math.random().toString(16).substring(2, 6).toUpperCase();

    pedidoConfirmado = {
      codigo_pedido: `CDB-${agora.getFullYear()}${String(agora.getMonth() + 1).padStart(2, '0')}${String(agora.getDate()).padStart(2, '0')}-${randHex}`,
      cliente_nome: nome,
      cliente_cpf: cpf,
      cliente_whatsapp: whatsapp,
      cliente_email: email,
      endereco: { cep, logradouro, numero, complemento, bairro, cidade, uf },
      status: 'AGUARDANDO_PAGAMENTO',
      status_label: 'Aguardando Pagamento',
      forma_pagamento: formaPagamento,
      valor_subtotal: subtotal,
      valor_frete: freteVal,
      valor_total: Number((subtotal + freteVal).toFixed(2)),
      frete_servico: estado.freteSelecionado ? estado.freteSelecionado.servico : 'PAC',
      codigo_rastreio: '',
      link_pagseguro: '',
      cidade_uf: `${cidade}/${uf}`,
      criado_em: dataFmt,
      itens: estado.carrinho.map(i => ({ ...i }))
    };

    estado.pedidosLocais.unshift(pedidoConfirmado);
    localStorage.setItem('mydoll_pedidos_locais', JSON.stringify(estado.pedidosLocais));
  }

  estado.carrinho = [];
  estado.freteSelecionado = null;
  salvarCarrinho();

  if (estado.catalogoAberto) {
    estado.produtos = await sincronizarEstoqueTempoReal(estado.produtos);
    renderizarVitrine();
  }

  renderizarConfirmacaoPedido(pedidoConfirmado);
}

function renderizarConfirmacaoPedido(pedido) {
  const container = document.getElementById('checkoutConteudo');
  const linkPagSeguro = String(pedido.link_pagseguro || '').trim();

  const acaoPagSeguroHtml = linkPagSeguro
    ? `
      <span style="font-size:0.84rem; color:#E2E8F0; line-height:1.45;">
        Clique no botão abaixo para concluir o pagamento (Pix, Cartão de Crédito ou Boleto) no ambiente protegido do <strong>PagSeguro</strong>:
      </span>
      <div style="margin-top:4px;">
        <a href="${linkPagSeguro}" target="_blank" rel="noopener" class="btn-primary" style="display:inline-flex; align-items:center; justify-content:center; padding:11px 18px; text-decoration:none; font-size:0.92rem;">
          Pagar Agora via PagSeguro ↗
        </a>
      </div>
    `
    : `
      <span style="font-size:0.82rem; color:var(--text-muted); line-height:1.45;">
        Seu pedido foi registrado com sucesso. Em instantes enviaremos o link oficial de pagamento <strong>PagSeguro</strong> (Pix, Cartão ou Boleto) no e-mail e WhatsApp informados.
      </span>
    `;

  const blocoPagamento = `
    <div class="pix-box-confirmacao">
      <strong style="color:var(--primary); font-size:0.96rem;">Pagamento Seguro via PagSeguro — ${formatarMoeda(pedido.valor_total)}</strong>
      ${acaoPagSeguroHtml}
    </div>
  `;

  container.innerHTML = `
    <span class="checkout-eyebrow">Pedido Registrado com Sucesso</span>
    <h2 style="font-size:1.3rem; margin-bottom:6px;">Pedido ${pedido.codigo_pedido}</h2>
    <p style="color:var(--text-muted); font-size:0.86rem;">
      Guarde o número do seu pedido. Enviamos uma cópia para o seu e-mail e você também pode acompanhar o andamento clicando em <strong>Meus Pedidos</strong>.
    </p>
    ${blocoPagamento}
    <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:12px;">
      <button type="button" class="btn-secondary" onclick="executarFechamentoCheckoutVisual(); abrirMeusPedidos();">Acompanhar em Meus Pedidos</button>
      <button type="button" class="btn-primary" onclick="voltarPaginaInicial()">← Voltar para a Página Inicial</button>
    </div>
  `;
}

function abrirMeusPedidos() {
  const modal = document.getElementById('modalMeusPedidos');
  if (!modal) return;

  if (pilhaHistoricoSpa.length > 0 && pilhaHistoricoSpa[pilhaHistoricoSpa.length - 1].tela === 'checkout') {
    pilhaHistoricoSpa[pilhaHistoricoSpa.length - 1] = { tela: 'pedidos' };
  } else if (modal.classList.contains('hidden')) {
    registrarPassoHistorico('pedidos');
  }

  const inputCpf = document.getElementById('buscaPedidoCpf');
  const inputCod = document.getElementById('buscaPedidoCodigo');
  const box = document.getElementById('listaPedidosResultado');

  if (inputCpf) {
    inputCpf.value = '';
    inputCpf.style.borderColor = '';
  }
  if (inputCod) {
    inputCod.value = '';
    inputCod.style.borderColor = '';
  }
  if (box) {
    box.innerHTML = `
      <p style="color:var(--text-muted); font-size:0.86rem;">
        Informe o <strong>CPF utilizado na compra</strong> ou o <strong>Nº do Pedido</strong> para visualizar o status e o código de rastreio.
      </p>
    `;
  }

  modal.classList.remove('hidden');
  if (inputCpf) inputCpf.focus();
}

function fecharMeusPedidos() {
  const modal = document.getElementById('modalMeusPedidos');
  const estavaAberto = modal && !modal.classList.contains('hidden');
  executarFechamentoMeusPedidosVisual();
  if (estavaAberto && pilhaHistoricoSpa.length > 0 && pilhaHistoricoSpa[pilhaHistoricoSpa.length - 1].tela === 'pedidos') {
    sincronizarVoltarHistorico(1);
  }
}

async function consultarPedidosCliente(e) {
  if (e) e.preventDefault();
  const inputCpf = document.getElementById('buscaPedidoCpf');
  const inputCod = document.getElementById('buscaPedidoCodigo');
  const box = document.getElementById('listaPedidosResultado');

  const cpfRaw = inputCpf ? inputCpf.value.trim() : '';
  const cpf = somenteDigitos(cpfRaw);
  const codigoPedido = inputCod ? inputCod.value.trim().toUpperCase() : '';

  if (inputCpf) inputCpf.style.borderColor = '';
  if (inputCod) inputCod.style.borderColor = '';

  if (!cpf && !codigoPedido) {
    if (inputCpf) {
      inputCpf.style.borderColor = '#EF4444';
      inputCpf.focus();
    }
    box.innerHTML = `<p style="color:#FCA5A5; font-size:0.85rem;">Informe o CPF do comprador ou o Nº do Pedido para consultar.</p>`;
    return;
  }

  if (cpf && !validarCpf(cpf)) {
    if (inputCpf) {
      inputCpf.style.borderColor = '#EF4444';
      inputCpf.focus();
    }
    box.innerHTML = `<p style="color:#FCA5A5; font-size:0.85rem;">CPF inválido. Verifique os 11 dígitos digitados.</p>`;
    return;
  }

  box.innerHTML = `<p style="color:var(--text-muted); font-size:0.85rem;">Buscando pedidos...</p>`;

  let pedidosEncontrados = null;

  if (API_BASE_URL) {
    try {
      const resp = await fetch(`${API_BASE_URL}/api/pedidos/consultar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cpf, codigo_pedido: codigoPedido })
      });
      const json = await resp.json();
      if (resp.ok && json.ok) {
        pedidosEncontrados = json.pedidos;
      }
    } catch (_) {
      // fallback local abaixo
    }
  }

  if (!pedidosEncontrados) {
    estado.pedidosLocais = JSON.parse(localStorage.getItem('mydoll_pedidos_locais') || '[]');
    pedidosEncontrados = estado.pedidosLocais.filter(p => {
      const matchCpf = !cpf || somenteDigitos(p.cliente_cpf) === cpf;
      const matchCod = !codigoPedido || (p.codigo_pedido || '').toUpperCase() === codigoPedido;
      return matchCpf && matchCod;
    });
  }

  if (!pedidosEncontrados || pedidosEncontrados.length === 0) {
    box.innerHTML = `<p style="color:var(--text-muted); font-size:0.86rem;">Nenhum pedido encontrado para os dados informados.</p>`;
    return;
  }

  box.innerHTML = pedidosEncontrados.map(p => `
    <div class="pedido-card-item">
      <div class="pedido-card-topo">
        <strong>${p.codigo_pedido} <span style="color:var(--text-muted); font-weight:400; font-size:0.78rem;">• ${p.criado_em}</span></strong>
        <span class="status-pill">${p.status_label || p.status}</span>
      </div>
      <div style="font-size:0.8rem; color:var(--text-muted);">
        Pagamento: <strong style="color:#FFFFFF;">${p.forma_pagamento}</strong> •
        Total: <strong style="color:var(--primary);">${formatarMoeda(p.valor_total)}</strong>
        ${p.codigo_rastreio ? ` • Rastreio: <strong style="color:#10B981;">${p.codigo_rastreio}</strong>` : ''}
      </div>
      ${p.link_pagseguro && p.status_pagamento === 'AGUARDANDO' ? `
        <div style="margin-top:4px;">
          <a href="${p.link_pagseguro}" target="_blank" rel="noopener" class="btn-secondary" style="display:inline-block; text-decoration:none; font-size:0.76rem; padding:5px 10px;">
            Concluir Pagamento no PagSeguro ↗
          </a>
        </div>
      ` : ''}
      <div style="font-size:0.78rem; color:#CBD5E1; border-top:1px solid var(--border-subtle); padding-top:6px;">
        ${(p.itens || []).map(it => `${it.quantidade}x ${it.titulo}${it.variacao_nome ? ` (${it.variacao_nome})` : ''}`).join(' • ')}
      </div>
    </div>
  `).join('');
}

function atualizarVisualFotoModal() {
  const { fotos, indiceAtual } = estado.modalGaleria;
  if (!fotos || fotos.length === 0) return;

  const srcAtual = fotos[indiceAtual] || fotos[0];
  const imgPrincipal = document.getElementById('modalFotoPrincipal');
  if (imgPrincipal) {
    imgPrincipal.src = srcAtual;
  }

  const contadorEl = document.getElementById('modalFotoContador');
  if (contadorEl && fotos.length > 1) {
    contadorEl.textContent = `${indiceAtual + 1} / ${fotos.length}`;
  }

  document.querySelectorAll('.modal-thumb-item').forEach((thumb, idx) => {
    const ativa = idx === indiceAtual;
    thumb.style.borderColor = ativa ? 'var(--primary)' : 'var(--border-subtle)';
    thumb.style.boxShadow = ativa ? '0 0 0 1px var(--primary)' : 'none';
  });

  const imgZoom = document.getElementById('modalZoomFotoAmpliada');
  if (imgZoom) {
    imgZoom.src = srcAtual;
  }
  const zoomContadorEl = document.getElementById('modalZoomContador');
  if (zoomContadorEl && fotos.length > 1) {
    zoomContadorEl.textContent = `${indiceAtual + 1} / ${fotos.length}`;
  }
}

window.selecionarFotoModal = function (indice) {
  const { fotos } = estado.modalGaleria;
  if (!fotos || fotos.length === 0) return;
  estado.modalGaleria.indiceAtual = ((indice % fotos.length) + fotos.length) % fotos.length;
  atualizarVisualFotoModal();
};

window.navegarFotoModal = function (delta) {
  const { fotos, indiceAtual } = estado.modalGaleria;
  if (!fotos || fotos.length <= 1) return;
  window.selecionarFotoModal(indiceAtual + delta);
};

window.abrirZoomImagemModal = function () {
  const { fotos, indiceAtual, titulo } = estado.modalGaleria;
  if (!fotos || fotos.length === 0) return;

  const srcAtual = fotos[indiceAtual] || fotos[0];
  let overlay = document.getElementById('modalZoomImagemOverlay');
  const estavaFechado = !overlay || overlay.classList.contains('hidden');

  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'modalZoomImagemOverlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Imagem ampliada');
    overlay.style.cssText = 'position:fixed; inset:0; z-index:10050; background:rgba(10,12,16,0.95); backdrop-filter:blur(6px); display:flex; align-items:center; justify-content:center; padding:20px;';
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        window.fecharZoomImagemModal();
      }
    });
    document.body.appendChild(overlay);
  }

  const temVarias = fotos.length > 1;
  overlay.innerHTML = `
    <div style="position:relative; max-width:92vw; max-height:92vh; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px;">
      <button type="button" onclick="fecharZoomImagemModal()" aria-label="Fechar zoom" title="Fechar"
        style="position:fixed; top:16px; right:18px; z-index:10060; width:38px; height:38px; border-radius:50%; border:1px solid var(--border-subtle); background:rgba(24,27,34,0.92); color:#FFFFFF; font-size:1.1rem; font-weight:700; cursor:pointer; display:flex; align-items:center; justify-content:center;">
        ✕
      </button>
      ${temVarias ? `
        <button type="button" onclick="navegarFotoModal(-1)" aria-label="Imagem anterior" title="Anterior"
          style="position:fixed; left:16px; top:50%; transform:translateY(-50%); z-index:10060; width:42px; height:42px; border-radius:50%; border:1px solid var(--border-subtle); background:rgba(24,27,34,0.9); color:#FFFFFF; font-size:1.25rem; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center;">
          ←
        </button>
        <button type="button" onclick="navegarFotoModal(1)" aria-label="Próxima imagem" title="Próxima"
          style="position:fixed; right:16px; top:50%; transform:translateY(-50%); z-index:10060; width:42px; height:42px; border-radius:50%; border:1px solid var(--border-subtle); background:rgba(24,27,34,0.9); color:#FFFFFF; font-size:1.25rem; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center;">
          →
        </button>
      ` : ''}
      <img id="modalZoomFotoAmpliada" src="${srcAtual}" alt="${titulo}"
        style="max-width:90vw; max-height:82vh; object-fit:contain; border-radius:14px; border:1px solid var(--border-subtle); background:radial-gradient(circle, #252A36 0%, #14171F 100%); box-shadow:0 24px 60px rgba(0,0,0,0.8);">
      <div style="display:flex; align-items:center; gap:12px; color:#E2E8F0; font-size:0.84rem;">
        <span>${titulo}</span>
        ${temVarias ? `<span id="modalZoomContador" style="color:var(--primary); font-weight:700;">${indiceAtual + 1} / ${fotos.length}</span>` : ''}
      </div>
    </div>
  `;
  overlay.classList.remove('hidden');
  overlay.style.display = 'flex';
  if (estavaFechado) {
    registrarPassoHistorico('zoom');
  }
};

window.fecharZoomImagemModal = function () {
  const overlay = document.getElementById('modalZoomImagemOverlay');
  const estavaAberto = overlay && !overlay.classList.contains('hidden');
  executarFechamentoZoomVisual();
  if (estavaAberto && pilhaHistoricoSpa.length > 0 && pilhaHistoricoSpa[pilhaHistoricoSpa.length - 1].tela === 'zoom') {
    sincronizarVoltarHistorico(1);
  }
};

window.abrirDetalhes = function (produtoId, registrarHistorico = true) {
  const prod = estado.produtos.find(p => p.id === produtoId);
  if (!prod) return;

  const { esgotado, semPreco, varEscolhida, precoEfetivo, estoqueSelecionado } = obterEstadoCompraProduto(prod);
  const mobile = isMobileDispositivo();

  const fotos = (prod.imagens && prod.imagens.length > 0)
    ? prod.imagens
    : [prod.imagem || 'assets/logo/logo_android.png'];

  estado.modalGaleria = {
    fotos,
    indiceAtual: 0,
    titulo: prod.titulo || ''
  };

  const temVariasFotos = fotos.length > 1;
  const tamanhoThumb = mobile ? '42px' : '54px';
  const miniaturasHtml = temVariasFotos
    ? `<div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:${mobile ? '6px' : '10px'}; justify-content:${mobile ? 'center' : 'flex-start'};">
         ${fotos.map((src, idx) => `
           <img src="${src}" alt="Foto ${idx + 1}" class="modal-thumb-item"
             onclick="selecionarFotoModal(${idx})"
             style="width:${tamanhoThumb}; height:${tamanhoThumb}; object-fit:contain; padding:3px; background:radial-gradient(circle, #252A36 0%, #14171F 100%); border-radius:8px; cursor:pointer; border:1px solid ${idx === 0 ? 'var(--primary)' : 'var(--border-subtle)'}; ${idx === 0 ? 'box-shadow:0 0 0 1px var(--primary);' : ''}">
         `).join('')}
       </div>`
    : '';

  const controlesImagemHtml = `
    <button type="button" onclick="abrirZoomImagemModal()" aria-label="Ampliar imagem" title="Ampliar imagem"
      style="position:absolute; top:10px; right:10px; z-index:3; width:36px; height:36px; border-radius:50%; border:1px solid var(--border-subtle); background:rgba(15,17,21,0.84); color:var(--primary); cursor:pointer; display:flex; align-items:center; justify-content:center; box-shadow:0 4px 14px rgba(0,0,0,0.45);">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="11" cy="11" r="7"></circle>
        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        <line x1="11" y1="8" x2="11" y2="14"></line>
        <line x1="8" y1="11" x2="14" y2="11"></line>
      </svg>
    </button>
    ${temVariasFotos ? `
      <button type="button" onclick="navegarFotoModal(-1)" aria-label="Foto anterior" title="Foto anterior"
        style="position:absolute; left:10px; top:50%; transform:translateY(-50%); z-index:3; width:34px; height:34px; border-radius:50%; border:1px solid var(--border-subtle); background:rgba(15,17,21,0.84); color:#FFFFFF; font-size:1rem; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; box-shadow:0 4px 14px rgba(0,0,0,0.45);">
        ←
      </button>
      <button type="button" onclick="navegarFotoModal(1)" aria-label="Próxima foto" title="Próxima foto"
        style="position:absolute; right:10px; top:50%; transform:translateY(-50%); z-index:3; width:34px; height:34px; border-radius:50%; border:1px solid var(--border-subtle); background:rgba(15,17,21,0.84); color:#FFFFFF; font-size:1rem; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; box-shadow:0 4px 14px rgba(0,0,0,0.45);">
        →
      </button>
      <span id="modalFotoContador"
        style="position:absolute; bottom:10px; right:10px; z-index:3; background:rgba(15,17,21,0.84); color:#FFFFFF; font-size:0.72rem; font-weight:700; padding:2px 8px; border-radius:999px; border:1px solid var(--border-subtle);">
        1 / ${fotos.length}
      </span>
    ` : ''}
  `;

  const variacoesModalHtml = (prod.variacoes && prod.variacoes.length > 0)
    ? `<div style="margin-top:2px;">
         <span style="font-size:0.78rem; color:var(--text-muted); display:block; margin-bottom:4px;">Selecione o tamanho:</span>
         <div class="card-variacoes">
           ${prod.variacoes.map(v => `
             <button type="button"
               title="${v.medida_boneca || v.tamanho}"
               class="var-pill ${v.tamanho === varEscolhida ? 'selected' : ''} ${Number(v.estoque_qtd) <= 0 ? 'sem-estoque' : ''}"
               ${Number(v.estoque_qtd) <= 0 ? 'disabled' : ''}
               onclick="selecionarVariacao(${prod.id}, '${v.tamanho}', true)">
               ${v.tamanho}${v.medida_boneca ? ` (${v.medida_boneca})` : ''}
             </button>
           `).join('')}
         </div>
       </div>`
    : '';

  const personalizacaoModalHtml = (prod.origem_tipo === 'MYDOLL_DTF' && !esgotado && estoqueSelecionado > 0)
    ? `<div class="card-personalizacao" style="margin-top:2px;">
         <input type="text" id="modal-pers-${prod.id}" maxlength="100" placeholder="Nome para estampa (opcional)">
       </div>`
    : '';

  const avisoLegalHtml = prod.aviso_legal
    ? `<p style="font-size:0.76rem; color:#CBD5E1; line-height:1.4; margin:0 0 4px 0;">${prod.aviso_legal}</p>`
    : '';

  let acaoModalHtml = '';
  if (prod.origem_tipo === 'AFILIADO') {
    acaoModalHtml = `
      ${!semPreco ? `<div style="font-size:${mobile ? '1.15rem' : '1.35rem'}; font-weight:800;">${formatarMoeda(precoEfetivo)}</div>` : ''}
      ${avisoLegalHtml}
      <button type="button" class="btn-primary btn-full" onclick="abrirAfiliado(${prod.id})"
        style="display:inline-flex; align-items:center; justify-content:center; gap:8px; padding:${mobile ? '10px 16px' : '11px 20px'}; font-size:${mobile ? '0.92rem' : '0.96rem'}; font-weight:600; letter-spacing:0.03em; box-shadow:0 6px 18px rgba(251,191,36,0.26);">
        <span>Ver oferta</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
      </button>
    `;
  } else if (esgotado || estoqueSelecionado <= 0) {
    acaoModalHtml = `
      ${avisoLegalHtml}
      <div style="font-size:1rem; font-weight:700; color:#FCA5A5;">Produto Esgotado</div>
      <button type="button" class="btn-primary btn-full" disabled>Esgotado</button>
    `;
  } else if (semPreco) {
    acaoModalHtml = `
      ${avisoLegalHtml}
      <div style="font-size:0.95rem; font-weight:700; color:var(--primary);">Preço em definição (cadastro em atualização)</div>
    `;
  } else {
    acaoModalHtml = `
      ${avisoLegalHtml}
      <div style="font-size:${mobile ? '1.18rem' : '1.4rem'}; font-weight:800; color:#FFFFFF;">${formatarMoeda(precoEfetivo)}</div>
      <button type="button" class="btn-primary btn-full" onclick="adicionarCarrinho(${prod.id})">Adicionar ao Carrinho</button>
    `;
  }

  const box = document.getElementById('modalProdutoConteudo');
  box.innerHTML = `
    <div class="produto-modal-grid">
      <div style="display:flex; flex-direction:column; gap:${mobile ? '8px' : '10px'};">
        <div style="position:relative; width:100%;">
          <img id="modalFotoPrincipal" class="produto-modal-foto" src="${fotos[0]}" alt="${prod.titulo}"
            onclick="abrirZoomImagemModal()" title="Clique para ampliar"
            style="cursor:zoom-in; ${esgotado ? 'opacity:0.5;' : ''}">
          ${controlesImagemHtml}
        </div>
        ${miniaturasHtml}
        <div style="margin-top:2px; padding-top:${mobile ? '8px' : '10px'}; border-top:1px solid var(--border-subtle); display:flex; flex-direction:column; gap:8px;">
          ${acaoModalHtml}
        </div>
      </div>
      <div style="display:flex; flex-direction:column; gap:${mobile ? '6px' : '10px'};">
        <h2 style="font-size:${mobile ? '1.05rem' : '1.25rem'}; line-height:1.25;">${prod.titulo}</h2>
        ${prod.descricao ? `<p style="color:var(--text-muted); font-size:${mobile ? '0.8rem' : '0.88rem'};">${prod.descricao}</p>` : ''}
        ${prod.tamanho_boneca ? `<p style="font-size:${mobile ? '0.78rem' : '0.84rem'};"><strong>Compatibilidade:</strong> ${prod.tamanho_boneca}</p>` : ''}
        ${prod.material ? `<p style="font-size:${mobile ? '0.78rem' : '0.84rem'};"><strong>Material:</strong> ${prod.material}</p>` : ''}
        ${prod.conteudo_embalagem ? `<p style="font-size:${mobile ? '0.78rem' : '0.84rem'};"><strong>Conteúdo:</strong> ${prod.conteudo_embalagem}</p>` : ''}
        ${variacoesModalHtml}
        ${personalizacaoModalHtml}
      </div>
    </div>
  `;

  const modalEl = document.getElementById('modalProduto');
  const estavaFechado = modalEl && modalEl.classList.contains('hidden');
  if (modalEl) modalEl.classList.remove('hidden');
  if (registrarHistorico && estavaFechado) {
    registrarPassoHistorico('produto', { id: prod.id });
  }
};

function fecharModal() {
  const modalEl = document.getElementById('modalProduto');
  const estavaAberto = modalEl && !modalEl.classList.contains('hidden');
  const temZoomNaPilha = pilhaHistoricoSpa.length > 0 && pilhaHistoricoSpa[pilhaHistoricoSpa.length - 1].tela === 'zoom';
  executarFechamentoModalVisual();

  if (estavaAberto) {
    let passos = 0;
    if (temZoomNaPilha) passos += 1;
    const idxProd = pilhaHistoricoSpa.length - 1 - passos;
    if (idxProd >= 0 && pilhaHistoricoSpa[idxProd].tela === 'produto') {
      passos += 1;
    }
    if (passos > 0) {
      sincronizarVoltarHistorico(passos);
    }
  }
}
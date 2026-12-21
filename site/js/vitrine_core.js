/*
================================================================================
# PROJETO: Cantinho da Boneca (MyDoll)
# MÓDULO: site/js/vitrine_core.js
# DATA DE CRIAÇÃO: 14/12/26
# TÍTULO: Núcleo da Vitrine Estática (Estado, Acesso, Navegação SPA, Carrossel e Grade)
# FUNÇÃO: Gerencia o estado global da vitrine, verificação de modo manutenção e
#           origens ativas via API, navegação SPA por histórico, modal informativo
#           do Guia de Compras, carregamento dos catálogos JSON, sincronização de
#           estoque em tempo real, carrossel contínuo por origem e renderização
#           dos cards de produtos.
#
# HISTÓRICO DE ALTERAÇÕES:
# 14/12/26: Criação inicial desmembrada de site/js/vitrine.js (incluindo
#           controle de abertura/fechamento de #modalGuiaCompras e suporte ao
#           desmembramento com vitrine_produto.js e vitrine_carrinho_pedidos.js).
# 14/12/26: Adicionado suporte ao clique nas miniaturas do carrossel
#           (.carrossel-mini-item) para abrir a origem e a categoria do item
#           selecionado, como na navegação por categoria.
# 14/12/26: Ao selecionar uma miniatura no carrossel, abre a categoria ao fundo
#           e já exibe diretamente o produto clicado no modal de detalhes.
# 18/12/26: Atualizada a exibição da categoria ativa para #nomeCategoriaAtiva
#           na barra de filtros e removida a dependência de #selectCategoria e
#           #tituloSecao.
# 18/12/26: Ocultado o bloco .footer-seguranca no rodapé quando apenas a
#           origem de parceria (AFILIADO) estiver habilitada.
# 19/12/26: Evitado flash de #guiaComprasIntro ao abrir produto diretamente
#           pelo clique em miniatura do carrossel.
# 19/12/26: Exibido apenas o título do produto no corpo dos cartões da grade,
#           independentemente da origem.
# 21/12/26: Removido loading="lazy" e adicionado decoding="async" nas
#           miniaturas do carrossel para evitar quadros em branco no mobile.
# 21/12/26: Substituído o <select> nativo de Categorias por dropdown
#           customizado com suporte a clique fora, Esc e navegação por teclado.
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

const pilhaHistoricoSpa = [];
let ignorarProximoPopstate = 0;

function inicializarHistoricoSpa() {
  if (!window.history || typeof window.history.replaceState !== 'function') return;
  try {
    window.history.replaceState({ mydollSpa: true, nivel: 0, tela: 'inicio' }, '');
  } catch (_) {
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

function executarFechamentoModalGuiaComprasVisual() {
  const modal = document.getElementById('modalGuiaCompras');
  if (modal) modal.classList.add('hidden');
}

window.addEventListener('popstate', () => {
  if (ignorarProximoPopstate > 0) {
    ignorarProximoPopstate -= 1;
    return;
  }

  fecharDropdownCategoriaEntrada();

  if (pilhaHistoricoSpa.length > 0) {
    pilhaHistoricoSpa.pop();
  }

  if (typeof window.fecharPopstateProduto === 'function' && window.fecharPopstateProduto()) {
    return;
  }

  const modalGuia = document.getElementById('modalGuiaCompras');
  if (modalGuia && !modalGuia.classList.contains('hidden')) {
    executarFechamentoModalGuiaComprasVisual();
    return;
  }

  if (typeof window.fecharPopstateCarrinhoPedidos === 'function' && window.fecharPopstateCarrinhoPedidos()) {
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

function isApenasParceriaAtiva() {
  const estoqueAtivo = isOrigemHabilitada('ESTOQUE_PROPRIO');
  const estampaAtiva = isOrigemHabilitada('MYDOLL_DTF');
  const parceriaAtiva = isOrigemHabilitada('AFILIADO');
  return parceriaAtiva && !estoqueAtivo && !estampaAtiva;
}

function atualizarVisibilidadeRodapePagamento() {
  const ocultarPagSeguro = isApenasParceriaAtiva();
  document.querySelectorAll('.footer-seguranca').forEach(el => {
    el.classList.toggle('hidden', ocultarPagSeguro);
  });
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
  atualizarVisibilidadeRodapePagamento();
}

function atualizarOpcoesCategoriaPorOrigem(origemKey, categoriaInicial = 'TODAS') {
  const listaCategorias = (origemKey === 'AFILIADO')
    ? CATEGORIAS_PARCEIRO
    : CATEGORIAS_PADRAO_LOJA;

  if (categoriaInicial && categoriaInicial !== 'TODAS' && listaCategorias.includes(categoriaInicial)) {
    estado.filtroCategoria = categoriaInicial;
  } else {
    estado.filtroCategoria = 'TODAS';
  }
}

function fecharDropdownCategoriaEntrada(retornarFoco = false) {
  const dropdown = document.getElementById('dropdownCategoriaEntrada');
  const btn = document.getElementById('btnCategoriaEntrada');
  const lista = document.getElementById('listaCategoriaEntrada');
  if (dropdown) dropdown.classList.remove('aberto');
  if (btn) btn.setAttribute('aria-expanded', 'false');
  if (lista) lista.classList.add('hidden');
  if (retornarFoco && btn) btn.focus();
}

function alternarDropdownCategoriaEntrada() {
  const dropdown = document.getElementById('dropdownCategoriaEntrada');
  const btn = document.getElementById('btnCategoriaEntrada');
  const lista = document.getElementById('listaCategoriaEntrada');
  if (!dropdown || !btn || !lista) return;

  const seraAberto = lista.classList.contains('hidden');
  if (!seraAberto) {
    fecharDropdownCategoriaEntrada();
    return;
  }

  dropdown.classList.add('aberto');
  btn.setAttribute('aria-expanded', 'true');
  lista.classList.remove('hidden');
}

function resetarSeletorEntrada() {
  const dropdown = document.getElementById('dropdownCategoriaEntrada');
  const label = document.getElementById('labelCategoriaEntrada');
  if (dropdown) dropdown.setAttribute('data-value', 'TODAS');
  if (label) label.textContent = 'Categorias';
  document.querySelectorAll('#listaCategoriaEntrada .dropdown-categoria-opcao').forEach(op => {
    op.setAttribute('aria-selected', 'false');
  });
  fecharDropdownCategoriaEntrada();
}

function selecionarCategoriaVitrine(categoria) {
  estado.filtroCategoria = categoria || 'TODAS';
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
    soma += parseInt(cpf.charAt(i), 10) * (11 - i);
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
  atualizarVisibilidadeRodapePagamento();
  await verificarAcessoVitrine();
  bindEventosCore();
  if (typeof window.bindEventosProduto === 'function') {
    window.bindEventosProduto();
  }
  if (typeof window.bindEventosCarrinhoPedidos === 'function') {
    window.bindEventosCarrinhoPedidos();
  }
  habilitarEnterComoTab();
  if (typeof window.atualizarBadgeCarrinho === 'function') {
    window.atualizarBadgeCarrinho();
  }
  await prepararMiniaturasCarrosselOrigens();
  mostrarTelaOrigens();
});

function habilitarEnterComoTab() {
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const listaCat = document.getElementById('listaCategoriaEntrada');
      if (listaCat && !listaCat.classList.contains('hidden')) {
        e.preventDefault();
        fecharDropdownCategoriaEntrada(true);
        return;
      }
      if (typeof window.tratarEscapeProduto === 'function' && window.tratarEscapeProduto(e)) {
        return;
      }
      const modalGuia = document.getElementById('modalGuiaCompras');
      if (modalGuia && !modalGuia.classList.contains('hidden')) {
        e.preventDefault();
        fecharModalGuiaCompras();
        return;
      }
    }

    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && typeof window.tratarSetasGaleria === 'function') {
      if (window.tratarSetasGaleria(e)) {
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

function extrairImagensDeProdutos(produtosLista, origemFallback = '') {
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
      titulo: prod.titulo || '',
      produtoId: prod.id ?? '',
      origemTipo: prod.origem_tipo || origemFallback || '',
      categoria: String(prod.categoria || '').trim()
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

    estado.produtosPorOrigem[origemKey] = extrairImagensDeProdutos(itensOrigem, origemKey);
  }

  renderizarSlideCarrossel(true);
}

window.selecionarItemCarrossel = async function (origemKey, categoria = '', produtoId = '') {
  const origemAlvo = origemKey || estado.origemCarrosselAtual || 'AFILIADO';
  if (!ORIGENS_CONFIG[origemAlvo] || !isOrigemHabilitada(origemAlvo)) return;

  const listaCategorias = (origemAlvo === 'AFILIADO')
    ? CATEGORIAS_PARCEIRO
    : CATEGORIAS_PADRAO_LOJA;

  const categoriaValida = (categoria && listaCategorias.includes(categoria))
    ? categoria
    : 'TODAS';

  const temProdutoAlvo = produtoId !== '';
  await abrirFrenteOrigem(origemAlvo, categoriaValida, { ocultarGuiaIntro: temProdutoAlvo });

  const idNum = Number(produtoId);
  if (temProdutoAlvo && !Number.isNaN(idNum) && typeof window.abrirDetalhes === 'function') {
    const prodEncontrado = estado.produtos.find(p => Number(p.id) === idNum || String(p.id) === String(produtoId));
    if (prodEncontrado && prodEncontrado.id !== undefined && prodEncontrado.id !== null) {
      window.abrirDetalhes(prodEncontrado.id);
    }
  }
};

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

  trilhoEl.innerHTML = itensDuplicados.map(img => {
    const origemEsc = String(img.origemTipo || origemKey).replace(/'/g, "\\'");
    const categoriaEsc = String(img.categoria || '').replace(/'/g, "\\'");
    const produtoIdEsc = String(img.produtoId ?? '').replace(/'/g, "\\'");
    const tituloEsc = String(img.titulo || '').replace(/"/g, '&quot;');
    const rotuloFiltro = img.categoria ? `${img.titulo} — ${img.categoria}` : img.titulo;

    return `
      <div class="carrossel-mini-item"
        role="button"
        tabindex="0"
        title="${tituloEsc}"
        aria-label="Abrir ${tituloEsc}"
        onclick="selecionarItemCarrossel('${origemEsc}', '${categoriaEsc}', '${produtoIdEsc}')"
        onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();selecionarItemCarrossel('${origemEsc}','${categoriaEsc}','${produtoIdEsc}');}">
        <img src="${img.src}" alt="${tituloEsc}" decoding="async">
        <span class="carrossel-mini-titulo">${rotuloFiltro}</span>
      </div>
    `;
  }).join('');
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

  resetarSeletorEntrada();
  aplicarVisibilidadeCartoesOrigens();
  atualizarOpcoesCategoriaPorOrigem(null, 'TODAS');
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

async function abrirFrenteOrigem(origemKey, categoriaInicial = 'TODAS', opcoes = {}) {
  if (!ORIGENS_CONFIG[origemKey] || !isOrigemHabilitada(origemKey)) return;

  fecharDropdownCategoriaEntrada();
  pararCicloCarrossel();
  estado.origemSelecionada = origemKey;
  estado.catalogoAberto = true;
  estado.filtroCategoria = categoriaInicial || 'TODAS';
  estado.termoBusca = '';

  registrarPassoHistorico('catalogo', { origem: origemKey, categoria: estado.filtroCategoria });
  atualizarOpcoesCategoriaPorOrigem(origemKey, estado.filtroCategoria);
  atualizarVisibilidadeAcoesTopbar(origemKey);

  const campoBusca = document.getElementById('campoBusca');
  if (campoBusca) campoBusca.value = '';

  const entrada = document.getElementById('vitrineEntradaOrigens');
  const catalogo = document.getElementById('secaoCatalogoProdutos');
  if (entrada) entrada.classList.add('hidden');
  if (catalogo) catalogo.classList.remove('hidden');

  await carregarProdutosDaOrigem(origemKey, opcoes);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function abrirModalGuiaCompras() {
  const modal = document.getElementById('modalGuiaCompras');
  if (!modal) return;
  if (modal.classList.contains('hidden')) {
    registrarPassoHistorico('guia_compras_info');
  }
  modal.classList.remove('hidden');
}

function fecharModalGuiaCompras() {
  const modal = document.getElementById('modalGuiaCompras');
  const estavaAberto = modal && !modal.classList.contains('hidden');
  executarFechamentoModalGuiaComprasVisual();
  if (estavaAberto && pilhaHistoricoSpa.length > 0 && pilhaHistoricoSpa[pilhaHistoricoSpa.length - 1].tela === 'guia_compras_info') {
    sincronizarVoltarHistorico(1);
  }
}

window.voltarPaginaInicial = function (e) {
  if (e) e.preventDefault();
  fecharDropdownCategoriaEntrada();
  executarFechamentoModalGuiaComprasVisual();
  if (typeof window.executarFechamentoModalVisual === 'function') {
    window.executarFechamentoModalVisual();
  }
  if (typeof window.executarFechamentoCheckoutVisual === 'function') {
    window.executarFechamentoCheckoutVisual();
  }
  if (typeof window.executarFechamentoMeusPedidosVisual === 'function') {
    window.executarFechamentoMeusPedidosVisual();
  }
  if (typeof window.executarFechamentoCarrinhoVisual === 'function') {
    window.executarFechamentoCarrinhoVisual();
  }
  if (pilhaHistoricoSpa.length > 0) {
    sincronizarVoltarHistorico(pilhaHistoricoSpa.length);
  }
  mostrarTelaOrigens();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.voltarTelaAnterior = function (e) {
  if (e) e.preventDefault();
  window.voltarPaginaInicial();
};

function bindEventosCore() {
  const brandHome = document.getElementById('brandHome');
  if (brandHome) brandHome.addEventListener('click', window.voltarPaginaInicial);

  const btnPaginaInicial = document.getElementById('btnPaginaInicial');
  if (btnPaginaInicial) btnPaginaInicial.addEventListener('click', window.voltarTelaAnterior);

  const btnAbrirGuiaCompras = document.getElementById('btnAbrirGuiaCompras');
  if (btnAbrirGuiaCompras) {
    btnAbrirGuiaCompras.addEventListener('click', abrirModalGuiaCompras);
  }

  const btnFecharModalGuiaCompras = document.getElementById('btnFecharModalGuiaCompras');
  if (btnFecharModalGuiaCompras) {
    btnFecharModalGuiaCompras.addEventListener('click', fecharModalGuiaCompras);
  }

  const modalGuiaCompras = document.getElementById('modalGuiaCompras');
  if (modalGuiaCompras) {
    modalGuiaCompras.addEventListener('click', (e) => {
      if (e.target === modalGuiaCompras) {
        fecharModalGuiaCompras();
      }
    });
  }

  const btnCategoriaEntrada = document.getElementById('btnCategoriaEntrada');
  const listaCategoriaEntrada = document.getElementById('listaCategoriaEntrada');
  if (btnCategoriaEntrada && listaCategoriaEntrada) {
    btnCategoriaEntrada.addEventListener('click', (e) => {
      e.stopPropagation();
      alternarDropdownCategoriaEntrada();
    });

    btnCategoriaEntrada.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const dropdown = document.getElementById('dropdownCategoriaEntrada');
        if (dropdown && !dropdown.classList.contains('aberto')) {
          alternarDropdownCategoriaEntrada();
        }
        const primeira = listaCategoriaEntrada.querySelector('.dropdown-categoria-opcao');
        if (primeira) primeira.focus();
      }
    });

    listaCategoriaEntrada.querySelectorAll('.dropdown-categoria-opcao').forEach((opcao, idx, todas) => {
      opcao.addEventListener('click', async (e) => {
        e.stopPropagation();
        const categoriaEscolhida = opcao.getAttribute('data-value');
        if (!categoriaEscolhida || categoriaEscolhida === 'TODAS') return;
        const dropdown = document.getElementById('dropdownCategoriaEntrada');
        const label = document.getElementById('labelCategoriaEntrada');
        if (dropdown) dropdown.setAttribute('data-value', categoriaEscolhida);
        if (label) label.textContent = categoriaEscolhida;
        todas.forEach(item => item.setAttribute('aria-selected', String(item === opcao)));
        fecharDropdownCategoriaEntrada();
        await abrirFrenteOrigem('AFILIADO', categoriaEscolhida);
      });

      opcao.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          const prox = todas[(idx + 1) % todas.length];
          if (prox) prox.focus();
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          const ant = todas[(idx - 1 + todas.length) % todas.length];
          if (ant) ant.focus();
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          opcao.click();
        }
      });
    });

    document.addEventListener('click', (e) => {
      const dropdown = document.getElementById('dropdownCategoriaEntrada');
      if (dropdown && !dropdown.contains(e.target)) {
        fecharDropdownCategoriaEntrada();
      }
    });
  }

  document.querySelectorAll('#gridOrigens .origem-lupa-btn').forEach(btnLupa => {
    const origemKey = btnLupa.getAttribute('data-origem');
    btnLupa.addEventListener('click', (e) => {
      e.stopPropagation();
      abrirFrenteOrigem(origemKey);
    });
  });

  const campoBusca = document.getElementById('campoBusca');
  if (campoBusca) {
    const atualizarBusca = async () => {
      const novoTermo = normalizarTexto(campoBusca.value);
      estado.termoBusca = novoTermo;

      if (!estado.catalogoAberto && novoTermo) {
        pararCicloCarrossel();
        estado.catalogoAberto = true;
        estado.origemSelecionada = null;
        registrarPassoHistorico('catalogo', { origem: 'BUSCA' });
        atualizarOpcoesCategoriaPorOrigem(null, 'TODAS');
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

async function carregarProdutosDaOrigem(origemKey, opcoes = {}) {
  const grid = document.getElementById('gridProdutos');
  const guiaIntro = document.getElementById('guiaComprasIntro');
  if (origemKey && !isOrigemHabilitada(origemKey)) {
    mostrarTelaOrigens();
    return;
  }

  const suprimirGuiaIntro = Boolean(opcoes.ocultarGuiaIntro);

  if (origemKey === 'AFILIADO') {
    if (guiaIntro) {
      guiaIntro.classList.toggle('hidden', suprimirGuiaIntro);
    }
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

    if (typeof window.sanitizarCarrinhoComEstoqueAtual === 'function') {
      window.sanitizarCarrinhoComEstoqueAtual();
    }
    renderizarVitrine(opcoes);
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

function renderizarVitrine(opcoes = {}) {
  const grid = document.getElementById('gridProdutos');
  const nomeCategoriaEl = document.getElementById('nomeCategoriaAtiva');
  const guiaIntro = document.getElementById('guiaComprasIntro');
  const contadorEl = document.getElementById('contadorProdutos');
  const termo = estado.termoBusca;
  const isGuiaCompras = estado.origemSelecionada === 'AFILIADO';
  const suprimirGuiaIntro = Boolean(opcoes.ocultarGuiaIntro);
  const exibirSomenteIntroGuia = isGuiaCompras && estado.filtroCategoria === 'TODAS' && !termo && !suprimirGuiaIntro;
  const nomeOrigem = estado.origemSelecionada && ORIGENS_CONFIG[estado.origemSelecionada]
    ? ORIGENS_CONFIG[estado.origemSelecionada].titulo
    : 'Catálogo de Produtos';

  if (guiaIntro) {
    guiaIntro.classList.toggle('hidden', !exibirSomenteIntroGuia);
  }

  if (nomeCategoriaEl) {
    if (exibirSomenteIntroGuia) {
      nomeCategoriaEl.textContent = '';
      nomeCategoriaEl.classList.add('hidden');
    } else {
      nomeCategoriaEl.classList.remove('hidden');
      if (estado.filtroCategoria !== 'TODAS') {
        nomeCategoriaEl.textContent = estado.filtroCategoria;
      } else if (termo) {
        nomeCategoriaEl.textContent = `Busca: "${termo}"`;
      } else {
        nomeCategoriaEl.textContent = nomeOrigem;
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
  const { esgotado } = obterEstadoCompraProduto(prod);
  const imgPrincipal = prod.imagem || (prod.imagens && prod.imagens[0]) || 'assets/logo/logo_android.png';
  const isAfiliado = prod.origem_tipo === 'AFILIADO';
  const qtdFotos = prod.imagens ? prod.imagens.length : 0;

  return `
    <article class="card-produto">
      <div class="card-thumb" onclick="abrirDetalhes(${prod.id})">
        <img src="${imgPrincipal}" alt="${prod.titulo}" loading="lazy" style="${esgotado ? 'opacity:0.45;' : ''}">
        ${!isAfiliado && qtdFotos > 1 && !esgotado ? `<span style="position:absolute; bottom:6px; right:6px; background:rgba(15,17,21,0.82); color:#FFFFFF; font-size:0.68rem; padding:2px 6px; border-radius:5px; border:1px solid var(--border-subtle);">+${qtdFotos - 1} fotos</span>` : ''}
        ${esgotado ? '<div class="badge-esgotado">ESGOTADO</div>' : ''}
      </div>
      <div class="card-body">
        <h3 class="card-title" onclick="abrirDetalhes(${prod.id})">${prod.titulo}</h3>
      </div>
    </article>
  `;
}

window.selecionarVariacao = function (produtoId, tamanho, atualizarModal = false) {
  estado.variacoesEscolhidas[produtoId] = tamanho;
  renderizarVitrine();
  if (atualizarModal && typeof window.abrirDetalhes === 'function') {
    window.abrirDetalhes(produtoId, false);
  }
};
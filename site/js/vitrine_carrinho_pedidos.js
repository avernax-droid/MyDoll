/*
================================================================================
# PROJETO: Cantinho da Boneca (MyDoll)
# MÓDULO: site/js/vitrine_carrinho_pedidos.js
# DATA DE CRIAÇÃO: 14/12/26
# TÍTULO: Carrinho, Frete, Checkout PagSeguro e Consulta de Meus Pedidos
# FUNÇÃO: Gerencia os itens do carrinho em localStorage, alteração de
#           quantidades, cotação de frete por CEP, busca de endereço via
#           ViaCEP, autopreenchimento de cadastro por CPF, submissão e
#           confirmação de pedidos via PagSeguro (#modalCheckout) e consulta de
#           status e rastreio em Meus Pedidos (#modalMeusPedidos).
#
# HISTÓRICO DE ALTERAÇÕES:
# 14/12/26: Criação inicial desmembrada de site/js/vitrine.js (mantendo
#           integridade dos campos sem máscara nos payloads e navegação SPA).
================================================================================
*/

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

window.executarFechamentoCarrinhoVisual = executarFechamentoCarrinhoVisual;
window.executarFechamentoCheckoutVisual = executarFechamentoCheckoutVisual;
window.executarFechamentoMeusPedidosVisual = executarFechamentoMeusPedidosVisual;

window.fecharPopstateCarrinhoPedidos = function () {
  const modalChk = document.getElementById('modalCheckout');
  if (modalChk && !modalChk.classList.contains('hidden')) {
    executarFechamentoCheckoutVisual();
    return true;
  }

  const modalPed = document.getElementById('modalMeusPedidos');
  if (modalPed && !modalPed.classList.contains('hidden')) {
    executarFechamentoMeusPedidosVisual();
    return true;
  }

  const drawerCar = document.getElementById('drawerCarrinho');
  if (drawerCar && !drawerCar.classList.contains('hidden')) {
    executarFechamentoCarrinhoVisual();
    return true;
  }

  return false;
};

window.bindEventosCarrinhoPedidos = function () {
  const btnContinuarComprando = document.getElementById('btnContinuarComprando');
  if (btnContinuarComprando && typeof window.voltarPaginaInicial === 'function') {
    btnContinuarComprando.addEventListener('click', window.voltarPaginaInicial);
  }

  const btnAbrirCarrinho = document.getElementById('btnAbrirCarrinho');
  if (btnAbrirCarrinho) btnAbrirCarrinho.addEventListener('click', abrirCarrinho);

  const btnFecharCarrinho = document.getElementById('btnFecharCarrinho');
  if (btnFecharCarrinho) btnFecharCarrinho.addEventListener('click', fecharCarrinho);

  const btnIrCheckout = document.getElementById('btnIrCheckout');
  if (btnIrCheckout) btnIrCheckout.addEventListener('click', abrirCheckout);

  const btnFecharCheckout = document.getElementById('btnFecharCheckout');
  if (btnFecharCheckout) btnFecharCheckout.addEventListener('click', fecharCheckout);

  const btnMeusPedidos = document.getElementById('btnMeusPedidos');
  if (btnMeusPedidos) btnMeusPedidos.addEventListener('click', abrirMeusPedidos);

  const btnFecharMeusPedidos = document.getElementById('btnFecharMeusPedidos');
  if (btnFecharMeusPedidos) btnFecharMeusPedidos.addEventListener('click', fecharMeusPedidos);

  const inputCep = document.getElementById('inputCepFrete');
  if (inputCep) {
    inputCep.addEventListener('input', () => {
      inputCep.value = formatarCep(inputCep.value);
    });
    inputCep.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        document.getElementById('btnCalcularFrete').click();
      }
    });
  }

  const btnCalcularFrete = document.getElementById('btnCalcularFrete');
  if (btnCalcularFrete && inputCep) {
    btnCalcularFrete.addEventListener('click', () => {
      cotarFretePorCep(inputCep.value);
    });
  }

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
};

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

window.sanitizarCarrinhoComEstoqueAtual = function () {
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
  if (typeof window.executarFechamentoModalVisual === 'function') {
    window.executarFechamentoModalVisual();
  }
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
  const badge = document.getElementById('badgeCarrinho');
  if (badge) badge.textContent = totalQtd;
}

window.atualizarBadgeCarrinho = atualizarBadgeCarrinho;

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
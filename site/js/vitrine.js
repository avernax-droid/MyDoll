/*
================================================================================
ARQUIVO: site/js/vitrine.js
PROJETO: Cantinho da Boneca (MyDoll)
AUTOR: Antonio Verna Neto
DATA CRIAÇÃO: 03/12/2026
DESCRIÇÃO: Lógica da vitrine estática: filtros (origem/categoria/busca),
           cards híbridos (MYDOLL_DTF, ESTOQUE_PROPRIO, AFILIADO),
           sacola local e preparação de integração com API Flask.
HISTÓRICO DE MODIFICAÇÕES:
  - 03/12/2026: Criação inicial com suporte ao schema do banco MyDoll.
================================================================================
*/

const API_BASE_URL = ''; // Será preenchido com a URL do backend Flask (Cloudflare Tunnel/VPS)
const WHATSAPP_LOJA = '5513999999999'; // Substituir pelo número oficial do ateliê

// Catálogo inicial de demonstração alinhado às colunas das tabelas produtos e produto_variacoes
// Quando API_BASE_URL estiver ativo, será substituído por GET /api/produtos
const CATALOGO_FALLBACK = [
  {
    id: 1,
    sku: 'MD-DTF-001',
    titulo: 'Camiseta Interativa Boneca Tech + 3 Looks Velcro',
    categoria: 'Camisetas Interativas',
    origem_tipo: 'MYDOLL_DTF',
    preco: 69.90,
    estoque_qtd: 15,
    tamanho_boneca: 'Boneca 22cm estampada',
    material: 'Algodão 100% penteado + DTF alta durabilidade',
    conteudo_embalagem: '1 Camiseta infantil + 3 roupinhas com velcro',
    descricao: 'Camiseta interativa exclusiva Cantinho da Boneca para vestir e trocar os looks diretamente na estampa.',
    imagem_principal: 'assets/logo/logo_android.png',
    variacoes: [
      { id: 101, nome_variacao: 'Tam 4', estoque_qtd: 5, preco_override: null },
      { id: 102, nome_variacao: 'Tam 6', estoque_qtd: 6, preco_override: null },
      { id: 103, nome_variacao: 'Tam 8', estoque_qtd: 4, preco_override: null }
    ]
  },
  {
    id: 2,
    sku: 'CB-KIT-014',
    titulo: 'Kit Passeio Completo Vestido Floral + Sapatinho',
    categoria: 'Kits - Roupinhas',
    origem_tipo: 'ESTOQUE_PROPRIO',
    preco: 44.90,
    estoque_qtd: 8,
    tamanho_boneca: 'Baby Alive / 30 a 35cm',
    material: 'Tricoline 100% algodão',
    conteudo_embalagem: '1 Vestido, 1 tiara e 1 par de sapatinhos',
    descricao: 'Acabamento artesanal com fechamento prático em velcro nas costas.',
    imagem_principal: 'assets/logo/logo_android.png',
    variacoes: [
      { id: 201, nome_variacao: 'P (30cm)', estoque_qtd: 3, preco_override: null },
      { id: 202, nome_variacao: 'M (35cm)', estoque_qtd: 5, preco_override: null },
      { id: 203, nome_variacao: 'G (42cm)', estoque_qtd: 0, preco_override: null }
    ]
  },
  {
    id: 3,
    sku: 'CB-MAT-009',
    titulo: 'Enxoval Maternidade Sob Medida Reborn',
    categoria: 'Kits - Maternidade',
    origem_tipo: 'ESTOQUE_PROPRIO',
    preco: null, // Valor sob consulta -> redireciona para WhatsApp
    estoque_qtd: 3,
    tamanho_boneca: 'Bebê Reborn 45 a 52cm',
    material: 'Malha suedine hipoalergênica',
    conteudo_embalagem: 'Body, manta, touca e certidão personalizada',
    descricao: 'Confeccionado sob encomenda conforme as medidas da boneca.',
    imagem_principal: 'assets/logo/logo_android.png',
    variacoes: []
  },
  {
    id: 4,
    sku: 'AF-SHP-102',
    titulo: 'Carrinho de Boneca Dobrável Passeio Luxo',
    categoria: 'Acessórios',
    origem_tipo: 'AFILIADO',
    plataforma_afiliado: 'SHOPEE',
    link_afiliado: 'https://shopee.com.br',
    aviso_legal: 'Produto vendido e entregue por loja parceira (Shopee). Preço e estoque sujeitos a alteração no site oficial.',
    preco: 119.90,
    estoque_qtd: 1,
    tamanho_boneca: 'Bonecas até 45cm',
    imagem_principal: 'assets/logo/logo_android.png',
    variacoes: []
  }
];

const estado = {
  produtos: [],
  filtroOrigem: 'TODOS',
  filtroCategoria: 'TODAS',
  termoBusca: '',
  sacola: JSON.parse(localStorage.getItem('mydoll_sacola') || '[]'),
  freteSelecionado: null,
  variacoesEscolhidas: {}
};

// Inicialização
document.addEventListener('DOMContentLoaded', async () => {
  bindEventos();
  await carregarProdutos();
  atualizarBadgeSacola();
});

function bindEventos() {
  document.querySelectorAll('.chip-filtro').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.chip-filtro').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      estado.filtroOrigem = btn.dataset.origem;
      renderizarVitrine();
    });
  });

  document.getElementById('selectCategoria').addEventListener('change', (e) => {
    estado.filtroCategoria = e.target.value;
    renderizarVitrine();
  });

  document.getElementById('campoBusca').addEventListener('input', (e) => {
    estado.termoBusca = e.target.value.trim().toLowerCase();
    renderizarVitrine();
  });

  document.getElementById('btnAbrirSacola').addEventListener('click', abrirSacola);
  document.getElementById('btnFecharSacola').addEventListener('click', fecharSacola);
  document.getElementById('btnFecharModal').addEventListener('click', fecharModal);

  // Avançar com Enter no campo de CEP (ergonomia padrão do projeto)
  const inputCep = document.getElementById('inputCepFrete');
  inputCep.addEventListener('input', () => {
    inputCep.value = inputCep.value.replace(/\D/g, '');
  });
  inputCep.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      document.getElementById('btnCalcularFrete').click();
    }
  });

  document.getElementById('btnCalcularFrete').addEventListener('click', simularCalculoFrete);
}

async function carregarProdutos() {
  if (API_BASE_URL) {
    try {
      const resp = await fetch(`${API_BASE_URL}/api/produtos`);
      if (resp.ok) {
        estado.produtos = await resp.json();
        renderizarVitrine();
        return;
      }
    } catch (err) {
      console.warn('API Flask offline, carregando catálogo local:', err);
    }
  }
  estado.produtos = CATALOGO_FALLBACK;
  renderizarVitrine();
}

function formatarMoeda(valor) {
  return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function renderizarVitrine() {
  const grid = document.getElementById('gridProdutos');
  const filtrados = estado.produtos.filter(p => {
    const matchOrigem = estado.filtroOrigem === 'TODOS' || p.origem_tipo === estado.filtroOrigem;
    const matchCat = estado.filtroCategoria === 'TODAS' || p.categoria === estado.filtroCategoria;
    const matchBusca = !estado.termoBusca ||
      p.titulo.toLowerCase().includes(estado.termoBusca) ||
      p.sku.toLowerCase().includes(estado.termoBusca) ||
      (p.tamanho_boneca && p.tamanho_boneca.toLowerCase().includes(estado.termoBusca));
    return matchOrigem && matchCat && matchBusca;
  });

  document.getElementById('contadorProdutos').textContent = `${filtrados.length} ${filtrados.length === 1 ? 'item' : 'itens'}`;

  if (filtrados.length === 0) {
    grid.innerHTML = `<p style="color: var(--text-muted); grid-column: 1 / -1;">Nenhum produto encontrado para o filtro selecionado.</p>`;
    return;
  }

  grid.innerHTML = filtrados.map(prod => montarCardProduto(prod)).join('');
}

function montarCardProduto(prod) {
  const esgotado = prod.origem_tipo !== 'AFILIADO' && Number(prod.estoque_qtd) <= 0;
  const sobConsulta = prod.origem_tipo === 'ESTOQUE_PROPRIO' && (prod.preco === null || prod.preco === undefined);

  let badgeHtml = '';
  if (prod.origem_tipo === 'MYDOLL_DTF') {
    badgeHtml = `<span class="badge-origem badge-dtf">Personalizável</span>`;
  } else if (prod.origem_tipo === 'AFILIADO') {
    badgeHtml = `<span class="badge-origem badge-afiliado">${prod.plataforma_afiliado || 'Parceiro'}</span>`;
  } else {
    badgeHtml = `<span class="badge-origem badge-proprio">Pronta Entrega</span>`;
  }

  // Variações
  let variacoesHtml = '';
  if (prod.variacoes && prod.variacoes.length > 0) {
    const varAtiva = estado.variacoesEscolhidas[prod.id] ||
      (prod.variacoes.find(v => v.estoque_qtd > 0) || prod.variacoes[0]).id;
    estado.variacoesEscolhidas[prod.id] = varAtiva;

    variacoesHtml = `
      <div class="card-variacoes">
        ${prod.variacoes.map(v => `
          <button type="button"
            class="var-pill ${v.id === varAtiva ? 'selected' : ''} ${v.estoque_qtd <= 0 ? 'sem-estoque' : ''}"
            ${v.estoque_qtd <= 0 ? 'disabled' : ''}
            onclick="selecionarVariacao(${prod.id}, ${v.id})">
            ${v.nome_variacao}
          </button>
        `).join('')}
      </div>
    `;
  }

  // Campo de personalização para MYDOLL_DTF
  const personalizacaoHtml = prod.origem_tipo === 'MYDOLL_DTF'
    ? `<div class="card-personalizacao">
         <input type="text" id="pers-${prod.id}" maxlength="100" placeholder="Nome para estampa (opcional)">
       </div>`
    : '';

  // Preço e botão de ação
  let precoHtml = '';
  let botaoHtml = '';
  let avisoHtml = '';

  if (prod.origem_tipo === 'AFILIADO') {
    precoHtml = prod.preco ? `<div class="card-price">${formatarMoeda(prod.preco)}</div>` : '';
    botaoHtml = `<button type="button" class="btn-secondary btn-full" onclick="abrirAfiliado(${prod.id})">Ver na ${prod.plataforma_afiliado || 'Loja Parceira'} ↗</button>`;
    avisoHtml = `<div class="aviso-afiliado">${prod.aviso_legal || ''}</div>`;
  } else if (esgotado) {
    precoHtml = `<div class="card-price">${prod.preco ? formatarMoeda(prod.preco) : 'Indisponível'}</div>`;
    botaoHtml = `<button type="button" class="btn-primary btn-full" disabled>Esgotado</button>`;
  } else if (sobConsulta) {
    precoHtml = `<div class="card-price consulta">Valor sob consulta</div>`;
    botaoHtml = `<button type="button" class="btn-secondary btn-full" onclick="consultarWhatsApp('${prod.sku}', '${prod.titulo.replace(/'/g, "\\'")}')">Consultar no WhatsApp</button>`;
  } else {
    precoHtml = `<div class="card-price">${formatarMoeda(prod.preco)}</div>`;
    botaoHtml = `<button type="button" class="btn-primary btn-full" onclick="adicionarSacola(${prod.id})">Adicionar à Sacola</button>`;
  }

  return `
    <article class="card-produto">
      <div class="card-thumb" onclick="abrirDetalhes(${prod.id})">
        ${badgeHtml}
        <img src="${prod.imagem_principal}" alt="${prod.titulo}" loading="lazy">
        ${esgotado ? '<div class="badge-esgotado">ESGOTADO</div>' : ''}
      </div>
      <div class="card-body">
        <div class="card-meta">
          <span>${prod.categoria}</span>
          <span>SKU: ${prod.sku}</span>
        </div>
        <h3 class="card-title" onclick="abrirDetalhes(${prod.id})">${prod.titulo}</h3>
        <div class="card-compat">${prod.tamanho_boneca || ''}</div>
        ${variacoesHtml}
        ${personalizacaoHtml}
        <div class="card-footer">
          ${precoHtml}
          ${botaoHtml}
          ${avisoHtml}
        </div>
      </div>
    </article>
  `;
}

window.selecionarVariacao = function (produtoId, variacaoId) {
  estado.variacoesEscolhidas[produtoId] = variacaoId;
  renderizarVitrine();
};

window.consultarWhatsApp = function (sku, titulo) {
  const msg = encodeURIComponent(`Olá! Gostaria de consultar o valor e prazo do item ${titulo} (SKU: ${sku}).`);
  window.open(`https://wa.me/${WHATSAPP_LOJA}?text=${msg}`, '_blank', 'noopener');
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

window.adicionarSacola = function (produtoId) {
  const prod = estado.produtos.find(p => p.id === produtoId);
  if (!prod) return;

  const variacaoId = estado.variacoesEscolhidas[prod.id] || null;
  const variacaoObj = prod.variacoes ? prod.variacoes.find(v => v.id === variacaoId) : null;
  const precoUnit = (variacaoObj && variacaoObj.preco_override) ? Number(variacaoObj.preco_override) : Number(prod.preco);

  const inputPers = document.getElementById(`pers-${prod.id}`);
  const personalizacao = inputPers ? inputPers.value.trim() : '';

  const chaveItem = `${prod.id}-${variacaoId || 'base'}-${personalizacao}`;
  const existente = estado.sacola.find(i => i.chave === chaveItem);

  if (existente) {
    existente.quantidade += 1;
  } else {
    estado.sacola.push({
      chave: chaveItem,
      produto_id: prod.id,
      variacao_id: variacaoId,
      sku: prod.sku,
      titulo: prod.titulo,
      variacao_nome: variacaoObj ? variacaoObj.nome_variacao : '',
      personalizacao_texto: personalizacao,
      preco_unitario: precoUnit,
      quantidade: 1
    });
  }

  salvarSacola();
  abrirSacola();
};

function salvarSacola() {
  localStorage.setItem('mydoll_sacola', JSON.stringify(estado.sacola));
  atualizarBadgeSacola();
}

function atualizarBadgeSacola() {
  const totalQtd = estado.sacola.reduce((acc, item) => acc + item.quantidade, 0);
  document.getElementById('badgeSacola').textContent = totalQtd;
}

function abrirSacola() {
  renderizarSacola();
  document.getElementById('drawerSacola').classList.remove('hidden');
}

function fecharSacola() {
  document.getElementById('drawerSacola').classList.add('hidden');
}

function renderizarSacola() {
  const container = document.getElementById('listaItensSacola');
  if (estado.sacola.length === 0) {
    container.innerHTML = `<p style="color: var(--text-muted); text-align:center; margin-top: 24px;">Sua sacola está vazia.</p>`;
    document.getElementById('valorSubtotal').textContent = 'R$ 0,00';
    document.getElementById('valorTotalSacola').textContent = 'R$ 0,00';
    return;
  }

  container.innerHTML = estado.sacola.map((item, idx) => `
    <div class="sacola-item">
      <div>
        <strong style="font-size:0.88rem; display:block;">${item.titulo}</strong>
        <span style="font-size:0.78rem; color:var(--text-muted);">
          ${item.variacao_nome ? `Tam: ${item.variacao_nome} • ` : ''}Qtd: ${item.quantidade}
          ${item.personalizacao_texto ? `<br>Estampa: "${item.personalizacao_texto}"` : ''}
        </span>
      </div>
      <div style="text-align:right;">
        <strong style="color:var(--primary); display:block;">${formatarMoeda(item.preco_unitario * item.quantidade)}</strong>
        <button type="button" class="btn-ghost" style="padding:2px 7px; font-size:0.75rem; margin-top:4px;" onclick="removerItemSacola(${idx})">Remover</button>
      </div>
    </div>
  `).join('');

  atualizarTotaisSacola();
}

window.removerItemSacola = function (index) {
  estado.sacola.splice(index, 1);
  salvarSacola();
  renderizarSacola();
};

function atualizarTotaisSacola() {
  const subtotal = estado.sacola.reduce((acc, i) => acc + (i.preco_unitario * i.quantidade), 0);
  const frete = estado.freteSelecionado ? Number(estado.freteSelecionado.valor) : 0;
  document.getElementById('valorSubtotal').textContent = formatarMoeda(subtotal);
  document.getElementById('valorFreteResumo').textContent = estado.freteSelecionado ? formatarMoeda(frete) : 'A calcular';
  document.getElementById('valorTotalSacola').textContent = formatarMoeda(subtotal + frete);
}

function simularCalculoFrete() {
  const cep = document.getElementById('inputCepFrete').value;
  const box = document.getElementById('resultadoFrete');
  if (cep.length !== 8) {
    box.textContent = 'Informe um CEP válido com 8 dígitos.';
    return;
  }
  // Quando API_BASE_URL estiver conectada, chamará POST /api/frete/cotar
  estado.freteSelecionado = { servico: 'PAC / Mini Envios', prazo_dias: 5, valor: 18.90 };
  box.textContent = `${estado.freteSelecionado.servico} — ${formatarMoeda(estado.freteSelecionado.valor)} (até ${estado.freteSelecionado.prazo_dias} dias úteis)`;
  atualizarTotaisSacola();
}

window.abrirDetalhes = function (produtoId) {
  const prod = estado.produtos.find(p => p.id === produtoId);
  if (!prod) return;

  const box = document.getElementById('modalProdutoConteudo');
  box.innerHTML = `
    <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 20px; align-items:start;">
      <img src="${prod.imagem_principal}" alt="${prod.titulo}" style="width:100%; border-radius:12px; background:#12151C;">
      <div style="display:flex; flex-direction:column; gap:10px;">
        <span style="font-size:0.78rem; color:var(--primary); font-weight:700;">${prod.categoria} • SKU ${prod.sku}</span>
        <h2 style="font-size:1.3rem;">${prod.titulo}</h2>
        <p style="color:var(--text-muted); font-size:0.9rem;">${prod.descricao || ''}</p>
        ${prod.material ? `<p style="font-size:0.85rem;"><strong>Material:</strong> ${prod.material}</p>` : ''}
        ${prod.conteudo_embalagem ? `<p style="font-size:0.85rem;"><strong>Conteúdo:</strong> ${prod.conteudo_embalagem}</p>` : ''}
        ${prod.tamanho_boneca ? `<p style="font-size:0.85rem;"><strong>Compatibilidade:</strong> ${prod.tamanho_boneca}</p>` : ''}
      </div>
    </div>
  `;
  document.getElementById('modalProduto').classList.remove('hidden');
};

function fecharModal() {
  document.getElementById('modalProduto').classList.add('hidden');
}
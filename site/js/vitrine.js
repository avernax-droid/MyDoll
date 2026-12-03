/*
================================================================================
ARQUIVO: site/js/vitrine.js
PROJETO: Cantinho da Boneca (MyDoll)
AUTOR: Antonio Verna Neto
DATA CRIAÇÃO: 03/12/2026
DESCRIÇÃO: Lógica da vitrine estática conectada ao arquivo data/produtos.json
           gerado pelo backoffice (app/admin.py -> /exportar e /atualizar-vitrine).
HISTÓRICO DE MODIFICAÇÕES:
  - 03/12/2026: Criação inicial com suporte ao schema do banco MyDoll.
  - 03/12/2026: Conectado ao formato real de site/data/produtos.json.
  - 03/12/2026: Substituição de "Sacola" por "Carrinho".
  - 03/12/2026: Remoção dos chips de origem e correção da busca sem acentos.
  - 03/12/2026: Inclusão de variação, personalização e botão Adicionar ao
                Carrinho dentro do modal de detalhes.
  - 03/12/2026: Remoção dos botões de ação dos cards; itens sem preço exibem
                apenas "Preço em definição".
  - 03/12/2026: Implementada função voltarPaginaInicial() ligada à marca no topo,
                ao botão "Início" e ao carrinho.
  - 03/12/2026: Adicionado botão "Voltar para a Página Inicial" dentro do modal
                de produto e botão contextual (#btnVoltarFiltro) sempre que uma
                categoria ou pesquisa estiver ativa.
  - 03/12/2026: Aplicado fundo gradiente escuro e object-fit contain tanto na
                foto principal quanto nas miniaturas do modal de detalhes.
================================================================================
*/

const API_BASE_URL = ''; // URL opcional do backend Flask para frete/pedidos/cliques
const DATA_JSON_URL = 'data/produtos.json';

const estado = {
  produtos: [],
  geradoEm: null,
  filtroCategoria: 'TODAS',
  termoBusca: '',
  carrinho: JSON.parse(localStorage.getItem('mydoll_carrinho') || '[]'),
  freteSelecionado: null,
  variacoesEscolhidas: {} // chave: produto.id -> valor: tamanho ("P", "M", "G")
};

function normalizarTexto(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

document.addEventListener('DOMContentLoaded', async () => {
  bindEventos();
  await carregarProdutos();
  atualizarBadgeCarrinho();
});

window.voltarPaginaInicial = function (e) {
  if (e) e.preventDefault();
  estado.filtroCategoria = 'TODAS';
  estado.termoBusca = '';

  const selectCat = document.getElementById('selectCategoria');
  if (selectCat) selectCat.value = 'TODAS';

  const campoBusca = document.getElementById('campoBusca');
  if (campoBusca) campoBusca.value = '';

  fecharModal();
  fecharCarrinho();
  renderizarVitrine();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

function bindEventos() {
  const brandHome = document.getElementById('brandHome');
  if (brandHome) brandHome.addEventListener('click', window.voltarPaginaInicial);

  const btnPaginaInicial = document.getElementById('btnPaginaInicial');
  if (btnPaginaInicial) btnPaginaInicial.addEventListener('click', window.voltarPaginaInicial);

  const btnContinuarComprando = document.getElementById('btnContinuarComprando');
  if (btnContinuarComprando) btnContinuarComprando.addEventListener('click', window.voltarPaginaInicial);

  const selectCat = document.getElementById('selectCategoria');
  if (selectCat) {
    selectCat.addEventListener('change', (e) => {
      estado.filtroCategoria = e.target.value;
      renderizarVitrine();
    });
  }

  const campoBusca = document.getElementById('campoBusca');
  if (campoBusca) {
    const atualizarBusca = () => {
      estado.termoBusca = normalizarTexto(campoBusca.value);
      renderizarVitrine();
    };
    campoBusca.addEventListener('input', atualizarBusca);
    campoBusca.addEventListener('search', atualizarBusca);
    campoBusca.addEventListener('keyup', atualizarBusca);
  }

  document.getElementById('btnAbrirCarrinho').addEventListener('click', abrirCarrinho);
  document.getElementById('btnFecharCarrinho').addEventListener('click', fecharCarrinho);
  document.getElementById('btnFecharModal').addEventListener('click', fecharModal);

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
  try {
    const resp = await fetch(`${DATA_JSON_URL}?t=${Date.now()}`);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const payload = await resp.json();

    const lista = Array.isArray(payload) ? payload : (payload.produtos || []);
    estado.geradoEm = payload.gerado_em || null;

    estado.produtos = [...lista].sort(
      (a, b) => Number(Boolean(b.destaque)) - Number(Boolean(a.destaque))
    );
    renderizarVitrine();
  } catch (err) {
    console.error('Erro ao carregar data/produtos.json:', err);
    document.getElementById('gridProdutos').innerHTML =
      `<p style="color: var(--text-muted); grid-column: 1 / -1;">Catálogo em atualização. Tente novamente em instantes.</p>`;
  }
}

function formatarMoeda(valor) {
  return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function obterEstadoCompraProduto(prod) {
  const esgotado = prod.origem_tipo !== 'AFILIADO' && Number(prod.estoque_qtd) <= 0;
  const semPreco = prod.preco === null || prod.preco === undefined || Number(prod.preco) <= 0;

  let varAtivaObj = null;
  let varEscolhida = null;

  if (prod.variacoes && prod.variacoes.length > 0) {
    varEscolhida = estado.variacoesEscolhidas[prod.id] ||
      (prod.variacoes.find(v => Number(v.estoque_qtd) > 0) || prod.variacoes[0]).tamanho;
    estado.variacoesEscolhidas[prod.id] = varEscolhida;
    varAtivaObj = prod.variacoes.find(v => v.tamanho === varEscolhida) || null;
  }

  const precoEfetivo = (varAtivaObj && varAtivaObj.preco_override !== null && varAtivaObj.preco_override !== undefined)
    ? varAtivaObj.preco_override
    : prod.preco;

  return { esgotado, semPreco, varEscolhida, varAtivaObj, precoEfetivo };
}

function renderizarVitrine() {
  const grid = document.getElementById('gridProdutos');
  const tituloSecao = document.getElementById('tituloSecao');
  const btnVoltarFiltro = document.getElementById('btnVoltarFiltro');
  const termo = estado.termoBusca;
  const filtroAtivo = estado.filtroCategoria !== 'TODAS' || Boolean(termo);

  if (tituloSecao) {
    if (estado.filtroCategoria !== 'TODAS') {
      tituloSecao.textContent = `Categoria: ${estado.filtroCategoria}`;
    } else if (termo) {
      tituloSecao.textContent = `Resultado da busca: "${termo}"`;
    } else {
      tituloSecao.textContent = 'Catálogo de Produtos';
    }
  }

  if (btnVoltarFiltro) {
    btnVoltarFiltro.classList.toggle('hidden', !filtroAtivo);
  }

  const filtrados = estado.produtos.filter(p => {
    const matchCat = estado.filtroCategoria === 'TODAS' || p.categoria === estado.filtroCategoria;
    if (!matchCat) return false;
    if (!termo) return true;

    const textoIndexado = normalizarTexto(
      `${p.titulo || ''} ${p.sku || ''} ${p.categoria || ''} ${p.tamanho_boneca || ''} ${p.material || ''}`
    );
    return textoIndexado.includes(termo);
  });

  document.getElementById('contadorProdutos').textContent =
    `${filtrados.length} ${filtrados.length === 1 ? 'item' : 'itens'}`;

  if (filtrados.length === 0) {
    grid.innerHTML = `<p style="color: var(--text-muted); grid-column: 1 / -1;">Nenhum produto encontrado para a pesquisa realizada.</p>`;
    return;
  }

  grid.innerHTML = filtrados.map(prod => montarCardProduto(prod)).join('');
}

function montarCardProduto(prod) {
  const { esgotado, semPreco, varEscolhida, precoEfetivo } = obterEstadoCompraProduto(prod);
  const imgPrincipal = prod.imagem || (prod.imagens && prod.imagens[0]) || 'assets/logo/logo_android.png';

  let badgeHtml = '';
  if (prod.origem_tipo === 'MYDOLL_DTF') {
    badgeHtml = `<span class="badge-origem badge-dtf">Personalizável</span>`;
  } else if (prod.origem_tipo === 'AFILIADO') {
    badgeHtml = `<span class="badge-origem badge-afiliado">${prod.plataforma_afiliado || 'Parceiro'}</span>`;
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
    precoHtml = `<div class="card-price consulta">Preço em definição</div>`;
  } else {
    precoHtml = `<div class="card-price">${formatarMoeda(precoEfetivo)}</div>`;
  }

  const qtdFotos = prod.imagens ? prod.imagens.length : 0;

  return `
    <article class="card-produto">
      <div class="card-thumb" onclick="abrirDetalhes(${prod.id})">
        ${badgeHtml}
        <img src="${imgPrincipal}" alt="${prod.titulo}" loading="lazy">
        ${qtdFotos > 1 ? `<span style="position:absolute; bottom:6px; right:6px; background:rgba(15,17,21,0.82); color:#FFFFFF; font-size:0.68rem; padding:2px 6px; border-radius:5px; border:1px solid var(--border-subtle);">+${qtdFotos - 1} fotos</span>` : ''}
        ${esgotado ? '<div class="badge-esgotado">ESGOTADO</div>' : ''}
      </div>
      <div class="card-body">
        <div class="card-meta">
          <span>${prod.categoria}</span>
          <span>SKU: ${prod.sku}</span>
        </div>
        <h3 class="card-title" onclick="abrirDetalhes(${prod.id})">${prod.titulo}</h3>
        <div class="card-compat" title="${prod.tamanho_boneca || ''}">${prod.tamanho_boneca || ''}</div>
        ${variacoesHtml}
        <div class="card-footer">
          ${precoHtml}
        </div>
      </div>
    </article>
  `;
}

window.selecionarVariacao = function (produtoId, tamanho, atualizarModal = false) {
  estado.variacoesEscolhidas[produtoId] = tamanho;
  renderizarVitrine();
  if (atualizarModal) {
    abrirDetalhes(produtoId);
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
  if (!prod) return;

  const { semPreco } = obterEstadoCompraProduto(prod);
  if (semPreco) return;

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
      peso_gramas: prod.peso_gramas || 200,
      preco_unitario: precoUnit,
      quantidade: 1
    });
  }

  salvarCarrinho();
  fecharModal();
  abrirCarrinho();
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
  document.getElementById('drawerCarrinho').classList.remove('hidden');
}

function fecharCarrinho() {
  document.getElementById('drawerCarrinho').classList.add('hidden');
}

function renderizarCarrinho() {
  const container = document.getElementById('listaItensCarrinho');
  if (estado.carrinho.length === 0) {
    container.innerHTML = `<p style="color: var(--text-muted); text-align:center; margin-top: 24px;">Seu carrinho está vazio.</p>`;
    document.getElementById('valorSubtotal').textContent = 'R$ 0,00';
    document.getElementById('valorTotalCarrinho').textContent = 'R$ 0,00';
    return;
  }

  container.innerHTML = estado.carrinho.map((item, idx) => `
    <div class="carrinho-item">
      <div>
        <strong style="font-size:0.88rem; display:block;">${item.titulo}</strong>
        <span style="font-size:0.78rem; color:var(--text-muted);">
          ${item.variacao_nome ? `Tam: ${item.variacao_nome} • ` : ''}Qtd: ${item.quantidade}
          ${item.personalizacao_texto ? `<br>Estampa: "${item.personalizacao_texto}"` : ''}
        </span>
      </div>
      <div style="text-align:right;">
        <strong style="color:var(--primary); display:block;">${formatarMoeda(item.preco_unitario * item.quantidade)}</strong>
        <button type="button" class="btn-ghost" style="padding:2px 7px; font-size:0.75rem; margin-top:4px;" onclick="removerItemCarrinho(${idx})">Remover</button>
      </div>
    </div>
  `).join('');

  atualizarTotaisCarrinho();
}

window.removerItemCarrinho = function (index) {
  estado.carrinho.splice(index, 1);
  salvarCarrinho();
  renderizarCarrinho();
};

function atualizarTotaisCarrinho() {
  const subtotal = estado.carrinho.reduce((acc, i) => acc + (i.preco_unitario * i.quantidade), 0);
  const frete = estado.freteSelecionado ? Number(estado.freteSelecionado.valor) : 0;
  document.getElementById('valorSubtotal').textContent = formatarMoeda(subtotal);
  document.getElementById('valorFreteResumo').textContent = estado.freteSelecionado ? formatarMoeda(frete) : 'A calcular';
  document.getElementById('valorTotalCarrinho').textContent = formatarMoeda(subtotal + frete);
}

function simularCalculoFrete() {
  const cep = document.getElementById('inputCepFrete').value;
  const box = document.getElementById('resultadoFrete');
  if (cep.length !== 8) {
    box.textContent = 'Informe um CEP válido com 8 dígitos.';
    return;
  }
  estado.freteSelecionado = { servico: 'PAC / Mini Envios', prazo_dias: 5, valor: 18.90 };
  box.textContent = `${estado.freteSelecionado.servico} — ${formatarMoeda(estado.freteSelecionado.valor)} (até ${estado.freteSelecionado.prazo_dias} dias úteis)`;
  atualizarTotaisCarrinho();
}

window.abrirDetalhes = function (produtoId) {
  const prod = estado.produtos.find(p => p.id === produtoId);
  if (!prod) return;

  const { esgotado, semPreco, varEscolhida, precoEfetivo } = obterEstadoCompraProduto(prod);

  const fotos = (prod.imagens && prod.imagens.length > 0)
    ? prod.imagens
    : [prod.imagem || 'assets/logo/logo_android.png'];

  const miniaturasHtml = fotos.length > 1
    ? `<div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:10px;">
         ${fotos.map((src, idx) => `
           <img src="${src}" alt="Foto ${idx + 1}"
             onclick="document.getElementById('modalFotoPrincipal').src='${src}'"
             style="width:54px; height:54px; object-fit:contain; padding:3px; background:radial-gradient(circle, #252A36 0%, #14171F 100%); border-radius:8px; cursor:pointer; border:1px solid var(--border-subtle);">
         `).join('')}
       </div>`
    : '';

  const variacoesModalHtml = (prod.variacoes && prod.variacoes.length > 0)
    ? `<div style="margin-top:4px;">
         <span style="font-size:0.8rem; color:var(--text-muted); display:block; margin-bottom:6px;">Selecione o tamanho:</span>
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

  const personalizacaoModalHtml = prod.origem_tipo === 'MYDOLL_DTF'
    ? `<div class="card-personalizacao" style="margin-top:4px;">
         <input type="text" id="modal-pers-${prod.id}" maxlength="100" placeholder="Nome para estampa (opcional)">
       </div>`
    : '';

  let acaoModalHtml = '';
  if (prod.origem_tipo === 'AFILIADO') {
    acaoModalHtml = `
      ${!semPreco ? `<div style="font-size:1.35rem; font-weight:800;">${formatarMoeda(precoEfetivo)}</div>` : ''}
      <button type="button" class="btn-secondary btn-full" onclick="abrirAfiliado(${prod.id})">Ver na ${prod.plataforma_afiliado || 'Loja Parceira'} ↗</button>
    `;
  } else if (esgotado) {
    acaoModalHtml = `
      <div style="font-size:1.05rem; font-weight:700; color:var(--text-muted);">Produto Esgotado</div>
      <button type="button" class="btn-primary btn-full" disabled>Esgotado</button>
    `;
  } else if (semPreco) {
    acaoModalHtml = `
      <div style="font-size:1rem; font-weight:700; color:var(--primary);">Preço em definição (cadastro em atualização)</div>
    `;
  } else {
    acaoModalHtml = `
      <div style="font-size:1.4rem; font-weight:800; color:#FFFFFF;">${formatarMoeda(precoEfetivo)}</div>
      <button type="button" class="btn-primary btn-full" onclick="adicionarCarrinho(${prod.id})">Adicionar ao Carrinho</button>
    `;
  }

  const box = document.getElementById('modalProdutoConteudo');
  box.innerHTML = `
    <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 20px; align-items:start;">
      <div>
        <img id="modalFotoPrincipal" src="${fotos[0]}" alt="${prod.titulo}" style="width:100%; border-radius:12px; padding:8px; object-fit:contain; background:radial-gradient(circle, #252A36 0%, #14171F 100%);">
        ${miniaturasHtml}
      </div>
      <div style="display:flex; flex-direction:column; gap:10px;">
        <span style="font-size:0.78rem; color:var(--primary); font-weight:700;">${prod.categoria} • SKU ${prod.sku}</span>
        <h2 style="font-size:1.25rem; line-height:1.3;">${prod.titulo}</h2>
        <p style="color:var(--text-muted); font-size:0.88rem;">${prod.descricao || ''}</p>
        ${prod.material ? `<p style="font-size:0.84rem;"><strong>Material:</strong> ${prod.material}</p>` : ''}
        ${prod.conteudo_embalagem ? `<p style="font-size:0.84rem;"><strong>Conteúdo:</strong> ${prod.conteudo_embalagem}</p>` : ''}
        ${prod.tamanho_boneca ? `<p style="font-size:0.84rem;"><strong>Compatibilidade:</strong> ${prod.tamanho_boneca}</p>` : ''}
        ${variacoesModalHtml}
        ${personalizacaoModalHtml}
        <div style="margin-top:6px; padding-top:12px; border-top:1px solid var(--border-subtle); display:flex; flex-direction:column; gap:8px;">
          ${acaoModalHtml}
          <button type="button" class="btn-ghost btn-full" onclick="voltarPaginaInicial()">← Voltar para a Página Inicial</button>
        </div>
        ${prod.aviso_legal ? `<p style="font-size:0.76rem; color:var(--text-muted);">${prod.aviso_legal}</p>` : ''}
      </div>
    </div>
  `;
  document.getElementById('modalProduto').classList.remove('hidden');
};

function fecharModal() {
  document.getElementById('modalProduto').classList.add('hidden');
}
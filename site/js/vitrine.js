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
  - 03/12/2026: Conectado ao formato real de site/data/produtos.json (chaves
                produtos, imagem, imagens, tamanho, medida_boneca e destaque).
================================================================================
*/

const API_BASE_URL = ''; // URL opcional do backend Flask para frete/pedidos/cliques
const DATA_JSON_URL = 'data/produtos.json';
const WHATSAPP_LOJA = '5513999999999'; // Substituir pelo número oficial do ateliê

const estado = {
  produtos: [],
  geradoEm: null,
  filtroOrigem: 'TODOS',
  filtroCategoria: 'TODAS',
  termoBusca: '',
  sacola: JSON.parse(localStorage.getItem('mydoll_sacola') || '[]'),
  freteSelecionado: null,
  variacoesEscolhidas: {} // chave: produto.id -> valor: tamanho ("P", "M", "G")
};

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

  // Avançar com Enter no campo de CEP (somente dígitos, sem máscara)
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

    // Ordena mantendo itens com destaque=true primeiro
    estado.produtos = lista.sort((a, b) => Number(Boolean(b.destaque)) - Number(Boolean(a.destaque)));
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

function renderizarVitrine() {
  const grid = document.getElementById('gridProdutos');
  const filtrados = estado.produtos.filter(p => {
    const matchOrigem = estado.filtroOrigem === 'TODOS' || p.origem_tipo === estado.filtroOrigem;
    const matchCat = estado.filtroCategoria === 'TODAS' || p.categoria === estado.filtroCategoria;
    const matchBusca = !estado.termoBusca ||
      (p.titulo && p.titulo.toLowerCase().includes(estado.termoBusca)) ||
      (p.sku && p.sku.toLowerCase().includes(estado.termoBusca)) ||
      (p.tamanho_boneca && p.tamanho_boneca.toLowerCase().includes(estado.termoBusca)) ||
      (p.categoria && p.categoria.toLowerCase().includes(estado.termoBusca));
    return matchOrigem && matchCat && matchBusca;
  });

  document.getElementById('contadorProdutos').textContent =
    `${filtrados.length} ${filtrados.length === 1 ? 'item' : 'itens'}`;

  if (filtrados.length === 0) {
    grid.innerHTML = `<p style="color: var(--text-muted); grid-column: 1 / -1;">Nenhum produto encontrado para o filtro selecionado.</p>`;
    return;
  }

  grid.innerHTML = filtrados.map(prod => montarCardProduto(prod)).join('');
}

function montarCardProduto(prod) {
  const esgotado = prod.origem_tipo !== 'AFILIADO' && Number(prod.estoque_qtd) <= 0;
  const sobConsulta = prod.origem_tipo === 'ESTOQUE_PROPRIO' && (prod.preco === null || prod.preco === undefined);
  const imgPrincipal = prod.imagem || (prod.imagens && prod.imagens[0]) || 'assets/logo/logo_android.png';

  let badgeHtml = '';
  if (prod.origem_tipo === 'MYDOLL_DTF') {
    badgeHtml = `<span class="badge-origem badge-dtf">Personalizável</span>`;
  } else if (prod.origem_tipo === 'AFILIADO') {
    badgeHtml = `<span class="badge-origem badge-afiliado">${prod.plataforma_afiliado || 'Parceiro'}</span>`;
  } else {
    badgeHtml = `<span class="badge-origem badge-proprio">${prod.destaque ? '★ Destaque' : 'Pronta Entrega'}</span>`;
  }

  // Variações (formato real: tamanho, medida_boneca, estoque_qtd, preco_override)
  let variacoesHtml = '';
  let varAtivaObj = null;
  if (prod.variacoes && prod.variacoes.length > 0) {
    const varEscolhida = estado.variacoesEscolhidas[prod.id] ||
      (prod.variacoes.find(v => Number(v.estoque_qtd) > 0) || prod.variacoes[0]).tamanho;
    estado.variacoesEscolhidas[prod.id] = varEscolhida;
    varAtivaObj = prod.variacoes.find(v => v.tamanho === varEscolhida) || null;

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

  // Campo de personalização para MYDOLL_DTF
  const personalizacaoHtml = prod.origem_tipo === 'MYDOLL_DTF'
    ? `<div class="card-personalizacao">
         <input type="text" id="pers-${prod.id}" maxlength="100" placeholder="Nome para estampa (opcional)">
       </div>`
    : '';

  // Preço efetivo (considera preco_override da variação quando existir)
  const precoEfetivo = (varAtivaObj && varAtivaObj.preco_override !== null && varAtivaObj.preco_override !== undefined)
    ? varAtivaObj.preco_override
    : prod.preco;

  let precoHtml = '';
  let botaoHtml = '';
  let avisoHtml = '';

  if (prod.origem_tipo === 'AFILIADO') {
    precoHtml = precoEfetivo ? `<div class="card-price">${formatarMoeda(precoEfetivo)}</div>` : '';
    botaoHtml = `<button type="button" class="btn-secondary btn-full" onclick="abrirAfiliado(${prod.id})">Ver na ${prod.plataforma_afiliado || 'Loja Parceira'} ↗</button>`;
    avisoHtml = `<div class="aviso-afiliado">${prod.aviso_legal || ''}</div>`;
  } else if (esgotado) {
    precoHtml = `<div class="card-price">${precoEfetivo ? formatarMoeda(precoEfetivo) : 'Indisponível'}</div>`;
    botaoHtml = `<button type="button" class="btn-primary btn-full" disabled>Esgotado</button>`;
  } else if (sobConsulta) {
    precoHtml = `<div class="card-price consulta">Valor sob consulta</div>`;
    botaoHtml = `<button type="button" class="btn-secondary btn-full" onclick="consultarWhatsApp(${prod.id})">Consultar no WhatsApp</button>`;
  } else {
    precoHtml = `<div class="card-price">${formatarMoeda(precoEfetivo)}</div>`;
    botaoHtml = `<button type="button" class="btn-primary btn-full" onclick="adicionarSacola(${prod.id})">Adicionar à Sacola</button>`;
  }

  const qtdFotos = prod.imagens ? prod.imagens.length : 0;

  return `
    <article class="card-produto">
      <div class="card-thumb" onclick="abrirDetalhes(${prod.id})">
        ${badgeHtml}
        <img src="${imgPrincipal}" alt="${prod.titulo}" loading="lazy">
        ${qtdFotos > 1 ? `<span style="position:absolute; bottom:8px; right:8px; background:rgba(15,17,21,0.82); color:var(--text-main); font-size:0.7rem; padding:2px 7px; border-radius:6px; border:1px solid var(--border-subtle);">+${qtdFotos - 1} fotos</span>` : ''}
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

window.selecionarVariacao = function (produtoId, tamanho) {
  estado.variacoesEscolhidas[produtoId] = tamanho;
  renderizarVitrine();
};

window.consultarWhatsApp = function (produtoId) {
  const prod = estado.produtos.find(p => p.id === produtoId);
  if (!prod) return;
  const tam = estado.variacoesEscolhidas[prod.id];
  const detalheTam = tam ? ` - Tamanho ${tam}` : '';
  const msg = encodeURIComponent(`Olá! Gostaria de consultar o valor e disponibilidade do item: ${prod.titulo}${detalheTam} (SKU: ${prod.sku}).`);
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

  const tamanhoEscolhido = estado.variacoesEscolhidas[prod.id] || null;
  const variacaoObj = (prod.variacoes && tamanhoEscolhido)
    ? prod.variacoes.find(v => v.tamanho === tamanhoEscolhido)
    : null;

  const precoUnit = (variacaoObj && variacaoObj.preco_override !== null && variacaoObj.preco_override !== undefined)
    ? Number(variacaoObj.preco_override)
    : Number(prod.preco);

  const inputPers = document.getElementById(`pers-${prod.id}`);
  const personalizacao = inputPers ? inputPers.value.trim() : '';

  const chaveItem = `${prod.id}-${tamanhoEscolhido || 'base'}-${personalizacao}`;
  const existente = estado.sacola.find(i => i.chave === chaveItem);

  if (existente) {
    existente.quantidade += 1;
  } else {
    estado.sacola.push({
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
  estado.freteSelecionado = { servico: 'PAC / Mini Envios', prazo_dias: 5, valor: 18.90 };
  box.textContent = `${estado.freteSelecionado.servico} — ${formatarMoeda(estado.freteSelecionado.valor)} (até ${estado.freteSelecionado.prazo_dias} dias úteis)`;
  atualizarTotaisSacola();
}

window.abrirDetalhes = function (produtoId) {
  const prod = estado.produtos.find(p => p.id === produtoId);
  if (!prod) return;

  const fotos = (prod.imagens && prod.imagens.length > 0)
    ? prod.imagens
    : [prod.imagem || 'assets/logo/logo_android.png'];

  const miniaturasHtml = fotos.length > 1
    ? `<div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:10px;">
         ${fotos.map((src, idx) => `
           <img src="${src}" alt="Foto ${idx + 1}"
             onclick="document.getElementById('modalFotoPrincipal').src='${src}'"
             style="width:54px; height:54px; object-fit:cover; border-radius:8px; cursor:pointer; border:1px solid var(--border-subtle);">
         `).join('')}
       </div>`
    : '';

  const box = document.getElementById('modalProdutoConteudo');
  box.innerHTML = `
    <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 20px; align-items:start;">
      <div>
        <img id="modalFotoPrincipal" src="${fotos[0]}" alt="${prod.titulo}" style="width:100%; border-radius:12px; background:#12151C;">
        ${miniaturasHtml}
      </div>
      <div style="display:flex; flex-direction:column; gap:10px;">
        <span style="font-size:0.78rem; color:var(--primary); font-weight:700;">${prod.categoria} • SKU ${prod.sku}</span>
        <h2 style="font-size:1.3rem;">${prod.titulo}</h2>
        <p style="color:var(--text-muted); font-size:0.9rem;">${prod.descricao || ''}</p>
        ${prod.material ? `<p style="font-size:0.85rem;"><strong>Material:</strong> ${prod.material}</p>` : ''}
        ${prod.conteudo_embalagem ? `<p style="font-size:0.85rem;"><strong>Conteúdo:</strong> ${prod.conteudo_embalagem}</p>` : ''}
        ${prod.tamanho_boneca ? `<p style="font-size:0.85rem;"><strong>Compatibilidade:</strong> ${prod.tamanho_boneca}</p>` : ''}
        ${prod.aviso_legal ? `<p style="font-size:0.78rem; color:var(--text-muted); border-top:1px solid var(--border-subtle); padding-top:8px;">${prod.aviso_legal}</p>` : ''}
      </div>
    </div>
  `;
  document.getElementById('modalProduto').classList.remove('hidden');
};

function fecharModal() {
  document.getElementById('modalProduto').classList.add('hidden');
}
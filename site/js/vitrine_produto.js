/*
================================================================================
# PROJETO: Cantinho da Boneca (MyDoll)
# MÓDULO: site/js/vitrine_produto.js
# DATA DE CRIAÇÃO: 14/12/26
# TÍTULO: Modal de Detalhes do Produto, Galeria, Zoom e Redirecionamento Afiliado
# FUNÇÃO: Controla a abertura e fechamento do modal de detalhes do produto
#           (#modalProduto), seleção de miniaturas, navegação entre fotos,
#           zoom ampliado em tela cheia (#modalZoomImagemOverlay), registro de
#           cliques de afiliado e exibição do logo do marketplace parceiro à
#           esquerda e do botão compacto "Ver oferta" alinhado à direita.
#
# HISTÓRICO DE ALTERAÇÕES:
# 14/12/26: Criação inicial desmembrada de site/js/vitrine.js, adicionando
#           mapeamento de logos dos parceiros (MERCADO_LIVRE, SHOPEE, AMAZON,
#           MAGALU) dentro do botão "Ver oferta" na ordem: texto -> logo -> lupa.
# 14/12/26: Adicionado title descritivo da loja parceira no logo embutido e
#           ajustado espaçamento/contraste do botão "Ver oferta" para destacar
#           o logo ampliado (.btn-oferta-loja-logo) no desktop e mobile.
# 16/12/26: Removido o logo de dentro do botão "Ver oferta", posicionando o
#           logo do parceiro à esquerda (com mesma altura do botão) e o botão
#           compacto "Ver oferta + lupa" alinhado à direita (.oferta-acao-row).
================================================================================
*/

const LOGOS_PLATAFORMAS_AFILIADO = {
  MERCADO_LIVRE: {
    src: 'assets/lojas/mercado_livre_logo.png',
    nome: 'Mercado Livre'
  },
  SHOPEE: {
    src: 'assets/lojas/shoppe_logo.png',
    nome: 'Shopee'
  },
  AMAZON: {
    src: 'assets/lojas/amazon_logo.png',
    nome: 'Amazon'
  },
  MAGALU: {
    src: 'assets/lojas/magalu_logo.png',
    nome: 'Magalu'
  }
};

function obterLogoPlataformaAfiliadoHtml(plataformaRaw) {
  const chave = String(plataformaRaw || '').trim().toUpperCase();
  const info = LOGOS_PLATAFORMAS_AFILIADO[chave];
  if (!info) return '';
  return `<img src="${info.src}" alt="${info.nome}" title="Loja parceira: ${info.nome}" class="btn-oferta-loja-logo" onerror="this.style.display='none'">`;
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

window.executarFechamentoZoomVisual = executarFechamentoZoomVisual;
window.executarFechamentoModalVisual = executarFechamentoModalVisual;

window.fecharPopstateProduto = function () {
  const zoomOverlay = document.getElementById('modalZoomImagemOverlay');
  if (zoomOverlay && !zoomOverlay.classList.contains('hidden')) {
    executarFechamentoZoomVisual();
    return true;
  }

  const modalProd = document.getElementById('modalProduto');
  if (modalProd && !modalProd.classList.contains('hidden')) {
    executarFechamentoModalVisual();
    return true;
  }

  return false;
};

window.tratarEscapeProduto = function (e) {
  const zoomOverlay = document.getElementById('modalZoomImagemOverlay');
  if (zoomOverlay && !zoomOverlay.classList.contains('hidden')) {
    e.preventDefault();
    window.fecharZoomImagemModal();
    return true;
  }

  const modalProd = document.getElementById('modalProduto');
  if (modalProd && !modalProd.classList.contains('hidden')) {
    e.preventDefault();
    fecharModal();
    return true;
  }

  return false;
};

window.tratarSetasGaleria = function (e) {
  const zoomOverlay = document.getElementById('modalZoomImagemOverlay');
  const zoomAberto = zoomOverlay && !zoomOverlay.classList.contains('hidden');
  const modalProd = document.getElementById('modalProduto');
  const modalProdAberto = modalProd && !modalProd.classList.contains('hidden');

  if (!zoomAberto && !modalProdAberto) return false;

  const ativoTag = document.activeElement ? document.activeElement.tagName : '';
  if (ativoTag === 'INPUT' || ativoTag === 'TEXTAREA') return false;

  e.preventDefault();
  window.navegarFotoModal(e.key === 'ArrowRight' ? 1 : -1);
  return true;
};

window.bindEventosProduto = function () {
  const btnFecharModal = document.getElementById('btnFecharModal');
  if (btnFecharModal) {
    btnFecharModal.addEventListener('click', fecharModal);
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
      <button type="button" onclick="navegarFotoModal(1)" aria-label="Próxima foto" title="Próxima"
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
    const logoParceiroHtml = obterLogoPlataformaAfiliadoHtml(prod.plataforma_afiliado);
    acaoModalHtml = `
      ${!semPreco ? `<div style="font-size:${mobile ? '1.15rem' : '1.35rem'}; font-weight:800;">${formatarMoeda(precoEfetivo)}</div>` : ''}
      ${avisoLegalHtml}
      <div class="oferta-acao-row">
        ${logoParceiroHtml}
        <button type="button" class="btn-primary btn-ver-oferta" onclick="abrirAfiliado(${prod.id})">
          <span>Ver oferta</span>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
        </button>
      </div>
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
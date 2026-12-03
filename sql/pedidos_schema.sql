-- ==============================================================================
-- PROJETO: Cantinho da Boneca (MyDoll)
-- MÓDULO: sql/pedidos_schema.sql
-- DATA DE CRIAÇÃO: 03/12/2026
-- TÍTULO: Estrutura das Tabelas de Pedidos e Itens do Pedido
-- FUNÇÃO: Cria as tabelas `pedidos` e `pedido_itens` no banco `mydoll_db`.
-- HISTÓRICO DE ALTERAÇÕES:
-- 03/12/2026: Criação inicial das tabelas pedidos e pedido_itens.
-- ==============================================================================

USE mydoll_db;

CREATE TABLE IF NOT EXISTS pedidos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    codigo_pedido VARCHAR(32) UNIQUE NOT NULL,
    cliente_nome VARCHAR(140) NOT NULL,
    cliente_whatsapp VARCHAR(25) NOT NULL,
    cliente_email VARCHAR(140) NOT NULL,
    cliente_cpf VARCHAR(18) NULL,
    cep VARCHAR(9) NOT NULL,
    logradouro VARCHAR(180) NOT NULL,
    numero VARCHAR(25) NOT NULL,
    complemento VARCHAR(100) NULL,
    bairro VARCHAR(100) NOT NULL,
    cidade VARCHAR(100) NOT NULL,
    uf CHAR(2) NOT NULL,
    forma_pagamento ENUM('PIX', 'PAGSEGURO') NOT NULL DEFAULT 'PIX',
    status_pedido ENUM(
        'AGUARDANDO_PAGAMENTO',
        'PAGO',
        'EM_PREPARACAO',
        'ENVIADO',
        'ENTREGUE',
        'CANCELADO'
    ) NOT NULL DEFAULT 'AGUARDANDO_PAGAMENTO',
    frete_servico VARCHAR(80) NOT NULL DEFAULT 'PAC / Mini Envios',
    frete_prazo_dias INT NOT NULL DEFAULT 5,
    valor_subtotal DECIMAL(10, 2) NOT NULL,
    valor_frete DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    valor_total DECIMAL(10, 2) NOT NULL,
    codigo_rastreio VARCHAR(60) NULL,
    observacoes TEXT NULL,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_pedido_whatsapp (cliente_whatsapp),
    INDEX idx_pedido_email (cliente_email),
    INDEX idx_pedido_status (status_pedido)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pedido_itens (
    id INT AUTO_INCREMENT PRIMARY KEY,
    pedido_id INT NOT NULL,
    produto_id INT NOT NULL,
    sku VARCHAR(30) NOT NULL,
    titulo VARCHAR(180) NOT NULL,
    variacao_nome VARCHAR(40) NULL,
    personalizacao_texto VARCHAR(120) NULL,
    quantidade INT NOT NULL DEFAULT 1,
    preco_unitario DECIMAL(10, 2) NOT NULL,
    subtotal_item DECIMAL(10, 2) NOT NULL,
    CONSTRAINT fk_pedido_itens_pedido
        FOREIGN KEY (pedido_id) REFERENCES pedidos(id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

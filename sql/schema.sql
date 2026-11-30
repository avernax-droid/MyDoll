CREATE DATABASE IF NOT EXISTS mydoll_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE mydoll_db;

CREATE TABLE IF NOT EXISTS produtos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sku VARCHAR(30) UNIQUE NOT NULL,
    titulo VARCHAR(180) NOT NULL,
    slug VARCHAR(200) UNIQUE NOT NULL,
    origem_tipo ENUM('MYDOLL_DTF', 'ESTOQUE_PROPRIO', 'AFILIADO') NOT NULL DEFAULT 'ESTOQUE_PROPRIO',
    categoria VARCHAR(80) NOT NULL,
    tamanho_boneca VARCHAR(80) NULL,
    material VARCHAR(80) NULL,
    conteudo_embalagem TEXT NULL,
    descricao TEXT NULL,
    comprimento_cm DECIMAL(6, 2) NULL,
    largura_cm DECIMAL(6, 2) NULL,
    altura_cm DECIMAL(6, 2) NULL,
    peso_gramas INT NULL,
    preco DECIMAL(10, 2) NULL,
    estoque_qtd INT NOT NULL DEFAULT 1,
    link_afiliado VARCHAR(500) NULL,
    plataforma_afiliado ENUM('AMAZON', 'MERCADO_LIVRE', 'SHOPEE') NULL,
    imagem_principal VARCHAR(255) NULL,
    aviso_legal VARCHAR(255) DEFAULT 'Idade mínima recomendada: 3 anos. Garantia de fábrica: 30 dias.',
    destaque TINYINT(1) NOT NULL DEFAULT 0,
    ativo TINYINT(1) NOT NULL DEFAULT 1,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO produtos (
    sku, titulo, slug, origem_tipo, categoria, tamanho_boneca, material,
    conteudo_embalagem, descricao, comprimento_cm, largura_cm, altura_cm,
    peso_gramas, preco, estoque_qtd, imagem_principal, aviso_legal, destaque, ativo
) VALUES (
    '03038',
    'Kit Papinha para Bonecas com Pratinho Divisória, Garfo e Colher - Lilás',
    '03038-kit-papinha-para-bonecas-lilas',
    'ESTOQUE_PROPRIO',
    'Alimentação e Papinha',
    'Bonecas médias e grandes (Baby Alive, Reborn, Nenuco)',
    'Plástico',
    '1 pratinho com divisória, 1 garfinho e 1 colherinha',
    'Kit papinha completo na cor lilás para tornar a brincadeira de cuidar das bonecas ainda mais real e divertida. Peças leves, resistentes e fáceis de higienizar.',
    3.50,
    14.50,
    21.00,
    350,
    24.90,
    1,
    '03038 - Kit papinha 6.jpg.jpeg',
    'Idade mínima recomendada: 3 anos. Garantia de fábrica: 30 dias.',
    1,
    1
) ON DUPLICATE KEY UPDATE titulo = VALUES(titulo);

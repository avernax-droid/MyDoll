#!/usr/bin/env python3
"""
================================================================================
ARQUIVO: scripts/tratar_imagens_produtos.py
PROJETO: Cantinho da Boneca (MyDoll)
AUTOR: Antonio Verna Neto
DATA CRIAÇÃO: 03/12/2026
DESCRIÇÃO: Processa em lote as imagens dos produtos cadastrados:
           1. Faz backup completo de app/static/assets/produtos/ em
              backup_imagens_originais/<timestamp>/.
           2. Ignora automaticamente imagens vinculadas a produtos AFILIADO
              (Guia de Compras) para não destruir fotos ambientadas, salvo
              quando executado com --incluir-afiliados.
           3. Remove o fundo via rembg (isnet-general-use/u2net com
              alpha_matting) gerando PNG com transparência real.
           4. Aplica auto-crop (recorte das bordas transparentes vazias),
              redimensiona para no máximo 1000x1000 px e aprimora nitidez/contraste.
           5. Salva o .png otimizado na pasta mestre do backoffice e espelha em
              site/assets/produtos/, removendo os .jpeg/.jpg antigos.
           6. Atualiza os nomes de arquivo nas tabelas produtos.imagem_principal
              e produto_imagens.arquivo no MySQL (mydoll_db).
HISTÓRICO DE MODIFICAÇÕES:
  - 03/12/2026: Criação inicial para tratamento visual em lote das fotos.
  - 12/12/2026: Ignora automaticamente arquivos de produtos AFILIADO por
                padrão (adicionado parâmetro --incluir-afiliados), aplica
                modelo isnet-general-use com alpha_matting suave e ajusta
                porta padrão do MySQL para 3307.
================================================================================
"""

import os
import sys
import shutil
from io import BytesIO
from datetime import datetime
from pathlib import Path

from dotenv import load_dotenv
import mysql.connector
from PIL import Image, ImageEnhance, ImageOps
from rembg import remove, new_session


PROJECT_ROOT = Path("/home/userverna/MyDoll")
PASTA_MESTRE = PROJECT_ROOT / "app" / "static" / "assets" / "produtos"
PASTA_SITE = PROJECT_ROOT / "site" / "assets" / "produtos"
PASTA_BACKUP_BASE = PROJECT_ROOT / "backup_imagens_originais"

EXTENSOES_SUPORTADAS = {".jpg", ".jpeg", ".png", ".webp"}
TAMANHO_MAXIMO = 1000  # px no maior lado


def conectar_mysql():
    load_dotenv(PROJECT_ROOT / ".env")
    return mysql.connector.connect(
        host=os.getenv("DB_HOST", "127.0.0.1"),
        port=int(os.getenv("DB_PORT", "3307")),
        user=os.getenv("DB_USER", "root"),
        password=os.getenv("DB_PASSWORD", ""),
        database=os.getenv("DB_NAME", "mydoll_db"),
        charset="utf8mb4",
    )


def obter_arquivos_afiliados() -> set[str]:
    """Retorna os nomes de arquivos vinculados a produtos de origem AFILIADO."""
    conn = conectar_mysql()
    cursor = conn.cursor()
    arquivos_afiliados: set[str] = set()
    try:
        cursor.execute(
            """
            SELECT imagem_principal
            FROM produtos
            WHERE origem_tipo = 'AFILIADO' AND imagem_principal IS NOT NULL AND imagem_principal != ''
            """
        )
        for (arq,) in cursor.fetchall():
            if arq:
                arquivos_afiliados.add(arq.strip())

        cursor.execute(
            """
            SELECT pi.arquivo
            FROM produto_imagens pi
            INNER JOIN produtos p ON p.id = pi.produto_id
            WHERE p.origem_tipo = 'AFILIADO' AND pi.arquivo IS NOT NULL AND pi.arquivo != ''
            """
        )
        for (arq,) in cursor.fetchall():
            if arq:
                arquivos_afiliados.add(arq.strip())
    finally:
        cursor.close()
        conn.close()

    return arquivos_afiliados


def criar_backup() -> Path:
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    destino_backup = PASTA_BACKUP_BASE / timestamp
    destino_backup.mkdir(parents=True, exist_ok=True)

    arquivos = [p for p in PASTA_MESTRE.iterdir() if p.is_file()]
    for arq in arquivos:
        shutil.copy2(arq, destino_backup / arq.name)

    print(f"[BACKUP] {len(arquivos)} arquivo(s) salvos em: {destino_backup}")
    return destino_backup


def carregar_sessao_rembg():
    for modelo in ("isnet-general-use", "u2net"):
        try:
            sessao = new_session(modelo)
            print(f"[INFO] Modelo rembg carregado: {modelo}")
            return sessao
        except Exception:
            continue
    raise RuntimeError("Não foi possível inicializar nenhum modelo do rembg.")


def remover_fundo_suave(buf_png_bytes: bytes, sessao_rembg) -> Image.Image:
    try:
        saida_bytes = remove(
            buf_png_bytes,
            session=sessao_rembg,
            alpha_matting=True,
            alpha_matting_foreground_threshold=240,
            alpha_matting_background_threshold=15,
            alpha_matting_erode_size=5,
        )
    except Exception:
        saida_bytes = remove(buf_png_bytes, session=sessao_rembg)
    return Image.open(BytesIO(saida_bytes)).convert("RGBA")


def recortar_bordas_transparentes(img_rgba: Image.Image, margem_pct: float = 0.04) -> Image.Image:
    """Recorta sobras transparentes ao redor do objeto deixando uma margem suave."""
    alfa = img_rgba.getchannel("A")
    # Considera pixels com opacidade > 15 para ignorar ruído residual
    mascara = alfa.point(lambda p: 255 if p > 15 else 0)
    bbox = mascara.getbbox()
    if not bbox:
        return img_rgba

    x0, y0, x1, y1 = bbox
    largura_obj = x1 - x0
    altura_obj = y1 - y0
    margem = int(max(largura_obj, altura_obj) * margem_pct)

    x0 = max(0, x0 - margem)
    y0 = max(0, y0 - margem)
    x1 = min(img_rgba.width, x1 + margem)
    y1 = min(img_rgba.height, y1 + margem)
    return img_rgba.crop((x0, y0, x1, y1))


def melhorar_qualidade_rgba(img_rgba: Image.Image) -> Image.Image:
    """Aplica ajuste sutil de contraste e nitidez preservando o canal alfa."""
    r, g, b, a = img_rgba.split()
    rgb = Image.merge("RGB", (r, g, b))

    rgb = ImageEnhance.Contrast(rgb).enhance(1.06)
    rgb = ImageEnhance.Color(rgb).enhance(1.05)
    rgb = ImageEnhance.Sharpness(rgb).enhance(1.18)

    r2, g2, b2 = rgb.split()
    return Image.merge("RGBA", (r2, g2, b2, a))


def processar_arquivo(caminho_origem: Path, sessao_rembg) -> str:
    """Processa uma imagem e retorna o novo nome de arquivo .png."""
    novo_nome = f"{caminho_origem.stem}.png"
    destino_mestre = PASTA_MESTRE / novo_nome
    destino_site = PASTA_SITE / novo_nome

    with Image.open(caminho_origem) as img_raw:
        img_corrigida = ImageOps.exif_transpose(img_raw).convert("RGB")
        # Reduz antes da inferência se a foto original for gigante (ex.: 4000px)
        if max(img_corrigida.size) > 1600:
            img_corrigida.thumbnail((1600, 1600), Image.Resampling.LANCZOS)

        buf_entrada = BytesIO()
        img_corrigida.save(buf_entrada, format="PNG")

    img_sem_fundo = remover_fundo_suave(buf_entrada.getvalue(), sessao_rembg)
    img_recortada = recortar_bordas_transparentes(img_sem_fundo, margem_pct=0.04)

    if max(img_recortada.size) > TAMANHO_MAXIMO:
        img_recortada.thumbnail((TAMANHO_MAXIMO, TAMANHO_MAXIMO), Image.Resampling.LANCZOS)

    img_final = melhorar_qualidade_rgba(img_recortada)

    img_final.save(destino_mestre, format="PNG", optimize=True)
    shutil.copy2(destino_mestre, destino_site)

    # Remove arquivo antigo se tinha extensão diferente (.jpg/.jpeg/.webp)
    if caminho_origem.name != novo_nome:
        if caminho_origem.exists():
            caminho_origem.unlink()
        antigo_site = PASTA_SITE / caminho_origem.name
        if antigo_site.exists():
            antigo_site.unlink()

    return novo_nome


def atualizar_banco(mapa_nomes: dict[str, str]):
    """Atualiza produtos.imagem_principal e produto_imagens.arquivo no MySQL."""
    if not mapa_nomes:
        print("[BANCO] Nenhum nome de arquivo precisou ser alterado.")
        return

    conn = conectar_mysql()
    cursor = conn.cursor()
    total_prod = 0
    total_gal = 0

    try:
        for antigo, novo in mapa_nomes.items():
            if antigo == novo:
                continue

            cursor.execute(
                "UPDATE produtos SET imagem_principal = %s WHERE imagem_principal = %s",
                (novo, antigo),
            )
            total_prod += cursor.rowcount

            cursor.execute(
                "UPDATE produto_imagens SET arquivo = %s WHERE arquivo = %s",
                (novo, antigo),
            )
            total_gal += cursor.rowcount

        conn.commit()
        print(
            f"[BANCO] Atualizado com sucesso: {total_prod} capa(s) em 'produtos' "
            f"e {total_gal} registro(s) em 'produto_imagens'."
        )
    except Exception:
        conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()


def main():
    incluir_afiliados = "--incluir-afiliados" in sys.argv[1:]

    if not PASTA_MESTRE.exists():
        print(f"Pasta não encontrada: {PASTA_MESTRE}")
        sys.exit(1)

    PASTA_SITE.mkdir(parents=True, exist_ok=True)
    criar_backup()

    ignorados_afiliados = set() if incluir_afiliados else obter_arquivos_afiliados()
    if ignorados_afiliados:
        print(
            f"[INFO] {len(ignorados_afiliados)} arquivo(s) de produtos AFILIADO serão "
            f"preservados sem remoção de fundo (use --incluir-afiliados para forçar)."
        )

    arquivos = sorted(
        p for p in PASTA_MESTRE.iterdir()
        if p.is_file()
        and p.suffix.lower() in EXTENSOES_SUPORTADAS
        and p.name not in ignorados_afiliados
    )

    if not arquivos:
        print("Nenhuma imagem elegante para processar.")
        return

    print(f"[INFO] Preparando processamento de {len(arquivos)} imagem(ns)...")
    sessao = carregar_sessao_rembg()

    mapa_nomes: dict[str, str] = {}
    for idx, arq in enumerate(arquivos, start=1):
        tam_antes_kb = arq.stat().st_size / 1024
        novo_nome = processar_arquivo(arq, sessao)
        tam_depois_kb = (PASTA_MESTRE / novo_nome).stat().st_size / 1024
        mapa_nomes[arq.name] = novo_nome
        print(
            f"  [{idx:02d}/{len(arquivos):02d}] {arq.name} -> {novo_nome} "
            f"({tam_antes_kb:.0f} KB -> {tam_depois_kb:.0f} KB)"
        )

    atualizar_banco(mapa_nomes)
    print("\n[CONCLUÍDO] Todas as imagens foram tratadas e o MySQL foi atualizado!")
    print("Próximo passo: no backoffice, clique em 'Exportar Produtos' e depois em 'Atualizar Vitrine'.")


if __name__ == "__main__":
    main()
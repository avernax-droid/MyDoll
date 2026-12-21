# ==============================================================================
# PROJETO: MyDoll
# MÓDULO: app/admin.py
# DATA DE CRIAÇÃO: 30/11/26
# TÍTULO: Controlador do Painel Administrativo Local
# FUNÇÃO: Gerencia as rotas locais em Flask para autenticação por login/senha,
#         Hub pós-login com seleção de origem, cadastro de produtos por origem,
#         grade de variações (P, M, G), galeria múltipla de imagens por produto,
#         exclusão no MySQL, exportação para JSON estático e atualização da
#         vitrine via Git.
#
# HISTÓRICO DE ALTERAÇÕES:
# 30/11/26: Criação inicial com suporte a CRUD, upload de fotos e proteção de
#           regras de afiliados (preço nulo); inclusão do cabeçalho padrão.
# 30/11/26: Implementação do fluxo guiado em 3 etapas (filtro por Tipo/Origem,
#           seleção na lista para modo edição direto e botão de inclusão).
# 30/11/26: Removida a pré-seleção automática de Tipo/Origem ao abrir a tela.
# 30/11/26: Adicionado bloqueio de acesso para dispositivos móveis (Mobile/Tablet)
#           via verificação de User-Agent antes de processar requisições.
# 30/11/26: Adicionada autenticação via sessão (/login e /logout) lendo
#           ADMIN_USER e ADMIN_PASSWORD do arquivo .env.
# 01/12/26: Implementado Hub inicial pós-login (/) com menus Origem e Backoffice,
#           separação da tela de manutenção em /cadastro, mapeamento de nomes
#           amigáveis de origem, exportação para site/data/produtos.json (/exportar)
#           e publicação automática da vitrine via Git (/atualizar-vitrine).
# 01/12/26: Adicionado suporte à tabela produto_variacoes (tamanhos fixos P, M e G)
#           nas rotas /cadastro, /salvar e /exportar.
# 01/12/26: Preservados todos os dados digitados e a imagem enviada no formulário
#           caso ocorra erro de validação ou falha ao gravar no MySQL.
# 02/12/26: Implementado suporte a múltiplas imagens por produto via tabela
#           produto_imagens (upload múltiplo, ordenação de capa, remoção
#           individual, sincronização com imagem_principal e exportação JSON).
# 06/12/26: Aplicado tratamento automático de imagem (rembg + recorte + ajuste
#           + PNG) no envio em /salvar, isolando arquivos por SKU e espelhando
#           em site/assets/produtos.
# 06/12/26: Leitura de PASTA_IMAGENS_PRODUTOS do .env, rotas para listar e
#           servir imagens da pasta central do servidor e seleção/isolamento
#           por SKU de imagens já existentes no servidor em /salvar.
# 07/12/26: Liberadas as rotas públicas /api/acesso/status e /api/acesso/validar
#           no before_request para permitir validação de acesso da vitrine sem
#           exigir sessão de login administrativo.
# 10/12/26: Liberadas todas as rotas públicas do Blueprint loja_bp (/api/*,
#           exceto /api/imagens-servidor) no before_request para permitir
#           checkout, cotação de frete, consulta de pedidos e webhook PagBank
#           sem exigir sessão de login administrativo.
# 12/12/26: Adicionado suporte ao parâmetro individual remover_fundo no upload e
#           na escolha de imagens do servidor (preservando cenário original
#           quando desmarcado e aplicando recorte com alpha_matting e modelo
#           isnet-general-use/u2net quando marcado); atualizado ORIGENS_MAP
#           de AFILIADO para "Guia de Compras".
# 16/12/26: Adicionado suporte ao filtro por parceiro (plataforma_afiliado)
#           no fluxo de cadastro da origem AFILIADO.
# 20/12/26: Adicionado suporte a AVIF em todas as origens (upload, listagem do
#           servidor e clonagem), convertendo para JPG quando remover_fundo
#           estiver desmarcado em arquivos AVIF.
# ==============================================================================

from io import BytesIO
import os
import re
import uuid
import hmac
import json
import shutil
import subprocess
import unicodedata
from datetime import datetime
from decimal import Decimal, InvalidOperation
from dotenv import load_dotenv
from flask import (
    Flask,
    jsonify,
    render_template,
    request,
    redirect,
    send_from_directory,
    url_for,
    flash,
    session,
)
import mysql.connector
from PIL import Image, ImageEnhance, ImageOps
from werkzeug.utils import secure_filename
from app.loja_api import loja_bp

try:
    from rembg import remove as rembg_remove, new_session as rembg_new_session
except ImportError:
    rembg_remove = None
    rembg_new_session = None

load_dotenv()

ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg", "webp", "avif"}
ORIGENS_MAP = {
    "ESTOQUE_PROPRIO": "Cantinho da Boneca",
    "MYDOLL_DTF": "Estampa",
    "AFILIADO": "Guia de Compras",
}
PARCEIROS_MAP = {
    "AMAZON": "Amazon",
    "MERCADO_LIVRE": "Mercado Livre",
    "SHOPEE": "Shopee",
    "MAGALU": "Magalu",
}
PARCEIROS_VALIDOS = set(PARCEIROS_MAP.keys())
TIPOS_VALIDOS = set(ORIGENS_MAP.keys())
TAMANHOS_PADRAO = [
    ("P", "28 a 36 cm", 1),
    ("M", "36 a 46 cm", 2),
    ("G", "46 a 56 cm", 3),
]
MOBILE_USER_AGENTS = re.compile(
    r"android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini|mobile|tablet",
    re.IGNORECASE,
)
TAMANHO_MAXIMO_IMAGEM = 1000
_REMBG_SESSAO = None


def is_mobile_request(user_agent: str) -> bool:
    if not user_agent:
        return False
    return bool(MOBILE_USER_AGENTS.search(user_agent))


def slugify(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    text = re.sub(r"[^a-zA-Z0-9]+", "-", text.lower()).strip("-")
    return text or "produto"


def allowed_file(filename: str) -> bool:
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS


def get_db_connection():
    return mysql.connector.connect(
        host=os.getenv("DB_HOST", "127.0.0.1"),
        port=int(os.getenv("DB_PORT", 3307)),
        user=os.getenv("DB_USER", "root"),
        password=os.getenv("DB_PASSWORD", ""),
        database=os.getenv("DB_NAME", "mydoll_db"),
    )


def parse_decimal(value: str):
    if not value or not value.strip():
        return None
    cleaned = value.strip().replace(",", ".")
    try:
        return Decimal(cleaned)
    except InvalidOperation:
        return None


def parse_int(value: str, default=None):
    if not value or not value.strip():
        return default
    try:
        return int(value.strip())
    except ValueError:
        return default


def deduplicar_preservando_ordem(itens: list) -> list:
    vistos = set()
    resultado = []
    for item in itens:
        limpo = (item or "").strip()
        if limpo and limpo not in vistos:
            vistos.add(limpo)
            resultado.append(limpo)
    return resultado


def _obter_sessao_rembg():
    global _REMBG_SESSAO
    if rembg_new_session is None:
        return None
    if _REMBG_SESSAO is None:
        for modelo in ("isnet-general-use", "u2net"):
            try:
                _REMBG_SESSAO = rembg_new_session(modelo)
                break
            except Exception:
                continue
    return _REMBG_SESSAO


def _remover_fundo_com_suavizacao(buf_png_bytes: bytes) -> Image.Image:
    sessao = _obter_sessao_rembg()
    try:
        saida_bytes = rembg_remove(
            buf_png_bytes,
            session=sessao,
            alpha_matting=True,
            alpha_matting_foreground_threshold=240,
            alpha_matting_background_threshold=15,
            alpha_matting_erode_size=5,
        )
    except Exception:
        saida_bytes = rembg_remove(buf_png_bytes, session=sessao)
    return Image.open(BytesIO(saida_bytes)).convert("RGBA")


def _recortar_bordas_transparentes(img_rgba: Image.Image, margem_pct: float = 0.04) -> Image.Image:
    alfa = img_rgba.getchannel("A")
    mascara = alfa.point(lambda p: 255 if p > 15 else 0)
    bbox = mascara.getbbox()
    if not bbox:
        return img_rgba

    x0, y0, x1, y1 = bbox
    margem = int(max(x1 - x0, y1 - y0) * margem_pct)
    x0 = max(0, x0 - margem)
    y0 = max(0, y0 - margem)
    x1 = min(img_rgba.width, x1 + margem)
    y1 = min(img_rgba.height, y1 + margem)
    return img_rgba.crop((x0, y0, x1, y1))


def _melhorar_qualidade_rgba(img_rgba: Image.Image) -> Image.Image:
    r, g, b, a = img_rgba.split()
    rgb = Image.merge("RGB", (r, g, b))
    rgb = ImageEnhance.Contrast(rgb).enhance(1.06)
    rgb = ImageEnhance.Color(rgb).enhance(1.05)
    rgb = ImageEnhance.Sharpness(rgb).enhance(1.18)
    r2, g2, b2 = rgb.split()
    return Image.merge("RGBA", (r2, g2, b2, a))


def _melhorar_qualidade_rgb(img_rgb: Image.Image) -> Image.Image:
    rgb = ImageEnhance.Contrast(img_rgb).enhance(1.04)
    rgb = ImageEnhance.Color(rgb).enhance(1.04)
    rgb = ImageEnhance.Sharpness(rgb).enhance(1.12)
    return rgb


def _gerar_nome_isolado_sku(sku: str, titulo: str, indice: int, extensao: str = "png") -> str:
    sku_slug = slugify(sku or "sem-sku")[:24]
    titulo_slug = slugify(titulo or "produto")[:32]
    sufixo_unico = uuid.uuid4().hex[:6]
    ext_limpa = (extensao or "png").lstrip(".").lower()
    return secure_filename(f"{sku_slug}-{titulo_slug}-{indice}-{sufixo_unico}.{ext_limpa}")


def _processar_imagem_pil_e_salvar(
    img_raw: Image.Image,
    ext_original: str,
    sku: str,
    titulo: str,
    indice: int,
    pasta_mestre: str,
    pasta_site: str,
    remover_fundo: bool = True,
) -> str:
    img_corrigida = ImageOps.exif_transpose(img_raw)

    if remover_fundo:
        nome_final = _gerar_nome_isolado_sku(sku, titulo, indice, "png")
        destino_mestre = os.path.join(pasta_mestre, nome_final)
        destino_site = os.path.join(pasta_site, nome_final)

        if max(img_corrigida.size) > 1600:
            img_corrigida.thumbnail((1600, 1600), Image.Resampling.LANCZOS)

        if rembg_remove is not None:
            buf_entrada = BytesIO()
            img_corrigida.convert("RGB").save(buf_entrada, format="PNG")
            img_rgba = _remover_fundo_com_suavizacao(buf_entrada.getvalue())
        else:
            img_rgba = img_corrigida.convert("RGBA")

        img_recortada = _recortar_bordas_transparentes(img_rgba, margem_pct=0.04)
        if max(img_recortada.size) > TAMANHO_MAXIMO_IMAGEM:
            img_recortada.thumbnail(
                (TAMANHO_MAXIMO_IMAGEM, TAMANHO_MAXIMO_IMAGEM),
                Image.Resampling.LANCZOS,
            )

        img_final = _melhorar_qualidade_rgba(img_recortada)
        img_final.save(destino_mestre, format="PNG", optimize=True)
        shutil.copy2(destino_mestre, destino_site)
        return nome_final

    # Preserva cenário/fundo original, padronizando resolução e nitidez
    ext_limpa = (ext_original or "jpg").lower()
    if ext_limpa == "avif":
        ext_segura = "jpg"
    elif ext_limpa in {"png", "jpg", "jpeg", "webp"}:
        ext_segura = ext_limpa
    else:
        ext_segura = "jpg"

    nome_final = _gerar_nome_isolado_sku(sku, titulo, indice, ext_segura)
    destino_mestre = os.path.join(pasta_mestre, nome_final)
    destino_site = os.path.join(pasta_site, nome_final)

    if max(img_corrigida.size) > TAMANHO_MAXIMO_IMAGEM:
        img_corrigida.thumbnail(
            (TAMANHO_MAXIMO_IMAGEM, TAMANHO_MAXIMO_IMAGEM),
            Image.Resampling.LANCZOS,
        )

    if ext_segura == "png":
        img_rgba = img_corrigida.convert("RGBA")
        img_final = _melhorar_qualidade_rgba(img_rgba)
        img_final.save(destino_mestre, format="PNG", optimize=True)
    elif ext_segura == "webp":
        img_rgb = _melhorar_qualidade_rgb(img_corrigida.convert("RGB"))
        img_rgb.save(destino_mestre, format="WEBP", quality=92, method=6)
    else:
        img_rgb = _melhorar_qualidade_rgb(img_corrigida.convert("RGB"))
        img_rgb.save(destino_mestre, format="JPEG", quality=92, optimize=True)

    shutil.copy2(destino_mestre, destino_site)
    return nome_final


def tratar_e_salvar_imagem_isolada(
    arquivo_upload,
    sku: str,
    titulo: str,
    indice: int,
    pasta_mestre: str,
    pasta_site: str,
    remover_fundo: bool = True,
) -> str:
    """Trata a imagem enviada (com ou sem transparência) e salva isolada por SKU."""
    ext_original = (
        arquivo_upload.filename.rsplit(".", 1)[1].lower()
        if arquivo_upload.filename and "." in arquivo_upload.filename
        else "jpg"
    )
    arquivo_upload.stream.seek(0)
    with Image.open(arquivo_upload.stream) as img_raw:
        return _processar_imagem_pil_e_salvar(
            img_raw=img_raw,
            ext_original=ext_original,
            sku=sku,
            titulo=titulo,
            indice=indice,
            pasta_mestre=pasta_mestre,
            pasta_site=pasta_site,
            remover_fundo=remover_fundo,
        )


def clonar_imagem_servidor_isolada(
    nome_origem: str,
    sku: str,
    titulo: str,
    indice: int,
    pasta_mestre: str,
    pasta_site: str,
    remover_fundo: bool = False,
) -> str:
    """Cria uma cópia isolada por SKU a partir da pasta do servidor, aplicando transparência se solicitado."""
    nome_seguro = secure_filename(os.path.basename(nome_origem or ""))
    if not nome_seguro or not allowed_file(nome_seguro):
        raise ValueError("Nome de arquivo inválido.")

    origem_mestre = os.path.join(pasta_mestre, nome_seguro)
    origem_site = os.path.join(pasta_site, nome_seguro)
    if os.path.isfile(origem_mestre):
        caminho_fonte = origem_mestre
    elif os.path.isfile(origem_site):
        caminho_fonte = origem_site
    else:
        raise FileNotFoundError("Arquivo não encontrado na pasta do servidor.")

    ext_original = nome_seguro.rsplit(".", 1)[1].lower()

    if not remover_fundo and ext_original != "avif":
        nome_final = _gerar_nome_isolado_sku(sku, titulo, indice, ext_original)
        destino_mestre = os.path.join(pasta_mestre, nome_final)
        destino_site = os.path.join(pasta_site, nome_final)
        shutil.copy2(caminho_fonte, destino_mestre)
        shutil.copy2(destino_mestre, destino_site)
        return nome_final

    with Image.open(caminho_fonte) as img_raw:
        return _processar_imagem_pil_e_salvar(
            img_raw=img_raw,
            ext_original=ext_original,
            sku=sku,
            titulo=titulo,
            indice=indice,
            pasta_mestre=pasta_mestre,
            pasta_site=pasta_site,
            remover_fundo=remover_fundo,
        )


def _remover_arquivos_orfaos(cursor, nomes_candidatos: set, pasta_mestre: str, pasta_site: str):
    for nome_arq in nomes_candidatos:
        if not nome_arq:
            continue
        cursor.execute(
            "SELECT COUNT(*) AS qtd FROM produto_imagens WHERE arquivo = %s",
            (nome_arq,),
        )
        qtd_gal = cursor.fetchone()[0]

        cursor.execute(
            "SELECT COUNT(*) AS qtd FROM produtos WHERE imagem_principal = %s",
            (nome_arq,),
        )
        qtd_prod = cursor.fetchone()[0]

        if qtd_gal == 0 and qtd_prod == 0:
            for pasta in (pasta_mestre, pasta_site):
                caminho = os.path.join(pasta, nome_arq)
                if os.path.isfile(caminho):
                    os.remove(caminho)


def _normalizar_parceiro(valor: str, origem_tipo: str) -> str:
    if origem_tipo != "AFILIADO":
        return ""
    limpo = (valor or "").strip().upper()
    if limpo in PARCEIROS_VALIDOS:
        return limpo
    if limpo == "TODOS":
        return "TODOS"
    return ""


def create_app() -> Flask:
    base_dir = os.path.abspath(os.path.dirname(__file__))
    project_root = os.path.abspath(os.path.join(base_dir, ".."))
    pasta_env = os.getenv("PASTA_IMAGENS_PRODUTOS", "").strip()
    upload_folder = (
        os.path.abspath(pasta_env)
        if pasta_env
        else os.path.join(base_dir, "static", "assets", "produtos")
    )
    site_data_dir = os.path.join(project_root, "site", "data")
    site_img_dir = os.path.join(project_root, "site", "assets", "produtos")

    os.makedirs(upload_folder, exist_ok=True)
    os.makedirs(site_data_dir, exist_ok=True)
    os.makedirs(site_img_dir, exist_ok=True)

    app = Flask(
        __name__,
        template_folder=os.path.join(base_dir, "templates"),
        static_folder=os.path.join(base_dir, "static"),
    )
    app.secret_key = os.getenv("FLASK_SECRET_KEY", "mydoll_admin_local_2026")
    app.config["UPLOAD_FOLDER"] = upload_folder
    app.config["SITE_IMG_FOLDER"] = site_img_dir
    app.register_blueprint(loja_bp)

    def render_cadastro_com_dados_form(
        origem_tipo: str,
        produto_id,
        dados_form: dict,
        variacoes_form: dict,
        possui_grade: bool,
        imagens_lista: list,
        parceiro_selecionado: str = "",
    ):
        parceiro_norm = _normalizar_parceiro(parceiro_selecionado, origem_tipo)
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        if origem_tipo == "AFILIADO" and parceiro_norm in PARCEIROS_VALIDOS:
            cursor.execute(
                """
                SELECT id, sku, titulo, categoria, plataforma_afiliado, imagem_principal, ativo
                FROM produtos
                WHERE origem_tipo = %s AND plataforma_afiliado = %s
                ORDER BY sku ASC, titulo ASC
                """,
                (origem_tipo, parceiro_norm),
            )
        else:
            cursor.execute(
                """
                SELECT id, sku, titulo, categoria, plataforma_afiliado, imagem_principal, ativo
                FROM produtos
                WHERE origem_tipo = %s
                ORDER BY sku ASC, titulo ASC
                """,
                (origem_tipo,),
            )
        produtos_filtrados = cursor.fetchall()
        cursor.close()
        conn.close()

        modo = "editar" if produto_id else "novo"
        return render_template(
            "admin_cadastro.html",
            tipo_selecionado=origem_tipo,
            nome_origem=ORIGENS_MAP[origem_tipo],
            parceiro_selecionado=parceiro_norm,
            nome_parceiro=PARCEIROS_MAP.get(parceiro_norm, "Todos"),
            parceiros_map=PARCEIROS_MAP,
            produtos=produtos_filtrados,
            produto_edicao=dados_form,
            variacoes_map=variacoes_form,
            tem_grade=possui_grade,
            imagens_produto=imagens_lista,
            modo=modo,
        )

    @app.before_request
    def verificar_seguranca_e_sessao():
        user_agent = request.headers.get("User-Agent", "")

        if request.path.startswith("/api/") and request.path != "/api/imagens-servidor":
            return None

        if is_mobile_request(user_agent):
            html_bloqueio = """
            <!DOCTYPE html>
            <html lang="pt-BR">
            <head>
              <meta charset="UTF-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
              <title>Acesso Restrito — MyDoll Admin</title>
              <style>
                body {
                  margin: 0;
                  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                  background: #0f172a;
                  color: #f8fafc;
                  display: flex;
                  align-items: center;
                  justify-content: center;
                  min-height: 100vh;
                  padding: 1.5rem;
                  text-align: center;
                }
                .box {
                  max-width: 460px;
                  background: #1e293b;
                  border: 1px solid #334155;
                  border-radius: 12px;
                  padding: 2rem;
                }
                h1 { color: #f472b6; font-size: 1.3rem; margin-top: 0; }
                p { color: #cbd5e1; line-height: 1.6; margin-bottom: 0; }
              </style>
            </head>
            <body>
              <div class="box">
                <h1>Acesso Exclusivo para Computador</h1>
                <p>O painel <strong>MyDoll</strong> não pode ser acessado por celular ou tablet. Utilize um computador (Desktop/Notebook) para gerenciar o catálogo.</p>
              </div>
            </body>
            </html>
            """
            return html_bloqueio, 403

        rotas_livres = {"login", "static"}
        if request.endpoint in rotas_livres:
            return None

        if not session.get("admin_autenticado"):
            if request.path.startswith("/api/"):
                return jsonify({"erro": "Não autenticado."}), 401
            return redirect(url_for("login"))

    @app.route("/login", methods=["GET", "POST"])
    def login():
        if session.get("admin_autenticado"):
            return redirect(url_for("home"))

        if request.method == "POST":
            usuario_form = request.form.get("usuario", "").strip()
            senha_form = request.form.get("senha", "")

            usuario_env = os.getenv("ADMIN_USER", "admin")
            senha_env = os.getenv("ADMIN_PASSWORD", "")

            usuario_ok = hmac.compare_digest(usuario_form, usuario_env)
            senha_ok = bool(senha_env) and hmac.compare_digest(senha_form, senha_env)

            if usuario_ok and senha_ok:
                session["admin_autenticado"] = True
                session["admin_usuario"] = usuario_env
                return redirect(url_for("home"))

            flash("Usuário ou senha inválidos.", "danger")

        return render_template("login.html")

    @app.route("/logout", methods=["GET", "POST"])
    def logout():
        session.clear()
        return redirect(url_for("login"))

    @app.route("/api/imagens-servidor", methods=["GET"])
    def listar_imagens_servidor():
        pasta = app.config["UPLOAD_FOLDER"]
        busca = request.args.get("q", "").strip().lower()
        arquivos = []

        if os.path.isdir(pasta):
            for nome in sorted(os.listdir(pasta), key=str.lower):
                caminho = os.path.join(pasta, nome)
                if not os.path.isfile(caminho) or not allowed_file(nome):
                    continue
                if busca and busca not in nome.lower():
                    continue
                arquivos.append({
                    "arquivo": nome,
                    "url": url_for("servir_imagem_servidor", filename=nome),
                    "tamanho_kb": round(os.path.getsize(caminho) / 1024, 1),
                })

        return jsonify({"pasta": pasta, "total": len(arquivos), "imagens": arquivos})

    @app.route("/imagens-servidor/<path:filename>", methods=["GET"])
    def servir_imagem_servidor(filename: str):
        pasta = app.config["UPLOAD_FOLDER"]
        return send_from_directory(pasta, filename)

    @app.route("/", methods=["GET"])
    def home():
        tipo_selecionado = request.args.get("tipo", "").strip()
        if tipo_selecionado not in TIPOS_VALIDOS:
            tipo_selecionado = ""

        return render_template(
            "home.html",
            tipo_selecionado=tipo_selecionado,
            nome_origem=ORIGENS_MAP.get(tipo_selecionado, ""),
        )

    @app.route("/cadastro", methods=["GET"])
    def cadastro():
        tipo_selecionado = request.args.get("tipo", "").strip()
        if tipo_selecionado not in TIPOS_VALIDOS:
            flash("Selecione uma Origem antes de acessar o Cadastro Produtos.", "warning")
            return redirect(url_for("home"))

        parceiro_selecionado = _normalizar_parceiro(
            request.args.get("parceiro", ""), tipo_selecionado
        )
        edit_id = request.args.get("edit_id", type=int)
        novo = request.args.get("novo", type=int) == 1

        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        produto_edicao = None
        variacoes_map = {
            tam: {"medida_boneca": medida_padrao, "estoque_qtd": 0}
            for tam, medida_padrao, _ in TAMANHOS_PADRAO
        }
        tem_grade = False
        imagens_produto = []
        modo = "selecionar"

        if edit_id:
            cursor.execute(
                "SELECT * FROM produtos WHERE id = %s AND origem_tipo = %s",
                (edit_id, tipo_selecionado),
            )
            produto_edicao = cursor.fetchone()
            if produto_edicao:
                modo = "editar"
                if not parceiro_selecionado and produto_edicao.get("plataforma_afiliado") in PARCEIROS_VALIDOS:
                    parceiro_selecionado = produto_edicao["plataforma_afiliado"]
                cursor.execute(
                    """
                    SELECT tamanho, medida_boneca, estoque_qtd
                    FROM produto_variacoes
                    WHERE produto_id = %s
                    ORDER BY ordem ASC, id ASC
                    """,
                    (edit_id,),
                )
                rows_var = cursor.fetchall()
                if rows_var:
                    tem_grade = True
                    for rv in rows_var:
                        tam = rv["tamanho"]
                        if tam in variacoes_map:
                            variacoes_map[tam] = {
                                "medida_boneca": rv["medida_boneca"] or variacoes_map[tam]["medida_boneca"],
                                "estoque_qtd": rv["estoque_qtd"],
                            }

                cursor.execute(
                    """
                    SELECT arquivo
                    FROM produto_imagens
                    WHERE produto_id = %s
                    ORDER BY ordem ASC, id ASC
                    """,
                    (edit_id,),
                )
                imagens_produto = [r["arquivo"] for r in cursor.fetchall() if r.get("arquivo")]
                if not imagens_produto and produto_edicao.get("imagem_principal"):
                    imagens_produto = [produto_edicao["imagem_principal"]]
        elif novo:
            modo = "novo"

        if tipo_selecionado == "AFILIADO" and parceiro_selecionado in PARCEIROS_VALIDOS:
            cursor.execute(
                """
                SELECT id, sku, titulo, categoria, plataforma_afiliado, imagem_principal, ativo
                FROM produtos
                WHERE origem_tipo = %s AND plataforma_afiliado = %s
                ORDER BY sku ASC, titulo ASC
                """,
                (tipo_selecionado, parceiro_selecionado),
            )
        else:
            cursor.execute(
                """
                SELECT id, sku, titulo, categoria, plataforma_afiliado, imagem_principal, ativo
                FROM produtos
                WHERE origem_tipo = %s
                ORDER BY sku ASC, titulo ASC
                """,
                (tipo_selecionado,),
            )
        produtos_filtrados = cursor.fetchall()

        cursor.close()
        conn.close()

        return render_template(
            "admin_cadastro.html",
            tipo_selecionado=tipo_selecionado,
            nome_origem=ORIGENS_MAP[tipo_selecionado],
            parceiro_selecionado=parceiro_selecionado,
            nome_parceiro=PARCEIROS_MAP.get(parceiro_selecionado, "Todos"),
            parceiros_map=PARCEIROS_MAP,
            produtos=produtos_filtrados,
            produto_edicao=produto_edicao,
            variacoes_map=variacoes_map,
            tem_grade=tem_grade,
            imagens_produto=imagens_produto,
            modo=modo,
        )

    @app.route("/salvar", methods=["POST"])
    def salvar():
        produto_id = request.form.get("id", type=int)
        sku = request.form.get("sku", "").strip()
        titulo = request.form.get("titulo", "").strip()
        origem_tipo = request.form.get("origem_tipo", "").strip()
        parceiro_filtro = _normalizar_parceiro(
            request.form.get("parceiro_filtro", ""), origem_tipo
        )
        categoria = request.form.get("categoria", "").strip()
        tamanho_boneca = request.form.get("tamanho_boneca", "").strip() or None
        material = request.form.get("material", "").strip() or None
        conteudo_embalagem = request.form.get("conteudo_embalagem", "").strip() or None
        descricao = request.form.get("descricao", "").strip() or None

        comprimento_raw = request.form.get("comprimento_cm", "").strip()
        largura_raw = request.form.get("largura_cm", "").strip()
        altura_raw = request.form.get("altura_cm", "").strip()
        peso_raw = request.form.get("peso_gramas", "").strip()
        preco_raw = request.form.get("preco", "").strip()

        comprimento_cm = parse_decimal(comprimento_raw)
        largura_cm = parse_decimal(largura_raw)
        altura_cm = parse_decimal(altura_raw)
        peso_gramas = parse_int(peso_raw)
        preco = parse_decimal(preco_raw)

        possui_grade = request.form.get("possui_grade") == "1" and origem_tipo != "AFILIADO"

        variacoes_form = {}
        grade_dados = []
        soma_estoque = 0
        for tam, medida_padrao, ordem in TAMANHOS_PADRAO:
            medida_form = request.form.get(f"medida_{tam}", "").strip() or medida_padrao
            qtd_form = parse_int(request.form.get(f"estoque_{tam}", ""), default=0)
            if qtd_form < 0:
                qtd_form = 0
            variacoes_form[tam] = {
                "medida_boneca": medida_form,
                "estoque_qtd": qtd_form,
            }
            soma_estoque += qtd_form
            grade_dados.append((tam, medida_form, qtd_form, ordem))

        estoque_unico_informado = parse_int(request.form.get("estoque_qtd", ""), default=1)
        estoque_qtd = soma_estoque if possui_grade else estoque_unico_informado

        link_afiliado = request.form.get("link_afiliado", "").strip() or None
        plataforma_afiliado = request.form.get("plataforma_afiliado", "").strip() or None
        aviso_legal = request.form.get("aviso_legal", "").strip() or None
        destaque = 1 if request.form.get("destaque") == "1" else 0
        ativo = 1 if request.form.get("ativo") == "1" else 0

        if origem_tipo not in TIPOS_VALIDOS:
            flash("Origem inválida.", "danger")
            return redirect(url_for("home"))

        if origem_tipo == "AFILIADO":
            preco = None
        else:
            link_afiliado = None
            plataforma_afiliado = None

        imagens_existentes = deduplicar_preservando_ordem(request.form.getlist("imagens_existentes"))
        imagens_remover = set(request.form.getlist("imagens_remover"))
        imagens_finais = [img for img in imagens_existentes if img not in imagens_remover]

        novas_imagens_salvas = []
        contador_img = 1
        padrao_remover_fundo = (origem_tipo != "AFILIADO")

        imagens_servidor_brutas = request.form.getlist("imagens_servidor_selecionadas")
        flags_servidor_brutas = request.form.getlist("remover_fundo_servidor")
        mapa_srv_opcoes = {}
        for idx_srv, nome_srv_raw in enumerate(imagens_servidor_brutas):
            nome_limpo = (nome_srv_raw or "").strip()
            if not nome_limpo or nome_limpo in mapa_srv_opcoes:
                continue
            flag_srv = (
                flags_servidor_brutas[idx_srv].strip() == "1"
                if idx_srv < len(flags_servidor_brutas)
                else padrao_remover_fundo
            )
            mapa_srv_opcoes[nome_limpo] = flag_srv

        for nome_srv, remover_fundo_srv in mapa_srv_opcoes.items():
            try:
                nome_isolado = clonar_imagem_servidor_isolada(
                    nome_origem=nome_srv,
                    sku=sku,
                    titulo=titulo,
                    indice=contador_img,
                    pasta_mestre=app.config["UPLOAD_FOLDER"],
                    pasta_site=app.config["SITE_IMG_FOLDER"],
                    remover_fundo=remover_fundo_srv,
                )
                imagens_finais.append(nome_isolado)
                novas_imagens_salvas.append(nome_isolado)
                contador_img += 1
            except Exception as exc:
                flash(f"Falha ao usar imagem '{nome_srv}' do servidor: {exc}", "warning")

        arquivos_enviados = [
            arq for arq in request.files.getlist("imagens_arquivos") if arq and arq.filename
        ]
        flags_arquivos_brutas = request.form.getlist("remover_fundo_arquivos")
        arquivos_invalidos = []

        for idx_arq, arquivo in enumerate(arquivos_enviados):
            flag_arq = (
                flags_arquivos_brutas[idx_arq].strip() == "1"
                if idx_arq < len(flags_arquivos_brutas)
                else padrao_remover_fundo
            )
            if allowed_file(arquivo.filename):
                try:
                    nome_tratado = tratar_e_salvar_imagem_isolada(
                        arquivo_upload=arquivo,
                        sku=sku,
                        titulo=titulo,
                        indice=contador_img,
                        pasta_mestre=app.config["UPLOAD_FOLDER"],
                        pasta_site=app.config["SITE_IMG_FOLDER"],
                        remover_fundo=flag_arq,
                    )
                    imagens_finais.append(nome_tratado)
                    novas_imagens_salvas.append(nome_tratado)
                    contador_img += 1
                except Exception as exc:
                    flash(f"Falha ao tratar imagem '{arquivo.filename}': {exc}", "warning")
            else:
                arquivos_invalidos.append(arquivo.filename)

        if arquivos_invalidos:
            flash(
                f"Arquivo(s) ignorado(s) por formato inválido ({', '.join(arquivos_invalidos)}). Use PNG, JPG, JPEG, WEBP ou AVIF.",
                "warning",
            )

        imagens_finais = deduplicar_preservando_ordem(imagens_finais)

        capa_escolhida = request.form.get("imagem_capa_escolhida", "").strip()
        if capa_escolhida and capa_escolhida in imagens_finais:
            imagens_finais.remove(capa_escolhida)
            imagens_finais.insert(0, capa_escolhida)

        imagem_principal = imagens_finais[0] if imagens_finais else None

        dados_form_preservados = {
            "id": produto_id,
            "sku": sku,
            "titulo": titulo,
            "origem_tipo": origem_tipo,
            "categoria": categoria,
            "tamanho_boneca": tamanho_boneca,
            "material": material,
            "conteudo_embalagem": conteudo_embalagem,
            "descricao": descricao,
            "comprimento_cm": comprimento_raw,
            "largura_cm": largura_raw,
            "altura_cm": altura_raw,
            "peso_gramas": peso_raw,
            "preco": preco_raw,
            "estoque_qtd": estoque_unico_informado,
            "link_afiliado": link_afiliado,
            "plataforma_afiliado": plataforma_afiliado,
            "imagem_principal": imagem_principal,
            "aviso_legal": aviso_legal,
            "destaque": destaque,
            "ativo": ativo,
        }

        if not sku or not titulo or not categoria:
            for nome_novo in novas_imagens_salvas:
                for pasta in (app.config["UPLOAD_FOLDER"], app.config["SITE_IMG_FOLDER"]):
                    caminho_novo = os.path.join(pasta, nome_novo)
                    if os.path.isfile(caminho_novo):
                        os.remove(caminho_novo)
            flash("Preencha os campos obrigatórios: SKU, Título e Categoria.", "danger")
            return render_cadastro_com_dados_form(
                origem_tipo,
                produto_id,
                dados_form_preservados,
                variacoes_form,
                possui_grade,
                imagens_finais,
                parceiro_selecionado=parceiro_filtro,
            )

        slug = slugify(f"{sku}-{titulo}")

        conn = get_db_connection()
        cursor = conn.cursor()

        try:
            if produto_id:
                sql = """
                    UPDATE produtos SET
                        sku = %s, titulo = %s, slug = %s, origem_tipo = %s,
                        categoria = %s, tamanho_boneca = %s, material = %s,
                        conteudo_embalagem = %s, descricao = %s,
                        comprimento_cm = %s, largura_cm = %s, altura_cm = %s,
                        peso_gramas = %s, preco = %s, estoque_qtd = %s,
                        link_afiliado = %s, plataforma_afiliado = %s,
                        imagem_principal = %s, aviso_legal = %s,
                        destaque = %s, ativo = %s
                    WHERE id = %s
                """
                valores = (
                    sku, titulo, slug, origem_tipo, categoria, tamanho_boneca,
                    material, conteudo_embalagem, descricao, comprimento_cm,
                    largura_cm, altura_cm, peso_gramas, preco, estoque_qtd,
                    link_afiliado, plataforma_afiliado, imagem_principal,
                    aviso_legal, destaque, ativo, produto_id
                )
                cursor.execute(sql, valores)
                target_id = produto_id
            else:
                sql = """
                    INSERT INTO produtos (
                        sku, titulo, slug, origem_tipo, categoria, tamanho_boneca,
                        material, conteudo_embalagem, descricao, comprimento_cm,
                        largura_cm, altura_cm, peso_gramas, preco, estoque_qtd,
                        link_afiliado, plataforma_afiliado, imagem_principal,
                        aviso_legal, destaque, ativo
                    ) VALUES (
                        %s, %s, %s, %s, %s, %s, %s, %s, %s, %s,
                        %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s
                    )
                """
                valores = (
                    sku, titulo, slug, origem_tipo, categoria, tamanho_boneca,
                    material, conteudo_embalagem, descricao, comprimento_cm,
                    largura_cm, altura_cm, peso_gramas, preco, estoque_qtd,
                    link_afiliado, plataforma_afiliado, imagem_principal,
                    aviso_legal, destaque, ativo
                )
                cursor.execute(sql, valores)
                target_id = cursor.lastrowid

            if possui_grade:
                sql_var = """
                    INSERT INTO produto_variacoes (
                        produto_id, tamanho, medida_boneca, estoque_qtd, ordem
                    ) VALUES (%s, %s, %s, %s, %s)
                    ON DUPLICATE KEY UPDATE
                        medida_boneca = VALUES(medida_boneca),
                        estoque_qtd = VALUES(estoque_qtd),
                        ordem = VALUES(ordem)
                """
                for tam, medida_form, qtd_form, ordem in grade_dados:
                    cursor.execute(sql_var, (target_id, tam, medida_form, qtd_form, ordem))
            else:
                cursor.execute("DELETE FROM produto_variacoes WHERE produto_id = %s", (target_id,))

            cursor.execute("DELETE FROM produto_imagens WHERE produto_id = %s", (target_id,))
            if imagens_finais:
                sql_img = """
                    INSERT INTO produto_imagens (produto_id, arquivo, ordem)
                    VALUES (%s, %s, %s)
                """
                for ordem_img, nome_img in enumerate(imagens_finais, start=1):
                    cursor.execute(sql_img, (target_id, nome_img, ordem_img))

            candidatos_remocao = imagens_remover - set(imagens_finais)
            if candidatos_remocao:
                _remover_arquivos_orfaos(
                    cursor,
                    candidatos_remocao,
                    app.config["UPLOAD_FOLDER"],
                    app.config["SITE_IMG_FOLDER"],
                )

            conn.commit()
            acao_msg = "atualizado" if produto_id else "incluído"
            flash(f"Produto '{sku} - {titulo}' {acao_msg} com sucesso!", "success")
            destino_kwargs = {"tipo": origem_tipo, "edit_id": target_id}
            if parceiro_filtro:
                destino_kwargs["parceiro"] = parceiro_filtro
            return redirect(url_for("cadastro", **destino_kwargs))

        except mysql.connector.Error as err:
            conn.rollback()
            for nome_novo in novas_imagens_salvas:
                for pasta in (app.config["UPLOAD_FOLDER"], app.config["SITE_IMG_FOLDER"]):
                    caminho_novo = os.path.join(pasta, nome_novo)
                    if os.path.isfile(caminho_novo):
                        os.remove(caminho_novo)
            if getattr(err, "errno", None) == 1062:
                flash(
                    f"Já existe um produto cadastrado com o SKU '{sku}'. Altere o SKU e tente gravar novamente.",
                    "danger",
                )
            else:
                flash(f"Erro ao salvar no banco: {err}", "danger")
            return render_cadastro_com_dados_form(
                origem_tipo,
                produto_id,
                dados_form_preservados,
                variacoes_form,
                possui_grade,
                imagens_finais,
                parceiro_selecionado=parceiro_filtro,
            )
        finally:
            cursor.close()
            conn.close()

    @app.route("/excluir/<int:produto_id>", methods=["POST"])
    def excluir(produto_id: int):
        tipo_retorno = request.form.get("tipo_retorno", "").strip()
        parceiro_retorno = _normalizar_parceiro(
            request.form.get("parceiro_retorno", ""), tipo_retorno
        )
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "SELECT arquivo FROM produto_imagens WHERE produto_id = %s",
            (produto_id,),
        )
        arqs_gal = {r["arquivo"] for r in cursor.fetchall() if r.get("arquivo")}
        cursor.execute("SELECT imagem_principal FROM produtos WHERE id = %s", (produto_id,))
        row_prod = cursor.fetchone()
        if row_prod and row_prod.get("imagem_principal"):
            arqs_gal.add(row_prod["imagem_principal"])

        cursor.close()
        cursor_w = conn.cursor()
        cursor_w.execute("DELETE FROM produtos WHERE id = %s", (produto_id,))
        if arqs_gal:
            _remover_arquivos_orfaos(
                cursor_w,
                arqs_gal,
                app.config["UPLOAD_FOLDER"],
                app.config["SITE_IMG_FOLDER"],
            )
        conn.commit()
        cursor_w.close()
        conn.close()
        flash("Produto excluído com sucesso.", "info")
        if tipo_retorno in TIPOS_VALIDOS:
            destino_kwargs = {"tipo": tipo_retorno}
            if parceiro_retorno:
                destino_kwargs["parceiro"] = parceiro_retorno
            return redirect(url_for("cadastro", **destino_kwargs))
        return redirect(url_for("home"))

    @app.route("/exportar", methods=["POST"])
    def exportar():
        origem_tipo = request.form.get("tipo", "").strip()
        if origem_tipo not in TIPOS_VALIDOS:
            flash("Selecione uma Origem válida antes de exportar produtos.", "warning")
            return redirect(url_for("home"))

        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            """
            SELECT * FROM produtos
            WHERE ativo = 1 AND origem_tipo = %s
            ORDER BY destaque DESC, sku ASC, titulo ASC
            """,
            (origem_tipo,),
        )
        registros = cursor.fetchall()

        variacoes_por_produto = {}
        imagens_por_produto = {}
        if registros:
            ids = [r["id"] for r in registros]
            placeholders = ", ".join(["%s"] * len(ids))

            cursor.execute(
                f"""
                SELECT produto_id, tamanho, medida_boneca, sku_variacao, estoque_qtd, preco_override, ordem
                FROM produto_variacoes
                WHERE produto_id IN ({placeholders})
                ORDER BY ordem ASC, id ASC
                """,
                tuple(ids),
            )
            for v in cursor.fetchall():
                variacoes_por_produto.setdefault(v["produto_id"], []).append({
                    "tamanho": v["tamanho"],
                    "medida_boneca": v["medida_boneca"],
                    "sku_variacao": v["sku_variacao"],
                    "estoque_qtd": v["estoque_qtd"],
                    "preco_override": float(v["preco_override"]) if v["preco_override"] is not None else None,
                })

            cursor.execute(
                f"""
                SELECT produto_id, arquivo
                FROM produto_imagens
                WHERE produto_id IN ({placeholders})
                ORDER BY ordem ASC, id ASC
                """,
                tuple(ids),
            )
            for img_row in cursor.fetchall():
                if img_row.get("arquivo"):
                    imagens_por_produto.setdefault(img_row["produto_id"], []).append(img_row["arquivo"])

        cursor.close()
        conn.close()

        itens_exportados = []
        for row in registros:
            lista_arqs = deduplicar_preservando_ordem(imagens_por_produto.get(row["id"], []))
            if not lista_arqs and row.get("imagem_principal"):
                lista_arqs = [row["imagem_principal"]]

            for arq in lista_arqs:
                src_img = os.path.join(upload_folder, arq)
                dst_img = os.path.join(site_img_dir, arq)
                if os.path.exists(src_img):
                    shutil.copy2(src_img, dst_img)

            img_capa = lista_arqs[0] if lista_arqs else None
            vars_item = variacoes_por_produto.get(row["id"], [])
            estoque_total = sum(v["estoque_qtd"] for v in vars_item) if vars_item else row["estoque_qtd"]

            itens_exportados.append({
                "id": row["id"],
                "sku": row["sku"],
                "slug": row.get("slug") or slugify(f"{row['sku']}-{row['titulo']}"),
                "origem_tipo": row["origem_tipo"],
                "origem_nome": ORIGENS_MAP[row["origem_tipo"]],
                "categoria": row["categoria"],
                "titulo": row["titulo"],
                "material": row["material"],
                "tamanho_boneca": row["tamanho_boneca"],
                "conteudo_embalagem": row["conteudo_embalagem"],
                "descricao": row["descricao"],
                "comprimento_cm": float(row["comprimento_cm"]) if row["comprimento_cm"] is not None else None,
                "largura_cm": float(row["largura_cm"]) if row["largura_cm"] is not None else None,
                "altura_cm": float(row["altura_cm"]) if row["altura_cm"] is not None else None,
                "peso_gramas": row["peso_gramas"],
                "preco": float(row["preco"]) if row["preco"] is not None else None,
                "estoque_qtd": estoque_total,
                "possui_grade": len(vars_item) > 0,
                "variacoes": vars_item,
                "plataforma_afiliado": row["plataforma_afiliado"],
                "link_afiliado": row["link_afiliado"],
                "aviso_legal": row["aviso_legal"],
                "imagem": f"assets/produtos/{img_capa}" if img_capa else None,
                "imagens": [f"assets/produtos/{arq}" for arq in lista_arqs],
                "destaque": bool(row["destaque"]),
            })

        payload = {
            "gerado_em": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "origem_tipo": origem_tipo,
            "origem_nome": ORIGENS_MAP[origem_tipo],
            "total": len(itens_exportados),
            "produtos": itens_exportados,
        }

        arquivo_principal = os.path.join(site_data_dir, "produtos.json")
        arquivo_origem = os.path.join(site_data_dir, f"produtos_{origem_tipo.lower()}.json")

        with open(arquivo_principal, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)

        with open(arquivo_origem, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)

        flash(
            f"Exportação concluída ({ORIGENS_MAP[origem_tipo]}): {len(itens_exportados)} produto(s) ativo(s) gravado(s) em site/data/produtos.json.",
            "success",
        )
        return redirect(url_for("home", tipo=origem_tipo))

    @app.route("/atualizar-vitrine", methods=["POST"])
    def atualizar_vitrine():
        origem_tipo = request.form.get("tipo", "").strip()
        if origem_tipo not in TIPOS_VALIDOS:
            flash("Selecione uma Origem válida antes de atualizar a vitrine.", "warning")
            return redirect(url_for("home"))

        arquivo_principal = os.path.join(site_data_dir, "produtos.json")
        if not os.path.exists(arquivo_principal):
            flash('Execute "Exportar Produtos" antes de atualizar a vitrine.', "warning")
            return redirect(url_for("home", tipo=origem_tipo))

        try:
            subprocess.run(["git", "add", "site/"], cwd=project_root, check=True, capture_output=True, text=True)
            status_res = subprocess.run(
                ["git", "status", "--porcelain", "site/"],
                cwd=project_root, check=True, capture_output=True, text=True
            )
            if not status_res.stdout.strip():
                flash("Nenhuma alteração nova detectada em site/ para publicar no GitHub.", "info")
                return redirect(url_for("home", tipo=origem_tipo))

            msg = f"Atualiza vitrine ({ORIGENS_MAP[origem_tipo]}) - {datetime.now().strftime('%d/%m/%Y %H:%M')}"
            subprocess.run(["git", "commit", "-m", msg], cwd=project_root, check=True, capture_output=True, text=True)
            subprocess.run(["git", "push", "origin", "main"], cwd=project_root, check=True, capture_output=True, text=True)

            flash("Vitrine atualizada e publicada no GitHub/Cloudflare Pages com sucesso!", "success")
        except subprocess.CalledProcessError as e:
            detalhe = (e.stderr or e.stdout or str(e)).strip()
            flash(f"Erro ao sincronizar vitrine com GitHub: {detalhe}", "danger")

        return redirect(url_for("home", tipo=origem_tipo))

    return app
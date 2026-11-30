# ==============================================================================
# PROJETO: MyDoll
# MÓDULO: app/admin.py
# DATA DE CRIAÇÃO: 30/11/26
# TÍTULO: Controlador do Painel Administrativo Local
# FUNÇÃO: Gerencia as rotas locais em Flask para autenticação por login/senha,
#         filtro de produtos por origem, seleção para edição imediata,
#         inclusão de novos registros, upload de imagens e exclusão no MySQL.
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
# ==============================================================================

import os
import re
import hmac
import unicodedata
from decimal import Decimal, InvalidOperation
from dotenv import load_dotenv
from flask import Flask, render_template, request, redirect, url_for, flash, session
import mysql.connector
from werkzeug.utils import secure_filename

load_dotenv()

ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg", "webp"}
TIPOS_VALIDOS = {"ESTOQUE_PROPRIO", "MYDOLL_DTF", "AFILIADO"}
MOBILE_USER_AGENTS = re.compile(
    r"android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini|mobile|tablet",
    re.IGNORECASE,
)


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


def create_app() -> Flask:
    base_dir = os.path.abspath(os.path.dirname(__file__))
    upload_folder = os.path.join(base_dir, "static", "assets", "produtos")
    os.makedirs(upload_folder, exist_ok=True)

    app = Flask(
        __name__,
        template_folder=os.path.join(base_dir, "templates"),
        static_folder=os.path.join(base_dir, "static"),
    )
    app.secret_key = os.getenv("FLASK_SECRET_KEY", "mydoll_admin_local_2026")
    app.config["UPLOAD_FOLDER"] = upload_folder

    @app.before_request
    def verificar_seguranca_e_sessao():
        user_agent = request.headers.get("User-Agent", "")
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
                <p>O painel <strong>Cadastro Produtos</strong> não pode ser acessado por celular ou tablet. Utilize um computador (Desktop/Notebook) para gerenciar o catálogo.</p>
              </div>
            </body>
            </html>
            """
            return html_bloqueio, 403

        rotas_livres = {"login", "static"}
        if request.endpoint in rotas_livres:
            return None

        if not session.get("admin_autenticado"):
            return redirect(url_for("login"))

    @app.route("/login", methods=["GET", "POST"])
    def login():
        if session.get("admin_autenticado"):
            return redirect(url_for("index"))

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
                return redirect(url_for("index"))

            flash("Usuário ou senha inválidos.", "danger")

        return render_template("login.html")

    @app.route("/logout", methods=["GET", "POST"])
    def logout():
        session.clear()
        return redirect(url_for("login"))

    @app.route("/", methods=["GET"])
    def index():
        tipo_selecionado = request.args.get("tipo", "").strip()
        if tipo_selecionado not in TIPOS_VALIDOS:
            tipo_selecionado = ""

        edit_id = request.args.get("edit_id", type=int)
        novo = request.args.get("novo", type=int) == 1

        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        produto_edicao = None
        modo = "selecionar"

        if edit_id:
            cursor.execute("SELECT * FROM produtos WHERE id = %s", (edit_id,))
            produto_edicao = cursor.fetchone()
            if produto_edicao:
                tipo_selecionado = produto_edicao["origem_tipo"]
                modo = "editar"
        elif novo and tipo_selecionado:
            modo = "novo"

        produtos_filtrados = []
        if tipo_selecionado:
            cursor.execute(
                """
                SELECT id, sku, titulo, categoria, imagem_principal, ativo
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
            produtos=produtos_filtrados,
            produto_edicao=produto_edicao,
            modo=modo,
        )

    @app.route("/salvar", methods=["POST"])
    def salvar():
        produto_id = request.form.get("id", type=int)
        sku = request.form.get("sku", "").strip()
        titulo = request.form.get("titulo", "").strip()
        origem_tipo = request.form.get("origem_tipo", "").strip()
        categoria = request.form.get("categoria", "").strip()
        tamanho_boneca = request.form.get("tamanho_boneca", "").strip() or None
        material = request.form.get("material", "").strip() or None
        conteudo_embalagem = request.form.get("conteudo_embalagem", "").strip() or None
        descricao = request.form.get("descricao", "").strip() or None

        comprimento_cm = parse_decimal(request.form.get("comprimento_cm", ""))
        largura_cm = parse_decimal(request.form.get("largura_cm", ""))
        altura_cm = parse_decimal(request.form.get("altura_cm", ""))
        peso_gramas = parse_int(request.form.get("peso_gramas", ""))

        preco = parse_decimal(request.form.get("preco", ""))
        estoque_qtd = parse_int(request.form.get("estoque_qtd", ""), default=1)

        link_afiliado = request.form.get("link_afiliado", "").strip() or None
        plataforma_afiliado = request.form.get("plataforma_afiliado", "").strip() or None
        aviso_legal = request.form.get("aviso_legal", "").strip() or None
        destaque = 1 if request.form.get("destaque") == "1" else 0
        ativo = 1 if request.form.get("ativo") == "1" else 0

        if origem_tipo == "AFILIADO":
            preco = None
        else:
            link_afiliado = None
            plataforma_afiliado = None

        if not sku or not titulo or not categoria or origem_tipo not in TIPOS_VALIDOS:
            flash("Preencha os campos obrigatórios: Tipo/Origem, SKU, Título e Categoria.", "danger")
            if produto_id:
                return redirect(url_for("index", tipo=origem_tipo, edit_id=produto_id))
            return redirect(url_for("index", tipo=origem_tipo, novo=1))

        slug = slugify(f"{sku}-{titulo}")

        imagem_principal = request.form.get("imagem_atual", "").strip() or None
        arquivo = request.files.get("imagem_arquivo")
        if arquivo and arquivo.filename:
            if allowed_file(arquivo.filename):
                ext = arquivo.filename.rsplit(".", 1)[1].lower()
                nome_seguro = secure_filename(f"{sku}-{slugify(titulo)[:40]}.{ext}")
                caminho_destino = os.path.join(app.config["UPLOAD_FOLDER"], nome_seguro)
                arquivo.save(caminho_destino)
                imagem_principal = nome_seguro
            else:
                flash("Formato de imagem inválido. Use PNG, JPG, JPEG ou WEBP.", "warning")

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
                conn.commit()
                flash(f"Produto '{sku} - {titulo}' atualizado com sucesso!", "success")
                return redirect(url_for("index", tipo=origem_tipo, edit_id=produto_id))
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
                novo_id = cursor.lastrowid
                conn.commit()
                flash(f"Produto '{sku} - {titulo}' incluído com sucesso!", "success")
                return redirect(url_for("index", tipo=origem_tipo, edit_id=novo_id))

        except mysql.connector.Error as err:
            conn.rollback()
            flash(f"Erro ao salvar no banco: {err}", "danger")
            if produto_id:
                return redirect(url_for("index", tipo=origem_tipo, edit_id=produto_id))
            return redirect(url_for("index", tipo=origem_tipo, novo=1))
        finally:
            cursor.close()
            conn.close()

    @app.route("/excluir/<int:produto_id>", methods=["POST"])
    def excluir(produto_id: int):
        tipo_retorno = request.form.get("tipo_retorno", "").strip()
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("DELETE FROM produtos WHERE id = %s", (produto_id,))
        conn.commit()
        cursor.close()
        conn.close()
        flash("Produto excluído com sucesso.", "info")
        if tipo_retorno in TIPOS_VALIDOS:
            return redirect(url_for("index", tipo=tipo_retorno))
        return redirect(url_for("index"))

    return app

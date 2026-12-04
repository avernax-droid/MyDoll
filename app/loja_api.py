# ==============================================================================
# PROJETO: Cantinho da Boneca (MyDoll)
# MÓDULO: app/loja_api.py
# DATA DE CRIAÇÃO: 03/12/2026
# TÍTULO: API Pública da Vitrine (Frete, Checkout de Pedidos e Meus Pedidos)
# FUNÇÃO: Disponibiliza endpoints JSON com suporte a CORS para a vitrine
#         estática (cantinhodaboneca.com.br): cotação de frete por CEP/peso,
#         consulta de cadastro prévio por CPF, gravação de pedidos com validação
#         de estoque/preço/CPF/e-mail no MySQL, envio de e-mail após o commit
#         e consulta de pedidos.
#
# HISTÓRICO DE ALTERAÇÕES:
# 03/12/2026: Criação inicial do Blueprint loja_bp (/api/frete/cotar,
#             /api/pedidos, /api/pedidos/consultar e /api/afiliados/clique).
# 03/12/2026: Adicionadas validações de dígitos verificadores do CPF e formato
#             completo de e-mail no endpoint /api/pedidos.
# 03/12/2026: Conectado envio automático de e-mail ao cliente (e cópia para a
#             loja) imediatamente após conn.commit() no POST /api/pedidos.
# 04/12/2026: Atualizado endpoint /api/pedidos/consultar para utilizar o CPF
#             como chave principal de consulta com validação matemática.
# 04/12/2026: Permitida consulta em /api/pedidos/consultar informando apenas o
#             CPF, apenas o código_pedido ou ambos.
# 04/12/2026: Adicionado endpoint /api/clientes/buscar-cpf para autopreencher
#             dados pessoais e último endereço de entrega no checkout.
# ==============================================================================

import os
import re
import uuid
from datetime import datetime
from decimal import Decimal
import mysql.connector
from flask import Blueprint, jsonify, request
from app.notificacoes_email import disparar_email_confirmacao_pedido_async

loja_bp = Blueprint("loja_api", __name__, url_prefix="/api")

STATUS_LABELS = {
    "AGUARDANDO_PAGAMENTO": "Aguardando Pagamento",
    "PAGO": "Pagamento Confirmado",
    "EM_PREPARACAO": "Em Preparação",
    "ENVIADO": "Enviado",
    "ENTREGUE": "Entregue",
    "CANCELADO": "Cancelado",
}

EMAIL_REGEX = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")


def get_db_connection():
    return mysql.connector.connect(
        host=os.getenv("DB_HOST", "127.0.0.1"),
        port=int(os.getenv("DB_PORT", 3307)),
        user=os.getenv("DB_USER", "root"),
        password=os.getenv("DB_PASSWORD", ""),
        database=os.getenv("DB_NAME", "mydoll_db"),
    )


def somente_digitos(valor: str) -> str:
    return re.sub(r"\D", "", str(valor or ""))


def validar_cpf(cpf_bruto: str) -> bool:
    cpf = somente_digitos(cpf_bruto)
    if len(cpf) != 11 or cpf == cpf[0] * 11:
        return False

    soma = sum(int(cpf[i]) * (10 - i) for i in range(9))
    resto = (soma * 10) % 11
    if resto == 10:
        resto = 0
    if resto != int(cpf[9]):
        return False

    soma = sum(int(cpf[i]) * (11 - i) for i in range(10))
    resto = (soma * 10) % 11
    if resto == 10:
        resto = 0
    return resto == int(cpf[10])


def calcular_frete_por_cep_peso(cep_limpo: str, peso_total_gramas: int) -> dict:
    """Calcula frete estimado por faixa de CEP (origem SP) e peso do carrinho."""
    prefixo = int(cep_limpo[:2])
    peso_kg = max(0.2, peso_total_gramas / 1000.0)

    if 1 <= prefixo <= 19:
        base = Decimal("14.90")
        prazo = 3
        servico = "Envio Expresso Estadual (SP)"
    elif 20 <= prefixo <= 39 or 80 <= prefixo <= 99:
        base = Decimal("19.90")
        prazo = 5
        servico = "PAC / Envio Regional (Sul/Sudeste)"
    elif 70 <= prefixo <= 79:
        base = Decimal("24.90")
        prazo = 7
        servico = "PAC (Centro-Oeste)"
    else:
        base = Decimal("29.90")
        prazo = 9
        servico = "PAC (Norte/Nordeste)"

    adicional_peso = Decimal(str(max(0, int((peso_kg - 0.5) * 4)))) * Decimal("1.50")
    valor_final = (base + adicional_peso).quantize(Decimal("0.01"))

    return {
        "servico": servico,
        "prazo_dias": prazo,
        "valor": float(valor_final),
    }


@loja_bp.after_request
def aplicar_cors(response):
    origem = request.headers.get("Origin", "")
    origens_permitidas = {
        "https://cantinhodaboneca.com.br",
        "https://www.cantinhodaboneca.com.br",
        "http://localhost:5000",
        "http://127.0.0.1:5000",
        "http://localhost:5500",
        "http://127.0.0.1:5500",
    }
    if origem in origens_permitidas or origem.endswith(".pages.dev"):
        response.headers["Access-Control-Allow-Origin"] = origem
    else:
        response.headers["Access-Control-Allow-Origin"] = "https://cantinhodaboneca.com.br"

    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
    return response


@loja_bp.route("/frete/cotar", methods=["POST", "OPTIONS"])
def cotar_frete():
    if request.method == "OPTIONS":
        return ("", 204)

    dados = request.get_json(silent=True) or {}
    cep = somente_digitos(dados.get("cep", ""))
    peso_gramas = int(dados.get("peso_gramas") or 300)

    if len(cep) != 8:
        return jsonify({"ok": False, "erro": "Informe um CEP válido com 8 dígitos."}), 400

    cotacao = calcular_frete_por_cep_peso(cep, peso_gramas)
    return jsonify({"ok": True, "cotacao": cotacao})


@loja_bp.route("/clientes/buscar-cpf", methods=["POST", "OPTIONS"])
def buscar_cliente_por_cpf():
    if request.method == "OPTIONS":
        return ("", 204)

    dados = request.get_json(silent=True) or {}
    cpf = somente_digitos(dados.get("cpf") or "")

    if not validar_cpf(cpf):
        return jsonify({"ok": False, "erro": "CPF inválido."}), 400

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT cliente_nome, cliente_cpf, cliente_whatsapp, cliente_email,
                   cep, logradouro, numero, complemento, bairro, cidade, uf
            FROM pedidos
            WHERE cliente_cpf = %s
            ORDER BY id DESC
            LIMIT 1
            """,
            (cpf,),
        )
        row = cursor.fetchone()
        if not row:
            return jsonify({"ok": True, "encontrado": False})

        return jsonify({
            "ok": True,
            "encontrado": True,
            "cadastro": {
                "cliente": {
                    "nome": row["cliente_nome"] or "",
                    "cpf": row["cliente_cpf"] or cpf,
                    "whatsapp": row["cliente_whatsapp"] or "",
                    "email": row["cliente_email"] or "",
                },
                "endereco": {
                    "cep": row["cep"] or "",
                    "logradouro": row["logradouro"] or "",
                    "numero": row["numero"] or "",
                    "complemento": row["complemento"] or "",
                    "bairro": row["bairro"] or "",
                    "cidade": row["cidade"] or "",
                    "uf": row["uf"] or "",
                },
            },
        })
    finally:
        cursor.close()
        conn.close()


@loja_bp.route("/pedidos", methods=["POST", "OPTIONS"])
def criar_pedido():
    if request.method == "OPTIONS":
        return ("", 204)

    dados = request.get_json(silent=True) or {}
    cliente = dados.get("cliente") or {}
    endereco = dados.get("endereco") or {}
    itens_req = dados.get("itens") or []
    forma_pagamento = str(dados.get("forma_pagamento") or "PIX").upper().strip()

    if forma_pagamento not in {"PIX", "PAGSEGURO"}:
        forma_pagamento = "PIX"

    nome = str(cliente.get("nome") or "").strip()
    cpf = somente_digitos(cliente.get("cpf") or "")
    whatsapp = somente_digitos(cliente.get("whatsapp") or "")
    email = str(cliente.get("email") or "").strip().lower()

    cep = somente_digitos(endereco.get("cep") or "")
    logradouro = str(endereco.get("logradouro") or "").strip()
    numero = str(endereco.get("numero") or "").strip()
    complemento = str(endereco.get("complemento") or "").strip() or None
    bairro = str(endereco.get("bairro") or "").strip()
    cidade = str(endereco.get("cidade") or "").strip()
    uf = str(endereco.get("uf") or "").strip().upper()[:2]

    if len(nome) < 3 or " " not in nome:
        return jsonify({"ok": False, "erro": "Informe seu nome e sobrenome completos."}), 400

    if not validar_cpf(cpf):
        return jsonify({"ok": False, "erro": "CPF inválido. Verifique os 11 dígitos digitados."}), 400

    if len(whatsapp) not in {10, 11}:
        return jsonify({"ok": False, "erro": "WhatsApp inválido. Informe DDD + número com 10 ou 11 dígitos."}), 400

    if not EMAIL_REGEX.match(email):
        return jsonify({"ok": False, "erro": "E-mail inválido. Informe no formato nome@dominio.com."}), 400

    if len(cep) != 8 or not logradouro or not numero or not bairro or not cidade or len(uf) != 2:
        return jsonify({"ok": False, "erro": "Preencha o endereço completo de entrega (CEP, rua, número, bairro, cidade e UF)."}), 400

    if not itens_req:
        return jsonify({"ok": False, "erro": "O carrinho está vazio."}), 400

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        subtotal = Decimal("0.00")
        peso_total = 0
        itens_validados = []

        for item in itens_req:
            prod_id = int(item.get("produto_id") or 0)
            qtd = max(1, int(item.get("quantidade") or 1))
            variacao_nome = str(item.get("variacao_nome") or "").strip() or None
            personalizacao = str(item.get("personalizacao_texto") or "").strip()[:120] or None

            cursor.execute(
                "SELECT id, sku, titulo, preco, estoque_qtd, peso_gramas, ativo FROM produtos WHERE id = %s FOR UPDATE",
                (prod_id,),
            )
            prod_db = cursor.fetchone()
            if not prod_db or not prod_db["ativo"]:
                conn.rollback()
                return jsonify({"ok": False, "erro": f"Produto ID {prod_id} indisponível no momento."}), 400

            if prod_db["preco"] is None or Decimal(str(prod_db["preco"])) <= 0:
                conn.rollback()
                return jsonify({"ok": False, "erro": f"O produto '{prod_db['titulo']}' ainda está com preço em definição."}), 400

            preco_unit = Decimal(str(prod_db["preco"]))

            if variacao_nome:
                cursor.execute(
                    """
                    SELECT id, estoque_qtd, preco_override
                    FROM produto_variacoes
                    WHERE produto_id = %s AND tamanho = %s
                    FOR UPDATE
                    """,
                    (prod_id, variacao_nome),
                )
                var_db = cursor.fetchone()
                if not var_db or int(var_db["estoque_qtd"]) < qtd:
                    conn.rollback()
                    return jsonify({
                        "ok": False,
                        "erro": f"Estoque insuficiente para '{prod_db['titulo']}' tamanho {variacao_nome}.",
                    }), 400
                if var_db["preco_override"] is not None:
                    preco_unit = Decimal(str(var_db["preco_override"]))

                cursor.execute(
                    "UPDATE produto_variacoes SET estoque_qtd = estoque_qtd - %s WHERE id = %s",
                    (qtd, var_db["id"]),
                )
            else:
                if int(prod_db["estoque_qtd"]) < qtd:
                    conn.rollback()
                    return jsonify({
                        "ok": False,
                        "erro": f"Estoque insuficiente para '{prod_db['titulo']}'.",
                    }), 400

            cursor.execute(
                "UPDATE produtos SET estoque_qtd = GREATEST(0, estoque_qtd - %s) WHERE id = %s",
                (qtd, prod_id),
            )

            sub_item = (preco_unit * qtd).quantize(Decimal("0.01"))
            subtotal += sub_item
            peso_total += int(prod_db["peso_gramas"] or 250) * qtd

            itens_validados.append({
                "produto_id": prod_id,
                "sku": prod_db["sku"],
                "titulo": prod_db["titulo"],
                "variacao_nome": variacao_nome,
                "personalizacao_texto": personalizacao,
                "quantidade": qtd,
                "preco_unitario": preco_unit,
                "subtotal_item": sub_item,
            })

        cotacao = calcular_frete_por_cep_peso(cep, peso_total)
        valor_frete = Decimal(str(cotacao["valor"])).quantize(Decimal("0.01"))
        valor_total = (subtotal + valor_frete).quantize(Decimal("0.01"))

        codigo_pedido = f"CDB-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:4].upper()}"

        cursor.execute(
            """
            INSERT INTO pedidos (
                codigo_pedido, cliente_nome, cliente_whatsapp, cliente_email, cliente_cpf,
                cep, logradouro, numero, complemento, bairro, cidade, uf,
                forma_pagamento, status_pedido, frete_servico, frete_prazo_dias,
                valor_subtotal, valor_frete, valor_total
            ) VALUES (
                %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s,
                %s, 'AGUARDANDO_PAGAMENTO', %s, %s, %s, %s, %s
            )
            """,
            (
                codigo_pedido, nome, whatsapp, email, cpf,
                cep, logradouro, numero, complemento, bairro, cidade, uf,
                forma_pagamento, cotacao["servico"], cotacao["prazo_dias"],
                subtotal, valor_frete, valor_total,
            ),
        )
        pedido_id = cursor.lastrowid

        for it in itens_validados:
            cursor.execute(
                """
                INSERT INTO pedido_itens (
                    pedido_id, produto_id, sku, titulo, variacao_nome,
                    personalizacao_texto, quantidade, preco_unitario, subtotal_item
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    pedido_id, it["produto_id"], it["sku"], it["titulo"],
                    it["variacao_nome"], it["personalizacao_texto"],
                    it["quantidade"], it["preco_unitario"], it["subtotal_item"],
                ),
            )

        conn.commit()

        chave_pix = os.getenv("LOJA_CHAVE_PIX", "cantinhodabonecacdb@gmail.com")
        link_pagseguro = os.getenv("LOJA_LINK_PAGSEGURO", "")
        comp_txt = f", {complemento}" if complemento else ""
        cep_fmt = f"{cep[:5]}-{cep[5:]}"
        endereco_fmt = f"{logradouro}, {numero}{comp_txt} — {bairro}, {cidade}/{uf} — CEP {cep_fmt}"

        disparar_email_confirmacao_pedido_async({
            "codigo_pedido": codigo_pedido,
            "cliente_nome": nome,
            "cliente_email": email,
            "forma_pagamento": forma_pagamento,
            "valor_subtotal": float(subtotal),
            "valor_frete": float(valor_frete),
            "valor_total": float(valor_total),
            "frete_servico": cotacao["servico"],
            "endereco_fmt": endereco_fmt,
            "chave_pix": chave_pix,
            "link_pagseguro": link_pagseguro,
            "itens": [
                {
                    "titulo": it["titulo"],
                    "variacao_nome": it["variacao_nome"],
                    "personalizacao_texto": it["personalizacao_texto"],
                    "quantidade": it["quantidade"],
                    "subtotal_item": float(it["subtotal_item"]),
                }
                for it in itens_validados
            ],
        })

        return jsonify({
            "ok": True,
            "pedido": {
                "codigo_pedido": codigo_pedido,
                "status": "AGUARDANDO_PAGAMENTO",
                "status_label": STATUS_LABELS["AGUARDANDO_PAGAMENTO"],
                "forma_pagamento": forma_pagamento,
                "valor_subtotal": float(subtotal),
                "valor_frete": float(valor_frete),
                "valor_total": float(valor_total),
                "frete_servico": cotacao["servico"],
                "frete_prazo_dias": cotacao["prazo_dias"],
                "chave_pix": chave_pix,
                "link_pagseguro": link_pagseguro,
                "criado_em": datetime.now().strftime("%d/%m/%Y %H:%M"),
            },
        }), 201

    except Exception as exc:
        conn.rollback()
        return jsonify({"ok": False, "erro": f"Falha ao registrar pedido: {exc}"}), 500
    finally:
        cursor.close()
        conn.close()


@loja_bp.route("/pedidos/consultar", methods=["POST", "OPTIONS"])
def consultar_pedidos():
    if request.method == "OPTIONS":
        return ("", 204)

    dados = request.get_json(silent=True) or {}
    cpf = somente_digitos(dados.get("cpf") or "")
    codigo_filtro = str(dados.get("codigo_pedido") or "").strip().upper()

    if not cpf and not codigo_filtro:
        return jsonify({"ok": False, "erro": "Informe o CPF do comprador ou o Nº do Pedido para consultar."}), 400

    if cpf and not validar_cpf(cpf):
        return jsonify({"ok": False, "erro": "CPF inválido. Verifique os 11 dígitos digitados."}), 400

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        if cpf and codigo_filtro:
            cursor.execute(
                """
                SELECT * FROM pedidos
                WHERE cliente_cpf = %s AND codigo_pedido = %s
                ORDER BY id DESC
                """,
                (cpf, codigo_filtro),
            )
        elif cpf:
            cursor.execute(
                """
                SELECT * FROM pedidos
                WHERE cliente_cpf = %s
                ORDER BY id DESC
                LIMIT 10
                """,
                (cpf,),
            )
        else:
            cursor.execute(
                """
                SELECT * FROM pedidos
                WHERE codigo_pedido = %s
                ORDER BY id DESC
                """,
                (codigo_filtro,),
            )

        pedidos_rows = cursor.fetchall()
        resultado = []

        for p in pedidos_rows:
            cursor.execute(
                """
                SELECT sku, titulo, variacao_nome, personalizacao_texto,
                       quantidade, preco_unitario, subtotal_item
                FROM pedido_itens
                WHERE pedido_id = %s
                ORDER BY id ASC
                """,
                (p["id"],),
            )
            itens = cursor.fetchall()
            for it in itens:
                it["preco_unitario"] = float(it["preco_unitario"])
                it["subtotal_item"] = float(it["subtotal_item"])

            resultado.append({
                "codigo_pedido": p["codigo_pedido"],
                "cliente_nome": p["cliente_nome"],
                "forma_pagamento": p["forma_pagamento"],
                "status": p["status_pedido"],
                "status_label": STATUS_LABELS.get(p["status_pedido"], p["status_pedido"]),
                "valor_subtotal": float(p["valor_subtotal"]),
                "valor_frete": float(p["valor_frete"]),
                "valor_total": float(p["valor_total"]),
                "frete_servico": p["frete_servico"],
                "codigo_rastreio": p["codigo_rastreio"] or "",
                "cidade_uf": f"{p['cidade']}/{p['uf']}",
                "criado_em": p["criado_em"].strftime("%d/%m/%Y %H:%M") if p["criado_em"] else "",
                "itens": itens,
            })

        return jsonify({"ok": True, "pedidos": resultado})
    finally:
        cursor.close()
        conn.close()


@loja_bp.route("/afiliados/clique", methods=["POST", "OPTIONS"])
def registrar_clique_afiliado():
    if request.method == "OPTIONS":
        return ("", 204)
    return jsonify({"ok": True})
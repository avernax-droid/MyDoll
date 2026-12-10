# ==============================================================================
# PROJETO: Cantinho da Boneca (MyDoll)
# MÓDULO: app/loja_api.py
# DATA DE CRIAÇÃO: 03/12/26
# TÍTULO: API Pública da Vitrine (Acesso, Estoque, Frete, Checkout e Pedidos)
# FUNÇÃO: Disponibiliza endpoints JSON com suporte a CORS para a vitrine
#         estática (cantinhodaboneca.com.br): controle de modo manutenção/
#         produção (.env MODO / ADMIN_PASSWORD), habilitação das 3 frentes
#         comerciais (.env ORIGEM_CANTINHO_BONECA, ORIGEM_ESTAMPA,
#         ORIGEM_PARCERIA), consulta de estoque em tempo real, cotação de frete
#         por CEP/peso, consulta e persistência de clientes por CPF (sem máscara),
#         gravação de pedidos e itens nas tabelas normalizadas do MySQL
#         (mydoll_db), criação de checkout dinâmico via API PagBank/PagSeguro,
#         recebimento de webhook de pagamento, envio de e-mail após o commit
#         e consulta de Meus Pedidos.
#
# HISTÓRICO DE ALTERAÇÕES:
# 03/12/26: Criação inicial do Blueprint loja_bp (/api/frete/cotar,
#           /api/pedidos, /api/pedidos/consultar e /api/afiliados/clique).
# 03/12/26: Adicionadas validações de dígitos verificadores do CPF e formato
#           completo de e-mail no endpoint /api/pedidos.
# 03/12/26: Conectado envio automático de e-mail ao cliente (e cópia para a
#           loja) imediatamente após conn.commit() no POST /api/pedidos.
# 04/12/26: Atualizado endpoint /api/pedidos/consultar para utilizar o CPF
#           como chave principal de consulta e permitir busca por CPF ou código.
# 04/12/26: Adicionado endpoint /api/clientes/buscar-cpf para autopreenchimento
#           no checkout.
# 04/12/26: Adequado acesso ao schema normalizado real de mydoll_db (tabelas
#           clientes, pedidos e pedido_itens), persistindo CPF, WhatsApp e CEP
#           sem máscara de edição.
# 04/12/26: Adicionado endpoint GET /api/produtos/estoque para sincronizar o
#           estoque em tempo real ao montar a vitrine.
# 04/12/26: Adicionados endpoints GET /api/acesso/status e POST /api/acesso/validar
#           controlados pelos parâmetros MODO (manutencao/producao) e
#           ADMIN_PASSWORD do arquivo .env.
# 07/12/26: Adicionadas as origens http://localhost:8080 e http://127.0.0.1:8080
#           na política de CORS (aplicar_cors) para permitir testes locais da
#           vitrine estática sem bloqueio de origem.
# 07/12/26: Adicionado controle por .env das 3 origens comerciais
#           (ORIGEM_CANTINHO_BONECA, ORIGEM_ESTAMPA e ORIGEM_PARCERIA com
#           valores sim/nao), retornando origens_ativas em /api/acesso/status
#           e validando disponibilidade nas rotas /produtos/estoque e /pedidos.
# 10/12/26: Unificado checkout exclusivamente para PAGSEGURO, adicionada
#           integração com a API PagBank (/checkouts) via PAGBANK_TOKEN e
#           criado endpoint POST /api/pagseguro/webhook para baixa automática.
# 10/12/26: Adicionado cabeçalho User-Agent customizado na chamada HTTP ao
#           PagBank (/checkouts) para evitar bloqueio WAF Cloudflare Error 1010.
# ==============================================================================

import hmac
import json
import os
import re
import unicodedata
import urllib.error
import urllib.request
import uuid
from datetime import datetime
from decimal import Decimal
import mysql.connector
from flask import Blueprint, jsonify, request
from app.notificacoes_email import disparar_email_confirmacao_pedido_async

loja_bp = Blueprint("loja_api", __name__, url_prefix="/api")

STATUS_PEDIDO_LABELS = {
    "RECEBIDO": "Recebido",
    "EM_SEPARACAO": "Em Separação",
    "ENVIADO": "Enviado",
    "ENTREGUE": "Entregue",
    "CANCELADO": "Cancelado",
}

STATUS_PAGAMENTO_LABELS = {
    "AGUARDANDO": "Aguardando Pagamento",
    "PAGO": "Pagamento Confirmado",
    "CANCELADO": "Pagamento Cancelado",
    "EXPIRADO": "Pagamento Expirado",
}

EMAIL_REGEX = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")

ORIGENS_ENV_MAP = {
    "ESTOQUE_PROPRIO": "ORIGEM_CANTINHO_BONECA",
    "MYDOLL_DTF": "ORIGEM_ESTAMPA",
    "AFILIADO": "ORIGEM_PARCERIA",
}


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


def normalizar_chave_env(valor: str) -> str:
    texto = unicodedata.normalize("NFD", str(valor or ""))
    texto = "".join(ch for ch in texto if unicodedata.category(ch) != "Mn")
    return texto.strip().lower()


def em_modo_manutencao() -> bool:
    modo = normalizar_chave_env(os.getenv("MODO", "producao"))
    return modo in {"manutencao", "construcao", "em_construcao"}


def obter_origens_ativas() -> dict:
    """Lê do .env quais frentes estão habilitadas (sim = ativa, não = oculta)."""
    resultado = {}
    for origem_key, env_nome in ORIGENS_ENV_MAP.items():
        val = normalizar_chave_env(os.getenv(env_nome, "sim"))
        resultado[origem_key] = val in {"sim", "s", "true", "1", "yes"}
    return resultado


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


def formatar_status_exibicao(status_pagamento: str, status_pedido: str) -> str:
    if status_pedido == "CANCELADO" or status_pagamento in {"CANCELADO", "EXPIRADO"}:
        return STATUS_PEDIDO_LABELS.get(status_pedido, "Cancelado")
    if status_pagamento == "AGUARDANDO":
        return STATUS_PAGAMENTO_LABELS["AGUARDANDO"]
    return STATUS_PEDIDO_LABELS.get(status_pedido, status_pedido)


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


def criar_checkout_pagbank(
    codigo_pedido: str,
    cliente_dados: dict,
    endereco_dados: dict,
    itens_validados: list,
    valor_frete: Decimal,
) -> tuple[str | None, str | None]:
    """
    Cria uma sessão de Checkout na API PagBank/PagSeguro quando PAGBANK_TOKEN
    estiver configurado no .env. Retorna (pagseguro_referencia, pagseguro_link).
    """
    token = os.getenv("PAGBANK_TOKEN", "").strip()
    link_fallback = os.getenv("LOJA_LINK_PAGSEGURO", "").strip() or None

    if not token:
        return None, link_fallback

    ambiente = normalizar_chave_env(os.getenv("PAGBANK_AMBIENTE", "sandbox"))
    base_url = (
        "https://api.pagseguro.com"
        if ambiente in {"producao", "production", "prod"}
        else "https://sandbox.api.pagseguro.com"
    )

    url_retorno = os.getenv("PAGBANK_URL_RETORNO", "https://cantinhodaboneca.com.br").strip()
    url_notificacao = os.getenv(
        "PAGBANK_URL_NOTIFICACAO",
        "https://api.cantinhodaboneca.com.br/api/pagseguro/webhook",
    ).strip()

    itens_payload = []
    for it in itens_validados:
        nome_item = it["titulo_produto"]
        if it.get("tamanho_selecionado"):
            nome_item = f"{nome_item} ({it['tamanho_selecionado']})"
        unit_centavos = int((Decimal(str(it["preco_unitario"])) * 100).quantize(Decimal("1")))
        itens_payload.append({
            "reference_id": str(it.get("sku_vendido") or it["produto_id"])[:64],
            "name": nome_item[:100],
            "quantity": int(it["quantidade"]),
            "unit_amount": max(1, unit_centavos),
        })

    frete_centavos = int((valor_frete * 100).quantize(Decimal("1")))
    if frete_centavos > 0:
        itens_payload.append({
            "reference_id": "FRETE",
            "name": "Frete e Entrega",
            "quantity": 1,
            "unit_amount": frete_centavos,
        })

    whatsapp_limpo = somente_digitos(cliente_dados.get("whatsapp", ""))
    ddd = whatsapp_limpo[:2] if len(whatsapp_limpo) >= 10 else "13"
    numero_tel = whatsapp_limpo[2:] if len(whatsapp_limpo) >= 10 else "997111210"

    payload = {
        "reference_id": codigo_pedido,
        "customer_modifiable": False,
        "customer": {
            "name": cliente_dados["nome"][:100],
            "email": cliente_dados["email"][:100],
            "tax_id": somente_digitos(cliente_dados["cpf"]),
            "phone": {
                "country": "+55",
                "area": ddd,
                "number": numero_tel,
            },
        },
        "items": itens_payload,
        "shipping": {
            "type": "FIXED",
            "amount": max(0, frete_centavos),
            "address": {
                "country": "BRA",
                "region_code": endereco_dados["uf"][:2].upper(),
                "city": endereco_dados["cidade"][:90],
                "postal_code": somente_digitos(endereco_dados["cep"])[:8],
                "street": endereco_dados["logradouro"][:160],
                "number": endereco_dados["numero"][:20],
                "locality": endereco_dados["bairro"][:60],
                **(
                    {"complement": endereco_dados["complemento"][:40]}
                    if endereco_dados.get("complemento")
                    else {}
                ),
            },
        },
        "payment_methods": [
            {"type": "CREDIT_CARD"},
            {"type": "DEBIT_CARD"},
            {"type": "PIX"},
            {"type": "BOLETO"},
        ],
        "redirect_url": url_retorno,
        "return_url": url_retorno,
        "notification_urls": [url_notificacao],
    }

    req = urllib.request.Request(
        f"{base_url}/checkouts",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "MyDoll-CantinhoDaBoneca/1.0",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            body = json.loads(resp.read().decode("utf-8"))
            checkout_id = str(body.get("id") or "")[:100] or None
            pay_url = None
            for lk in body.get("links") or []:
                if lk.get("rel") == "PAY" and lk.get("href"):
                    pay_url = str(lk["href"]).strip()
                    break
            return checkout_id, (pay_url or link_fallback)
    except urllib.error.HTTPError as http_err:
        detalhe = http_err.read().decode("utf-8", errors="ignore")
        print(f"[PAGBANK] HTTP {http_err.code} ao criar checkout para {codigo_pedido}: {detalhe}")
        return None, link_fallback
    except Exception as exc:
        print(f"[PAGBANK] Falha ao criar checkout para {codigo_pedido}: {exc}")
        return None, link_fallback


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
        "http://localhost:8080",
        "http://127.0.0.1:8080",
    }
    if origem in origens_permitidas or origem.endswith(".pages.dev"):
        response.headers["Access-Control-Allow-Origin"] = origem
    else:
        response.headers["Access-Control-Allow-Origin"] = "https://cantinhodaboneca.com.br"

    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
    return response


@loja_bp.route("/acesso/status", methods=["GET", "OPTIONS"])
def status_acesso_vitrine():
    if request.method == "OPTIONS":
        return ("", 204)

    manutencao = em_modo_manutencao()
    return jsonify({
        "ok": True,
        "manutencao": manutencao,
        "modo": "manutencao" if manutencao else "producao",
        "origens_ativas": obter_origens_ativas(),
    })


@loja_bp.route("/acesso/validar", methods=["POST", "OPTIONS"])
def validar_acesso_vitrine():
    if request.method == "OPTIONS":
        return ("", 204)

    if not em_modo_manutencao():
        return jsonify({
            "ok": True,
            "manutencao": False,
            "origens_ativas": obter_origens_ativas(),
        })

    dados = request.get_json(silent=True) or {}
    senha_digitada = str(dados.get("senha") or "")
    senha_env = str(os.getenv("ADMIN_PASSWORD") or "")

    if not senha_env:
        return jsonify({"ok": False, "erro": "Senha administrativa não configurada no servidor."}), 500

    if not senha_digitada or not hmac.compare_digest(senha_digitada, senha_env):
        return jsonify({"ok": False, "erro": "Senha incorreta. Tente novamente."}), 401

    return jsonify({
        "ok": True,
        "manutencao": True,
        "origens_ativas": obter_origens_ativas(),
    })


@loja_bp.route("/produtos/estoque", methods=["GET", "OPTIONS"])
def consultar_estoque_produtos():
    if request.method == "OPTIONS":
        return ("", 204)

    origens_ativas = obter_origens_ativas()
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT id, origem_tipo, estoque_qtd, ativo
            FROM produtos
            """
        )
        produtos_rows = cursor.fetchall()

        cursor.execute(
            """
            SELECT produto_id, tamanho, estoque_qtd
            FROM produto_variacoes
            """
        )
        variacoes_rows = cursor.fetchall()

        variacoes_por_prod = {}
        for v in variacoes_rows:
            pid = str(v["produto_id"])
            if pid not in variacoes_por_prod:
                variacoes_por_prod[pid] = {}
            variacoes_por_prod[pid][v["tamanho"]] = int(v["estoque_qtd"] or 0)

        mapa_estoque = {}
        for p in produtos_rows:
            pid = str(p["id"])
            origem_ok = origens_ativas.get(p["origem_tipo"], True)
            mapa_estoque[pid] = {
                "origem_tipo": p["origem_tipo"],
                "estoque_qtd": int(p["estoque_qtd"] or 0),
                "ativo": bool(p["ativo"]) and origem_ok,
                "variacoes": variacoes_por_prod.get(pid, {}),
            }

        return jsonify({
            "ok": True,
            "origens_ativas": origens_ativas,
            "estoque": mapa_estoque,
        })
    finally:
        cursor.close()
        conn.close()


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
            SELECT id, nome_completo, cpf, email, telefone_whatsapp,
                   cep, logradouro, numero, complemento, bairro, cidade, uf
            FROM clientes
            WHERE cpf = %s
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
                    "nome": row["nome_completo"] or "",
                    "cpf": somente_digitos(row["cpf"] or cpf),
                    "whatsapp": somente_digitos(row["telefone_whatsapp"] or ""),
                    "email": row["email"] or "",
                },
                "endereco": {
                    "cep": somente_digitos(row["cep"] or ""),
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
    forma_pagamento = "PAGSEGURO"

    nome = str(cliente.get("nome") or "").strip()[:150]
    cpf = somente_digitos(cliente.get("cpf") or "")
    whatsapp = somente_digitos(cliente.get("whatsapp") or "")
    email = str(cliente.get("email") or "").strip().lower()[:150]

    cep = somente_digitos(endereco.get("cep") or "")
    logradouro = str(endereco.get("logradouro") or "").strip()[:150]
    numero = str(endereco.get("numero") or "").strip()[:20]
    complemento = str(endereco.get("complemento") or "").strip()[:100] or None
    bairro = str(endereco.get("bairro") or "").strip()[:100]
    cidade = str(endereco.get("cidade") or "").strip()[:100]
    uf = str(endereco.get("uf") or "").strip().upper()[:2]
    observacoes_cliente = str(dados.get("observacoes_cliente") or "").strip()[:255] or None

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

    origens_ativas = obter_origens_ativas()
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        subtotal = Decimal("0.00")
        peso_total = 0
        itens_validados = []

        for item in itens_req:
            prod_id = int(item.get("produto_id") or 0)
            qtd = max(1, int(item.get("quantidade") or 1))
            variacao_nome = str(item.get("variacao_nome") or "").strip()[:20] or None
            personalizacao = str(item.get("personalizacao_texto") or "").strip()[:100] or None

            cursor.execute(
                "SELECT id, sku, titulo, origem_tipo, preco, estoque_qtd, peso_gramas, ativo FROM produtos WHERE id = %s FOR UPDATE",
                (prod_id,),
            )
            prod_db = cursor.fetchone()
            if not prod_db or not prod_db["ativo"] or not origens_ativas.get(prod_db["origem_tipo"], True):
                conn.rollback()
                return jsonify({"ok": False, "erro": f"Produto ID {prod_id} indisponível no momento."}), 400

            if prod_db["preco"] is None or Decimal(str(prod_db["preco"])) <= 0:
                conn.rollback()
                return jsonify({"ok": False, "erro": f"O produto '{prod_db['titulo']}' ainda está com preço em definição."}), 400

            preco_unit = Decimal(str(prod_db["preco"]))
            variacao_id = None
            sku_vendido = str(prod_db["sku"] or "")[:40]

            if variacao_nome:
                cursor.execute(
                    """
                    SELECT id, sku_variacao, estoque_qtd, preco_override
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
                variacao_id = var_db["id"]
                if var_db.get("sku_variacao"):
                    sku_vendido = str(var_db["sku_variacao"])[:40]
                if var_db["preco_override"] is not None:
                    preco_unit = Decimal(str(var_db["preco_override"]))

                cursor.execute(
                    "UPDATE produto_variacoes SET estoque_qtd = estoque_qtd - %s WHERE id = %s",
                    (qtd, variacao_id),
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
                "variacao_id": variacao_id,
                "sku_vendido": sku_vendido,
                "titulo_produto": str(prod_db["titulo"])[:180],
                "tamanho_selecionado": variacao_nome,
                "personalizacao_texto": personalizacao,
                "quantidade": qtd,
                "preco_unitario": preco_unit,
                "subtotal": sub_item,
            })

        # 1. Inserir ou atualizar cliente na tabela `clientes` (sem máscaras em CPF, WhatsApp e CEP)
        cursor.execute("SELECT id FROM clientes WHERE cpf = %s ORDER BY id DESC LIMIT 1 FOR UPDATE", (cpf,))
        cliente_row = cursor.fetchone()

        if cliente_row:
            cliente_id = cliente_row["id"]
            cursor.execute(
                """
                UPDATE clientes
                SET nome_completo = %s,
                    email = %s,
                    telefone_whatsapp = %s,
                    cep = %s,
                    logradouro = %s,
                    numero = %s,
                    complemento = %s,
                    bairro = %s,
                    cidade = %s,
                    uf = %s
                WHERE id = %s
                """,
                (
                    nome, email, whatsapp, cep, logradouro,
                    numero, complemento, bairro, cidade, uf, cliente_id,
                ),
            )
        else:
            cursor.execute(
                """
                INSERT INTO clientes (
                    nome_completo, cpf, email, telefone_whatsapp,
                    cep, logradouro, numero, complemento, bairro, cidade, uf
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    nome, cpf, email, whatsapp,
                    cep, logradouro, numero, complemento, bairro, cidade, uf,
                ),
            )
            cliente_id = cursor.lastrowid

        # 2. Calcular frete, gerar checkout PagBank (se token configurado) e gravar pedido
        cotacao = calcular_frete_por_cep_peso(cep, peso_total)
        valor_frete = Decimal(str(cotacao["valor"])).quantize(Decimal("0.01"))
        valor_total = (subtotal + valor_frete).quantize(Decimal("0.01"))

        codigo_pedido = f"CDB-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:4].upper()}"
        pagseguro_ref, link_pagseguro = criar_checkout_pagbank(
            codigo_pedido=codigo_pedido,
            cliente_dados={"nome": nome, "cpf": cpf, "whatsapp": whatsapp, "email": email},
            endereco_dados={
                "cep": cep,
                "logradouro": logradouro,
                "numero": numero,
                "complemento": complemento,
                "bairro": bairro,
                "cidade": cidade,
                "uf": uf,
            },
            itens_validados=itens_validados,
            valor_frete=valor_frete,
        )

        comp_txt = f", {complemento}" if complemento else ""
        endereco_resumo = f"{logradouro}, {numero}{comp_txt} - {bairro}, {cidade}/{uf} - CEP {cep}"[:255]

        cursor.execute(
            """
            INSERT INTO pedidos (
                codigo_pedido, cliente_id, subtotal_produtos, valor_frete, valor_total,
                peso_total_gramas, transportadora_servico, prazo_entrega_dias,
                cep_entrega, endereco_entrega_resumo, forma_pagamento,
                status_pagamento, status_pedido, pagseguro_referencia, pagseguro_link,
                observacoes_cliente
            ) VALUES (
                %s, %s, %s, %s, %s,
                %s, %s, %s,
                %s, %s, %s,
                'AGUARDANDO', 'RECEBIDO', %s, %s,
                %s
            )
            """,
            (
                codigo_pedido, cliente_id, subtotal, valor_frete, valor_total,
                peso_total, str(cotacao["servico"])[:60], int(cotacao["prazo_dias"]),
                cep, endereco_resumo, forma_pagamento,
                pagseguro_ref, link_pagseguro,
                observacoes_cliente,
            ),
        )
        pedido_id = cursor.lastrowid

        # 3. Gravar itens do pedido na tabela `pedido_itens`
        for it in itens_validados:
            cursor.execute(
                """
                INSERT INTO pedido_itens (
                    pedido_id, produto_id, variacao_id, sku_vendido, titulo_produto,
                    tamanho_selecionado, personalizacao_texto, quantidade,
                    preco_unitario, subtotal
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    pedido_id, it["produto_id"], it["variacao_id"], it["sku_vendido"],
                    it["titulo_produto"], it["tamanho_selecionado"], it["personalizacao_texto"],
                    it["quantidade"], it["preco_unitario"], it["subtotal"],
                ),
            )

        conn.commit()

        endereco_email_fmt = f"{logradouro}, {numero}{comp_txt} — {bairro}, {cidade}/{uf} — CEP {cep}"

        disparar_email_confirmacao_pedido_async({
            "codigo_pedido": codigo_pedido,
            "cliente_nome": nome,
            "cliente_email": email,
            "forma_pagamento": forma_pagamento,
            "valor_subtotal": float(subtotal),
            "valor_frete": float(valor_frete),
            "valor_total": float(valor_total),
            "frete_servico": cotacao["servico"],
            "endereco_fmt": endereco_email_fmt,
            "link_pagseguro": link_pagseguro or "",
            "itens": [
                {
                    "titulo": it["titulo_produto"],
                    "variacao_nome": it["tamanho_selecionado"],
                    "personalizacao_texto": it["personalizacao_texto"],
                    "quantidade": it["quantidade"],
                    "subtotal_item": float(it["subtotal"]),
                }
                for it in itens_validados
            ],
        })

        return jsonify({
            "ok": True,
            "pedido": {
                "codigo_pedido": codigo_pedido,
                "status": "RECEBIDO",
                "status_pagamento": "AGUARDANDO",
                "status_label": STATUS_PAGAMENTO_LABELS["AGUARDANDO"],
                "forma_pagamento": forma_pagamento,
                "valor_subtotal": float(subtotal),
                "valor_frete": float(valor_frete),
                "valor_total": float(valor_total),
                "frete_servico": cotacao["servico"],
                "frete_prazo_dias": cotacao["prazo_dias"],
                "link_pagseguro": link_pagseguro or "",
                "criado_em": datetime.now().strftime("%d/%m/%Y %H:%M"),
            },
        }), 201

    except Exception as exc:
        conn.rollback()
        return jsonify({"ok": False, "erro": f"Falha ao registrar pedido: {exc}"}), 500
    finally:
        cursor.close()
        conn.close()


@loja_bp.route("/pagseguro/webhook", methods=["POST", "OPTIONS"])
def webhook_pagseguro():
    """Recebe notificações assíncronas de pagamento da API PagBank/PagSeguro."""
    if request.method == "OPTIONS":
        return ("", 204)

    dados = request.get_json(silent=True) or {}
    reference_id = str(dados.get("reference_id") or "").strip().upper()
    charges = dados.get("charges") or []

    status_charge = ""
    if charges and isinstance(charges, list):
        status_charge = str(charges[0].get("status") or "").strip().upper()
    elif dados.get("status"):
        status_charge = str(dados.get("status") or "").strip().upper()

    if not reference_id or not status_charge:
        return jsonify({"ok": True, "ignorado": True}), 200

    novo_status_pagamento = None
    if status_charge in {"PAID", "AUTHORIZED"}:
        novo_status_pagamento = "PAGO"
    elif status_charge in {"DECLINED", "CANCELED"}:
        novo_status_pagamento = "CANCELADO"

    if not novo_status_pagamento:
        return jsonify({"ok": True, "status_recebido": status_charge}), 200

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            UPDATE pedidos
            SET status_pagamento = %s
            WHERE codigo_pedido = %s
            """,
            (novo_status_pagamento, reference_id),
        )
        conn.commit()
        print(f"[PAGBANK WEBHOOK] Pedido {reference_id} atualizado para {novo_status_pagamento} ({status_charge}).")
        return jsonify({"ok": True, "codigo_pedido": reference_id, "status_pagamento": novo_status_pagamento}), 200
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
                SELECT p.*, c.nome_completo AS cliente_nome, c.cidade, c.uf
                FROM pedidos p
                INNER JOIN clientes c ON c.id = p.cliente_id
                WHERE c.cpf = %s AND p.codigo_pedido = %s
                ORDER BY p.id DESC
                """,
                (cpf, codigo_filtro),
            )
        elif cpf:
            cursor.execute(
                """
                SELECT p.*, c.nome_completo AS cliente_nome, c.cidade, c.uf
                FROM pedidos p
                INNER JOIN clientes c ON c.id = p.cliente_id
                WHERE c.cpf = %s
                ORDER BY p.id DESC
                LIMIT 10
                """,
                (cpf,),
            )
        else:
            cursor.execute(
                """
                SELECT p.*, c.nome_completo AS cliente_nome, c.cidade, c.uf
                FROM pedidos p
                INNER JOIN clientes c ON c.id = p.cliente_id
                WHERE p.codigo_pedido = %s
                ORDER BY p.id DESC
                """,
                (codigo_filtro,),
            )

        pedidos_rows = cursor.fetchall()
        resultado = []

        for p in pedidos_rows:
            cursor.execute(
                """
                SELECT sku_vendido AS sku,
                       titulo_produto AS titulo,
                       tamanho_selecionado AS variacao_nome,
                       personalizacao_texto,
                       quantidade,
                       preco_unitario,
                       subtotal AS subtotal_item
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
                "status_pagamento": p["status_pagamento"],
                "status_label": formatar_status_exibicao(p["status_pagamento"], p["status_pedido"]),
                "valor_subtotal": float(p["subtotal_produtos"]),
                "valor_frete": float(p["valor_frete"]),
                "valor_total": float(p["valor_total"]),
                "frete_servico": p["transportadora_servico"],
                "codigo_rastreio": p["codigo_rastreio"] or "",
                "link_pagseguro": p["pagseguro_link"] or "",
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
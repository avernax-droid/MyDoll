# ==============================================================================
# PROJETO: Cantinho da Boneca (MyDoll)
# MÓDULO: app/notificacoes_email.py
# DATA DE CRIAÇÃO: 03/12/2026
# TÍTULO: Serviço de Envio de E-mails Transacionais (Confirmação de Pedido)
# FUNÇÃO: Gera o payload Pix Copia e Cola (BR Code EMV + CRC16) e envia e-mail
#         HTML/Texto via SMTP Gmail (smtp.gmail.com:587) para o cliente e cópia
#         para a loja imediatamente após a gravação do pedido no MySQL.
#
# HISTÓRICO DE ALTERAÇÕES:
# 03/12/2026: Criação inicial com suporte a envio assíncrono (threading),
#             layout Dark-Contrast compatível com clientes de e-mail e
#             geração de código Pix Copia e Cola EMV.
# ==============================================================================

import os
import re
import smtplib
import threading
import unicodedata
from decimal import Decimal
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText


def _emv_campo(campo_id: str, valor: str) -> str:
    texto = str(valor)
    return f"{campo_id}{len(texto):02d}{texto}"


def _calcular_crc16_pix(payload: str) -> str:
    crc = 0xFFFF
    for ch in payload:
        crc ^= ord(ch) << 8
        for _ in range(8):
            if (crc & 0x8000) != 0:
                crc = ((crc << 1) ^ 0x1021) & 0xFFFF
            else:
                crc = (crc << 1) & 0xFFFF
    return f"{crc:04X}"


def gerar_payload_pix_emv(
    chave: str,
    valor: float,
    txid: str,
    nome_recebedor: str = "CANTINHO DA BONECA",
    cidade_recebedor: str = "GUARUJA",
) -> str:
    gui = _emv_campo("00", "br.gov.bcb.pix")
    chave_emv = _emv_campo("01", str(chave or "cantinhodabonecacdb@gmail.com").strip())
    merchant_account = _emv_campo("26", f"{gui}{chave_emv}")

    nome_ascii = unicodedata.normalize("NFKD", nome_recebedor).encode("ascii", "ignore").decode("ascii")
    nome_limpo = re.sub(r"[^a-zA-Z0-9 ]", "", nome_ascii).upper().strip()[:25] or "CANTINHO DA BONECA"

    cidade_ascii = unicodedata.normalize("NFKD", cidade_recebedor).encode("ascii", "ignore").decode("ascii")
    cidade_limpa = re.sub(r"[^a-zA-Z0-9 ]", "", cidade_ascii).upper().strip()[:15] or "GUARUJA"

    txid_limpo = re.sub(r"[^a-zA-Z0-9]", "", str(txid or "***")).upper()[:25] or "***"
    valor_fmt = f"{Decimal(str(valor)):.2f}"
    additional_data = _emv_campo("62", _emv_campo("05", txid_limpo))

    sem_crc = "".join([
        _emv_campo("00", "01"),
        merchant_account,
        _emv_campo("52", "0000"),
        _emv_campo("53", "986"),
        _emv_campo("54", valor_fmt) if float(valor) > 0 else "",
        _emv_campo("58", "BR"),
        _emv_campo("59", nome_limpo),
        _emv_campo("60", cidade_limpa),
        additional_data,
        "6304",
    ])
    return f"{sem_crc}{_calcular_crc16_pix(sem_crc)}"


def _formatar_brl(valor) -> str:
    num = float(valor or 0)
    return f"R$ {num:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


def enviar_email_confirmacao_pedido(dados_email: dict) -> bool:
    smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com")
    smtp_port = int(os.getenv("SMTP_PORT", 587))
    smtp_user = os.getenv("SMTP_USER", "cantinhodabonecacdb@gmail.com").strip()
    smtp_password = os.getenv("SMTP_PASSWORD", "").strip()
    loja_email = os.getenv("LOJA_EMAIL_NOTIFICACAO", smtp_user).strip()

    if not smtp_user or not smtp_password:
        print(f"[EMAIL] SMTP_PASSWORD não configurado no .env. E-mail do pedido {dados_email.get('codigo_pedido')} não enviado.")
        return False

    codigo = dados_email["codigo_pedido"]
    cliente_nome = dados_email["cliente_nome"]
    cliente_email = dados_email["cliente_email"]
    forma_pagamento = dados_email["forma_pagamento"]
    valor_subtotal = dados_email["valor_subtotal"]
    valor_frete = dados_email["valor_frete"]
    valor_total = dados_email["valor_total"]
    frete_servico = dados_email["frete_servico"]
    endereco_fmt = dados_email["endereco_fmt"]
    itens = dados_email["itens"]
    chave_pix = dados_email.get("chave_pix") or "cantinhodabonecacdb@gmail.com"
    link_pagseguro = dados_email.get("link_pagseguro") or ""

    pix_copia_cola = ""
    if forma_pagamento == "PIX":
        pix_copia_cola = gerar_payload_pix_emv(
            chave=chave_pix,
            valor=valor_total,
            txid=codigo,
        )

    linhas_itens_html = []
    linhas_itens_txt = []
    for it in itens:
        var_txt = f" (Tam: {it['variacao_nome']})" if it.get("variacao_nome") else ""
        pers_txt = f" | Estampa: \"{it['personalizacao_texto']}\"" if it.get("personalizacao_texto") else ""
        sub_fmt = _formatar_brl(it["subtotal_item"])
        linhas_itens_html.append(
            f"<tr>"
            f"<td style='padding:8px 6px; border-bottom:1px solid #2A2F3D; color:#FFFFFF;'>{it['quantidade']}x {it['titulo']}{var_txt}{pers_txt}</td>"
            f"<td style='padding:8px 6px; border-bottom:1px solid #2A2F3D; color:#FBBF24; text-align:right; white-space:nowrap;'>{sub_fmt}</td>"
            f"</tr>"
        )
        linhas_itens_txt.append(f"- {it['quantidade']}x {it['titulo']}{var_txt}{pers_txt}: {sub_fmt}")

    if forma_pagamento == "PIX":
        bloco_pagamento_html = f"""
        <div style="background:#0F1115; border:1px solid #FBBF24; border-radius:10px; padding:14px; margin:16px 0;">
          <p style="margin:0 0 6px; color:#FBBF24; font-weight:700; font-size:15px;">Pagamento via Pix — {_formatar_brl(valor_total)}</p>
          <p style="margin:0 0 8px; color:#CBD5E1; font-size:13px;">Copie o código <strong>Pix Copia e Cola</strong> abaixo e cole no aplicativo do seu banco (o valor e o código do pedido já vão preenchidos):</p>
          <div style="background:#181B22; border:1px solid #2A2F3D; border-radius:6px; padding:10px; font-family:monospace; font-size:12px; color:#FFFFFF; word-break:break-all;">
            {pix_copia_cola}
          </div>
          <p style="margin:8px 0 0; color:#94A3B8; font-size:12px;">Chave Pix (E-mail): <strong style="color:#FFFFFF;">{chave_pix}</strong></p>
        </div>
        """
        bloco_pagamento_txt = (
            f"\nPAGAMENTO VIA PIX ({_formatar_brl(valor_total)}):\n"
            f"Chave Pix (E-mail): {chave_pix}\n"
            f"Pix Copia e Cola:\n{pix_copia_cola}\n"
        )
    else:
        link_html = (
            f"<p style='margin:8px 0 0;'><a href='{link_pagseguro}' style='display:inline-block; background:#FBBF24; color:#0F1115; font-weight:700; padding:10px 16px; border-radius:8px; text-decoration:none;'>Abrir Pagamento PagSeguro</a></p>"
            if link_pagseguro
            else "<p style='margin:6px 0 0; color:#CBD5E1; font-size:13px;'>Em instantes enviaremos o link de pagamento PagSeguro para este e-mail e para o seu WhatsApp.</p>"
        )
        bloco_pagamento_html = f"""
        <div style="background:#0F1115; border:1px solid #FBBF24; border-radius:10px; padding:14px; margin:16px 0;">
          <p style="margin:0 0 6px; color:#FBBF24; font-weight:700; font-size:15px;">Pagamento via PagSeguro — {_formatar_brl(valor_total)}</p>
          {link_html}
        </div>
        """
        bloco_pagamento_txt = (
            f"\nPAGAMENTO VIA PAGSEGURO ({_formatar_brl(valor_total)}):\n"
            + (f"Link: {link_pagseguro}\n" if link_pagseguro else "Enviaremos o link de pagamento PagSeguro em instantes.\n")
        )

    corpo_html = f"""
    <!DOCTYPE html>
    <html lang="pt-BR">
    <body style="margin:0; padding:20px; background:#0F1115; font-family:Arial, Helvetica, sans-serif; color:#FFFFFF;">
      <div style="max-width:600px; margin:0 auto; background:#181B22; border:1px solid #2A2F3D; border-radius:14px; padding:22px;">
        <p style="margin:0; color:#FBBF24; font-size:12px; font-weight:700; text-transform:uppercase;">Cantinho da Boneca</p>
        <h1 style="margin:4px 0 12px; font-size:20px; color:#FFFFFF;">Pedido {codigo} Confirmado!</h1>
        <p style="margin:0 0 14px; color:#CBD5E1; font-size:14px; line-height:1.5;">
          Olá, <strong>{cliente_nome}</strong>! Recebemos o seu pedido em <strong>cantinhodaboneca.com.br</strong>. Confira abaixo o resumo da sua compra:
        </p>

        {bloco_pagamento_html}

        <h3 style="margin:16px 0 8px; font-size:14px; color:#FBBF24; border-bottom:1px solid #2A2F3D; padding-bottom:4px;">Itens do Pedido</h3>
        <table style="width:100%; border-collapse:collapse; font-size:13px;">
          {''.join(linhas_itens_html)}
          <tr>
            <td style="padding:8px 6px; color:#94A3B8;">Subtotal</td>
            <td style="padding:8px 6px; color:#FFFFFF; text-align:right;">{_formatar_brl(valor_subtotal)}</td>
          </tr>
          <tr>
            <td style="padding:6px; color:#94A3B8;">Frete ({frete_servico})</td>
            <td style="padding:6px; color:#FFFFFF; text-align:right;">{_formatar_brl(valor_frete)}</td>
          </tr>
          <tr>
            <td style="padding:10px 6px 4px; color:#FFFFFF; font-weight:700; font-size:15px;">Total</td>
            <td style="padding:10px 6px 4px; color:#FBBF24; font-weight:700; font-size:15px; text-align:right;">{_formatar_brl(valor_total)}</td>
          </tr>
        </table>

        <h3 style="margin:16px 0 6px; font-size:14px; color:#FBBF24; border-bottom:1px solid #2A2F3D; padding-bottom:4px;">Endereço de Entrega</h3>
        <p style="margin:0 0 14px; color:#CBD5E1; font-size:13px; line-height:1.5;">{endereco_fmt}</p>

        <p style="margin:14px 0 0; color:#94A3B8; font-size:12px;">
          Você pode acompanhar o status e o código de rastreio a qualquer momento na opção <strong>Meus Pedidos</strong> em nosso site.
        </p>
      </div>
    </body>
    </html>
    """

    corpo_txt = (
        f"Cantinho da Boneca — Pedido {codigo}\n\n"
        f"Olá, {cliente_nome}! Recebemos o seu pedido.\n"
        f"{bloco_pagamento_txt}\n"
        f"ITENS DO PEDIDO:\n"
        + "\n".join(linhas_itens_txt)
        + f"\n\nSubtotal: {_formatar_brl(valor_subtotal)}\n"
        + f"Frete ({frete_servico}): {_formatar_brl(valor_frete)}\n"
        + f"Total: {_formatar_brl(valor_total)}\n\n"
        + f"ENDEREÇO DE ENTREGA:\n{endereco_fmt}\n"
    )

    msg = MIMEMultipart("alternative")
    msg["Subject"] = f"Cantinho da Boneca — Pedido {codigo} recebido"
    msg["From"] = f"Cantinho da Boneca <{smtp_user}>"
    msg["To"] = cliente_email
    if loja_email and loja_email.lower() != cliente_email.lower():
        msg["Bcc"] = loja_email

    msg.attach(MIMEText(corpo_txt, "plain", "utf-8"))
    msg.attach(MIMEText(corpo_html, "html", "utf-8"))

    try:
        with smtplib.SMTP(smtp_host, smtp_port, timeout=15) as server:
            server.ehlo()
            server.starttls()
            server.ehlo()
            server.login(smtp_user, smtp_password)
            destinatarios = [cliente_email]
            if loja_email and loja_email.lower() != cliente_email.lower():
                destinatarios.append(loja_email)
            server.sendmail(smtp_user, destinatarios, msg.as_string())
        print(f"[EMAIL] Confirmação do pedido {codigo} enviada para {cliente_email}.")
        return True
    except Exception as exc:
        print(f"[EMAIL] Falha ao enviar e-mail do pedido {codigo}: {exc}")
        return False


def disparar_email_confirmacao_pedido_async(dados_email: dict) -> None:
    """Executa o envio SMTP em thread separada para não atrasar a resposta do checkout."""
    t = threading.Thread(
        target=enviar_email_confirmacao_pedido,
        args=(dados_email,),
        daemon=True,
    )
    t.start()
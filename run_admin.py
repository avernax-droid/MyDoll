# ==============================================================================
# PROJETO: MyDoll
# MÓDULO: run_admin.py
# DATA DE CRIAÇÃO: 30/11/26
# TÍTULO: Inicializador do Painel Administrativo Local
# FUNÇÃO: Carrega as variáveis de ambiente (.env) e inicia o servidor Flask
#         local para gerenciamento do catálogo unificado do MyDoll.
#
# HISTÓRICO DE ALTERAÇÕES:
# 30/11/26: Criação inicial e inclusão do cabeçalho padrão de documentação.
# ==============================================================================

import os
from dotenv import load_dotenv
from app.admin import create_app

load_dotenv()

app = create_app()

if __name__ == "__main__":
    port = int(os.getenv("ADMIN_PORT", 5000))
    print(f"Painel MyDoll Admin rodando em: http://127.0.0.1:{port}")
    app.run(host="127.0.0.1", port=port, debug=True)

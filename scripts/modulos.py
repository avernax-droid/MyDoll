# ==============================================================================
# PROJETO: Cantinho da Boneca (MyDoll)
# MÓDULO: modulos.py
# DATA DE CRIAÇÃO: 10/12/26
# TÍTULO: Gerador de Catálogo de Módulos do Projeto (Python, HTML, JS, CSS e SQL)
# FUNÇÃO: Varre recursivamente todas as pastas do projeto em ordem alfabética,
#         extraindo caminho relativo, título/identificador e função/descrição
#         dos cabeçalhos padronizados em arquivos .py, .html (Jinja2 e HTML
#         estático), .js, .css e .sql, gerando saída tabulada para terminal
#         ou redirecionamento (ex.: python3 modulos.py > modulos.txt).
#
# HISTÓRICO DE ALTERAÇÕES:
# 10/12/26: Ampliação da varredura para suportar arquivos .py, .html (Jinja2
#           e comentários <!-- -->), .js, .css e .sql, unificação do extrator
#           de cabeçalhos (TÍTULO/ARQUIVO e FUNÇÃO/DESCRIÇÃO), ordenação
#           alfabética e suporte a subcaminhos em PASTAS_IGNORADAS.
# ==============================================================================

import re
from pathlib import Path

EXTENSOES_SUPORTADAS = {'.py', '.html', '.js', '.css', '.sql'}

PASTAS_IGNORADAS = {
    'venv',
    '.venv',
    '__pycache__',
    '.git',
    '.idea',
    '.vscode',
    'node_modules',
    'app/static/assets',
    'site/assets',
    'static/images',
    'static/uploads',
}


def deve_ignorar(caminho: Path) -> bool:
    """Verifica se o arquivo está dentro de alguma pasta ou subcaminho ignorado."""
    partes = caminho.parts
    caminho_posix = caminho.as_posix()

    for ignorada in PASTAS_IGNORADAS:
        ignorada_limpa = ignorada.strip('/')
        if '/' in ignorada_limpa:
            if (
                caminho_posix == ignorada_limpa
                or caminho_posix.startswith(ignorada_limpa + '/')
                or ('/' + ignorada_limpa + '/') in ('/' + caminho_posix)
            ):
                return True
        else:
            if ignorada_limpa in partes:
                return True
    return False


def extrair_cabecalho(conteudo: str):
    """
    Extrai (titulo_ou_modulo, funcao_ou_descricao) de cabeçalhos delimitados
    por linhas de '=' em comentários Python (#), Jinja2 ({# #}), HTML (<!-- -->),
    JS/CSS (/* */) ou SQL (--).
    """
    bloco_match = re.search(r'={10,}\s*\n(.*?)\n[^\n]*={10,}', conteudo, re.DOTALL)
    if not bloco_match:
        return None

    linhas_limpas = []
    for linha in bloco_match.group(1).splitlines():
        limpa = re.sub(r'^\s*(?:#|--|\*)\s?', '', linha).rstrip()
        linhas_limpas.append(limpa)

    texto_bloco = '\n'.join(linhas_limpas)

    titulo_match = re.search(r'(?:^|\n)\s*T[ÍI]TULO:\s*(.+)', texto_bloco, re.IGNORECASE)
    arquivo_match = re.search(r'(?:^|\n)\s*(?:ARQUIVO|M[ÓO]DULO):\s*(.+)', texto_bloco, re.IGNORECASE)

    titulo = ''
    if titulo_match:
        titulo = titulo_match.group(1).strip()
    elif arquivo_match:
        titulo = arquivo_match.group(1).strip()

    funcao_match = re.search(
        r'(?:^|\n)\s*(?:FUN[ÇC][ÃA]O|DESCRI[ÇC][ÃA]O):\s*(.+?)(?=\n\s*(?:HIST[ÓO]RICO|AUTOR|DATA|PROJETO|M[ÓO]DULO|ARQUIVO|T[ÍI]TULO|$)|\Z)',
        texto_bloco,
        re.DOTALL | re.IGNORECASE,
    )

    funcao = ''
    if funcao_match:
        funcao = re.sub(r'\s+', ' ', funcao_match.group(1)).strip()

    if titulo or funcao:
        return titulo or '(Sem título)', funcao or '(Sem descrição)'

    return None


def main():
    print(f"{'ARQUIVO':<42} | {'TÍTULO':<48} | FUNÇÃO")
    print('-' * 165)

    total = 0
    for arquivo in sorted(Path('.').rglob('*')):
        if not arquivo.is_file():
            continue

        if deve_ignorar(arquivo):
            continue

        if arquivo.suffix.lower() not in EXTENSOES_SUPORTADAS:
            continue

        try:
            conteudo = arquivo.read_text(encoding='utf-8')
            dados = extrair_cabecalho(conteudo)

            if dados:
                titulo, funcao = dados
                caminho_relativo = arquivo.as_posix()
                print(f"{caminho_relativo:<42} | {titulo:<48} | {funcao}")
                total += 1
        except Exception:
            pass

    print('-' * 165)
    print(f"Total de módulos catalogados: {total}")


if __name__ == '__main__':
    main()
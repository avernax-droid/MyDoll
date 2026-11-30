-----------------------------------------------------------------------------------------------------------------
OBJETIVO DESTE ARQUIVO:
- Manter a memória do projeto para ser utilizada principalmente pela IA.
- Sempre que o desenvolvedor iniciar um novo chat com a IA, este arquivo será anexado para conhecimento da IA.
------------------------------------------------------------------------------------------------------------------

NUNCA ALTERAR, EXCLUIR, MELHORAR OU MODIFICAR QUALQUER PARTE DO CÓDIGO, ESTRUTURA OU ARQUIVOS QUE NÃO SEJA O FOCO DIRETO E ESTRITO DA 
ALTERAÇÃO OU PROBLEMA SOLICITADO, SEM AUTORIZAÇÃO EXPRESSA.

Regra: Nunca gerar codigo sem antes descrever o motivo e ser autorizado.

lingua oficial: portugues do Brasil.
Sempre inserir/atualizar registros na base de dados os campos como: CEP, CPF... sem mascara de edção.

2. AMBIENTE E TECNOLOGIAS
- Linguagem/Framework: Python com Flask.
- Bibliotecas Core: mysql-connector-python, user-agents (detecção mobile), dotenv.
- Banco de Dados: MySQL (Banco: mygames_dev).
- Infraestrutura: Ngrok (para túnel de testes web/mobile).
- Ambiente de Desenvolvimento: Host em Windows 11 utilizando VS Code (Tema Dark Mode) com terminal integrado em Linux - Ubuntu.
- Metodologia: "Design First" (As interfaces visuais, regras de UX e estruturas de banco são definidas antes da codificação).

- Sempre atualize o cabeçalho de documentação dos módulos (Data de Criação, Título, Função e Histórico de Alterações) ao fornecer um código 
  atualizado.
- Siga a metodologia "Design First": planeje a UX/UI e a estrutura antes de codar a lógica profunda.
- Mantenha a UX fluida: evite quebras de layout, adote feedback visual (spinners/loaders) e previna toques/cliques acidentais em dispositivos 
  móveis.

Todos os módulos criados ou atualizados devem conter obrigatoriamente o seguinte cabeçalho no topo do arquivo:[cite: 2]

```
# ==============================================================================
# PROJETO: <nome do projeto>
# MÓDULO: <nome do modulo>
# DATA DE CRIAÇÃO: <DD/MM/AA>
# TÍTULO: <titulo do modulo>
# FUNÇÃO: <detalhar a função do modudo> 
#
# HISTÓRICO DE ALTERAÇÕES:
# <DD/MM/AA: Descrição correção/implentação... da>
# ==============================================================================
```


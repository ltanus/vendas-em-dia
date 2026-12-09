# Obras do Brasil (Cadastro Nacional de Obras, Receita Federal)

`cno.mjs` lê o arquivo público da Receita e guarda na tabela `obras_publicas` só obra de empresa (CNPJ),
ativa, com 500 m² ou mais, iniciada nos últimos 4 anos. Obra de pessoa física nunca é guardada.

## Para rodar sozinho, toda segunda e quinta (GitHub Actions)

1. No Supabase: Project Settings > API Keys > copie a chave **service_role** (secreta).
2. No GitHub, no repositório `vendas-em-dia`: Settings > Secrets and variables > Actions > New repository secret.
   Nome: `SUPABASE_SERVICE_KEY`. Valor: a chave copiada.
3. No GitHub: Add file > Create new file. Nome: `.github/workflows/obras-cno.yml`.
   Cole o conteúdo de `obras/obras-cno.yml` e salve (Commit changes).
4. Aba Actions > "Obras do Brasil (CNO da Receita Federal)" > Run workflow, para a primeira carga.

A chave fica só no GitHub e no Supabase. Não mande a chave por mensagem para ninguém.

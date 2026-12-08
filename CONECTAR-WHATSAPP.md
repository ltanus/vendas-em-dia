# Conectar o número de WhatsApp à Babá

Tudo o mais já está no ar. Enquanto estes passos não forem feitos, a Babá funciona em modo ensaio: ela processa mensagens simuladas e registra as respostas na tabela `wa_mensagens`, mas não envia nada pelo WhatsApp.

## O que você precisa ter

- Um número que **não esteja em uso** no WhatsApp comum (ou que esteja no WhatsApp Business, para usar o modo Coexistence).
- Uma conta no **Meta Business** (business.facebook.com).

## Passo a passo

1. **Criar o app na Meta.** Em developers.facebook.com, crie um app do tipo Business e adicione o produto WhatsApp.
2. **Adicionar o número.** Em WhatsApp > Configuração da API, cadastre o número e confirme o código por SMS ou ligação. Defina o nome de exibição como "Babá de Vendedor".
3. **Gerar um token permanente.** Em Configurações do negócio > Usuários do sistema, crie um usuário do sistema, dê acesso ao app e à conta do WhatsApp e gere um token com as permissões `whatsapp_business_messaging` e `whatsapp_business_management`.
4. **Guardar os segredos no Supabase.** Em Edge Functions > Secrets do projeto `vendas-em-dia`, crie:

   | Nome | Valor |
   | --- | --- |
   | `WHATSAPP_TOKEN` | o token do passo 3 |
   | `WHATSAPP_PHONE_ID` | o "Identificador do número de telefone" (não é o número) |
   | `WHATSAPP_APP_SECRET` | a "Chave secreta do app", em Configurações do app > Básico |
   | `WHATSAPP_VERIFY_TOKEN` | uma frase qualquer inventada por você |
   | `ANTHROPIC_API_KEY` | liga a leitura de foto de placa, o entendimento das anotações e a busca de dados na internet |
   | `OPENAI_API_KEY` | liga a transcrição dos áudios |

5. **Apontar o webhook.** Em WhatsApp > Configuração, informe:
   - URL de retorno: `https://ymebehrhzturygisrdvl.supabase.co/functions/v1/baba`
   - Token de verificação: a mesma frase de `WHATSAPP_VERIFY_TOKEN`
   - Assine o campo **messages**.
6. **Criar o modelo da manhã.** No Gerenciador do WhatsApp > Modelos de mensagem:
   - Nome: `resumo_do_dia` · Categoria: Utilidade · Idioma: Português (BR)
   - Corpo: `Bom dia, {{1}}! Hoje você tem {{2}}. Podemos começar? Vou te mandar tarefa por tarefa, e você vai me falando: feito, cancele essa tarefa ou farei outro dia.`
   - Exemplos: `Gabriel` e `12 tarefas: 5 mensagens, 4 ligações e 3 propostas (2 atrasadas)`
   - Botão de resposta rápida: `Podemos começar`
7. **Testar.** Mande "oi" para o número. A Babá deve responder pedindo o seu nome.

## Vendedor que já tem conta no painel

Antes de mandar a primeira mensagem, ele entra no painel, toca no próprio nome e preenche "Seu WhatsApp". Assim a Babá reconhece o número e usa os clientes que ele já tem, em vez de abrir um cadastro novo.

## Sem as chaves de IA

A Babá continua funcionando, mas de forma mais simples:

- Áudio e foto ficam guardados no cliente, e ela pergunta o nome dele por texto.
- Anotações em texto são entendidas por regras fixas, que acertam frases diretas.
- Não há busca de dados na internet.

## O que a Babá não faz

- Não envia mensagem para o cliente final: ela diz ao vendedor o que fazer, e ele envia do próprio número.

# Conectar a Babá ao WhatsApp

A Babá funciona por dois caminhos. **Estamos começando pela Z-API.** A API oficial da Meta continua pronta mais abaixo, para quando o produto abrir para mais vendedores.

## Caminho 1: Z-API (em uso)

1. No painel da Z-API, crie uma instância e conecte o número lendo o QR code. Use um chip só da Babá.
2. Em **Segurança**, gere o *Token de segurança da conta* (Client-Token) e ative.
3. No Supabase, em **Edge Functions > Secrets**, crie:

   | Nome | Valor |
   |---|---|
   | `ZAPI_INSTANCE` | o ID da instância |
   | `ZAPI_TOKEN` | o token da instância |
   | `ZAPI_CLIENT_TOKEN` | o token de segurança da conta |
   | `ZAPI_WEBHOOK_SEGREDO` | uma senha longa inventada por você (só letras e números) |
   | `ANTHROPIC_API_KEY` | liga a leitura de foto de placa, o entendimento das anotações e a busca de dados na internet |
   | `OPENAI_API_KEY` | liga a transcrição dos áudios |

4. Na instância da Z-API, em **Webhooks > Ao receber**, coloque (trocando `SEGREDO` pelo valor de `ZAPI_WEBHOOK_SEGREDO`):

   `https://ymebehrhzturygisrdvl.supabase.co/functions/v1/baba?k=SEGREDO`

   Deixe desligada a opção de notificar mensagens enviadas por mim.
5. Mande "oi" para o número, de outro celular. A Babá responde e começa o cadastro.

Quem já tem conta no painel (o Gabriel) precisa antes preencher **Seu WhatsApp** em Conta, para a Babá reconhecer o número.

### Cuidados para o número não ser bloqueado

- A Babá só fala com quem escreveu para ela primeiro (o cadastro começa pelo vendedor).
- Ela não usa botões e simula digitação antes de responder.
- No fim do dia (18h) ela pergunta a que horas chamar amanhã. O vendedor responde e ela não fala mais nada: a última mensagem do dia fica sendo dele.
- Não use esse número para disparos nem para falar com clientes finais.
- Se o celular desconectar, a Babá para até alguém ler o QR code de novo.

## Caminho 2: API oficial da Meta (para depois)

Com `ZAPI_INSTANCE` preenchido, a Babá usa a Z-API. Para migrar, apague os segredos `ZAPI_*` e siga os passos abaixo.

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

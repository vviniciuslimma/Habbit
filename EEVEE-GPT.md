# Ativação da conversa com GPT

O modo gratuito continua funcionando para entradas, gastos e consultas locais. A função `habbit-eevee` já foi publicada no Supabase, mas fica desativada até a configuração abaixo. Nenhuma chave OpenAI deve entrar no código público, no navegador ou no chat.

## 1. Crédito da API

A API da OpenAI é cobrada separadamente do ChatGPT. Confira a disponibilidade de créditos na sua conta em https://platform.openai.com/settings/organization/billing/overview . O pré-pago tem compra mínima de US$5. Desligue a recarga automática. O valor em reais inclui câmbio e possíveis encargos; comprar créditos não significa consumir tudo no mês.

Crie uma chave restrita ao projeto do Habbit em https://platform.openai.com/api-keys . Ela só precisa acessar a API Responses. Não compartilhe a chave no chat ou no GitHub.

## 2. Guardar a chave no servidor

Abra https://supabase.com/dashboard/project/lpjkznammgscespgizud/functions/secrets e adicione:

- `OPENAI_API_KEY`: chave do projeto OpenAI.
- `EEVEE_ALLOWED_EMAILS`: seu e-mail de login do Habbit. Para outras contas autorizadas, separe os e-mails por vírgulas. Todas compartilham o mesmo orçamento.

A função continua indisponível para contas fora dessa lista. As chaves do Supabase necessárias à autenticação e ao banco são fornecidas pelo ambiente da função.

## 3. Usar

No Habbit, abra Eevee → Inteligência e conversa → Verificar ativação do GPT. Depois marque Conversar com GPT. A opção pode ser desligada a qualquer momento para voltar ao modo gratuito.

O GPT interpreta relatos, entende referências às últimas mensagens e conversa sobre assuntos gerais. Entradas e saídas ainda passam pela ficha de revisão e confirmação; o modelo não grava no banco. Consultas financeiras usam os cálculos do aplicativo. O diário não é enviado. São enviados a pergunta, até seis mensagens anteriores e um resumo limitado da rotina/fichas.

## Orçamento

Modelo fixo: `gpt-6-luna`, texto, sem ferramentas pagas, `store:false`, raciocínio `none` e saída de até 900 tokens. O corpo completo de cada requisição é limitado a 28 KB. Pelas tarifas verificadas em 16/12/2026 (US$0,10/1M tokens de entrada; US$0,50/1M de saída), cada chamada tem reserva conservadora de US$0,005. Máximo global de 400 reservas por mês, equivalente a US$2 reservados, e intervalo mínimo de três segundos. A reserva não é uma fatura: chamadas que falham também ocupam reserva. Não há devolução automática, para evitar exceder o limite em timeouts.

O orçamento vale somente para esta função e este modelo de texto. Não cobre uso da mesma chave em outros sistemas, áudio neural externo, impostos ou mudanças nas tarifas. Use chave/projeto exclusivos. A API/billing da OpenAI continua sendo a fonte do consumo efetivo. Atualize a reserva antes de mudar modelo ou preços. O limite bloqueia novas chamadas e mantém o modo gratuito disponível.

## Voz natural

Conversa inteligente e voz são integrações diferentes. O GPT de texto não muda o mecanismo de voz do navegador. A versão publicada permite escolher as vozes disponíveis e ajustar velocidade.

Para mudar o timbre de forma consistente entre computador e celular, o próximo passo é integrar um provedor de voz neural com autenticação no servidor. Azure Speech tem vozes pt-BR, como Francisca e Antonio; quotas e disponibilidade devem ser verificadas antes da ativação. OpenAI também oferece áudio por API, cobrado à parte. Não há áudio pago ou serviço externo de voz ativado neste projeto.

Instalar vozes naturais do Narrador do Windows pode melhorar o Narrador, mas não garante que elas apareçam em `speechSynthesis.getVoices()` no navegador. Não confundir a função Ler em voz alta do Edge com as vozes expostas ao site.

## Treinos

O Habbit já possui fichas e histórico. Ainda não existe associação da ficha ao dia nem distância de corrida planejada por dia. A Eevee informa essa limitação e não inventa metas com base no histórico. É possível consultar os exercícios de uma ficha pelo nome. O planejamento por dia precisa ser adicionado para consultas como “qual ficha faço hoje?” e “quantos km estão planejados?”.

Fontes:
- https://developers.openai.com/api/docs/models/gpt-6-luna
- https://help.openai.com/en/articles/8264644-setting-up-and-managing-prepaid-api-billing
- https://supabase.com/docs/guides/functions/secrets
- https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support?tabs=tts

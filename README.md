# Habbit
Aplicativo pessoal em português para hábitos, agenda, treinos, finanças, cronômetro e desafios.

## Metas 2027

Na versão com login próprio do GitHub Pages, `Metas 2027` reúne objetivos por quantidade/valor ou por etapas. `Minhas metas` é privada; `Nossas metas` conecta duas contas por convite de uso único válido por sete dias. O vínculo de tarefas não concede acesso às metas. Cada participante pode criar, editar, concluir e reabrir metas compartilhadas, com autor, horário e mudanças registrados pelo servidor.

As metas anuais ficam nas tabelas `habbit.annual_goals` e `habbit.goal_history`, separadas do documento pessoal. A RPC autenticada `public.habbit_goals` valida cada acesso. Revisões impedem sobrescrever uma edição concorrente; uma identificação estável por formulário evita duplicar metas quando a resposta de criação se perde. As abas consultam atualizações a cada 15 segundos enquanto abertas e ao retornar à janela. É necessário estar conectado para salvar; uma falha mantém o formulário para revisão/tentativa.

Antes de publicar esta versão, aplicar `supabase/migrations/20261230120000_habbit_annual_goals.sql` no projeto Treinago e gerar `docs/` com `node scripts/build-pages.mjs`. Os desafios anteriores permanecem em `Hábitos e desafios de leitura`, sem conversão ou exclusão. A hospedagem Worker anterior oferece um link para o login do GitHub Pages para acessar o recurso de contas compartilhadas.

### Metas pessoais vinculadas a treinos

A migração `20270101082427_habbit_workout_progress.sql` permite associar explicitamente uma meta pessoal numérica por atividade e ano. Os campos privados `workout_habit` (`0` para musculação, `1` para corrida) e `workout_months` (12 contagens em ordem) ficam fora do formulário e da gravação manual. O vínculo independe do título da meta. A migração não vincula contas por nome ou dados pessoais.

Um salvamento autenticado com alteração das sessões recalcula os meses a partir da data do treino e dos identificadores das sessões. A atualização da meta e do histórico acontece na mesma transação do documento. O total anual para ao atingir a meta e os meses preservam as sessões excedentes. Marcar o hábito, iniciar o cronômetro ou criar a ficha não cria uma sessão. Os totais locais são provisórios até a sincronização. O teste `scripts/test-workout-goals.sql` usa contas temporárias e termina com `rollback`.

O backup JSON existente continua cobrindo o documento pessoal (hábitos, diário, finanças e demais registros anteriores); não inclui as novas tabelas de metas ou seu histórico. Essa fronteira deve ser considerada em futuras melhorias de exportação.

Validação: executar a migração e `scripts/test-annual-goals.sql` juntos dentro de `BEGIN`/`ROLLBACK`, em ambiente autorizado; o teste cria apenas contas temporárias e não deve ser executado sem rollback. Para a interface, instalar Playwright no ambiente de desenvolvimento e executar `node scripts/test-annual-goals-ui.cjs`. `CHROMIUM_PATH` permite selecionar um navegador instalado; `HABBIT_UI_ROOT=docs` testa os arquivos gerados para Pages. O teste de UI simula apenas o transporte; a autorização, a auditoria, os convites e os conflitos são verificados no PostgreSQL real pelo teste SQL.

## Executar
A interface usa HTML, CSS e JavaScript sem dependências. Para produção, execute `node scripts/build.mjs` para gerar o Worker em `dist/server/index.js`, que serve os arquivos e a API autenticada. Servir apenas `dist` permite visualizar a interface, mas não oferece sincronização.

## Dados
Os registros são sincronizados com Supabase pelo backend autenticado. O localStorage (`habbit-v1`) mantém uma cópia e alterações pendentes. Exportação e importação JSON pela barra lateral.

## Regras
- Semana de segunda a domingo; planos versionados por semana.
- Musculação seg/qua/sex; corrida ter/qui/sex/dom.
- Leitura, estudo e programação com meta flexível de cinco dias.
- Mínimo diário configurável; sessões do mesmo dia se somam.
- Diário representa escrita no caderno; aceita marcação simples.
- Conclusões contam dias únicos na frequência semanal.
- Laranja claro: previsto; verde claro: concluído; cinza claro: não realizado; sem preenchimento: não previsto.
- Treinos e corridas entram no gráfico como Treinos. Pace em min/km.
- Contas aparecem na agenda. Confirmar pagamento/recebimento atualiza o registro original, sem duplicação.
- Cronômetro baseado em timestamp, preservado entre navegações e recargas. Sessões encerradas são atribuídas à data do encerramento; sessões que cruzam meia-noite não são divididas automaticamente nesta versão.
- Desafio semanal: leitura >= redes sociais * (1 + porcentagem/100); uso de redes sociais informado manualmente.

## Validação
Sintaxe JavaScript; teste das regras de mínimo diário, soma de sessões, frequência por dias distintos, cálculo de pace e preservação de planos futuros; conferência no navegador de conclusão, registro de tempo, gráfico, ficha de treino e integração de vencimentos à agenda.

## Sincronização com Supabase
O projeto Supabase original Treinago hospeda um schema `habbit` independente, sem alterar as tabelas antigas. O Worker do site recebe a identidade autenticada pelo ChatGPT e chama a Edge Function `habbit-sync`. A função valida uma credencial de servidor e executa RPCs com permissão restrita ao backend. O navegador não recebe chaves privilegiadas do Supabase.

A tabela guarda um documento JSON por identidade, com revisão incremental. Escritas usam comparação de revisão; duas versões concorrentes exigem conciliação explícita. Registros locais pendentes são preservados enquanto o banco está indisponível. O primeiro acesso importa automaticamente o armazenamento local quando ainda não existe documento remoto. O cronômetro em andamento fica no aparelho; sessões encerradas são sincronizadas.

### Build e testes
```sh
node --check dist/app.js
node --check dist/sync.js
node scripts/test-server.mjs
node scripts/test-sync.mjs
node scripts/build.mjs
```

Variáveis privadas da hospedagem: `HABBIT_SYNC_SECRET`, `HABBIT_SYNC_URL`. Nunca colocar o valor do segredo em Git. O hash de verificação é público na Edge Function; para rotacionar, atualizar o segredo na hospedagem e o hash na função.

O plano Supabase Free pode pausar após inatividade. Não há contratação de plano pago. Backups JSON continuam disponíveis. Ao mover a hospedagem para outro domínio, exporte e importe o backup de registros ainda locais. O backend depende dos cabeçalhos de identidade autenticados da hospedagem Sites; não se deve hospedá-lo em um servidor que aceite esses cabeçalhos diretamente de visitantes sem validação.

## GitHub Pages com login próprio
Execute `node scripts/build-pages.mjs` e publique a pasta `docs/` da branch `main` em Settings → Pages. Essa versão usa Supabase Auth com e-mail/senha, sem login do ChatGPT. A tela oferece Entrar e Criar conta. O primeiro login cria um documento próprio por uma RPC SECURITY INVOKER, com INSERT restrito por RLS ao auth.uid(). Contas antigas preservam seu vínculo existente. A propriedade nunca é decidida por metadados editáveis.

A migração `002_habbit_account_login.sql` adiciona as funções e políticas de acesso. O vínculo privado aponta para o mesmo documento do site original, sem copiar o histórico. O SDK supabase-js está fixado em 2.119.2 e é carregado de jsDelivr. A chave `sb_publishable_...` é pública por definição e não concede acesso sem autenticação e autorização.

Para entrar, use a senha da conta Supabase já existente. A senha nunca faz parte do código ou do repositório. Para redefini-la, utilize o fluxo seguro da conta; não envie senhas pelo chat. O cadastro usa a configuração de e-mail/senha já habilitada no projeto. O isolamento do Habbit é aplicado no banco, e o cache local e o cronômetro são separados por ID de usuário. Não se importa cache genérico de outra conta.

## Cadastro e isolamento de contas
A migração `20261124215104_habbit_self_service_accounts.sql` permite que cada usuário autenticado inicialize apenas o próprio documento e vínculo. A inicialização é idempotente e protegida contra concorrência. As contas existentes e seus históricos são preservados. O perfil usa o nome apenas para exibição; autorização depende de `auth.uid()` e RLS.

Validação: `node scripts/test-auth-accounts.mjs` testa cadastro e isolamento do cache com autenticação simulada. `scripts/test-account-isolation.sql` testa duas contas no banco dentro de uma transação que termina em ROLLBACK, incluindo inicialização, leitura, tentativa de alteração cruzada e controle de revisão. Nenhuma conta de teste é mantida.

## Tarefas compartilhadas
A aba Tarefas usa tabelas separadas do diário privado. Quem recebe gera um código de convite de uso único, válido por sete dias; quem envia cadastra sua conta e aceita o código. O vínculo não concede acesso a hábitos, finanças, treinos ou agenda pessoal. Apenas o destinatário conclui ou reabre tarefas; o remetente acompanha o status enquanto o vínculo estiver ativo. O destinatário pode encerrar o vínculo, bloqueando novos envios e o acompanhamento pelo remetente, sem apagar o histórico recebido.

Os códigos são gerados criptograficamente e guardados apenas como SHA-256. O único helper SECURITY DEFINER fica no schema privado, valida a identidade autenticada, o código, a validade e o uso único; não aceita um destinatário arbitrário. As demais operações usam SECURITY INVOKER, RLS e privilégios restritos por coluna.

A lista atualiza ao abrir a aba, ao voltar à janela e a cada 30 segundos com a aba visível. `scripts/test-shared-tasks.sql` valida envio autorizado, conclusão, uso único, bloqueio de terceiros, isolamento do diário e revogação dentro de transação com ROLLBACK.

## Hábitos personalizados
Todas as contas podem criar hábitos pelos botões Novo hábito na tela inicial e no topo de Meus hábitos. O formulário permite nome, ícone, dias fixos ou meta semanal flexível e mínimo diário em minutos. Zero minutos permite marcação simples. A criação vale a partir de hoje, preserva planos antigos e inclui o hábito em planejamentos futuros existentes. Dados permanecem no documento e cache privados da conta autenticada. `node scripts/test-personal-habits.mjs` valida essas regras.

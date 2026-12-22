# Habbit — revisão de interface, 22/12/2026

Base: main, commit 7236341e19ab8b2893dd18dc5f729f1ec34b2005. Revisão implementada e aprovada pelo usuário para publicação, sem alterações no Supabase.

## Resultado

Identidade roxa com grafite violeta, tipografia DM Sans local e ícones SVG semânticos. Resumo diário aberto; hábitos e foco na primeira área de trabalho; revisão semanal com gráfico de sete dias. Layout padrão dá prioridade à semana; layouts personalizados e visibilidade existentes continuam respeitados.

Telas revisadas: Hoje, hábitos, agenda, tarefas, treinos, financeiro, desafios, resumo mensal, sono e humor, check-in, diário, Eevee e acesso/cadastro. Componentes comuns compartilham tipografia, espaçamento, campos, ações, estados e foco. Eevee usa divulgação progressiva das explicações e sugestões adicionais. O calendário usa botões nativos, acionáveis por Enter e Espaço. Importação e densidade continuam disponíveis.

## Verificação

13 suítes Node passaram: personal-habits, wellbeing, checkin, diary, eevee, eevee-expenses, eevee-conversation, eevee-gpt, design, timer-duration, interface-review, auth-accounts e sync. Incluem isolamento entre contas, histórico, desfazer, temporizadores independentes, limites de duração, cálculos financeiros, rascunhos e ditado simulado. Verificação sintática dos scripts alterados e geração de docs/ concluídas.

Navegador Chromium: renderização das 12 telas internas, login/cadastro, temas claro/escuro e larguras de 320, 390, 768, 1024 e aproximadamente 1360 px. As larguras menores foram verificadas em iframes com a aplicação real. Inspeção visual e medidas de caixas complementaram os testes de lógica. Problemas encontrados e corrigidos: fonte residual nos valores financeiros, moeda quebrada em 320 px, textos pequenos nos hábitos, títulos comprimidos pelos controles de mês, calendário excessivamente alto e botão Adicionar sem contraste no tema claro.

Fluxos exercitados com dados fictícios: criação de hábito com nome de 57 caracteres; relógios simultâneos, pausa e recarga; temporizador de cinco horas; abertura de dia da agenda por Espaço, Escape e retorno ao controle; formulário estreito; menu móvel com foco na página atual e retorno ao botão ao fechar. A prévia não carrega cliente Supabase nem sincronização real. Login e tarefas compartilhadas usam adaptadores locais.

Contrastes dos tokens, calculados por luminância relativa:

| Tema | Texto / superfície | Secundário / superfície | Texto da ação principal |
| --- | ---: | ---: | ---: |
| Claro | 13,82:1 | 4,99:1 | 6,27:1 |
| Escuro | 12,09:1 | 7,11:1 | 7,37:1 |

Foco visível, link para pular navegação, nomes de controles, estados anunciados, semântica dos dias e redução de movimento fazem parte da implementação. Não é uma certificação de conformidade.

## Limites

Sem testes em Safari/iPhone físico, leitor de tela real ou zoom nativo de 200%. Ditado e síntese de voz foram cobertos por testes simulados, sem acionar microfone, voz externa ou GPT pago. Não foram feitas gravações reais, novos cadastros nem testes destrutivos no banco. Validar esses dispositivos e integrações após aprovação visual, usando uma conta de teste autorizada.

## Publicação

Publicação autorizada pelo usuário em 22/12/2026 após avaliação da prévia. O envio inclui somente os arquivos revisados e os assets gerados em docs/. Nenhuma migração ou alteração de banco faz parte desta entrega. DESIGN.md documenta a direção visual; a prévia e seus adaptadores ficam fora dos arquivos de produção.

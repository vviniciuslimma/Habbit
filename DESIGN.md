# Habbit Lavanda

A tela Hoje abre com o progresso diário e semanal. A ordem dos blocos, os hábitos, as cores personalizadas e a escolha entre claro e escuro continuam sob controle de cada pessoa.

## Identidade

- O coelho do Habbit fica no centro dos anéis. Cada indicador tem valor e rótulo em texto ao lado.
- Fundo grafite #101014 no escuro, cinza lavanda #F4F3F8 no claro. Superfícies #1A1A21 e #FFFFFF, respectivamente. Texto principal #F5F2FF e #201E29.
- Lavanda #BCA6FF no escuro e violeta #6940D1 no claro. Os painéis de progresso mantêm o fundo escuro em ambos os temas.
- Os anéis seguem a ordem da legenda. Lavanda no exterior, verde menta no meio e damasco no centro. Situações de metas e pagamentos combinam texto, ícone e cor.
- DM Sans local, títulos com peso 600 e valores com algarismos tabulares. Metadados em 13–14 px. Texto e ações devem se ajustar à largura disponível.

## Componentes

Os tokens de tema estão em `dist/design.css`. A camada `dist/lavender.css` reúne controles, painéis, navegação e variações responsivas. `dist/goals.css` define a estrutura da página de metas.

Ações principais usam um reflexo lavanda. A seleção em controles segmentados tem fundo grafite em relevo e texto branco. Cantos de 14–16 px para controles e 20–28 px para painéis. O quadro de hábitos conserva as bolinhas, as marcações de conclusão e a rolagem dentro do quadro. No celular a adição rápida fica no topo e a navegação principal fica na base.

Ao trocar de página, o foco acompanha o título. Os controles mantêm contorno de teclado, rótulos acessíveis e suporte a movimento reduzido. A preferência de tema é local no aparelho.

## Dados de progresso

O app usa os totais salvos. Na página de metas, o painel identifica descrições com doze linhas como “Janeiro: 8 treinos” ou uma frequência fixa como “2 livros por mês”. A soma deve corresponder ao alvo anual. Até três metas aparecem no painel, com prioridade para musculação, corrida e leitura. Sem divisão reconhecida, o resumo mostra as metas concluídas do ano.

Para metas manuais, o avanço mensal soma a variação líquida do histórico pela data de registro no fuso local. Para metas pessoais vinculadas, o painel usa a data de cada sessão de musculação ou corrida. O botão de adição abre o registro de uma sessão. O valor atual e a situação dessas metas são automáticos. Corrigir ou excluir uma sessão recalcula os totais. A marcação diária do hábito sozinha não soma um treino.

## Verificação

- Gerar o site com `node scripts/build-pages.mjs` e o Worker com `node scripts/build.mjs`.
- Executar os testes em `scripts/test-*.mjs` e `node --test tests/*.cjs`.
- Com Playwright disponível, executar `node scripts/test-annual-goals-ui.cjs`. Definir `CHROMIUM_PATH` quando o Chromium estiver fora do local padrão. O teste usa dados simulados e verifica as 12 páginas nos dois temas.

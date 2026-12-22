# Design System: Habbit
**Project ID:** vviniciuslimma/Habbit — revisão local de 22/12/2026

## 1. Visual Theme & Atmosphere
Um caderno pessoal digital, calmo e preciso. A assinatura está no ritmo dos registros circulares e no painel de foco em ameixa; o restante mantém discrição. Hábitos de hoje, tempo de foco e revisão semanal formam a sequência principal. Nenhuma ilustração decorativa, gradiente, frase motivacional ou animação de entrada compete com a tarefa.

Revisão da direção: um dashboard com cartões idênticos repetiria o problema atual. Por isso, o resumo do dia é uma faixa aberta, os hábitos têm linhas leves e o cronômetro tem uma superfície própria. O quadro mensal continua sendo o traço reconhecível do bullet journal.

## 2. Color Palette & Roles
- Grafite violeta (#24232C): fundo escuro confortável, sem preto absoluto.
- Papel ameixa (#2C2B36): superfícies de trabalho.
- Lavanda (#BEA7EF): ação principal, foco e seleção no tema escuro.
- Tinta clara (#F1EDF8): texto principal.
- Névoa lilás (#BDB6CA): texto secundário legível.
- Sálvia (#A7C7AE): conclusão; acompanhada de marca de confirmação e nome acessível.
- Tema claro: papel (#F7F5FA), texto (#302A40), roxo (#71509F). A preferência atual de tema é preservada.
- Planejado: pêssego discreto. Dias passados sem conclusão permanecem sem preenchimento.

## 3. Typography Rules
DM Sans, hospedada no próprio aplicativo, com fallback de sistema. Uma família evita competição visual. Títulos de página de 28 a 36 px, títulos de seção de 18 px e conteúdo de 16 px. Labels de 14 px e metadados de 13 px; microtexto apenas no quadro de dias. Números do relógio e valores usam algarismos tabulares. Texto alinhado à esquerda, com linhas de leitura curtas. Sem etiquetas decorativas em maiúsculas.

## 4. Component Stylings
* **Buttons:** cantos suaves de 10 px; ação principal lavanda, ações secundárias discretas com contorno. Alvos de toque de pelo menos 44 px nas ações principais. Ícones SVG de traço uniforme e significado concreto.
* **Cards/Containers:** superfícies planas, sem sombras repetidas. Cantos de 16 px para módulos, 10 px para controles. O painel de foco recebe contorno roxo e contraste próprio.
* **Inputs/Forms:** labels persistentes, fundo sutil, bordas visíveis e foco de 3 px. Diálogos nativos com rolagem interna e fechamento nomeado. Mensagens de estado anunciadas sem interromper a leitura.
* **Habit board:** círculos preservados, números e dias da semana; tabela rolável apenas dentro do quadro em telas estreitas. Concluído tem confirmação além da cor. Nenhuma mudança nos registros.
* **Navigation:** grupos pequenos, página atual com traço lateral e peso de fonte. Área de navegação rola independente do rodapé. No celular, navegação inferior com rótulos e menu expansível.

## 5. Layout Principles
Margem lateral ampla no desktop e 16–20 px no celular, escala de espaçamento de 4/8/12/16/24/32 px. Hábitos e foco compartilham a primeira linha quando há espaço real; no celular seguem a ordem de leitura. Revisão semanal vem em seguida para novos layouts. Layouts personalizados, filtros, tema e densidade existentes são preservados. Nenhum painel flutuante invade os hábitos. Formulários, agenda, finanças, diário, treinos e Eevee usam os mesmos tokens, sem trocar contratos de dados ou autenticação.

Teclado: link para pular navegação, foco visível, Escape para sair dos diálogos e menus. Movimento reduzido respeitado. Tema claro e escuro revisados. Testes com dados fictícios, sem gravações no Supabase.

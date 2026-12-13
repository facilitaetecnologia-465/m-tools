# Changelog — M.André Tools ERP

Todas as alterações relevantes do sistema são registradas neste arquivo.

## [2026-12-13] — Proteção de Produção, Módulo de Máquinas e Melhorias no RH/Ponto

### Segurança e Persistência de Dados
- Removida completamente a carga automática de dados demonstrativos (`createInitialSeedState` e `ensureDemoBlueprintsInDb`) de `src/context/AppContext.tsx`.
- Substituído o fallback inicial por `createEmptyAppState()` para garantir que reinícios ou novos acessos nunca apaguem ou insiram dados fictícios em produção.
- Removida a migração antiga que substituía operadores locais por dados de exemplo e desabilitada a ação `resetDemoData`.

### Novo Módulo: Máquinas (`/admin/maquinas`)
- Adicionado item **Máquinas** na sidebar administrativa (`src/components/layout/AdminLayout.tsx`).
- Criada a página `src/pages/admin/MachinesPage.tsx` com cards por máquina exibindo nome, código, status, horas produzidas hoje, quantidade de OS e operador em atividade.
- Ao clicar no card, exibe o detalhamento do dia: horas trabalhadas na máquina, OS produzidas e lista de peças/operações com operador e tempo.
- Ajustado o filtro de data do dia para fuso horário local e adicionado seletor de calendário (`type="date"`) na tela de Máquinas (abrindo por padrão no dia atual, com botão rápido **Hoje**, sem duplicar o cabeçalho do layout).
- Padronizado o filtro mensal do RH para abrir por padrão no mês atual.

### Tablet do Colaborador — Finalização de Peça e Modal de Confirmação
- Corrigida a finalização de peças em `src/utils/workOrderRouting.ts` e `src/context/AppContext.tsx`: peças sem etapas cadastradas agora permanecem como `Concluída` após finalizadas, apontamentos ativos da peça são encerrados automaticamente e o status da OS atualiza no Kanban.
- Substituído `window.confirm` em `src/pages/operator/OperatorOrderPage.tsx` por modal de confirmação estilizado (`<Modal>`), exibindo selo **Peça concluída** após a finalização.

### RH / Espelho de Ponto e Regras PJ
- **Espelho de Ponto (visualização e impressão A4)**: `src/components/print/TimesheetPrintModal.tsx` atualizado para exibir todas as batidas do dia (incluindo almoço e múltiplas entradas/saídas) e somar apenas os intervalos trabalhados.
- **Regras para Colaboradores PJ**: `src/utils/timeclockParser.ts`, `src/pages/admin/HRPage.tsx` e `src/components/print/TimesheetPrintModal.tsx` atualizados para zerar atrasos e horas extras para `contractType === 'PJ'` (na importação de TXT, no recálculo de turnos e na edição manual), preservando o total de horas trabalhadas para pagamento por hora.
- **Ajuste Manual de Ponto**: Modal de edição diária em `src/pages/admin/HRPage.tsx` reformulado para edição por pares de **Entrada / Saída** (`type="time"`) com opção de adicionar/remover períodos e cálculo automático em tempo real de jornada, intervalos, horas extras e atraso.

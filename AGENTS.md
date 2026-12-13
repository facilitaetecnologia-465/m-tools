# AGENTS.md — Diretrizes do Projeto M.André Tools ERP

Este arquivo define regras obrigatórias para agentes de IA e desenvolvedores que atuam neste repositório.

## Regra Crítica de Produção (Banco de Dados)

- **O sistema está em produção.**
- **NUNCA** crie, restaure ou execute rotinas de seed, reset automático ou população de dados de exemplo (clientes, OS, operadores, máquinas, ponto, etc.) ao iniciar ou reiniciar a aplicação.
- O estado inicial do frontend (`src/context/AppContext.tsx`) deve sempre partir de `createEmptyAppState()` quando não houver dados locais, aguardando a hidratação do banco remoto (`/api/state` ou `/api/operator-state`).
- `resetDemoData` está desabilitado em produção e não deve sobrescrever dados reais.

## Stack e Arquitetura

- **Frontend**: React + TypeScript + Vite + Tailwind CSS (`src/`).
- **Backend / API**: Node.js (`server/index.mjs`, `api/index.mjs`) com persistência em **Neon PostgreSQL** (`server/neonStore.mjs`) e fallback SQLite local apenas para desenvolvimento sem `DATABASE_URL`.
- **Deploy**: Vercel (`vercel.json`), disparado automaticamente a cada `push` na branch `main`.

## Módulos Principais

- **Ordens de Serviço (`/admin/ordens-servico`)**: Gestão de OS, peças, desenhos, roteiros e etiquetas QR.
- **Máquinas (`/admin/maquinas`)**: Visão diária por máquina (status, horas produzidas no dia, operador ativo e detalhamento de OS/peças/operações produzidas).
- **RH / Ponto (`/admin/rh`)**:
  - **Espelho de Ponto (tela e impressão)**: Deve exibir todas as batidas do dia (almoço e demais entradas/saídas) e somar apenas os intervalos efetivamente trabalhados.
  - **Regras PJ**: Colaboradores com `contractType === 'PJ'` **não** contabilizam atraso (`lateMinutes = 0`) nem hora extra (`overtimeHours = 0`), mas **mantêm** a contabilização de horas trabalhadas (`workedHours`) para pagamento por hora.
  - **Ajuste de Ponto**: Edição por pares estruturados de Entrada/Saída (`type="time"`), com cálculo automático de jornada, intervalos, horas extras e atraso.

## Comandos de Verificação

- Build de produção (TypeScript + Vite): `npm run build`
- Desenvolvimento local: `npm run dev`

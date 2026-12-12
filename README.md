# M.André Tools — ERP de Ferramentaria

Aplicação web para ordens de serviço, produção, apontamentos, financeiro, estoque, RH e impressão de etiquetas QR.

## Desenvolvimento local

1. Instale Node.js 22 ou superior.
2. Copie `.env.example` para `.env`.
3. Gere o hash da senha administrativa:

```bash
node scripts/create-admin-password.mjs "troque-esta-senha"
```

4. Preencha `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`, `SESSION_SECRET` e `DATABASE_URL` no `.env`.
5. Execute `npm install` e `npm run dev`.

Sem `DATABASE_URL`, o servidor usa o SQLite local apenas como fallback de desenvolvimento. Com `DATABASE_URL`, a primeira inicialização migra automaticamente o estado local existente para a tabela `app_state` do Neon e passa a salvar no PostgreSQL.

## Neon

Crie um projeto no Neon e use a connection string com `sslmode=require`. O servidor cria automaticamente as tabelas `app_state` e `admin_users`. O estado dos módulos fica em JSONB nesta primeira etapa para manter a compatibilidade com o ERP atual; operadores, turnos e ponto continuam compatíveis com o modelo local durante a migração.

Nunca commit `.env`, connection strings, hashes ou senhas. O arquivo `.env.example` contém apenas os nomes das variáveis.

## Acesso

- `/` — login administrativo ou entrada do tablet.
- `/admin` — exige sessão administrativa no servidor.
- `/colaborador` — ambiente operacional do tablet, sem acesso às rotas administrativas.

O tablet usa apenas `/api/operator-state`, que retorna os dados necessários para produção. O endpoint `/api/state` exige sessão de administrador.

## GitHub e deploy

```bash
git init
git add .
git commit -m "chore: preparar persistencia Neon e acesso administrativo"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/SEU_REPOSITORIO.git
git push -u origin main
```

No provedor de deploy, configure as mesmas variáveis do `.env` como secrets. O build de produção é `npm run build`; o servidor deve ser iniciado com `node server/index.mjs`.

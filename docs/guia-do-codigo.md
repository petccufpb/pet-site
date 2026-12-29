# Guia do código

Documento para quem vai desenvolver ou manter o site do PET Computação. Ele explica como o projeto está organizado, como os dados fluem e onde mexer em cada tipo de mudança. Para subir o ambiente, comece pelo [README](../README.md). Para operação, veja [backup-banco.md](backup-banco.md) e [monitoramento.md](monitoramento.md).

## 1. Visão geral

Monorepo com dois pacotes independentes, listados em `workspaces` no `package.json` da raiz:

| Pacote | Stack | Porta local | Deploy |
|---|---|---|---|
| `backend/` | NestJS 11, Prisma 6, PostgreSQL | 3333 | Railway |
| `frontend/` | Next.js 14 (App Router), styled-components, react-hook-form + zod | 3000 | Vercel |

```
Navegador ──► frontend (Next.js) ──► /api/proxy/* ──► backend (NestJS) ──► PostgreSQL
     │                                                       ▲
     └─────────── chamadas diretas (NEXT_PUBLIC_API_URL) ────┘
```

O site tem uma parte pública (institucional, SDC, certificados) e uma parte administrativa em `/admin`, protegida por login.

## 2. Ambiente de desenvolvimento

- Requisitos: Node, pnpm. Comandos: `pnpm -F backend dev` e `pnpm -F frontend dev`.
- Variáveis de ambiente: copie `backend/.env.example` e `frontend/.env.example` para `.env` em cada pacote. A explicação de cada uma está na seção 8.
- **Cuidado com o banco:** o `.env` de um dev costuma apontar para o banco remoto. Não rode testes que escrevem dados contra o banco de produção. A issue #101 prevê um ambiente de homologação.
- Há dois lockfiles (`pnpm-lock.yaml` e `bun.lock`). A imagem de build da Railway tem Bun, então **ao adicionar ou atualizar uma dependência, atualize os dois**, ou o deploy pode instalar versões diferentes das testadas.
- Os hooks em `.githooks` (ativados pelo script `prepare`) rodam `git pull` antes de commit e push, e `bun i` depois de um merge. Se o `bun` não estiver instalado, o aviso do `post-merge` é inofensivo. Se o `git pull` do hook trouxer mudanças que conflitam com as suas, o commit é abortado: guarde o trabalho com `git stash`, atualize e reaplique.

## 3. Backend

### 3.1 Estrutura

```
backend/src
├── main.ts                 # bootstrap: helmet, CORS, cookies, Swagger, ValidationPipe
├── env.ts                  # carrega o .env ANTES de qualquer módulo (precisa ser o 1º import)
├── app.module.ts           # módulos, cache e interceptors globais
├── controllers/            # rotas soltas: /health, /youtube
├── interceptors/           # cache HTTP e invalidação de cache
├── database/prisma.service.ts
└── modules/
    ├── auth/               # login do admin (JWT em cookie), AdminGuard, rate limit
    ├── members/            # equipe do PET (membros e tutores)
    ├── news/               # notícias
    └── projects/           # SDC e demais projetos: edições, atividades, participantes, presenças, certificados, palestrantes
```

Aliases de import (`tsconfig.json`): `@modules/*` e `@database/*`.

### 3.2 Padrão de camadas

Cada módulo segue a mesma divisão, e o módulo `projects` é o melhor exemplo:

```
controller (infra/http)  →  service (services/)  →  repository (repositories/)
   rotas + DTOs               uma regra de negócio       contrato (classe abstrata)
                              por classe                  ├─ infra/prisma  (implementação real)
                                                          └─ fakes/        (implementação em memória, para testes)
```

- **Controller:** recebe a requisição, valida o DTO e chama um service. Não tem regra de negócio.
- **Service:** uma classe por caso de uso (`CreateEvent.service.ts`, `DeleteEvent.service.ts`...). Recebe o repositório pela injeção de dependência.
- **Repository:** `repositories/projects.repository.ts` define o contrato; `infra/prisma/repositories/` fala com o banco; `repositories/fakes/` serve aos testes unitários. Toda função nova de acesso a dados precisa existir nas **três** pontas.
- **DTOs:** ficam em `dtos/` e usam `class-validator`. O `ValidationPipe` global (em `main.ts`) usa `whitelist` e `forbidNonWhitelisted`, então campos fora do DTO geram erro 400.

### 3.3 Autenticação do admin

1. `POST /auth/admin/login` confere usuário e hash bcrypt (`ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`) e grava um JWT em um **cookie HttpOnly** (`COOKIE_NAME`). O login tem `RateLimitGuard` contra tentativas em sequência.
2. Rotas protegidas usam `@UseGuards(AdminGuard)`. O guard valida a assinatura e a expiração do JWT (`JWT_SECRET`, `JWT_EXPIRES_IN`).
3. No frontend, o `middleware.ts` só checa se o cookie existe e se o JWT não expirou, para redirecionar para `/admin/login`. **A validação de verdade é sempre a do backend.**

Toda rota que escreve dados do admin precisa de `AdminGuard`. Ao criar uma, confira se ele está lá.

### 3.4 Cache (importante)

Em produção, as respostas `GET` ficam em cache em memória por 5 minutos (`CacheModule` + `HttpCacheInterceptor`). Para os dados não ficarem velhos, o `CacheInvalidationInterceptor` **esvazia o cache inteiro após qualquer `POST`, `PUT`, `PATCH` ou `DELETE` bem-sucedido**.

Consequências práticas:
- O cache só liga quando `RAILWAY_ENVIRONMENT` e `NODE_ENV` são diferentes de `development`. Localmente você não o vê, e um bug de cache só aparece em produção.
- Uma rota que não deve ser guardada precisa de exceção em `HttpCache.interceptor.ts` (como `/health`).
- Escritas feitas **fora da API** (SQL direto no banco) não invalidam o cache. Os dados só aparecem após até 5 minutos ou um redeploy.

### 3.5 Banco de dados

- Schema em `backend/prisma/schema.prisma`. Modelos: `Member`, `MemberContact`, `News`, `Project`, `ProjectEdition`, `ProjectEvent`, `ProjectParticipant`, `ProjectParticipation`, `ProjectAttendance`, `ProjectCertificate`, `ProjectCertificateTemplate`, `ProjectSpeaker`.
- Relação central da SDC: `Project` → `ProjectEdition` → `ProjectEvent` (atividade). O `ProjectParticipant` se **inscreve** em uma atividade (`ProjectParticipation`), tem **presença** registrada (`ProjectAttendance`) e recebe **certificado** (`ProjectCertificate`).
- Não há `onDelete: Cascade` nas relações de `ProjectEvent`. Por isso `DeleteEvent` apaga os dependentes manualmente, dentro de uma transação.
- Migrations: crie com `pnpm -F backend migrate` (gera sem aplicar) e revise o SQL. O deploy aplica com `prisma migrate deploy` no *Pre-deploy Command* da Railway. **Faça backup antes de migrations que alteram dados** (veja `backup-banco.md`): a `unique_attendance_per_event` apaga presenças duplicadas.

### 3.6 Testes

- Unitários (`*.spec.ts`) ao lado do código, usando os repositórios `fakes`. Rode com `pnpm -F backend test`.
- O arquivo `projects.e2e-spec.ts` importa `@nestjs/platform-fastify`, que não está instalado, e o `jest.config.ts` pode falhar ao carregar em alguns ambientes. A issue #98 trata de consertar isso e de rodar tudo no CI.

## 4. Frontend

### 4.1 Estrutura

```
frontend/src
├── app/                    # rotas (App Router)
│   ├── page.tsx            # home
│   ├── time/  historia/  projetos/  acervo/  artigos/  podcast/  selecao/
│   ├── sdc/                # parte pública da SDC
│   ├── admin/              # painel administrativo (protegido)
│   ├── admin-preview/      # cópia de pré-visualização da tela de frequência do admin
│   └── api/                # rotas de servidor do Next (proxy e e-mails)
├── components/             # componentes compartilhados (Header, Footer, AdminLayout, SpeakerForm...)
├── contexts/               # SDCContext (edição/atividades no admin da SDC)
├── services/               # clientes HTTP (api.ts, adminApi.ts, projects/*)
├── styles/                 # tema (styles/theme/default.ts) e estilos globais
├── hooks/  utils/  @types/
└── middleware.ts           # proteção das rotas /admin
```

Aliases (`tsconfig.json`): `@components/*`, `@services/*`, `@hooks/*`, `@utils/*`, `@styles/*`, `@theme`, `@api`, `@app/*`, `@assets/*`.

### 4.2 Páginas da SDC

| Rota | O que faz |
|---|---|
| `/sdc` | Página principal. Mostra programação, palestrantes e informações conforme a **fase** da edição (veja abaixo). |
| `/sdc/inscricao` | Formulário de inscrição do participante. |
| `/sdc/minha-inscricao` | Presenças e minicursos em que a pessoa está inscrita. |
| `/sdc/certificados` | Emissão e validação de certificados. |
| `/sdc/eventos`, `/sdc/edicoes`, `/sdc/minicurso/[id]` | Consulta de atividades e edições anteriores. |

`app/sdc/phase.ts` calcula a fase da edição mais recente: `upcoming` (ainda vai acontecer), `ongoing` (em andamento) e `ended` (encerrada). Uma edição dura 7 dias a partir do início. Depois que ela termina, `/sdc` mostra só a logo e o número de inscritos.

### 4.3 Painel administrativo (`/admin`)

Telas: membros, time, e a área `sdc/` (edições, eventos/atividades, palestrantes, frequência, certificados). Todas usam `AdminLayout` (menu lateral recolhível) e o `SDCContext` para saber qual edição está selecionada.

### 4.4 Como o frontend fala com o backend

Há dois caminhos, e vale saber qual está em uso em cada lugar:

1. **`@api` (axios) e `adminApi`:** no navegador, o `baseURL` é `/api/proxy`. A rota `app/api/proxy/[...path]/route.ts` repassa a chamada ao backend **levando os cookies**. Esse é o caminho do admin, porque o cookie HttpOnly é do domínio do site. No servidor (SSR), usa `NEXT_PUBLIC_API_URL` direto.
2. **`fetch` direto em `NEXT_PUBLIC_API_URL`:** usado em páginas públicas (por exemplo, `/sdc/minha-inscricao`). Nesse caso o backend precisa liberar o domínio em `WEB_URL` (CORS).

`NEXT_PUBLIC_API_URL` é lida **no momento do build**: se ela mudar, faça um novo build do frontend.

Também existem rotas de servidor em `app/api/` (`subscribe`, `attendance`, `certificates/validate`, `selection`, `email`) que fazem a ponte com o backend em fluxos públicos (inscrição, presença, validação de certificado, processo seletivo) e enviam e-mails (`email/self`, `selection`).

### 4.5 Estilo

- styled-components, com o tema em `styles/theme/default.ts`. Use as cores do tema (`base-green`, `fifth-blue` etc.) e não valores soltos.
- Botão de ação principal: fundo verde translúcido, borda verde (padrão visual do site). Veja `components/AdminLayout/styles.ts` e os `styles.ts` das telas do admin.
- O fundo animado (ondas e peixes) é do `app/components/Layout` e vale também para `/admin`.

## 5. Fluxos importantes

**Inscrição na SDC:** formulário em `/sdc/inscricao` → rota de servidor `app/api/subscribe/sdc` → backend cria o participante e a inscrição (`POST /projects/participants`, `POST /projects/participations`).

**Presença e certificado:** a presença é registrada pelo formulário público `/sdc/frequencia/[id]` (via `app/api/attendance`) ou pelo admin (`admin/sdc/frequencia`), e chega ao backend em `POST /projects/attendance` → o admin gera os certificados da atividade ou da edição → o participante emite e valida em `/sdc/certificados` (`POST /projects/certificates/validate`).

**Criar ou editar algo no admin:** tela → `adminApi`/`api` → `/api/proxy` → backend com `AdminGuard` → escrita no banco → **cache esvaziado** → próxima leitura já vem atualizada.

## 6. Receitas

### Adicionar um endpoint no módulo `projects`
1. Crie o DTO em `dtos/` (com `class-validator`).
2. Declare o método no contrato `repositories/projects.repository.ts` e implemente em `infra/prisma/...` e em `repositories/fakes/...`.
3. Crie o service em `services/` (uma classe por caso de uso) e registre-o em `projects.module.ts`.
4. Adicione a rota em `infra/http/controllers/projects.controller.ts`, com `@UseGuards(AdminGuard)` se for do admin.
5. Escreva o `.spec.ts` do service usando o repositório fake.

### Adicionar uma tela no admin
1. Crie `app/admin/<area>/<tela>/page.tsx` (e `styles.ts`). O `middleware` já protege tudo sob `/admin`.
2. Crie a função de chamada em `services/` (siga `services/projects/eventsService.ts`).
3. Inclua o link em `ADMIN_NAV_ITEMS`, no `components/AdminLayout/index.tsx`.
4. Reaproveite componentes (modais de confirmação, formulários) em vez de duplicar.

### Adicionar uma variável de ambiente
Atualize o `.env.example` do pacote, a tabela da seção 8 e configure o valor na Railway (backend) e/ou na Vercel (frontend) **antes** do deploy que passa a usá-la.

## 7. Convenções

- **Commits:** estilo convencional em português, sem acentos, com escopo: `feat(sdc/eventos): permite excluir uma atividade`, `fix(backend): corrige TTL do cache`.
- **Fluxo de branches:** trabalho na `dev`; releases por pull request de `dev` para `main`, uma vez por sprint, após a demo. Evite acumular muita coisa em um único PR.
- **PRs:** descreva o que mudou, liste variáveis de ambiente e migrations novas, e inclua os passos de teste.
- **Código:** TypeScript em modo `strict`. Mensagens e textos da interface em português.

## 8. Variáveis de ambiente

As variáveis ficam em lugares diferentes conforme a hospedagem:

| Onde | Hospedagem | Como configurar |
|---|---|---|
| Backend | Railway | Serviço do backend → aba **Variables** |
| Frontend | Vercel | Projeto → **Settings → Environment Variables** |
| Local | Sua máquina | Arquivo `.env` em `backend/` e em `frontend/` (ignorado pelo git; use o `.env.example` como modelo) |

Regras gerais:
- **Nunca** coloque segredos em arquivos versionados nem em variáveis `NEXT_PUBLIC_*`. Tudo que começa com `NEXT_PUBLIC_` é embutido no JavaScript que vai para o navegador e fica visível para qualquer pessoa.
- Alterar uma variável **não muda o que já está no ar**: na Railway é preciso aplicar a mudança e redeployar o serviço (confirme no painel), e na Vercel é preciso **fazer um novo deploy** (Deployments → três pontos → *Redeploy*).
- Variáveis `NEXT_PUBLIC_*` são lidas no **build**, então só um novo deploy as atualiza.
- Ao criar uma variável nova, atualize o `.env.example` e esta seção.

### 8.1 Backend (Railway)

**Banco de dados**

| Variável | Obrigatória | O que faz | Observações |
|---|---|---|---|
| `POSTGRES_URL` | Sim | String de conexão que a aplicação usa para ler e gravar dados. | Formato `postgresql://usuario:senha@host:porta/banco`. Sem ela o backend não sobe. |
| `MIGRATE_DATABASE_URL` | Sim | Conexão **direta** usada pelo Prisma para aplicar migrations (`directUrl`). | Deve ser a conexão direta com o Postgres, não a de pool. Sem ela o *Pre-deploy* falha. |

**Segurança e acesso do admin**

| Variável | Obrigatória | O que faz | Observações |
|---|---|---|---|
| `ADMIN_USERNAME` | Sim | Usuário do login em `/admin`. | |
| `ADMIN_PASSWORD_HASH` | Sim | Hash **bcrypt** da senha do admin. | Gere com `node -e "require('bcrypt').hash('SUA_SENHA', 12).then(console.log)"`. Cole sem aspas na Railway. Nunca guarde a senha em texto. |
| `JWT_SECRET` | Sim | Segredo que assina a sessão do admin. | Gere com `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. Se trocar, todos saem da sessão. |
| `JWT_EXPIRES_IN` | Não | Duração da sessão. | Exemplo: `8h`. |
| `COOKIE_NAME` | Não | Nome do cookie de sessão. | Padrão `pet_admin_token`. **Precisa ser igual ao do frontend.** |
| `WEB_URL` | Sim | Domínio do frontend permitido no CORS (com cookies). | Exatamente o endereço do site, com `https://` e sem barra no final. Se estiver errado, o admin e as chamadas diretas do navegador falham. |
| `SWAGGER_USERS` | Em produção | Usuários da documentação `/docs`. | JSON de pares usuário/senha, como `[["usuario","senha"]]`. |

**E-mail** (inscrições e certificados)

| Variável | Obrigatória | O que faz | Observações |
|---|---|---|---|
| `MAIL_DRIVER` | Não | Escolhe o provedor: `gmail`, `nodemailer`, `sendgrid` ou `ethereal`. | Se ausente, usa `gmail`. `ethereal` é só para testes (e-mails não chegam a ninguém). |
| `MAIL_USER`, `MAIL_PASS` | Conforme o driver | Conta e senha do envio. | No Gmail, normalmente é necessária uma *senha de app*, e não a senha da conta. |
| `MAIL_HOST`, `MAIL_PORT` | Com `nodemailer` | Servidor SMTP. | |
| `SENDGRID_API_KEY` | Com `sendgrid` | Chave da API do SendGrid. | |

**Outras**

| Variável | Obrigatória | O que faz | Observações |
|---|---|---|---|
| `GOOGLE_API_KEY` | Para o YouTube | Chave usada pela rota `/youtube` (vídeos do canal). | Sem ela, as chamadas ao YouTube falham. |
| `NODE_ENV` / `RAILWAY_ENVIRONMENT` | Recomendadas | Fora de `development`, ligam o cache. Só `NODE_ENV=production` liga a senha do `/docs`. | A Railway define `RAILWAY_ENVIRONMENT` sozinha, mas **não** `NODE_ENV`: defina `NODE_ENV=production` no serviço, senão o `/docs` fica sem senha. Localmente, use `development` para desligar o cache. |
| `PORT` | Automática | Porta do servidor. | A Railway define; localmente o padrão é 3333. |

### 8.2 Frontend (Vercel)

| Variável | Obrigatória | O que faz | Observações |
|---|---|---|---|
| `NEXT_PUBLIC_API_URL` | Sim | Endereço público do backend (por exemplo, `https://api.exemplo.com`). | Sem barra no final. É usada pelo proxy `/api/proxy`, pelas rotas de servidor e por chamadas diretas do navegador. Lida no build. Se ficar vazia, as páginas que buscam dados falham com `Failed to parse URL`. |
| `COOKIE_NAME` | Não | Nome do cookie de sessão que o `middleware` procura. | Padrão `pet_admin_token`. **Precisa ser igual ao do backend**; se diferir, o admin volta para o login o tempo todo. |
| `MAIL_USER`, `MAIL_PASS` | Para `/api/email/self` | Conta usada para o site enviar um e-mail para si mesmo. | Só é usada por essa rota. |
| `NEXT_EMAIL_USER`, `NEXT_EMAIL_PASSWORD` | Para `/api/selection` | Conta que envia e recebe os e-mails do formulário do processo seletivo. | |

Variáveis que aparecem no `.env.example` ou no código, mas **não têm efeito hoje**: `NEXT_PUBLIC_FACEBOOK_APP_ID` e `NEXT_PUBLIC_SITE_CONTENT_CREATOR` (não são lidas em nenhum lugar de `src/`) e `NEXT_SPOTIFY_ID`/`NEXT_SPOTIFY_SECRET` (só existem em `app/podcast/page.old.tsx`, que não é usada). Não é preciso configurá-las.

### 8.3 Configurando na Vercel, passo a passo

1. Abra o projeto na Vercel → **Settings → Environment Variables**.
2. Adicione cada variável e escolha onde ela vale: **Production**, **Preview** (deploys de branches e pull requests) e/ou **Development**.
3. Salve e faça um **novo deploy**. Alterar variável não reconstrói o site sozinho.
4. Variáveis sensíveis (`MAIL_PASS`, `NEXT_EMAIL_PASSWORD`) podem ser marcadas como *Sensitive*, para não ficarem visíveis depois de salvas.

Cuidado com os **deploys de preview**: o backend só aceita **um** domínio em `WEB_URL`. Um preview (`*.vercel.app`) chama o backend com outra origem, e as chamadas diretas do navegador e o login do admin vão falhar por CORS. Para testar de verdade, use o domínio de produção ou um ambiente de homologação (issue #101). Se a variável `NEXT_PUBLIC_API_URL` do preview apontar para o backend de produção, lembre que o preview escreve em dados reais.

### 8.4 Duas variáveis que precisam andar juntas

| Se você muda... | ...atualize também |
|---|---|
| `WEB_URL` (backend) | o domínio real do site na Vercel |
| `COOKIE_NAME` (backend) | `COOKIE_NAME` na Vercel, e faça novo deploy dos dois |
| `NEXT_PUBLIC_API_URL` (Vercel) | novo deploy do frontend, e o backend precisa aceitar o domínio em `WEB_URL` |
| `JWT_SECRET` ou `ADMIN_PASSWORD_HASH` (backend) | avise a equipe: as sessões ativas caem e será preciso entrar de novo |

## 9. Armadilhas conhecidas

- **"Salvei e não apareceu":** quase sempre é cache (seção 3.4) ou `NEXT_PUBLIC_API_URL` incorreta no build.
- **Admin redireciona para o login em loop:** `COOKIE_NAME` diferente entre front e back, ou `WEB_URL` errado.
- **Nova rota `GET` que precisa de dado sempre fresco:** inclua-a na lista de exceções do `HttpCache.interceptor.ts`.
- **Deploy falha no Pre-deploy:** a imagem da Railway tem Bun e Node, sem pnpm. O comando correto é `bun run migrate:deploy` (ou `npx prisma migrate deploy`).
- **Teste local que escreve no banco:** confira para qual banco o seu `.env` aponta antes de rodar.

## 10. Documentos relacionados

- [backup-banco.md](backup-banco.md): backups e teste de restauração.
- [monitoramento.md](monitoramento.md): `/health` e alertas de queda.
- [design-sdc-admin.md](design-sdc-admin.md): decisões de design do painel da SDC.

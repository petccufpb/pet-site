# Backups do banco de dados

O banco de produção (Postgres na Railway) guarda inscrições, presenças, certificados e dados dos membros. Este documento define **como fazemos backup** e **como provamos que ele funciona**. Um backup que nunca foi restaurado não conta como backup.

## Política

Os backups são feitos **por necessidade**, e não em um agendamento fixo. Faça um dump manual (`db-backup.sh`) sempre que houver risco real de perder ou corromper dados:

- **antes de todo deploy que inclua migration**, principalmente as que alteram ou apagam dados;
- **antes da SDC** e **logo depois dela**, quando as presenças e os certificados já estão consolidados;
- **antes de operações em lote**: importação de CSV, exclusão de uma edição ou de várias atividades, correções manuais direto no banco;
- **antes de trocar de banco ou de plano** na Railway.

| O quê | Quando | Onde fica |
|---|---|---|
| Dump manual (`db-backup.sh`) | Nas situações acima | Pasta local fora do repositório, ou armazenamento privado da equipe |
| Backup automático da Railway | Opcional: use se o plano oferecer, como rede de segurança extra | Railway |
| Teste de restauração | Na primeira vez que o procedimento for adotado e antes da SDC | Banco de teste descartável |

Regras:
- Dumps contêm dados pessoais (nome, e-mail, matrícula). **Nunca** vão para o repositório (a pasta `backups/` e arquivos `*.dump` estão no `.gitignore`), nem para canais de chat ou artefatos públicos.
- Mantenha pelo menos os 4 últimos dumps manuais e apague os mais antigos.
- Quem faz o backup registra a data e o resultado na tabela do fim deste documento.

## 1. Backup automático da Railway (opcional)

Não é obrigatório. Se o plano oferecer, vale ativar como rede de segurança extra:

1. No projeto da Railway, abra o serviço do **Postgres**.
2. Vá na aba **Backups** e escolha a frequência.
3. Confira a retenção. Esse backup não substitui o dump manual antes de uma operação de risco.

## 2. Dump manual

Pré-requisito: `pg_dump` e `pg_restore` (pacote `postgresql-client`, versão igual ou maior que a do servidor).

```bash
cd backend
MIGRATE_DATABASE_URL="postgresql://..." ./scripts/db-backup.sh
```

Use a conexão **direta** com o banco (a mesma da variável `MIGRATE_DATABASE_URL`), e não a de pool. O script grava `backups/pet-site-<data>.dump` e confere se o arquivo é legível e contém tabelas.

## 3. Teste de restauração

Faça sempre em um banco **descartável**, nunca no de produção. Opções: um Postgres local (`docker run --rm -e POSTGRES_PASSWORD=teste -p 5433:5432 postgres:16`) ou um banco de teste na Railway.

```bash
cd backend
RESTORE_TEST_DATABASE_URL="postgresql://postgres:teste@localhost:5433/postgres" \
  ./scripts/db-restore-test.sh backups/pet-site-<data>.dump
```

O script se recusa a rodar se o destino for igual a `MIGRATE_DATABASE_URL` ou `POSTGRES_URL`. Ao final, ele lista quantas linhas cada tabela tem. O teste passou quando:

- [ ] a restauração terminou sem erro;
- [ ] as tabelas `ProjectParticipant`, `ProjectParticipation`, `ProjectAttendance`, `ProjectCertificate` e `ProjectEvent` têm contagens iguais (ou muito próximas, se houve escrita depois do dump) às do banco original;
- [ ] é possível apontar o backend para o banco restaurado e abrir `/health` com `database: "up"`.

## 4. Restaurar em caso de incidente

1. Pare as escritas (coloque o backend em manutenção ou pause o serviço na Railway).
2. Escolha o backup mais recente anterior ao problema (Railway ou dump manual).
3. Restaure em um banco **novo**, valide as contagens como no teste acima e só então aponte `POSTGRES_URL` e `MIGRATE_DATABASE_URL` do backend para ele. Evite sobrescrever o banco com defeito: ele é a evidência do que aconteceu.
4. Registre o incidente (o que houve, qual backup foi usado, quanto dado se perdeu).

## Registro de backups e testes

| Data | Tipo (automático, manual, teste de restauração) | Quem | Resultado |
|---|---|---|---|
| | | | |

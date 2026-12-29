#!/usr/bin/env bash
# Teste de restauração: restaura um backup em um banco DESCARTÁVEL e mostra quantas linhas cada tabela tem.
# Serve para provar que o backup realmente volta a funcionar.
#
# Uso:   RESTORE_TEST_DATABASE_URL="postgresql://.../banco_de_teste" ./scripts/db-restore-test.sh arquivo.dump
# Requer: pg_restore e psql.
#
# ATENÇÃO: o banco de destino é APAGADO e recriado a partir do backup. Por segurança, o script se recusa a rodar
# se o destino for o mesmo banco de produção (MIGRATE_DATABASE_URL / POSTGRES_URL).
set -euo pipefail

FILE="${1:?Informe o arquivo de backup (.dump)}"
: "${RESTORE_TEST_DATABASE_URL:?Defina RESTORE_TEST_DATABASE_URL (banco de teste, NUNCA o de produção)}"

[ -f "$FILE" ] || { echo "ERRO: arquivo não encontrado: $FILE" >&2; exit 1; }

for protected in "${MIGRATE_DATABASE_URL:-}" "${POSTGRES_URL:-}"; do
  if [ -n "$protected" ] && [ "$protected" = "$RESTORE_TEST_DATABASE_URL" ]; then
    echo "ERRO: o banco de teste é o mesmo banco configurado como produção. Abortando." >&2
    exit 1
  fi
done

echo "Restaurando $FILE no banco de teste ..."
pg_restore --clean --if-exists --no-owner --no-privileges --exit-on-error \
  --dbname "$RESTORE_TEST_DATABASE_URL" "$FILE"

echo
echo "Linhas por tabela após a restauração:"
psql "$RESTORE_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -c "
  SELECT table_name AS tabela,
         (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM %I.%I', table_schema, table_name), false, true, '')))[1]::text::int AS linhas
  FROM information_schema.tables
  WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
  ORDER BY table_name;"

echo
echo "Restauração concluída. Compare as contagens acima com as do banco original e registre o resultado."

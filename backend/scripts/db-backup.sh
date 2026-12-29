#!/usr/bin/env bash
# Gera um backup completo do banco (formato custom do pg_dump, compactado) e confere se o arquivo é legível.
#
# Uso:   MIGRATE_DATABASE_URL="postgresql://..." ./scripts/db-backup.sh [pasta-de-destino]
# Requer: pg_dump e pg_restore (pacote postgresql-client, versão igual ou maior que a do servidor).
#
# Use a conexão DIRETA (a mesma da variável MIGRATE_DATABASE_URL), não a de pool.
# O arquivo gerado contém dados pessoais dos participantes: guarde fora do repositório e com acesso restrito.
set -euo pipefail

: "${MIGRATE_DATABASE_URL:?Defina MIGRATE_DATABASE_URL (conexão direta com o Postgres)}"

OUT_DIR="${1:-${BACKUP_DIR:-./backups}}"
mkdir -p "$OUT_DIR"

FILE="$OUT_DIR/pet-site-$(date -u +%Y%m%dT%H%M%SZ).dump"

echo "Gerando backup em $FILE ..."
pg_dump --format=custom --no-owner --no-privileges --file "$FILE" "$MIGRATE_DATABASE_URL"

# Confere que o arquivo não está corrompido e que contém tabelas
TABLES=$(pg_restore --list "$FILE" | grep -c " TABLE DATA " || true)
if [ "$TABLES" -eq 0 ]; then
  echo "ERRO: o backup não contém dados de nenhuma tabela." >&2
  rm -f "$FILE"
  exit 1
fi

SIZE=$(du -h "$FILE" | cut -f1)
echo "OK: $FILE ($SIZE, $TABLES tabelas com dados)"

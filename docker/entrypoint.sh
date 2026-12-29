#!/bin/sh
# Container başlangıcı (Coolify / docker-compose.demo.yml ortak). Uygulama eksik şemayla ayağa kalkmaz.
#   OTOMATIK_MIGRATION=evet (demo): bekleyen migration'lar uygulanır; başarısızsa `set -e` container'ı düşürür.
#   Aksi hâlde (varsayılan, canlı): migration uygulanmaz; şema güncel değilse ya da denetlenemezse container açılmaz.
#   Canlıda güncelleme yedekle birlikte elle yapılır: docs/RUNBOOK.md §2.4.
# Sonra Next, `exec` ile PID 1 olur (SIGTERM doğrudan ona gider).
set -e

if [ "${OTOMATIK_MIGRATION:-}" = "evet" ]; then
  echo "[entrypoint] prisma migrate deploy"
  node_modules/.bin/prisma migrate deploy
else
  echo "[entrypoint] prisma migrate status"
  if ! node_modules/.bin/prisma migrate status; then
    echo "[entrypoint] HATA: veritabanı şeması güncel değil ya da denetlenemedi; uygulama açılmadı."
    echo "[entrypoint] Önce yedekli güncelleme: npm run guncelle (docs/RUNBOOK.md §2.4)."
    exit 1
  fi
fi

echo "[entrypoint] next start 0.0.0.0:3000"
exec node_modules/.bin/next start -H 0.0.0.0 -p 3000

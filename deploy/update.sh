#!/bin/sh
# GitHub'dagi main tarmog'ida yangilik bo'lsa, serverdagi nusxani yangilab, konteynerlarni qayta yig'adi.
# Cron har 2 daqiqada ishga tushiradi (/etc/cron.d/enaee-update). Qo'lda: sh /opt/enaee-deck/deploy/update.sh
# .env va baza o'zgarmaydi. Yig'ish muvaffaqiyatsiz bo'lsa, eski versiya ishlab turadi va keyingi safar yana urinadi.
set -e
DIR=/opt/enaee-deck
cd "$DIR"
exec 9>/tmp/enaee-update.lock
flock -n 9 || exit 0

git fetch -q origin main
NEW=$(git rev-parse origin/main)
OLD=$(cat .deployed 2>/dev/null || true)
[ "$NEW" = "$OLD" ] && exit 0

echo "$(date '+%F %T') yangilanmoqda: $(git rev-parse --short origin/main) - $(git log -1 --format=%s origin/main)"
git reset -q --hard origin/main
if docker compose up -d --build >/tmp/enaee-update-build.log 2>&1; then
  docker compose restart proxy >/dev/null 2>&1 || true
  echo "$NEW" > .deployed
  echo "$(date '+%F %T') tayyor"
else
  echo "$(date '+%F %T') XATO: yig'ilmadi. Oxirgi qatorlar:"
  tail -15 /tmp/enaee-update-build.log
  exit 1
fi
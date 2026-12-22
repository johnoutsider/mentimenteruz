# Loyihani VPS ga ko'chirib, qayta yig'adi. Ishlatish (loyiha papkasida):  powershell -File deploy\push-vps.ps1
# Serverdagi .env va baza (tahrirlar, takliflar) o'zgarmaydi — faqat kod va rasmlar yangilanadi.
param(
  [string]$VpsHost = "root@194.5.152.235",
  [string]$Key = "$env:USERPROFILE\.ssh\reyting_vps",
  [string]$Dir = "/opt/enaee-deck"
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$tgz = Join-Path $env:TEMP "enaee-deck.tgz"
Push-Location $root
try {
  tar -czf $tgz --exclude=node_modules --exclude=.next --exclude=.env --exclude=manba --exclude=natijalar --exclude=*.pptx --exclude=backend/Enaee.Live/bin --exclude=backend/Enaee.Live/obj --exclude=tsconfig.tsbuildinfo .
} finally { Pop-Location }
scp -i $Key -o BatchMode=yes $tgz "${VpsHost}:$Dir/enaee-deck.tgz" | Out-Null
# Eski manba fayllari qolib ketmasin: kod papkalari tozalanadi, .env saqlanadi.
$remote = "set -e; cd $Dir; rm -rf app components lib slides public backend deploy tools; tar -xzf enaee-deck.tgz; rm enaee-deck.tgz; docker compose up -d --build 2>&1 | grep -E 'rror|Built|Started|failed' | tail -8; docker compose restart proxy >/dev/null 2>&1; sleep 6; curl -s -o /dev/null -w 'sayt: %{http_code}\n' http://127.0.0.1:8091/; curl -s -o /dev/null -w 'telefon sahifasi: %{http_code}\n' http://127.0.0.1:8091/j"
ssh -i $Key -o BatchMode=yes $VpsHost $remote
Remove-Item $tgz -ErrorAction SilentlyContinue

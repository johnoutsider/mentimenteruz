# O'zgarishlarni GitHub'ga yuboradi va serverni darhol yangilaydi.
# Ishlatish (loyiha papkasida):  powershell -File deploy\push-vps.ps1 -Message "nima o'zgardi"
# Server GitHub'ni har 2 daqiqada o'zi ham tekshiradi (deploy/update.sh, /etc/cron.d/enaee-update),
# shuning uchun oddiy `git push` ham yetarli — bu skript faqat kutmasdan yangilaydi va natijani ko'rsatadi.
# Serverdagi .env va baza (taqdimotlar, javoblar) o'zgarmaydi.
param(
  [string]$Message = "Yangilanish $(Get-Date -Format 'dd.MM.yyyy HH:mm')",
  [string]$VpsHost = "root@194.5.152.235",
  [string]$Key = "$env:USERPROFILE\.ssh\reyting_vps",
  [string]$Dir = "/opt/enaee-deck"
)
$root = Split-Path -Parent $PSScriptRoot
Push-Location $root
try {
  git add -A
  git diff --cached --quiet
  if ($LASTEXITCODE -ne 0) {
    git commit -q -m $Message
    if ($LASTEXITCODE -ne 0) { throw "Commit qilinmadi." }
  }
  git push -q origin main
  if ($LASTEXITCODE -ne 0) { throw "GitHub'ga yuborilmadi." }
  "GitHub: $(git log -1 --format='%h %s')"
} finally { Pop-Location }
$remote = "sh $Dir/deploy/update.sh; sleep 6; echo server: `$(cut -c1-7 $Dir/.deployed); curl -s -o /dev/null -w 'sayt: %{http_code}\n' http://127.0.0.1:8091/; curl -s -o /dev/null -w 'telefon sahifasi: %{http_code}\n' http://127.0.0.1:8091/j"
ssh -i $Key -o BatchMode=yes $VpsHost $remote
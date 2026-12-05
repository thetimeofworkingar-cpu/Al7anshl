param([string]$Root)
# يوقف البوت واللوحة: حسب المنافذ 3000 و 4001، وأي عملية node من مجلد المشروع
$ids = @()
try { $ids += (Get-NetTCPConnection -LocalPort 3000,4001 -State Listen -ErrorAction Stop).OwningProcess } catch {}
$ids += (Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -and $_.CommandLine.ToLower().Contains($Root.ToLower()) }).ProcessId
$ids | Sort-Object -Unique | ForEach-Object { Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue }

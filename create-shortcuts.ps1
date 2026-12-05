param([string]$Root, [string]$AutoStart)
$ws = New-Object -ComObject WScript.Shell
$launcher = "`"$Root\desktop\NEXUS ADMIN.vbs`""
function Make($path, $target, $arguments) {
  $s = $ws.CreateShortcut($path)
  $s.TargetPath = $target
  $s.Arguments = $arguments
  $s.WorkingDirectory = $Root
  $s.IconLocation = "$Root\desktop\nexus.ico"
  $s.Description = "NEXUS ADMIN"
  $s.Save()
}
$wscript = "$env:SystemRoot\System32\wscript.exe"
$desk = [Environment]::GetFolderPath('Desktop')
Make "$desk\NEXUS ADMIN.lnk" $wscript $launcher
Make "$([Environment]::GetFolderPath('Programs'))\NEXUS ADMIN.lnk" $wscript $launcher
Make "$desk\Stop NEXUS ADMIN.lnk" "$Root\desktop\stop.bat" ""
$startup = "$([Environment]::GetFolderPath('Startup'))\NEXUS ADMIN (background).lnk"
if ($AutoStart -eq 'Y') { Make $startup $wscript "$launcher /background" }
elseif (Test-Path $startup) { Remove-Item $startup }
Write-Host "Done."

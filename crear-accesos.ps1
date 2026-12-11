# Crea los accesos directos "Taller del gato" en el escritorio y en el menú Inicio.
$exe = Join-Path $PSScriptRoot 'dist\Taller del gato-win32-x64\Taller del gato.exe'
if (-not (Test-Path $exe)) { Write-Host "No encuentro $exe (primero empaquetá la app)"; exit 1 }
$ws = New-Object -ComObject WScript.Shell
foreach ($d in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
  $lnk = $ws.CreateShortcut((Join-Path $d 'Taller del gato.lnk'))
  $lnk.TargetPath = $exe
  $lnk.WorkingDirectory = Split-Path $exe
  $lnk.IconLocation = "$exe,0"
  $lnk.Description = 'El gato que muestra lo que hace Claude Code'
  $lnk.Save()
  Write-Host "Listo: $(Join-Path $d 'Taller del gato.lnk')"
}

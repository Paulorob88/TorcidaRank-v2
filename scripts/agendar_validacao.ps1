# Executa a validacao de bairros pendentes a cada 1 hora
# Execute: .\scripts\agendar_validacao.ps1

$logFile = "scripts\validacao_horaria_log.txt"

Write-Host "Iniciando agendamento de validacao horaria..." -ForegroundColor Cyan
Write-Host "Pressione Ctrl+C para parar."

while ($true) {
  $data = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
  Write-Host ""
  Write-Host "[$data] Executando validacao..." -ForegroundColor Yellow
  Add-Content $logFile "[$data] Iniciando validacao"

  Set-Location "C:\Users\Luciano\Documents\GitHub\TorcidaRank-app-v1"
  dart run scripts/validar_bairros_pendentes.dart

  $data = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
  Add-Content $logFile "[$data] Concluida"
  Write-Host "[$data] Concluida. Proxima em 1 hora." -ForegroundColor Green

  Start-Sleep -Seconds 3600
}

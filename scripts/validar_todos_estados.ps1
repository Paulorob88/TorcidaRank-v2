# Script PowerShell - executa validacao por estado
# Execucao diaria de um estado: .\scripts\validar_todos_estados.ps1 SP
# Execucao de todos os estados: .\scripts\validar_todos_estados.ps1

param(
  [string]$EstadoUnico = "",
  [int]$PausaEntreEstadosSegundos = 300
)

$estadosValidos = @(
  "SP", "RJ", "MG", "RS", "PR", "BA", "CE", "PE", "GO", "SC",
  "MA", "ES", "PB", "RN", "AL", "PI", "SE", "RO", "TO", "MT",
  "MS", "AM", "PA", "AC", "AP", "RR", "DF"
)

$repoRoot = Split-Path -Parent $PSScriptRoot
$logFile = Join-Path $PSScriptRoot "validacao_log.txt"

function Write-Marcador {
  param(
    [string]$Mensagem,
    [ConsoleColor]$Cor = [ConsoleColor]::White
  )

  $data = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
  $linha = "[$data] $Mensagem"
  Write-Host $linha -ForegroundColor $Cor
  Add-Content -LiteralPath $logFile -Value $linha
}

# Se passou estado especifico, processa apenas ele.
$estados = $estadosValidos
if (-not [string]::IsNullOrWhiteSpace($EstadoUnico)) {
  $uf = $EstadoUnico.Trim().ToUpperInvariant()
  if ($uf -notin $estadosValidos) {
    throw "Estado invalido: '$EstadoUnico'. Use uma UF valida (ex.: SP, RJ, MG...)."
  }
  $estados = @($uf)
}

Write-Marcador "Repositorio: $repoRoot" ([ConsoleColor]::DarkGray)
Write-Marcador "Log em arquivo: $logFile" ([ConsoleColor]::DarkGray)

Push-Location $repoRoot
try {
  foreach ($estado in $estados) {
    Write-Host ""
    Write-Marcador "===== Iniciando: $estado =====" ([ConsoleColor]::Cyan)

    # Mantem exibicao em tempo real no console E grava no arquivo.
    & dart run scripts/validar_estado.dart $estado 2>&1 | Tee-Object -FilePath $logFile -Append
    $exitCode = $LASTEXITCODE

    if ($exitCode -eq 0) {
      Write-Marcador "===== Concluido: $estado (exit=0) =====" ([ConsoleColor]::Green)
    } else {
      Write-Marcador "===== Falha: $estado (exit=$exitCode) =====" ([ConsoleColor]::Red)
      Write-Marcador "Continuando para o proximo estado..." ([ConsoleColor]::Yellow)
    }

    if ($estados.Count -gt 1 -and $estado -ne $estados[-1]) {
      Write-Marcador "Aguardando $PausaEntreEstadosSegundos segundos antes do proximo estado..." ([ConsoleColor]::Yellow)
      Start-Sleep -Seconds $PausaEntreEstadosSegundos
    }
  }
}
finally {
  Pop-Location
}

Write-Host ""
Write-Marcador "Validacao concluida!" ([ConsoleColor]::Green)

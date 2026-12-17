$ErrorActionPreference = 'Stop'
$compiler = Get-Command gcc -ErrorAction SilentlyContinue
if (-not $compiler) {
  Write-Error 'GCC was not found. Install MinGW-w64 or MSYS2, add its bin folder to PATH, then run this script again.'
  exit 1
}
$sources = @('main.c', 'huff.c', 'archive.c', 'util.c')
& $compiler.Source -std=c11 -O2 -D_POSIX_C_SOURCE=200809L @sources -o hcsv.exe
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Write-Host 'Built hcsv.exe from the project C sources.'

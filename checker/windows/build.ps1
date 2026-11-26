$ErrorActionPreference = 'Stop'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
$outDir = Join-Path $PSScriptRoot '../../tayo-web/public/checker'
New-Item -ItemType Directory -Force $outDir | Out-Null
$target = Join-Path $outDir 'TayoChecker.exe'
& $compiler /nologo /optimize+ /target:winexe /reference:System.Drawing.dll /reference:System.Windows.Forms.dll /reference:System.Web.Extensions.dll "/out:$target" (Join-Path $PSScriptRoot 'TayoChecker.cs') (Join-Path $PSScriptRoot 'Observations.cs')
if ($LASTEXITCODE -ne 0) { throw 'Checker build failed' }
$test = Start-Process -FilePath $target -ArgumentList '--self-test' -Wait -PassThru -WindowStyle Hidden
if ($test.ExitCode -ne 0) { throw 'Checker fixture test failed' }
if ($env:TAYO_SIGN_CERT_THUMBPRINT) {
    & signtool sign /fd SHA256 /tr http://timestamp.digicert.com /td SHA256 /sha1 $env:TAYO_SIGN_CERT_THUMBPRINT $target
    if ($LASTEXITCODE -ne 0) { throw 'Signing failed' }
}
Get-FileHash -Algorithm SHA256 $target | Select-Object Algorithm,Hash

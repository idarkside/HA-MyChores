# Makes build\local-addon\mychores_dev to copy into HA's /addons share.

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path $root "build\local-addon\mychores_dev"

if (Test-Path $out) { Remove-Item -Recurse -Force $out }
New-Item -ItemType Directory -Force (Join-Path $out "mychores") | Out-Null

foreach ($f in "config.yaml", "build.yaml", "Dockerfile", "DOCS.md", "CHANGELOG.md", "icon.png", "logo.png") {
  Copy-Item (Join-Path $root "mychores\$f") $out
}
Copy-Item -Recurse (Join-Path $root "mychores\translations") $out
Copy-Item (Join-Path $root "mychores\run.sh") (Join-Path $out "mychores\run.sh")

robocopy (Join-Path $root "app") (Join-Path $out "app") /E /NFL /NDL /NJH /NJS /NP `
  /XD node_modules .next data /XF .env .env.local .env.development.local .env.production.local secrets.json *.pem *.key | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Copying app/ failed (robocopy exit $LASTEXITCODE)" }

# own slug so it can sit beside the released one
$config = Join-Path $out "config.yaml"
$text = (Get-Content $config -Raw) `
  -replace '(?m)^name: MyChores$', 'name: MyChores (local build)' `
  -replace '(?m)^slug: mychores$', 'slug: mychores_dev' `
  -replace '(?m)^  3000/tcp: 28095$', '  3000/tcp: 28096' `
  -replace '(?m)^image: .*$', ''
# UTF-8, no BOM, LF
[IO.File]::WriteAllText($config, ($text -replace "`r`n", "`n"), (New-Object Text.UTF8Encoding $false))

Write-Host "Local add-on ready: $out"

param(
    [Parameter(Mandatory=$true)][string]$FrontendImage
)
$ErrorActionPreference = 'Stop'
$featureNamespace = 'dis-cmb-716155'
if ($FrontendImage -notmatch ':agentic-[0-9]+-[a-f0-9]+$') { throw 'Use the feature image tag printed by the branch pipeline.' }
$manifestPath = Join-Path $PSScriptRoot 'frontend.yaml'
$manifest = [System.IO.File]::ReadAllText($manifestPath).Replace('FRONTEND_FEATURE_IMAGE', $FrontendImage)
$manifest | oc apply -n $featureNamespace -f -
if ($LASTEXITCODE -ne 0) { throw 'Feature frontend apply failed.' }
oc rollout status deployment/orchestra-validation-frontend -n $featureNamespace --timeout=300s
if ($LASTEXITCODE -ne 0) { throw 'Feature frontend rollout failed.' }
oc get route orchestra-validation-frontend -n $featureNamespace

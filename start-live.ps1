$ErrorActionPreference = 'Stop'
$prior = [Environment]::GetEnvironmentVariable('CENTAUR_API_KEY', 'Process')
try {
    if ([string]::IsNullOrWhiteSpace($prior)) {
        $secret = Read-Host 'Centaur API key (hidden, current process only)' -AsSecureString
        if (-not $secret.Length) { throw 'A nonempty Centaur API key is needed.' }
        $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
        try {
            $env:CENTAUR_API_KEY = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
        } finally {
            [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
            $secret.Dispose()
        }
    }
    node (Join-Path $PSScriptRoot 'server.mjs')
} finally {
    [Environment]::SetEnvironmentVariable('CENTAUR_API_KEY', $prior, 'Process')
}

# Run from backend after building. This certificate is trusted only by the test process.
$ErrorActionPreference = 'Stop'
$directory = New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ('agentconnect-' + [guid]::NewGuid()))
$certificate = Join-Path $directory.FullName 'receiver.crt'
$key = Join-Path $directory.FullName 'receiver.key'
$config = Join-Path $directory.FullName 'openssl.cnf'
$original = $env:NODE_EXTRA_CA_CERTS
try {
    Set-Content -LiteralPath $config -Value @('[req]', 'distinguished_name=dn', '[dn]') -Encoding Ascii
    openssl req -config $config -x509 -newkey rsa:2048 -nodes -days 1 -subj '/CN=receiver.test' -addext 'subjectAltName=DNS:receiver.test' -keyout $key -out $certificate
    if ($LASTEXITCODE -ne 0) { throw 'Could not create local test certificate' }
    $env:NODE_EXTRA_CA_CERTS = $certificate
    node tests/verification/https.cjs $key
    if ($LASTEXITCODE -ne 0) { throw 'Webhook verification failed' }
} finally {
    $env:NODE_EXTRA_CA_CERTS = $original
    foreach ($file in @($key, $certificate, $config, $directory.FullName)) {
        if (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file -Force }
    }
}

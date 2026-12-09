param([switch]$ReadToken)
$ErrorActionPreference = 'Stop'
$folder = Join-Path $env:USERPROFILE '.glitch'
$vault = Join-Path $folder 'dot-slack-token.dpapi'
$route = Join-Path $folder 'dot-slack.json'
if ($ReadToken) {
  if (Test-Path -LiteralPath $vault -PathType Leaf) {
    $secure = Get-Content -LiteralPath $vault -Raw | ConvertTo-SecureString
    [Console]::Write(([PSCredential]::new('Slack', $secure)).GetNetworkCredential().Password)
  }
  exit
}
Write-Host 'En tu app de Slack: OAuth & Permissions > User Token Scopes.'
Write-Host 'Agrega chat:write, groups:read y groups:history. Luego Reinstall to Workspace.'
$secure = Read-Host 'User OAuth Token (campo privado)' -AsSecureString
$token = ([PSCredential]::new('Slack', $secure)).GetNetworkCredential().Password.Trim()
if ($token -notmatch '^xoxp-[A-Za-z0-9-]+$') { throw 'Ese no es un User OAuth Token de Slack.' }
$headers = @{Authorization=('Bearer '+$token)}
$auth = Invoke-RestMethod -Method Get -Uri 'https://slack.com/api/auth.test' -Headers $headers -MaximumRedirection 0
if (!$auth.ok -or $auth.user_id -notmatch '^[UW][A-Z0-9]+$' -or $auth.team_id -notmatch '^T[A-Z0-9]+$') {throw 'Slack no confirmó la identidad.'}
if (Test-Path -LiteralPath $route -PathType Leaf) {
  $cfg=Get-Content -LiteralPath $route -Raw | ConvertFrom-Json
  if ($cfg.owner -ne $auth.user_id -or $cfg.team -ne $auth.team_id) {throw 'El token no pertenece a la cuenta y espacio instalados.'}
  $channelId=$cfg.channel
  $dotId=$cfg.dot
} else {
  $url=Read-Host 'Pega el enlace de tu canal privado de Slack, o su ID'
  $match=[regex]::Match($url,'(?:^|/)([CG][A-Z0-9]{5,})(?:$|[/?])')
  if (!$match.Success) {throw 'No pude identificar el ID del canal privado.'}
  $channelId=$match.Groups[1].Value
  $dotId=(Read-Host 'ID del usuario del ChatGPT DOT en Slack').Trim()
}
if ($channelId -notmatch '^[CG][A-Z0-9]+$' -or $dotId -notmatch '^[UW][A-Z0-9]+$' -or $dotId -eq $auth.user_id) {throw 'Identificadores de Slack inválidos.'}
$info = Invoke-RestMethod -Method Get -Uri ('https://slack.com/api/conversations.info?channel='+$channelId) -Headers $headers -MaximumRedirection 0
if (!$info.ok -or !$info.channel.is_private -or $info.channel.is_shared -or !$info.channel.is_member -or $info.channel.id -ne $channelId) {throw 'No se confirmó el canal privado. Verifica groups:read.'}
$members = Invoke-RestMethod -Method Get -Uri ('https://slack.com/api/conversations.members?limit=100&channel='+$channelId) -Headers $headers -MaximumRedirection 0
if (!$members.ok -or @($members.members).Count -ne 2 -or ($members.members -notcontains $auth.user_id) -or ($members.members -notcontains $dotId) -or $members.response_metadata.next_cursor) {throw 'El canal solo puede contenerte a ti y al Dot.'}
$history = Invoke-RestMethod -Method Get -Uri ('https://slack.com/api/conversations.history?limit=1&channel='+$channelId) -Headers $headers -MaximumRedirection 0
if (!$history.ok) {throw 'Falta groups:history. No se guardó el token.'}
if (!(Test-Path -LiteralPath $folder -PathType Container)) {[void][IO.Directory]::CreateDirectory($folder)}
$verified=ConvertTo-SecureString -String $token -Force -AsPlainText
[IO.File]::WriteAllText($vault,($verified | ConvertFrom-SecureString))
[IO.File]::WriteAllText($route,(@{channel=$channelId;dot=$dotId;owner=$auth.user_id;team=$auth.team_id}|ConvertTo-Json),[Text.UTF8Encoding]::new($false))
Write-Host 'Autorización guardada. Prueba: glitch dot ask "ping"'

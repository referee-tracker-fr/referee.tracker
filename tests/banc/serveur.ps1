param([string]$Racine, [string]$Banc, [int]$Port = 8791)
$types = @{ ".html" = "text/html; charset=utf-8"; ".js" = "text/javascript; charset=utf-8"; ".css" = "text/css; charset=utf-8"; ".json" = "application/json"; ".png" = "image/png"; ".svg" = "image/svg+xml"; ".woff2" = "font/woff2" }
$l = New-Object System.Net.HttpListener
$l.Prefixes.Add("http://localhost:$Port/")
$l.Start()
Write-Host "Serveur de test sur http://localhost:$Port/"
while ($l.IsListening) {
  $ctx = $l.GetContext()
  $chemin = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)
  if ($chemin -eq "/") { $chemin = "/index.html" }
  if ($chemin -eq "/banc.html") {
    # L'app normale, avec le faux serveur chargé avant tout le reste (saison inventée, aucun appel réel).
    $txt = [IO.File]::ReadAllText((Join-Path $Racine "index.html"), [Text.Encoding]::UTF8)
    $txt = $txt.Replace('<script src="./rt-garde.js', '<script src="/__test/faux-serveur.js"></script>' + "`n  " + '<script src="./rt-garde.js')
    $o = [Text.Encoding]::UTF8.GetBytes($txt)
    $ctx.Response.ContentType = "text/html; charset=utf-8"
    $ctx.Response.Headers.Add("Cache-Control", "no-store")
    $ctx.Response.OutputStream.Write($o, 0, $o.Length)
    $ctx.Response.Close()
    continue
  }
  if ($chemin.StartsWith("/__test/")) { $f = Join-Path $Banc ($chemin.Substring(8)) } else { $f = Join-Path $Racine ($chemin.TrimStart("/")) }
  $plein = [IO.Path]::GetFullPath($f)
  $ok = ($plein.StartsWith([IO.Path]::GetFullPath($Racine)) -or $plein.StartsWith([IO.Path]::GetFullPath($Banc))) -and (Test-Path $plein -PathType Leaf)
  if ($ok) {
    $o = [IO.File]::ReadAllBytes($plein)
    $ext = [IO.Path]::GetExtension($plein).ToLower()
    $ctx.Response.ContentType = $(if ($types.ContainsKey($ext)) { $types[$ext] } else { "application/octet-stream" })
    $ctx.Response.Headers.Add("Cache-Control", "no-store")
    $ctx.Response.OutputStream.Write($o, 0, $o.Length)
  } else { $ctx.Response.StatusCode = 404 }
  $ctx.Response.Close()
}

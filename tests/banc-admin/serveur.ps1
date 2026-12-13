param([string]$Racine = ".", [string]$Banc = "tests/banc-admin", [int]$Port = 8810)
# Serveur de test de l'ADMIN : sert le dépôt tel quel, et /banc-admin.html = admin.html avec le faux serveur chargé en premier.
$Racine = [IO.Path]::GetFullPath($Racine); $Banc = [IO.Path]::GetFullPath($(if ([IO.Path]::IsPathRooted($Banc)) { $Banc } else { Join-Path $Racine $Banc }))
$types = @{ ".html" = "text/html; charset=utf-8"; ".js" = "text/javascript; charset=utf-8"; ".css" = "text/css; charset=utf-8"; ".json" = "application/json"; ".png" = "image/png"; ".svg" = "image/svg+xml"; ".woff2" = "font/woff2" }
$l = New-Object System.Net.HttpListener
$l.Prefixes.Add("http://localhost:$Port/")
$l.Start()
Write-Host "Banc admin sur http://localhost:$Port/banc-admin.html"
while ($l.IsListening) {
  $ctx = $l.GetContext()
  try {
    $chemin = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)
    if ($chemin -eq "/" -or $chemin -eq "/banc-admin.html") {
      $txt = [IO.File]::ReadAllText((Join-Path $Racine "admin.html"), [Text.Encoding]::UTF8)
      $txt = $txt.Replace('<script src="./rt-garde.js', '<script src="/__test/faux-boutique.js"></script><script src="/__test/faux-admin.js"></script><script src="/__test/controle.js"></script>' + "`n  " + '<script src="./rt-garde.js')
      $o = [Text.Encoding]::UTF8.GetBytes($txt)
      $ctx.Response.ContentType = "text/html; charset=utf-8"
      $ctx.Response.Headers.Add("Cache-Control", "no-store")
      $ctx.Response.OutputStream.Write($o, 0, $o.Length)
      continue
    }
    if ($chemin.StartsWith("/__test/")) { $f = Join-Path $Banc ($chemin.Substring(8)) } else { $f = Join-Path $Racine ($chemin.TrimStart("/")) }
    $plein = [IO.Path]::GetFullPath($f)
    $ok = ($plein.StartsWith($Racine) -or $plein.StartsWith($Banc)) -and (Test-Path $plein -PathType Leaf)
    if ($ok) {
      $o = [IO.File]::ReadAllBytes($plein)
      $ext = [IO.Path]::GetExtension($plein).ToLower()
      $ctx.Response.ContentType = $(if ($types.ContainsKey($ext)) { $types[$ext] } else { "application/octet-stream" })
      $ctx.Response.Headers.Add("Cache-Control", "no-store")
      $ctx.Response.OutputStream.Write($o, 0, $o.Length)
    } else { $ctx.Response.StatusCode = 404 }
  } catch { $ctx.Response.StatusCode = 500 } finally { $ctx.Response.Close() }
}

$WshShell = New-Object -ComObject WScript.Shell
$Shortcut = $WshShell.CreateShortcut("C:\Users\water\Desktop\Raindrop.lnk")
$Shortcut.TargetPath = "C:\Users\water\Raindrop\node_modules\electron\dist\electron.exe"
$Shortcut.Arguments = "."
$Shortcut.WorkingDirectory = "C:\Users\water\Raindrop"
$Shortcut.IconLocation = "C:\Users\water\Raindrop\node_modules\electron\dist\electron.exe"
$Shortcut.Save()
"SHORTCUT_OK" | Out-File -FilePath "C:\Users\water\Raindrop\shortcut.log"

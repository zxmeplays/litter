@echo off
title Litter
cd /d "%~dp0"
echo Starting Litter. Keep this window open; press Ctrl+C to stop.
start "" /min powershell -NoProfile -Command "for($i=0;$i -lt 60;$i++){try{Invoke-WebRequest -UseBasicParsing http://localhost:5173/api/health/live|Out-Null;Start-Process http://localhost:5173;break}catch{Start-Sleep 1}}"
call npx -y pnpm@9.12.0 local
pause

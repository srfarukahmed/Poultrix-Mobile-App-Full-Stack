@echo off
setlocal
cd /d "%~dp0backend"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js LTS first.
  pause
  exit /b 1
)
if not exist node_modules\express\package.json (
  call npm ci
  if errorlevel 1 exit /b 1
)
call npm run setup:env
echo MongoDB Atlas or a running replica set must match backend\.env.
call npm run build
if errorlevel 1 exit /b 1
call npm start
pause

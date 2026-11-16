@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js LTS, then run this file again.
  pause
  exit /b 1
)
node -e "const lock=require('./package-lock.json');process.exit(['expo','expo-location','expo-print','pdfmake','react-native','react'].every(p=>require(p+'/package.json').version===lock.packages['node_modules/'+p].version)?0:1)" >nul 2>nul
if errorlevel 1 (
  echo Installing matching Expo SDK 58 dependencies...
  call npm ci
  if errorlevel 1 (
    echo Installation failed. Check your internet connection and Node.js version.
    pause
    exit /b 1
  )
)
echo Starting Poultrix. Press w for the web preview.
call npm start
pause

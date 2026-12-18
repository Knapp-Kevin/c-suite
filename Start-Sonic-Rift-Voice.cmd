@echo off
setlocal
cd /d "%~dp0"
rem Optional local voice for C-Suite: Sonic Rift's speech API with Kokoro-82M on 127.0.0.1:8765.
if not defined SONIC_RIFT_HOME set "SONIC_RIFT_HOME=C:\dev\mythologiq\sonic-rift\sr-main"
set "SR_PYTHON=%SONIC_RIFT_HOME%\engines\kokoro\.venv\Scripts\python.exe"
if not exist "%SR_PYTHON%" (
  echo Sonic Rift's Kokoro engine environment was not found at:
  echo   %SR_PYTHON%
  echo Set SONIC_RIFT_HOME to your Sonic Rift checkout, or see docs\qualification\voice-admission-brief.md.
  pause
  exit /b 1
)
set "TOKEN_FILE=%~dp0local\sonic-rift\api-token"
if not exist "%TOKEN_FILE%" (
  if not exist "%~dp0local\sonic-rift" mkdir "%~dp0local\sonic-rift"
  powershell -NoProfile -Command "$b=New-Object byte[] 32;[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b);[IO.File]::WriteAllText('%TOKEN_FILE%',([Convert]::ToBase64String($b).TrimEnd('=').Replace('+','-').Replace('/','_')))"
)
"%SR_PYTHON%" -I "%~dp0tools\sonic-rift-kokoro-host.py" --sonic-rift "%SONIC_RIFT_HOME%" --token-file "%TOKEN_FILE%"
set "EXIT_CODE=%ERRORLEVEL%"
if not "%EXIT_CODE%"=="0" pause
exit /b %EXIT_CODE%

@echo off
echo Configurando acceso externo para el servidor...
echo.

echo Abriendo puerto 3002 en el firewall de Windows...
netsh advfirewall firewall add rule name="Node.js Server Port 3002" dir=in action=allow protocol=TCP localport=3002

if %ERRORLEVEL% EQU 0 (
    echo.
    echo ✅ Puerto 3002 abierto exitosamente!
    echo.
    echo Ahora puedes acceder al servidor desde otras computadoras en tu red local.
    echo.
    echo Instrucciones:
    echo 1. Asegúrate de que ambas computadoras estén en la misma red WiFi/ethernet
    echo 2. Encuentra tu IP local con el comando: ipconfig
    echo 3. Desde la otra computadora, navega a: http://[TU_IP_LOCAL]:3002
    echo.
    echo Ejemplo: http://192.168.1.100:3002
    echo.
    echo Presiona cualquier tecla para reiniciar el servidor con la nueva configuración...
    pause > nul
    
    echo.
    echo Reiniciando el servidor...
    cd /d "%~dp0"
    taskkill /F /IM node.exe 2>nul
    timeout /t 2 /nobreak > nul
    start cmd /k "node server.js"
) else (
    echo.
    echo ❌ Error al abrir el puerto. Ejecuta como administrador.
    pause
)
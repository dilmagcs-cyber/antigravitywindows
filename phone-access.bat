@echo off
echo ========================================
echo   CONFIGURACIÓN DE ACCESO EXTERNO
echo ========================================
echo.

echo 1. TIPO DE CONEXIÓN ACTUAL:
ipconfig | findstr "IPv4"
echo.

echo 2. ABRIENDO PUERTOS EN FIREWALL...
netsh advfirewall firewall delete rule name="Node.js Server Port 3002" >nul 2>&1
netsh advfirewall firewall delete rule name="Vite Dev Server Port 5173" >nul 2>&1

netsh advfirewall firewall add rule name="Node.js Server Port 3002" dir=in action=allow protocol=TCP localport=3002 >nul
netsh advfirewall firewall add rule name="Vite Dev Server Port 5173" dir=in action=allow protocol=TCP localport=5173 >nul

if %ERRORLEVEL% EQU 0 (
    echo    ✅ Puertos abiertos correctamente
) else (
    echo    ❌ Error al abrir puertos - Ejecuta como administrador
)
echo.

echo 3. INFORMACIÓN DE ACCESO:
echo    ========================
echo.
echo    Para acceso LOCAL (misma red):
for /f "tokens=2 delims=:" %%i in ('ipconfig ^| findstr "IPv4"') do (
    echo    • Desde PC: http://localhost:5173
    echo    • Desde teléfono: http://%%i:5173
)
echo.

echo 4. INSTRUCCIONES PARA ACCEDER DESDE TELÉFONO:
echo    ========================================
echo    • Asegúrate de que tu teléfono esté conectado a la MISMA WiFi
echo    • O si estás usando hotspot del PC, conéctate a ese hotspot
echo    • Abre el navegador y usa la dirección que aparece arriba
echo    • Si no funciona, prueba con: http://192.168.137.241:5173
echo.

echo 5. SOLUCIÓN DE PROBLEMAS:
echo    =====================
echo    • Si dice "No se puede acceder":
echo      - Verifica que teléfono y PC estén en la misma red
echo      - Desactiva VPN en el teléfono
echo      - Reinicia el WiFi del teléfono
echo    • Si sigue sin funcionar, ejecuta este script como administrador
echo.

echo 6. INICIANDO SERVIDORES...
echo    =======================
taskkill /F /IM node.exe >nul 2>&1
timeout /t 2 /nobreak >nul

echo Iniciando servidor API...
start /min cmd /c "node server.js"
timeout /t 3 /nobreak >nul

echo Iniciando servidor de desarrollo...
start /min cmd /c "npm run dev"
timeout /t 3 /nobreak >nul

echo.
echo    ✅ Servidores iniciados!
echo    Espera 5 segundos y prueba la conexión...
timeout /t 5 /nobreak >nul

echo.
echo    RECUERDA: Accede desde el teléfono usando la dirección IPv4
echo    http://192.168.137.241:5173
echo.

pause
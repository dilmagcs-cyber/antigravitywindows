@echo off
echo ========================================
echo   ESTADO DEL SISTEMA
echo ========================================
echo.

echo 1. VERIFICANDO SERVIDORES...
netstat -ano | findstr ":3002" > nul
if %ERRORLEVEL% EQU 0 (
    echo    ✅ Servidor API corriendo en puerto 3002
) else (
    echo    ❌ Servidor API NO encontrado
)

netstat -ano | findstr ":5173" > nul
if %ERRORLEVEL% EQU 0 (
    echo    ✅ Servidor de desarrollo corriendo en puerto 5173
) else (
    echo    ❌ Servidor de desarrollo NO encontrado
)
echo.

echo 2. INFORMACIÓN DE ACCESO:
for /f "tokens=2 delims=:" %%i in ('ipconfig ^| findstr "IPv4"') do (
    echo    📍 IP Local: %%i
    echo    🔗 Acceso local: http://localhost:5173
    echo    🌐 Acceso externo: http://%%i:5173
)
echo.

echo 3. CARACTERÍSTICAS DISPONIBLES:
echo    ✅ Ventanas maximizables (cubre todo el escritorio)
echo    ✅ Botón de fullscreen del navegador
echo    ✅ Taskbar responsive (horizontal/vertical)
echo    ✅ Chat con burbujas móviles y contadores
echo    ✅ Explorador de archivos con redimensionamiento
echo    ✅ Sistema de chat en tiempo real
echo.

echo 4. PASOS PARA PROBAR:
echo    ==================
echo    1. Abre: http://localhost:5173
echo    2. Prueba maximizar las ventanas (botón □)
echo    3. Prueba el fullscreen (botón ⛶)
echo    4. Reduce la ventana a <= 768px para ver modo móvil
echo    5. Prueba el chat con los mensajes en tiempo real
echo.

echo 5. SI LA PÁGINA ESTÁ EN BLANCO:
echo    ============================
echo    • Espera unos segundos (hot reload)
echo    • Refresca con F5 o Ctrl+R
echo    • Abre la consola del navegador (F12) para ver errores
echo    • Si persiste, reinicia los servidores:
echo      - taskkill /F /IM node.exe
echo      - npm run dev
echo      - start cmd /k "node server.js"
echo.

pause
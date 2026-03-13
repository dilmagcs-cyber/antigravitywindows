@echo off
echo Abriendo puertos para acceso externo...
echo.

echo Abriendo puerto 3002 (API Server)...
netsh advfirewall firewall add rule name="Node.js Server Port 3002" dir=in action=allow protocol=TCP localport=3002

echo Abriendo puerto 5174 (Development Server)...
netsh advfirewall firewall add rule name="Vite Dev Server Port 5174" dir=in action=allow protocol=TCP localport=5174

echo.
echo ✅ Puertos abiertos exitosamente!
echo.
echo Ahora puedes acceder desde otras computadoras con:
echo   Frontend: http://192.168.137.241:5174
echo   API: http://192.168.137.241:3002
echo.
pause
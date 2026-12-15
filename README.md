# Hexguard
Bot de auditoría de seguridad de Discord, solo lectura.

Requiere Node.js 20+, bot de Discord y Server Members Intent activado. Presence Intent es opcional para la detección offline.

Copia .env.example a .env y define DISCORD_TOKEN, CLIENT_ID y GUILD_ID. Nunca subas el token.

```sh
npm install
npm run typecheck && npm test && npm run build
npm run deploy:dev # registro inmediato en GUILD_ID
npm run deploy:global # registro global, propagación gradual
npm run dev
```

/audit requiere Gestionar servidor. Reglas v0.1.0: bots con Administrator; roles gestionados de bots por encima del admin humano superior; @everyone peligroso; canales staff expuestos (heurística de nombre); exceso/solapamiento de bots; bots offline (Presence Intent); nivel de verificación. Discord no permite consultar comandos de otras aplicaciones; openStaffCommands se aplaza a v0.2. La auditoría no modifica ni almacena datos.

## Ejecutar en Windows con PM2

Requisitos: Node.js 20+ y PowerShell. Ejecuta los comandos desde la carpeta del proyecto.

1. Instala PM2 y el complemento de inicio de Windows:

   ```powershell
   npm install -g pm2
   npm install -g pm2-windows-startup
   ```

2. Crea el archivo `.env` junto a `package.json` (no dentro de `dist`) y configura `DISCORD_TOKEN`, `CLIENT_ID` y, si corresponde, `GUILD_ID`. No compartas ni subas ese archivo.

3. Compila y arranca Hexguard:

   ```powershell
   npm install
   npm run build
   pm2 start dist/index.js --name hexguard
   pm2 save
   ```

4. Registra PM2 para iniciar con Windows y restaurar los procesos guardados:

   ```powershell
   pm2-startup install
   pm2 save
   ```

   Si el equipo solicita permisos elevados, vuelve a ejecutar PowerShell como administrador para instalar el inicio automático. Comprueba el estado con `pm2 status`.

### Plan B: Programador de tareas de Windows

Si `pm2-windows-startup` no funciona en tu versión de Windows:

1. Abre **Programador de tareas** y crea una tarea (no una tarea básica).
2. Marca **Ejecutar tanto si el usuario inició sesión como si no** y **Ejecutar con los privilegios más altos** si tu política lo permite.
3. En **Desencadenadores**, selecciona **Al iniciar el sistema** (o al iniciar sesión si prefieres ejecución ligada al usuario).
4. En **Acciones**, selecciona **Iniciar un programa**:
   - Programa: la ruta absoluta de `pm2.cmd` (localízala con `Get-Command pm2` en PowerShell).
   - Argumentos: ` resurrect`
   - Iniciar en: la carpeta del proyecto.
5. Guarda los procesos con `pm2 save` desde la misma cuenta de Windows que ejecutará la tarea.

### Estado, reinicio y logs

```powershell
pm2 status
pm2 restart hexguard
pm2 logs hexguard
pm2 save
```

Los logs de PM2 se guardan por defecto en `%USERPROFILE%\.pm2\logs`. Para consultar la ruta de la cuenta activa:

```powershell
$env:USERPROFILE
Get-ChildItem "$env:USERPROFILE\.pm2\logs"
```

El archivo `.env` debe permanecer junto a `package.json`; PM2 debe iniciar el proceso con la carpeta del proyecto como directorio de trabajo. Protege los logs y el archivo `.env` con los permisos de Windows adecuados.

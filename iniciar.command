#!/bin/bash
# Doble clic en Mac. En Linux: ./iniciar.command
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Falta Node.js. Descarga la versión LTS en https://nodejs.org, instálala y vuelve a abrir este archivo."
  read -r -p "Pulsa Intro para cerrar."
  exit 1
fi
# caffeinate evita que el Mac se duerma y deje a todos sin servidor.
if command -v caffeinate >/dev/null 2>&1; then
  exec caffeinate -i node server.js
fi
exec node server.js

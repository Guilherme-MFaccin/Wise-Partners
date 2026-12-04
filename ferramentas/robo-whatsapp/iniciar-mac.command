#!/bin/bash
cd "$(dirname "$0")"
if [ ! -d node_modules ]; then
  echo "Instalando na primeira vez, aguarde..."
  npm install --omit=dev
fi
node index.mjs

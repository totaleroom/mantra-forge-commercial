#!/bin/sh
set -e

mkdir -p /app/data

if [ -f "./node_modules/prisma/build/index.js" ]; then
  node ./node_modules/prisma/build/index.js db push --skip-generate
elif [ -x "./node_modules/.bin/prisma" ]; then
  ./node_modules/.bin/prisma db push --skip-generate
else
  npx prisma db push --skip-generate
fi

exec node dist-server/server/index.js

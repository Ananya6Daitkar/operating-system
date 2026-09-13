#!/bin/sh
set -eu

if [ ! -f dist/sharednet-message-handler.js ]; then
  npm run build --silent >&2
fi

exec node dist/sharednet-message-handler.js

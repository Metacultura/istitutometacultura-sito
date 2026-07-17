#!/usr/bin/env bash
# Starts the Encore watcher: rebuilds public/build/ automatically whenever
# assets/styles/* or templates/* change. Log: ~/.riteflow-watch.log
# Used by the user crontab (@reboot) and manually after `kill`-ing a stale one.
cd "$(dirname "$0")/.." || exit 1

NODEBIN=$(ls -d "$HOME"/.nvm/versions/node/v22*/bin 2>/dev/null | sort -V | tail -1)
if [ -z "$NODEBIN" ]; then
    echo "Node 22 not found under ~/.nvm — run: nvm install 22" >&2
    exit 1
fi

export PATH="$NODEBIN:$PATH"
exec npm run watch

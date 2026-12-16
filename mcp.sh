#!/bin/zsh -f
export PATH="${PATH}:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin"
set -eu
base="${0:A:h}"
if [[ "${1:-}" == "--config" ]]; then
  shift
  exec node "$base/MCP/config.cjs" "$@"
fi
exec node "$base/MCP/server.cjs" "$@"

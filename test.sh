#!/bin/zsh -f
export PATH="${PATH}:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin"
set -euo pipefail
cd "$(dirname "$0")"
export DOMU_LANGUAGE=zh
mkdir -p work/verify
exec > >(tee work/tests.log) 2>&1
echo "Domu · 本地验收"
date '+%Y-%m-%d %H:%M:%S %Z'
app="${DOMU_DEST:-$PWD/Domu.app}"
if [[ -n "${DOMU_TEST_APP:-}" ]]; then
  export DOMU_DEST="$DOMU_TEST_APP"
  app="$DOMU_DEST"
  export DOMU_MCP="$app/Contents/MacOS/domu-mcp"
  test -x "$DOMU_MCP"
  codesign --verify --deep --strict "$app"
else
  ./build.sh
fi
for source in Web/*.js MCP/*.cjs MCP/*.js; do node --check "$source"; done
node --test Tests/*.test.js
/usr/bin/python3 -B Tests/fixture.py
node Tests/advanced.cjs
cp Tests/legacy.branchmap work/verify/legacy.branchmap
/usr/bin/python3 -B Tests/mcp_e2e.py > work/mcp-initial.log
"$app/Contents/MacOS/Domu" --self-test --lang zh
"$app/Contents/MacOS/Domu" --self-test --lang en
/usr/bin/python3 -B Tests/live_e2e.py "$app/Contents/MacOS/Domu"
/usr/bin/python3 -B Tests/mcp_e2e.py --with-app
swiftc -swift-version 5 -module-cache-path "$PWD/work/cache" Source/Files.swift Tests/Verify.swift -o work/verifyFiles
work/verifyFiles
/usr/bin/python3 -B Tests/verify.py
if [[ "${1:-}" == "--codex" ]]; then
  /usr/bin/python3 -B Tests/codex_e2e.py
fi
echo "所有自动检查已通过。"

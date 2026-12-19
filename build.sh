#!/bin/zsh -f
set -eu
cd "$(dirname "$0")"
mkdir -p work
if [[ "${1:-}" == "--standalone" ]]; then
  : "${DOMU_DEST:=$PWD/work/Domu.app}"
else
  mkdir -p Maps
fi
stage=$(mktemp -d "$PWD/work/pack.XXXXXX")
dest="$stage/Domu.app"
mkdir -p work/{Mark.iconset,cache} "$dest/Contents/"{MacOS,Resources}
if [[ ! -f work/Mark.icns || Source/Icon.swift -nt work/Mark.icns || Branding/Domu.svg -nt work/Mark.icns ]]; then
  swiftc -module-cache-path "$PWD/work/cache" Source/Icon.swift -o work/icon
  work/icon work/Mark.iconset
  iconutil --convert icns work/Mark.iconset -o work/Mark.icns
fi
if [[ "${1:-}" == "--standalone" ]]; then
  mkdir -p "$dest/Contents/Resources/"{MCP,Help/MCP,Help/docs}
  cp MCP/{tools.cjs,protocol.cjs,native.js} "$dest/Contents/Resources/MCP/"
  cp MCP/README*.md "$dest/Contents/Resources/Help/MCP/"
  cp docs/limitations*.md docs/testing.md "$dest/Contents/Resources/Help/docs/"
  for doc in "$dest/Contents/Resources/Help/"{MCP,docs}/*.md; do
    sed -i '' 's|](\.\./README|](https://github.com/H8AB/Domu/blob/v1.3.1/README|g' "$doc"
  done
  cp LICENSE "$dest/Contents/Resources/Help/"
  cp Packaging/Install.txt "$dest/Contents/Resources/Help/"
  for cpu in arm64 x86_64; do
    flags=(-target "$cpu-apple-macosx14.0" -O -swift-version 5 -module-cache-path "$PWD/work/cache" -file-prefix-map "$PWD=.")
    swiftc "${flags[@]}" -D STANDALONE Source/{Files,Menus,Semantic,Live,PDFText,main}.swift -o "$stage/Domu.$cpu"
    swiftc "${flags[@]}" -parse-as-library Source/Agent.swift -o "$stage/domu-mcp.$cpu"
  done
  for name in Domu domu-mcp; do
    lipo -create "$stage/$name.arm64" "$stage/$name.x86_64" -output "$dest/Contents/MacOS/$name"
    rm "$stage/$name.arm64" "$stage/$name.x86_64"
    lipo "$dest/Contents/MacOS/$name" -verify_arch arm64 x86_64
  done
  codesign --force --sign - --identifier io.github.H8AB.Domu.mcp "$dest/Contents/MacOS/domu-mcp"
else
  swiftc -target "$(uname -m)-apple-macosx14.0" -module-cache-path "$PWD/work/cache" -swift-version 5 -O Source/{Files,Menus,Semantic,Live,PDFText,main}.swift -o work/Domu
  cp work/Domu "$dest/Contents/MacOS/"
fi
cp Source/Info.plist "$dest/Contents/"
cp Web/*.js Web/ui.css Web/index.html Localization/en.json Branding/Domu.svg work/Mark.icns "$dest/Contents/Resources/"
for lang in en zh-Hans; do
  mkdir -p "$dest/Contents/Resources/$lang.lproj"
  cp "Localization/$lang.strings" "$dest/Contents/Resources/$lang.lproj/InfoPlist.strings"
done
plutil -lint "$dest/Contents/Info.plist"
codesign --force --sign - "$dest"
codesign --verify --deep --strict "$dest"
final="${DOMU_DEST:-$PWD/Domu.app}"
/usr/bin/python3 - "$dest" "$final" <<'PY'
import ctypes,os,sys
a,b=sys.argv[1:]
if os.path.exists(b):
 assert not os.path.islink(b) and os.path.isfile(b+'/Contents/MacOS/Domu')
 lib=ctypes.CDLL(None,use_errno=True)
 if lib.renamex_np(os.fsencode(a),os.fsencode(b),2)!=0:raise OSError(ctypes.get_errno(),'无法原子替换应用')
 os.rename(a,os.path.dirname(a)+'/previous.bundle')
else:
 os.rename(a,b)
 os.rmdir(os.path.dirname(a))
PY
echo "已构建 $final"

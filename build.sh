#!/bin/zsh -f
set -eu
cd "$(dirname "$0")"
mkdir -p work Maps
stage=$(mktemp -d "$PWD/work/pack.XXXXXX")
dest="$stage/Domu.app"
mkdir -p work/{Mark.iconset,cache} "$dest/Contents/"{MacOS,Resources}
if [[ ! -f work/Mark.icns || Source/Icon.swift -nt work/Mark.icns || Branding/Domu.svg -nt work/Mark.icns ]]; then
  swiftc -module-cache-path "$PWD/work/cache" Source/Icon.swift -o work/icon
  work/icon work/Mark.iconset
  iconutil --convert icns work/Mark.iconset -o work/Mark.icns
fi
swiftc -module-cache-path "$PWD/work/cache" -swift-version 5 -O Source/{Files,Menus,Semantic,Live,main}.swift -o work/Domu
cp work/Domu "$dest/Contents/MacOS/"
cp Source/Info.plist "$dest/Contents/"
cp Web/* Localization/en.json Branding/Domu.svg work/Mark.icns "$dest/Contents/Resources/"
for lang in en zh-Hans; do
  mkdir -p "$dest/Contents/Resources/$lang.lproj"
  cp "Localization/$lang.strings" "$dest/Contents/Resources/$lang.lproj/InfoPlist.strings"
done
plutil -lint "$dest/Contents/Info.plist"
codesign --force --sign - "$dest"
codesign --verify --strict "$dest"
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

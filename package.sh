#!/bin/zsh -f
set -euo pipefail
cd "${0:A:h}"
mkdir -p dist work
version=$(plutil -extract CFBundleShortVersionString raw Source/Info.plist)
name="Domu-$version-macOS-universal"
connector="Domu-WorkBuddy-zh-CN-$(plutil -extract version raw WorkBuddy/domu-mindmap/connector-meta.json).zip"
stage=$(mktemp -d "$PWD/work/release.XXXXXX")
export COPYFILE_DISABLE=1
mkdir -p "$stage/disk"
app="$stage/disk/Domu.app"
DOMU_DEST="$app" ./build.sh --standalone
ln -s /Applications "$stage/disk/Applications"
cp Packaging/Install.txt "$stage/disk/安装说明 - Install.txt"
codesign --verify --deep --strict --all-architectures "$app"
ditto -c -k --keepParent --norsrc --noextattr "$app" "$stage/$name.zip"
hdiutil create -quiet -fs HFS+ -volname "Domu $version" -srcfolder "$stage/disk" -format UDZO -imagekey zlib-level=9 "$stage/$name.dmg"
hdiutil verify -quiet "$stage/$name.dmg"
(
  cd WorkBuddy/domu-mindmap
  cmp icon.svg ../../Branding/Domu.svg
  zip -q -X "$stage/$connector" connector-meta.json mcp.json icon.svg skills/domu-mindmap/SKILL.md
)
(
  cd "$stage"
  shasum -a 256 "$name.dmg" "$name.zip" "$connector" > SHA256SUMS.txt
)
mv "$stage/$name.dmg" "$stage/$name.zip" "$stage/$connector" "$stage/SHA256SUMS.txt" dist/
mv "$app" "$stage/tested.bundle"
echo "Packages in dist/"
cat dist/SHA256SUMS.txt

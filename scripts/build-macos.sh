#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
DIST_DIR="$ROOT_DIR/dist"
APP_DIR="$DIST_DIR/Dart.app"
HTML5_DIR="$DIST_DIR/Dart-HTML5"
ICONSET_DIR="$ROOT_DIR/macos/AppIcon.iconset"
ICON_PNG="$ROOT_DIR/macos/AppIcon-1024.png"
ICON_ICNS="$ROOT_DIR/macos/AppIcon.icns"

echo "==> Building Dart (HTML5 + Standalone macOS App)"
mkdir -p "$DIST_DIR" /tmp/dart-swift-cache

# 1. Generate high-resolution AppIcon.icns
if [ ! -f "$ICON_PNG" ] || [ "$ROOT_DIR/macos/generate_icon.swift" -nt "$ICON_PNG" ]; then
  echo "==> Rendering 1024x1024 Dart icon..."
  swift -module-cache-path /tmp/dart-swift-cache "$ROOT_DIR/macos/generate_icon.swift" "$ICON_PNG"
fi

echo "==> Packing macOS AppIcon.icns (all Retina resolutions)..."
rm -rf "$ICONSET_DIR"
mkdir -p "$ICONSET_DIR"

sips -z 16 16     "$ICON_PNG" --out "$ICONSET_DIR/icon_16.png" >/dev/null
sips -z 32 32     "$ICON_PNG" --out "$ICONSET_DIR/icon_32.png" >/dev/null
sips -z 64 64     "$ICON_PNG" --out "$ICONSET_DIR/icon_64.png" >/dev/null
sips -z 128 128   "$ICON_PNG" --out "$ICONSET_DIR/icon_128.png" >/dev/null
sips -z 256 256   "$ICON_PNG" --out "$ICONSET_DIR/icon_256.png" >/dev/null
sips -z 512 512   "$ICON_PNG" --out "$ICONSET_DIR/icon_512.png" >/dev/null
cp "$ICON_PNG"    "$ICONSET_DIR/icon_1024.png"

python3 - "$ICONSET_DIR" "$ICON_ICNS" <<'PYEOF'
import os, struct, sys

iconset_dir, out_icns = sys.argv[1], sys.argv[2]
entries = [
    (b'icp4', 'icon_16.png'),
    (b'icp5', 'icon_32.png'),
    (b'icp6', 'icon_64.png'),
    (b'ic07', 'icon_128.png'),
    (b'ic08', 'icon_256.png'),
    (b'ic09', 'icon_512.png'),
    (b'ic10', 'icon_1024.png'),
    (b'ic11', 'icon_32.png'),
    (b'ic12', 'icon_64.png'),
    (b'ic13', 'icon_256.png'),
    (b'ic14', 'icon_512.png'),
]
chunks = bytearray()
for ostype, fname in entries:
    with open(os.path.join(iconset_dir, fname), 'rb') as f:
        data = f.read()
    chunks += ostype + struct.pack('>I', 8 + len(data)) + data

with open(out_icns, 'wb') as out:
    out.write(b'icns' + struct.pack('>I', 8 + len(chunks)) + chunks)
PYEOF
rm -rf "$ICONSET_DIR"

# 2. Package standalone HTML5 Edition
echo "==> Packaging standalone offline HTML5 edition..."
rm -rf "$HTML5_DIR"
mkdir -p "$HTML5_DIR"
cp -R "$ROOT_DIR/web/." "$HTML5_DIR/"

# 3. Build native macOS Dart.app bundle in clean staging dir (avoids iCloud/Finder xattr detritus)
echo "==> Compiling native macOS Dart.app..."
STAGE_APP="/tmp/dart-build/Dart.app"
rm -rf /tmp/dart-build
mkdir -p "$STAGE_APP/Contents/MacOS"
mkdir -p "$STAGE_APP/Contents/Resources/web"

swiftc -O \
  -module-cache-path /tmp/dart-swift-cache \
  -framework Cocoa \
  -framework WebKit \
  "$ROOT_DIR/macos/main.swift" \
  -o "$STAGE_APP/Contents/MacOS/Dart"

cp "$ROOT_DIR/macos/Info.plist" "$STAGE_APP/Contents/Info.plist"
cp "$ICON_ICNS" "$STAGE_APP/Contents/Resources/AppIcon.icns"
cp -R "$ROOT_DIR/web/." "$STAGE_APP/Contents/Resources/web/"

xattr -cr "$STAGE_APP"
codesign --force --deep --sign - "$STAGE_APP"
codesign --verify --deep --strict "$STAGE_APP"

rm -rf "$APP_DIR"
ditto --norsrc "$STAGE_APP" "$APP_DIR"
xattr -cr "$APP_DIR"
rm -rf /tmp/dart-build

echo "==> Build complete!"
echo "    HTML5 Edition: $HTML5_DIR/index.html"
echo "    macOS App:     $APP_DIR"

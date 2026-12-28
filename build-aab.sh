#!/bin/bash
set -e
BT=/workspace/apk/bt/android-16
PLAT=/workspace/apk/plat/android-36/android.jar
JDK=/workspace/apk/jdk-17.0.21.1+2
cd "$(dirname "$0")"
python3 check-widgets.py
# الموقع نفسه هو جذر المستودع (عشان GitHub Pages يخدمه زي ما هو)،
# والـAPK لازم يلاقيه جوه assets/site — فبنجمّعه في build/assets وقت البناء.
rm -rf build/assets
mkdir -p build/assets/site
rsync -a \
  --exclude '.git/' --exclude 'build/' --exclude 'src/' --exclude 'res/' \
  --exclude 'AndroidManifest.xml' --exclude '*.sh' --exclude 'check-widgets.py' \
  --exclude '.gitignore' \
  ./ build/assets/site/
rm -rf build/proto build/aab build/*.aab
mkdir -p build/proto build/aab/base build/compiled build/gen
$BT/aapt2 compile --dir res -o build/compiled/res.zip
$BT/aapt2 link --proto-format -o build/proto/base-proto.zip -I "$PLAT" --manifest AndroidManifest.xml -A build/assets \
  --java build/gen build/compiled/res.zip --min-sdk-version 26 --target-sdk-version 36 \
  --version-code "$VCODE" --version-name "$VNAME"
unzip -q build/proto/base-proto.zip -d build/aab/base
mkdir -p build/aab/base/manifest
mv build/aab/base/AndroidManifest.xml build/aab/base/manifest/AndroidManifest.xml
# dex من نفس بناء الـAPK
mkdir -p build/aab/base/dex
if [ ! -f build/dex/classes.dex ]; then echo "NO DEX"; exit 1; fi
if ! strings build/dex/classes.dex | grep -q PrayerWidget; then
  echo "DEX missing PrayerWidget"; exit 1
fi
cp build/dex/classes.dex build/aab/base/dex/classes.dex
# الأصول: لو aapt2 حطّها في المخرجات نستخدمها، وإلا ننسخها
if [ ! -d build/aab/base/assets ]; then cp -r assets build/aab/base/assets; fi
python3 - <<'PYB'
def ld(tag, b): return bytes([tag, len(b)]) + b
v = b"1.18.3"
bundletool = ld(0x12, v)                      # Bundletool.version = 2
globs = [b"assets/site/audio/**"]
compression = b"".join(ld(0x0a, g) for g in globs)  # Compression.uncompressed_glob = 1
cfg = ld(0x0a, bundletool) + ld(0x1a, compression)  # BundleConfig.bundletool=1, compression=3
open("build/aab/BundleConfig.pb","wb").write(cfg)
PYB
( cd build/aab && zip -q -r -D -X "../rafeeq-$VNAME.aab" BundleConfig.pb base )
$JDK/bin/jarsigner -sigalg SHA256withRSA -digestalg SHA-256 \
  -keystore "${KS_PATH:-/workspace/apk/keys/rafeeq.keystore}" -storepass "${KS_PASS:-$(cat /workspace/apk/keys/rafeeq.pass 2>/dev/null)}" -keypass "${KS_PASS:-$(cat /workspace/apk/keys/rafeeq.pass 2>/dev/null)}" \
  "build/rafeeq-$VNAME.aab" rafeeq
$JDK/bin/jarsigner -verify "build/rafeeq-$VNAME.aab" | head -3
ls -la "build/rafeeq-$VNAME.aab"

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
# رقم النسخة اللي بيظهر في «عن التطبيق» لازم يمشي مع البناء نفسه،
# مفيش رقم ثابت ممكن يفضل قديم لو البناء طلع نسخة أحدث.
python3 - "$VNAME" <<'PYVER'
import io,re,sys
v=sys.argv[1]
ar=''.join('\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669'[int(d)] if d.isdigit() else d for d in v)
p='build/assets/site/about.html'
h=io.open(p,encoding='utf-8').read()
h2=re.sub(r'(<span id="appVer">)([^<]*)(</span>)', lambda m: m.group(1)+ar+m.group(3), h, count=1)
if h2!=h: io.open(p,'w',encoding='utf-8').write(h2)
print('about version ->', ar)
PYVER
rm -rf build/compiled build/gen build/classes build/dex build/*.apk
mkdir -p build/compiled build/gen build/classes build/dex
$BT/aapt2 compile --dir res -o build/compiled/res.zip
$BT/aapt2 link -o build/base.apk -I "$PLAT" --manifest AndroidManifest.xml -A build/assets \
  --java build/gen build/compiled/res.zip --min-sdk-version 26 --target-sdk-version 36 \
  --version-code "$VCODE" --version-name "$VNAME"
# مهم: أي خطأ في javac لازم يوقف البناء. زمان كان بيتكتب في اللوج وبيتجاهل،
# فكان بيطلع APK/AAB من غير الكلاسات الجديدة والأداة بتطلع مربع خطأ على الجهاز.
$JDK/bin/javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$PLAT" -classpath "$PLAT" \
  -d build/classes $(find src build/gen -name "*.java") > build/javac.log 2>&1 || true
if grep -q "error:" build/javac.log; then
  echo "JAVAC FAILED"; grep -A3 "error:" build/javac.log | head -30; exit 1
fi
$JDK/bin/java -cp $BT/lib/d8.jar com.android.tools.r8.D8 --lib "$PLAT" --min-api 24 --output build/dex $(find build/classes -name "*.class")
cp build/base.apk build/unsigned.apk
(cd build && zip -q -j unsigned.apk dex/classes.dex)
$BT/zipalign -f 4 build/unsigned.apk build/aligned.apk
# مفتاح التوقيع خارج المستودع دائمًا: مساره وكلمة سره من البيئة، ولهما قيمة افتراضية على جهاز البناء فقط.
KS_PATH="${KS_PATH:-/workspace/apk/keys/rafeeq.keystore}"
KS_PASS="${KS_PASS:-$(cat /workspace/apk/keys/rafeeq.pass 2>/dev/null)}"
$BT/apksigner sign --ks "$KS_PATH" --ks-pass "pass:$KS_PASS" --key-pass "pass:$KS_PASS" \
  --out "build/rafeeq-$VNAME.apk" build/aligned.apk
$BT/apksigner verify "build/rafeeq-$VNAME.apk"
ls -la "build/rafeeq-$VNAME.apk"

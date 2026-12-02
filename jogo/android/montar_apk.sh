#!/bin/bash
# Monta o APK sem Gradle: aapt2 + javac + d8 + apksigner. Precisa do Android SDK (platforms;android-34, build-tools;35.0.0).
set -e
cd "$(dirname "$0")"
SDK=${ANDROID_HOME:-/root/android-sdk}
BT=$SDK/build-tools/35.0.0
JAR=$SDK/platforms/android-34/android.jar
./montar_www.sh > /dev/null
rm -rf build && mkdir -p build/res build/gen build/classes build/assets
cp -r www build/assets/www
$BT/aapt2 compile --dir app/res -o build/res/res.zip
$BT/aapt2 link -o build/base.apk -I $JAR --manifest app/AndroidManifest.xml -A build/assets --java build/gen build/res/res.zip --auto-add-overlay
javac -source 8 -target 8 -nowarn -encoding UTF-8 -classpath $JAR -d build/classes $(find app/src build/gen -name '*.java') 2>&1 | grep -v "bootstrap classpath\|^warning\|^1 warning\|source value 8\|target value 8\|To suppress" || true
$BT/d8 --release --min-api 24 --lib $JAR --output build $(find build/classes -name '*.class')
(cd build && zip -q -j base.apk classes.dex)
$BT/zipalign -f -p 4 build/base.apk build/alinhado.apk
[ -f chave-debug.jks ] || keytool -genkeypair -keystore chave-debug.jks -storepass android -keypass android -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Arqueiro da Muralha" > /dev/null 2>&1
$BT/apksigner sign --ks chave-debug.jks --ks-pass pass:android --key-pass pass:android --ks-key-alias androiddebugkey --out ArqueiroDaMuralha.apk build/alinhado.apk
$BT/apksigner verify ArqueiroDaMuralha.apk && ls -la ArqueiroDaMuralha.apk

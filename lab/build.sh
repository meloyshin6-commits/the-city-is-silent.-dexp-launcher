#!/usr/bin/env bash
set -euo pipefail
mkdir -p build/assets/site/visual-lab/0.4.30 build/classes build/dex reports
cp -a source/visual-lab/0.4.30/. build/assets/site/visual-lab/0.4.30/
if [ -d source/assets ]; then cp -a source/assets build/assets/site/; fi
for f in privacy.html purchase-terms.html; do if [ -f "source/$f" ]; then cp "source/$f" build/assets/site/; fi; done
SDK="$ANDROID_HOME"
BT="$SDK/build-tools/35.0.0"
JAR="$SDK/platforms/android-35/android.jar"
javac --release 8 -cp "$JAR" -d build/classes lab/MainActivity.java
"$BT/d8" --min-api 23 --lib "$JAR" --output build/dex $(find build/classes -name '*.class')
"$BT/aapt" package -f -M lab/AndroidManifest.xml -I "$JAR" -A build/assets -F build/unsigned.apk
(cd build/dex && zip -q ../unsigned.apk classes.dex)
"$BT/zipalign" -f 4 build/unsigned.apk build/aligned.apk
keytool -genkeypair -noprompt -keystore build/lab.jks -storepass android -keypass android -alias lab -keyalg RSA -keysize 2048 -validity 30 -dname "CN=VARDEN Offline Lab"
"$BT/apksigner" sign --ks build/lab.jks --ks-pass pass:android --key-pass pass:android --out build/lab.apk build/aligned.apk
"$BT/apksigner" verify build/lab.apk

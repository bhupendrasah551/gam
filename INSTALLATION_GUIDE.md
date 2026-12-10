# Installation & Controls Guide

## WebGL2 Playable Edition (`ShadowChase_WebGL`)
Runs immediately in modern browsers on **Windows PC** and **Android** (Chrome, Edge, Firefox) without installing Unity:
1. Run `ShadowChase_WebGL\play.bat` (or run `python -m http.server 8090` inside `ShadowChase_WebGL`) and open `http://localhost:8090`.
2. To test on an Android phone on the same Wi-Fi network, open `http://<YOUR_PC_LOCAL_IP>:8090` in Chrome on Android.

## Windows Desktop Build (`ShadowChase.exe`)
1. Copy the entire `Builds/Windows/` folder (keep `ShadowChase.exe` together with `ShadowChase_Data/` and `UnityPlayer.dll`).
2. Double-click `ShadowChase.exe` to launch.
3. **Controls:**
   - `A` / `Left Arrow`: Switch left lane or turn left at intersections
   - `D` / `Right Arrow`: Switch right lane or turn right at intersections
   - `W` / `Up Arrow` / `Space`: Jump
   - `S` / `Down Arrow`: Slide (or fast-fall into slide when airborne)
   - `Shift`: Activate character Special Ability
   - `Esc`: Pause / Resume

## Android Build (`ShadowChase.apk` / `ShadowChase.aab`)
1. Transfer `ShadowChase.apk` to an Android 7.0+ (API 24+) device and tap to install (enable *Install unknown apps* if prompted), or install via `adb install -r ShadowChase.apk`.
2. Upload `ShadowChase.aab` to the Google Play Console for production distribution.
3. **Touch Controls:**
   - **Swipe Left / Right:** Switch lanes or turn at intersections
   - **Swipe Up:** Jump
   - **Swipe Down:** Slide / Fast-fall
   - **Double Tap** (or tap the Ability ring button): Activate character Special Ability

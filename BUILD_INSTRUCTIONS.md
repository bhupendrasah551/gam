# Build Instructions (Windows PC `.exe`, Android `.apk` & `.aab`)

## Prerequisites
1. Install **Unity Hub** and **Unity 2022.3 LTS** (recommended `2022.3.42f1` or newer `2022.3.x`).
2. During installation in Unity Hub, add these modules:
   - **Windows Build Support (IL2CPP / Mono)**
   - **Android Build Support** (including **OpenJDK**, **Android SDK & NDK Tools**)

## Building via Unity Editor GUI
1. Open **Unity Hub** -> **Add** -> select the `ShadowChase_Unity` folder.
2. Once Unity finishes importing packages (`URP`, `InputSystem`, `TextMeshPro`, `AdaptivePerformance`), open the top menu:
   - Click `ShadowChase -> 1. Setup Scenes & Project` to generate `Assets/Scenes/ShadowChaseMain.unity`.
3. Export builds from the menu:
   - **Windows PC (`.exe`):** `ShadowChase -> 2. Build Windows x64 (.exe)` -> outputs `Builds/Windows/ShadowChase.exe`.
   - **Android Direct Install (`.apk`):** `ShadowChase -> 3. Build Android APK` -> outputs `Builds/Android/ShadowChase.apk`.
   - **Google Play Store (`.aab`):** `ShadowChase -> 4. Build Android AAB (Google Play)` -> outputs `Builds/Android/ShadowChase.aab` (configure a release keystore under *Project Settings -> Player -> Publishing Settings* before uploading to Google Play).
   - **All Targets:** `ShadowChase -> 5. Build All Targets (Windows + APK + AAB)`.

## Building via Command Line (Batchmode)
Replace `<UNITY_EXE>` with your Unity Editor executable path (e.g. `C:\Program Files\Unity\Hub\Editor\2022.3.42f1\Editor\Unity.exe`):

```powershell
# 1. Setup scene
& "<UNITY_EXE>" -batchmode -quit -projectPath "ShadowChase_Unity" -executeMethod ShadowChase.Editor.ShadowChaseSceneBuilder.SetupProjectAndScenes

# 2. Build Windows .exe
& "<UNITY_EXE>" -batchmode -quit -projectPath "ShadowChase_Unity" -buildTarget Win64 -executeMethod ShadowChase.Editor.BuildPipelineTool.BuildWindowsExe

# 3. Build Android .apk
& "<UNITY_EXE>" -batchmode -quit -projectPath "ShadowChase_Unity" -buildTarget Android -executeMethod ShadowChase.Editor.BuildPipelineTool.BuildAndroidApk

# 4. Build Android .aab
& "<UNITY_EXE>" -batchmode -quit -projectPath "ShadowChase_Unity" -buildTarget Android -executeMethod ShadowChase.Editor.BuildPipelineTool.BuildAndroidAab
```

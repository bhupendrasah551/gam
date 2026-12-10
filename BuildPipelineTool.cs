#if UNITY_EDITOR
using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEngine;

namespace ShadowChase.Editor
{
    public static class BuildPipelineTool
    {
        private static string[] Scenes => new[] { "Assets/Scenes/ShadowChaseMain.unity" };

        private static void EnsureSceneReady()
        {
            if (!File.Exists(Scenes[0])) ShadowChaseSceneBuilder.SetupProjectAndScenes();
        }

        [MenuItem("ShadowChase/2. Build Windows x64 (.exe)")]
        public static void BuildWindowsExe()
        {
            EnsureSceneReady();
            PlayerSettings.productName = "Shadow Chase: The Lost Kingdom";
            PlayerSettings.companyName = "ShadowChaseStudios";
            PlayerSettings.fullScreenMode = FullScreenMode.FullScreenWindow;
            PlayerSettings.resizableWindow = true;

            string outDir = "Builds/Windows";
            Directory.CreateDirectory(outDir);
            var opts = new BuildPlayerOptions
            {
                scenes = Scenes,
                locationPathName = Path.Combine(outDir, "ShadowChase.exe"),
                target = BuildTarget.StandaloneWindows64,
                options = BuildOptions.None
            };
            ReportResult("Windows x64", BuildPipeline.BuildPlayer(opts));
        }

        [MenuItem("ShadowChase/3. Build Android APK")]
        public static void BuildAndroidApk()
        {
            ConfigureAndroidPlayerSettings(buildAppBundle: false);
            string outDir = "Builds/Android";
            Directory.CreateDirectory(outDir);
            var opts = new BuildPlayerOptions
            {
                scenes = Scenes,
                locationPathName = Path.Combine(outDir, "ShadowChase.apk"),
                target = BuildTarget.Android,
                options = BuildOptions.None
            };
            ReportResult("Android APK", BuildPipeline.BuildPlayer(opts));
        }

        [MenuItem("ShadowChase/4. Build Android AAB (Google Play)")]
        public static void BuildAndroidAab()
        {
            ConfigureAndroidPlayerSettings(buildAppBundle: true);
            string outDir = "Builds/Android";
            Directory.CreateDirectory(outDir);
            var opts = new BuildPlayerOptions
            {
                scenes = Scenes,
                locationPathName = Path.Combine(outDir, "ShadowChase.aab"),
                target = BuildTarget.Android,
                options = BuildOptions.None
            };
            ReportResult("Android AAB", BuildPipeline.BuildPlayer(opts));
        }

        [MenuItem("ShadowChase/5. Build All Targets (Windows + APK + AAB)")]
        public static void BuildAllTargets()
        {
            BuildWindowsExe();
            BuildAndroidApk();
            BuildAndroidAab();
        }

        private static void ConfigureAndroidPlayerSettings(bool buildAppBundle)
        {
            EnsureSceneReady();
            PlayerSettings.SetApplicationIdentifier(BuildTargetGroup.Android, "com.shadowchasestudios.lostkingdom");
            PlayerSettings.defaultInterfaceOrientation = UIOrientation.Portrait;
            PlayerSettings.SetScriptingBackend(BuildTargetGroup.Android, ScriptingImplementation.IL2CPP);
            PlayerSettings.Android.targetArchitectures = AndroidArchitecture.ARM64;
            PlayerSettings.Android.minSdkVersion = AndroidSdkVersions.AndroidApiLevel24;
            PlayerSettings.Android.targetSdkVersion = AndroidSdkVersions.AndroidApiLevel34;
            EditorUserBuildSettings.buildAppBundle = buildAppBundle;
        }

        private static void ReportResult(string label, BuildReport report)
        {
            if (report.summary.result == BuildResult.Succeeded)
                Debug.Log($"[BuildPipelineTool] {label} succeeded ({report.summary.totalSize / (1024 * 1024)} MB).");
            else
                Debug.LogError($"[BuildPipelineTool] {label} failed: {report.summary.result}");
        }
    }
}
#endif

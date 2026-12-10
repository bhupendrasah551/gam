#if UNITY_EDITOR
using System.IO;
using ShadowChase.Core;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace ShadowChase.Editor
{
    public static class ShadowChaseSceneBuilder
    {
        [MenuItem("ShadowChase/1. Setup Scenes & Project")]
        public static void SetupProjectAndScenes()
        {
            Directory.CreateDirectory("Assets/Scenes");
            var scene = EditorSceneManager.NewScene(NewSceneSetup.DefaultGameObjects, NewSceneMode.Single);

            var gmGo = new GameObject("GameManager");
            gmGo.AddComponent<GameManager>();

            var sun = Object.FindObjectOfType<Light>();
            if (sun != null)
            {
                sun.type = LightType.Directional;
                sun.shadows = LightShadows.Soft;
                sun.transform.rotation = Quaternion.Euler(48f, -35f, 0f);
                sun.intensity = 1.4f;
            }

            string scenePath = "Assets/Scenes/ShadowChaseMain.unity";
            EditorSceneManager.SaveScene(scene, scenePath);
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(scenePath, true) };
            AssetDatabase.SaveAssets();
            Debug.Log("[ShadowChase] Scene & build settings configured cleanly at " + scenePath);
        }
    }
}
#endif

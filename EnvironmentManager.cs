using ShadowChase.Core;
using UnityEngine;

namespace ShadowChase.World
{
    public class EnvironmentManager : MonoBehaviour
    {
        public Light directionalSun;
        public ParticleSystem biomeWeatherParticles;
        public Material waterMaterial;
        public BiomeId CurrentBiome { get; private set; } = BiomeId.Temple;

        private Color _curFog;
        private float _curFogDensity = 0.0085f;
        private Color _curSun;

        public void ApplyImmediate(BiomeId biomeId)
        {
            CurrentBiome = biomeId;
            var b = GameCatalog.GetBiome(biomeId);
            _curFog = b.fogColor;
            _curFogDensity = b.fogDensity;
            _curSun = b.sunColor;
            ApplyRenderSettings(b);
        }

        public void TransitionToBiome(BiomeId biomeId, float dt)
        {
            CurrentBiome = biomeId;
            var b = GameCatalog.GetBiome(biomeId);
            float t = Mathf.Clamp01(dt * 1.8f);
            _curFog = Color.Lerp(_curFog, b.fogColor, t);
            _curFogDensity = Mathf.Lerp(_curFogDensity, b.fogDensity, t);
            _curSun = Color.Lerp(_curSun, b.sunColor, t);
            ApplyRenderSettings(b);
        }

        private void ApplyRenderSettings(BiomeConfig b)
        {
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.ExponentialSquared;
            RenderSettings.fogColor = _curFog;
            RenderSettings.fogDensity = _curFogDensity;
            RenderSettings.ambientSkyColor = b.ambientSky;
            RenderSettings.ambientGroundColor = b.ambientGround;

            if (directionalSun != null) directionalSun.color = _curSun;
            if (Camera.main != null) Camera.main.backgroundColor = _curFog;
            if (waterMaterial != null)
            {
                waterMaterial.SetColor("_WaterColor", b.waterOrLavaColor);
                waterMaterial.SetFloat("_IsLava", b.isLava ? 1f : 0f);
            }
        }
    }
}

using ShadowChase.Core;
using UnityEngine;

namespace ShadowChase.Systems
{
    public class AudioManager : MonoBehaviour
    {
        private AudioSource _musicSource;
        private AudioSource _sfxSource;
        private AudioSource _ambienceSource;
        private AudioClip _jumpClip, _slideClip, _coinClip, _powerClip, _crashClip, _laneClip;

        private void Awake()
        {
            _musicSource = gameObject.AddComponent<AudioSource>();
            _musicSource.loop = true;
            _sfxSource = gameObject.AddComponent<AudioSource>();
            _ambienceSource = gameObject.AddComponent<AudioSource>();
            _ambienceSource.loop = true;

            _jumpClip = BuildSynthClip(0.16f, 220f, 540f, 0.28f);
            _slideClip = BuildNoiseClip(0.22f, 0.25f);
            _coinClip = BuildSynthClip(0.11f, 780f, 1180f, 0.24f);
            _powerClip = BuildSynthClip(0.28f, 380f, 980f, 0.3f);
            _crashClip = BuildSynthClip(0.35f, 180f, 55f, 0.35f);
            _laneClip = BuildNoiseClip(0.06f, 0.14f);

            _ambienceSource.clip = BuildNoiseClip(2.0f, 0.08f);
            _ambienceSource.Play();
            ApplyVolumeSettings();
        }

        public void ApplyVolumeSettings()
        {
            var s = SaveSystem.Instance != null ? SaveSystem.Instance.Data.settings : new GameSettingsData();
            _musicSource.volume = s.musicVolume * 0.5f;
            _sfxSource.volume = s.sfxVolume;
            _ambienceSource.volume = s.ambienceVolume * 0.35f;
        }

        public void PlayJump() => _sfxSource.PlayOneShot(_jumpClip);
        public void PlaySlide() => _sfxSource.PlayOneShot(_slideClip);
        public void PlayCoin() => _sfxSource.PlayOneShot(_coinClip);
        public void PlayPowerUp() => _sfxSource.PlayOneShot(_powerClip);
        public void PlayStumble() => _sfxSource.PlayOneShot(_crashClip);
        public void PlayLaneSwitch() => _sfxSource.PlayOneShot(_laneClip);

        private static AudioClip BuildSynthClip(float duration, float f0, float f1, float amp)
        {
            int sr = 22050;
            int count = Mathf.Max(128, Mathf.FloorToInt(sr * duration));
            float[] data = new float[count];
            float phase = 0f;
            for (int i = 0; i < count; i++)
            {
                float t = (float)i / count;
                float freq = Mathf.Lerp(f0, f1, t);
                phase += (freq * 2f * Mathf.PI) / sr;
                data[i] = Mathf.Sin(phase) * (1f - t) * amp;
            }
            var clip = AudioClip.Create("SynthClip", count, 1, sr, false);
            clip.SetData(data, 0);
            return clip;
        }

        private static AudioClip BuildNoiseClip(float duration, float amp)
        {
            int sr = 22050;
            int count = Mathf.Max(128, Mathf.FloorToInt(sr * duration));
            float[] data = new float[count];
            for (int i = 0; i < count; i++)
            {
                float env = duration > 0.5f ? 1f : (1f - (float)i / count);
                data[i] = Random.Range(-1f, 1f) * env * amp;
            }
            var clip = AudioClip.Create("NoiseClip", count, 1, sr, false);
            clip.SetData(data, 0);
            return clip;
        }
    }
}

using System;
using System.Collections.Generic;
using ShadowChase.Core;
using ShadowChase.Player;
using UnityEngine;

namespace ShadowChase.Systems
{
    public class PowerUpManager : MonoBehaviour
    {
        private class WorldPickup { public GameObject obj; public PowerUpType type; public bool active; }
        private readonly Dictionary<PowerUpType, float> _timers = new Dictionary<PowerUpType, float>();
        private readonly List<WorldPickup> _pickups = new List<WorldPickup>();

        private void Awake()
        {
            foreach (PowerUpType t in Enum.GetValues(typeof(PowerUpType))) _timers[t] = 0f;
        }

        public void ResetActive()
        {
            foreach (PowerUpType t in Enum.GetValues(typeof(PowerUpType))) _timers[t] = 0f;
            foreach (var p in _pickups) { p.active = false; if (p.obj != null) p.obj.SetActive(false); }
        }

        public void Activate(PowerUpType type, float? overrideDur = null)
        {
            float baseDur = type == PowerUpType.Shield ? 12f : type == PowerUpType.SpeedBoost ? 5f : 9f;
            int lv = SaveSystem.Instance != null ? SaveSystem.Instance.GetPowerUpLevel(type) : 1;
            float dur = overrideDur ?? (baseDur + (lv - 1) * 1.6f);
            _timers[type] = Mathf.Max(_timers[type], dur);
        }

        public bool IsActive(PowerUpType type) => _timers.TryGetValue(type, out float v) && v > 0f;
        public float GetRemaining(PowerUpType type) => _timers.TryGetValue(type, out float v) ? v : 0f;

        public bool ConsumeShield()
        {
            if (IsActive(PowerUpType.Shield)) { _timers[PowerUpType.Shield] = 0f; return true; }
            return false;
        }

        public void SpawnWorldPickup(Vector3 pos)
        {
            PowerUpType t = (PowerUpType)UnityEngine.Random.Range(0, 5);
            var go = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            Destroy(go.GetComponent<Collider>());
            go.transform.position = pos;
            go.transform.localScale = Vector3.one * 0.72f;
            Color col = t == PowerUpType.Magnet ? Color.red : t == PowerUpType.Shield ? Color.green : t == PowerUpType.SpeedBoost ? Color.cyan : Color.yellow;
            go.GetComponent<Renderer>().sharedMaterial = ProceduralHumanoidBuilder.CreateUrpLitMaterial(col, 0.4f, 0.9f, null, col * 1.1f);
            _pickups.Add(new WorldPickup { obj = go, type = t, active = true });
        }

        public void TickPowerUps(float dt, Vector3 playerPos, Action<PowerUpType> onPicked)
        {
            var keys = new List<PowerUpType>(_timers.Keys);
            foreach (var k in keys) if (_timers[k] > 0f) _timers[k] = Mathf.Max(0f, _timers[k] - dt);

            foreach (var p in _pickups)
            {
                if (!p.active || p.obj == null) continue;
                p.obj.transform.Rotate(0f, 90f * dt, 0f);
                if (Vector3.Distance(p.obj.transform.position, playerPos + Vector3.up * 0.9f) < 1.45f)
                {
                    p.active = false;
                    p.obj.SetActive(false);
                    Activate(p.type);
                    onPicked?.Invoke(p.type);
                }
            }
        }
    }
}

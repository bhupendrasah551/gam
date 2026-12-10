using System.Collections.Generic;
using ShadowChase.Core;
using ShadowChase.Player;
using UnityEngine;

namespace ShadowChase.World
{
    public class CoinManager : MonoBehaviour
    {
        private class CoinNode { public GameObject obj; public CoinTier tier; public bool active; }
        private readonly List<CoinNode> _pool = new List<CoinNode>();
        private Material _goldMat, _diamondMat;

        private void Awake()
        {
            _goldMat = ProceduralHumanoidBuilder.CreateUrpLitMaterial(new Color(1f, 0.82f, 0.22f), 0.85f, 0.85f, null, new Color(0.35f, 0.24f, 0.02f));
            _diamondMat = ProceduralHumanoidBuilder.CreateUrpLitMaterial(new Color(0.35f, 0.9f, 1f), 0.35f, 0.92f, null, new Color(0.18f, 0.55f, 0.85f));
        }

        public void SpawnLine(TrackSegment seg, float sStart, float sEnd, int lane, float arcPeak)
        {
            int count = 5;
            for (int i = 0; i < count; i++)
            {
                float t = count > 1 ? (float)i / (count - 1) : 0f;
                float s = Mathf.Lerp(sStart, sEnd, t);
                float y = 0.65f + Mathf.Sin(t * Mathf.PI) * arcPeak;
                CoinTier tier = (i == 2 && Random.value < 0.15f) ? CoinTier.Diamond : CoinTier.Gold;
                SpawnCoin(seg.GetWorldPosition(s, lane * 2f, y), tier);
            }
        }

        private void SpawnCoin(Vector3 pos, CoinTier tier)
        {
            CoinNode node = null;
            foreach (var n in _pool) if (!n.active) { node = n; break; }
            if (node == null)
            {
                var go = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                Destroy(go.GetComponent<Collider>());
                go.transform.localScale = new Vector3(0.55f, 0.08f, 0.55f);
                node = new CoinNode { obj = go };
                _pool.Add(node);
            }
            node.tier = tier;
            node.active = true;
            node.obj.transform.position = pos;
            node.obj.transform.rotation = Quaternion.Euler(90f, 0, 0);
            node.obj.GetComponent<Renderer>().sharedMaterial = tier == CoinTier.Diamond ? _diamondMat : _goldMat;
            node.obj.SetActive(true);
        }

        public void ClearAll()
        {
            foreach (var n in _pool) { n.active = false; if (n.obj != null) n.obj.SetActive(false); }
        }

        public void TickCollectibles(float dt, Vector3 playerPos, bool magnetActive, System.Action<CoinTier> onCollected)
        {
            foreach (var n in _pool)
            {
                if (!n.active) continue;
                n.obj.transform.Rotate(0f, 0f, 180f * dt, Space.Self);
                if (magnetActive && Vector3.Distance(n.obj.transform.position, playerPos) < 13.5f)
                {
                    n.obj.transform.position = Vector3.Lerp(n.obj.transform.position, playerPos + Vector3.up * 0.9f, dt * 15f);
                }
                if (Vector3.Distance(n.obj.transform.position, playerPos + Vector3.up * 0.9f) < 1.35f)
                {
                    n.active = false;
                    n.obj.SetActive(false);
                    onCollected?.Invoke(n.tier);
                }
            }
        }
    }
}

using System.Collections.Generic;
using ShadowChase.Core;
using ShadowChase.Player;
using ShadowChase.Systems;
using UnityEngine;

namespace ShadowChase.World
{
    public enum SegmentKind { Straight, Bridge, Narrow, Gap, Collapsing, Turn }

    public class TrackSegment
    {
        public int id;
        public Vector3 startPos;
        public Vector3 endPos;
        public int dirIndex; // 0=+Z, 1=+X, 2=-Z, 3=-X
        public float length;
        public SegmentKind kind;
        public BiomeId biome;
        public float distAtStart;
        public int turnDir;
        public bool turnResolved;
        public float gapStart;
        public float gapEnd;
        public float collapseDrop;
        public bool collapseTriggered;
        public GameObject rootObj;
        public float YawDegrees => dirIndex * 90f;

        public Vector3 GetWorldPosition(float s, float lateral, float y = 0f)
        {
            Vector3 fwd = Quaternion.Euler(0, YawDegrees, 0) * Vector3.forward;
            Vector3 right = Quaternion.Euler(0, YawDegrees, 0) * Vector3.right;
            return startPos + fwd * s + right * lateral + Vector3.up * y;
        }
    }

    public class SpawnedObstacle
    {
        public int segId;
        public GameObject obj;
        public ObstacleActionType action;
        public Vector3 size;
        public float bottomY;
        public bool destroyed;
    }

    public class ObstacleSpawner : MonoBehaviour
    {
        private readonly List<TrackSegment> _segments = new List<TrackSegment>();
        private readonly List<SpawnedObstacle> _obstacles = new List<SpawnedObstacle>();
        private int _nextId = 1;
        private BiomeId _startBiome = BiomeId.Temple;
        private GameMode _mode = GameMode.Classic;
        private CoinManager _coinManager;
        private PowerUpManager _powerUpManager;

        public int SegmentCount => _segments.Count;

        public void Initialize(CoinManager coins, PowerUpManager powerUps)
        {
            _coinManager = coins;
            _powerUpManager = powerUps;
        }

        public TrackSegment GetSegment(int idx) => (idx >= 0 && idx < _segments.Count) ? _segments[idx] : null;

        public void ResetWorld(BiomeId startBiome, GameMode mode)
        {
            _startBiome = startBiome;
            _mode = mode;
            foreach (var s in _segments) if (s.rootObj != null) Destroy(s.rootObj);
            foreach (var o in _obstacles) if (o.obj != null) Destroy(o.obj);
            _segments.Clear();
            _obstacles.Clear();
            _nextId = 1;

            Vector3 cursor = new Vector3(0, 0, -6);
            for (int i = 0; i < 4; i++)
            {
                var seg = BuildSegment(cursor, 0, 18f, SegmentKind.Straight, startBiome, i * 18f, 0);
                _segments.Add(seg);
                cursor = seg.endPos;
            }
            EnsureSegmentsAhead(0, 14.5f);
        }

        public int EnsureSegmentsAhead(int playerSegIdx, float speed)
        {
            if (playerSegIdx > 2)
            {
                int removeCount = playerSegIdx - 2;
                for (int i = 0; i < removeCount; i++)
                {
                    int sid = _segments[0].id;
                    if (_segments[0].rootObj != null) Destroy(_segments[0].rootObj);
                    _segments.RemoveAt(0);
                    _obstacles.RemoveAll(o => { if (o.segId == sid && o.obj != null) { Destroy(o.obj); return true; } return false; });
                }
                playerSegIdx = 2;
            }

            while (_segments.Count < 10)
            {
                var last = _segments[_segments.Count - 1];
                float nextDist = last.distAtStart + last.length;
                BiomeId biome = _mode == GameMode.Exploration
                    ? _startBiome
                    : (BiomeId)(((int)_startBiome + Mathf.FloorToInt(nextDist / 400f)) % 6);

                int dir = last.kind == SegmentKind.Turn ? (last.dirIndex + (last.turnDir > 0 ? 1 : 3)) % 4 : last.dirIndex;
                Vector3 start = last.endPos;
                if (last.kind == SegmentKind.Turn)
                {
                    Vector3 fOld = Quaternion.Euler(0, last.YawDegrees, 0) * Vector3.forward;
                    Vector3 fNew = Quaternion.Euler(0, dir * 90f, 0) * Vector3.forward;
                    start = last.startPos + fOld * (last.length * 0.5f) + fNew * 3.5f;
                }

                SegmentKind kind = SegmentKind.Straight;
                float len = 20f;
                int turnDir = 0;
                float roll = Random.value;
                if (roll < 0.22f && nextDist > 80f) { kind = SegmentKind.Turn; len = 7f; turnDir = Random.value < 0.5f ? -1 : 1; }
                else if (roll < 0.36f && nextDist > 60f) kind = SegmentKind.Bridge;
                else if (roll < 0.48f && nextDist > 120f) { kind = SegmentKind.Narrow; len = 18f; }
                else if (roll < 0.6f && nextDist > 90f) kind = SegmentKind.Gap;
                else if (roll < 0.7f && nextDist > 220f) { kind = SegmentKind.Collapsing; len = 16f; }

                var seg = BuildSegment(start, dir, len, kind, biome, nextDist, turnDir);
                _segments.Add(seg);
                PopulateFairObstacles(seg, speed);
            }
            return playerSegIdx;
        }

        private TrackSegment BuildSegment(Vector3 start, int dirIdx, float len, SegmentKind kind, BiomeId biome, float distAtStart, int turnDir)
        {
            Vector3 fwd = Quaternion.Euler(0, dirIdx * 90f, 0) * Vector3.forward;
            var seg = new TrackSegment
            {
                id = _nextId++,
                startPos = start,
                endPos = start + fwd * len,
                dirIndex = dirIdx,
                length = len,
                kind = kind,
                biome = biome,
                distAtStart = distAtStart,
                turnDir = turnDir,
                gapStart = kind == SegmentKind.Gap ? len * 0.42f : -1f,
                gapEnd = kind == SegmentKind.Gap ? len * 0.42f + 4.4f : -1f,
                rootObj = new GameObject($"Seg_{_nextId}_{kind}")
            };

            BiomeConfig cfg = GameCatalog.GetBiome(biome);
            Material roadMat = ProceduralHumanoidBuilder.CreateUrpLitMaterial(cfg.ambientSky * 1.15f, 0.05f, cfg.slipperiness > 0.3f ? 0.75f : 0.25f,
                ProceduralHumanoidBuilder.GetProceduralTexture(kind == SegmentKind.Bridge || kind == SegmentKind.Narrow ? "wood" : biome == BiomeId.Volcano ? "magma" : biome == BiomeId.Frozen ? "ice" : "stone"));

            float width = kind == SegmentKind.Narrow ? 2.5f : 7.2f;
            if (kind == SegmentKind.Gap)
            {
                CreateDeckBox(seg.rootObj.transform, seg.GetWorldPosition(seg.gapStart * 0.5f, 0, -0.4f), seg.YawDegrees, new Vector3(width, 0.8f, seg.gapStart), roadMat);
                float rem = len - seg.gapEnd;
                CreateDeckBox(seg.rootObj.transform, seg.GetWorldPosition(seg.gapEnd + rem * 0.5f, 0, -0.4f), seg.YawDegrees, new Vector3(width, 0.8f, rem), roadMat);
            }
            else
            {
                CreateDeckBox(seg.rootObj.transform, seg.GetWorldPosition(len * 0.5f, 0, -0.4f), seg.YawDegrees, new Vector3(width, 0.8f, len), roadMat);
            }
            return seg;
        }

        private void PopulateFairObstacles(TrackSegment seg, float speed)
        {
            if (seg.kind == SegmentKind.Turn || seg.kind == SegmentKind.Gap || seg.kind == SegmentKind.Narrow)
            {
                _coinManager?.SpawnLine(seg, 2f, seg.length - 2f, 0, seg.kind == SegmentKind.Gap ? 2.1f : 0f);
                return;
            }

            float minSpace = Mathf.Max(9f, speed * 0.58f);
            int pattern = Random.Range(0, 3); // 0=Jump bar, 1=Slide gate, 2=Solid lane block (leaves >=1 open lane)
            float sPos = seg.length * 0.48f;
            int safeLane = Random.Range(-1, 2);

            if (pattern == 0)
            {
                SpawnObstacleObj(seg, sPos, 0, new Vector3(6.2f, 0.98f, 0.85f), 0f, ObstacleActionType.JumpOver, new Color(0.58f, 0.36f, 0.2f));
                _coinManager?.SpawnLine(seg, sPos - 2f, sPos + 2f, 0, 2.2f);
            }
            else if (pattern == 1)
            {
                SpawnObstacleObj(seg, sPos, 0, new Vector3(6.4f, 1.75f, 1f), 1.05f, ObstacleActionType.SlideUnder, new Color(0.28f, 0.25f, 0.35f));
                _coinManager?.SpawnLine(seg, sPos - 2f, sPos + 2f, safeLane, 0.35f);
            }
            else
            {
                for (int l = -1; l <= 1; l++)
                {
                    if (l == safeLane) continue;
                    SpawnObstacleObj(seg, sPos, l * 2f, new Vector3(1.8f, 2.35f, 1.2f), 0f, ObstacleActionType.SwitchLane, new Color(0.45f, 0.42f, 0.38f));
                }
                _coinManager?.SpawnLine(seg, sPos - 2.4f, sPos + 2.4f, safeLane, 0f);
            }

            if (Random.value < 0.25f)
            {
                _powerUpManager?.SpawnWorldPickup(seg.GetWorldPosition(Mathf.Min(seg.length - 2f, sPos + minSpace * 0.45f), safeLane * 2f, 1.05f));
            }
        }

        private void SpawnObstacleObj(TrackSegment seg, float s, float lateral, Vector3 size, float bottomY, ObstacleActionType action, Color col)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.transform.SetParent(seg.rootObj.transform, false);
            go.transform.position = seg.GetWorldPosition(s, lateral, bottomY + size.y * 0.5f);
            go.transform.rotation = Quaternion.Euler(0, seg.YawDegrees, 0);
            go.transform.localScale = size;
            go.GetComponent<Renderer>().sharedMaterial = ProceduralHumanoidBuilder.CreateUrpLitMaterial(col);
            _obstacles.Add(new SpawnedObstacle { segId = seg.id, obj = go, action = action, size = size, bottomY = bottomY });
        }

        private static void CreateDeckBox(Transform parent, Vector3 pos, float yaw, Vector3 scale, Material mat)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.transform.SetParent(parent, false);
            go.transform.position = pos;
            go.transform.rotation = Quaternion.Euler(0, yaw, 0);
            go.transform.localScale = scale;
            go.GetComponent<Renderer>().sharedMaterial = mat;
        }

        public void ClearObstaclesAhead(Vector3 playerPos, float radius)
        {
            foreach (var o in _obstacles)
            {
                if (!o.destroyed && o.obj != null && Vector3.Distance(o.obj.transform.position, playerPos) < radius)
                {
                    o.destroyed = true;
                    o.obj.SetActive(false);
                }
            }
        }

        public bool TryHitObstacle(Vector3 playerPos, float yMin, float yMax, float radius, out string reason, out bool isEdgeGraze)
        {
            reason = "";
            isEdgeGraze = false;
            foreach (var o in _obstacles)
            {
                if (o.destroyed || o.obj == null) continue;
                Vector3 op = o.obj.transform.position;
                Vector3 localDelta = Quaternion.Inverse(o.obj.transform.rotation) * (playerPos - op);
                if (Mathf.Abs(localDelta.z) > o.size.z * 0.5f + radius * 0.7f) continue;
                if (Mathf.Abs(localDelta.x) > o.size.x * 0.5f + radius * 0.55f) continue;

                float obsMin = o.bottomY;
                float obsMax = o.bottomY + o.size.y;
                if (yMax <= obsMin + 0.08f || yMin >= obsMax - 0.12f) continue;

                o.destroyed = true;
                o.obj.SetActive(false);
                isEdgeGraze = o.action == ObstacleActionType.SwitchLane && Mathf.Abs(localDelta.x) > o.size.x * 0.36f;
                reason = $"Struck {o.action}";
                return true;
            }
            return false;
        }
    }
}

using System.Collections.Generic;
using ShadowChase.Core;
using UnityEngine;

namespace ShadowChase.Player
{
    public enum RigAnimState { Idle, Run, Sprint, Jump, Fall, Slide, Stumble, Victory }

    public class ProceduralHumanoidBuilder : MonoBehaviour
    {
        private Transform _pelvis, _torso, _head;
        private Transform _armL, _foreL, _armR, _foreR;
        private Transform _thighL, _calfL, _thighR, _calfR;
        private GameObject _shieldBubble;
        private readonly List<GameObject> _parts = new List<GameObject>();
        private RigAnimState _state = RigAnimState.Idle;
        private float _phase;
        private Material _skinMat, _fabricMat, _armorMat, _hairMat, _accentMat;

        private static Texture2D _stoneTex, _woodTex, _magmaTex, _iceTex, _fabricTex;

        public static Texture2D GetProceduralTexture(string kind)
        {
            if (_stoneTex == null) _stoneTex = BuildCheckerNoiseTex(new Color(0.55f, 0.49f, 0.4f), new Color(0.26f, 0.23f, 0.18f), 128);
            if (_woodTex == null) _woodTex = BuildCheckerNoiseTex(new Color(0.52f, 0.34f, 0.19f), new Color(0.28f, 0.17f, 0.09f), 128);
            if (_magmaTex == null) _magmaTex = BuildCheckerNoiseTex(new Color(0.95f, 0.35f, 0.06f), new Color(0.14f, 0.09f, 0.09f), 128);
            if (_iceTex == null) _iceTex = BuildCheckerNoiseTex(new Color(0.75f, 0.92f, 1f), new Color(0.55f, 0.78f, 0.95f), 128);
            if (_fabricTex == null) _fabricTex = BuildCheckerNoiseTex(new Color(0.95f, 0.96f, 0.98f), new Color(0.84f, 0.86f, 0.9f), 64);

            switch (kind)
            {
                case "wood": return _woodTex;
                case "magma": return _magmaTex;
                case "ice": return _iceTex;
                case "fabric": return _fabricTex;
                default: return _stoneTex;
            }
        }

        private static Texture2D BuildCheckerNoiseTex(Color a, Color b, int size)
        {
            var tex = new Texture2D(size, size, TextureFormat.RGBA32, true);
            for (int y = 0; y < size; y++)
            {
                for (int x = 0; x < size; x++)
                {
                    float n = Mathf.PerlinNoise(x * 0.12f, y * 0.12f);
                    tex.SetPixel(x, y, Color.Lerp(b, a, n));
                }
            }
            tex.Apply();
            return tex;
        }

        public static Material CreateUrpLitMaterial(Color baseColor, float metallic = 0.08f, float smoothness = 0.38f, Texture2D mainTex = null, Color? emission = null)
        {
            Shader shader = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
            var mat = new Material(shader);
            mat.color = baseColor;
            if (mat.HasProperty("_BaseColor")) mat.SetColor("_BaseColor", baseColor);
            if (mat.HasProperty("_Metallic")) mat.SetFloat("_Metallic", metallic);
            if (mat.HasProperty("_Smoothness")) mat.SetFloat("_Smoothness", smoothness);
            if (mainTex != null) mat.mainTexture = mainTex;
            if (emission.HasValue)
            {
                mat.EnableKeyword("_EMISSION");
                mat.SetColor("_EmissionColor", emission.Value);
            }
            return mat;
        }

        public void BuildCharacter(CharacterProfile profile, CharacterCustomization cust)
        {
            ClearParts();
            _skinMat = CreateUrpLitMaterial(profile.skinColor, 0.02f, 0.48f);
            _hairMat = CreateUrpLitMaterial(profile.hairColor, 0.05f, 0.32f);
            Color jacketCol = GetJacketColor(cust.jacketId);
            Color trouserCol = GetTrouserColor(cust.trouserId);
            Color shoeCol = GetShoeColor(cust.shoeId);
            Color accentCol = GetAccentColor(cust.skinId);

            _fabricMat = CreateUrpLitMaterial(jacketCol, cust.jacketId == "armor" ? 0.55f : 0.08f, 0.38f, GetProceduralTexture("fabric"));
            _armorMat = CreateUrpLitMaterial(trouserCol, 0.06f, 0.26f, GetProceduralTexture("fabric"));
            _accentMat = CreateUrpLitMaterial(accentCol, 0.65f, 0.72f);

            _pelvis = CreateNode("Pelvis", transform, new Vector3(0, 0.94f, 0));
            AddPrimitive(PrimitiveType.Cube, _pelvis, Vector3.zero, new Vector3(0.29f * profile.waistScale, 0.16f, 0.21f), _armorMat);
            AddPrimitive(PrimitiveType.Cube, _pelvis, new Vector3(0, 0.05f, 0.11f), new Vector3(0.08f, 0.055f, 0.02f), _accentMat);

            _torso = CreateNode("Torso", _pelvis, new Vector3(0, 0.1f, 0));
            AddPrimitive(PrimitiveType.Cylinder, _torso, new Vector3(0, 0.22f, 0), new Vector3(0.35f * profile.shoulderScale, 0.22f, 0.22f), _fabricMat);
            AddPrimitive(PrimitiveType.Cube, _torso, new Vector3(0, 0.41f, 0), new Vector3(0.42f * profile.shoulderScale, 0.08f, 0.22f), _fabricMat);

            // Neck & Sculpted Human Head with Eyes, Nose, Brow, Hair & Accessories
            AddPrimitive(PrimitiveType.Cylinder, _torso, new Vector3(0, 0.49f, 0), new Vector3(0.1f, 0.06f, 0.1f), _skinMat);
            _head = CreateNode("Head", _torso, new Vector3(0, 0.59f, 0.01f));
            AddPrimitive(PrimitiveType.Sphere, _head, new Vector3(0, 0.05f, -0.01f), new Vector3(0.195f, 0.215f, 0.215f), _skinMat);
            AddPrimitive(PrimitiveType.Sphere, _head, new Vector3(0, -0.025f, 0.025f), new Vector3(0.14f, 0.11f, 0.14f), _skinMat);
            AddPrimitive(PrimitiveType.Cube, _head, new Vector3(0, 0.02f, 0.105f), new Vector3(0.028f, 0.052f, 0.038f), _skinMat);

            Material scleraMat = CreateUrpLitMaterial(Color.white, 0, 0.8f);
            Material irisMat = CreateUrpLitMaterial(profile.eyeColor, 0, 0.85f);
            Material pupilMat = CreateUrpLitMaterial(Color.black, 0, 0.9f);
            foreach (int side in new[] { -1, 1 })
            {
                AddPrimitive(PrimitiveType.Sphere, _head, new Vector3(side * 0.04f, 0.045f, 0.094f), new Vector3(0.032f, 0.02f, 0.018f), scleraMat);
                AddPrimitive(PrimitiveType.Sphere, _head, new Vector3(side * 0.04f, 0.045f, 0.102f), new Vector3(0.017f, 0.017f, 0.01f), irisMat);
                AddPrimitive(PrimitiveType.Sphere, _head, new Vector3(side * 0.04f, 0.045f, 0.106f), new Vector3(0.009f, 0.009f, 0.008f), pupilMat);
                AddPrimitive(PrimitiveType.Cube, _head, new Vector3(side * 0.04f, 0.068f, 0.096f), new Vector3(0.036f, 0.01f, 0.015f), _hairMat);
            }

            // Hair Styles
            AddPrimitive(PrimitiveType.Sphere, _head, new Vector3(0, 0.095f, -0.018f), new Vector3(0.21f, 0.145f, 0.22f), _hairMat);
            if (cust.hairId == "ponytail" || cust.hairId == "braided")
                AddPrimitive(PrimitiveType.Cylinder, _head, new Vector3(0, 0.03f, -0.14f), new Vector3(0.07f, 0.14f, 0.07f), _hairMat);

            // Accessories
            if (cust.accessoryId == "hat")
            {
                Material hatMat = CreateUrpLitMaterial(new Color(0.42f, 0.28f, 0.16f));
                AddPrimitive(PrimitiveType.Cylinder, _head, new Vector3(0, 0.14f, 0), new Vector3(0.34f, 0.015f, 0.34f), hatMat);
                AddPrimitive(PrimitiveType.Cylinder, _head, new Vector3(0, 0.18f, 0), new Vector3(0.19f, 0.05f, 0.2f), hatMat);
            }
            else if (cust.accessoryId == "amulet")
            {
                AddPrimitive(PrimitiveType.Cube, _torso, new Vector3(0, 0.31f, 0.13f), new Vector3(0.07f, 0.08f, 0.03f),
                    CreateUrpLitMaterial(Color.cyan, 0.5f, 0.9f, null, Color.cyan * 1.4f));
            }

            // Arms
            BuildLimbPair(_torso, profile.shoulderScale, out _armL, out _foreL, out _armR, out _foreR);
            // Legs & Shoes
            Material shoeMat = CreateUrpLitMaterial(shoeCol, 0.1f, 0.5f);
            BuildLegPair(_pelvis, profile.waistScale, shoeMat, out _thighL, out _calfL, out _thighR, out _calfR);

            // Shield Bubble (inactive by default)
            _shieldBubble = AddPrimitive(PrimitiveType.Sphere, transform, new Vector3(0, 0.95f, 0), Vector3.one * 1.85f,
                CreateUrpLitMaterial(new Color(0.25f, 0.92f, 1f, 0.28f), 0.2f, 0.9f, null, new Color(0.1f, 0.5f, 0.9f)));
            _shieldBubble.SetActive(false);

            transform.localScale = Vector3.one * profile.heightScale;
        }

        private void BuildLimbPair(Transform parent, float shoulderScale, out Transform armL, out Transform foreL, out Transform armR, out Transform foreR)
        {
            armL = CreateNode("ArmL", parent, new Vector3(-0.23f * shoulderScale, 0.4f, 0));
            AddPrimitive(PrimitiveType.Cylinder, armL, new Vector3(0, -0.14f, 0), new Vector3(0.1f, 0.14f, 0.1f), _fabricMat);
            foreL = CreateNode("ForeL", armL, new Vector3(0, -0.28f, 0));
            AddPrimitive(PrimitiveType.Cylinder, foreL, new Vector3(0, -0.125f, 0), new Vector3(0.085f, 0.13f, 0.085f), _skinMat);

            armR = CreateNode("ArmR", parent, new Vector3(0.23f * shoulderScale, 0.4f, 0));
            AddPrimitive(PrimitiveType.Cylinder, armR, new Vector3(0, -0.14f, 0), new Vector3(0.1f, 0.14f, 0.1f), _fabricMat);
            foreR = CreateNode("ForeR", armR, new Vector3(0, -0.28f, 0));
            AddPrimitive(PrimitiveType.Cylinder, foreR, new Vector3(0, -0.125f, 0), new Vector3(0.085f, 0.13f, 0.085f), _skinMat);
        }

        private void BuildLegPair(Transform parent, float waistScale, Material shoeMat, out Transform thighL, out Transform calfL, out Transform thighR, out Transform calfR)
        {
            thighL = CreateNode("ThighL", parent, new Vector3(-0.1f * waistScale, -0.05f, 0));
            AddPrimitive(PrimitiveType.Cylinder, thighL, new Vector3(0, -0.21f, 0), new Vector3(0.14f, 0.21f, 0.14f), _armorMat);
            calfL = CreateNode("CalfL", thighL, new Vector3(0, -0.42f, 0));
            AddPrimitive(PrimitiveType.Cylinder, calfL, new Vector3(0, -0.2f, 0), new Vector3(0.11f, 0.2f, 0.11f), _armorMat);
            AddPrimitive(PrimitiveType.Cube, calfL, new Vector3(0, -0.41f, 0.04f), new Vector3(0.12f, 0.1f, 0.25f), shoeMat);

            thighR = CreateNode("ThighR", parent, new Vector3(0.1f * waistScale, -0.05f, 0));
            AddPrimitive(PrimitiveType.Cylinder, thighR, new Vector3(0, -0.21f, 0), new Vector3(0.14f, 0.21f, 0.14f), _armorMat);
            calfR = CreateNode("CalfR", thighR, new Vector3(0, -0.42f, 0));
            AddPrimitive(PrimitiveType.Cylinder, calfR, new Vector3(0, -0.2f, 0), new Vector3(0.11f, 0.2f, 0.11f), _armorMat);
            AddPrimitive(PrimitiveType.Cube, calfR, new Vector3(0, -0.41f, 0.04f), new Vector3(0.12f, 0.1f, 0.25f), shoeMat);
        }

        public void SetAnimState(RigAnimState state) => _state = state;
        public void SetShieldVisible(bool visible) { if (_shieldBubble != null) _shieldBubble.SetActive(visible); }

        public void TickAnimation(float dt, float speedRatio = 1f)
        {
            if (_pelvis == null) return;
            float cadence = _state == RigAnimState.Sprint ? 13.5f : _state == RigAnimState.Run ? 10.5f * (0.85f + speedRatio * 0.3f) : 2.4f;
            _phase += dt * cadence;
            float s = Mathf.Sin(_phase);
            float c = Mathf.Cos(_phase);
            float t = Mathf.Clamp01(dt * 16f);

            Vector3 targetPelvisPos = new Vector3(0, 0.94f, 0);
            float pelvisPitch = 0, torsoPitch = 0, armLP = 0, armRP = 0, foreLP = -18f, foreRP = -18f, thighLP = 0, thighRP = 0, kneeLP = 5f, kneeRP = 5f;

            if (_state == RigAnimState.Run || _state == RigAnimState.Sprint)
            {
                float sp = _state == RigAnimState.Sprint ? 1.2f : 1f;
                targetPelvisPos.y = 0.9f + Mathf.Abs(c) * 0.075f;
                pelvisPitch = 10f * sp;
                torsoPitch = 12f * sp;
                armLP = s * 54f * sp;
                armRP = -s * 54f * sp;
                foreLP = -65f - Mathf.Max(0, s) * 25f;
                foreRP = -65f - Mathf.Max(0, -s) * 25f;
                thighLP = -s * 52f * sp;
                thighRP = s * 52f * sp;
                kneeLP = 15f + Mathf.Max(0, s) * 65f;
                kneeRP = 15f + Mathf.Max(0, -s) * 65f;
            }
            else if (_state == RigAnimState.Jump || _state == RigAnimState.Fall)
            {
                pelvisPitch = -6f;
                armLP = -55f;
                armRP = 35f;
                thighLP = -48f;
                kneeLP = 68f;
                thighRP = 18f;
                kneeRP = 26f;
            }
            else if (_state == RigAnimState.Slide)
            {
                targetPelvisPos.y = 0.36f;
                pelvisPitch = -56f;
                torsoPitch = -18f;
                armLP = 25f;
                armRP = -35f;
                thighLP = -25f;
                kneeLP = 10f;
                thighRP = -55f;
                kneeRP = 95f;
            }
            else if (_state == RigAnimState.Stumble)
            {
                targetPelvisPos.y = 0.85f;
                pelvisPitch = -15f;
                armLP = -40f;
                armRP = -40f;
            }

            _pelvis.localPosition = Vector3.Lerp(_pelvis.localPosition, targetPelvisPos, t);
            _pelvis.localRotation = Quaternion.Slerp(_pelvis.localRotation, Quaternion.Euler(pelvisPitch, 0, 0), t);
            _torso.localRotation = Quaternion.Slerp(_torso.localRotation, Quaternion.Euler(torsoPitch, 0, 0), t);
            _armL.localRotation = Quaternion.Slerp(_armL.localRotation, Quaternion.Euler(armLP, 0, 10f), t);
            _armR.localRotation = Quaternion.Slerp(_armR.localRotation, Quaternion.Euler(armRP, 0, -10f), t);
            _foreL.localRotation = Quaternion.Slerp(_foreL.localRotation, Quaternion.Euler(foreLP, 0, 0), t);
            _foreR.localRotation = Quaternion.Slerp(_foreR.localRotation, Quaternion.Euler(foreRP, 0, 0), t);
            _thighL.localRotation = Quaternion.Slerp(_thighL.localRotation, Quaternion.Euler(thighLP, 0, 0), t);
            _thighR.localRotation = Quaternion.Slerp(_thighR.localRotation, Quaternion.Euler(thighRP, 0, 0), t);
            _calfL.localRotation = Quaternion.Slerp(_calfL.localRotation, Quaternion.Euler(kneeLP, 0, 0), t);
            _calfR.localRotation = Quaternion.Slerp(_calfR.localRotation, Quaternion.Euler(kneeRP, 0, 0), t);
        }

        private Transform CreateNode(string name, Transform parent, Vector3 localPos)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            go.transform.localPosition = localPos;
            _parts.Add(go);
            return go.transform;
        }

        private GameObject AddPrimitive(PrimitiveType type, Transform parent, Vector3 pos, Vector3 scale, Material mat)
        {
            var go = GameObject.CreatePrimitive(type);
            var col = go.GetComponent<Collider>();
            if (col != null) Destroy(col);
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            go.transform.localScale = scale;
            go.GetComponent<Renderer>().sharedMaterial = mat;
            _parts.Add(go);
            return go;
        }

        private void ClearParts()
        {
            foreach (var p in _parts) if (p != null) Destroy(p);
            _parts.Clear();
        }

        private static Color GetJacketColor(string id) => id == "vest" ? new Color(0.31f, 0.36f, 0.26f) : id == "parka" ? new Color(0.2f, 0.35f, 0.47f) : id == "armor" ? new Color(0.55f, 0.43f, 0.2f) : new Color(0.42f, 0.26f, 0.16f);
        private static Color GetTrouserColor(string id) => id == "breeches" ? new Color(0.17f, 0.21f, 0.27f) : id == "athletic" ? new Color(0.11f, 0.13f, 0.18f) : new Color(0.25f, 0.23f, 0.2f);
        private static Color GetShoeColor(string id) => id == "trainers" ? new Color(0.84f, 0.27f, 0.23f) : id == "greaves" ? new Color(0.54f, 0.41f, 0.19f) : new Color(0.24f, 0.15f, 0.09f);
        private static Color GetAccentColor(string id) => id == "royalgold" ? new Color(1f, 0.85f, 0.3f) : id == "stealth" ? new Color(0.22f, 0.74f, 0.97f) : new Color(0.91f, 0.7f, 0.29f);
    }
}

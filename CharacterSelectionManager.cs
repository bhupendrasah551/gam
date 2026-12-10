using ShadowChase.Core;
using ShadowChase.Player;
using UnityEngine;

namespace ShadowChase.Systems
{
    public class CharacterSelectionManager : MonoBehaviour
    {
        public ProceduralHumanoidBuilder previewRig;
        public float turntableYaw = 25f;

        public void RebuildPreview(string characterId)
        {
            if (previewRig == null) return;
            var profile = GameCatalog.GetCharacter(characterId);
            var cust = SaveSystem.Instance.GetCustomization(characterId);
            previewRig.BuildCharacter(profile, cust);
        }

        public bool SelectOrUnlock(string characterId)
        {
            var data = SaveSystem.Instance.Data;
            var profile = GameCatalog.GetCharacter(characterId);
            if (!data.unlockedCharacters.Contains(characterId))
            {
                if (data.coins < profile.unlockCoinCost) return false;
                data.coins -= profile.unlockCoinCost;
                data.unlockedCharacters.Add(characterId);
            }
            data.selectedCharacterId = characterId;
            SaveSystem.Instance.Save();
            RebuildPreview(characterId);
            return true;
        }

        private void Update()
        {
            if (previewRig != null && previewRig.gameObject.activeInHierarchy)
            {
                previewRig.TickAnimation(Time.deltaTime, 1f);
                if (Input.GetMouseButton(0))
                {
                    turntableYaw -= Input.GetAxis("Mouse X") * 4.5f;
                }
                previewRig.transform.rotation = Quaternion.Euler(0f, turntableYaw, 0f);
            }
        }
    }
}

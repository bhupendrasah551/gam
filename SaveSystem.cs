using System;
using System.IO;
using UnityEngine;

namespace ShadowChase.Core
{
    public interface ICloudSaveProvider
    {
        void UploadSave(string jsonPayload);
        void DownloadSave(Action<string> onLoaded);
    }

    public class SaveSystem : MonoBehaviour
    {
        public static SaveSystem Instance { get; private set; }
        public PlayerSaveData Data { get; private set; }

        private string SaveFilePath => Path.Combine(Application.persistentDataPath, "shadow_chase_save.json");
        private ICloudSaveProvider _cloudProvider;

        private void Awake()
        {
            if (Instance != null && Instance != this) { Destroy(gameObject); return; }
            Instance = this;
            DontDestroyOnLoad(gameObject);
            Load();
        }

        public void RegisterCloudProvider(ICloudSaveProvider provider) => _cloudProvider = provider;

        public void Load()
        {
            try
            {
                if (File.Exists(SaveFilePath))
                {
                    string json = File.ReadAllText(SaveFilePath);
                    Data = JsonUtility.FromJson<PlayerSaveData>(json) ?? CreateDefault();
                }
                else
                {
                    Data = CreateDefault();
                    Save();
                }
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[SaveSystem] Failed loading save, falling back to defaults: {ex.Message}");
                Data = CreateDefault();
            }
            EnsureSeededCollections();
        }

        public void Save()
        {
            try
            {
                string json = JsonUtility.ToJson(Data, true);
                string tmp = SaveFilePath + ".tmp";
                File.WriteAllText(tmp, json);
                if (File.Exists(SaveFilePath)) File.Delete(SaveFilePath);
                File.Move(tmp, SaveFilePath);
                _cloudProvider?.UploadSave(json);
            }
            catch (Exception ex)
            {
                Debug.LogError($"[SaveSystem] Save error: {ex.Message}");
            }
        }

        public CharacterCustomization GetCustomization(string charId)
        {
            foreach (var pair in Data.characterCustomizations)
            {
                if (pair.characterId == charId) return pair.customization;
            }
            var profile = GameCatalog.GetCharacter(charId);
            var cust = JsonUtility.FromJson<CharacterCustomization>(JsonUtility.ToJson(profile.defaultCustomization));
            Data.characterCustomizations.Add(new CharacterCustomizationPair { characterId = charId, customization = cust });
            return cust;
        }

        public int GetPowerUpLevel(PowerUpType type)
        {
            foreach (var p in Data.powerUpLevels) if (p.type == type) return Mathf.Clamp(p.level, 1, 5);
            Data.powerUpLevels.Add(new PowerUpLevelPair { type = type, level = 1 });
            return 1;
        }

        public void UpgradePowerUp(PowerUpType type)
        {
            foreach (var p in Data.powerUpLevels)
            {
                if (p.type == type) { p.level = Mathf.Min(5, p.level + 1); Save(); return; }
            }
            Data.powerUpLevels.Add(new PowerUpLevelPair { type = type, level = 2 });
            Save();
        }

        public int XpForNextLevel() => 400 + (Data.level - 1) * 250;

        public bool AddXp(int amount)
        {
            Data.xp += Mathf.Max(0, amount);
            bool leveled = false;
            while (Data.xp >= XpForNextLevel())
            {
                Data.xp -= XpForNextLevel();
                Data.level++;
                Data.coins += 150;
                Data.diamonds += 3;
                leveled = true;
            }
            return leveled;
        }

        private PlayerSaveData CreateDefault()
        {
            var data = new PlayerSaveData();
            data.leaderboard.Add(new LeaderboardEntry { playerName = "Valeria Vance", distance = 2420, score = 42800, characterName = "Olivia James" });
            data.leaderboard.Add(new LeaderboardEntry { playerName = "Kaelen Thorne", distance = 1680, score = 28450, characterName = "Noah Blake" });
            data.leaderboard.Add(new LeaderboardEntry { playerName = "Mira Solis", distance = 980, score = 15100, characterName = "Sophia Williams" });
            return data;
        }

        private void EnsureSeededCollections()
        {
            if (Data.missions.Count == 0)
            {
                string[] ids = { "m_dist_500", "m_coins_60", "m_jumps_25", "m_slides_20", "m_powerups_8", "m_dist_2000" };
                foreach (var id in ids) Data.missions.Add(new MissionProgress { id = id });
            }
            if (Data.powerUpLevels.Count == 0)
            {
                foreach (PowerUpType t in Enum.GetValues(typeof(PowerUpType)))
                    Data.powerUpLevels.Add(new PowerUpLevelPair { type = t, level = 1 });
            }
        }
    }
}

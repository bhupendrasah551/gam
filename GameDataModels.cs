using System;
using System.Collections.Generic;
using UnityEngine;

namespace ShadowChase.Core
{
    public enum GameState { MainMenu, CharacterSelect, Playing, Paused, GameOver }
    public enum GameMode { Classic, TimeChallenge, Mission, Survival, Exploration }
    public enum DifficultyStage { Beginner, Normal, Advanced, Expert, Master, Legendary }
    public enum QualityTier { Low, Medium, High, Ultra }
    public enum BiomeId { Temple, Jungle, Volcano, City, Frozen, Dungeon }
    public enum PowerUpType { Magnet, Shield, SpeedBoost, ScoreMultiplier, DoubleCoins }
    public enum CoinTier { Bronze, Silver, Gold, Diamond, Artifact }

    public enum ObstacleActionType { JumpOver, SlideUnder, SwitchLane, MovingHazard, FallingHazard }

    [Serializable]
    public class CharacterCustomization
    {
        public string skinId = "classic";
        public string jacketId = "leather";
        public string trouserId = "cargo";
        public string shoeId = "trail";
        public string hairId = "swept";
        public string accessoryId = "satchel";
    }

    [Serializable]
    public class CharacterProfile
    {
        public string id;
        public string displayName;
        public string roleTitle;
        public string biography;
        public string abilityId;
        public string abilityName;
        public string abilityDescription;
        public int unlockCoinCost;
        public float heightScale = 1f;
        public float shoulderScale = 1f;
        public float waistScale = 1f;
        public Color skinColor;
        public Color eyeColor;
        public Color hairColor;
        public CharacterCustomization defaultCustomization;
    }

    [Serializable]
    public class BiomeConfig
    {
        public BiomeId id;
        public string displayName;
        public string difficultyLabel;
        public int unlockDistance;
        public Color skyTop;
        public Color skyHorizon;
        public Color sunColor;
        public Color fogColor;
        public float fogDensity;
        public Color ambientSky;
        public Color ambientGround;
        public Color waterOrLavaColor;
        public bool isLava;
        public float slipperiness;
        public string[] obstacleKeys;
    }

    [Serializable]
    public class DifficultyProfile
    {
        public DifficultyStage stage;
        public int minDistance;
        public float baseSpeed;
        public float maxSpeed;
        public float spawnSpacing;
        public float multiHazardChance;
    }

    [Serializable]
    public class MissionProgress
    {
        public string id;
        public bool claimed;
        public int progress;
    }

    [Serializable]
    public class LeaderboardEntry
    {
        public string playerName;
        public int distance;
        public int score;
        public string characterName;
        public bool isLocalPlayer;
    }

    [Serializable]
    public class GameSettingsData
    {
        public QualityTier quality = QualityTier.High;
        public int targetFps = 60;
        public float resolutionScale = 1.0f;
        public bool fullscreen = true;
        public bool vSync = true;
        public bool adaptivePerformance = true;
        public float musicVolume = 0.6f;
        public float sfxVolume = 0.8f;
        public float ambienceVolume = 0.65f;
    }

    [Serializable]
    public class PlayerSaveData
    {
        public int schemaVersion = 1;
        public int coins = 350;
        public int diamonds = 10;
        public int artifacts = 0;
        public int reviveTokens = 2;
        public int xp = 0;
        public int level = 1;
        public string selectedCharacterId = "alex";
        public List<string> unlockedCharacters = new List<string> { "alex" };
        public List<string> ownedCustomizationKeys = new List<string>
        {
            "skin:classic", "jacket:leather", "trouser:cargo", "shoe:trail", "hair:swept", "acc:satchel"
        };
        public List<string> unlockedBiomes = new List<string> { "Temple" };
        public List<CharacterCustomizationPair> characterCustomizations = new List<CharacterCustomizationPair>();
        public List<PowerUpLevelPair> powerUpLevels = new List<PowerUpLevelPair>();
        public int bestScore;
        public int bestDistance;
        public int runsCompleted;
        public int lifetimeCoins;
        public int cumulativeDistance;
        public int totalJumps;
        public int totalSlides;
        public int totalPowerUps;
        public List<MissionProgress> missions = new List<MissionProgress>();
        public List<string> claimedAchievements = new List<string>();
        public int dailyStreak;
        public string lastDailyClaimDate = "";
        public List<LeaderboardEntry> leaderboard = new List<LeaderboardEntry>();
        public GameSettingsData settings = new GameSettingsData();
    }

    [Serializable]
    public class CharacterCustomizationPair
    {
        public string characterId;
        public CharacterCustomization customization;
    }

    [Serializable]
    public class PowerUpLevelPair
    {
        public PowerUpType type;
        public int level = 1;
    }
}

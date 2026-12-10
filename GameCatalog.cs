using System.Collections.Generic;
using UnityEngine;

namespace ShadowChase.Core
{
    public static class GameCatalog
    {
        public static readonly List<CharacterProfile> Characters = new List<CharacterProfile>
        {
            new CharacterProfile
            {
                id = "alex", displayName = "Alex Morgan", roleTitle = "The Adventurer",
                biography = "Fearless cartographer who uncovered the Sun Tablet and awakened the Shadow Guardian.",
                abilityId = "adrenaline_dash", abilityName = "Adrenaline Dash",
                abilityDescription = "Invulnerable forward surge for 4.5s with magnetic coin attraction.",
                unlockCoinCost = 0, heightScale = 1.0f, shoulderScale = 1.04f, waistScale = 0.96f,
                skinColor = new Color(0.85f, 0.61f, 0.47f), eyeColor = new Color(0.23f, 0.43f, 0.55f), hairColor = new Color(0.16f, 0.11f, 0.09f),
                defaultCustomization = new CharacterCustomization()
            },
            new CharacterProfile
            {
                id = "ethan", displayName = "Ethan Carter", roleTitle = "The Treasure Hunter",
                biography = "Former naval salvager with an instinct for buried vaults and gilded coinage.",
                abilityId = "golden_sense", abilityName = "Golden Sense",
                abilityDescription = "Doubles coin values and radiates a wide magnetic pull for 6s.",
                unlockCoinCost = 500, heightScale = 1.02f, shoulderScale = 1.08f, waistScale = 0.98f,
                skinColor = new Color(0.78f, 0.52f, 0.37f), eyeColor = new Color(0.29f, 0.22f, 0.16f), hairColor = new Color(0.11f, 0.09f, 0.09f),
                defaultCustomization = new CharacterCustomization { skinId = "expedition", jacketId = "vest", hairId = "undercut", accessoryId = "compass" }
            },
            new CharacterProfile
            {
                id = "sophia", displayName = "Sophia Williams", roleTitle = "The Explorer",
                biography = "Botanical mountaineer agile enough to clear shattered chasms with airborne precision.",
                abilityId = "vine_stride", abilityName = "Skyline Stride",
                abilityDescription = "Featherweight extended jump arc and score multiplier for 6s.",
                unlockCoinCost = 1500, heightScale = 0.96f, shoulderScale = 0.92f, waistScale = 0.88f,
                skinColor = new Color(0.89f, 0.67f, 0.54f), eyeColor = new Color(0.18f, 0.49f, 0.43f), hairColor = new Color(0.39f, 0.2f, 0.11f),
                defaultCustomization = new CharacterCustomization { jacketId = "vest", trouserId = "athletic", shoeId = "trainers", hairId = "ponytail", accessoryId = "scarf" }
            },
            new CharacterProfile
            {
                id = "daniel", displayName = "Daniel Brooks", roleTitle = "The Mountain Runner",
                biography = "High-altitude rescue runner hardened against blizzards, collapses, and treacherous ridges.",
                abilityId = "iron_stamina", abilityName = "Iron Stamina",
                abilityDescription = "Grants an instant Runic Shield and pushes the Shadow Guardian far back.",
                unlockCoinCost = 3000, heightScale = 1.05f, shoulderScale = 1.12f, waistScale = 1.02f,
                skinColor = new Color(0.55f, 0.34f, 0.24f), eyeColor = new Color(0.17f, 0.12f, 0.09f), hairColor = new Color(0.07f, 0.07f, 0.09f),
                defaultCustomization = new CharacterCustomization { skinId = "frostguard", jacketId = "parka", shoeId = "greaves", accessoryId = "goggles" }
            },
            new CharacterProfile
            {
                id = "isabella", displayName = "Isabella Rose", roleTitle = "The Archaeologist",
                biography = "Epigrapher fluent in forgotten runic wards who channels relic barriers against traps.",
                abilityId = "relic_ward", abilityName = "Relic Ward",
                abilityDescription = "Summons a Runic Shield and activates Double Coins for 6s.",
                unlockCoinCost = 4500, heightScale = 0.97f, shoulderScale = 0.91f, waistScale = 0.87f,
                skinColor = new Color(0.81f, 0.63f, 0.5f), eyeColor = new Color(0.29f, 0.36f, 0.23f), hairColor = new Color(0.11f, 0.08f, 0.08f),
                defaultCustomization = new CharacterCustomization { skinId = "royalgold", trouserId = "breeches", hairId = "braided", accessoryId = "amulet" }
            },
            new CharacterProfile
            {
                id = "noah", displayName = "Noah Blake", roleTitle = "The Shadow Hunter",
                biography = "Stealth tracker raised on ancient lore who slips like smoke past solid barriers.",
                abilityId = "phantom_phase", abilityName = "Phantom Phase",
                abilityDescription = "Phase cleanly through ground barriers and traps without harm for 4.8s.",
                unlockCoinCost = 6500, heightScale = 1.01f, shoulderScale = 1.03f, waistScale = 0.94f,
                skinColor = new Color(0.9f, 0.72f, 0.61f), eyeColor = new Color(0.43f, 0.53f, 0.6f), hairColor = new Color(0.23f, 0.21f, 0.23f),
                defaultCustomization = new CharacterCustomization { skinId = "stealth", trouserId = "breeches", shoeId = "stealth", hairId = "undercut", accessoryId = "cloak" }
            },
            new CharacterProfile
            {
                id = "olivia", displayName = "Olivia James", roleTitle = "The Ancient Warrior",
                biography = "Descendant of temple sentinels trained in ceremonial blade arts and fearless leaps.",
                abilityId = "sunblade_cleave", abilityName = "Sunblade Shockwave",
                abilityDescription = "Shatters nearby obstacles ahead into showered bonus coins.",
                unlockCoinCost = 9000, heightScale = 0.99f, shoulderScale = 0.97f, waistScale = 0.9f,
                skinColor = new Color(0.44f, 0.26f, 0.17f), eyeColor = new Color(0.23f, 0.15f, 0.09f), hairColor = new Color(0.06f, 0.06f, 0.08f),
                defaultCustomization = new CharacterCustomization { skinId = "royalgold", jacketId = "armor", trouserId = "greaves", shoeId = "greaves", hairId = "braided", accessoryId = "amulet" }
            },
            new CharacterProfile
            {
                id = "ryan", displayName = "Ryan Cooper", roleTitle = "The Professional Athlete",
                biography = "Olympic decathlete recruited for unmatched sprint cadence and split-second reflexes.",
                abilityId = "hyper_sprint", abilityName = "Hyper Sprint",
                abilityDescription = "Blazing supersonic sprint with invulnerability and 2x score rate.",
                unlockCoinCost = 12000, heightScale = 1.03f, shoulderScale = 1.07f, waistScale = 0.95f,
                skinColor = new Color(0.94f, 0.77f, 0.66f), eyeColor = new Color(0.2f, 0.39f, 0.64f), hairColor = new Color(0.54f, 0.35f, 0.2f),
                defaultCustomization = new CharacterCustomization { skinId = "expedition", jacketId = "vest", trouserId = "athletic", shoeId = "trainers", accessoryId = "hat" }
            }
        };

        public static readonly List<BiomeConfig> Biomes = new List<BiomeConfig>
        {
            new BiomeConfig
            {
                id = BiomeId.Temple, displayName = "Ancient Temple", difficultyLabel = "Easy", unlockDistance = 0,
                skyTop = new Color(0.16f, 0.35f, 0.56f), skyHorizon = new Color(0.85f, 0.62f, 0.38f),
                sunColor = new Color(1f, 0.89f, 0.7f), fogColor = new Color(0.72f, 0.59f, 0.45f), fogDensity = 0.0085f,
                ambientSky = new Color(0.44f, 0.55f, 0.72f), ambientGround = new Color(0.23f, 0.2f, 0.14f),
                waterOrLavaColor = new Color(0.11f, 0.48f, 0.53f), isLava = false, slipperiness = 0f,
                obstacleKeys = new[] { "stone_wall", "wooden_barrier", "broken_pillar", "small_gap", "broken_bridge", "hanging_vine" }
            },
            new BiomeConfig
            {
                id = BiomeId.Jungle, displayName = "Dark Jungle", difficultyLabel = "Medium", unlockDistance = 350,
                skyTop = new Color(0.05f, 0.16f, 0.15f), skyHorizon = new Color(0.29f, 0.47f, 0.41f),
                sunColor = new Color(0.72f, 0.92f, 0.72f), fogColor = new Color(0.15f, 0.28f, 0.24f), fogDensity = 0.0115f,
                ambientSky = new Color(0.3f, 0.47f, 0.4f), ambientGround = new Color(0.11f, 0.16f, 0.11f),
                waterOrLavaColor = new Color(0.08f, 0.38f, 0.35f), isLava = false, slipperiness = 0.25f,
                obstacleKeys = new[] { "tree_root", "fallen_log", "hanging_branch", "water_hazard", "narrow_bridge", "wooden_barrier" }
            },
            new BiomeConfig
            {
                id = BiomeId.Volcano, displayName = "Volcanic Mountain", difficultyLabel = "Hard", unlockDistance = 750,
                skyTop = new Color(0.12f, 0.04f, 0.04f), skyHorizon = new Color(0.66f, 0.21f, 0.08f),
                sunColor = new Color(1f, 0.6f, 0.31f), fogColor = new Color(0.36f, 0.13f, 0.07f), fogDensity = 0.011f,
                ambientSky = new Color(0.56f, 0.22f, 0.13f), ambientGround = new Color(0.16f, 0.07f, 0.04f),
                waterOrLavaColor = new Color(1f, 0.33f, 0.08f), isLava = true, slipperiness = 0f,
                obstacleKeys = new[] { "fire_barrier", "falling_rock", "collapsing_platform", "deep_gap", "stone_wall", "moving_block" }
            },
            new BiomeConfig
            {
                id = BiomeId.City, displayName = "Forgotten City", difficultyLabel = "Very Hard", unlockDistance = 1200,
                skyTop = new Color(0.12f, 0.15f, 0.24f), skyHorizon = new Color(0.58f, 0.49f, 0.42f),
                sunColor = new Color(1f, 0.82f, 0.61f), fogColor = new Color(0.39f, 0.35f, 0.35f), fogDensity = 0.0095f,
                ambientSky = new Color(0.44f, 0.47f, 0.56f), ambientGround = new Color(0.17f, 0.16f, 0.17f),
                waterOrLavaColor = new Color(0.17f, 0.37f, 0.47f), isLava = false, slipperiness = 0f,
                obstacleKeys = new[] { "moving_block", "sliding_gate", "collapsing_platform", "narrow_passage", "deep_gap", "falling_rock" }
            },
            new BiomeConfig
            {
                id = BiomeId.Frozen, displayName = "Frozen Kingdom", difficultyLabel = "Extreme", unlockDistance = 1700,
                skyTop = new Color(0.09f, 0.22f, 0.37f), skyHorizon = new Color(0.65f, 0.8f, 0.91f),
                sunColor = new Color(0.9f, 0.97f, 1f), fogColor = new Color(0.48f, 0.65f, 0.78f), fogDensity = 0.0105f,
                ambientSky = new Color(0.56f, 0.72f, 0.85f), ambientGround = new Color(0.18f, 0.27f, 0.38f),
                waterOrLavaColor = new Color(0.3f, 0.65f, 0.85f), isLava = false, slipperiness = 0.65f,
                obstacleKeys = new[] { "ice_barrier", "falling_icicle", "collapsing_platform", "deep_gap", "narrow_bridge", "moving_block" }
            },
            new BiomeConfig
            {
                id = BiomeId.Dungeon, displayName = "Underground Dungeon", difficultyLabel = "Legendary", unlockDistance = 2300,
                skyTop = new Color(0.04f, 0.03f, 0.09f), skyHorizon = new Color(0.15f, 0.1f, 0.29f),
                sunColor = new Color(0.61f, 0.49f, 1f), fogColor = new Color(0.1f, 0.07f, 0.2f), fogDensity = 0.013f,
                ambientSky = new Color(0.31f, 0.23f, 0.52f), ambientGround = new Color(0.08f, 0.06f, 0.14f),
                waterOrLavaColor = new Color(0.11f, 0.31f, 0.47f), isLava = false, slipperiness = 0.1f,
                obstacleKeys = new[] { "low_ceiling", "rotating_barrier", "narrow_passage", "sliding_gate", "fire_barrier", "deep_gap" }
            }
        };

        public static readonly List<DifficultyProfile> DifficultyProfiles = new List<DifficultyProfile>
        {
            new DifficultyProfile { stage = DifficultyStage.Beginner,  minDistance = 0,    baseSpeed = 14.5f, maxSpeed = 18.0f, spawnSpacing = 19.5f, multiHazardChance = 0.05f },
            new DifficultyProfile { stage = DifficultyStage.Normal,    minDistance = 300,  baseSpeed = 17.5f, maxSpeed = 21.5f, spawnSpacing = 17.5f, multiHazardChance = 0.22f },
            new DifficultyProfile { stage = DifficultyStage.Advanced,  minDistance = 700,  baseSpeed = 20.5f, maxSpeed = 24.5f, spawnSpacing = 16.0f, multiHazardChance = 0.38f },
            new DifficultyProfile { stage = DifficultyStage.Expert,    minDistance = 1200, baseSpeed = 23.5f, maxSpeed = 27.5f, spawnSpacing = 14.8f, multiHazardChance = 0.52f },
            new DifficultyProfile { stage = DifficultyStage.Master,    minDistance = 1800, baseSpeed = 26.0f, maxSpeed = 30.5f, spawnSpacing = 13.8f, multiHazardChance = 0.68f },
            new DifficultyProfile { stage = DifficultyStage.Legendary, minDistance = 2500, baseSpeed = 29.0f, maxSpeed = 34.5f, spawnSpacing = 12.8f, multiHazardChance = 0.82f }
        };

        public static CharacterProfile GetCharacter(string id)
        {
            foreach (var c in Characters) if (c.id == id) return c;
            return Characters[0];
        }

        public static BiomeConfig GetBiome(BiomeId id)
        {
            foreach (var b in Biomes) if (b.id == id) return b;
            return Biomes[0];
        }
    }
}

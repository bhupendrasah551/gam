// Complete static catalog for Shadow Chase: The Lost Kingdom

export const QUALITY_PRESETS = {
  low: {
    label: "Low",
    dprScale: 0.65,
    shadowSize: 512,
    shadows: false,
    postProcess: false,
    particles: 0.35,
    drawDistance: 95,
    waterReflections: false
  },
  medium: {
    label: "Medium",
    dprScale: 0.85,
    shadowSize: 1024,
    shadows: true,
    postProcess: true,
    particles: 0.65,
    drawDistance: 125,
    waterReflections: true
  },
  high: {
    label: "High",
    dprScale: 1.0,
    shadowSize: 1536,
    shadows: true,
    postProcess: true,
    particles: 1.0,
    drawDistance: 155,
    waterReflections: true
  },
  ultra: {
    label: "Ultra",
    dprScale: 1.25,
    shadowSize: 2048,
    shadows: true,
    postProcess: true,
    particles: 1.4,
    drawDistance: 185,
    waterReflections: true
  }
};

export const CHARACTERS = [
  {
    id: "alex",
    name: "Alex Morgan",
    title: "The Adventurer",
    gender: "male",
    bio: "A fearless cartographer who decoded the Sun Tablet and inadvertently woke the Shadow Guardian.",
    abilityId: "adrenaline_dash",
    abilityName: "Adrenaline Dash",
    abilityDesc: "Surge forward invulnerably for 4.5s while pulling nearby coins.",
    unlockType: "free",
    unlockCost: 0,
    unlockLabel: "Starter Hero",
    proportions: { height: 1.0, shoulder: 1.04, waist: 0.96 },
    skinColor: "#d99b78",
    eyeColor: "#3b6e8c",
    hairColor: "#2a1d17",
    defaultCust: { skin: "classic", jacket: "leather", trouser: "cargo", shoe: "trail", hair: "swept", acc: "satchel" }
  },
  {
    id: "ethan",
    name: "Ethan Carter",
    title: "The Treasure Hunter",
    gender: "male",
    bio: "Former naval salvager with an uncanny instinct for buried vaults and gilded coinage.",
    abilityId: "golden_sense",
    abilityName: "Golden Sense",
    abilityDesc: "Doubles coin values and radiates a wide magnetic field for 6s.",
    unlockType: "coins",
    unlockCost: 500,
    unlockLabel: "500 Coins",
    proportions: { height: 1.02, shoulder: 1.08, waist: 0.98 },
    skinColor: "#c6855f",
    eyeColor: "#4b382a",
    hairColor: "#1b1716",
    defaultCust: { skin: "expedition", jacket: "vest", trouser: "cargo", shoe: "trail", hair: "undercut", acc: "compass" }
  },
  {
    id: "sophia",
    name: "Sophia Williams",
    title: "The Explorer",
    gender: "female",
    bio: "Botanical mountaineer agile enough to clear shattered chasms with airborne precision.",
    abilityId: "vine_stride",
    abilityName: "Skyline Stride",
    abilityDesc: "Grants featherweight jump arc and temporary speed control for 6s.",
    unlockType: "coins",
    unlockCost: 1500,
    unlockLabel: "1,500 Coins",
    proportions: { height: 0.96, shoulder: 0.92, waist: 0.88 },
    skinColor: "#e2ab89",
    eyeColor: "#2d7d6f",
    hairColor: "#63321d",
    defaultCust: { skin: "classic", jacket: "vest", trouser: "athletic", shoe: "trainers", hair: "ponytail", acc: "scarf" }
  },
  {
    id: "daniel",
    name: "Daniel Brooks",
    title: "The Mountain Runner",
    gender: "male",
    bio: "High-altitude rescue runner hardened against blizzards, collapses, and treacherous ridges.",
    abilityId: "iron_stamina",
    abilityName: "Iron Stamina",
    abilityDesc: "Reinforces resilience with an instant shield and rapid stumble recovery.",
    unlockType: "coins",
    unlockCost: 3000,
    unlockLabel: "3,000 Coins",
    proportions: { height: 1.05, shoulder: 1.12, waist: 1.02 },
    skinColor: "#8c563c",
    eyeColor: "#2c1e16",
    hairColor: "#121216",
    defaultCust: { skin: "frostguard", jacket: "parka", trouser: "cargo", shoe: "greaves", hair: "swept", acc: "goggles" }
  },
  {
    id: "isabella",
    name: "Isabella Rose",
    title: "The Archaeologist",
    gender: "female",
    bio: "Epigrapher fluent in forgotten runic wards who channels relic barriers against traps.",
    abilityId: "relic_ward",
    abilityName: "Relic Ward",
    abilityDesc: "Summons a Runic Shield and reveals bonus artifact sparkles for 7s.",
    unlockType: "coins",
    unlockCost: 4500,
    unlockLabel: "4,500 Coins",
    proportions: { height: 0.97, shoulder: 0.91, waist: 0.87 },
    skinColor: "#cfa07f",
    eyeColor: "#4a5d3b",
    hairColor: "#1b1414",
    defaultCust: { skin: "royalgold", jacket: "leather", trouser: "breeches", shoe: "trail", hair: "braided", acc: "amulet" }
  },
  {
    id: "noah",
    name: "Noah Blake",
    title: "The Shadow Hunter",
    gender: "male",
    bio: "Stealth tracker raised on ancient lore who can slip like smoke past solid barriers.",
    abilityId: "phantom_phase",
    abilityName: "Phantom Phase",
    abilityDesc: "Phase cleanly through ground barriers and traps without harm for 4.5s.",
    unlockType: "coins",
    unlockCost: 6500,
    unlockLabel: "6,500 Coins",
    proportions: { height: 1.01, shoulder: 1.03, waist: 0.94 },
    skinColor: "#e6b89c",
    eyeColor: "#6e8898",
    hairColor: "#3a353b",
    defaultCust: { skin: "stealth", jacket: "leather", trouser: "breeches", shoe: "stealth", hair: "undercut", acc: "cloak" }
  },
  {
    id: "olivia",
    name: "Olivia James",
    title: "The Ancient Warrior",
    gender: "female",
    bio: "Descendant of temple sentinels trained in ceremonial blade arts and fearless leaps.",
    abilityId: "sunblade_cleave",
    abilityName: "Sunblade Shockwave",
    abilityDesc: "Shatters nearby obstacles ahead into showered bonus coins and surges forward.",
    unlockType: "coins",
    unlockCost: 9000,
    unlockLabel: "9,000 Coins",
    proportions: { height: 0.99, shoulder: 0.97, waist: 0.9 },
    skinColor: "#6f422b",
    eyeColor: "#3a2518",
    hairColor: "#100f14",
    defaultCust: { skin: "royalgold", jacket: "armor", trouser: "greaves", shoe: "greaves", hair: "braided", acc: "amulet" }
  },
  {
    id: "ryan",
    name: "Ryan Cooper",
    title: "The Professional Athlete",
    gender: "male",
    bio: "Olympic decathlete recruited for his unmatched sprint cadence and split-second reflexes.",
    abilityId: "hyper_sprint",
    abilityName: "Hyper Sprint",
    abilityDesc: "Triggers blazing supersonic speed with invulnerability and 2x score rate.",
    unlockType: "coins",
    unlockCost: 12000,
    unlockLabel: "12,000 Coins",
    proportions: { height: 1.03, shoulder: 1.07, waist: 0.95 },
    skinColor: "#f0c4a8",
    eyeColor: "#3464a3",
    hairColor: "#8a5a32",
    defaultCust: { skin: "expedition", jacket: "vest", trouser: "athletic", shoe: "trainers", hair: "swept", acc: "hat" }
  }
];

export const CUSTOMIZATION_OPTIONS = {
  skin: [
    { id: "classic", name: "Explorer Tan", price: 0, primary: "#9c6b43", secondary: "#394638", accent: "#e8b349" },
    { id: "expedition", name: "Canyon Red", price: 350, primary: "#a64532", secondary: "#2d3440", accent: "#f59e0b" },
    { id: "royalgold", name: "Royal Sun", price: 800, primary: "#c28d2b", secondary: "#3b2314", accent: "#ffe082" },
    { id: "stealth", name: "Obsidian Shadow", price: 950, primary: "#222733", secondary: "#12151c", accent: "#38bdf8" },
    { id: "frostguard", name: "Glacier Peak", price: 750, primary: "#396187", secondary: "#e2e8f0", accent: "#7dd3fc" }
  ],
  jacket: [
    { id: "leather", name: "Leather Coat", price: 0, color: "#6c4228" },
    { id: "vest", name: "Field Vest", price: 250, color: "#4e5d42" },
    { id: "parka", name: "Alpine Parka", price: 450, color: "#325878" },
    { id: "armor", name: "Relic Cuirass", price: 900, color: "#8c6d32" }
  ],
  trouser: [
    { id: "cargo", name: "Cargo Pants", price: 0, color: "#3f3a32" },
    { id: "breeches", name: "Riding Breeches", price: 250, color: "#2c3645" },
    { id: "athletic", name: "Sprint Tights", price: 400, color: "#1d222e" },
    { id: "greaves", name: "Plated Greaves", price: 800, color: "#4a4337" }
  ],
  shoe: [
    { id: "trail", name: "Trail Boots", price: 0, color: "#3d2518" },
    { id: "trainers", name: "Aero Trainers", price: 250, color: "#d6453a" },
    { id: "greaves", name: "Bronze Boots", price: 650, color: "#8a6830" },
    { id: "stealth", name: "Shadow Wraps", price: 700, color: "#191e28" }
  ],
  hair: [
    { id: "swept", name: "Swept Classic", price: 0 },
    { id: "undercut", name: "Sharp Undercut", price: 200 },
    { id: "ponytail", name: "High Ponytail", price: 250 },
    { id: "braided", name: "Warrior Braid", price: 450 },
    { id: "flowing", name: "Long Flowing", price: 450 }
  ],
  acc: [
    { id: "satchel", name: "Leather Satchel", price: 0 },
    { id: "compass", name: "Golden Compass", price: 300 },
    { id: "scarf", name: "Desert Scarf", price: 350 },
    { id: "hat", name: "Explorer Hat", price: 500 },
    { id: "goggles", name: "Alpine Goggles", price: 550 },
    { id: "amulet", name: "Glowing Amulet", price: 850 },
    { id: "cloak", name: "Shadow Cloak", price: 1200 }
  ]
};

export const BIOMES = [
  {
    id: "temple",
    name: "Ancient Temple",
    difficulty: "Easy",
    unlockDist: 0,
    desc: "Mossy stone causeways, broken ruins, timber bridges & temple pillars.",
    skyTop: "#28588f",
    skyHorizon: "#d99d62",
    sunColor: "#ffe4b2",
    fogColor: "#b89674",
    fogDensity: 0.0085,
    ambientSky: "#6f8db8",
    ambientGround: "#3b3224",
    roadTex: "templeStone",
    wallTex: "templeWall",
    waterColor: "#1c7b88",
    isLava: false,
    slippery: 0,
    particleType: "dust",
    obstacles: ["stone_wall", "wooden_barrier", "broken_pillar", "small_gap", "broken_bridge", "hanging_vine"]
  },
  {
    id: "jungle",
    name: "Dark Jungle",
    difficulty: "Medium",
    unlockDist: 350,
    desc: "Dense misty canopy, rushing streams, giant roots & hanging branches.",
    skyTop: "#0e2926",
    skyHorizon: "#4b7968",
    sunColor: "#b8ebb8",
    fogColor: "#26473d",
    fogDensity: 0.0115,
    ambientSky: "#4d7865",
    ambientGround: "#1c2a1b",
    roadTex: "jungleMud",
    wallTex: "jungleBark",
    waterColor: "#146158",
    isLava: false,
    slippery: 0.25,
    particleType: "leaf",
    obstacles: ["tree_root", "fallen_log", "hanging_branch", "water_hazard", "narrow_bridge", "wooden_barrier"]
  },
  {
    id: "volcano",
    name: "Volcanic Mountain",
    difficulty: "Hard",
    unlockDist: 750,
    desc: "Active magma chasms, falling volcanic boulders, smoke & fire barriers.",
    skyTop: "#1f0909",
    skyHorizon: "#a83615",
    sunColor: "#ff994f",
    fogColor: "#5c2012",
    fogDensity: 0.011,
    ambientSky: "#8f3921",
    ambientGround: "#28110b",
    roadTex: "volcanicRock",
    wallTex: "basaltWall",
    waterColor: "#ff5514",
    isLava: true,
    slippery: 0,
    particleType: "ember",
    obstacles: ["fire_barrier", "falling_rock", "collapsing_platform", "deep_gap", "stone_wall", "moving_block"]
  },
  {
    id: "city",
    name: "Forgotten City",
    difficulty: "Very Hard",
    unlockDist: 1200,
    desc: "Towering collapsed monuments, shattered avenues & sliding stone gates.",
    skyTop: "#1e273d",
    skyHorizon: "#937c6b",
    sunColor: "#ffd19b",
    fogColor: "#635a58",
    fogDensity: 0.0095,
    ambientSky: "#6f778f",
    ambientGround: "#2c292b",
    roadTex: "cityMarble",
    wallTex: "cityRuin",
    waterColor: "#2c5f78",
    isLava: false,
    slippery: 0,
    particleType: "dust",
    obstacles: ["moving_block", "sliding_gate", "collapsing_platform", "narrow_passage", "deep_gap", "falling_rock"]
  },
  {
    id: "frozen",
    name: "Frozen Kingdom",
    difficulty: "Extreme",
    unlockDist: 1700,
    desc: "Glacial ridges, blizzard snowstorms, slippery ice & falling icicles.",
    skyTop: "#18395e",
    skyHorizon: "#a5cde8",
    sunColor: "#e6f7ff",
    fogColor: "#7ba7c7",
    fogDensity: 0.0105,
    ambientSky: "#8fb7d9",
    ambientGround: "#2e4661",
    roadTex: "frozenIce",
    wallTex: "iceWall",
    waterColor: "#4da6d9",
    isLava: false,
    slippery: 0.65,
    particleType: "snow",
    obstacles: ["ice_barrier", "falling_icicle", "collapsing_platform", "deep_gap", "narrow_bridge", "moving_block"]
  },
  {
    id: "dungeon",
    name: "Underground Dungeon",
    difficulty: "Legendary",
    unlockDist: 2300,
    desc: "Abyssal vaults lit by glowing crystals, low ceilings & rotating blades.",
    skyTop: "#090717",
    skyHorizon: "#271a4a",
    sunColor: "#9c7eff",
    fogColor: "#191233",
    fogDensity: 0.013,
    ambientSky: "#4f3a85",
    ambientGround: "#141024",
    roadTex: "dungeonTile",
    wallTex: "obsidianWall",
    waterColor: "#1d4e78",
    isLava: false,
    slippery: 0.1,
    particleType: "crystal",
    obstacles: ["low_ceiling", "rotating_barrier", "narrow_passage", "sliding_gate", "fire_barrier", "deep_gap"]
  }
];

export const DIFFICULTY_STAGES = [
  { name: "Beginner", minDist: 0, baseSpeed: 11.5, maxSpeed: 14.5, spawnInterval: 24.0, multiHazardChance: 0.0 },
  { name: "Normal", minDist: 350, baseSpeed: 14.5, maxSpeed: 17.5, spawnInterval: 21.0, multiHazardChance: 0.15 },
  { name: "Advanced", minDist: 800, baseSpeed: 17.5, maxSpeed: 21.0, spawnInterval: 18.5, multiHazardChance: 0.3 },
  { name: "Expert", minDist: 1300, baseSpeed: 20.5, maxSpeed: 24.0, spawnInterval: 16.5, multiHazardChance: 0.45 },
  { name: "Master", minDist: 1900, baseSpeed: 23.5, maxSpeed: 27.5, spawnInterval: 15.0, multiHazardChance: 0.6 },
  { name: "Legendary", minDist: 2600, baseSpeed: 26.5, maxSpeed: 31.0, spawnInterval: 14.0, multiHazardChance: 0.75 }
];

export const POWERUPS = [
  { id: "magnet", name: "Coin Magnet", duration: 8, upgradeBaseCost: 400, desc: "Automatically pulls nearby coins and diamonds toward you." },
  { id: "shield", name: "Runic Shield", duration: 12, upgradeBaseCost: 500, desc: "Protects you from one lethal obstacle impact." },
  { id: "speed", name: "Speed Boost", duration: 5, upgradeBaseCost: 550, desc: "Blazing invulnerable sprint through obstacles." },
  { id: "multiplier", name: "Score Multiplier", duration: 10, upgradeBaseCost: 450, desc: "Doubles score gain rate during the run." },
  { id: "doubleCoins", name: "Double Coins", duration: 10, upgradeBaseCost: 450, desc: "Doubles the value of every coin collected." }
];

export const GAME_MODES = {
  classic: { name: "Classic Mode", desc: "Endless survival run progressing smoothly across all 6 realms." },
  time: { name: "Time Challenge", desc: "90-second sprint! Grab cyan Time Orbs (+5s) to maximize distance." },
  mission: { name: "Mission Mode", desc: "Focused objective run with +40% bonus XP and mission rewards." },
  survival: { name: "Survival Mode", desc: "Starts at Expert speed & tighter obstacle sequences with 1.5x rewards." },
  exploration: { name: "Exploration Mode", desc: "Pick any unlocked realm to hunt rare Ancient Artifacts & hidden caches." }
};

export const MISSION_TEMPLATES = [
  { id: "m_dist_500", category: "daily", title: "Pathfinder", desc: "Run 500m in a single run", stat: "runDist", target: 500, rewardCoins: 250, rewardXp: 150 },
  { id: "m_coins_60", category: "daily", title: "Gold Rush", desc: "Collect 60 coins in runs today", stat: "totalCoinsRun", target: 60, rewardCoins: 300, rewardXp: 180 },
  { id: "m_jumps_25", category: "daily", title: "Sky Vault", desc: "Perform 25 jumps", stat: "jumps", target: 25, rewardCoins: 200, rewardXp: 140 },
  { id: "m_slides_20", category: "weekly", title: "Shadow Duck", desc: "Slide under 20 obstacles", stat: "slides", target: 20, rewardCoins: 550, rewardXp: 320 },
  { id: "m_powerups_8", category: "weekly", title: "Relic Channeler", desc: "Pick up 8 power-ups", stat: "powerups", target: 8, rewardCoins: 650, rewardXp: 350 },
  { id: "m_dist_2000", category: "weekly", title: "Kingdom Marathon", desc: "Reach 2,000m cumulative distance", stat: "cumDist", target: 2000, rewardCoins: 900, rewardXp: 500 }
];

export const ACHIEVEMENTS = [
  { id: "ach_first_run", title: "First Escape", desc: "Complete your first run", stat: "runsCompleted", target: 1, rewardDiamonds: 5 },
  { id: "ach_1000m", title: "Temple Legend", desc: "Travel 1,000m in a single run", stat: "bestDist", target: 1000, rewardDiamonds: 15 },
  { id: "ach_500_coins", title: "Royal Treasury", desc: "Collect 500 lifetime coins", stat: "lifetimeCoins", target: 500, rewardDiamonds: 10 },
  { id: "ach_3_chars", title: "Band of Explorers", desc: "Unlock 3 playable characters", stat: "unlockedCharCount", target: 3, rewardDiamonds: 20 },
  { id: "ach_artifacts_5", title: "Artifact Keeper", desc: "Find 5 Ancient Artifacts", stat: "artifacts", target: 5, rewardDiamonds: 25 },
  { id: "ach_biome_volcano", title: "Fire Walker", desc: "Reach Volcanic Mountain (750m)", stat: "bestDist", target: 750, rewardDiamonds: 12 }
];

export const DAILY_REWARDS = [
  { day: 1, label: "200 Coins", type: "coins", amount: 200 },
  { day: 2, label: "5 Diamonds", type: "diamonds", amount: 5 },
  { day: 3, label: "350 Coins", type: "coins", amount: 350 },
  { day: 4, label: "1 Revive Token", type: "revives", amount: 1 },
  { day: 5, label: "600 Coins", type: "coins", amount: 600 },
  { day: 6, label: "12 Diamonds", type: "diamonds", amount: 12 },
  { day: 7, label: "Royal Chest (1,000 Coins + 20 Diamonds)", type: "chest", amount: 1000, diamonds: 20 }
];

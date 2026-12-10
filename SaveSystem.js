import { ACHIEVEMENTS, CHARACTERS, DAILY_REWARDS, MISSION_TEMPLATES } from "../data/catalog.js";

const SAVE_KEY = "shadow_chase_lost_kingdom_v1";

function todayStamp() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function xpForLevel(level) {
  return 400 + (level - 1) * 250;
}

export function createDefaultSave() {
  const charCustoms = {};
  for (const c of CHARACTERS) {
    charCustoms[c.id] = { ...c.defaultCust };
  }
  return {
    version: 1,
    coins: 350,
    diamonds: 10,
    artifacts: 0,
    revives: 2,
    xp: 0,
    level: 1,
    selectedChar: "alex",
    unlockedChars: ["alex"],
    ownedCustomItems: [
      "skin:classic", "jacket:leather", "trouser:cargo", "shoe:trail", "hair:swept", "acc:satchel",
      "skin:expedition", "jacket:vest", "shoe:trainers", "hair:undercut", "hair:ponytail",
      "acc:compass", "acc:scarf", "jacket:parka", "trouser:athletic", "shoe:greaves",
      "acc:goggles", "skin:royalgold", "trouser:breeches", "hair:braided", "acc:amulet",
      "skin:stealth", "shoe:stealth", "acc:cloak", "jacket:armor", "trouser:greaves", "acc:hat"
    ].slice(0, 6), // Starter free items unlocked globally; others purchasable or unlocked with char
    charCustoms,
    powerupLevels: { magnet: 1, shield: 1, speed: 1, multiplier: 1, doubleCoins: 1 },
    unlockedBiomes: ["temple"],
    bestScore: 0,
    bestDist: 0,
    modeBests: { classic: 0, time: 0, mission: 0, survival: 0, exploration: 0 },
    stats: {
      runsCompleted: 0,
      lifetimeCoins: 0,
      cumDist: 0,
      jumps: 0,
      slides: 0,
      powerups: 0
    },
    missions: MISSION_TEMPLATES.map((m) => ({ id: m.id, progress: 0, claimed: false })),
    claimedAchievements: [],
    dailyStreak: 0,
    lastDailyClaim: "",
    leaderboard: [
      { name: "Valeria Vance", dist: 2420, score: 42800, char: "Olivia James" },
      { name: "Kaelen Thorne", dist: 1680, score: 28450, char: "Noah Blake" },
      { name: "Mira Solis", dist: 980, score: 15100, char: "Sophia Williams" },
      { name: "Devon Pierce", dist: 520, score: 7850, char: "Alex Morgan" }
    ],
    settings: {
      quality: "high",
      fpsCap: 60,
      resScale: 1.0,
      adaptiveFps: true,
      vsync: true,
      musicVol: 0.55,
      sfxVol: 0.78,
      ambienceVol: 0.65
    }
  };
}

export class SaveSystem {
  constructor(cloudProvider = null) {
    this.cloudProvider = cloudProvider; // Optional future cloud sync interface
    this.data = this.load();
    this.ensureOwnedDefaults();
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return createDefaultSave();
      const parsed = JSON.parse(raw);
      const def = createDefaultSave();
      return {
        ...def,
        ...parsed,
        stats: { ...def.stats, ...(parsed.stats || {}) },
        powerupLevels: { ...def.powerupLevels, ...(parsed.powerupLevels || {}) },
        modeBests: { ...def.modeBests, ...(parsed.modeBests || {}) },
        settings: { ...def.settings, ...(parsed.settings || {}) },
        charCustoms: { ...def.charCustoms, ...(parsed.charCustoms || {}) }
      };
    } catch {
      return createDefaultSave();
    }
  }

  ensureOwnedDefaults() {
    const owned = new Set(this.data.ownedCustomItems || []);
    for (const id of ["skin:classic", "jacket:leather", "trouser:cargo", "shoe:trail", "hair:swept", "acc:satchel"]) {
      owned.add(id);
    }
    this.data.ownedCustomItems = [...owned];
    this.save();
  }

  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
      if (this.cloudProvider?.push) this.cloudProvider.push(this.data);
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  exportJson() {
    return JSON.stringify(this.data, null, 2);
  }

  importJson(jsonStr) {
    const parsed = JSON.parse(jsonStr);
    if (!parsed || typeof parsed !== "object" || typeof parsed.coins !== "number") {
      throw new Error("Invalid save payload");
    }
    this.data = { ...createDefaultSave(), ...parsed };
    this.save();
  }

  getRankName() {
    const lv = this.data.level;
    if (lv >= 15) return "Kingdom Immortal";
    if (lv >= 10) return "Shadow Sovereign";
    if (lv >= 7) return "Relic Master";
    if (lv >= 4) return "Tomb Explorer";
    if (lv >= 2) return "Trail Seeker";
    return "Novice Runner";
  }

  addXp(amount) {
    this.data.xp += Math.max(0, Math.round(amount));
    let leveled = false;
    while (this.data.xp >= xpForLevel(this.data.level)) {
      this.data.xp -= xpForLevel(this.data.level);
      this.data.level += 1;
      this.data.coins += 150;
      this.data.diamonds += 3;
      leveled = true;
    }
    this.save();
    return leveled;
  }

  canClaimDaily() {
    return this.data.lastDailyClaim !== todayStamp();
  }

  claimDaily() {
    if (!this.canClaimDaily()) return null;
    const idx = this.data.dailyStreak % DAILY_REWARDS.length;
    const reward = DAILY_REWARDS[idx];
    if (reward.type === "coins") this.data.coins += reward.amount;
    if (reward.type === "diamonds") this.data.diamonds += reward.amount;
    if (reward.type === "revives") this.data.revives += reward.amount;
    if (reward.type === "chest") {
      this.data.coins += reward.amount;
      this.data.diamonds += reward.diamonds;
    }
    this.data.dailyStreak += 1;
    this.data.lastDailyClaim = todayStamp();
    this.save();
    return reward;
  }

  recordRun(summary) {
    const d = this.data;
    d.coins += summary.coins;
    d.diamonds += summary.diamonds;
    d.artifacts += summary.artifacts;
    d.stats.runsCompleted += 1;
    d.stats.lifetimeCoins += summary.coins;
    d.stats.cumDist += Math.floor(summary.distance);
    d.stats.jumps += summary.jumps;
    d.stats.slides += summary.slides;
    d.stats.powerups += summary.powerups;

    if (summary.distance > d.bestDist) d.bestDist = Math.floor(summary.distance);
    if (summary.score > d.bestScore) d.bestScore = Math.floor(summary.score);
    if (summary.distance > (d.modeBests[summary.mode] || 0)) {
      d.modeBests[summary.mode] = Math.floor(summary.distance);
    }

    // Unlock biomes reached during the run
    for (const b of summary.biomesVisited || []) {
      if (!d.unlockedBiomes.includes(b)) d.unlockedBiomes.push(b);
    }

    // Update missions
    const newlyCompletedMissions = [];
    for (const mState of d.missions) {
      const tpl = MISSION_TEMPLATES.find((t) => t.id === mState.id);
      if (!tpl || mState.claimed) continue;
      if (tpl.stat === "runDist") mState.progress = Math.max(mState.progress, Math.floor(summary.distance));
      if (tpl.stat === "totalCoinsRun") mState.progress += summary.coins;
      if (tpl.stat === "jumps") mState.progress += summary.jumps;
      if (tpl.stat === "slides") mState.progress += summary.slides;
      if (tpl.stat === "powerups") mState.progress += summary.powerups;
      if (tpl.stat === "cumDist") mState.progress = d.stats.cumDist;
      if (mState.progress >= tpl.target) {
        newlyCompletedMissions.push(tpl);
      }
    }

    // Update leaderboard with player's record
    const charObj = CHARACTERS.find((c) => c.id === d.selectedChar);
    d.leaderboard = d.leaderboard.filter((e) => !e.isPlayer);
    d.leaderboard.push({
      name: "You",
      dist: d.bestDist,
      score: d.bestScore,
      char: charObj ? charObj.name : "Alex Morgan",
      isPlayer: true
    });
    d.leaderboard.sort((a, b) => b.score - a.score);

    const unlockedAch = this.evaluateAchievements();
    const xpGain = Math.round(summary.distance * 0.35 + summary.coins * 1.4 + (summary.mode === "mission" ? 80 : 0));
    const leveledUp = this.addXp(xpGain);
    this.save();

    return { xpGain, leveledUp, newlyCompletedMissions, unlockedAch };
  }

  evaluateAchievements() {
    const d = this.data;
    const statsView = {
      runsCompleted: d.stats.runsCompleted,
      bestDist: d.bestDist,
      lifetimeCoins: d.stats.lifetimeCoins,
      unlockedCharCount: d.unlockedChars.length,
      artifacts: d.artifacts
    };
    const newlyUnlocked = [];
    for (const ach of ACHIEVEMENTS) {
      if (d.claimedAchievements.includes(ach.id)) continue;
      if ((statsView[ach.stat] || 0) >= ach.target) {
        d.claimedAchievements.push(ach.id);
        d.diamonds += ach.rewardDiamonds;
        newlyUnlocked.push(ach);
      }
    }
    return newlyUnlocked;
  }

  claimMission(missionId) {
    const mState = this.data.missions.find((m) => m.id === missionId);
    const tpl = MISSION_TEMPLATES.find((t) => t.id === missionId);
    if (!mState || !tpl || mState.claimed || mState.progress < tpl.target) return null;
    mState.claimed = true;
    this.data.coins += tpl.rewardCoins;
    this.addXp(tpl.rewardXp);
    this.save();
    return tpl;
  }
}

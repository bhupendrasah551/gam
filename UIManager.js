import {
  ACHIEVEMENTS, BIOMES, CHARACTERS, CUSTOMIZATION_OPTIONS,
  DAILY_REWARDS, GAME_MODES, MISSION_TEMPLATES, POWERUPS
} from "../data/catalog.js";
import { xpForLevel } from "../systems/SaveSystem.js";

const $ = (id) => document.getElementById(id);

export class UIManager {
  constructor(saveSystem, audio, renderer) {
    this.saveSystem = saveSystem;
    this.audio = audio;
    this.renderer = renderer;
    this.gm = null;
    this.activeModal = null;
    this.storeTab = "powerups";
    this.lastTapTime = 0;
    this.touchStart = null;
    this.isDraggingPreview = false;
    this.lastDragX = 0;
  }

  attachGameManager(gm) {
    this.gm = gm;
    this.bindEvents();
    this.refreshMenu();
    this.refreshCharacterPanel();
  }

  bindEvents() {
    const click = (id, fn) => {
      const el = $(id);
      if (el) el.addEventListener("click", () => { this.audio.playClick(); fn(); });
    };

    // Main Menu buttons
    click("btnPlay", () => {
      const mode = $("selectGameMode").value;
      const biome = $("selectStartBiome").value;
      this.gm.startRun(mode, biome);
    });
    click("btnOpenCharacters", () => this.openCharacterScreen());
    click("navCharacters", () => this.openCharacterScreen());
    click("navStore", () => this.openModal("store"));
    click("navMissions", () => this.openModal("missions"));
    click("navAchievements", () => this.openModal("achievements"));
    click("navLeaderboard", () => this.openModal("leaderboard"));
    click("btnOpenDaily", () => this.openModal("daily"));
    click("btnOpenSettings", () => this.openModal("settings"));
    click("btnCloseModal", () => this.closeModal());

    // Game mode / biome selector updates
    $("selectGameMode").addEventListener("change", () => this.updateModeDescription());
    this.populateBiomeSelector();
    this.updateModeDescription();

    // Character screen
    document.querySelectorAll("[data-back='menu']").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.audio.playClick();
        this.closeCharacterScreen();
      });
    });

    $("tabCharRoster").addEventListener("click", () => {
      this.audio.playClick();
      $("tabCharRoster").classList.add("active");
      $("tabCharCustomize").classList.remove("active");
      $("charRosterPane").classList.remove("hidden");
      $("charCustomizePane").classList.add("hidden");
    });

    $("tabCharCustomize").addEventListener("click", () => {
      this.audio.playClick();
      $("tabCharCustomize").classList.add("active");
      $("tabCharRoster").classList.remove("active");
      $("charCustomizePane").classList.remove("hidden");
      $("charRosterPane").classList.add("hidden");
      this.renderCustomizationOptions();
    });

    document.querySelectorAll(".anim-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        this.audio.playClick();
        document.querySelectorAll(".anim-pill").forEach((p) => p.classList.remove("active"));
        pill.classList.add("active");
        this.gm.previewAnim = pill.dataset.anim;
      });
    });

    click("btnSelectOrUnlockChar", () => this.handleCharSelectOrUnlock());

    // Drag to rotate 3D preview (both character screen and main menu background canvas)
    const dragZone = $("charPreviewDragZone");
    const canvas = $("gameCanvas");
    const startDrag = (x) => { this.isDraggingPreview = true; this.lastDragX = x; };
    const moveDrag = (x) => {
      if (!this.isDraggingPreview || (this.gm.state !== "chars" && this.gm.state !== "menu")) return;
      this.gm.previewYaw += (x - this.lastDragX) * 0.012;
      this.lastDragX = x;
    };
    const endDrag = () => { this.isDraggingPreview = false; };

    [dragZone, canvas].forEach((el) => {
      el.addEventListener("mousedown", (e) => startDrag(e.clientX));
      el.addEventListener("touchstart", (e) => {
        if (this.gm.state === "chars" || this.gm.state === "menu") startDrag(e.touches[0].clientX);
      }, { passive: true });
    });
    window.addEventListener("mousemove", (e) => moveDrag(e.clientX));
    window.addEventListener("touchmove", (e) => {
      if (this.gm.state === "chars" || this.gm.state === "menu") moveDrag(e.touches[0].clientX);
    }, { passive: true });
    window.addEventListener("mouseup", endDrag);
    window.addEventListener("touchend", endDrag);

    // HUD & Pause & Game Over
    click("btnPause", () => this.gm.pauseRun());
    click("btnAbility", () => this.gm.handleAction("ability"));
    click("btnResume", () => this.gm.resumeRun());
    click("btnRestartFromPause", () => this.gm.startRun(this.gm.mode, this.gm.startBiome));
    click("btnSettingsFromPause", () => this.openModal("settings"));
    click("btnMenuFromPause", () => this.gm.returnToMenu());
    click("btnPlayAgain", () => this.gm.startRun(this.gm.mode, this.gm.startBiome));
    click("btnMenuFromGO", () => this.gm.returnToMenu());
    click("btnRevive", () => {
      if (!this.gm.reviveRun()) this.onToast("Need 1 Revive Token or 300 Coins!");
    });

    // Keyboard controls (PC)
    window.addEventListener("keydown", (e) => {
      const k = e.code;
      if (this.gm.state === "playing") {
        if (k === "ArrowLeft" || k === "KeyA") { e.preventDefault(); this.gm.handleAction("left"); }
        else if (k === "ArrowRight" || k === "KeyD") { e.preventDefault(); this.gm.handleAction("right"); }
        else if (k === "ArrowUp" || k === "KeyW" || k === "Space") { e.preventDefault(); this.gm.handleAction("jump"); }
        else if (k === "ArrowDown" || k === "KeyS") { e.preventDefault(); this.gm.handleAction("slide"); }
        else if (k === "ShiftLeft" || k === "ShiftRight") { e.preventDefault(); this.gm.handleAction("ability"); }
        else if (k === "Escape") { e.preventDefault(); this.gm.pauseRun(); }
      } else if (this.gm.state === "paused" && k === "Escape") {
        e.preventDefault();
        if (this.activeModal) this.closeModal();
        else this.gm.resumeRun();
      } else if (this.activeModal && k === "Escape") {
        this.closeModal();
      }
    });

    // Mobile Swipe + Double Tap Controls on Canvas
    canvas.addEventListener("touchstart", (e) => {
      if (this.gm.state !== "playing") return;
      const t = e.touches[0];
      this.touchStart = { x: t.clientX, y: t.clientY, handled: false };
      const now = performance.now();
      if (now - this.lastTapTime < 280) {
        this.gm.handleAction("ability");
        this.lastTapTime = 0;
      } else {
        this.lastTapTime = now;
      }
    }, { passive: true });

    canvas.addEventListener("touchmove", (e) => {
      if (this.gm.state !== "playing" || !this.touchStart || this.touchStart.handled) return;
      const t = e.touches[0];
      const dx = t.clientX - this.touchStart.x;
      const dy = t.clientY - this.touchStart.y;
      if (Math.hypot(dx, dy) < 28) return;
      this.touchStart.handled = true;
      if (Math.abs(dx) > Math.abs(dy)) {
        this.gm.handleAction(dx < 0 ? "left" : "right");
      } else {
        this.gm.handleAction(dy < 0 ? "jump" : "slide");
      }
    }, { passive: true });
  }

  populateBiomeSelector() {
    const sel = $("selectStartBiome");
    const unlocked = new Set(this.saveSystem.data.unlockedBiomes);
    sel.innerHTML = "";
    for (const b of BIOMES) {
      const opt = document.createElement("option");
      opt.value = b.id;
      const isUnlocked = unlocked.has(b.id) || this.saveSystem.data.bestDist >= b.unlockDist;
      opt.textContent = isUnlocked ? `${b.name} (${b.difficulty})` : `${b.name} (Unlock at ${b.unlockDist}m)`;
      opt.disabled = !isUnlocked;
      sel.appendChild(opt);
    }
  }

  updateModeDescription() {
    const mode = $("selectGameMode").value;
    $("modeDescText").textContent = GAME_MODES[mode]?.desc || "";
  }

  refreshMenu() {
    const d = this.saveSystem.data;
    $("menuPlayerLevel").textContent = d.level;
    $("menuPlayerRank").textContent = this.saveSystem.getRankName();
    const req = xpForLevel(d.level);
    $("menuXpLabel").textContent = `${d.xp} / ${req} XP`;
    $("menuXpFill").style.width = `${Math.min(100, (d.xp / req) * 100)}%`;

    $("menuCoins").textContent = d.coins.toLocaleString();
    $("menuDiamonds").textContent = d.diamonds.toLocaleString();
    $("menuArtifacts").textContent = d.artifacts.toLocaleString();
    $("dailyBadgeDot").classList.toggle("hidden", !this.saveSystem.canClaimDaily());

    const selChar = CHARACTERS.find((c) => c.id === d.selectedChar) || CHARACTERS[0];
    $("menuSelectedCharName").textContent = selChar.name;
    this.populateBiomeSelector();
  }

  openCharacterScreen() {
    this.gm.state = "chars";
    this.gm.previewCharId = this.saveSystem.data.selectedChar;
    this.gm.previewYaw = 0.25;
    $("mainMenuScreen").classList.add("hidden");
    $("characterScreen").classList.remove("hidden");
    this.refreshCharacterPanel();
  }

  closeCharacterScreen() {
    this.gm.state = "menu";
    $("characterScreen").classList.add("hidden");
    $("mainMenuScreen").classList.remove("hidden");
    this.refreshMenu();
  }

  refreshCharacterPanel() {
    const d = this.saveSystem.data;
    const grid = $("charGrid");
    grid.innerHTML = "";
    for (const c of CHARACTERS) {
      const unlocked = d.unlockedChars.includes(c.id);
      const isPreview = this.gm.previewCharId === c.id;
      const isSelected = d.selectedChar === c.id;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `char-card ${isPreview ? "selected" : ""} ${unlocked ? "" : "locked"}`;
      btn.innerHTML = `<strong>${c.name}</strong><span>${c.title} • ${isSelected ? "Active" : unlocked ? "Unlocked" : c.unlockLabel}</span>`;
      btn.addEventListener("click", () => {
        this.audio.playClick();
        this.gm.previewCharId = c.id;
        this.refreshCharacterPanel();
        this.renderCustomizationOptions();
      });
      grid.appendChild(btn);
    }

    const active = CHARACTERS.find((c) => c.id === this.gm.previewCharId) || CHARACTERS[0];
    const unlocked = d.unlockedChars.includes(active.id);
    const isEquipped = d.selectedChar === active.id;

    $("charDetailName").textContent = active.name;
    $("charDetailTitle").textContent = active.title;
    $("charDetailBio").textContent = active.bio;
    $("charAbilityName").textContent = `Special Ability: ${active.abilityName}`;
    $("charAbilityDesc").textContent = active.abilityDesc;

    const badge = $("charUnlockBadge");
    badge.textContent = isEquipped ? "ACTIVE" : unlocked ? "UNLOCKED" : active.unlockLabel;
    badge.className = `status-pill ${unlocked ? "" : "locked"}`;

    const actionBtn = $("btnSelectOrUnlockChar");
    if (isEquipped) {
      actionBtn.textContent = "Currently Active";
      actionBtn.disabled = true;
    } else if (unlocked) {
      actionBtn.textContent = `Select ${active.name}`;
      actionBtn.disabled = false;
    } else {
      actionBtn.textContent = `Unlock (${active.unlockLabel})`;
      actionBtn.disabled = d.coins < active.unlockCost;
    }
  }

  handleCharSelectOrUnlock() {
    const d = this.saveSystem.data;
    const c = CHARACTERS.find((x) => x.id === this.gm.previewCharId);
    if (!c) return;
    if (d.unlockedChars.includes(c.id)) {
      d.selectedChar = c.id;
      this.saveSystem.save();
      this.onToast(`${c.name} selected!`);
    } else if (d.coins >= c.unlockCost) {
      d.coins -= c.unlockCost;
      d.unlockedChars.push(c.id);
      d.selectedChar = c.id;
      this.saveSystem.evaluateAchievements();
      this.saveSystem.save();
      this.audio.playPowerUp();
      this.onToast(`Unlocked ${c.name}!`);
    }
    this.refreshCharacterPanel();
    this.refreshMenu();
  }

  renderCustomizationOptions() {
    const d = this.saveSystem.data;
    const charId = this.gm.previewCharId;
    const cust = d.charCustoms[charId] || { ...CHARACTERS.find((c) => c.id === charId).defaultCust };
    d.charCustoms[charId] = cust;

    const cats = [
      ["skin", "custSkinList"],
      ["jacket", "custJacketList"],
      ["trouser", "custTrouserList"],
      ["shoe", "custShoeList"],
      ["hair", "custHairList"],
      ["acc", "custAccList"]
    ];

    for (const [cat, elId] of cats) {
      const box = $(elId);
      box.innerHTML = "";
      for (const opt of CUSTOMIZATION_OPTIONS[cat]) {
        const key = `${cat}:${opt.id}`;
        const owned = opt.price === 0 || d.ownedCustomItems.includes(key);
        const equipped = cust[cat] === opt.id;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `cust-chip ${equipped ? "active" : ""}`;
        btn.textContent = equipped ? `✓ ${opt.name}` : owned ? opt.name : `${opt.name} (${opt.price}c)`;
        btn.addEventListener("click", () => {
          this.audio.playClick();
          if (!owned) {
            if (d.coins < opt.price) {
              this.onToast(`Need ${opt.price} Coins for ${opt.name}`);
              return;
            }
            d.coins -= opt.price;
            d.ownedCustomItems.push(key);
            this.onToast(`Purchased ${opt.name}!`);
          }
          cust[cat] = opt.id;
          this.saveSystem.save();
          this.renderCustomizationOptions();
          this.refreshMenu();
        });
        box.appendChild(btn);
      }
    }
  }

  openModal(kind) {
    this.activeModal = kind;
    $("modalBackdrop").classList.remove("hidden");
    this.renderModal();
  }

  closeModal() {
    this.activeModal = null;
    $("modalBackdrop").classList.add("hidden");
    this.refreshMenu();
  }

  renderModal() {
    const d = this.saveSystem.data;
    $("modalCoins").textContent = d.coins.toLocaleString();
    $("modalDiamonds").textContent = d.diamonds.toLocaleString();
    const tabsEl = $("modalTabs");
    const content = $("modalContent");
    tabsEl.classList.add("hidden");
    tabsEl.innerHTML = "";

    if (this.activeModal === "store") {
      $("modalTitle").textContent = "Royal Armory & Store";
      tabsEl.classList.remove("hidden");
      const tabs = [
        { id: "powerups", label: "Power-Up Upgrades" },
        { id: "packs", label: "Chests & Tokens" },
        { id: "chars", label: "Characters" }
      ];
      for (const t of tabs) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = `modal-tab ${this.storeTab === t.id ? "active" : ""}`;
        b.textContent = t.label;
        b.addEventListener("click", () => { this.audio.playClick(); this.storeTab = t.id; this.renderModal(); });
        tabsEl.appendChild(b);
      }

      if (this.storeTab === "powerups") {
        content.innerHTML = `<div class="grid-cards">${POWERUPS.map((p) => {
          const lv = d.powerupLevels[p.id] || 1;
          const maxLv = 5;
          const cost = p.upgradeBaseCost * lv;
          const dur = (p.duration + (lv - 1) * 1.6).toFixed(1);
          return `<div class="item-card">
            <div><h4>${p.name} (Lv ${lv}/${maxLv})</h4><p>${p.desc}<br><small>Duration: ${dur}s</small></p></div>
            <div class="item-footer"><span>${lv >= maxLv ? "MAXED" : `${cost} Coins`}</span>
            <button class="btn-buy" data-upgrade="${p.id}" ${lv >= maxLv || d.coins < cost ? "disabled" : ""}>${lv >= maxLv ? "MAX" : "Upgrade"}</button></div>
          </div>`;
        }).join("")}</div>`;
        content.querySelectorAll("[data-upgrade]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const id = btn.dataset.upgrade;
            const p = POWERUPS.find((x) => x.id === id);
            const lv = d.powerupLevels[id] || 1;
            const cost = p.upgradeBaseCost * lv;
            if (lv < 5 && d.coins >= cost) {
              d.coins -= cost;
              d.powerupLevels[id] = lv + 1;
              this.saveSystem.save();
              this.audio.playPowerUp();
              this.renderModal();
            }
          });
        });
      } else if (this.storeTab === "packs") {
        const packs = [
          { id: "revive1", title: "Resurrection Token", desc: "Continue once after a lethal crash.", costType: "coins", cost: 300, grant: () => { d.revives += 1; } },
          { id: "chest_bronze", title: "Explorer Chest", desc: "Exchange 5 Diamonds for 500 Coins.", costType: "diamonds", cost: 5, grant: () => { d.coins += 500; } },
          { id: "chest_royal", title: "Royal Treasure Chest", desc: "Exchange 15 Diamonds for 1,800 Coins + 1 Revive.", costType: "diamonds", cost: 15, grant: () => { d.coins += 1800; d.revives += 1; } },
          { id: "diamond_pouch", title: "Diamond Pouch", desc: "Exchange 1,000 Coins for 8 Rare Diamonds.", costType: "coins", cost: 1000, grant: () => { d.diamonds += 8; } }
        ];
        content.innerHTML = `<div class="grid-cards">${packs.map((pk) => {
          const canBuy = pk.costType === "coins" ? d.coins >= pk.cost : d.diamonds >= pk.cost;
          return `<div class="item-card">
            <div><h4>${pk.title}</h4><p>${pk.desc}</p></div>
            <div class="item-footer"><span>${pk.cost} ${pk.costType === "coins" ? "Coins" : "Diamonds"}</span>
            <button class="btn-buy" data-pack="${pk.id}" ${!canBuy ? "disabled" : ""}>Acquire</button></div>
          </div>`;
        }).join("")}</div>`;
        content.querySelectorAll("[data-pack]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const pk = packs.find((x) => x.id === btn.dataset.pack);
            if (!pk) return;
            if (pk.costType === "coins" && d.coins >= pk.cost) d.coins -= pk.cost;
            else if (pk.costType === "diamonds" && d.diamonds >= pk.cost) d.diamonds -= pk.cost;
            else return;
            pk.grant();
            this.saveSystem.save();
            this.audio.playPowerUp();
            this.onToast(`Acquired ${pk.title}!`);
            this.renderModal();
          });
        });
      } else {
        content.innerHTML = `<div class="grid-cards">${CHARACTERS.map((c) => {
          const owned = d.unlockedChars.includes(c.id);
          return `<div class="item-card">
            <div><h4>${c.name}</h4><p>${c.title} — ${c.abilityName}</p></div>
            <div class="item-footer"><span>${owned ? "Owned" : c.unlockLabel}</span>
            <button class="btn-buy ${owned ? "claimed" : ""}" data-buychar="${c.id}" ${owned || d.coins < c.unlockCost ? "disabled" : ""}>${owned ? "Unlocked" : "Unlock"}</button></div>
          </div>`;
        }).join("")}</div>`;
        content.querySelectorAll("[data-buychar]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const c = CHARACTERS.find((x) => x.id === btn.dataset.buychar);
            if (c && !d.unlockedChars.includes(c.id) && d.coins >= c.unlockCost) {
              d.coins -= c.unlockCost;
              d.unlockedChars.push(c.id);
              d.selectedChar = c.id;
              this.saveSystem.evaluateAchievements();
              this.saveSystem.save();
              this.audio.playPowerUp();
              this.renderModal();
            }
          });
        });
      }
      return;
    }

    if (this.activeModal === "missions") {
      $("modalTitle").textContent = "Missions & Achievements";
      tabsEl.classList.remove("hidden");
      const mBtn = document.createElement("button");
      mBtn.type = "button";
      mBtn.className = "modal-tab active";
      mBtn.textContent = "Missions";
      const aBtn = document.createElement("button");
      aBtn.type = "button";
      aBtn.className = "modal-tab";
      aBtn.textContent = "Achievements";
      mBtn.addEventListener("click", () => { this.audio.playClick(); this.openModal("missions"); });
      aBtn.addEventListener("click", () => { this.audio.playClick(); this.openModal("achievements"); });
      tabsEl.appendChild(mBtn);
      tabsEl.appendChild(aBtn);
      content.innerHTML = d.missions.map((ms) => {
        const tpl = MISSION_TEMPLATES.find((t) => t.id === ms.id);
        const pct = Math.min(100, (ms.progress / tpl.target) * 100);
        const ready = !ms.claimed && ms.progress >= tpl.target;
        return `<div class="mission-row">
          <div>
            <strong>[${tpl.category.toUpperCase()}] ${tpl.title}</strong>
            <div class="muted">${tpl.desc} (${Math.min(ms.progress, tpl.target)} / ${tpl.target})</div>
            <div class="mission-progress-bar"><div class="mission-progress-fill" style="width:${pct}%"></div></div>
          </div>
          <button class="btn-buy ${ms.claimed ? "claimed" : ""}" data-claim-m="${tpl.id}" ${!ready ? "disabled" : ""}>
            ${ms.claimed ? "Claimed" : ready ? `Claim +${tpl.rewardCoins}c` : `${tpl.rewardCoins}c`}
          </button>
        </div>`;
      }).join("");
      content.querySelectorAll("[data-claim-m]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const reward = this.saveSystem.claimMission(btn.dataset.claimM);
          if (reward) {
            this.audio.playPowerUp();
            this.onToast(`Mission Complete: +${reward.rewardCoins} Coins & +${reward.rewardXp} XP`);
            this.renderModal();
          }
        });
      });
      return;
    }

    if (this.activeModal === "achievements") {
      $("modalTitle").textContent = "Missions & Achievements";
      tabsEl.classList.remove("hidden");
      const mBtn = document.createElement("button");
      mBtn.type = "button";
      mBtn.className = "modal-tab";
      mBtn.textContent = "Missions";
      const aBtn = document.createElement("button");
      aBtn.type = "button";
      aBtn.className = "modal-tab active";
      aBtn.textContent = "Achievements";
      mBtn.addEventListener("click", () => { this.audio.playClick(); this.openModal("missions"); });
      aBtn.addEventListener("click", () => { this.audio.playClick(); this.openModal("achievements"); });
      tabsEl.appendChild(mBtn);
      tabsEl.appendChild(aBtn);
      content.innerHTML = `<div class="grid-cards">${ACHIEVEMENTS.map((a) => {
        const done = d.claimedAchievements.includes(a.id);
        return `<div class="item-card">
          <div><h4>${done ? "🏆 " : "🔒 "}${a.title}</h4><p>${a.desc}</p></div>
          <div class="item-footer"><span>+${a.rewardDiamonds} Diamonds</span>
          <span class="status-pill ${done ? "" : "locked"}">${done ? "UNLOCKED" : "IN PROGRESS"}</span></div>
        </div>`;
      }).join("")}</div>`;
      return;
    }

    if (this.activeModal === "leaderboard") {
      $("modalTitle").textContent = "Expedition Leaderboard";
      content.innerHTML = d.leaderboard.map((entry, idx) => `
        <div class="mission-row" style="${entry.isPlayer ? "border-color:#f5b942;background:rgba(245,185,66,0.12)" : ""}">
          <div><strong>#${idx + 1} ${entry.name}</strong><div class="muted">${entry.char}</div></div>
          <div style="text-align:right"><strong>${entry.score.toLocaleString()} pts</strong><div class="muted">${entry.dist} m</div></div>
        </div>
      `).join("");
      return;
    }

    if (this.activeModal === "daily") {
      $("modalTitle").textContent = "7-Day Expedition Rewards";
      const curIdx = d.dailyStreak % DAILY_REWARDS.length;
      const canClaim = this.saveSystem.canClaimDaily();
      content.innerHTML = `<div class="grid-cards">${DAILY_REWARDS.map((r, i) => {
        const isToday = i === curIdx;
        return `<div class="item-card" style="${isToday ? "border-color:#f5b942" : ""}">
          <div><h4>Day ${r.day}</h4><p>${r.label}</p></div>
          <div class="item-footer"><span>${isToday && canClaim ? "Ready Today!" : i < curIdx ? "Claimed" : "Upcoming"}</span>
          ${isToday ? `<button class="btn-buy" id="btnClaimDaily" ${!canClaim ? "disabled" : ""}>${canClaim ? "Claim" : "Claimed"}</button>` : ""}</div>
        </div>`;
      }).join("")}</div>`;
      const cBtn = $("btnClaimDaily");
      if (cBtn) {
        cBtn.addEventListener("click", () => {
          const rw = this.saveSystem.claimDaily();
          if (rw) {
            this.audio.playPowerUp();
            this.onToast(`Daily Reward Claimed: ${rw.label}`);
            this.renderModal();
          }
        });
      }
      return;
    }

    if (this.activeModal === "settings") {
      $("modalTitle").textContent = "Settings & Display";
      const s = d.settings;
      content.innerHTML = `
        <div class="settings-group">
          <h4>Graphics & Display</h4>
          <div class="setting-row">
            <label for="setQuality">Graphics Preset</label>
            <select id="setQuality">
              <option value="low" ${s.quality === "low" ? "selected" : ""}>Low (Battery / Mid-Range)</option>
              <option value="medium" ${s.quality === "medium" ? "selected" : ""}>Medium</option>
              <option value="high" ${s.quality === "high" ? "selected" : ""}>High</option>
              <option value="ultra" ${s.quality === "ultra" ? "selected" : ""}>Ultra (Max PBR & Blur)</option>
            </select>
          </div>
          <div class="setting-row">
            <label for="setFps">Target Frame Rate</label>
            <select id="setFps">
              <option value="30" ${s.fpsCap === 30 ? "selected" : ""}>30 FPS</option>
              <option value="60" ${s.fpsCap === 60 ? "selected" : ""}>60 FPS</option>
              <option value="120" ${s.fpsCap === 120 ? "selected" : ""}>120+ FPS (V-Sync / Native)</option>
            </select>
          </div>
          <div class="setting-row">
            <label for="setResScale">Resolution Scale (<span id="resScaleVal">${Math.round(s.resScale * 100)}%</span>)</label>
            <input id="setResScale" type="range" min="0.6" max="1.25" step="0.05" value="${s.resScale}" />
          </div>
          <div class="setting-row">
            <label><input id="setAdaptive" type="checkbox" ${s.adaptiveFps ? "checked" : ""} /> Adaptive FPS Scaling</label>
            <button id="btnToggleFullscreen" class="btn-secondary" type="button">Toggle Fullscreen</button>
          </div>
        </div>
        <div class="settings-group">
          <h4>Audio Mixing</h4>
          <div class="setting-row"><label>Music Volume</label><input id="setMusic" type="range" min="0" max="1" step="0.05" value="${s.musicVol}" /></div>
          <div class="setting-row"><label>Sound Effects</label><input id="setSfx" type="range" min="0" max="1" step="0.05" value="${s.sfxVol}" /></div>
          <div class="setting-row"><label>Environment Ambience</label><input id="setAmb" type="range" min="0" max="1" step="0.05" value="${s.ambienceVol}" /></div>
        </div>
        <div class="settings-group">
          <h4>Save Data</h4>
          <div class="setting-row">
            <button id="btnExportSave" class="btn-secondary" type="button">Copy Save JSON</button>
            <button id="btnResetSave" class="btn-danger" type="button">Reset Progress</button>
          </div>
        </div>
      `;

      $("setQuality").addEventListener("change", (e) => {
        s.quality = e.target.value;
        this.renderer.applyQuality(s);
        this.saveSystem.save();
      });
      $("setFps").addEventListener("change", (e) => { s.fpsCap = parseInt(e.target.value, 10); this.saveSystem.save(); });
      $("setResScale").addEventListener("input", (e) => {
        s.resScale = parseFloat(e.target.value);
        $("resScaleVal").textContent = `${Math.round(s.resScale * 100)}%`;
        this.renderer.applyQuality(s);
        this.saveSystem.save();
      });
      $("setAdaptive").addEventListener("change", (e) => { s.adaptiveFps = e.target.checked; this.saveSystem.save(); });
      $("btnToggleFullscreen").addEventListener("click", () => {
        if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
        else document.exitFullscreen?.().catch(() => {});
      });
      $("setMusic").addEventListener("input", (e) => { s.musicVol = parseFloat(e.target.value); this.audio.applyVolumes(); this.saveSystem.save(); });
      $("setSfx").addEventListener("input", (e) => { s.sfxVol = parseFloat(e.target.value); this.audio.applyVolumes(); this.saveSystem.save(); });
      $("setAmb").addEventListener("input", (e) => { s.ambienceVol = parseFloat(e.target.value); this.audio.applyVolumes(); this.saveSystem.save(); });
      $("btnExportSave").addEventListener("click", () => {
        navigator.clipboard?.writeText(this.saveSystem.exportJson()).catch(() => {});
        this.onToast("Save JSON copied to clipboard!");
      });
      $("btnResetSave").addEventListener("click", () => {
        localStorage.removeItem("shadow_chase_lost_kingdom_v1");
        location.reload();
      });
    }
  }

  onRunStateChanged(state, data = {}) {
    $("mainMenuScreen").classList.toggle("hidden", state !== "menu");
    $("hudScreen").classList.toggle("hidden", state !== "playing");
    $("pauseScreen").classList.toggle("hidden", state !== "paused");
    $("gameOverScreen").classList.toggle("hidden", state !== "gameover");
    $("characterScreen").classList.toggle("hidden", state !== "chars");

    if (state === "menu") this.refreshMenu();
    if (state === "paused") {
      $("pauseDist").textContent = `${data.distance} m`;
      $("pauseScore").textContent = data.score.toLocaleString();
      $("pauseCoins").textContent = data.coins.toLocaleString();
    }
    if (state === "gameover") {
      const s = data.summary;
      $("goReasonTag").textContent = data.reason.toUpperCase();
      $("goTitle").textContent = data.isVictory ? "Challenge Complete!" : "Escaped So Far!";
      $("goScore").textContent = Math.floor(s.score).toLocaleString();
      $("goDist").textContent = `${Math.floor(s.distance)} m`;
      $("goBestDist").textContent = `${data.bestDist} m`;
      $("goCoins").textContent = `+${s.coins} (+${s.diamonds}💎)`;

      $("goRewardsBox").innerHTML = `<div><strong>+${data.xpGain} XP</strong> earned${data.leveledUp ? " — LEVEL UP!" : ""}</div>` +
        (data.unlockedAch?.length ? `<div>Achievements Unlocked: ${data.unlockedAch.map((a) => a.title).join(", ")}</div>` : "");
      $("goMissionProgress").innerHTML = data.newlyCompletedMissions?.length
        ? `<div>Missions Ready to Claim: ${data.newlyCompletedMissions.map((m) => m.title).join(", ")}</div>`
        : "";

      const revBtn = $("btnRevive");
      if (data.revives > 0) {
        $("reviveCostLabel").textContent = `1 Token (${data.revives} left)`;
        revBtn.disabled = false;
      } else {
        $("reviveCostLabel").textContent = "300 Coins";
        revBtn.disabled = data.playerCoins < 300;
      }
    }
  }

  onHudUpdate(hud) {
    $("hudScore").textContent = hud.score.toLocaleString();
    $("hudDistance").textContent = `${hud.distance} m`;
    $("hudCoins").textContent = hud.coins.toLocaleString();
    $("hudDiamonds").textContent = hud.diamonds.toLocaleString();
    $("hudSpeed").textContent = `${hud.speed} m/s`;
    $("hudBiomeName").textContent = hud.biomeName;
    $("hudStageName").textContent = hud.stageName;

    const strip = $("hudModeStrip");
    if (hud.modeStrip) {
      strip.classList.remove("hidden");
      $("hudModeLabel").textContent = hud.modeStrip.label;
      $("hudModeValue").textContent = hud.modeStrip.value;
    } else {
      strip.classList.add("hidden");
    }

    const turnEl = $("turnPrompt");
    if (hud.turnHint) {
      turnEl.textContent = hud.turnHint;
      turnEl.classList.remove("hidden");
    } else {
      turnEl.classList.add("hidden");
    }

    $("guardianWarning").classList.toggle("hidden", !hud.guardianDanger);

    // Ability button charge ring
    const pct = Math.floor(hud.abilityCharge);
    $("abilityPct").textContent = pct >= 100 ? "READY" : `${pct}%`;
    $("abilityRing").style.background = `conic-gradient(#f5b942 ${pct * 3.6}deg, transparent 0deg)`;
    $("btnAbility").classList.toggle("ready", pct >= 100);

    // Active powerup chips
    const puEl = $("activePowerups");
    const activeEntries = Object.entries(hud.powerups).filter(([, t]) => t > 0);
    puEl.innerHTML = activeEntries.map(([id, t]) => {
      const def = POWERUPS.find((p) => p.id === id);
      const maxD = this.gm.getPowerupDuration(id);
      const w = Math.min(100, (t / maxD) * 100);
      return `<div class="powerup-chip"><span>${def ? def.name : id}</span><div class="powerup-bar"><div class="powerup-fill" style="width:${w}%"></div></div><strong>${t.toFixed(1)}s</strong></div>`;
    }).join("");
  }

  onShowStoryBanner(title, sub) {
    const b = $("storyBanner");
    $("storyTitle").textContent = title;
    $("storySubtitle").textContent = sub;
    b.classList.remove("hidden");
    clearTimeout(this._storyT);
    this._storyT = setTimeout(() => b.classList.add("hidden"), 2600);
  }

  onBiomeTransition(biome) {
    const t = $("biomeToast");
    $("biomeDifficultyTag").textContent = `REALM • ${biome.difficulty.toUpperCase()}`;
    $("biomeToastName").textContent = biome.name;
    $("biomeToastDesc").textContent = biome.desc;
    t.classList.remove("hidden");
    clearTimeout(this._biomeT);
    this._biomeT = setTimeout(() => t.classList.add("hidden"), 2800);
  }

  onFlashFx(cls) {
    const el = $("fxOverlay");
    el.className = `fx-overlay ${cls}`;
    clearTimeout(this._fxT);
    this._fxT = setTimeout(() => { el.className = "fx-overlay"; }, 360);
  }

  onToast(msg) {
    const box = $("toastContainer");
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }
}

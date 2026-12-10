import { BIOMES, CHARACTERS, POWERUPS } from "../data/catalog.js";
import { clamp, mat4 } from "../math.js";
import { HumanoidRig, ShadowGuardianRig } from "../engine/HumanoidRig.js";
import { CameraController } from "./CameraController.js";
import { ObstacleSpawner } from "./ObstacleSpawner.js";
import { PlayerController } from "./PlayerController.js";
import { DIR_FORWARD, DIR_RIGHT, WorldTrack } from "./WorldTrack.js";

export class GameManager {
  constructor(renderer, saveSystem, audio, uiCallbacks) {
    this.renderer = renderer;
    this.saveSystem = saveSystem;
    this.audio = audio;
    this.ui = uiCallbacks;

    this.track = new WorldTrack();
    this.spawner = new ObstacleSpawner();
    this.player = new PlayerController();
    this.camera = new CameraController();
    this.playerRig = new HumanoidRig();
    this.previewRig = new HumanoidRig();
    this.guardianRig = new ShadowGuardianRig();

    this.state = "menu"; // menu | chars | playing | paused | gameover
    this.mode = "classic";
    this.startBiome = "temple";
    this.previewAnim = "idle";
    this.previewYaw = 0.35;
    this.previewCharId = saveSystem.data.selectedChar;

    this.runCoins = 0;
    this.runDiamonds = 0;
    this.runArtifacts = 0;
    this.runScore = 0;
    this.runPowerupsPicked = 0;
    this.biomesVisited = new Set();
    this.lastBiomeId = "temple";
    this.timeChallengeLeft = 90;
    this.introTimer = 0;
    this.lastFrameTime = performance.now();
    this.fpsMonitor = { frames: 0, timer: 0, currentFps: 60 };

    this.powerupState = { magnet: 0, shield: 0, speed: 0, multiplier: 0, doubleCoins: 0 };
    this.mTmp = mat4.create();

    this.track.reset("temple", "classic");
  }

  getPowerupDuration(id) {
    const def = POWERUPS.find((p) => p.id === id);
    const lv = this.saveSystem.data.powerupLevels[id] || 1;
    return (def ? def.duration : 8) + (lv - 1) * 1.6;
  }

  startRun(mode, startBiomeId) {
    this.mode = mode;
    this.startBiome = startBiomeId;
    this.state = "playing";
    this.runCoins = 0;
    this.runDiamonds = 0;
    this.runArtifacts = 0;
    this.runScore = 0;
    this.runPowerupsPicked = 0;
    this.biomesVisited = new Set([startBiomeId]);
    this.lastBiomeId = startBiomeId;
    this.timeChallengeLeft = 90;
    this.introTimer = 0;
    this.powerupState = { magnet: 0, shield: 0, speed: 0, multiplier: 0, doubleCoins: 0 };

    this.track.reset(startBiomeId, mode);
    this.spawner.reset();
    this.player.reset(this.saveSystem.data.selectedChar, mode);
    this.spawner.populateTrack(this.track, this.player.speed, mode);
    this.camera.reset(this.player.worldPos, 0);
    this.playerRig.setState("run");

    this.audio.setBiome(startBiomeId);
    this.audio.startMusic("run");
    this.ui.onShowStoryBanner("The Forbidden Relic Claimed", "The Shadow Guardian awakens — run for your life!");
    this.ui.onRunStateChanged("playing");
  }

  pauseRun() {
    if (this.state !== "playing") return;
    this.state = "paused";
    this.ui.onRunStateChanged("paused", {
      distance: Math.floor(this.player.distance),
      score: Math.floor(this.runScore),
      coins: this.runCoins
    });
  }

  resumeRun() {
    if (this.state !== "paused") return;
    this.state = "playing";
    this.lastFrameTime = performance.now();
    this.ui.onRunStateChanged("playing");
  }

  returnToMenu() {
    this.state = "menu";
    this.renderer.motionBlur = 0;
    this.renderer.screenTint = [0, 0, 0];
    this.audio.setBiome("temple");
    this.audio.startMusic("menu");
    this.ui.onRunStateChanged("menu");
  }

  reviveRun() {
    if (this.state !== "gameover") return false;
    const d = this.saveSystem.data;
    if (d.revives > 0) {
      d.revives -= 1;
    } else if (d.coins >= 300) {
      d.coins -= 300;
    } else {
      return false;
    }
    this.saveSystem.save();

    this.state = "playing";
    this.player.fallingIntoPit = false;
    this.player.y = 0.5;
    this.player.vy = 0;
    this.player.lane = 0;
    this.player.targetLane = 0;
    this.player.invulnTimer = 2.6;
    this.player.guardianDist = 9.0;
    this.player.stumbleTimer = 0;
    // Clear immediate obstacles near player
    for (const obs of this.spawner.obstacles) {
      const wp = this.spawner.getObsWorldPos(obs);
      if (Math.hypot(wp[0] - this.player.worldPos[0], wp[2] - this.player.worldPos[2]) < 15) {
        obs.destroyed = true;
      }
    }
    this.audio.playPowerUp();
    this.audio.startMusic("run");
    this.ui.onRunStateChanged("playing");
    return true;
  }

  activateSpecialAbility() {
    if (this.state !== "playing" || this.player.abilityCharge < 100) return false;
    const charDef = CHARACTERS.find((c) => c.id === this.player.charId);
    if (!charDef) return false;

    this.player.abilityCharge = 0;
    this.player.abilityActiveTimer = 5.5;
    this.audio.playPowerUp();
    this.camera.addShake(0.25);

    switch (charDef.abilityId) {
      case "adrenaline_dash":
        this.powerupState.speed = Math.max(this.powerupState.speed, 4.5);
        this.powerupState.magnet = Math.max(this.powerupState.magnet, 4.5);
        break;
      case "golden_sense":
        this.powerupState.doubleCoins = Math.max(this.powerupState.doubleCoins, 6.0);
        this.powerupState.magnet = Math.max(this.powerupState.magnet, 6.0);
        break;
      case "vine_stride":
        this.powerupState.multiplier = Math.max(this.powerupState.multiplier, 6.0);
        break;
      case "iron_stamina":
        this.powerupState.shield = Math.max(this.powerupState.shield, 10.0);
        this.player.guardianDist = 11.0;
        break;
      case "relic_ward":
        this.powerupState.shield = Math.max(this.powerupState.shield, 12.0);
        this.powerupState.doubleCoins = Math.max(this.powerupState.doubleCoins, 6.0);
        break;
      case "phantom_phase":
        this.player.phaseTimer = 4.8;
        break;
      case "sunblade_cleave": {
        this.player.invulnTimer = Math.max(this.player.invulnTimer, 2.5);
        let shattered = 0;
        for (const obs of this.spawner.obstacles) {
          if (obs.destroyed) continue;
          const wp = this.spawner.getObsWorldPos(obs);
          if (Math.hypot(wp[0] - this.player.worldPos[0], wp[2] - this.player.worldPos[2]) < 36) {
            obs.destroyed = true;
            shattered++;
            for (let k = 0; k < 8; k++) {
              this.renderer.spawnParticle(
                [wp[0], 1.1, wp[2]],
                [(Math.random() - 0.5) * 6, 3 + Math.random() * 4, (Math.random() - 0.5) * 6],
                [1.0, 0.85, 0.25, 1.0], 0.32, 0.7
              );
            }
          }
        }
        this.runCoins += shattered * 8;
        break;
      }
      case "hyper_sprint":
        this.powerupState.speed = Math.max(this.powerupState.speed, 5.2);
        this.powerupState.multiplier = Math.max(this.powerupState.multiplier, 6.0);
        break;
    }

    this.ui.onToast(`${charDef.abilityName} Activated!`);
    return true;
  }

  handleAction(action) {
    if (this.state !== "playing") return;
    if (action === "left") {
      const res = this.player.moveLeft();
      if (res) this.audio.playLaneSwitch();
    } else if (action === "right") {
      const res = this.player.moveRight();
      if (res) this.audio.playLaneSwitch();
    } else if (action === "jump") {
      if (this.player.jump()) this.audio.playJump();
    } else if (action === "slide") {
      if (this.player.slide()) this.audio.playSlide();
    } else if (action === "ability") {
      this.activateSpecialAbility();
    }
  }

  tick(now) {
    requestAnimationFrame((t) => this.tick(t));
    const rawDt = (now - this.lastFrameTime) / 1000;
    const cap = this.saveSystem.data.settings.fpsCap || 60;
    if (cap > 0 && cap < 120 && rawDt < 1 / (cap + 2)) return;
    this.lastFrameTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    // Adaptive FPS check
    this.fpsMonitor.frames++;
    this.fpsMonitor.timer += rawDt;
    if (this.fpsMonitor.timer >= 2.0) {
      this.fpsMonitor.currentFps = this.fpsMonitor.frames / this.fpsMonitor.timer;
      this.fpsMonitor.frames = 0;
      this.fpsMonitor.timer = 0;
      if (this.saveSystem.data.settings.adaptiveFps && this.fpsMonitor.currentFps < 26 && this.saveSystem.data.settings.quality !== "low") {
        const down = this.saveSystem.data.settings.quality === "ultra" ? "high" : this.saveSystem.data.settings.quality === "high" ? "medium" : "low";
        this.saveSystem.data.settings.quality = down;
        this.renderer.applyQuality(this.saveSystem.data.settings);
        this.ui.onToast(`Adaptive Quality lowered to ${down.toUpperCase()} for smoother FPS`);
      }
    }

    if (this.state === "menu" || this.state === "chars") {
      this.renderMenuPreview(dt, now * 0.001);
      return;
    }

    if (this.state === "playing") {
      this.updateRun(dt, now * 0.001);
    }
    this.renderGameplay(now * 0.001, this.state === "playing" ? dt : 0);
  }

  renderMenuPreview(dt, time) {
    const isCharScreen = this.state === "chars";
    const charId = isCharScreen ? this.previewCharId : this.saveSystem.data.selectedChar;
    const charDef = CHARACTERS.find((c) => c.id === charId) || CHARACTERS[0];
    const cust = this.saveSystem.data.charCustoms[charId] || charDef.defaultCust;

    this.previewRig.setState(isCharScreen ? this.previewAnim : "idle");
    this.previewRig.update(dt, 1.0);

    if (!isCharScreen) this.previewYaw += dt * 0.25;

    // Scenic temple overlook for menu & character turntable
    const isNarrow = window.innerWidth <= 820;
    const camPos = isCharScreen
      ? (isNarrow ? [0.15, 1.35, 3.75] : [0.85, 1.45, 3.15])
      : (isNarrow ? [-0.25, 1.45, 4.15] : [-1.45, 1.55, 4.05]);
    const camTarget = isCharScreen
      ? (isNarrow ? [0.0, 0.32, 0] : [0.55, 1.05, 0])
      : (isNarrow ? [-0.2, 0.38, 0] : [-1.12, 1.02, 0]);
    this.track.updateEnvironment(this.renderer, 0, dt);
    this.renderer.envState.sunDir = [-0.45, 0.58, 0.65];
    this.renderer.motionBlur = 0;
    this.renderer.screenTint = [0, 0, 0];
    this.renderer.beginFrame(camPos, camTarget, isNarrow && isCharScreen ? 52 : 48, dt, [0, 1, 0]);
    const flicker = 0.88 + Math.sin(time * 11) * 0.12;
    this.renderer.addPointLight([2.1, 2.2, 1.8], [1.25 * flicker, 0.72 * flicker, 0.34 * flicker]);
    this.renderer.addPointLight([-2.3, 1.9, -1.6], [0.45, 0.75, 1.15]);

    // Stepped Temple Dais & Golden Inlay Ring
    this.renderer.drawMesh("coin", mat4.composeTRS(this.mTmp, [0, -0.1, 0], [0, 0, 0], [2.45, 0.25, 2.45]), {
      tex: "templeStone", color: [0.95, 0.88, 0.78, 1], roughness: 0.65
    });
    this.renderer.drawMesh("coin", mat4.composeTRS(this.mTmp, [0, -0.22, 0], [0, 0, 0], [3.15, 0.22, 3.15]), {
      tex: "cityMarble", color: [0.85, 0.72, 0.44, 1], metallic: 0.45, roughness: 0.35
    });
    // Temple Courtyard & Water Reflection Basin
    this.renderer.drawMesh("box", mat4.composeTRS(this.mTmp, [0, -0.65, -4], [0, 0, 0], [16, 0.8, 18]), {
      tex: "templeStone", color: [0.78, 0.72, 0.64, 1], uvScale: [5, 5], roughness: 0.75
    });
    this.renderer.drawWater(mat4.composeTRS(this.mTmp, [0, -0.24, -14], [0, 0, 0], [45, 1, 22]));

    // Carved Colonnade & Archway + Torch Braziers + Jungle Foliage
    for (const px of [-3.4, 3.4]) {
      this.renderer.drawMesh("pillar", mat4.composeTRS(this.mTmp, [px, 2.2, -3.5], [0, 0, 0], [0.95, 5.4, 0.95]), {
        tex: "templeWall", color: [0.9, 0.85, 0.76, 1], roughness: 0.78
      });
      this.renderer.drawMesh("box", mat4.composeTRS(this.mTmp, [px, 4.9, -3.5], [0, 0, 0], [1.45, 0.5, 1.45]), {
        tex: "templeWall", color: [0.88, 0.82, 0.72, 1], roughness: 0.75
      });
      // Torch brazier
      this.renderer.drawMesh("cone", mat4.composeTRS(this.mTmp, [px * 0.72, 1.4, -1.8], [0, time * 3, 0], [0.35, 0.55, 0.35]), {
        tex: "white", color: [1.0, 0.62, 0.14, 1], emissive: [1.5, 0.55, 0.08]
      });
    }
    this.renderer.drawMesh("box", mat4.composeTRS(this.mTmp, [0, 5.15, -3.5], [0, 0, 0], [8.4, 0.65, 1.2]), {
      tex: "templeWall", color: [0.85, 0.78, 0.68, 1], roughness: 0.78
    });
    // Lush foliage clusters
    for (const [tx, ty, tz, sc] of [[-5.6, 2.6, -6.5, 3.2], [5.8, 2.8, -7.0, 3.6], [-4.8, 1.4, -4.5, 1.8]]) {
      this.renderer.drawMesh("sphere", mat4.composeTRS(this.mTmp, [tx, ty, tz], [0, 0, 0], [sc, sc * 0.7, sc]), {
        tex: "jungleMud", color: [0.22, 0.5, 0.22, 1], roughness: 0.85
      });
    }

    // Floating ancient artifact behind menu character
    this.renderer.drawMesh("diamond", mat4.composeTRS(this.mTmp, [1.65, 1.38 + Math.sin(time * 2) * 0.12, -1.4], [0, time * 1.4, 0], [0.55, 0.8, 0.55]), {
      tex: "white", color: [1.0, 0.78, 0.25, 1], emissive: [1.1, 0.55, 0.08], metallic: 0.75, roughness: 0.12
    });

    // Ambient floating fireflies
    if (Math.random() < 0.22) {
      this.renderer.spawnParticle(
        [(Math.random() - 0.5) * 6, 0.4 + Math.random() * 2.5, (Math.random() - 0.5) * 4 - 1],
        [(Math.random() - 0.5) * 0.4, 0.35, (Math.random() - 0.5) * 0.4],
        [1.0, 0.8, 0.35, 0.85], 0.12, 1.4, 0
      );
    }
    this.renderer.updateParticles(dt);

    const charMat = mat4.composeTRS(this.mTmp, [0, 0, 0], [0, this.previewYaw, 0], [1, 1, 1]);
    this.previewRig.render(this.renderer, charDef, cust, charMat, 0, false, 1.0);
    this.renderer.endFrame();
  }

  updateRun(dt, time) {
    this.introTimer = Math.min(1, this.introTimer + dt * 0.65);

    // Decay active powerups
    for (const k of Object.keys(this.powerupState)) {
      if (this.powerupState[k] > 0) this.powerupState[k] = Math.max(0, this.powerupState[k] - dt);
    }

    // Time Challenge countdown
    if (this.mode === "time") {
      this.timeChallengeLeft -= dt;
      if (this.timeChallengeLeft <= 0) {
        this.timeChallengeLeft = 0;
        this.triggerGameOver("Time Challenge Completed!", true);
        return;
      }
    }

    const res = this.player.update(dt, this.track, this.powerupState, this.audio, this.renderer);
    if (!res) return;

    if (res.event === "crash") {
      this.triggerGameOver(res.reason, false);
      return;
    }
    if (res.event === "shield_saved") {
      this.camera.addShake(0.45);
      this.audio.playStumble();
      this.ui.onFlashFx("shield");
      this.ui.onToast("Runic Shield Absorbed Impact!");
    }

    // Ensure endless segments + obstacles stay generated ahead
    this.player.segIndex = this.track.ensureAhead(this.player.segIndex, this.player.distance);
    this.spawner.populateTrack(this.track, this.player.speed, this.mode);
    this.spawner.update(dt, this.player.worldPos, 0.36, this.powerupState.magnet > 0);

    // Biome tracking & transitions
    const seg = this.track.segments[this.player.segIndex];
    const b = BIOMES[seg.biomeIdx] || BIOMES[0];
    this.track.updateEnvironment(this.renderer, seg.biomeIdx, dt);
    if (b.id !== this.lastBiomeId) {
      this.lastBiomeId = b.id;
      this.biomesVisited.add(b.id);
      this.audio.setBiome(b.id);
      this.ui.onBiomeTransition(b);
    }

    // Ambient biome weather particles around player
    if (Math.random() < 0.45) {
      const pPos = [
        this.player.worldPos[0] + (Math.random() - 0.5) * 14,
        this.player.worldPos[1] + 2 + Math.random() * 4,
        this.player.worldPos[2] + (Math.random() - 0.5) * 14
      ];
      if (b.particleType === "snow") {
        this.renderer.spawnParticle(pPos, [-1.5, -2.5, 0], [0.92, 0.97, 1.0, 0.85], 0.16, 1.6, 0);
      } else if (b.particleType === "ember") {
        this.renderer.spawnParticle([pPos[0], 0.3, pPos[2]], [(Math.random() - 0.5) * 2, 3.2, (Math.random() - 0.5) * 2], [1.0, 0.45, 0.1, 0.9], 0.15, 1.1, 0.5);
      } else if (b.particleType === "crystal") {
        this.renderer.spawnParticle(pPos, [0, 0.6, 0], [0.6, 0.4, 1.0, 0.8], 0.14, 1.3, 0);
      }
    }
    this.renderer.updateParticles(dt);

    // Scoring
    const scoreMult = (this.powerupState.multiplier > 0 ? 2 : 1) * (this.mode === "survival" ? 1.5 : 1);
    this.runScore += (res.deltaS || 0) * 12 * scoreMult;

    // Collisions: Coins, PowerUps, Obstacles
    this.checkCollectibles();
    this.checkObstacles();

    // Update character animation & camera
    this.playerRig.setState(this.player.getAnimState(this.powerupState));
    this.playerRig.update(dt, this.player.speed / 16);

    const targetYaw = seg.kind === "turn" && seg.turnResolved ? this.player.visualYaw : this.player.visualYaw;
    this.camera.updateFollow(
      dt,
      this.player.worldPos,
      targetYaw,
      this.player.speed,
      this.player.slideTimer > 0,
      !this.player.grounded,
      this.introTimer
    );

    // Post-process radial motion blur & tint feedback
    this.renderer.motionBlur = clamp((this.player.speed - 19) / 16, 0, 1) * (this.powerupState.speed > 0 ? 1.0 : 0.55);
    this.renderer.screenTint = this.powerupState.speed > 0 ? [0.1, 0.4, 0.8] : this.player.stumbleTimer > 0 ? [0.7, 0.1, 0.1] : [0, 0, 0];

    // Push HUD telemetry
    const stage = this.spawner.getDifficultyStage(this.player.distance, this.mode);
    this.ui.onHudUpdate({
      score: Math.floor(this.runScore),
      distance: Math.floor(this.player.distance),
      coins: this.runCoins,
      diamonds: this.runDiamonds,
      speed: this.player.speed.toFixed(1),
      biomeName: b.name,
      stageName: stage.name,
      powerups: this.powerupState,
      abilityCharge: this.player.abilityCharge,
      turnHint: seg.kind === "turn" && !seg.turnResolved ? (seg.turnDir < 0 ? "TURN LEFT!" : "TURN RIGHT!") : null,
      guardianDanger: this.player.guardianDist < 4.8,
      modeStrip: this.mode === "time"
        ? { label: "TIME LEFT", value: `${Math.ceil(this.timeChallengeLeft)} s` }
        : this.mode === "exploration"
          ? { label: "RELICS", value: `${this.runArtifacts}` }
          : null
    });
  }

  checkCollectibles() {
    const px = this.player.worldPos[0];
    const py = this.player.worldPos[1] + 0.9;
    const pz = this.player.worldPos[2];
    const coinMult = this.powerupState.doubleCoins > 0 ? 2 : 1;

    for (const c of this.spawner.coins) {
      if (c.collected) continue;
      const wp = this.spawner.getCoinWorldPos(c);
      const dist = Math.hypot(wp[0] - px, wp[1] - py, wp[2] - pz);
      if (dist < 1.28) {
        c.collected = true;
        if (c.tier === "diamond") {
          this.runDiamonds += 1;
          this.runScore += 150;
          this.audio.playCoin("diamond");
        } else {
          const val = c.tier === "gold" ? 5 : c.tier === "silver" ? 3 : 1;
          this.runCoins += val * coinMult;
          this.runScore += val * 10 * coinMult;
          this.audio.playCoin(c.tier);
        }
        this.player.abilityCharge = Math.min(100, this.player.abilityCharge + 2.2);
        this.renderer.spawnParticle(wp, [0, 2.2, 0], [1, 0.88, 0.3, 1], 0.25, 0.4);
      }
    }

    for (const p of this.spawner.powerups) {
      if (p.collected) continue;
      const seg = p.seg;
      const f = DIR_FORWARD[seg.dirIdx];
      const r = DIR_RIGHT[seg.dirIdx];
      const wp = [seg.startPos[0] + f[0] * p.s + r[0] * (p.lane * 2), 1.05, seg.startPos[2] + f[2] * p.s + r[2] * (p.lane * 2)];
      if (Math.hypot(wp[0] - px, wp[1] - py, wp[2] - pz) < 1.45) {
        p.collected = true;
        this.runPowerupsPicked += 1;
        this.audio.playPowerUp();
        if (p.kind === "timeOrb") {
          this.timeChallengeLeft += 5;
          this.ui.onToast("+5 Seconds!");
        } else if (p.kind === "artifact") {
          this.runArtifacts += 1;
          this.runScore += 500;
          this.ui.onToast("Ancient Artifact Found! (+500)");
        } else {
          this.powerupState[p.kind] = this.getPowerupDuration(p.kind);
          if (p.kind === "speed") this.ui.onFlashFx("boost");
          const label = POWERUPS.find((x) => x.id === p.kind)?.name || p.kind;
          this.ui.onToast(`${label} Active!`);
        }
      }
    }
  }

  checkObstacles() {
    if (this.player.invulnTimer > 0 || this.player.phaseTimer > 0) return;

    const hb = this.player.getHitbox();
    for (const obs of this.spawner.obstacles) {
      if (obs.destroyed) continue;
      const wp = this.spawner.getObsWorldPos(obs);

      // Local distance along segment axes
      const seg = obs.seg;
      const f = DIR_FORWARD[seg.dirIdx];
      const r = DIR_RIGHT[seg.dirIdx];
      const dx = hb.x - wp[0];
      const dz = hb.z - wp[2];
      const fwdDist = Math.abs(dx * f[0] + dz * f[2]);
      const sideDist = Math.abs(dx * r[0] + dz * r[2]);

      if (fwdDist > obs.depth * 0.5 + hb.radius * 0.7) continue;
      if (sideDist > obs.width * 0.5 + hb.radius * 0.55) continue;

      // Vertical clearance check!
      let obsYMin = 0;
      let obsYMax = obs.height;
      if (obs.action === "slide") {
        obsYMin = obs.bottomY;
        obsYMax = obs.bottomY + obs.height;
      } else if (obs.action === "falling") {
        const yFall = (1 - (obs.fallProgress || 0)) * 7.5;
        obsYMin = yFall;
        obsYMax = yFall + obs.height;
      }

      if (hb.yMax <= obsYMin + 0.08 || hb.yMin >= obsYMax - 0.12) continue;

      // Hit registered!
      obs.destroyed = true;

      if (this.powerupState.speed > 0) {
        // Speed boost smashes right through obstacles!
        this.camera.addShake(0.2);
        this.runCoins += 5;
        continue;
      }

      if (this.powerupState.shield > 0) {
        this.powerupState.shield = 0;
        this.player.invulnTimer = 1.6;
        this.camera.addShake(0.45);
        this.audio.playStumble();
        this.ui.onFlashFx("shield");
        this.ui.onToast("Shield Protected You!");
        return;
      }

      // Graze vs Lethal: edge side hit stumbles if Guardian isn't already right behind
      const isEdgeGraze = sideDist > obs.width * 0.36 && obs.action === "lane";
      if (isEdgeGraze && this.player.guardianDist > 5.0) {
        this.player.stumbleTimer = 0.85;
        this.player.invulnTimer = 0.7;
        this.camera.addShake(0.5);
        this.audio.playStumble();
        this.ui.onFlashFx("damage");
        this.ui.onToast("Stumbled! The Guardian Is Closing In!");
        return;
      }

      this.triggerGameOver(`Struck ${obs.kind.replace(/_/g, " ")}`, false);
      return;
    }
  }

  triggerGameOver(reason, isVictory = false) {
    this.state = "gameover";
    this.renderer.motionBlur = 0;
    this.audio.stopMusic();
    if (!isVictory) {
      this.audio.playGameOver();
      this.camera.addShake(0.7);
      this.ui.onFlashFx("damage");
    }

    const summary = {
      mode: this.mode,
      distance: this.player.distance,
      score: this.runScore,
      coins: this.runCoins,
      diamonds: this.runDiamonds,
      artifacts: this.runArtifacts,
      jumps: this.player.jumps,
      slides: this.player.slides,
      powerups: this.runPowerupsPicked,
      biomesVisited: [...this.biomesVisited]
    };

    const prog = this.saveSystem.recordRun(summary);
    this.ui.onRunStateChanged("gameover", {
      reason,
      isVictory,
      summary,
      bestDist: this.saveSystem.data.bestDist,
      revives: this.saveSystem.data.revives,
      playerCoins: this.saveSystem.data.coins,
      ...prog
    });
  }

  renderGameplay(time, dt) {
    this.renderer.beginFrame(this.camera.pos, this.camera.target, this.camera.fov, dt, this.player.worldPos);

    this.track.render(this.renderer, time, this.player.worldPos);
    this.spawner.render(this.renderer, time);

    const charDef = CHARACTERS.find((c) => c.id === this.player.charId) || CHARACTERS[0];
    const cust = this.saveSystem.data.charCustoms[charDef.id] || charDef.defaultCust;
    const phaseAlpha = this.player.phaseTimer > 0 ? 0.42 : this.player.invulnTimer > 0 && Math.floor(time * 16) % 2 === 0 ? 0.6 : 1.0;

    this.playerRig.render(
      this.renderer,
      charDef,
      cust,
      this.player.worldMatrix,
      this.player.bankRoll,
      this.powerupState.shield > 0,
      phaseAlpha
    );

    // Render Pursuing Shadow Guardian behind the player!
    const seg = this.track.segments[this.player.segIndex];
    if (seg) {
      const f = DIR_FORWARD[seg.dirIdx];
      const gPos = [
        this.player.worldPos[0] - f[0] * this.player.guardianDist,
        0,
        this.player.worldPos[2] - f[2] * this.player.guardianDist
      ];
      this.guardianRig.render(this.renderer, gPos, this.player.visualYaw, dt);
      if (this.player.guardianDist < 6.0) {
        this.renderer.addPointLight([gPos[0], 2.2, gPos[2]], [1.1, 0.18, 0.12]);
      }
    }

    this.renderer.endFrame();
  }
}

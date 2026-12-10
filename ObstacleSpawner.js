import { BIOMES, DIFFICULTY_STAGES } from "../data/catalog.js";
import { mat4 } from "../math.js";
import { DIR_YAW } from "./WorldTrack.js";

// Obstacle action requirements:
// "jump" -> must jump over (low barrier)
// "slide" -> must slide under (overhead hanging / low ceiling / sliding gate)
// "lane" -> full height solid block on specific lanes (must switch to open lane)
// "moving" -> patrols horizontally across lanes
// "falling" -> telegraphed falling rock/icicle landing into a specific lane

export class ObstacleSpawner {
  constructor() {
    this.obstacles = [];
    this.coins = [];
    this.powerups = [];
    this.populatedSegIds = new Set();
    this.mTmp = mat4.create();
    this.lastPatternWasJump = false;
  }

  reset() {
    this.obstacles.length = 0;
    this.coins.length = 0;
    this.powerups.length = 0;
    this.populatedSegIds.clear();
    this.lastPatternWasJump = false;
  }

  getDifficultyStage(dist, mode) {
    let stage = DIFFICULTY_STAGES[0];
    const effDist = mode === "survival" ? dist + 1200 : dist;
    for (const st of DIFFICULTY_STAGES) {
      if (effDist >= st.minDist) stage = st;
    }
    return stage;
  }

  populateTrack(track, currentSpeed, mode) {
    // Cleanup items belonging to pruned segments
    const activeIds = new Set(track.segments.map((s) => s.id));
    this.obstacles = this.obstacles.filter((o) => activeIds.has(o.segId));
    this.coins = this.coins.filter((c) => activeIds.has(c.segId));
    this.powerups = this.powerups.filter((p) => activeIds.has(p.segId));

    for (const seg of track.segments) {
      if (this.populatedSegIds.has(seg.id)) continue;
      this.populatedSegIds.add(seg.id);

      // Keep starting segment & turn corners clean of blocking traps
      if (seg.kind === "start_temple") {
        // Put welcoming introductory gold coin line
        this.spawnCoinLine(seg, 9, 17, 0, "gold", 0);
        continue;
      }
      if (seg.kind === "turn") {
        // Guide player toward center of corner with a bright silver/gold lead
        this.spawnCoinLine(seg, 1.5, 4.5, 0, "gold", 0);
        continue;
      }
      if (seg.kind === "gap") {
        // Put jump arc of coins over the gap so player naturally jumps!
        this.spawnCoinArc(seg, seg.gapStart - 0.8, seg.gapEnd + 0.8, 0, 2.3);
        continue;
      }

      const stage = this.getDifficultyStage(seg.distAtStart, mode);
      const biome = BIOMES[seg.biomeIdx] || BIOMES[0];

      // Keep obstacles well-spaced and simple in early stages
      const minSpacing = Math.max(15.0, currentSpeed * 1.15);
      const startS = 5.0;
      const endS = seg.length - 4.0;

      if (seg.kind === "narrow") {
        // Narrow bridge stays center-lane only, spawn center coin line + optional single jump log
        if (Math.random() < 0.4) {
          this.obstacles.push({
            segId: seg.id, seg, s: seg.length * 0.5, lane: 0,
            kind: "wooden_barrier", action: "jump", width: 2.1, height: 0.95, depth: 0.8,
            phase: 0, destroyed: false
          });
          this.spawnCoinArc(seg, seg.length * 0.5 - 2.4, seg.length * 0.5 + 2.4, 0, 2.2);
        } else {
          this.spawnCoinLine(seg, 3, seg.length - 3, 0, "silver", 0);
        }
        continue;
      }

      // Place 1 obstacle wave per segment in Beginner/Normal, 2 only at higher speeds
      const positions = [startS + 3.5];
      if (seg.distAtStart > 600 && endS - positions[0] >= minSpacing) {
        positions.push(positions[0] + minSpacing);
      }

      for (const sPos of positions) {
        const simplePool = ["stone_wall", "wooden_barrier", "broken_pillar", "hanging_vine"];
        const type = seg.distAtStart < 350
          ? simplePool[Math.floor(Math.random() * simplePool.length)]
          : biome.obstacles[Math.floor(Math.random() * biome.obstacles.length)];
        this.spawnFairObstaclePattern(seg, sPos, type, stage, biome);
      }

      // Spawn Power-up or Rare Artifact / Time Orb occasionally
      if (Math.random() < (mode === "exploration" ? 0.42 : 0.24)) {
        const lane = Math.floor(Math.random() * 3) - 1;
        const pKinds = mode === "time"
          ? ["magnet", "shield", "speed", "timeOrb", "doubleCoins"]
          : ["magnet", "shield", "speed", "multiplier", "doubleCoins"];
        const kind = mode === "exploration" && Math.random() < 0.45
          ? "artifact"
          : pKinds[Math.floor(Math.random() * pKinds.length)];
        this.powerups.push({
          segId: seg.id, seg, s: seg.length * 0.5, lane, kind, collected: false
        });
      }
    }
  }

  spawnFairObstaclePattern(seg, sPos, type, stage, biome) {
    // Guarantee at least 1 clear escape action/lane!
    const pickLane = () => Math.floor(Math.random() * 3) - 1;

    if (type === "wooden_barrier" || type === "tree_root" || type === "fallen_log" || type === "fire_barrier" || type === "ice_barrier") {
      // Low barrier across 1, 2, or 3 lanes (if 3 lanes, guaranteed jumpable!)
      const spanAll = Math.random() < 0.45 + stage.multiHazardChance * 0.3;
      if (spanAll) {
        this.obstacles.push({
          segId: seg.id, seg, s: sPos, lane: 0, kind: type, action: "jump",
          width: 6.2, height: 0.98, depth: 0.85, phase: 0, destroyed: false
        });
        this.spawnCoinArc(seg, sPos - 2.3, sPos + 2.3, 0, 2.25);
      } else {
        const lane = pickLane();
        this.obstacles.push({
          segId: seg.id, seg, s: sPos, lane, kind: type, action: "jump",
          width: 1.9, height: 0.98, depth: 0.85, phase: 0, destroyed: false
        });
        const openLane = lane === 0 ? 1 : 0;
        this.spawnCoinLine(seg, sPos - 2.2, sPos + 2.2, openLane, "bronze", 0);
      }
      return;
    }

    if (type === "hanging_vine" || type === "hanging_branch" || type === "low_ceiling" || type === "sliding_gate") {
      // Overhead barrier across all 3 lanes -> guaranteed slideable!
      this.obstacles.push({
        segId: seg.id, seg, s: sPos, lane: 0, kind: type, action: "slide",
        width: 6.4, height: 1.75, bottomY: 1.05, depth: 1.0, phase: Math.random() * 6, destroyed: false
      });
      this.spawnCoinLine(seg, sPos - 2.5, sPos + 2.5, pickLane(), "silver", 0.38);
      return;
    }

    if (type === "moving_block" || type === "rotating_barrier") {
      this.obstacles.push({
        segId: seg.id, seg, s: sPos, lane: 0, kind: type, action: "moving",
        width: 1.75, height: 1.8, depth: 1.1, phase: Math.random() * Math.PI * 2, destroyed: false
      });
      return;
    }

    if (type === "falling_rock" || type === "falling_icicle") {
      const lane = pickLane();
      this.obstacles.push({
        segId: seg.id, seg, s: sPos, lane, kind: type, action: "falling",
        width: 1.7, height: 1.7, depth: 1.4, phase: 0, destroyed: false
      });
      const safeLane = lane === 0 ? -1 : 0;
      this.spawnCoinLine(seg, sPos - 2, sPos + 2, safeLane, "gold", 0);
      return;
    }

    if (type === "water_hazard") {
      // Shallow hazard pool in 1 or 2 lanes; always leave at least 1 clean lane
      const openLane = pickLane();
      for (const l of [-1, 0, 1]) {
        if (l === openLane) continue;
        this.obstacles.push({
          segId: seg.id, seg, s: sPos, lane: l, kind: "water_hazard", action: "jump",
          width: 1.85, height: 0.45, depth: 3.2, phase: 0, destroyed: false
        });
      }
      this.spawnCoinLine(seg, sPos - 2.5, sPos + 2.5, openLane, "gold", 0);
      return;
    }

    // Solid tall obstacles ("stone_wall", "broken_pillar", "narrow_passage"): ALWAYS leave at least 1 open lane!
    const openLane = pickLane();
    const blockCount = Math.random() < stage.multiHazardChance ? 2 : 1;
    let placed = 0;
    for (const l of [-1, 0, 1]) {
      if (l === openLane) continue;
      if (placed >= blockCount) break;
      this.obstacles.push({
        segId: seg.id, seg, s: sPos, lane: l, kind: type, action: "lane",
        width: 1.8, height: 2.35, depth: 1.25, phase: 0, destroyed: false
      });
      placed++;
    }
    this.spawnCoinLine(seg, sPos - 2.4, sPos + 2.4, openLane, biome.id === "temple" ? "gold" : "silver", 0);
  }

  spawnCoinLine(seg, sStart, sEnd, lane, tier = "gold", yOff = 0) {
    const count = Math.max(2, Math.floor((sEnd - sStart) / 1.55));
    for (let i = 0; i <= count; i++) {
      const s = sStart + (i / count) * (sEnd - sStart);
      if (s <= 0.5 || s >= seg.length - 0.5) continue;
      this.coins.push({
        segId: seg.id, seg, s, lane, yOff: 0.65 + yOff,
        tier: i === Math.floor(count / 2) && Math.random() < 0.14 ? "diamond" : tier,
        collected: false, magnetPos: null
      });
    }
  }

  spawnCoinArc(seg, sStart, sEnd, lane, peakHeight = 2.2) {
    const count = 6;
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const s = sStart + t * (sEnd - sStart);
      if (s <= 0.5 || s >= seg.length - 0.5) continue;
      const y = 0.65 + Math.sin(t * Math.PI) * peakHeight;
      this.coins.push({
        segId: seg.id, seg, s, lane, yOff: y,
        tier: i === 3 && Math.random() < 0.25 ? "diamond" : "gold",
        collected: false, magnetPos: null
      });
    }
  }

  update(dt, playerWorldPos, playerRadius, magnetActive) {
    for (const obs of this.obstacles) {
      if (obs.destroyed) continue;
      if (obs.action === "moving") {
        obs.phase += dt * 2.2;
        obs.lane = Math.sin(obs.phase) * 1.05;
      } else if (obs.action === "falling") {
        const wPos = obs.seg.startPos ? this.getObsWorldPos(obs) : [0, 0, 0];
        const dist = Math.hypot(wPos[0] - playerWorldPos[0], wPos[2] - playerWorldPos[2]);
        obs.fallProgress = dist < 24 ? Math.min(1, (24 - dist) / 16) : 0;
      }
    }

    // Pull coins smoothly when Magnet is active
    for (const c of this.coins) {
      if (c.collected) continue;
      const wp = c.magnetPos || this.getCoinWorldPos(c);
      if (magnetActive) {
        const dx = playerWorldPos[0] - wp[0];
        const dy = (playerWorldPos[1] + 0.9) - wp[1];
        const dz = playerWorldPos[2] - wp[2];
        const dist = Math.hypot(dx, dy, dz);
        if (dist < 13.5) {
          const pull = Math.min(1, dt * 16);
          c.magnetPos = [wp[0] + dx * pull, wp[1] + dy * pull, wp[2] + dz * pull];
        }
      }
    }
  }

  getObsWorldPos(obs) {
    const seg = obs.seg;
    const f = seg ? [0, 0, 0] : [0, 0, 1];
    // Compute via WorldTrack style basis
    const yaw = DIR_YAW[seg.dirIdx];
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const rx = -fz, rz = fx;
    const lx = obs.lane * 2.0;
    return [seg.startPos[0] + fx * obs.s + rx * lx, seg.startPos[1], seg.startPos[2] + fz * obs.s + rz * lx];
  }

  getCoinWorldPos(c) {
    if (c.magnetPos) return c.magnetPos;
    const seg = c.seg;
    const yaw = DIR_YAW[seg.dirIdx];
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const rx = -fz, rz = fx;
    const lx = c.lane * 2.0;
    return [seg.startPos[0] + fx * c.s + rx * lx, seg.startPos[1] + c.yOff, seg.startPos[2] + fz * c.s + rz * lx];
  }

  render(renderer, time) {
    const m = this.mTmp;

    // Render Obstacles
    for (const obs of this.obstacles) {
      if (obs.destroyed) continue;
      const seg = obs.seg;
      const yaw = DIR_YAW[seg.dirIdx];
      const base = this.getObsWorldPos(obs);

      if (obs.action === "slide") {
        // Support side posts + overhead beam / swinging blade / gate
        const dropOffset = obs.kind === "sliding_gate" ? Math.sin(time * 2.6 + obs.phase) * 0.28 : 0;
        const beamY = obs.bottomY + obs.height * 0.5 + dropOffset;
        const tex = obs.kind === "hanging_branch" || obs.kind === "hanging_vine" ? "jungleBark" : "obsidianWall";
        const col = obs.kind === "hanging_vine" ? [0.25, 0.55, 0.25, 1] : [0.8, 0.72, 0.65, 1];
        renderer.drawMesh("box", mat4.composeTRS(m, [base[0], beamY, base[2]], [0, yaw, 0], [obs.width, obs.height, obs.depth]), {
          tex, color: col, roughness: 0.78
        });
      } else if (obs.action === "falling") {
        const yFall = (1 - (obs.fallProgress || 0)) * 7.5 + obs.height * 0.5;
        // Ground warning circle beneath falling boulder/icicle
        renderer.drawMesh("coin", mat4.composeTRS(m, [base[0], 0.05, base[2]], [0, 0, 0], [1.9, 0.1, 1.9]), {
          tex: "white", color: [1, 0.25, 0.15, 0.75], emissive: [1.0, 0.2, 0.05], transparent: true, castShadow: false
        });
        const mesh = obs.kind === "falling_icicle" ? "cone" : "sphere";
        const rot = obs.kind === "falling_icicle" ? [Math.PI, 0, 0] : [time * 3, time * 2, 0];
        const col = obs.kind === "falling_icicle" ? [0.7, 0.92, 1, 1] : [0.45, 0.28, 0.22, 1];
        renderer.drawMesh(mesh, mat4.composeTRS(m, [base[0], yFall, base[2]], rot, [obs.width, obs.height, obs.depth]), {
          tex: obs.kind === "falling_icicle" ? "frozenIce" : "basaltWall", color: col, roughness: 0.45
        });
      } else if (obs.kind === "fire_barrier") {
        renderer.drawMesh("box", mat4.composeTRS(m, [base[0], 0.3, base[2]], [0, yaw, 0], [obs.width, 0.55, obs.depth]), {
          tex: "volcanicRock", color: [1, 0.55, 0.2, 1], emissive: [1.1, 0.35, 0.05]
        });
        for (let k = -2; k <= 2; k++) {
          const fH = 0.7 + Math.sin(time * 14 + k * 2) * 0.22;
          renderer.drawMesh("cone", mat4.composeTRS(m, [base[0] + k * (obs.width * 0.16), 0.75, base[2]], [0, time * 4, 0], [0.45, fH, 0.45]), {
            tex: "white", color: [1, 0.65, 0.15, 1], emissive: [1.4, 0.5, 0.08]
          });
        }
      } else if (obs.kind === "rotating_barrier") {
        renderer.drawMesh("pillar", mat4.composeTRS(m, [base[0], 1.1, base[2]], [0, yaw, 0], [0.5, 2.2, 0.5]), {
          tex: "obsidianWall", color: [0.5, 0.45, 0.65, 1], metallic: 0.6, roughness: 0.3
        });
        renderer.drawMesh("box", mat4.composeTRS(m, [base[0], 1.1, base[2]], [0, time * 3.8, 0], [obs.width * 1.4, 0.32, 0.32]), {
          tex: "white", color: [0.95, 0.25, 0.35, 1], emissive: [0.85, 0.1, 0.2], metallic: 0.8
        });
      } else if (obs.kind === "water_hazard") {
        renderer.drawMesh("box", mat4.composeTRS(m, [base[0], 0.12, base[2]], [0, yaw, 0], [obs.width, 0.25, obs.depth]), {
          tex: "jungleMud", color: [0.24, 0.45, 0.48, 1], roughness: 0.15
        });
      } else {
        const tex = obs.kind.includes("wood") || obs.kind.includes("tree") || obs.kind.includes("log")
          ? "woodPlank"
          : obs.kind.includes("ice")
            ? "frozenIce"
            : "templeWall";
        const col = obs.kind.includes("ice") ? [0.75, 0.93, 1, 1] : [0.92, 0.88, 0.82, 1];
        renderer.drawMesh("box", mat4.composeTRS(m, [base[0], obs.height * 0.5, base[2]], [0, yaw, 0], [obs.width, obs.height, obs.depth]), {
          tex, color: col, roughness: obs.kind.includes("ice") ? 0.15 : 0.82
        });
      }
    }

    // Render Coins & Diamonds
    const spin = time * 3.4;
    for (const c of this.coins) {
      if (c.collected) continue;
      const wp = this.getCoinWorldPos(c);
      if (c.tier === "diamond") {
        renderer.drawMesh("diamond", mat4.composeTRS(m, [wp[0], wp[1] + Math.sin(spin + c.s) * 0.1, wp[2]], [0, spin, 0], [0.65, 0.85, 0.65]), {
          tex: "white", color: [0.35, 0.9, 1.0, 1], metallic: 0.35, roughness: 0.12, emissive: [0.18, 0.55, 0.85]
        });
      } else {
        const colorMap = {
          bronze: [0.82, 0.48, 0.24, 1],
          silver: [0.86, 0.9, 0.96, 1],
          gold: [1.0, 0.82, 0.22, 1]
        };
        const emMap = {
          bronze: [0.15, 0.06, 0.01],
          silver: [0.18, 0.2, 0.24],
          gold: [0.35, 0.24, 0.02]
        };
        renderer.drawMesh("coin", mat4.composeTRS(m, [wp[0], wp[1] + Math.sin(spin + c.s) * 0.06, wp[2]], [Math.PI / 2, spin, 0], [0.58, 0.58, 0.58]), {
          tex: "white", color: colorMap[c.tier] || colorMap.gold, metallic: 0.85, roughness: 0.2, emissive: emMap[c.tier] || emMap.gold
        });
      }
    }

    // Render Power-Ups & Artifacts
    for (const p of this.powerups) {
      if (p.collected) continue;
      const seg = p.seg;
      const yaw = DIR_YAW[seg.dirIdx];
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      const rx = -fz, rz = fx;
      const wp = [seg.startPos[0] + fx * p.s + rx * (p.lane * 2), 1.05 + Math.sin(time * 3 + p.s) * 0.15, seg.startPos[2] + fz * p.s + rz * (p.lane * 2)];
      const pCols = {
        magnet: [1.0, 0.25, 0.45],
        shield: [0.25, 0.92, 0.65],
        speed: [0.25, 0.82, 1.0],
        multiplier: [0.95, 0.68, 0.2],
        doubleCoins: [1.0, 0.88, 0.25],
        timeOrb: [0.3, 0.95, 1.0],
        artifact: [0.85, 0.35, 1.0]
      };
      const c = pCols[p.kind] || [1, 1, 1];
      renderer.drawMesh("diamond", mat4.composeTRS(m, wp, [0.3, time * 2.5, 0.2], [0.95, 1.1, 0.95]), {
        tex: "white", color: [...c, 1], metallic: 0.5, roughness: 0.15, emissive: [c[0] * 0.85, c[1] * 0.85, c[2] * 0.85]
      });
    }
  }
}

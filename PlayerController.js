import { BIOMES, CHARACTERS, DIFFICULTY_STAGES } from "../data/catalog.js";
import { clamp, lerp, mat4 } from "../math.js";
import { DIR_FORWARD, DIR_RIGHT, DIR_YAW } from "./WorldTrack.js";

export class PlayerController {
  constructor() {
    this.reset("alex", "classic");
  }

  reset(charId, mode) {
    this.charId = charId;
    this.mode = mode;
    this.segIndex = 0;
    this.s = 3.0;
    this.lane = 0;
    this.targetLane = 0;
    this.y = 0;
    this.vy = 0;
    this.grounded = true;
    this.fallingIntoPit = false;

    this.speed = mode === "survival" ? 18.5 : 11.5;
    this.distance = 0;
    this.visualYaw = 0;
    this.bankRoll = 0;

    this.slideTimer = 0;
    this.stumbleTimer = 0;
    this.invulnTimer = 0;
    this.phaseTimer = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.queuedTurn = 0;
    this.turnGraceTimer = 0;

    this.guardianDist = 9.0; // >6 safe, <=3 close warning
    this.abilityCharge = 0; // 0..100
    this.abilityActiveTimer = 0;
    this.stepAccum = 0;

    this.worldPos = [0, 0, -3];
    this.worldMatrix = mat4.create();

    // Run stats
    this.jumps = 0;
    this.slides = 0;
  }

  moveLeft() {
    const seg = this._currentSeg;
    if (seg && seg.kind === "turn") {
      this.queuedTurn = -1;
      this.turnGraceTimer = 0.6;
      return "turn_queued";
    }
    // Also queue turn if near end of segment before a turn
    if (this._nextSeg && this._nextSeg.kind === "turn" && seg && seg.length - this.s < 4.0) {
      this.queuedTurn = -1;
      this.turnGraceTimer = 0.7;
    }
    if (this.targetLane > -1) {
      this.targetLane -= 1;
      return "lane";
    }
    return null;
  }

  moveRight() {
    const seg = this._currentSeg;
    if (seg && seg.kind === "turn") {
      this.queuedTurn = 1;
      this.turnGraceTimer = 0.6;
      return "turn_queued";
    }
    if (this._nextSeg && this._nextSeg.kind === "turn" && seg && seg.length - this.s < 4.0) {
      this.queuedTurn = 1;
      this.turnGraceTimer = 0.7;
    }
    if (this.targetLane < 1) {
      this.targetLane += 1;
      return "lane";
    }
    return null;
  }

  jump() {
    if (this.fallingIntoPit) return false;
    this.jumpBufferTimer = 0.16;
    return this.tryExecuteJump();
  }

  tryExecuteJump() {
    if (this.jumpBufferTimer <= 0) return false;
    if (this.grounded || this.coyoteTimer > 0) {
      const charDef = CHARACTERS.find((c) => c.id === this.charId);
      const isVine = charDef?.abilityId === "vine_stride" && this.abilityActiveTimer > 0;
      this.vy = isVine ? 15.8 : 13.8;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.slideTimer = 0;
      this.jumps += 1;
      return true;
    }
    return false;
  }

  slide() {
    if (this.fallingIntoPit) return false;
    if (!this.grounded) {
      // Fast-fall straight into slide
      this.vy = Math.min(this.vy, -22.5);
    }
    this.slideTimer = 0.74;
    this.slides += 1;
    return true;
  }

  update(dt, track, powerupState, audio, renderer) {
    const seg = track.segments[this.segIndex];
    const nextSeg = track.segments[this.segIndex + 1];
    this._currentSeg = seg;
    this._nextSeg = nextSeg;
    if (!seg) return null;

    const biome = BIOMES[seg.biomeIdx] || BIOMES[0];

    // Smooth target speed by difficulty stage + powerups
    let stage = DIFFICULTY_STAGES[0];
    const effDist = this.mode === "survival" ? this.distance + 1200 : this.distance;
    for (const st of DIFFICULTY_STAGES) {
      if (effDist >= st.minDist) stage = st;
    }
    let targetSpeed = clamp(stage.baseSpeed + (this.distance % 400) * 0.012, stage.baseSpeed, stage.maxSpeed);
    if (powerupState.speed > 0) targetSpeed = Math.max(targetSpeed + 10.5, 34);
    if (this.stumbleTimer > 0) targetSpeed *= 0.65;

    this.speed = lerp(this.speed, targetSpeed, Math.min(1, dt * 2.5));

    // Timers
    if (this.slideTimer > 0) this.slideTimer = Math.max(0, this.slideTimer - dt);
    if (this.stumbleTimer > 0) this.stumbleTimer = Math.max(0, this.stumbleTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.phaseTimer > 0) this.phaseTimer = Math.max(0, this.phaseTimer - dt);
    if (this.abilityActiveTimer > 0) this.abilityActiveTimer = Math.max(0, this.abilityActiveTimer - dt);
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    if (this.turnGraceTimer > 0) {
      this.turnGraceTimer -= dt;
      if (this.turnGraceTimer <= 0) this.queuedTurn = 0;
    }

    // Guardian recovery / closing
    if (this.stumbleTimer > 0) {
      this.guardianDist = lerp(this.guardianDist, 2.5, dt * 4);
    } else {
      this.guardianDist = lerp(this.guardianDist, 9.5, dt * 0.45);
    }

    // Advance forward along current segment
    const deltaS = this.speed * dt;
    this.s += deltaS;
    if (!this.fallingIntoPit) {
      this.distance += deltaS;
      this.abilityCharge = Math.min(100, this.abilityCharge + deltaS * 0.85);
    }

    // Handle Turn Intersection (seamless zero-snap coordinate handoff)
    if (seg.kind === "turn" && !seg.turnResolved && !this.fallingIntoPit) {
      const autoProtect = powerupState.speed > 0 || this.invulnTimer > 0 || this.phaseTimer > 0;
      if (this.queuedTurn === seg.turnDir || autoProtect) {
        this.targetLane = 0;
      }
      const canTurnHere = this.s >= 3.45 && this.s <= 6.2;
      if (canTurnHere && (this.queuedTurn === seg.turnDir || autoProtect)) {
        seg.turnResolved = true;
        this.queuedTurn = 0;
        const oldS = this.s;
        const oldLane = this.lane;
        this.segIndex += 1;
        this.s = -3.5 + (oldLane * 2.0) * seg.turnDir;
        this.lane = clamp(-seg.turnDir * ((oldS - 3.5) / 2.0), -1, 1);
        this.targetLane = 0;
        audio.playLaneSwitch();
        return { event: "turned", dir: seg.turnDir };
      } else if (this.s > 6.55) {
        // Missed turn or turned wrong way -> fall / wall crash!
        if (powerupState.shield > 0) {
          powerupState.shield = 0;
          this.invulnTimer = 1.6;
          seg.turnResolved = true;
          this.segIndex += 1;
          this.s = -3.0;
          this.targetLane = 0;
          this.lane = 0;
          return { event: "shield_saved" };
        }
        return { event: "crash", reason: "Missed Turn at Intersection" };
      }
    }

    // Advance onto next straight segment cleanly
    while (this.segIndex < track.segments.length - 1 && this.s >= track.segments[this.segIndex].length) {
      this.s -= track.segments[this.segIndex].length;
      this.segIndex += 1;
    }

    const activeSeg = track.segments[this.segIndex];
    if (!activeSeg) return null;

    // Collapsing platform drop trigger
    if (activeSeg.kind === "collapsing" && this.s > 1.8) {
      activeSeg.collapseTriggered = true;
      activeSeg.collapseDrop += dt * 3.8;
    }

    // Funnel lane safely onto narrow bridge entry
    if (activeSeg.kind === "narrow" && this.s < 2.2) {
      this.targetLane = 0;
    }

    // Smooth lane lateral movement (with ice drift in Frozen Kingdom)
    const laneSpeed = biome.slippery > 0.4 ? 7.5 : 13.5;
    const prevLane = this.lane;
    this.lane = lerp(this.lane, this.targetLane, Math.min(1, dt * laneSpeed));
    this.bankRoll = lerp(this.bankRoll, (this.lane - this.targetLane) * 0.28, Math.min(1, dt * 12));

    // Check ground presence (gaps, narrow edges, collapsing drop)
    let groundY = 0;
    let overPit = false;
    if (activeSeg.kind === "gap" && this.s > activeSeg.gapStart + 0.3 && this.s < activeSeg.gapEnd - 0.3) {
      overPit = true;
    } else if (activeSeg.kind === "narrow" && Math.abs(this.lane) > 0.95) {
      overPit = true;
    } else if (activeSeg.kind === "collapsing") {
      groundY = -activeSeg.collapseDrop;
      if (groundY < -2.2) overPit = true;
    }

    // Vertical physics
    const charDef = CHARACTERS.find((c) => c.id === this.charId);
    const isVine = charDef?.abilityId === "vine_stride" && this.abilityActiveTimer > 0;
    const grav = isVine ? -27.5 : -36.0;

    if (this.grounded) {
      if (overPit) {
        this.grounded = false;
        this.coyoteTimer = 0.11;
      } else {
        this.y = groundY;
        this.vy = 0;
        this.coyoteTimer = 0.1;
      }
    } else {
      if (this.coyoteTimer > 0) this.coyoteTimer -= dt;
      this.vy += grav * dt;
      this.y += this.vy * dt;
      if (!overPit && this.y <= groundY && this.vy <= 0) {
        this.y = groundY;
        this.vy = 0;
        this.grounded = true;
        this.tryExecuteJump();
        // Landing dust puff
        for (let k = 0; k < 4; k++) {
          renderer.spawnParticle(
            [this.worldPos[0] + (Math.random() - 0.5) * 0.5, this.y + 0.1, this.worldPos[2] + (Math.random() - 0.5) * 0.5],
            [(Math.random() - 0.5) * 2.5, 0.8 + Math.random(), (Math.random() - 0.5) * 2.5],
            [0.82, 0.75, 0.65, 0.55], 0.25, 0.38
          );
        }
      }
    }

    if (this.y < -4.2) {
      if (powerupState.shield > 0) {
        powerupState.shield = 0;
        this.invulnTimer = 1.6;
        this.y = 1.2;
        this.vy = 9.0;
        this.lane = 0;
        this.targetLane = 0;
        return { event: "shield_saved" };
      }
      this.fallingIntoPit = true;
      return { event: "crash", reason: "Fell into the Chasm" };
    }

    // Footstep sound & dust kicks
    if (this.grounded && this.slideTimer <= 0) {
      this.stepAccum += deltaS;
      if (this.stepAccum >= 1.95) {
        this.stepAccum = 0;
        audio.playFootstep(biome.slippery > 0.4);
        renderer.spawnParticle(
          [this.worldPos[0], this.y + 0.08, this.worldPos[2]],
          [(Math.random() - 0.5) * 1.2, 0.7, (Math.random() - 0.5) * 1.2],
          biome.id === "frozen" ? [0.88, 0.96, 1.0, 0.6] : [0.72, 0.65, 0.55, 0.45], 0.22, 0.35
        );
      }
    }

    // Compute world coordinates & smooth yaw
    const f = DIR_FORWARD[activeSeg.dirIdx];
    const r = DIR_RIGHT[activeSeg.dirIdx];
    const lx = this.lane * 2.0;
    this.worldPos = [
      activeSeg.startPos[0] + f[0] * this.s + r[0] * lx,
      activeSeg.startPos[1] + this.y,
      activeSeg.startPos[2] + f[2] * this.s + r[2] * lx
    ];

    const targetYaw = DIR_YAW[activeSeg.dirIdx];
    let yawDiff = targetYaw - this.visualYaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    this.visualYaw += yawDiff * Math.min(1, dt * 14);

    mat4.composeTRS(this.worldMatrix, this.worldPos, [0, this.visualYaw, 0], [1, 1, 1]);
    return { event: "ok", biomeIdx: activeSeg.biomeIdx, biome, stage, deltaS };
  }

  getAnimState(powerupState) {
    if (this.stumbleTimer > 0) return "stumble";
    if (this.slideTimer > 0) return "slide";
    if (!this.grounded) return this.vy > -1 ? "jump" : "fall";
    if (powerupState.speed > 0 || this.speed > 24) return "sprint";
    return "run";
  }

  getHitbox() {
    const height = this.slideTimer > 0 ? 0.85 : 1.72;
    return {
      x: this.worldPos[0],
      yMin: this.y,
      yMax: this.y + height,
      z: this.worldPos[2],
      radius: 0.36
    };
  }
}

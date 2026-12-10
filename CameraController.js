import { clamp, lerp } from "../math.js";

export class CameraController {
  constructor() {
    this.pos = [0, 3.6, -9];
    this.target = [0, 1.4, 5];
    this.yaw = 0;
    this.fov = 60;
    this.shake = 0;
  }

  reset(playerPos, playerYaw = 0) {
    this.yaw = playerYaw;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    this.pos = [playerPos[0] - fx * 6.5, playerPos[1] + 3.4, playerPos[2] - fz * 6.5];
    this.target = [playerPos[0] + fx * 6.0, playerPos[1] + 1.35, playerPos[2] + fz * 6.0];
    this.fov = 60;
    this.shake = 0;
  }

  addShake(amount) {
    this.shake = Math.min(1.0, this.shake + amount);
  }

  updateFollow(dt, playerPos, targetYaw, speed, isSliding, isJumping, introProgress = 1) {
    // Smoothly swing camera yaw around 90° turns
    let diff = targetYaw - this.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.yaw += diff * Math.min(1, dt * 8.5);

    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const rx = -fz, rz = fx;

    // Cinematic opening relic sweep during first 1.8s of run
    let camDist = 6.2;
    let camHeight = isSliding ? 2.55 : isJumping ? 3.65 : 3.25;
    let sideOffset = 0;
    if (introProgress < 1) {
      const k = 1 - introProgress;
      sideOffset = Math.sin(k * Math.PI) * 3.2;
      camDist = lerp(6.2, 4.8, k);
      camHeight = lerp(camHeight, 2.4, k);
    }

    const desiredPos = [
      playerPos[0] - fx * camDist + rx * sideOffset,
      Math.max(1.2, playerPos[1] * 0.55 + camHeight),
      playerPos[2] - fz * camDist + rz * sideOffset
    ];
    const desiredTarget = [
      playerPos[0] + fx * 6.5,
      Math.max(0.8, playerPos[1] * 0.45 + 1.3),
      playerPos[2] + fz * 6.5
    ];

    const posRate = Math.min(1, dt * 12);
    for (let i = 0; i < 3; i++) {
      this.pos[i] = lerp(this.pos[i], desiredPos[i], posRate);
      this.target[i] = lerp(this.target[i], desiredTarget[i], posRate);
    }

    // Dynamic FOV widening with speed
    const targetFov = clamp(58 + (speed - 14) * 0.75, 58, 76);
    this.fov = lerp(this.fov, targetFov, Math.min(1, dt * 4));

    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 2.8);
      const sAmt = this.shake * this.shake * 0.38;
      this.pos[0] += (Math.random() - 0.5) * sAmt;
      this.pos[1] += (Math.random() - 0.5) * sAmt;
      this.target[0] += (Math.random() - 0.5) * sAmt * 0.5;
    }
  }
}

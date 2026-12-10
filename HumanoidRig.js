import { CUSTOMIZATION_OPTIONS } from "../data/catalog.js";
import { hexToRgb, lerp, mat4 } from "../math.js";

function findOpt(cat, id) {
  return CUSTOMIZATION_OPTIONS[cat].find((o) => o.id === id) || CUSTOMIZATION_OPTIONS[cat][0];
}

export class HumanoidRig {
  constructor() {
    this.animState = "idle";
    this.prevState = "idle";
    this.phase = 0;
    this.blend = 1;
    // Joint state angles (radians)
    this.j = {
      pelvisY: 0.94,
      pelvisPitch: 0,
      pelvisRoll: 0,
      pelvisYaw: 0,
      torsoPitch: 0,
      torsoYaw: 0,
      headPitch: 0,
      headYaw: 0,
      armLPitch: 0, armLRoll: 0.12, forearmL: -0.25,
      armRPitch: 0, armRRoll: -0.12, forearmR: -0.25,
      thighLPitch: 0, kneeL: 0.08,
      thighRPitch: 0, kneeR: 0.08
    };
    this.mTmp = mat4.create();
    this.mRoot = mat4.create();
    this.mPelvis = mat4.create();
    this.mTorso = mat4.create();
    this.mHead = mat4.create();
    this.mArmL = mat4.create();
    this.mForeL = mat4.create();
    this.mArmR = mat4.create();
    this.mForeR = mat4.create();
    this.mThighL = mat4.create();
    this.mCalfL = mat4.create();
    this.mThighR = mat4.create();
    this.mCalfR = mat4.create();
  }

  setState(next) {
    if (this.animState !== next) {
      this.prevState = this.animState;
      this.animState = next;
      this.blend = 0;
    }
  }

  update(dt, speedRatio = 1.0) {
    const cadence = this.animState === "sprint" ? 13.5 : this.animState === "run" ? 10.5 * (0.85 + speedRatio * 0.3) : 2.2;
    this.phase += dt * cadence;
    this.blend = Math.min(1, this.blend + dt * 10);

    const p = this.phase;
    const s = Math.sin(p);
    const c = Math.cos(p);
    const t = {};

    if (this.animState === "idle") {
      t.pelvisY = 0.93 + Math.sin(p * 1.2) * 0.012;
      t.pelvisPitch = 0.02;
      t.pelvisRoll = Math.sin(p * 0.6) * 0.02;
      t.pelvisYaw = Math.sin(p * 0.5) * 0.05;
      t.torsoPitch = 0.03;
      t.torsoYaw = -t.pelvisYaw * 0.5;
      t.headPitch = Math.sin(p * 0.8) * 0.04;
      t.headYaw = Math.sin(p * 0.45) * 0.14;
      t.armLPitch = Math.sin(p) * 0.07;
      t.armLRoll = 0.14;
      t.forearmL = -0.26;
      t.armRPitch = -Math.sin(p) * 0.07;
      t.armRRoll = -0.14;
      t.forearmR = -0.26;
      t.thighLPitch = 0.03;
      t.kneeL = 0.07;
      t.thighRPitch = -0.03;
      t.kneeR = 0.07;
    } else if (this.animState === "run" || this.animState === "sprint") {
      const sp = this.animState === "sprint" ? 1.22 : 1.0;
      t.pelvisY = 0.9 + Math.abs(c) * 0.075;
      t.pelvisPitch = 0.14 * sp;
      t.pelvisRoll = s * 0.05;
      t.pelvisYaw = s * 0.12;
      t.torsoPitch = 0.16 * sp;
      t.torsoYaw = -s * 0.18;
      t.headPitch = -0.1 * sp;
      t.headYaw = s * 0.04;
      t.armLPitch = s * 0.95 * sp;
      t.armLRoll = 0.18;
      t.forearmL = -1.15 - Math.max(0, s) * 0.45;
      t.armRPitch = -s * 0.95 * sp;
      t.armRRoll = -0.18;
      t.forearmR = -1.15 - Math.max(0, -s) * 0.45;
      t.thighLPitch = -s * 0.92 * sp;
      t.kneeL = 0.25 + Math.max(0, s) * 1.15;
      t.thighRPitch = s * 0.92 * sp;
      t.kneeR = 0.25 + Math.max(0, -s) * 1.15;
    } else if (this.animState === "jump" || this.animState === "fall") {
      const falling = this.animState === "fall";
      t.pelvisY = 0.96;
      t.pelvisPitch = falling ? 0.1 : -0.08;
      t.pelvisRoll = 0;
      t.pelvisYaw = 0.08;
      t.torsoPitch = falling ? 0.18 : 0.1;
      t.torsoYaw = -0.1;
      t.headPitch = falling ? 0.12 : -0.1;
      t.headYaw = 0;
      t.armLPitch = falling ? -1.1 : -0.85;
      t.armLRoll = 0.45;
      t.forearmL = -0.85;
      t.armRPitch = falling ? -0.9 : 0.55;
      t.armRRoll = -0.42;
      t.forearmR = -0.95;
      t.thighLPitch = -0.78;
      t.kneeL = 1.15;
      t.thighRPitch = 0.28;
      t.kneeR = 0.45;
    } else if (this.animState === "slide") {
      t.pelvisY = 0.36;
      t.pelvisPitch = -0.95;
      t.pelvisRoll = 0.12;
      t.pelvisYaw = 0.22;
      t.torsoPitch = -0.35;
      t.torsoYaw = -0.25;
      t.headPitch = 0.85;
      t.headYaw = 0.05;
      t.armLPitch = 0.45;
      t.armLRoll = 0.52;
      t.forearmL = -0.5;
      t.armRPitch = -0.55;
      t.armRRoll = -0.42;
      t.forearmR = -0.9;
      t.thighLPitch = -0.45; // Extended front leg
      t.kneeL = 0.18;
      t.thighRPitch = -0.95; // Tucked trail leg
      t.kneeR = 1.65;
    } else if (this.animState === "stumble") {
      t.pelvisY = 0.86;
      t.pelvisPitch = -0.22;
      t.pelvisRoll = Math.sin(p * 3) * 0.16;
      t.pelvisYaw = 0.15;
      t.torsoPitch = -0.24;
      t.torsoYaw = -0.2;
      t.headPitch = 0.25;
      t.headYaw = 0.15;
      t.armLPitch = -0.6;
      t.armLRoll = 0.65;
      t.forearmL = -0.6;
      t.armRPitch = -0.5;
      t.armRRoll = -0.65;
      t.forearmR = -0.6;
      t.thighLPitch = -0.35;
      t.kneeL = 0.7;
      t.thighRPitch = 0.35;
      t.kneeR = 0.6;
    } else {
      // victory / powerup
      t.pelvisY = 0.96;
      t.pelvisPitch = -0.05;
      t.pelvisRoll = 0;
      t.pelvisYaw = 0;
      t.torsoPitch = -0.08;
      t.torsoYaw = 0;
      t.headPitch = -0.18;
      t.headYaw = 0;
      t.armLPitch = -2.35;
      t.armLRoll = 0.4;
      t.forearmL = -0.35;
      t.armRPitch = -2.35;
      t.armRRoll = -0.4;
      t.forearmR = -0.35;
      t.thighLPitch = 0.08;
      t.kneeL = 0.1;
      t.thighRPitch = -0.08;
      t.kneeR = 0.1;
    }

    const rate = Math.min(1, dt * 18);
    for (const k of Object.keys(this.j)) {
      this.j[k] = lerp(this.j[k], t[k] ?? this.j[k], rate);
    }
  }

  render(renderer, charDef, customState, worldMatrix, bankRoll = 0, shieldActive = false, phaseAlpha = 1.0) {
    const props = charDef.proportions || { height: 1, shoulder: 1, waist: 1 };
    const skinOpt = findOpt("skin", customState.skin);
    const jacketOpt = findOpt("jacket", customState.jacket);
    const trouserOpt = findOpt("trouser", customState.trouser);
    const shoeOpt = findOpt("shoe", customState.shoe);
    const hairId = customState.hair || "swept";
    const accId = customState.acc || "satchel";

    const rawSkin = hexToRgb(charDef.skinColor);
    const skinCol = [Math.min(1, rawSkin[0] * 1.08 + 0.04), Math.min(1, rawSkin[1] * 1.06 + 0.03), Math.min(1, rawSkin[2] * 1.05 + 0.02)];
    const hairCol = hexToRgb(charDef.hairColor);
    const eyeCol = hexToRgb(charDef.eyeColor);
    const jacketCol = hexToRgb(jacketOpt.color);
    const accentCol = hexToRgb(skinOpt.accent);
    const secCol = hexToRgb(skinOpt.secondary);
    const trouserCol = hexToRgb(trouserOpt.color);
    const shoeCol = hexToRgb(shoeOpt.color);

    const drawPart = (parentMat, pos, rot, scale, mesh, tex, color, rough = 0.55, metal = 0.05, emissive = [0, 0, 0], subsurface = 0.0) => {
      mat4.composeTRS(this.mTmp, pos, rot, scale);
      mat4.multiply(this.mTmp, parentMat, this.mTmp);
      renderer.drawMesh(mesh, this.mTmp, {
        tex,
        color: [...color, phaseAlpha],
        roughness: rough,
        metallic: metal,
        emissive,
        subsurface,
        normalStrength: 0.0,
        animeShade: false,
        outline: false
      });
    };

    const j = this.j;
    // Root scale by character height
    mat4.composeTRS(this.mRoot, [0, j.pelvisY * props.height, 0], [j.pelvisPitch, j.pelvisYaw, j.pelvisRoll + bankRoll], [props.height, props.height, props.height]);
    mat4.multiply(this.mRoot, worldMatrix, this.mRoot);

    // Pelvis / Utility Belt / Brass Buckle / Thigh Pouch
    drawPart(this.mRoot, [0, 0.01, 0], [0, 0, 0], [0.33 * props.waist, 0.18, 0.25], "humanLimb", "fabric", trouserCol, 0.72);
    drawPart(this.mRoot, [0, 0.06, 0], [0, 0, 0], [0.325 * props.waist, 0.055, 0.245], "torso", "white", [0.24, 0.15, 0.09], 0.42, 0.15);
    drawPart(this.mRoot, [0, 0.06, 0.118], [0, 0, 0], [0.068, 0.048, 0.024], "box", "white", [0.92, 0.74, 0.28], 0.22, 0.9);
    // Explorer side utility pouch
    drawPart(this.mRoot, [-0.18 * props.waist, -0.02, 0.02], [0, 0, 0.08], [0.075, 0.12, 0.11], "box", "white", [0.32, 0.2, 0.12], 0.55);

    // Athletic Explorer Torso + Collar + Rolled Sleeves
    mat4.composeTRS(this.mTorso, [0, 0.1, 0], [j.torsoPitch, j.torsoYaw, 0], [1, 1, 1]);
    mat4.multiply(this.mTorso, this.mRoot, this.mTorso);

    drawPart(this.mTorso, [0, 0.22, 0], [0, 0, 0], [0.44 * props.shoulder, 0.47, 0.33], "humanTorso", "fabric", jacketCol, 0.58, customState.jacket === "armor" ? 0.55 : 0.06);
    drawPart(this.mTorso, [0, 0.24, 0.088], [0, 0, 0], [0.14, 0.36, 0.12], "humanTorso", "fabric", secCol, 0.74);
    // Jacket collar & chest pockets
    drawPart(this.mTorso, [0, 0.45, 0.01], [0.15, 0, 0], [0.22, 0.07, 0.2], "torso", "fabric", jacketCol, 0.58);
    for (const side of [-1, 1]) {
      drawPart(this.mTorso, [side * 0.21 * props.shoulder, 0.39, 0], [0, 0, 0], [0.145, 0.145, 0.155], "sphere", "fabric", jacketCol, 0.58);
      drawPart(this.mTorso, [side * 0.11 * props.shoulder, 0.29, 0.135], [0, 0, 0], [0.085, 0.095, 0.025], "box", "fabric", jacketCol, 0.58);
    }

    // Accessories on Torso
    if (accId === "satchel") {
      drawPart(this.mTorso, [0.18, 0.08, -0.05], [0, 0, 0.15], [0.09, 0.18, 0.16], "box", "fabric", [0.45, 0.25, 0.12], 0.6);
      drawPart(this.mTorso, [0.02, 0.24, 0.01], [0, 0, -0.7], [0.045, 0.48, 0.24], "box", "fabric", [0.35, 0.2, 0.1], 0.7);
    } else if (accId === "scarf") {
      drawPart(this.mTorso, [0, 0.45, 0.02], [0.1, 0, 0], [0.22, 0.09, 0.22], "limb", "fabric", accentCol, 0.85);
      drawPart(this.mTorso, [0.09, 0.26, -0.14], [0.25, 0, -0.1], [0.08, 0.32, 0.03], "box", "fabric", accentCol, 0.85);
    } else if (accId === "amulet") {
      drawPart(this.mTorso, [0, 0.31, 0.13], [0, 0, 0], [0.075, 0.09, 0.03], "diamond", "white", [0.35, 0.9, 1.0], 0.2, 0.6, [0.2, 0.6, 0.9]);
    } else if (accId === "compass") {
      drawPart(this.mTorso, [-0.12, 0.04, 0.12], [0, 0, 0], [0.07, 0.07, 0.03], "coin", "white", [0.95, 0.8, 0.28], 0.2, 0.9);
    } else if (accId === "cloak") {
      const flap = this.animState === "run" || this.animState === "sprint" ? 0.38 + Math.sin(this.phase * 2) * 0.12 : 0.14;
      drawPart(this.mTorso, [0, 0.12, -0.16], [flap, 0, 0], [0.38, 0.72, 0.03], "box", "fabric", secCol, 0.85);
    }

    // Neck & Rugged Explorer Human Head (clean realistic-adventure proportions)
    drawPart(this.mTorso, [0, 0.49, 0], [0, 0, 0], [0.105, 0.11, 0.105], "humanLimb", "skin", skinCol, 0.5, 0.02, [0, 0, 0], 0.7);
    mat4.composeTRS(this.mHead, [0, 0.59, 0.01], [j.headPitch, j.headYaw, 0], [1, 1, 1]);
    mat4.multiply(this.mHead, this.mTorso, this.mHead);

    drawPart(this.mHead, [0, 0.045, 0], [0, 0, 0], [0.21, 0.235, 0.225], "humanHead", "skin", skinCol, 0.48, 0.02, [0, 0, 0], 0.72);
    drawPart(this.mHead, [0, 0.02, 0.105], [-0.2, 0, 0], [0.022, 0.045, 0.032], "cone", "skin", skinCol, 0.5, 0.02, [0, 0, 0], 0.7);
    drawPart(this.mHead, [0, -0.025, 0.095], [0, 0, 0], [0.04, 0.012, 0.015], "sphere", "skin", [skinCol[0] * 0.82, skinCol[1] * 0.55, skinCol[2] * 0.5], 0.45, 0.02, [0, 0, 0], 0.7);
    drawPart(this.mHead, [-0.098, 0.02, -0.005], [0, 0, 0], [0.022, 0.048, 0.03], "sphere", "skin", skinCol, 0.5, 0.02, [0, 0, 0], 0.7);
    drawPart(this.mHead, [0.098, 0.02, -0.005], [0, 0, 0], [0.022, 0.048, 0.03], "sphere", "skin", skinCol, 0.5, 0.02, [0, 0, 0], 0.7);

    // Natural Realistic Eyes & Brows
    for (const side of [-1, 1]) {
      drawPart(this.mHead, [side * 0.039, 0.044, 0.095], [0, side * 0.12, 0], [0.03, 0.02, 0.016], "sphere", "white", [0.98, 0.98, 0.99], 0.1);
      drawPart(this.mHead, [side * 0.039, 0.044, 0.101], [0, side * 0.12, 0], [0.017, 0.017, 0.01], "sphere", "white", eyeCol, 0.08);
      drawPart(this.mHead, [side * 0.039, 0.044, 0.105], [0, side * 0.12, 0], [0.009, 0.009, 0.008], "sphere", "white", [0.04, 0.04, 0.05], 0.06);
      drawPart(this.mHead, [side * 0.039, 0.066, 0.096], [0, 0, side * -0.08], [0.036, 0.008, 0.012], "sphere", "white", hairCol, 0.7);
    }

    // Clean Natural Swept Explorer Hairstyles
    drawPart(this.mHead, [0, 0.092, -0.016], [0, 0, 0], [0.22, 0.155, 0.23], "hairSwept", "white", hairCol, 0.48);
    if (hairId === "swept") {
      drawPart(this.mHead, [0.015, 0.125, 0.025], [-0.22, 0, -0.14], [0.16, 0.1, 0.18], "hairSwept", "white", hairCol, 0.48);
    } else if (hairId === "undercut") {
      drawPart(this.mHead, [0, 0.135, 0.02], [-0.14, 0, 0], [0.14, 0.095, 0.185], "hairSwept", "white", hairCol, 0.45);
    } else if (hairId === "ponytail") {
      drawPart(this.mHead, [0, 0.08, -0.14], [0.55, 0, 0], [0.08, 0.24, 0.08], "humanLimb", "white", hairCol, 0.48);
    } else if (hairId === "braided") {
      drawPart(this.mHead, [0, -0.04, -0.135], [0.25, 0, 0], [0.07, 0.34, 0.07], "humanLimb", "white", hairCol, 0.48);
    } else if (hairId === "flowing") {
      drawPart(this.mHead, [0, 0.0, -0.085], [0.15, 0, 0], [0.22, 0.26, 0.16], "hairSwept", "white", hairCol, 0.5);
    }

    if (accId === "hat") {
      drawPart(this.mHead, [0, 0.13, 0], [-0.08, 0, 0], [0.34, 0.025, 0.34], "coin", "fabric", [0.42, 0.28, 0.16], 0.78);
      drawPart(this.mHead, [0, 0.175, 0], [-0.08, 0, 0], [0.19, 0.09, 0.2], "limb", "fabric", [0.42, 0.28, 0.16], 0.78);
    } else if (accId === "goggles") {
      drawPart(this.mHead, [0, 0.11, 0.08], [-0.15, 0, 0], [0.19, 0.045, 0.06], "box", "white", [0.25, 0.75, 0.95], 0.15, 0.7);
    }

    // Arms (Sculpted bicep + forearm + hand)
    const buildArm = (side, upperPitch, upperRoll, forePitch, shoulderRef, foreRef) => {
      mat4.composeTRS(shoulderRef, [side * 0.23 * props.shoulder, 0.4, 0], [upperPitch, 0, upperRoll], [1, 1, 1]);
      mat4.multiply(shoulderRef, this.mTorso, shoulderRef);
      drawPart(shoulderRef, [0, -0.14, 0], [0, 0, 0], [0.125, 0.29, 0.125], "humanLimb", "fabric", jacketCol, 0.62);
      mat4.composeTRS(foreRef, [0, -0.28, 0], [forePitch, 0, 0], [1, 1, 1]);
      mat4.multiply(foreRef, shoulderRef, foreRef);
      drawPart(foreRef, [0, -0.125, 0], [0, 0, 0], [0.102, 0.26, 0.102], "humanLimb", "white", skinCol, 0.65);
      drawPart(foreRef, [0, -0.27, 0.01], [0, 0, 0], [0.075, 0.09, 0.065], "sphere", "white", skinCol, 0.65);
    };
    buildArm(-1, j.armLPitch, j.armLRoll, j.forearmL, this.mArmL, this.mForeL);
    buildArm(1, j.armRPitch, j.armRRoll, j.forearmR, this.mArmR, this.mForeR);

    // Legs (Sculpted thigh + calf + contoured boots)
    const buildLeg = (side, thighPitch, kneePitch, thighRef, calfRef) => {
      mat4.composeTRS(thighRef, [side * 0.1 * props.waist, -0.05, 0], [thighPitch, 0, 0], [1, 1, 1]);
      mat4.multiply(thighRef, this.mRoot, thighRef);
      drawPart(thighRef, [0, -0.21, 0], [0, 0, 0], [0.165, 0.43, 0.175], "humanLimb", "fabric", trouserCol, 0.76);
      mat4.composeTRS(calfRef, [0, -0.42, 0], [kneePitch, 0, 0], [1, 1, 1]);
      mat4.multiply(calfRef, thighRef, calfRef);
      drawPart(calfRef, [0, -0.2, 0], [0, 0, 0], [0.132, 0.41, 0.138], "humanLimb", "fabric", trouserCol, 0.76);
      drawPart(calfRef, [0, -0.4, 0.04], [0, 0, 0], [0.13, 0.105, 0.25], "boot", "fabric", shoeCol, 0.42, 0.14);
      drawPart(calfRef, [0, -0.44, 0.045], [0, 0, 0], [0.134, 0.032, 0.26], "boot", "white", accentCol, 0.55);
    };
    buildLeg(-1, j.thighLPitch, j.kneeL, this.mThighL, this.mCalfL);
    buildLeg(1, j.thighRPitch, j.kneeR, this.mThighR, this.mCalfR);

    // Runic Shield visual bubble when active
    if (shieldActive) {
      renderer.drawMesh("sphere", mat4.composeTRS(this.mTmp, [worldMatrix[12], worldMatrix[13] + 0.95, worldMatrix[14]], [0, this.phase * 0.3, 0], [1.45, 1.85, 1.45]), {
        tex: "white",
        color: [0.25, 0.92, 1.0, 0.24],
        roughness: 0.15,
        metallic: 0.4,
        emissive: [0.1, 0.5, 0.85],
        transparent: true
      });
    }
  }
}

export class ShadowGuardianRig {
  constructor() {
    this.phase = 0;
    this.mTmp = mat4.create();
  }

  render(renderer, pos, yaw, dt) {
    this.phase += dt * 8.5;
    const s = Math.sin(this.phase);
    const bob = Math.abs(Math.cos(this.phase)) * 0.16;

    const base = mat4.composeTRS(mat4.create(), [pos[0], pos[1] + 1.55 + bob, pos[2]], [0.22, yaw, 0], [1.55, 1.55, 1.55]);
    const draw = (offset, rot, scale, mesh, col, emissive = [0, 0, 0]) => {
      mat4.composeTRS(this.mTmp, offset, rot, scale);
      mat4.multiply(this.mTmp, base, this.mTmp);
      renderer.drawMesh(mesh, this.mTmp, {
        tex: "obsidianWall",
        color: [...col, 1],
        roughness: 0.4,
        metallic: 0.5,
        emissive
      });
    };

    // Hulking obsidian torso & horned head
    draw([0, 0.3, 0], [0, 0, 0], [0.75, 0.9, 0.48], "torso", [0.1, 0.08, 0.14], [0.12, 0.02, 0.05]);
    draw([0, 0.95, 0.08], [0.1, 0, 0], [0.36, 0.4, 0.38], "sphere", [0.08, 0.06, 0.1]);
    // Glowing crimson eyes & horns
    draw([-0.09, 0.98, 0.25], [0, 0, 0], [0.08, 0.05, 0.04], "sphere", [1, 0.2, 0.1], [1.8, 0.25, 0.1]);
    draw([0.09, 0.98, 0.25], [0, 0, 0], [0.08, 0.05, 0.04], "sphere", [1, 0.2, 0.1], [1.8, 0.25, 0.1]);
    draw([-0.2, 1.22, 0], [0.2, 0, 0.45], [0.14, 0.45, 0.14], "cone", [0.18, 0.12, 0.22], [0.35, 0.04, 0.08]);
    draw([0.2, 1.22, 0], [0.2, 0, -0.45], [0.14, 0.45, 0.14], "cone", [0.18, 0.12, 0.22], [0.35, 0.04, 0.08]);
    // Clawed arms
    draw([-0.55, 0.22, s * 0.2], [s * 0.85, 0, 0.25], [0.22, 0.85, 0.22], "limb", [0.12, 0.09, 0.16], [0.2, 0.02, 0.04]);
    draw([0.55, 0.22, -s * 0.2], [-s * 0.85, 0, -0.25], [0.22, 0.85, 0.22], "limb", [0.12, 0.09, 0.16], [0.2, 0.02, 0.04]);
    // Heavy legs
    draw([-0.24, -0.5, -s * 0.18], [-s * 0.75, 0, 0], [0.26, 0.85, 0.26], "limb", [0.09, 0.07, 0.12]);
    draw([0.24, -0.5, s * 0.18], [s * 0.75, 0, 0], [0.26, 0.85, 0.26], "limb", [0.09, 0.07, 0.12]);
  }
}

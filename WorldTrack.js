import { BIOMES } from "../data/catalog.js";
import { hexToRgb, lerp, lerpColor, mat4 } from "../math.js";

export const DIR_FORWARD = [
  [0, 0, 1],   // 0: +Z
  [-1, 0, 0],  // 1: -X (Right of +Z)
  [0, 0, -1],  // 2: -Z
  [1, 0, 0]    // 3: +X (Left of +Z)
];

export const DIR_RIGHT = [
  [-1, 0, 0],  // right of +Z
  [0, 0, -1],  // right of -X
  [1, 0, 0],   // right of -Z
  [0, 0, 1]    // right of +X
];

export const DIR_YAW = [0, -Math.PI / 2, Math.PI, Math.PI / 2];

export class WorldTrack {
  constructor() {
    this.segments = [];
    this.nextSegId = 1;
    this.startBiomeIdx = 0;
    this.currentBiomeIdx = 0;
    this.mTmp = mat4.create();
    this.envBlendColor = {
      skyTop: hexToRgb(BIOMES[0].skyTop),
      skyHorizon: hexToRgb(BIOMES[0].skyHorizon),
      sunColor: hexToRgb(BIOMES[0].sunColor),
      fogColor: hexToRgb(BIOMES[0].fogColor),
      ambientSky: hexToRgb(BIOMES[0].ambientSky),
      ambientGround: hexToRgb(BIOMES[0].ambientGround),
      waterColor: hexToRgb(BIOMES[0].waterColor),
      fogDensity: BIOMES[0].fogDensity
    };
  }

  reset(startBiomeId = "temple", mode = "classic") {
    this.segments = [];
    this.nextSegId = 1;
    const idx = BIOMES.findIndex((b) => b.id === startBiomeId);
    this.startBiomeIdx = idx >= 0 ? idx : 0;
    this.currentBiomeIdx = this.startBiomeIdx;
    this.mode = mode;

    // Initial safe runway starting at [0, 0, -6]
    let cursorPos = [0, 0, -6];
    let dirIdx = 0;
    for (let i = 0; i < 4; i++) {
      const seg = this.createSegment(cursorPos, dirIdx, 18, i === 0 ? "start_temple" : "straight", this.startBiomeIdx, 0);
      this.segments.push(seg);
      cursorPos = seg.endPos;
    }
    this.ensureAhead(0, 0);
  }

  getBiomeForDistance(dist) {
    if (this.mode === "exploration") return this.startBiomeIdx;
    const step = 400; // Change biome smoothly every 400m
    return (this.startBiomeIdx + Math.floor(dist / step)) % BIOMES.length;
  }

  createSegment(startPos, dirIdx, length, kind, biomeIdx, distAtStart, turnDir = 0) {
    const f = DIR_FORWARD[dirIdx];
    const endPos = [
      startPos[0] + f[0] * length,
      startPos[1] + f[1] * length,
      startPos[2] + f[2] * length
    ];

    // Generate deterministic side scenery props for this segment
    const props = [];
    const segSeed = this.nextSegId * 13.37;
    const propCount = kind === "turn" ? 2 : 3;
    for (let i = 0; i < propCount; i++) {
      const sOff = 2.5 + i * ((length - 3) / propCount);
      const side = (i + this.nextSegId) % 2 === 0 ? -1 : 1;
      const distOut = kind === "narrow" ? 5.2 : 4.7 + ((i * 7) % 3) * 0.6;
      props.push({
        sOff,
        side,
        distOut,
        scale: 0.85 + ((Math.sin(segSeed + i * 5) * 0.5 + 0.5) * 0.7),
        hasTorch: i === 1 && kind !== "bridge"
      });
    }

    return {
      id: this.nextSegId++,
      startPos: [...startPos],
      endPos,
      dirIdx,
      length,
      kind, // start_temple, straight, bridge, narrow, gap, collapsing, turn
      biomeIdx,
      distAtStart,
      turnDir, // -1 left, +1 right
      turnResolved: false,
      props,
      gapStart: kind === "gap" ? length * 0.42 : -1,
      gapEnd: kind === "gap" ? length * 0.42 + 4.4 : -1,
      collapseDrop: 0,
      collapseTriggered: false
    };
  }

  ensureAhead(playerSegIndex, totalDist) {
    // Prune segments well behind player
    if (playerSegIndex > 2) {
      const removeCount = playerSegIndex - 2;
      this.segments.splice(0, removeCount);
      playerSegIndex = 2;
    }

    let straightRun = 0;
    for (let i = this.segments.length - 1; i >= 0; i--) {
      if (this.segments[i].kind === "turn") break;
      straightRun++;
    }

    while (this.segments.length < 10) {
      const last = this.segments[this.segments.length - 1];
      const nextDist = last.distAtStart + last.length;
      const biomeIdx = this.getBiomeForDistance(nextDist);
      const dirIdx = last.kind === "turn" ? (last.dirIdx + (last.turnDir === 1 ? 1 : 3)) % 4 : last.dirIdx;
      let startPos = [...last.endPos];

      if (last.kind === "turn") {
        // Align next segment start cleanly to corner center + half corner width
        const fOld = DIR_FORWARD[last.dirIdx];
        const fNew = DIR_FORWARD[dirIdx];
        startPos = [
          last.startPos[0] + fOld[0] * (last.length * 0.5) + fNew[0] * 3.5,
          last.startPos[1],
          last.startPos[2] + fOld[2] * (last.length * 0.5) + fNew[2] * 3.5
        ];
      }

      // Decide segment type fairly (keep early track simple & smooth)
      let kind = "straight";
      let length = 22;
      let turnDir = 0;
      const roll = Math.random();
      if (straightRun >= 6 && nextDist > 240 && roll < 0.24) {
        kind = "turn";
        length = 7.0;
        turnDir = Math.random() < 0.5 ? -1 : 1;
        straightRun = 0;
      } else {
        straightRun++;
        if (roll < 0.14 && nextDist > 140) {
          kind = "bridge";
        } else if (roll < 0.22 && nextDist > 260) {
          kind = "narrow";
          length = 18;
        } else if (roll < 0.32 && nextDist > 180) {
          kind = "gap";
        } else if (roll < 0.4 && nextDist > 450) {
          kind = "collapsing";
          length = 16;
        }
      }

      const seg = this.createSegment(startPos, dirIdx, length, kind, biomeIdx, nextDist, turnDir);
      this.segments.push(seg);
    }
    return playerSegIndex;
  }

  getWorldPos(seg, s, laneOffset = 0, yOffset = 0) {
    const f = DIR_FORWARD[seg.dirIdx];
    const r = DIR_RIGHT[seg.dirIdx];
    return [
      seg.startPos[0] + f[0] * s + r[0] * laneOffset,
      seg.startPos[1] + yOffset,
      seg.startPos[2] + f[2] * s + r[2] * laneOffset
    ];
  }

  updateEnvironment(renderer, playerBiomeIdx, dt) {
    const b = BIOMES[playerBiomeIdx] || BIOMES[0];
    const rate = Math.min(1, dt * 1.6);
    const e = this.envBlendColor;
    lerpColor(e.skyTop, hexToRgb(b.skyTop), rate, e.skyTop);
    lerpColor(e.skyHorizon, hexToRgb(b.skyHorizon), rate, e.skyHorizon);
    lerpColor(e.sunColor, hexToRgb(b.sunColor), rate, e.sunColor);
    lerpColor(e.fogColor, hexToRgb(b.fogColor), rate, e.fogColor);
    lerpColor(e.ambientSky, hexToRgb(b.ambientSky), rate, e.ambientSky);
    lerpColor(e.ambientGround, hexToRgb(b.ambientGround), rate, e.ambientGround);
    lerpColor(e.waterColor, hexToRgb(b.waterColor), rate, e.waterColor);
    e.fogDensity = lerp(e.fogDensity, b.fogDensity, rate);

    renderer.envState.skyTop = e.skyTop;
    renderer.envState.skyHorizon = e.skyHorizon;
    renderer.envState.sunColor = e.sunColor;
    renderer.envState.fogColor = e.fogColor;
    renderer.envState.ambientSky = e.ambientSky;
    renderer.envState.ambientGround = e.ambientGround;
    renderer.envState.waterColor = e.waterColor;
    renderer.envState.fogDensity = e.fogDensity;
    renderer.envState.isLava = b.isLava;
  }

  render(renderer, time, playerPos) {
    const m = this.mTmp;
    for (const seg of this.segments) {
      const b = BIOMES[seg.biomeIdx] || BIOMES[0];
      const yaw = DIR_YAW[seg.dirIdx];
      const f = DIR_FORWARD[seg.dirIdx];
      const r = DIR_RIGHT[seg.dirIdx];
      const deckY = seg.kind === "collapsing" ? -seg.collapseDrop : 0;

      // Render Track Deck
      if (seg.kind === "gap") {
        // Two deck halves with open chasm in middle
        const lenA = seg.gapStart;
        const lenB = seg.length - seg.gapEnd;
        const cA = this.getWorldPos(seg, lenA * 0.5, 0, -0.4);
        renderer.drawMesh("box", mat4.composeTRS(m, cA, [0, yaw, 0], [7.2, 0.8, lenA]), {
          tex: b.roadTex, color: [1, 1, 1, 1], uvScale: [2, lenA * 0.3], roughness: 0.78
        });
        const cB = this.getWorldPos(seg, seg.gapEnd + lenB * 0.5, 0, -0.4);
        renderer.drawMesh("box", mat4.composeTRS(m, cB, [0, yaw, 0], [7.2, 0.8, lenB]), {
          tex: b.roadTex, color: [1, 1, 1, 1], uvScale: [2, lenB * 0.3], roughness: 0.78
        });
      } else {
        const width = seg.kind === "narrow" ? 3.4 : 7.2;
        const tex = seg.kind === "bridge" || seg.kind === "narrow" ? "woodPlank" : b.roadTex;
        const col = seg.kind === "collapsing" && seg.collapseTriggered ? [1.0, 0.55, 0.45, 1] : [1, 1, 1, 1];
        const center = this.getWorldPos(seg, seg.length * 0.5, 0, deckY - 0.4);
        renderer.drawMesh("box", mat4.composeTRS(m, center, [0, yaw, 0], [width, 0.8, seg.length]), {
          tex, color: col, uvScale: [width * 0.3, seg.length * 0.25], roughness: b.slippery > 0.3 ? 0.22 : 0.76
        });
      }

      // Curbs on standard straight/start segments
      if (seg.kind === "straight" || seg.kind === "start_temple" || seg.kind === "collapsing") {
        for (const side of [-1, 1]) {
          const curbPos = this.getWorldPos(seg, seg.length * 0.5, side * 3.85, deckY + 0.12);
          renderer.drawMesh("box", mat4.composeTRS(m, curbPos, [0, yaw, 0], [0.55, 0.55, seg.length]), {
            tex: b.wallTex, color: [0.9, 0.9, 0.9, 1], uvScale: [0.4, seg.length * 0.35], roughness: 0.85
          });
        }
      }

      // Water / Lava River beneath bridges, gaps, and sides
      if (seg.kind === "bridge" || seg.kind === "gap" || seg.kind === "narrow" || b.id === "volcano" || b.id === "jungle") {
        const waterCenter = this.getWorldPos(seg, seg.length * 0.5, 0, -2.9);
        renderer.drawWater(mat4.composeTRS(m, waterCenter, [0, yaw, 0], [44, 1, seg.length + 2]));
      }

      // Turn Intersection Signpost Arch & Glowing Direction Chevrons
      if (seg.kind === "turn") {
        const archPos = this.getWorldPos(seg, 3.5, 0, 0);
        const turnSide = seg.turnDir;
        // Back wall barrier blocking straight-ahead so turn is unmistakably readable
        const blockPos = this.getWorldPos(seg, seg.length + 0.35, 0, 1.8);
        renderer.drawMesh("box", mat4.composeTRS(m, blockPos, [0, yaw, 0], [7.6, 3.6, 0.8]), {
          tex: b.wallTex, color: [0.85, 0.82, 0.78, 1], roughness: 0.85
        });
        // Glowing directional arrow markers on turn wall
        for (let k = -1; k <= 1; k++) {
          const chevronPos = [
            blockPos[0] + r[0] * (k * 1.8) - f[0] * 0.45,
            1.9,
            blockPos[2] + r[2] * (k * 1.8) - f[2] * 0.45
          ];
          renderer.drawMesh("cone", mat4.composeTRS(m, chevronPos, [0, yaw, turnSide * Math.PI / 2], [0.65, 0.9, 0.25]), {
            tex: "white", color: [1, 0.82, 0.25, 1], emissive: [1.1, 0.65, 0.1]
          });
        }
        // Corner support pillars
        for (const side of [-1, 1]) {
          const pPos = [archPos[0] + r[0] * side * 3.9, 2.2, archPos[2] + r[2] * side * 3.9];
          renderer.drawMesh("pillar", mat4.composeTRS(m, pPos, [0, yaw, 0], [0.9, 4.4, 0.9]), {
            tex: b.wallTex, color: [0.9, 0.9, 0.9, 1], roughness: 0.8
          });
        }
      }

      // Opening Relic Altar on segment 1
      if (seg.kind === "start_temple") {
        const altarPos = this.getWorldPos(seg, 4.0, 0, 0.45);
        renderer.drawMesh("box", mat4.composeTRS(m, altarPos, [0, 0, 0], [1.4, 0.9, 1.4]), {
          tex: "templeWall", color: [0.85, 0.78, 0.65, 1], roughness: 0.75
        });
      }

      // Biome Scenery Props (Pillars, Trees, Basalt Spires, Statues, Ice Crystals, Dungeon Arches)
      for (const prop of seg.props) {
        const pPos = this.getWorldPos(seg, prop.sOff, prop.side * prop.distOut, 0);
        if (b.id === "jungle") {
          // Tall tree trunk + lush canopy
          renderer.drawMesh("pillar", mat4.composeTRS(m, [pPos[0], 2.8 * prop.scale, pPos[2]], [0, 0, 0], [0.85, 5.6 * prop.scale, 0.85]), {
            tex: "jungleBark", color: [0.65, 0.5, 0.35, 1], roughness: 0.9
          });
          renderer.drawMesh("sphere", mat4.composeTRS(m, [pPos[0], 5.8 * prop.scale, pPos[2]], [0, 0, 0], [3.8 * prop.scale, 2.4 * prop.scale, 3.8 * prop.scale]), {
            tex: "jungleMud", color: [0.22, 0.48, 0.2, 1], roughness: 0.88
          });
        } else if (b.id === "volcano") {
          renderer.drawMesh("cone", mat4.composeTRS(m, [pPos[0], 2.4 * prop.scale, pPos[2]], [0, prop.sOff, 0], [1.8, 5.0 * prop.scale, 1.8]), {
            tex: "basaltWall", color: [0.35, 0.25, 0.25, 1], roughness: 0.85, emissive: [0.25, 0.04, 0.01]
          });
        } else if (b.id === "frozen") {
          renderer.drawMesh("cone", mat4.composeTRS(m, [pPos[0], 2.5 * prop.scale, pPos[2]], [0, prop.sOff, 0], [1.5, 5.2 * prop.scale, 1.5]), {
            tex: "frozenIce", color: [0.75, 0.92, 1.0, 1], roughness: 0.18, metallic: 0.1
          });
        } else if (b.id === "dungeon") {
          renderer.drawMesh("pillar", mat4.composeTRS(m, [pPos[0], 2.5, pPos[2]], [0, 0, 0], [0.9, 5.2, 0.9]), {
            tex: "obsidianWall", color: [0.7, 0.65, 0.9, 1], roughness: 0.65
          });
          renderer.drawMesh("diamond", mat4.composeTRS(m, [pPos[0] - r[0] * prop.side * 0.4, 2.2, pPos[2]], [0, time + prop.sOff, 0], [0.65, 1.1, 0.65]), {
            tex: "white", color: [0.55, 0.35, 1.0, 1], emissive: [0.45, 0.2, 1.1], roughness: 0.15
          });
        } else {
          // Temple / Forgotten City carved pillars & capitals
          renderer.drawMesh("pillar", mat4.composeTRS(m, [pPos[0], 2.3 * prop.scale, pPos[2]], [0, 0, 0], [0.95, 4.6 * prop.scale, 0.95]), {
            tex: b.wallTex, color: [0.95, 0.9, 0.85, 1], roughness: 0.8
          });
          renderer.drawMesh("box", mat4.composeTRS(m, [pPos[0], 4.6 * prop.scale, pPos[2]], [0, yaw, 0], [1.3, 0.45, 1.3]), {
            tex: b.wallTex, color: [0.9, 0.85, 0.8, 1], roughness: 0.8
          });
        }

        // Dynamic flickering torch / crystal light near player
        if (prop.hasTorch) {
          const distSq = (pPos[0] - playerPos[0]) ** 2 + (pPos[2] - playerPos[2]) ** 2;
          if (distSq < 480) {
            const flicker = 0.85 + Math.sin(time * 12 + prop.sOff) * 0.15;
            const lightCol = b.id === "dungeon"
              ? [0.45 * flicker, 0.3 * flicker, 1.1 * flicker]
              : b.id === "frozen"
                ? [0.35 * flicker, 0.75 * flicker, 1.0 * flicker]
                : [1.1 * flicker, 0.55 * flicker, 0.18 * flicker];
            renderer.addPointLight([pPos[0], 2.7, pPos[2]], lightCol);
          }
        }
      }
    }
  }
}

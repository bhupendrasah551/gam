// Procedural PBR Albedo + Tangent-Space Normal Map generator

function hash2d(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function makeCanvas(size = 256) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  return { canvas: c, ctx: c.getContext("2d") };
}

function generateNormalCanvasFromAlbedo(albedoCanvas, strength = 2.8) {
  const w = albedoCanvas.width, h = albedoCanvas.height;
  const srcCtx = albedoCanvas.getContext("2d");
  const src = srcCtx.getImageData(0, 0, w, h).data;
  const { canvas: nCanvas, ctx: nCtx } = makeCanvas(w);
  const out = nCtx.createImageData(w, h);
  const dst = out.data;

  const lum = (x, y) => {
    const cx = (x + w) % w, cy = (y + h) % h;
    const i = (cy * w + cx) * 4;
    return (src[i] * 0.299 + src[i + 1] * 0.587 + src[i + 2] * 0.114) / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (lum(x + 1, y) - lum(x - 1, y)) * strength;
      const dy = (lum(x, y + 1) - lum(x, y - 1)) * strength;
      let nx = -dx, ny = -dy, nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      const i = (y * w + x) * 4;
      dst[i] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[i + 3] = 255;
    }
  }
  nCtx.putImageData(out, 0, 0);
  return nCanvas;
}

function drawStonePattern(ctx, size, baseHex, mortarHex, mossColor = null) {
  ctx.fillStyle = mortarHex;
  ctx.fillRect(0, 0, size, size);
  const rows = 4, cols = 4, rh = size / rows, cw = size / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + off, y = r * rh;
      const shade = 0.88 + hash2d(c + 5, r + 9) * 0.24;
      ctx.fillStyle = baseHex;
      ctx.fillRect(x + 3, y + 3, cw - 6, rh - 6);
      ctx.fillStyle = shade > 1 ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.14)";
      ctx.fillRect(x + 3, y + 3, cw - 6, rh - 6);
      ctx.fillStyle = "rgba(255,245,220,0.12)";
      ctx.fillRect(x + 3, y + 3, cw - 6, 3);
    }
  }
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = i % 2 === 0 ? "rgba(0,0,0,0.14)" : "rgba(255,255,255,0.08)";
    ctx.fillRect(hash2d(i, 1) * size, hash2d(i, 2) * size, 2 + (i % 3), 2);
  }
  if (mossColor) {
    for (let i = 0; i < 32; i++) {
      const px = hash2d(i, 11) * size, py = hash2d(i, 17) * size, rad = 8 + hash2d(i, 23) * 18;
      const g = ctx.createRadialGradient(px, py, 1, px, py, rad);
      g.addColorStop(0, mossColor);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
    }
  }
}

function drawWoodPattern(ctx, size, baseHex, darkHex) {
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  const planks = 4, pw = size / planks;
  for (let p = 0; p < planks; p++) {
    const x = p * pw;
    ctx.fillStyle = darkHex;
    ctx.fillRect(x, 0, 3, size);
    for (let y = 0; y < size; y += 3) {
      const grain = Math.sin(y * 0.14 + p * 2.1) * 0.5 + 0.5;
      ctx.fillStyle = grain > 0.55 ? "rgba(0,0,0,0.15)" : "rgba(255,215,170,0.08)";
      ctx.fillRect(x + 4, y, pw - 5, 2);
    }
  }
}

function drawMagmaPattern(ctx, size) {
  ctx.fillStyle = "#1b1414";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 24; i++) {
    ctx.strokeStyle = i % 2 === 0 ? "#ff6b1a" : "#ffba38";
    ctx.lineWidth = i % 2 === 0 ? 4 : 1.8;
    ctx.beginPath();
    let x = hash2d(i, 3) * size, y = hash2d(i, 4) * size;
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (hash2d(i * 7 + s, 5) - 0.5) * 65;
      y += (hash2d(i * 7 + s, 6) - 0.5) * 65;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function drawIcePattern(ctx, size) {
  const g = ctx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, "#9dd3f4");
  g.addColorStop(0.5, "#d8f2ff");
  g.addColorStop(1, "#7cc2eb");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    ctx.beginPath();
    let x = hash2d(i, 31) * size, y = hash2d(i, 32) * size;
    ctx.moveTo(x, y);
    for (let k = 0; k < 4; k++) {
      x += (hash2d(i * 5 + k, 33) - 0.5) * 80;
      y += (hash2d(i * 5 + k, 34) - 0.5) * 80;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function drawDungeonPattern(ctx, size) {
  drawStonePattern(ctx, size, "#24223b", "#100e1c");
  ctx.strokeStyle = "rgba(130, 105, 255, 0.55)";
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, size - 36, size - 36);
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 34, 0, Math.PI * 2);
  ctx.stroke();
}

function drawFabricPattern(ctx, size) {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "rgba(235, 240, 250, 0.35)";
  for (let y = 0; y < size; y += 8) {
    ctx.fillRect(0, y, size, 2);
  }
}

export class TextureLibrary {
  constructor(gl) {
    this.gl = gl;
    this.textures = {};
    this.normals = {};
    this.buildAll();
  }

  uploadCanvas(canvas) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return tex;
  }

  buildAll() {
    const specs = {
      templeStone: [(ctx, s) => drawStonePattern(ctx, s, "#8a7c63", "#3a3225", "rgba(72,118,52,0.45)"), 3.2],
      templeWall: [(ctx, s) => drawStonePattern(ctx, s, "#73654e", "#2b241b", "rgba(65,105,48,0.38)"), 3.0],
      jungleMud: [(ctx, s) => drawStonePattern(ctx, s, "#52432e", "#2b2217", "rgba(40,94,42,0.65)"), 2.8],
      jungleBark: [(ctx, s) => drawWoodPattern(ctx, s, "#4b3522", "#26180d"), 3.4],
      woodPlank: [(ctx, s) => drawWoodPattern(ctx, s, "#8b5c34", "#3d2412"), 2.8],
      volcanicRock: [(ctx, s) => drawMagmaPattern(ctx, s), 3.4],
      basaltWall: [(ctx, s) => drawStonePattern(ctx, s, "#312b2d", "#181213"), 3.2],
      cityMarble: [(ctx, s) => drawStonePattern(ctx, s, "#a89d8b", "#544c42"), 2.6],
      cityRuin: [(ctx, s) => drawStonePattern(ctx, s, "#857a6b", "#403932"), 3.0],
      frozenIce: [(ctx, s) => drawIcePattern(ctx, s), 2.4],
      iceWall: [(ctx, s) => drawIcePattern(ctx, s), 2.4],
      dungeonTile: [(ctx, s) => drawDungeonPattern(ctx, s), 3.2],
      obsidianWall: [(ctx, s) => drawStonePattern(ctx, s, "#1d1a2c", "#0b0912"), 3.0],
      fabric: [(ctx, s) => drawFabricPattern(ctx, s), 0],
      skin: [(ctx, s) => {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, s, s);
      }, 0],
      white: [(ctx, s) => { ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, s, s); }, 0]
    };

    const { canvas: flatN, ctx: fnCtx } = makeCanvas(16);
    fnCtx.fillStyle = "rgb(128,128,255)";
    fnCtx.fillRect(0, 0, 16, 16);
    this.flatNormal = this.uploadCanvas(flatN);

    for (const [name, [painter, nStrength]] of Object.entries(specs)) {
      const { canvas, ctx } = makeCanvas(256);
      painter(ctx, 256);
      this.textures[name] = this.uploadCanvas(canvas);
      this.normals[name] = nStrength > 0
        ? this.uploadCanvas(generateNormalCanvasFromAlbedo(canvas, nStrength))
        : this.flatNormal;
    }
  }

  get(name) {
    return this.textures[name] || this.textures.white;
  }

  getNormal(name) {
    return this.normals[name] || this.flatNormal;
  }
}

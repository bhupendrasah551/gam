// Reusable 3D procedural geometry builder + multi-ring organic anatomical human meshes

function computeNormalsAndUpload(gl, positions, normals, uvs, indices) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  const pBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, pBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  const nBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, nBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

  const uBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, uBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uvs), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);

  const iBuf = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, iBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

  gl.bindVertexArray(null);
  return { vao, count: indices.length };
}

export function createLoftedProfileMesh(gl, rings, segs = 18) {
  const p = [], uv = [], idx = [];
  const nAcc = new Float32Array(rings.length * (segs + 1) * 3);

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const zOff = ring.zOff || 0;
    const v = r / Math.max(1, rings.length - 1);
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      p.push(Math.cos(a) * ring.rx, ring.y, Math.sin(a) * ring.rz + zOff);
      uv.push(s / segs, v);
    }
  }

  const stride = segs + 1;
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * stride + s;
      const b = a + stride;
      const c = a + 1;
      const d = b + 1;
      idx.push(a, b, c, c, b, d);
    }
  }

  // Smooth vertex normals accumulated from faces
  for (let i = 0; i < idx.length; i += 3) {
    const i0 = idx[i] * 3, i1 = idx[i + 1] * 3, i2 = idx[i + 2] * 3;
    const ux = p[i1] - p[i0], uy = p[i1 + 1] - p[i0 + 1], uz = p[i1 + 2] - p[i0 + 2];
    const vx = p[i2] - p[i0], vy = p[i2 + 1] - p[i0 + 1], vz = p[i2 + 2] - p[i0 + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const k of [i0, i1, i2]) {
      nAcc[k] += nx; nAcc[k + 1] += ny; nAcc[k + 2] += nz;
    }
  }
  const normals = [];
  for (let i = 0; i < nAcc.length; i += 3) {
    const len = Math.hypot(nAcc[i], nAcc[i + 1], nAcc[i + 2]) || 1;
    normals.push(nAcc[i] / len, nAcc[i + 1] / len, nAcc[i + 2] / len);
  }
  return computeNormalsAndUpload(gl, p, normals, uv, idx);
}

export function createBoxMesh(gl) {
  const p = [
    -0.5,-0.5,0.5,  0.5,-0.5,0.5,  0.5,0.5,0.5, -0.5,0.5,0.5,
     0.5,-0.5,-0.5,-0.5,-0.5,-0.5,-0.5,0.5,-0.5, 0.5,0.5,-0.5,
    -0.5,0.5,0.5,   0.5,0.5,0.5,   0.5,0.5,-0.5,-0.5,0.5,-0.5,
    -0.5,-0.5,-0.5, 0.5,-0.5,-0.5, 0.5,-0.5,0.5,-0.5,-0.5,0.5,
     0.5,-0.5,0.5,  0.5,-0.5,-0.5, 0.5,0.5,-0.5, 0.5,0.5,0.5,
    -0.5,-0.5,-0.5,-0.5,-0.5,0.5, -0.5,0.5,0.5, -0.5,0.5,-0.5
  ];
  const n = [
    0,0,1, 0,0,1, 0,0,1, 0,0,1,
    0,0,-1, 0,0,-1, 0,0,-1, 0,0,-1,
    0,1,0, 0,1,0, 0,1,0, 0,1,0,
    0,-1,0, 0,-1,0, 0,-1,0, 0,-1,0,
    1,0,0, 1,0,0, 1,0,0, 1,0,0,
    -1,0,0, -1,0,0, -1,0,0, -1,0,0
  ];
  const uv = [];
  const idx = [];
  for (let f = 0; f < 6; f++) {
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    const b = f * 4;
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return computeNormalsAndUpload(gl, p, n, uv, idx);
}

export function createCylinderMesh(gl, rTop = 0.5, rBot = 0.5, height = 1, segs = 14) {
  const p = [], n = [], uv = [], idx = [];
  const h2 = height * 0.5;
  const slope = (rBot - rTop) / height;

  for (let yIdx = 0; yIdx <= 1; yIdx++) {
    const y = yIdx === 0 ? -h2 : h2;
    const r = yIdx === 0 ? rBot : rTop;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      p.push(ca * r, y, sa * r);
      const len = Math.hypot(ca, slope, sa) || 1;
      n.push(ca / len, slope / len, sa / len);
      uv.push(i / segs, yIdx);
    }
  }
  const stride = segs + 1;
  for (let i = 0; i < segs; i++) {
    idx.push(i, i + stride, i + 1, i + 1, i + stride, i + stride + 1);
  }

  const topCenter = p.length / 3;
  p.push(0, h2, 0); n.push(0, 1, 0); uv.push(0.5, 0.5);
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    p.push(Math.cos(a) * rTop, h2, Math.sin(a) * rTop);
    n.push(0, 1, 0); uv.push(0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5);
  }
  for (let i = 0; i < segs; i++) idx.push(topCenter, topCenter + i + 2, topCenter + i + 1);

  const botCenter = p.length / 3;
  p.push(0, -h2, 0); n.push(0, -1, 0); uv.push(0.5, 0.5);
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    p.push(Math.cos(a) * rBot, -h2, Math.sin(a) * rBot);
    n.push(0, -1, 0); uv.push(0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5);
  }
  for (let i = 0; i < segs; i++) idx.push(botCenter, botCenter + i + 1, botCenter + i + 2);

  return computeNormalsAndUpload(gl, p, n, uv, idx);
}

export function createSphereMesh(gl, stacks = 14, slices = 20) {
  const p = [], n = [], uv = [], idx = [];
  for (let st = 0; st <= stacks; st++) {
    const phi = (st / stacks) * Math.PI;
    const sp = Math.sin(phi), cp = Math.cos(phi);
    for (let sl = 0; sl <= slices; sl++) {
      const th = (sl / slices) * Math.PI * 2;
      const x = sp * Math.cos(th), y = cp, z = sp * Math.sin(th);
      p.push(x * 0.5, y * 0.5, z * 0.5);
      n.push(x, y, z);
      uv.push(sl / slices, st / stacks);
    }
  }
  const stride = slices + 1;
  for (let st = 0; st < stacks; st++) {
    for (let sl = 0; sl < slices; sl++) {
      const a = st * stride + sl;
      const b = a + stride;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return computeNormalsAndUpload(gl, p, n, uv, idx);
}

export function createPlaneMesh(gl) {
  const p = [-0.5, 0, -0.5,  0.5, 0, -0.5,  0.5, 0, 0.5, -0.5, 0, 0.5];
  const n = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
  const uv = [0, 0, 1, 0, 1, 1, 0, 1];
  const idx = [0, 2, 1, 0, 3, 2];
  return computeNormalsAndUpload(gl, p, n, uv, idx);
}

export function createDiamondMesh(gl) {
  const p = [0, 0.5, 0, 0.32, 0.1, 0, 0, 0.1, 0.32, -0.32, 0.1, 0, 0, 0.1, -0.32, 0, -0.5, 0];
  const faces = [[0, 2, 1], [0, 3, 2], [0, 4, 3], [0, 1, 4], [5, 1, 2], [5, 2, 3], [5, 3, 4], [5, 4, 1]];
  const pos = [], norm = [], uv = [], idx = [];
  for (const [i0, i1, i2] of faces) {
    const a = p.slice(i0 * 3, i0 * 3 + 3), b = p.slice(i1 * 3, i1 * 3 + 3), c = p.slice(i2 * 3, i2 * 3 + 3);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    const base = pos.length / 3;
    pos.push(...a, ...b, ...c);
    norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    uv.push(0.5, 1, 0, 0, 1, 0);
    idx.push(base, base + 1, base + 2);
  }
  return computeNormalsAndUpload(gl, pos, norm, uv, idx);
}

export class MeshLibrary {
  constructor(gl) {
    this.meshes = {
      box: createBoxMesh(gl),
      plane: createPlaneMesh(gl),
      sphere: createSphereMesh(gl, 14, 20),
      limb: createCylinderMesh(gl, 0.42, 0.34, 1.0, 14),
      torso: createCylinderMesh(gl, 0.5, 0.38, 1.0, 16),
      cone: createCylinderMesh(gl, 0.02, 0.5, 1.0, 14),
      coin: createCylinderMesh(gl, 0.5, 0.5, 0.16, 20),
      pillar: createCylinderMesh(gl, 0.46, 0.52, 1.0, 14),
      diamond: createDiamondMesh(gl),
      // Organic sculpted anatomical human meshes
      humanTorso: createLoftedProfileMesh(gl, [
        { y: -0.5, rx: 0.36, rz: 0.28 },
        { y: -0.25, rx: 0.38, rz: 0.3 },
        { y: 0.05, rx: 0.44, rz: 0.34, zOff: 0.02 },
        { y: 0.3, rx: 0.52, rz: 0.35, zOff: 0.03 },
        { y: 0.44, rx: 0.47, rz: 0.28 },
        { y: 0.5, rx: 0.22, rz: 0.2 }
      ], 20),
      humanLimb: createLoftedProfileMesh(gl, [
        { y: -0.5, rx: 0.3, rz: 0.3 },
        { y: -0.22, rx: 0.36, rz: 0.37, zOff: -0.01 },
        { y: 0.1, rx: 0.44, rz: 0.45, zOff: 0.02 },
        { y: 0.35, rx: 0.48, rz: 0.47 },
        { y: 0.5, rx: 0.38, rz: 0.38 }
      ], 16),
      humanHead: createLoftedProfileMesh(gl, [
        { y: -0.48, rx: 0.22, rz: 0.24, zOff: 0.06 },
        { y: -0.3, rx: 0.35, rz: 0.38, zOff: 0.04 },
        { y: -0.05, rx: 0.46, rz: 0.47, zOff: 0.01 },
        { y: 0.2, rx: 0.48, rz: 0.5 },
        { y: 0.4, rx: 0.36, rz: 0.4 },
        { y: 0.5, rx: 0.08, rz: 0.08 }
      ], 20),
      hairSwept: createLoftedProfileMesh(gl, [
        { y: -0.25, rx: 0.46, rz: 0.48, zOff: -0.03 },
        { y: 0.0, rx: 0.5, rz: 0.52, zOff: 0.01 },
        { y: 0.25, rx: 0.44, rz: 0.49, zOff: 0.06 },
        { y: 0.42, rx: 0.24, rz: 0.32, zOff: 0.08 },
        { y: 0.5, rx: 0.04, rz: 0.06, zOff: 0.05 }
      ], 18),
      boot: createLoftedProfileMesh(gl, [
        { y: -0.45, rx: 0.46, rz: 0.52 },
        { y: -0.1, rx: 0.45, rz: 0.5, zOff: 0.02 },
        { y: 0.35, rx: 0.38, rz: 0.42, zOff: -0.03 },
        { y: 0.5, rx: 0.34, rz: 0.36, zOff: -0.04 }
      ], 16)
    };
  }
  get(name) {
    return this.meshes[name] || this.meshes.box;
  }
}

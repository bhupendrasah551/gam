import { QUALITY_PRESETS } from "../data/catalog.js";
import { clamp, mat4 } from "../math.js";
import { MeshLibrary } from "./MeshBuilder.js";
import {
  OUTLINE_FS, OUTLINE_VS,
  PARTICLE_FS, PARTICLE_VS,
  PBR_FS, PBR_VS,
  POST_FS, POST_VS,
  SHADOW_FS, SHADOW_VS,
  SKY_FS, SKY_VS,
  WATER_FS, WATER_VS
} from "./Shaders.js";
import { TextureLibrary } from "./Textures.js";

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s) || "Shader compile error");
  }
  return s;
}

function createProgram(gl, vsSrc, fsSrc) {
  const p = gl.createProgram();
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p) || "Program link error");
  }
  return p;
}

function getUniforms(gl, prog, names) {
  const out = {};
  for (const n of names) out[n] = gl.getUniformLocation(prog, n);
  return out;
}

const MAX_PARTICLES = 550;

export class Renderer {
  constructor(canvas, settings) {
    this.canvas = canvas;
    this.gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
    if (!this.gl) throw new Error("WebGL2 is required to run Shadow Chase 3D.");

    this.settings = settings;
    this.quality = QUALITY_PRESETS[settings.quality] || QUALITY_PRESETS.high;
    this.meshes = new MeshLibrary(this.gl);
    this.textures = new TextureLibrary(this.gl);

    this.initPrograms();
    this.initQuadAndSky();
    this.initParticles();

    this.drawQueue = [];
    this.waterQueue = [];
    this.pointLights = [];

    this.viewMat = mat4.create();
    this.projMat = mat4.create();
    this.vpMat = mat4.create();
    this.lightVPMat = mat4.create();
    this.viewRotMat = mat4.create();

    this.camPos = [0, 4, -6];
    this.camRight = [1, 0, 0];
    this.camUp = [0, 1, 0];
    this.time = 0;

    this.envState = {
      skyTop: [0.16, 0.35, 0.56],
      skyHorizon: [0.85, 0.62, 0.38],
      sunColor: [1.0, 0.9, 0.7],
      sunDir: [0.45, 0.72, 0.52],
      ambientSky: [0.43, 0.55, 0.72],
      ambientGround: [0.23, 0.2, 0.14],
      fogColor: [0.72, 0.58, 0.45],
      fogDensity: 0.0085,
      waterColor: [0.11, 0.48, 0.53],
      isLava: false
    };

    this.motionBlur = 0;
    this.vignette = 0.35;
    this.screenTint = [0, 0, 0];

    this.shadowFBO = null;
    this.shadowTex = null;
    this.sceneFBO = null;
    this.sceneTex = null;
    this.sceneDepthRB = null;
    this.width = 1;
    this.height = 1;
    this.shadowSize = 0;

    this.rebuildTargets();
  }

  initPrograms() {
    const gl = this.gl;
    this.progShadow = createProgram(gl, SHADOW_VS, SHADOW_FS);
    this.uShadow = getUniforms(gl, this.progShadow, ["uLightVP", "uModel"]);

    this.progPBR = createProgram(gl, PBR_VS, PBR_FS);
    this.uPBR = getUniforms(gl, this.progPBR, [
      "uVP", "uModel", "uLightVP", "uUVScale", "uTex", "uNormalMap", "uShadowMap", "uUseShadows",
      "uCamPos", "uSunDir", "uSunColor", "uAmbientSky", "uAmbientGround", "uFogColor", "uFogDensity",
      "uBaseColor", "uMetallic", "uRoughness", "uEmissive", "uSubsurface", "uNormalStrength", "uAnimeShade",
      "uPointPos[0]", "uPointPos[1]", "uPointPos[2]", "uPointPos[3]",
      "uPointColor[0]", "uPointColor[1]", "uPointColor[2]", "uPointColor[3]", "uPointCount"
    ]);

    this.progOutline = createProgram(gl, OUTLINE_VS, OUTLINE_FS);
    this.uOutline = getUniforms(gl, this.progOutline, ["uVP", "uModel", "uOutlineWidth", "uOutlineColor"]);

    this.progWater = createProgram(gl, WATER_VS, WATER_FS);
    this.uWater = getUniforms(gl, this.progWater, [
      "uVP", "uModel", "uTime", "uCamPos", "uSunDir", "uWaterColor", "uSkyColor",
      "uFogColor", "uFogDensity", "uIsLava", "uUseReflections"
    ]);

    this.progSky = createProgram(gl, SKY_VS, SKY_FS);
    this.uSky = getUniforms(gl, this.progSky, ["uViewRot", "uProj", "uSkyTop", "uSkyHorizon", "uSunDir", "uSunColor", "uTime"]);

    this.progPost = createProgram(gl, POST_VS, POST_FS);
    this.uPost = getUniforms(gl, this.progPost, ["uSceneTex", "uMotionBlur", "uVignette", "uTint"]);

    this.progPart = createProgram(gl, PARTICLE_VS, PARTICLE_FS);
    this.uPart = getUniforms(gl, this.progPart, ["uVP", "uCamRight", "uCamUp"]);
  }

  initQuadAndSky() {
    const gl = this.gl;
    // Fullscreen quad for post processing
    this.quadVAO = gl.createVertexArray();
    gl.bindVertexArray(this.quadVAO);
    const qb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, qb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // Skybox unit cube
    const s = 1;
    const verts = new Float32Array([
      -s,s,-s, -s,-s,-s, s,-s,-s, s,-s,-s, s,s,-s, -s,s,-s,
      -s,-s,s, -s,-s,-s, -s,s,-s, -s,s,-s, -s,s,s, -s,-s,s,
      s,-s,-s, s,-s,s, s,s,s, s,s,s, s,s,-s, s,-s,-s,
      -s,-s,s, -s,s,s, s,s,s, s,s,s, s,-s,s, -s,-s,s,
      -s,s,-s, s,s,-s, s,s,s, s,s,s, -s,s,s, -s,s,-s,
      -s,-s,-s, -s,-s,s, s,-s,-s, s,-s,-s, -s,-s,s, s,-s,s
    ]);
    this.skyVAO = gl.createVertexArray();
    gl.bindVertexArray(this.skyVAO);
    const sb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, sb);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
  }

  initParticles() {
    const gl = this.gl;
    this.particles = [];
    this.instPosSize = new Float32Array(MAX_PARTICLES * 4);
    this.instColor = new Float32Array(MAX_PARTICLES * 4);

    this.partVAO = gl.createVertexArray();
    gl.bindVertexArray(this.partVAO);

    const q = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, q);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -0.5,-0.5,0, 0.5,-0.5,0, 0.5,0.5,0,
      -0.5,-0.5,0, 0.5,0.5,0, -0.5,0.5,0
    ]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

    this.partPosBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.partPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.instPosSize.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 1);

    this.partColBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.partColBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.instColor.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(2, 1);

    gl.bindVertexArray(null);
  }

  applyQuality(settings) {
    this.settings = settings;
    this.quality = QUALITY_PRESETS[settings.quality] || QUALITY_PRESETS.high;
    this.rebuildTargets(true);
  }

  rebuildTargets(force = false) {
    const gl = this.gl;
    const scale = clamp((window.devicePixelRatio || 1) * this.quality.dprScale * (this.settings.resScale || 1), 0.5, 2.0);
    const w = Math.max(320, Math.floor(this.canvas.clientWidth * scale));
    const h = Math.max(240, Math.floor(this.canvas.clientHeight * scale));
    const sh = this.quality.shadowSize;

    if (!force && w === this.width && h === this.height && sh === this.shadowSize) return;
    this.width = w;
    this.height = h;
    this.canvas.width = w;
    this.canvas.height = h;

    if (sh !== this.shadowSize) {
      this.shadowSize = sh;
      if (this.shadowTex) gl.deleteTexture(this.shadowTex);
      if (this.shadowFBO) gl.deleteFramebuffer(this.shadowFBO);
      this.shadowTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, sh, sh, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.shadowFBO = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFBO);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
      gl.drawBuffers([gl.NONE]);
      gl.readBuffer(gl.NONE);
    }

    if (this.sceneTex) gl.deleteTexture(this.sceneTex);
    if (this.sceneDepthRB) gl.deleteRenderbuffer(this.sceneDepthRB);
    if (this.sceneFBO) gl.deleteFramebuffer(this.sceneFBO);

    this.sceneTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    this.sceneDepthRB = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.sceneDepthRB);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);

    this.sceneFBO = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFBO);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.sceneTex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.sceneDepthRB);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  spawnParticle(pos, vel, color, size = 0.22, life = 0.65, gravity = -3.0) {
    const cap = Math.floor(MAX_PARTICLES * clamp(this.quality.particles, 0.2, 1.0));
    if (this.particles.length >= cap) return;
    this.particles.push({
      x: pos[0], y: pos[1], z: pos[2],
      vx: vel[0], vy: vel[1], vz: vel[2],
      r: color[0], g: color[1], b: color[2], a: color[3] ?? 1,
      size, life, maxLife: life, gravity
    });
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
    }
  }

  beginFrame(camPos, camTarget, fovDeg, dt, focusPos = [0, 0, 0]) {
    this.time += dt;
    this.rebuildTargets();
    this.drawQueue.length = 0;
    this.waterQueue.length = 0;
    this.pointLights.length = 0;
    this.camPos = camPos;

    const aspect = this.width / Math.max(1, this.height);
    mat4.perspective(this.projMat, (fovDeg * Math.PI) / 180, aspect, 0.2, this.quality.drawDistance + 40);
    mat4.lookAt(this.viewMat, camPos, camTarget, [0, 1, 0]);
    mat4.multiply(this.vpMat, this.projMat, this.viewMat);

    // Extract camera basis for particle billboards & sky view matrix without translation
    this.camRight = [this.viewMat[0], this.viewMat[4], this.viewMat[8]];
    this.camUp = [this.viewMat[1], this.viewMat[5], this.viewMat[9]];
    mat4.copy(this.viewRotMat, this.viewMat);
    this.viewRotMat[12] = this.viewRotMat[13] = this.viewRotMat[14] = 0;

    // Directional shadow frustum centered around player/focus
    const sunDir = this.envState.sunDir;
    const sunEye = [focusPos[0] + sunDir[0] * 35, focusPos[1] + sunDir[1] * 35, focusPos[2] + sunDir[2] * 35];
    const lView = mat4.lookAt(mat4.create(), sunEye, focusPos, [0, 1, 0]);
    const lProj = mat4.ortho(mat4.create(), -28, 28, -28, 28, 2, 95);
    mat4.multiply(this.lightVPMat, lProj, lView);
  }

  addPointLight(pos, color) {
    if (this.pointLights.length < 4) this.pointLights.push({ pos, color });
  }

  drawMesh(meshName, modelMat, matOpts = {}) {
    this.drawQueue.push({
      meshName,
      modelMat: new Float32Array(modelMat),
      tex: matOpts.tex || "white",
      color: matOpts.color || [1, 1, 1, 1],
      roughness: matOpts.roughness ?? 0.65,
      metallic: matOpts.metallic ?? 0.05,
      emissive: matOpts.emissive || [0, 0, 0],
      subsurface: matOpts.subsurface ?? 0.0,
      normalStrength: matOpts.normalStrength ?? 0.85,
      animeShade: matOpts.animeShade ? 1.0 : 0.0,
      outline: Boolean(matOpts.outline),
      outlineWidth: matOpts.outlineWidth ?? 0.014,
      uvScale: matOpts.uvScale || [1, 1],
      transparent: Boolean(matOpts.transparent || (matOpts.color && matOpts.color[3] < 0.99)),
      castShadow: matOpts.castShadow !== false
    });
  }

  drawWater(modelMat) {
    this.waterQueue.push(new Float32Array(modelMat));
  }

  endFrame() {
    const gl = this.gl;
    const env = this.envState;
    const useShadows = this.quality.shadows;
    const usePost = this.quality.postProcess;

    // 1. Shadow pass
    if (useShadows) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFBO);
      gl.viewport(0, 0, this.shadowSize, this.shadowSize);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.useProgram(this.progShadow);
      gl.uniformMatrix4fv(this.uShadow.uLightVP, false, this.lightVPMat);

      for (const item of this.drawQueue) {
        if (!item.castShadow || item.transparent) continue;
        const m = this.meshes.get(item.meshName);
        gl.uniformMatrix4fv(this.uShadow.uModel, false, item.modelMat);
        gl.bindVertexArray(m.vao);
        gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
      }
    }

    // 2. Main Scene Pass (into FBO if postProcess enabled, else default FB)
    gl.bindFramebuffer(gl.FRAMEBUFFER, usePost ? this.sceneFBO : null);
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(env.fogColor[0], env.fogColor[1], env.fogColor[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);

    // Sky Dome
    gl.depthFunc(gl.LEQUAL);
    gl.cullFace(gl.FRONT);
    gl.useProgram(this.progSky);
    gl.uniformMatrix4fv(this.uSky.uViewRot, false, this.viewRotMat);
    gl.uniformMatrix4fv(this.uSky.uProj, false, this.projMat);
    gl.uniform3fv(this.uSky.uSkyTop, env.skyTop);
    gl.uniform3fv(this.uSky.uSkyHorizon, env.skyHorizon);
    gl.uniform3fv(this.uSky.uSunDir, env.sunDir);
    gl.uniform3fv(this.uSky.uSunColor, env.sunColor);
    gl.uniform1f(this.uSky.uTime, this.time);
    gl.bindVertexArray(this.skyVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 36);
    gl.cullFace(gl.BACK);
    gl.depthFunc(gl.LESS);

    // PBR Opaque Pass
    gl.useProgram(this.progPBR);
    gl.uniformMatrix4fv(this.uPBR.uVP, false, this.vpMat);
    gl.uniformMatrix4fv(this.uPBR.uLightVP, false, this.lightVPMat);
    gl.uniform3fv(this.uPBR.uCamPos, this.camPos);
    gl.uniform3fv(this.uPBR.uSunDir, env.sunDir);
    gl.uniform3fv(this.uPBR.uSunColor, env.sunColor);
    gl.uniform3fv(this.uPBR.uAmbientSky, env.ambientSky);
    gl.uniform3fv(this.uPBR.uAmbientGround, env.ambientGround);
    gl.uniform3fv(this.uPBR.uFogColor, env.fogColor);
    gl.uniform1f(this.uPBR.uFogDensity, env.fogDensity);
    gl.uniform1i(this.uPBR.uUseShadows, useShadows ? 1 : 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.uniform1i(this.uPBR.uShadowMap, 1);
    gl.uniform1i(this.uPBR.uTex, 0);
    gl.uniform1i(this.uPBR.uNormalMap, 2);

    gl.uniform1i(this.uPBR.uPointCount, this.pointLights.length);
    for (let i = 0; i < this.pointLights.length; i++) {
      gl.uniform3fv(this.uPBR[`uPointPos[${i}]`], this.pointLights[i].pos);
      gl.uniform3fv(this.uPBR[`uPointColor[${i}]`], this.pointLights[i].color);
    }

    const renderQueueItem = (item) => {
      const m = this.meshes.get(item.meshName);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.textures.get(item.tex));
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, this.textures.getNormal(item.tex));
      gl.uniformMatrix4fv(this.uPBR.uModel, false, item.modelMat);
      gl.uniform2fv(this.uPBR.uUVScale, item.uvScale);
      gl.uniform4fv(this.uPBR.uBaseColor, item.color);
      gl.uniform1f(this.uPBR.uRoughness, item.roughness);
      gl.uniform1f(this.uPBR.uMetallic, item.metallic);
      gl.uniform3fv(this.uPBR.uEmissive, item.emissive);
      gl.uniform1f(this.uPBR.uSubsurface, item.subsurface);
      gl.uniform1f(this.uPBR.uNormalStrength, item.normalStrength);
      gl.uniform1f(this.uPBR.uAnimeShade, item.animeShade);
      gl.bindVertexArray(m.vao);
      gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
    };

    gl.disable(gl.BLEND);
    for (const item of this.drawQueue) {
      if (!item.transparent) renderQueueItem(item);
    }

    // 3D Anime Inverted-Hull Ink Outlines
    gl.useProgram(this.progOutline);
    gl.uniformMatrix4fv(this.uOutline.uVP, false, this.vpMat);
    gl.uniform4f(this.uOutline.uOutlineColor, 0.11, 0.07, 0.13, 1.0);
    gl.cullFace(gl.FRONT);
    for (const item of this.drawQueue) {
      if (!item.outline || item.transparent) continue;
      const m = this.meshes.get(item.meshName);
      gl.uniformMatrix4fv(this.uOutline.uModel, false, item.modelMat);
      gl.uniform1f(this.uOutline.uOutlineWidth, item.outlineWidth);
      gl.bindVertexArray(m.vao);
      gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
    }
    gl.cullFace(gl.BACK);

    // Water / Lava surfaces
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    if (this.waterQueue.length > 0) {
      gl.useProgram(this.progWater);
      gl.uniformMatrix4fv(this.uWater.uVP, false, this.vpMat);
      gl.uniform1f(this.uWater.uTime, this.time);
      gl.uniform3fv(this.uWater.uCamPos, this.camPos);
      gl.uniform3fv(this.uWater.uSunDir, env.sunDir);
      gl.uniform3fv(this.uWater.uWaterColor, env.waterColor);
      gl.uniform3fv(this.uWater.uSkyColor, env.skyTop);
      gl.uniform3fv(this.uWater.uFogColor, env.fogColor);
      gl.uniform1f(this.uWater.uFogDensity, env.fogDensity);
      gl.uniform1i(this.uWater.uIsLava, env.isLava ? 1 : 0);
      gl.uniform1i(this.uWater.uUseReflections, this.quality.waterReflections ? 1 : 0);
      const pm = this.meshes.get("plane");
      gl.bindVertexArray(pm.vao);
      for (const wm of this.waterQueue) {
        gl.uniformMatrix4fv(this.uWater.uModel, false, wm);
        gl.drawElements(gl.TRIANGLES, pm.count, gl.UNSIGNED_SHORT, 0);
      }
    }

    // Transparent PBR items (shield bubble, phase cloak)
    gl.useProgram(this.progPBR);
    gl.depthMask(false);
    for (const item of this.drawQueue) {
      if (item.transparent) renderQueueItem(item);
    }

    // Particles Pass
    if (this.particles.length > 0) {
      const count = this.particles.length;
      for (let i = 0; i < count; i++) {
        const p = this.particles[i];
        const aFrac = p.life / p.maxLife;
        this.instPosSize[i * 4] = p.x;
        this.instPosSize[i * 4 + 1] = p.y;
        this.instPosSize[i * 4 + 2] = p.z;
        this.instPosSize[i * 4 + 3] = p.size * (0.5 + 0.5 * aFrac);
        this.instColor[i * 4] = p.r;
        this.instColor[i * 4 + 1] = p.g;
        this.instColor[i * 4 + 2] = p.b;
        this.instColor[i * 4 + 3] = p.a * aFrac;
      }
      gl.useProgram(this.progPart);
      gl.uniformMatrix4fv(this.uPart.uVP, false, this.vpMat);
      gl.uniform3fv(this.uPart.uCamRight, this.camRight);
      gl.uniform3fv(this.uPart.uCamUp, this.camUp);
      gl.bindVertexArray(this.partVAO);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.partPosBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.instPosSize.subarray(0, count * 4));
      gl.bindBuffer(gl.ARRAY_BUFFER, this.partColBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.instColor.subarray(0, count * 4));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, count);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    // 3. Post-Process Pass (ACES ToneMap + Radial Motion Blur + Vignette)
    if (usePost) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.width, this.height);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(this.progPost);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
      gl.uniform1i(this.uPost.uSceneTex, 0);
      gl.uniform1f(this.uPost.uMotionBlur, this.motionBlur);
      gl.uniform1f(this.uPost.uVignette, this.vignette);
      gl.uniform3fv(this.uPost.uTint, this.screenTint);
      gl.bindVertexArray(this.quadVAO);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.bindVertexArray(null);
  }
}

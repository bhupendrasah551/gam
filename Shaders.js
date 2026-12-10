// GLSL ES 3.00 Next-Gen PBR Shaders: Normal Mapping, IBL Sky Reflections, SSS Skin Wrap, Volumetric Horizon Sky, ACES Bloom

export const SHADOW_VS = `#version 300 es
layout(location = 0) in vec3 aPosition;
uniform mat4 uLightVP;
uniform mat4 uModel;
void main() {
  gl_Position = uLightVP * uModel * vec4(aPosition, 1.0);
}`;

export const SHADOW_FS = `#version 300 es
precision mediump float;
void main() {}`;

export const PBR_VS = `#version 300 es
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUV;

uniform mat4 uVP;
uniform mat4 uModel;
uniform mat4 uLightVP;
uniform vec2 uUVScale;

out vec3 vWorldPos;
out vec3 vNormal;
out vec2 vUV;
out vec4 vLightPos;

void main() {
  vec4 wp = uModel * vec4(aPosition, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(uModel) * aNormal);
  vUV = aUV * uUVScale;
  vLightPos = uLightVP * wp;
  gl_Position = uVP * wp;
}`;

export const PBR_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vNormal;
in vec2 vUV;
in vec4 vLightPos;

uniform sampler2D uTex;
uniform sampler2D uNormalMap;
uniform sampler2D uShadowMap;
uniform bool uUseShadows;

uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uAmbientSky;
uniform vec3 uAmbientGround;
uniform vec3 uFogColor;
uniform float uFogDensity;

uniform vec4 uBaseColor;
uniform float uMetallic;
uniform float uRoughness;
uniform vec3 uEmissive;
uniform float uSubsurface;
uniform float uNormalStrength;
uniform float uAnimeShade;

uniform vec3 uPointPos[4];
uniform vec3 uPointColor[4];
uniform int uPointCount;

out vec4 fragColor;

const float PI = 3.14159265;

vec3 perturbNormal(vec3 N, vec3 p, vec2 uv) {
  if (uNormalStrength <= 0.001) return N;
  vec3 mapN = texture(uNormalMap, uv).xyz * 2.0 - 1.0;
  mapN.xy *= uNormalStrength;
  vec3 q0 = dFdx(p);
  vec3 q1 = dFdy(p);
  vec2 st0 = dFdx(uv);
  vec2 st1 = dFdy(uv);
  vec3 S = normalize(q0 * st1.t - q1 * st0.t);
  vec3 T = normalize(-q0 * st1.s + q1 * st0.s);
  vec3 N2 = normalize(N);
  if (dot(S, S) < 0.0001 || dot(T, T) < 0.0001) return N2;
  mat3 TBN = mat3(S, T, N2);
  return normalize(TBN * mapN);
}

float shadowFactor(vec4 lightPos, vec3 n, vec3 l) {
  if (!uUseShadows) return 1.0;
  vec3 proj = lightPos.xyz / lightPos.w * 0.5 + 0.5;
  if (proj.z > 1.0 || proj.x < 0.0 || proj.x > 1.0 || proj.y < 0.0 || proj.y > 1.0) return 1.0;
  float bias = max(0.0022 * (1.0 - dot(n, l)), 0.0007);
  vec2 texel = 1.0 / vec2(textureSize(uShadowMap, 0));
  float shadow = 0.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      float d = texture(uShadowMap, proj.xy + vec2(x, y) * texel).r;
      shadow += (proj.z - bias > d) ? 0.18 : 1.0;
    }
  }
  return shadow / 9.0;
}

vec3 evalPBR(vec3 N, vec3 V, vec3 L, vec3 radiance, vec3 albedo, float metallic, float roughness, float sss) {
  vec3 H = normalize(V + L);
  float rawNdotL = dot(N, L);
  float NdotL = max(rawNdotL, 0.0);
  float NdotV = max(dot(N, V), 0.001);
  float NdotH = max(dot(N, H), 0.0);
  float VdotH = max(dot(V, H), 0.0);

  vec3 F0 = mix(vec3(0.04), albedo, metallic);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - VdotH, 5.0);

  float a = max(0.05, roughness * roughness);
  float a2 = a * a;
  float denom = (NdotH * NdotH * (a2 - 1.0) + 1.0);
  float D = a2 / (PI * denom * denom);

  float k = (roughness + 1.0);
  k = (k * k) / 8.0;
  float G = (NdotV / (NdotV * (1.0 - k) + k)) * (max(NdotL, 0.001) / (max(NdotL, 0.001) * (1.0 - k) + k));

  vec3 spec = (D * F * G) / max(4.0 * NdotV * max(NdotL, 0.001), 0.001);
  vec3 kD = (1.0 - F) * (1.0 - metallic);

  // Soft wrap diffuse for realistic human skin subsurface scattering
  float wrap = max(0.0, (rawNdotL + sss * 0.55) / (1.0 + sss * 0.55));
  vec3 sssTint = vec3(1.0, 0.42, 0.28) * sss * max(0.0, 0.5 - rawNdotL) * 0.35;
  return (kD * albedo / PI) * radiance * (NdotL + wrap * sss * 0.35) + (spec * NdotL + sssTint) * radiance;
}

void main() {
  vec4 texSample = texture(uTex, vUV);
  vec3 rawCol = texSample.rgb * uBaseColor.rgb;
  vec3 albedo = uAnimeShade > 0.5 ? rawCol : pow(rawCol, vec3(1.12));
  vec3 geomN = normalize(vNormal);
  vec3 N = uAnimeShade > 0.5 ? geomN : perturbNormal(geomN, vWorldPos, vUV);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(uSunDir);

  if (uAnimeShade > 0.5) {
    // Crisp 3D Anime Cel-Shading (clean 2-tone ramp + warm shadow tint + anime rim + hair/eye spec)
    float ndl = dot(N, L) * 0.5 + 0.5;
    float toon = smoothstep(0.42, 0.54, ndl);
    vec3 shadowTint = mix(vec3(0.66, 0.62, 0.78), vec3(0.78, 0.74, 0.85), N.y * 0.5 + 0.5);
    vec3 lit = albedo * mix(shadowTint, vec3(1.12, 1.09, 1.04), toon);
    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.4) * smoothstep(0.25, 0.75, ndl);
    vec3 H = normalize(V + L);
    float spec = smoothstep(0.86, 0.94, max(dot(N, H), 0.0)) * (1.0 - uRoughness) * 0.65;
    vec3 animeCol = lit + uSunColor * (rim * 0.42 + spec) + uEmissive;
    fragColor = vec4(animeCol, uBaseColor.a * texSample.a);
    return;
  }

  float sh = shadowFactor(vLightPos, geomN, L);
  vec3 direct = evalPBR(N, V, L, uSunColor * 2.55, albedo, uMetallic, uRoughness, uSubsurface) * sh;

  // Dynamic point lights (torches, lava, crystals, shield)
  vec3 pointSum = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    if (i >= uPointCount) break;
    vec3 toL = uPointPos[i] - vWorldPos;
    float dist = length(toL);
    float att = 1.0 / (1.0 + 0.12 * dist + 0.038 * dist * dist);
    pointSum += evalPBR(N, V, toL / max(dist, 0.001), uPointColor[i] * 3.4 * att, albedo, uMetallic, uRoughness, uSubsurface);
  }

  // Procedural Sky/Ground IBL + Fresnel Grazing Reflection
  vec3 R = reflect(-V, N);
  float hemi = N.y * 0.5 + 0.5;
  vec3 envDiffuse = mix(uAmbientGround, uAmbientSky, hemi);
  vec3 envSpecColor = mix(uAmbientGround * 0.6, uAmbientSky * 1.45, clamp(R.y * 0.5 + 0.5, 0.0, 1.0));
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.0);
  vec3 F0 = mix(vec3(0.04), albedo, uMetallic);
  vec3 iblSpec = envSpecColor * mix(F0, vec3(1.0), fresnel * (1.0 - uRoughness)) * (1.0 - uRoughness * 0.78) * 0.55;

  // Ground contact AO & rim backlight for cinematic separation
  float contactAO = smoothstep(-0.1, 0.85, vWorldPos.y) * 0.25 + 0.75;
  float backRim = pow(1.0 - max(dot(N, V), 0.0), 3.2) * max(0.0, dot(-L, V) * 0.5 + 0.5);
  vec3 color = envDiffuse * albedo * 0.62 * contactAO + direct + pointSum + iblSpec + uEmissive + backRim * uSunColor * 0.34;

  // Subtle distance atmospheric haze (keeps foreground & midground crystal clear)
  float distCam = length(uCamPos - vWorldPos);
  float fogAmt = 1.0 - exp(-pow(max(0.0, distCam - 10.0) * uFogDensity * 0.75, 1.45));
  color = mix(color, uFogColor, clamp(fogAmt, 0.0, 0.88));

  fragColor = vec4(color, uBaseColor.a * texSample.a);
}`;

export const WATER_VS = `#version 300 es
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUV;
uniform mat4 uVP;
uniform mat4 uModel;
uniform float uTime;
out vec3 vWorldPos;
out vec2 vUV;
void main() {
  vec4 wp = uModel * vec4(aPosition, 1.0);
  wp.y += sin(wp.x * 1.4 + uTime * 2.8) * 0.05 + cos(wp.z * 1.1 - uTime * 2.2) * 0.05;
  vWorldPos = wp.xyz;
  vUV = aUV;
  gl_Position = uVP * wp;
}`;

export const WATER_FS = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec2 vUV;
uniform float uTime;
uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uWaterColor;
uniform vec3 uSkyColor;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform bool uIsLava;
uniform bool uUseReflections;
out vec4 fragColor;

void main() {
  float w1 = sin(vWorldPos.x * 2.1 + uTime * 3.1) * cos(vWorldPos.z * 1.7 - uTime * 2.5);
  float w2 = sin(vWorldPos.x * 4.3 - uTime * 2.2) * sin(vWorldPos.z * 3.8 + uTime * 3.6);
  vec3 N = normalize(vec3((w1 + w2) * 0.16, 1.0, (w1 - w2) * 0.16));
  vec3 V = normalize(uCamPos - vWorldPos);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

  vec3 col;
  if (uIsLava) {
    float flow = sin(vWorldPos.z * 0.7 - uTime * 1.8 + w1 * 2.0) * 0.5 + 0.5;
    col = mix(vec3(0.28, 0.04, 0.01), vec3(1.55, 0.5, 0.06), flow * 0.75 + fresnel * 0.25);
  } else {
    vec3 R = reflect(-V, N);
    float spec = pow(max(dot(R, normalize(uSunDir)), 0.0), 72.0);
    vec3 refl = uUseReflections ? mix(uWaterColor * 0.75, uSkyColor * 1.25, fresnel) : uWaterColor;
    float foam = smoothstep(0.55, 0.92, abs(w1 + w2) * 0.6);
    col = refl + vec3(1.0, 0.95, 0.85) * spec * 1.45 + vec3(0.55) * foam * 0.3;
  }

  float distCam = length(uCamPos - vWorldPos);
  float fogAmt = 1.0 - exp(-pow(max(0.0, distCam - 10.0) * uFogDensity * 0.75, 1.45));
  col = mix(col, uFogColor, clamp(fogAmt, 0.0, 0.88));
  fragColor = vec4(col, uIsLava ? 1.0 : 0.88);
}`;

export const SKY_VS = `#version 300 es
layout(location = 0) in vec3 aPosition;
uniform mat4 uViewRot;
uniform mat4 uProj;
out vec3 vDir;
void main() {
  vDir = aPosition;
  vec4 p = uProj * uViewRot * vec4(aPosition, 1.0);
  gl_Position = p.xyww;
}`;

export const SKY_FS = `#version 300 es
precision highp float;
in vec3 vDir;
uniform vec3 uSkyTop;
uniform vec3 uSkyHorizon;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uTime;
out vec4 fragColor;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
}

void main() {
  vec3 dir = normalize(vDir);
  float h = clamp(dir.y * 0.95 + 0.08, 0.0, 1.0);
  vec3 col = mix(uSkyHorizon, uSkyTop, pow(h, 0.58));

  vec3 sDir = normalize(uSunDir);
  float sunDot = max(dot(dir, sDir), 0.0);
  col += uSunColor * (pow(sunDot, 16.0) * 0.45 + pow(sunDot, 320.0) * 2.2);

  // Layered volumetric-style clouds
  if (dir.y > 0.02) {
    vec2 cuv = dir.xz / (dir.y + 0.18) * 1.4 + vec2(uTime * 0.015, uTime * 0.008);
    float fbm = noise(cuv) * 0.55 + noise(cuv * 2.2) * 0.3 + noise(cuv * 4.5) * 0.15;
    float cloudMask = smoothstep(0.48, 0.78, fbm) * smoothstep(0.02, 0.25, dir.y);
    vec3 cloudCol = mix(uSkyHorizon * 1.15, uSunColor * 1.25, pow(sunDot, 4.0) * 0.5 + 0.35);
    col = mix(col, cloudCol, cloudMask * 0.55);
  }

  // Procedural distant mountain range silhouette on horizon
  float az = atan(dir.x, dir.z);
  float mtn = 0.055 + sin(az * 5.0) * 0.03 + cos(az * 11.0) * 0.016 + sin(az * 23.0) * 0.008;
  if (dir.y < mtn) {
    float depth = clamp((mtn - dir.y) * 18.0, 0.0, 1.0);
    vec3 mtnCol = mix(uSkyHorizon * 0.65, uSkyTop * 0.25, depth);
    col = mix(col, mtnCol, 0.82);
  }

  fragColor = vec4(col, 1.0);
}`;

export const POST_VS = `#version 300 es
layout(location = 0) in vec2 aPos;
out vec2 vUV;
void main() {
  vUV = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

export const POST_FS = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uSceneTex;
uniform float uMotionBlur;
uniform float uVignette;
uniform vec3 uTint;
out vec4 fragColor;

vec3 acesToneMap(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  vec2 center = vec2(0.5, 0.46);
  vec2 dir = vUV - center;
  float rad = length(dir);

  vec3 col = texture(uSceneTex, vUV).rgb;
  if (uMotionBlur > 0.002) {
    vec3 acc = col;
    float strength = uMotionBlur * rad * 0.045;
    for (int i = 1; i <= 5; i++) {
      acc += texture(uSceneTex, vUV - dir * (float(i) * strength)).rgb;
    }
    col = acc / 6.0;
  }

  // Subtle highlight bloom glow
  vec2 px = vec2(0.0028);
  vec3 bloom = max(vec3(0.0), texture(uSceneTex, vUV + vec2(px.x, 0.0)).rgb - 0.85)
             + max(vec3(0.0), texture(uSceneTex, vUV - vec2(px.x, 0.0)).rgb - 0.85)
             + max(vec3(0.0), texture(uSceneTex, vUV + vec2(0.0, px.y)).rgb - 0.85)
             + max(vec3(0.0), texture(uSceneTex, vUV - vec2(0.0, px.y)).rgb - 0.85);
  col += bloom * 0.14;

  col = acesToneMap(col * 1.12);
  col = pow(col, vec3(1.0 / 2.15));

  float vig = smoothstep(0.96, 0.32, rad) * 0.34 + 0.66;
  col *= mix(1.0, vig, uVignette);
  col = mix(col, uTint, 0.14 * length(uTint));

  fragColor = vec4(col, 1.0);
}`;

export const OUTLINE_VS = `#version 300 es
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
uniform mat4 uVP;
uniform mat4 uModel;
uniform float uOutlineWidth;
void main() {
  vec4 wp = uModel * vec4(aPosition, 1.0);
  vec3 wn = normalize(mat3(uModel) * aNormal);
  wp.xyz += wn * uOutlineWidth;
  gl_Position = uVP * wp;
}`;

export const OUTLINE_FS = `#version 300 es
precision mediump float;
uniform vec4 uOutlineColor;
out vec4 fragColor;
void main() {
  fragColor = uOutlineColor;
}`;

export const PARTICLE_VS = `#version 300 es
layout(location = 0) in vec3 aQuad;
layout(location = 1) in vec4 aInstPosSize;
layout(location = 2) in vec4 aInstColor;
uniform mat4 uVP;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
out vec4 vColor;
out vec2 vLocal;
void main() {
  vec3 wp = aInstPosSize.xyz + (uCamRight * aQuad.x + uCamUp * aQuad.y) * aInstPosSize.w;
  vColor = aInstColor;
  vLocal = aQuad.xy;
  gl_Position = uVP * vec4(wp, 1.0);
}`;

export const PARTICLE_FS = `#version 300 es
precision mediump float;
in vec4 vColor;
in vec2 vLocal;
out vec4 fragColor;
void main() {
  float d = length(vLocal);
  float alpha = smoothstep(0.5, 0.08, d) * vColor.a;
  if (alpha < 0.01) discard;
  fragColor = vec4(vColor.rgb, alpha);
}`;

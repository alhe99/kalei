// Shaders del muro (GLSL ES 3.00 vía ShaderMaterial).

export const FULLSCREEN_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Caleidoscopio vivo: dobla el plano en N espejos y samplea la foto en foco.
export const BACKDROP_FRAG = /* glsl */ `
  uniform sampler2D uTexA;
  uniform sampler2D uTexB;
  uniform float uHasA;
  uniform float uMix;
  uniform float uTime;
  uniform float uPulse;
  uniform float uEnergy;
  uniform vec2 uRes;
  uniform vec3 uTint;
  uniform vec3 uPal[6];
  varying vec2 vUv;

  #define TAU 6.28318530718

  vec2 mirrorUv(vec2 u) { return abs(mod(u + 1.0, 2.0) - 1.0); }

  vec3 pal(float x) {
    x = fract(x) * 6.0;
    int i = int(floor(x));
    return mix(uPal[i], uPal[(i + 1) % 6], smoothstep(0.0, 1.0, fract(x)));
  }

  void main() {
    vec2 p = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
    float t = uTime;
    float r0 = length(p);

    float rot = t * 0.025;
    float c = cos(rot), s = sin(rot);
    vec2 q = mat2(c, -s, s, c) * p;
    q *= 1.25 + 0.18 * sin(t * 0.09) - uPulse * 0.4;

    float seg = TAU / 8.0;
    float r = length(q);
    float af = abs(mod(atan(q.y, q.x), seg) - seg * 0.5);
    vec2 k = vec2(cos(af), sin(af)) * r;

    vec2 drift = vec2(t * 0.012, sin(t * 0.05) * 0.2);
    vec2 uv = mirrorUv(k * 0.75 + vec2(0.2, 0.15) + drift);
    vec3 photo = mix(texture(uTexA, uv).rgb, texture(uTexB, uv).rgb, uMix);
    vec3 proc = pal(r * 0.35 - t * 0.02 + af * 1.5) * (0.3 + 0.25 * sin(r * 9.0 - t * 0.6));
    vec3 col = mix(proc, photo, uHasA);

    float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = max(mix(vec3(l), col, 1.35), 0.0);

    // líneas de plomo entre facetas, como vitral
    float edge = min(af, seg * 0.5 - af) * r;
    float line = 1.0 - smoothstep(0.0, 0.006 + 0.004 * r, edge);
    vec3 lineCol = pal(r * 0.25 + t * 0.03) * 1.6;
    float ring = smoothstep(0.985, 1.0, sin(r * 6.0 - t * 0.35)) * 0.6;

    col = mix(col, col * (uTint * 1.4 + 0.2), 0.3 * uEnergy);
    float vig = smoothstep(1.25, 0.15, r0);
    col *= mix(0.22, 0.5, vig) * (1.0 + uEnergy * 0.5);
    col += (line * 0.22 + ring * 0.1) * lineCol * (0.6 + uEnergy);
    col += uTint * uPulse * 0.9 * smoothstep(1.0, 0.0, r0);

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

// Fragmentos triangulares que vuelan en espiral y arman la foto nueva.
export const SHARD_VERT = /* glsl */ `
  uniform float uProgress;
  uniform vec2 uSize;
  attribute vec3 aCenter;
  attribute vec4 aRand;
  varying vec2 vUv;
  varying float vP;

  vec3 rotAxis(vec3 v, vec3 k, float a) {
    float c = cos(a), s = sin(a);
    return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c);
  }

  void main() {
    float delay = aRand.x * 0.35 + length(aCenter.xy) * 0.5;
    float p = clamp(uProgress * 1.75 - delay, 0.0, 1.0);
    p = 1.0 - pow(1.0 - p, 4.0);
    float inv = 1.0 - p;

    vec3 local = position - aCenter;
    vec3 axis = normalize(aRand.yzw - 0.5 + vec3(0.001));
    local = rotAxis(local, axis, inv * (aRand.x - 0.5) * 14.0);
    local *= 1.0 + inv * 0.8;

    vec2 dir = normalize(aCenter.xy + (aRand.yz - 0.5) * 0.8 + vec2(0.0001));
    vec2 cxy = aCenter.xy + dir * inv * (1.2 + aRand.w * 2.2);
    float sw = inv * 2.4;
    cxy = mat2(cos(sw), -sin(sw), sin(sw), cos(sw)) * cxy;
    vec3 ctr = vec3(cxy, inv * (aRand.y * 2.2 - 0.8));

    vec3 p3 = ctr + local;
    vUv = uv;
    vP = p;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p3.xy * uSize, p3.z * uSize.y, 1.0);
  }
`;

export const SHARD_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uColor;
  uniform float uGlow;
  uniform float uOpacity;
  varying vec2 vUv;
  varying float vP;

  void main() {
    vec3 tex = texture(uMap, vUv).rgb;
    vec3 col = mix(tex, uColor * 2.6, smoothstep(0.0, 0.9, 1.0 - vP) * 0.9);
    col += uColor * uGlow * 0.9;
    gl_FragColor = vec4(col, uOpacity * smoothstep(0.0, 0.12, vP + 0.04));
    #include <colorspace_fragment>
  }
`;

// Explosión de chispas en forma de rombo cuando la foto termina de armarse.
export const BURST_VERT = /* glsl */ `
  uniform float uT;
  uniform float uScale;
  uniform float uPR;
  attribute vec3 aDir;
  attribute vec3 aColor;
  attribute float aRand;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float tt = max(uT, 0.0);
    float life = tt / (1.2 + aRand * 1.3);
    vAlpha = uT < 0.0 ? 0.0 : clamp(1.0 - life, 0.0, 1.0);
    float d = (1.0 - exp(-tt * 2.5)) / 2.5;
    vec3 p = aDir * d * uScale * (1.5 + aRand * 3.0);
    p.y -= 0.05 * tt * tt * uScale;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = (6.0 + aRand * 14.0) * uPR * vAlpha * (10.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
    vColor = aColor;
  }
`;

export const BURST_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float a = 1.0 - smoothstep(0.3, 0.5, abs(c.x) + abs(c.y));
    gl_FragColor = vec4(vColor * 2.5, a * vAlpha);
  }
`;

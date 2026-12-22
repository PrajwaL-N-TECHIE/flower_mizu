// Every sentence is one instanced quad across our multi-lily bouquet (3 blooming lilies + 1 sealed bud).
// Supports 4 independent Bezier stems, staggered per-tepal breathing, backlit SSS translucency,
// and our 60/30/10 obsidian-plum / pearl-emerald / ruby-gold palette.

const vertex = /* glsl */ `
  attribute vec3 iPos0, iPos1, iTan0, iTan1, iNrm0, iNrm1, iHinge;
  attribute vec4 iUV, iShape, iFrom, iColor, iMeta;

  uniform float uTime, uGrow, uAssemble, uBudScale, uBloom, uLeaf, uLeafOpen, uSway;
  uniform vec3 uP0[4], uP1[4], uP2[4], uP3[4];

  varying vec2 vUv;
  varying vec4 vRect;
  varying vec3 vColor;
  varying float vVis, vFly;

  vec3 bezN(int idx, float t) {
    float s = 1.0 - t;
    vec3 a, b, c, d;
    if (idx == 0)      { a = uP0[0]; b = uP1[0]; c = uP2[0]; d = uP3[0]; }
    else if (idx == 1) { a = uP0[1]; b = uP1[1]; c = uP2[1]; d = uP3[1]; }
    else if (idx == 2) { a = uP0[2]; b = uP1[2]; c = uP2[2]; d = uP3[2]; }
    else               { a = uP0[3]; b = uP1[3]; c = uP2[3]; d = uP3[3]; }
    return s*s*s*a + 3.0*s*s*t*b + 3.0*s*t*t*c + t*t*t*d;
  }

  vec3 headBaseN(int idx) {
    if (idx == 0) return uP3[0];
    if (idx == 1) return uP3[1];
    if (idx == 2) return uP3[2];
    return uP3[3];
  }

  mat3 rotZX(float az, float ax) {
    float cz = cos(az), sz = sin(az), cx = cos(ax), sx = sin(ax);
    return mat3(cz, sz, 0., -sz, cz, 0., 0., 0., 1.) * mat3(1., 0., 0., 0., cx, sx, 0., -sx, cx);
  }

  void main() {
    float comp = iMeta.x;
    int stemIdx = int(floor(iMeta.w + 0.001));
    float phase = fract(iMeta.w);
    float seed = iColor.w;
    vUv = uv;
    vRect = iUV;
    vec2 p = position.xy;
    float len = iShape.x, h = iShape.y;

    // Stagger sister/lower/bud growth subtly behind the hero lily
    float sDelay = float(stemIdx) * 0.055;
    float sGrow = clamp((uGrow - sDelay) / max(0.2, 1.0 - sDelay), 0.0, 1.0);

    float local, uo;
    if (comp < 0.5) {                    // stem
      local = clamp((sGrow * 1.08 - iFrom.w) / 0.08, 0.0, 1.0);
      uo = 1.0;
    } else if (comp < 1.5) {             // lance leaves
      local = clamp((uLeaf - iFrom.w * 0.72) / 0.28, 0.0, 1.0);
      uo = smoothstep(0.0, 1.0, clamp((uLeafOpen - iMeta.y * 0.58) / 0.42, 0.0, 1.0));
    } else {                             // receptacle, tepals, stamens, anthers, pistil, bud
      local = clamp((uAssemble - iFrom.w * 0.94) / 0.06, 0.0, 1.0);
      uo = comp < 2.5 ? 1.0 : smoothstep(0.0, 1.0, clamp((uBloom - iMeta.y) / 0.28, 0.0, 1.0));
      // Subtle organic per-tepal breathing once open
      uo = clamp(uo + sin(uTime * 1.15 + phase * 6.2831 + float(stemIdx) * 1.9) * 0.022 * uSway * smoothstep(0.5, 1.0, uo), 0.0, 1.0);
    }

    // ---- unfold about hinge
    vec3 d0 = iPos0 - iHinge, d1 = iPos1 - iHinge;
    vec3 target = iHinge + normalize(mix(d0, d1, uo) + 1e-6) * mix(length(d0), length(d1), uo);
    vec3 T = normalize(mix(iTan0, iTan1, uo));
    vec3 N = normalize(mix(iNrm0, iNrm1, uo));
    N = normalize(N - dot(N, T) * T);

    // ---- each lily head rides its own Bezier stem tip
    float scale = 1.0;
    if (comp > 1.5) {
      vec3 hb = headBaseN(stemIdx);
      float sBud = clamp((uBudScale - sDelay * 0.6) / max(0.3, 1.0 - sDelay * 0.6), 0.16, 1.0);
      target = bezN(stemIdx, sGrow) + sBud * (target - hb);
      scale = sBud;
    }

    // ---- gentle breathing sway about the cluster base
    float sw = iMeta.z * uSway;
    float sOff = float(stemIdx) * 1.3;
    mat3 R = rotZX(sw * 0.025 * sin(uTime * 0.44 + sOff * 0.3), sw * 0.018 * sin(uTime * 0.34 + 1.3 + sOff * 0.2));
    target = R * target; T = R * T; N = R * N;
    vec3 B = cross(N, T);

    len *= scale; h *= scale;
    vec3 surf = T * (p.x * len) + B * (p.y * h)
              + N * (iShape.z * scale * 4.0 * p.x * p.x + iShape.w * scale * 4.0 * p.y * p.y);

    // ---- curved flight path from surrounding darkness into place
    float e = 1.0 - pow(1.0 - local, 3.0);
    vec3 O = target + iFrom.xyz;
    if (O.y < 0.2) O.y = 0.2 + fract(seed * 13.0);
    vec3 swirl = vec3(sin(seed * 81.0), 0.42 + cos(seed * 37.0) * 0.5, cos(seed * 53.0)) * 0.92;
    vec3 C = mix(O, target, 0.45) + swirl + cross(normalize(target - O + 1e-5), vec3(0.0, 1.0, 0.0)) * 1.1;
    vec3 pos = (1.0 - e) * (1.0 - e) * O + 2.0 * (1.0 - e) * e * C + e * e * target;

    vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 camUp    = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    float settle = smoothstep(0.55, 1.0, local);
    vec3 bill = (camRight * p.x * len + camUp * p.y * h) * mix(0.35, 1.0, e);
    vec3 wp = pos + mix(bill, surf, settle);

    vVis = smoothstep(0.02, 0.45, local);
    vFly = 1.0 - settle;

    // ---- cinematic 60/30/10 lighting: cool-plum shadow fill, warm pearl key, backlit SSS, molten gold anthers
    vec3 V = normalize(cameraPosition - wp);
    vec3 Lkey = normalize(vec3(-0.35, 0.85, -0.52));
    vec3 Lback = normalize(vec3(0.55, 0.45, 0.70));
    float diff = 0.55 * abs(dot(N, Lkey)) + 0.45 * max(dot(N, vec3(0.0, 1.0, 0.0)), 0.0);
    float sss = pow(max(0.0, dot(V, -Lback)), 2.2) * (0.35 + 0.65 * abs(dot(N, Lback)));
    float rim = pow(1.0 - abs(dot(N, V)), 2.8);
    float lum = dot(iColor.rgb, vec3(0.299, 0.587, 0.114));

    vec3 shadowTint = vec3(0.24, 0.17, 0.30);
    vec3 keyTint = vec3(1.04, 0.98, 0.99);
    vec3 base = iColor.rgb;

    float isGold = smoothstep(0.18, 0.52, base.r - base.b * 1.45) * smoothstep(0.22, 0.6, base.g);
    vec3 lit = base * (shadowTint + keyTint * (0.34 + 0.86 * diff));
    lit += base * vec3(1.12, 0.86, 0.94) * sss * 0.28 * step(1.5, comp);
    lit += mix(vec3(1.0, 0.85, 0.92), vec3(1.0, 0.86, 0.54), isGold) * rim * (0.14 + 0.16 * lum);
    lit += vec3(1.0, 0.72, 0.22) * isGold * (0.34 + 0.14 * sin(uTime * 1.9 + seed * 20.0));

    vColor = lit;
    if (wp.y < 0.0) vVis = 0.0;

    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }
`

const fragHead = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uAtlasSize;
  varying vec2 vUv;
  varying vec4 vRect;
  varying vec3 vColor;
  varying float vVis, vFly;
  vec2 atlasUv() {
    float x = gl_FrontFacing ? vUv.x : 1.0 - vUv.x;
    return vec2(mix(vRect.x, vRect.z, x), mix(vRect.y, vRect.w, vUv.y));
  }
`

export const solidVertex = vertex
export const solidFragment = fragHead + /* glsl */ `
  void main() {
    if (vVis < 0.002) discard;
    vec2 uv = atlasUv();
    float a = texture2D(uMap, uv).a;
    vec2 dx = dFdx(uv * uAtlasSize), dy = dFdy(uv * uAtlasSize);
    float lod = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
    a *= 1.0 + lod * 0.30;
    float th = mix(1.0, 0.40, vVis);
    float cov = smoothstep(th - 0.15, th + 0.15, a);
    if (cov < 0.01) discard;
    vec3 col = vColor * (1.0 + 0.48 * vFly) + vec3(1.0, 0.90, 0.72) * 0.12 * vFly;
    gl_FragColor = vec4(col, cov);
  }
`

export const glowVertex = vertex
export const glowFragment = fragHead + /* glsl */ `
  void main() {
    if (vFly < 0.01 || vVis < 0.01) discard;
    float halo = texture2D(uMap, atlasUv(), 2.5).a;
    gl_FragColor = vec4(vColor * halo * vFly * vVis * 0.42, 1.0);
  }
`

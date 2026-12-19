// Zhuldyz Tashbolat — crystal lens from l_o_parpeix_webgl1.html.
// Original WebGL 1 shaders run on the live Three.js frame. No screen capture,
// second WebGL context or fixed demo photograph is required.
export const crystal = Object.freeze({ clarityMix: 0.42, colorGuard: 4.2, volume: 1.60, refract: 0.65, frost: 0.35, bloom: 0.55, decay: 0.945 });

const PREC = 'precision highp float;\n';

const VERT_SRC = `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

// Предобработка softSceneTex в ЛИНЕЙНОМ цветовом пространстве (Linear sRGB fix)
const BLUR_LINEAR_FRAG_SRC = PREC + `
  varying vec2 vUv;
  uniform sampler2D uTex;
  uniform vec2 uDir;
  uniform float uFromSRGB;
  uniform float uToSRGB;

  vec3 toLinear(vec3 c) { return pow(max(c, vec3(0.0)), vec3(2.2)); }
  vec3 toSRGB(vec3 c)   { return pow(max(c, vec3(0.0)), vec3(1.0 / 2.2)); }

  vec3 sampleCol(vec2 uv) {
    vec3 c = texture2D(uTex, clamp(uv, 0.001, 0.999)).rgb;
    return uFromSRGB > 0.5 ? toLinear(c) : c;
  }

  void main() {
    vec3 sum = sampleCol(vUv) * 0.227027;
    sum += sampleCol(vUv + uDir * 1.384615) * 0.316216;
    sum += sampleCol(vUv - uDir * 1.384615) * 0.316216;
    sum += sampleCol(vUv + uDir * 3.230769) * 0.070270;
    sum += sampleCol(vUv - uDir * 3.230769) * 0.070270;
    if (uToSRGB > 0.5) sum = toSRGB(sum);
    gl_FragColor = vec4(clamp(sum, 0.0, 1.0), 1.0);
  }
`;

// Предобработка bloomTex: строгий порог только для САМЫХ СВЕТЛЫХ бликов в линейном пространстве
const BRIGHT_LINEAR_FRAG_SRC = PREC + `
  varying vec2 vUv;
  uniform sampler2D uTex;

  vec3 toLinear(vec3 c) { return pow(max(c, vec3(0.0)), vec3(2.2)); }
  vec3 toSRGB(vec3 c)   { return pow(max(c, vec3(0.0)), vec3(1.0 / 2.2)); }

  void main() {
    vec3 colLin = toLinear(texture2D(uTex, vUv).rgb);
    float lumaLin = dot(colLin, vec3(0.2126, 0.7152, 0.0722));
    float mask = smoothstep(0.70, 1.0, lumaLin);
    gl_FragColor = vec4(toSRGB(colLin * mask), 1.0);
  }
`;

// ПОСТОЯННЫЙ ПРОХОД 1: simShader (Ping-Pong, RGBA UNSIGNED_BYTE)
// R = плотность облака/линзы (m), GB = скорость (ZERO_V = 128/255), A = остаточный хвост (r)
const SIM_FRAG_SRC = PREC + `
  varying vec2 vUv;

  uniform sampler2D uPrev;
  uniform vec2 uTexel;
  uniform vec2 uMouse;
  uniform vec2 uPrevMouse;
  uniform vec2 uVelocity;
  uniform float uAspect;
  uniform float uVolume;
  uniform float uDecay;
  uniform float uDt;
  uniform float uTime;
  uniform float uDrawing;

  const float ZERO_V = 128.0 / 255.0;

  vec2 decodeVel(vec2 enc) {
    vec2 v = (enc - ZERO_V) / 0.49;
    if (abs(v.x) < 0.008) v.x = 0.0;
    if (abs(v.y) < 0.008) v.y = 0.0;
    return v;
  }

  vec2 encodeVel(vec2 v) {
    return clamp(v * 0.49 + ZERO_V, 0.0, 1.0);
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float distToSegment(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a;
    vec2 ba = b - a;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.000001), 0.0, 1.0);
    return length(pa - ba * h);
  }

  void main() {
    float stepFactor = clamp(uDt * 60.0, 0.25, 2.5);
    vec4 cur = texture2D(uPrev, vUv);
    vec2 vel = decodeVel(cur.gb);

    float n1 = valueNoise(vUv * 6.0 + vec2(0.0, uTime * 0.14)) - 0.5;
    float n2 = valueNoise(vUv * 6.0 + vec2(4.2, -uTime * 0.12)) - 0.5;
    vec2 drift = vec2(n1, n2) * 0.0014;
    vel.y += 0.010 * cur.r * stepFactor;

    vec2 advUv = clamp(vUv - (vel * 0.011 + drift) * stepFactor, 0.001, 0.999);

    // Двухкольцевая расширяющая диффузия для мягкого объёмного взмаха
    vec2 s1 = uTexel * 2.2;
    vec2 s2 = uTexel * 4.4;
    vec4 c  = texture2D(uPrev, advUv);
    vec4 r1 = (
      texture2D(uPrev, clamp(advUv + vec2( s1.x, 0.0), 0.001, 0.999)) +
      texture2D(uPrev, clamp(advUv - vec2( s1.x, 0.0), 0.001, 0.999)) +
      texture2D(uPrev, clamp(advUv + vec2(0.0,  s1.y), 0.001, 0.999)) +
      texture2D(uPrev, clamp(advUv - vec2(0.0,  s1.y), 0.001, 0.999))
    ) * 0.25;
    vec4 r2 = (
      texture2D(uPrev, clamp(advUv + vec2( s2.x,  s2.y), 0.001, 0.999)) +
      texture2D(uPrev, clamp(advUv + vec2(-s2.x,  s2.y), 0.001, 0.999)) +
      texture2D(uPrev, clamp(advUv + vec2( s2.x, -s2.y), 0.001, 0.999)) +
      texture2D(uPrev, clamp(advUv + vec2(-s2.x, -s2.y), 0.001, 0.999))
    ) * 0.25;

    vec4 diff = c * 0.34 + r1 * 0.42 + r2 * 0.24;

    float decayM = pow(uDecay, stepFactor);
    float decayR = pow(mix(uDecay, 0.990, 0.28), stepFactor);
    float m = max(0.0, diff.r * decayM - 0.0045 * stepFactor);
    float r = max(0.0, diff.a * decayR - 0.0032 * stepFactor);
    vec2 outVel = decodeVel(diff.gb) * pow(0.92, stepFactor);

    if (uDrawing > 0.5) {
      vec2 pA  = vec2(vUv.x * uAspect, vUv.y);
      vec2 mA  = vec2(uMouse.x * uAspect, uMouse.y);
      vec2 pmA = vec2(uPrevMouse.x * uAspect, uPrevMouse.y);
      float d = distToSegment(pA, pmA, mA);

      float speed = length(uVelocity);
      // Большой мягкий объём/площадь взмаха: 0.145–0.27 * uVolume
      float radius = mix(0.145, 0.270, smoothstep(0.0, 0.075, speed)) * uVolume;
      float falloff = clamp(1.0 - d / max(radius, 0.001), 0.0, 1.0);
      float splat = pow(falloff, 0.72);

      m = clamp(max(m, splat * 0.96), 0.0, 1.0);
      r = clamp(max(r, pow(falloff, 0.80) * 0.96), 0.0, 1.0);

      vec2 injVel = clamp(uVelocity * 12.0, vec2(-1.0), vec2(1.0));
      outVel = mix(outVel, injVel, clamp(splat * 0.72, 0.0, 1.0));
    }

    if (m < 0.004) {
      outVel = vec2(0.0);
    }

    gl_FragColor = vec4(m, encodeVel(outVel), r);
  }
`;

// ПОСТОЯННЫЙ ПРОХОД 2: широкий 13-tap Гауссов фильтр smoothShader
const SMOOTH_FRAG_SRC = PREC + `
  varying vec2 vUv;
  uniform sampler2D uSim;
  uniform vec2 uTexel;
  void main() {
    vec2 st = uTexel * 2.0;
    vec4 sum = texture2D(uSim, vUv) * 0.20;
    sum += texture2D(uSim, clamp(vUv + vec2( st.x,  0.0), 0.001, 0.999)) * 0.10;
    sum += texture2D(uSim, clamp(vUv - vec2( st.x,  0.0), 0.001, 0.999)) * 0.10;
    sum += texture2D(uSim, clamp(vUv + vec2( 0.0,  st.y), 0.001, 0.999)) * 0.10;
    sum += texture2D(uSim, clamp(vUv - vec2( 0.0,  st.y), 0.001, 0.999)) * 0.10;
    sum += texture2D(uSim, clamp(vUv + vec2( st.x,  st.y), 0.001, 0.999)) * 0.05;
    sum += texture2D(uSim, clamp(vUv + vec2(-st.x,  st.y), 0.001, 0.999)) * 0.05;
    sum += texture2D(uSim, clamp(vUv + vec2( st.x, -st.y), 0.001, 0.999)) * 0.05;
    sum += texture2D(uSim, clamp(vUv + vec2(-st.x, -st.y), 0.001, 0.999)) * 0.05;
    vec2 st2 = uTexel * 4.0;
    sum += texture2D(uSim, clamp(vUv + vec2( st2.x, 0.0), 0.001, 0.999)) * 0.05;
    sum += texture2D(uSim, clamp(vUv - vec2( st2.x, 0.0), 0.001, 0.999)) * 0.05;
    sum += texture2D(uSim, clamp(vUv + vec2( 0.0, st2.y), 0.001, 0.999)) * 0.05;
    sum += texture2D(uSim, clamp(vUv - vec2( 0.0, st2.y), 0.001, 0.999)) * 0.05;
    gl_FragColor = sum;
  }
`;

// ПОСТОЯННЫЙ ПРОХОД 3: compositeShader
const COMP_FRAG_SRC = PREC + `
  varying vec2 vUv;

  uniform sampler2D uScene;
  uniform sampler2D uSoftScene;
  uniform sampler2D uBloomTex;
  uniform sampler2D uTrail;

  uniform vec2 uResolution;
  uniform vec2 uSceneSize;
  uniform float uAspect;
  uniform float uTime;

  uniform float uClarityMix;
  uniform float uColorGuard;
  uniform float uRefract;
  uniform float uFrost;
  uniform float uBloom;
  uniform float uDebugMask;

  const float ZERO_V = 128.0 / 255.0;
  const float GOLDEN_ANGLE = 2.39996323;

  vec3 toLinear(vec3 c) { return pow(max(c, vec3(0.0)), vec3(2.2)); }
  vec3 toSRGB(vec3 c)   { return pow(max(c, vec3(0.0)), vec3(1.0 / 2.2)); }

  vec2 coverUv(vec2 uv, vec2 res, vec2 imgSize) {
    float s = max(res.x / max(imgSize.x, 1.0), res.y / max(imgSize.y, 1.0));
    vec2 scaled = imgSize * s;
    vec2 offset = (scaled - res) * 0.5;
    return (uv * res + offset) / scaled;
  }

  vec2 decodeVel(vec2 enc) {
    vec2 v = (enc - ZERO_V) / 0.49;
    if (abs(v.x) < 0.008) v.x = 0.0;
    if (abs(v.y) < 0.008) v.y = 0.0;
    return v;
  }

  float ign(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }

  vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
  }

  void main() {
    vec2 baseUv = clamp(coverUv(vUv, uResolution, uSceneSize), 0.001, 0.999);
    vec4 tr = texture2D(uTrail, vUv);
    float m = tr.r;
    float tail = tr.a;

    if (uDebugMask > 0.5) {
      gl_FragColor = vec4(m, tail * 0.8, length(decodeVel(tr.gb)), 1.0);
      return;
    }

    if (m < 0.002 && tail < 0.002) {
      gl_FragColor = texture2D(uScene, baseUv);
      return;
    }

    // Гладкие нормали по smoothFbo для стеклянного преломления
    vec2 delta = vec2(0.011 / max(uAspect, 0.5), 0.011);
    float mL = texture2D(uTrail, clamp(vUv - vec2(delta.x, 0.0), 0.001, 0.999)).r;
    float mR = texture2D(uTrail, clamp(vUv + vec2(delta.x, 0.0), 0.001, 0.999)).r;
    float mD = texture2D(uTrail, clamp(vUv - vec2(0.0, delta.y), 0.001, 0.999)).r;
    float mU = texture2D(uTrail, clamp(vUv + vec2(0.0, delta.y), 0.001, 0.999)).r;
    vec2 grad = vec2(mR - mL, mU - mD);
    float gradMag = length(grad);
    vec2 n = grad / max(gradMag, 0.001);

    // Жидкое преломление: refrUv = uv - n * uRefract * smoothstep(0.0, 0.7, m) * 0.042
    vec2 refrUv = clamp(baseUv - n * min(gradMag * 3.8, 1.0) * uRefract * smoothstep(0.0, 0.7, m) * 0.042, 0.001, 0.999);

    // Опорный центральный пиксель в линейном пространстве
    vec3 centerLin = toLinear(texture2D(uScene, refrUv).rgb);

    // Стохастический UV-джиттер (только смещение координат сэмплинга, БЕЗ аддитивного шума!)
    float edgeMask = smoothstep(0.02, 0.35, gradMag) + smoothstep(0.0, 0.5, tail) * (1.0 - smoothstep(0.35, 0.85, m));
    vec2 jitter = (hash22(gl_FragCoord.xy + floor(uTime * 10.0) * 0.37) - 0.5) * uFrost * 0.011 * clamp(edgeMask, 0.15, 1.0);

    // 24-точечный Bilateral Vogel-диск в линейном пространстве
    float jitterRot = ign(gl_FragCoord.xy) * 6.2831853;
    float vogelRad = (0.004 + 0.014 * m);
    vec3 accumLin = centerLin * 1.15;
    float weightSum = 1.15;

    for (int i = 0; i < 24; i++) {
      float fi = float(i);
      float rNorm = sqrt((fi + 0.5) / 24.0);
      float theta = fi * GOLDEN_ANGLE + jitterRot;
      vec2 off = vec2(cos(theta), sin(theta)) * rNorm * vogelRad;
      vec2 tapUv = clamp(refrUv + jitter + off, 0.001, 0.999);
      vec3 sampleLin = toLinear(texture2D(uScene, tapUv).rgb);

      float colorDist = length(sampleLin - centerLin);
      float w = exp(-colorDist * uColorGuard);
      accumLin += sampleLin * w;
      weightSum += w;
    }
    vec3 vogelLin = accumLin / max(weightSum, 0.0001);

    // Мягкий softSceneTex (уже в линейном пространстве) подмешиваем только при слабом uColorGuard
    vec3 softLin = toLinear(texture2D(uSoftScene, refrUv).rgb);
    float softMix = 0.22 * exp(-length(softLin - centerLin) * (uColorGuard * 0.75));
    vec3 glassLin = mix(vogelLin, softLin, softMix);

    float lumaG = dot(glassLin, vec3(0.2126, 0.7152, 0.0722));
    float satBoost = 1.0 + 0.08 * smoothstep(0.1, 0.85, m);
    glassLin = max(vec3(0.0), mix(vec3(lumaG), glassLin, satBoost));

    // Высокая прозрачность по умолчанию: blendFactor = clamp(m * uClarityMix, 0.0, 0.62)
    vec3 origLin = toLinear(texture2D(uScene, baseUv).rgb);
    float blendFactor = clamp(max(m, tail * 0.35) * uClarityMix, 0.0, 0.62);
    vec3 outLin = mix(origLin, glassLin, blendFactor);

    // Чистый солнечный Screen bloom только от ярчайших бликов (порог 0.70 в linear)
    vec3 bloomLin = toLinear(texture2D(uBloomTex, refrUv).rgb);
    float glow = uBloom * smoothstep(0.02, 0.65, m) * 0.75;
    vec3 warmWhite = vec3(1.0, 0.99, 0.965);
    outLin = 1.0 - (1.0 - clamp(outLin, 0.0, 1.0)) * (1.0 - clamp(bloomLin * warmWhite * glow, 0.0, 1.0));

    // Тонкий прозрачный блик мениска (Fresnel ridge) — только чистый солнечный свет
    float ridge = smoothstep(0.04, 0.26, gradMag) * (1.0 - smoothstep(0.26, 0.65, m));
    outLin += warmWhite * ridge * 0.075;

    gl_FragColor = vec4(clamp(toSRGB(outLin), 0.0, 1.0), 1.0);
  }
`;


export function createCrystalLens(gl) {
  const { canvas } = gl;
  const state = crystal;
  const programs = [];
  function showFatalError(message) { throw new Error(message); }
  function compileShader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      showFatalError('Ошибка компиляции шейдера: ' + gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  }

  function createProgram(vsSrc, fsSrc) {
    const vs = compileShader(gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    programs.push(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      showFatalError('Ошибка линковки программы: ' + gl.getProgramInfoLog(p));
      return null;
    }
    return p;
  }

  const blurLinProg   = createProgram(VERT_SRC, BLUR_LINEAR_FRAG_SRC);
  const brightLinProg = createProgram(VERT_SRC, BRIGHT_LINEAR_FRAG_SRC);
  const simProg       = createProgram(VERT_SRC, SIM_FRAG_SRC);
  const smoothProg    = createProgram(VERT_SRC, SMOOTH_FRAG_SRC);
  const compProg      = createProgram(VERT_SRC, COMP_FRAG_SRC);

  if (!blurLinProg || !brightLinProg || !simProg || !smoothProg || !compProg) return;

  const quadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  function bindQuad(prog) {
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    const loc = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  }

  function makeFBO(w, h, clearVel) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error('Cannot create lens framebuffer');
    }
    if (clearVel) gl.clearColor(0.0, 128 / 255, 128 / 255, 0.0);
    else gl.clearColor(0.0, 0.0, 0.0, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fbo, tex, w, h };
  }

  function deleteFBO(obj) {
    if (obj) {
      gl.deleteFramebuffer(obj.fbo);
      gl.deleteTexture(obj.tex);
    }
  }

  const sceneTex = gl.createTexture();
  let width = 0, height = 0;
  let simW = 512, simH = 288;
  let qW = 256, qH = 144;
  let simA, simB, smoothFbo, softFboA, softFboB, bloomFboA, bloomFboB;

  const uTexB  = gl.getUniformLocation(blurLinProg, 'uTex');
  const uDirB  = gl.getUniformLocation(blurLinProg, 'uDir');
  const uFromS = gl.getUniformLocation(blurLinProg, 'uFromSRGB');
  const uToS   = gl.getUniformLocation(blurLinProg, 'uToSRGB');
  const uBright = gl.getUniformLocation(brightLinProg, 'uTex');

  function buildScenePreprocess() {
    if (!softFboA || !bloomFboA) return;
    gl.viewport(0, 0, qW, qH);

    bindQuad(blurLinProg);
    gl.uniform1i(uTexB, 0);
    gl.uniform1f(uFromS, 1.0);
    gl.uniform1f(uToS, 1.0);
    gl.activeTexture(gl.TEXTURE0);

    for (let i = 0; i < 3; i++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, softFboB.fbo);
      gl.bindTexture(gl.TEXTURE_2D, i === 0 ? sceneTex : softFboA.tex);
      gl.uniform2f(uDirB, 1.0 / qW, 0.0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      gl.bindFramebuffer(gl.FRAMEBUFFER, softFboA.fbo);
      gl.bindTexture(gl.TEXTURE_2D, softFboB.tex);
      gl.uniform2f(uDirB, 0.0, 1.0 / qH);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    bindQuad(brightLinProg);
    gl.bindFramebuffer(gl.FRAMEBUFFER, bloomFboA.fbo);
    gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.uniform1i(uBright, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    bindQuad(blurLinProg);
    gl.uniform1i(uTexB, 0);
    gl.uniform1f(uFromS, 1.0);
    gl.uniform1f(uToS, 1.0);
    for (let i = 0; i < 3; i++) {
      const spread = 1.0 + i * 0.65;
      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomFboB.fbo);
      gl.bindTexture(gl.TEXTURE_2D, bloomFboA.tex);
      gl.uniform2f(uDirB, spread / qW, 0.0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomFboA.fbo);
      gl.bindTexture(gl.TEXTURE_2D, bloomFboB.tex);
      gl.uniform2f(uDirB, 0.0, spread / qH);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function releaseBuffers() {
    deleteFBO(simA);
    deleteFBO(simB);
    deleteFBO(smoothFbo);
    deleteFBO(softFboA);
    deleteFBO(softFboB);
    deleteFBO(bloomFboA);
    deleteFBO(bloomFboB);
  }

  function resize(W, H) {
    width = W;
    height = H;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    simW = Math.max(256, Math.min(960, Math.round(W * 0.5)));
    simH = Math.max(144, Math.min(540, Math.round(H * 0.5)));
    qW = Math.max(128, Math.min(480, Math.round(W * 0.25)));
    qH = Math.max(72,  Math.min(270, Math.round(H * 0.25)));
    releaseBuffers();
    simA = makeFBO(simW, simH, true);
    simB = makeFBO(simW, simH, true);
    smoothFbo = makeFBO(simW, simH, true);
    softFboA = makeFBO(qW, qH, false);
    softFboB = makeFBO(qW, qH, false);
    bloomFboA = makeFBO(qW, qH, false);
    bloomFboB = makeFBO(qW, qH, false);
  }

  function getUniforms(prog, names) {
    const u = {};
    names.forEach(n => { u[n] = gl.getUniformLocation(prog, n); });
    return u;
  }

  const uSim = getUniforms(simProg, ['uPrev', 'uTexel', 'uMouse', 'uPrevMouse', 'uVelocity', 'uAspect', 'uVolume', 'uDecay', 'uDt', 'uTime', 'uDrawing']);
  const uSmooth = getUniforms(smoothProg, ['uSim', 'uTexel']);
  const uComp = getUniforms(compProg, ['uScene', 'uSoftScene', 'uBloomTex', 'uTrail', 'uResolution', 'uSceneSize', 'uAspect', 'uTime', 'uClarityMix', 'uColorGuard', 'uRefract', 'uFrost', 'uBloom', 'uDebugMask']);

  function render(pointer, dt, t, clear) {
    const { width: w, height: h } = canvas;
    if (!w || !h) return;
    if (w !== width || h !== height) resize(w, h);
    else if (clear) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, simA.fbo);
      gl.clearColor(0, 128 / 255, 128 / 255, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    // Read the finished landscape before the browser swaps the drawing buffer.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, w, h);
    buildScenePreprocess();
    const aspect = w / h;

    // PASS 1: simShader
    gl.bindFramebuffer(gl.FRAMEBUFFER, simB.fbo);
    gl.viewport(0, 0, simW, simH);
    bindQuad(simProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, simA.tex);
    gl.uniform1i(uSim.uPrev, 0);
    gl.uniform2f(uSim.uTexel, 1 / simW, 1 / simH);
    gl.uniform2f(uSim.uMouse, pointer.x, pointer.y);
    gl.uniform2f(uSim.uPrevMouse, pointer.px, pointer.py);
    gl.uniform2f(uSim.uVelocity, pointer.vx, pointer.vy);
    gl.uniform1f(uSim.uAspect, aspect);
    gl.uniform1f(uSim.uVolume, state.volume);
    gl.uniform1f(uSim.uDecay, state.decay);
    gl.uniform1f(uSim.uDt, dt);
    gl.uniform1f(uSim.uTime, t);
    gl.uniform1f(uSim.uDrawing, pointer.active ? 1.0 : 0.0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    const tmp = simA; simA = simB; simB = tmp;

    // PASS 2: smoothShader (13-tap Гаусс)
    gl.bindFramebuffer(gl.FRAMEBUFFER, smoothFbo.fbo);
    gl.viewport(0, 0, simW, simH);
    bindQuad(smoothProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, simA.tex);
    gl.uniform1i(uSmooth.uSim, 0);
    gl.uniform2f(uSmooth.uTexel, 1 / simW, 1 / simH);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // PASS 3: compositeShader (Linear + Bilateral 24-tap Vogel)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    bindQuad(compProg);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.uniform1i(uComp.uScene, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, softFboA.tex);
    gl.uniform1i(uComp.uSoftScene, 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, bloomFboA.tex);
    gl.uniform1i(uComp.uBloomTex, 2);

    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, smoothFbo.tex);
    gl.uniform1i(uComp.uTrail, 3);

    gl.uniform2f(uComp.uResolution, canvas.width, canvas.height);
    gl.uniform2f(uComp.uSceneSize, w, h);
    gl.uniform1f(uComp.uAspect, aspect);
    gl.uniform1f(uComp.uTime, t);
    gl.uniform1f(uComp.uClarityMix, state.clarityMix);
    gl.uniform1f(uComp.uColorGuard, state.colorGuard);
    gl.uniform1f(uComp.uRefract, state.refract);
    gl.uniform1f(uComp.uFrost, state.frost);
    gl.uniform1f(uComp.uBloom, state.bloom);
    gl.uniform1f(uComp.uDebugMask, 0.0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function dispose() {
    releaseBuffers();
    gl.deleteTexture(sceneTex);
    gl.deleteBuffer(quadBuf);
    for (const program of programs) gl.deleteProgram(program);
  }
  return { render, dispose };
}

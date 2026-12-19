// Zhuldyz Tashbolat's mouse-fluid-blur demo, applied to the live Three.js frame.
// The demo JPEG and its cover pass are replaced by a GPU copy of the current scene.
export const CFG = {
  simScale: 0.2,        // разрешение симуляции относительно экрана (0.2 = в 5 раз меньше)
  mouseForce: 260,      // насколько сильно мышь «толкает» поток
  cursorSize: 0.085,    // радиус влияния мыши (доля ширины экрана)
  dissipation: 0.98,    // как быстро поток затухает (ближе к 1 = шлейф длиннее)
  dt: 0.015,            // шаг симуляции
  blurScale: 15,        // размытие в пикселях на единицу скорости
  distortion: 0.003,    // насколько скорость сдвигает картинку
  brighten: 0.75,       // подсветка там, где быстрый поток
  taps: 15,             // число выборок в зернистом размытии
  particles: 260,       // сколько «пылинок» летает в воздухе
  particleSize: 10,     // размер пылинки в пикселях (умножается на случайный масштаб)
  particleOpacity: 0.9, // общая яркость пылинок
  particleDrift: [0.10, 0.22], // куда они плывут за свою «жизнь» (x, y)
  particleSpeed: 0.05,  // скорость дрейфа
  particleColor: [0.95, 0.90, 0.76]
};

const VS = `#version 300 es
out vec2 vUv;
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

// 1) Симуляция: сносим скорость по потоку, затухаем, добавляем толчок от мыши
const FS_SIM = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uVel; uniform float uDt, uDiss; uniform vec2 uRatio, uCenter, uForce, uRad;
void main(){
  vec2 v  = texture(uVel, vUv).xy;
  vec2 nv = texture(uVel, vUv - v * uDt * uRatio).xy * uDiss;
  float f = 1.0 - min(length((vUv - uCenter) / uRad), 1.0);
  nv += uForce * f * f;
  o = vec4(nv, 0.0, 1.0);
}`;

// 2) Финал: сдвиг + зернистое размытие по скорости + подсветка
const FS_FINAL = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uScene, uVel; uniform vec2 uRes; uniform float uBlur, uDist, uBright, uFade;
#define TAU 6.28318530718
#define TAPS ${CFG.taps}
vec3 S(vec2 uv){ return texture(uScene, uv).rgb; }
float rand(vec2 uv){ float dt = dot(uv, vec2(12.9898, 78.233)); return fract(sin(mod(dt, 3.14159)) * 43758.5453); }
vec2 mult(inout vec2 r){ r = fract(r * vec2(12.9898, 78.233)); return sqrt(r.x + 0.001) * vec2(sin(r.y * TAU), cos(r.y * TAU)); }
void main(){
  vec2 vel = texture(uVel, vUv).xy * uFade;
  float m = length(vel);
  vec2 uv = vUv + vel * uDist;
  float radius = m * uBlur / uRes.x;
  vec3 col;
  if (radius <= 0.00001) { col = S(uv); }
  else {
    vec2 circle = vec2(radius * 1.5); circle.x *= uRes.x / uRes.y;
    vec2 rnd = vec2(rand(uv + vec2(m)));
    vec3 acc = vec3(0.0);
    for (int i = 0; i < TAPS; i++) acc += S(uv + circle * mult(rnd));
    col = acc / float(TAPS);
  }
  col = mix(col, col * 1.25, clamp(m * uBright, 0.0, 1.0));
  o = vec4(col, 1.0);
}`;

// 0b) Пылинки: у каждой своя «жизнь» (0..1): плывёт, покачивается, плавно появляется и исчезает
const VS_PART = `#version 300 es
layout(location=0) in vec4 aA;   // x, y, скорость, фаза
layout(location=1) in vec2 aB;   // масштаб, прозрачность
uniform float uTime, uSize, uSpeed; uniform vec2 uDrift;
out float vA;
void main(){
  float life = fract(uTime * aA.z * uSpeed + aA.w);
  vec2 p = aA.xy + life * uDrift;
  p.x += sin(uTime * 0.6 * aA.z + p.y * 3.0) * 0.035;
  p.y += cos(uTime * 0.5 * aA.z + p.x * 2.5) * 0.03;
  p = mod(p + 1.0, 2.0) - 1.0;
  gl_Position = vec4(p, 0.0, 1.0);
  gl_PointSize = uSize * aB.x;
  vA = smoothstep(0.0, 0.035, life) * (1.0 - smoothstep(0.035, 1.0, life)) * aB.y;
}`;
const FS_PART = `#version 300 es
precision highp float; in float vA; out vec4 o; uniform vec3 uColor; uniform float uOp;
void main(){
  float d = distance(gl_PointCoord, vec2(0.5));
  float s = pow(1.0 - smoothstep(0.0, 0.5, d), 2.0);
  o = vec4(uColor, s * vA * uOp);
}`;


export function createFluidBlur(gl) {
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) {
    throw new Error('Floating point flow buffers unavailable');
  }
  const programs = [];
  const targets = [];
  let ping, pong, scene, W, H, SW, SH;
  let buffer, partVAO;

  function program(fs, vs = VS) {
    const p = gl.createProgram();
    programs.push(p);
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      gl.attachShader(p, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const name = gl.getActiveUniform(p, i).name;
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }

  // One full-size colour texture and two small half-float velocity fields.
  function target(w, h, velocity) {
    const t = gl.createTexture();
    const f = velocity ? gl.createFramebuffer() : null;
    targets.push({ t, f });
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, velocity ? gl.RGBA16F : gl.RGBA8, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (f) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        throw new Error('Incomplete fluid framebuffer');
      }
    }
    return { t, f };
  }

  function releaseTargets() {
    for (const { t, f } of targets) {
      gl.deleteTexture(t);
      if (f) gl.deleteFramebuffer(f);
    }
    targets.length = 0;
  }

  function dispose() {
    releaseTargets();
    for (const p of programs) gl.deleteProgram(p);
    gl.deleteBuffer(buffer);
    gl.deleteVertexArray(partVAO);
  }

  let sim, fin, part;
  try {
    sim = program(FS_SIM);
    fin = program(FS_FINAL);
    part = program(FS_PART, VS_PART);
    const N = CFG.particles, pdata = new Float32Array(N * 6);
    for (let i = 0; i < N; i++)
      pdata.set([Math.random() * 2 - 1, Math.random() * 2 - 1, 0.4 + Math.random() * 1.2, Math.random(),
                 0.25 + Math.pow(Math.random(), 2) * 1.0, 0.3 + Math.random() * 0.7], i * 6);
    partVAO = gl.createVertexArray(); gl.bindVertexArray(partVAO);
    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, pdata, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

  } catch (error) {
    dispose();
    throw error;
  }

  // Draw dust before copying so the same flow refracts the particles and the tree.
  // At rest this is the only pass and no scene copy is needed.
  function drawDust(now) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.SCISSOR_TEST);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(part.p); gl.bindVertexArray(partVAO);
    gl.uniform1f(part.u.uTime, now / 1000); gl.uniform1f(part.u.uSize, CFG.particleSize * Math.min(devicePixelRatio || 1, 1.5));
    gl.uniform1f(part.u.uSpeed, CFG.particleSpeed); gl.uniform2f(part.u.uDrift, ...CFG.particleDrift);
    gl.uniform3f(part.u.uColor, ...CFG.particleColor); gl.uniform1f(part.u.uOp, CFG.particleOpacity);
    gl.drawArrays(gl.POINTS, 0, CFG.particles);
    gl.bindVertexArray(null); gl.disable(gl.BLEND);
  }

  function step(x, y, fx, fy) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, pong.f);
    gl.viewport(0, 0, SW, SH);
    gl.useProgram(sim.p);
    gl.bindTexture(gl.TEXTURE_2D, ping.t);
    gl.uniform1i(sim.u.uVel, 0);
    gl.uniform1f(sim.u.uDt, CFG.dt);
    gl.uniform1f(sim.u.uDiss, CFG.dissipation);
    gl.uniform2f(sim.u.uRatio, 1, W / H);
    gl.uniform2f(sim.u.uCenter, x, y);
    gl.uniform2f(sim.u.uRad, CFG.cursorSize, CFG.cursorSize * W / H);
    gl.uniform2f(sim.u.uForce, fx, fy);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    [ping, pong] = [pong, ping];
  }

  function render(flow) {
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    if (!w || !h) return;
    gl.activeTexture(gl.TEXTURE0);
    if (w !== W || h !== H) {
      releaseTargets();
      W = w;
      H = h;
      SW = Math.max(16, Math.round(W * CFG.simScale));
      SH = Math.max(16, Math.round(H * CFG.simScale));
      ping = target(SW, SH, true);
      pong = target(SW, SH, true);
      scene = target(W, H, false);
    } else if (flow.clear) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, ping.f);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, scene.t);
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, W, H);
    for (let i = 0; i < flow.steps; i++) {
      step(flow.x, flow.y, i ? 0 : flow.fx, i ? 0 : flow.fy);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.useProgram(fin.p);
    gl.bindTexture(gl.TEXTURE_2D, scene.t);
    gl.uniform1i(fin.u.uScene, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, ping.t);
    gl.uniform1i(fin.u.uVel, 1);
    gl.uniform2f(fin.u.uRes, W, H);
    gl.uniform1f(fin.u.uBlur, CFG.blurScale);
    gl.uniform1f(fin.u.uDist, CFG.distortion);
    gl.uniform1f(fin.u.uBright, CFG.brighten);
    gl.uniform1f(fin.u.uFade, flow.fade);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  return { drawDust, render, dispose };
}

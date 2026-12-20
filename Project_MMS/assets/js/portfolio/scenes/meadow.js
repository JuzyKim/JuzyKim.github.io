import { cameraZ } from './willow-camera.js?v=crimson-1';

// The same slope colours and blade roots are used in WebGL and in the
// canvas preview. The furthest hills keep their burgundy atmospheric haze.
const earth = [[22,0,7], [64,1,13], [118,1,21], [165,10,26], [232,43,43]];
const turf = [[18,0,6], [60,0,9], [103,0,16], [148,5,18], [219,26,28]];
const tips = [[54,0,10], [116,1,19], [187,5,27], [241,23,35], [255,90,58]];

function makePalette(ramp) {
  const table = new Uint8Array(16 * 256 * 3);
  for (let near = 0; near < 16; near++) {
    for (let light = 0; light < 256; light++) {
      const u = light * 4 / 255, i = Math.min(3, Math.floor(u));
      for (let c = 0; c < 3; c++) {
        const red = earth[i][c] + (earth[i+1][c] - earth[i][c]) * (u-i);
        const grass = ramp[i][c] + (ramp[i+1][c] - ramp[i][c]) * (u-i);
        table[3 * (256 * near + light) + c] = red + (grass - red) * near / 15;
      }
    }
  }
  return table;
}

export const soil = makePalette(turf);
const blades = makePalette(tips);

export function colourRow(z) {
  const t = Math.max(0, Math.min(1, (z + 18) / 12));
  return Math.round(15 * t * t * (3 - 2 * t)) * 256;
}

// Store one root, height, half-width, lean, light variation and grid index
// per blade. Sampling the actual triangles keeps each root on the mesh,
// including where the ground is rescaled to fit a portrait screen.
const stride = 8;
export function plantMeadow({ columns, rows, vertices }, compact) {
  let seed = 23087;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  }
  const starts = new Uint32Array(rows + 1);
  const maxDensity = compact ? 4.6 : 6.8;
  const data = new Float32Array(columns * rows * Math.ceil(maxDensity) * stride);
  let count = 0;
  for (let j = 1; j < rows; j++) {
    const z = vertices[3 * j * columns + 2];
    if (z > -14 && z < 6.8) {
      const depth = Math.max(0, -z);
      const density = maxDensity / (1 + depth * .135);
      const size = (1 + .026 * depth) * Math.min(1, (z + 14) / 9);
      for (let i = 1; i < columns; i++) {
        const n = j * columns + i;
        const x = vertices[3 * n];
        if (Math.abs(x) > (cameraZ - z) * (compact ? 1.06 : 1.27)) continue;
        const clump = Math.sin(3.5 * x + 1.9 * z) * Math.cos(2.6 * z - x);
        const drift = -.22 + .23 * Math.sin(1.9 * x + 2.4 * z) + .17 * clump;
        const amount = Math.floor(density + random());
        for (let k = 0; k < amount; k++) {
          // PlaneGeometry splits each cell along the upper-right to lower-left diagonal.
          let u = random(), v = random();
          const upper = u + v < 1;
          if (!upper) { u = 1 - u; v = 1 - v; }
          const a = 3 * (upper ? n - columns - 1 : n);
          const b = 3 * (n - columns), c = 3 * (n - 1);
          const offset = count++ * stride;
          for (let axis = 0; axis < 3; axis++) {
            data[offset + axis] = (1-u-v) * vertices[a+axis] + u * vertices[b+axis] + v * vertices[c+axis];
          }
          data[offset+3] = size * (.076 + .149 * random() + .046 * clump + .085 * random() ** 8);
          data[offset+4] = size * (.006 + .0085 * random()) * (compact ? 1.25 : 1);
          data[offset+5] = drift + .96 * (random() - .5);
          data[offset+6] = 20 * clump + 76 * (random() - .52) + 51 * random() ** 8;
          data[offset+7] = n;
        }
      }
    }
    starts[j+1] = count;
  }
  return { data: data.slice(0, count * stride), starts, count };
}

// Apply the same depth haze to the ground and grass tips to keep the
// silhouetted blades continuous with the mist between the hills.
export function shadeMeadow(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
    float distanceToEye = length(vViewPosition);
    float haze = smoothstep(12., 36., distanceToEye);
    float mist = .55 + .24 * sin(vViewPosition.x * 1.1 + vViewPosition.z * .42)
                     + .21 * cos(vViewPosition.x * 1.7 - distanceToEye * 2.3);
    outgoingLight *= vec3(.88, .46, 1.05);
    outgoingLight += vec3(.002, .0005, .0026);
    outgoingLight = mix(outgoingLight, vec3(.280, .148, .325), .39 * haze * (.19 + .23 * mist));
    #include <opaque_fragment>
  `);
}

// A single instanced draw for the meadow. Only the upper part of a blade
// bends. Lighting and shadow lookup use the same transforms as the terrain.
export function mountMeadow(THREE, ground, meadow, values, brush) {
  const { data, count } = meadow;
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -1,0,0, 1,0,0, -.62,.56,0, .62,.56,0, 0,1,0
  ], 3));
  geometry.setIndex([0,1,2, 2,1,3, 2,3,4]);
  // Pack the middle strip first. A phone can skip the offscreen sides
  // without rebuilding the buffers when the screen rotates.
  let middle = 0, outside = count;
  geometry.instanceCount = 0;
  const roots = new Float32Array(count * 3);
  const sizes = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const k = i * stride;
    const slot = Math.abs(data[k]) < (cameraZ - data[k+2]) * .54 ? middle++ : --outside;
    for (let d = 0; d < 3; d++) {
      roots[3*slot+d] = data[k+d];
      sizes[3*slot+d] = data[k+3+d];
    }
    const light = Math.min(255, Math.max(0, Math.round(values[data[k+7]] + data[k+6])));
    const p = 3 * (colourRow(data[k+2]) + light);
    color.setRGB(blades[p]/255, blades[p+1]/255, blades[p+2]/255, THREE.SRGBColorSpace);
    color.toArray(colors, 3*slot);
  }
  geometry.setAttribute('root', new THREE.InstancedBufferAttribute(roots, 3));
  geometry.setAttribute('shape', new THREE.InstancedBufferAttribute(sizes, 3));
  geometry.setAttribute('tip', new THREE.InstancedBufferAttribute(colors, 3));

  const clock = { value: 0 };
  const material = new THREE.MeshLambertMaterial({ fog: false });
  material.onBeforeCompile = shader => {
    shadeMeadow(shader);
    shader.uniforms.meadowTime = clock;
    shader.uniforms.brush = { value: brush.center };
    shader.uniforms.wind = { value: brush.breeze };
    shader.vertexShader = `
      attribute vec3 root, shape, tip;
      uniform float meadowTime;
      uniform vec4 brush;
      uniform vec3 wind;
      varying vec3 bladeColour;
    ` + shader.vertexShader.replace('#include <beginnormal_vertex>', `
      float wave = sin(root.x * 2.3 + root.z * 1.8 + meadowTime * 1.7);
      float ripple = sin(root.z * 4.2 - root.x * 5.6 + meadowTime * 2.45);
      float lean = shape.z + .23 * wave + .083 * ripple;
      float press = 0.;
      if (wind.z > 0.) {
        vec4 clip = projectionMatrix * modelViewMatrix * vec4(root, 1.);
        vec2 offset = (.5 * clip.xy / max(.01, clip.w) + .5) * brush.zw - brush.xy;
        float weight = 1. - smoothstep(.0, 1.7, dot(offset, offset));
        press = weight * wind.z;
        lean += press * (1.1 * wind.x + .85 * offset.x);
      }
      vec3 objectNormal = normalize(vec3(-.55 * lean + .1, 1., .36));
    `).replace('#include <begin_vertex>', `
      float t = position.y;
      float bend = shape.x * t * t;
      vec3 transformed = root + vec3(position.x * shape.y + bend * lean,
        t * shape.x - bend * (.12 * abs(lean) + .27 * press) - .006,
        bend * (.18 * ripple + .11));
      float nearGrass = smoothstep(-10., -2., root.z);
      float shade = mix(.54, 1., t);
      float glint = .07 + .12 * t + 1.14 * t * t;
      bladeColour = tip * mix(shade, glint, nearGrass) * (1. + .12 * wave);
    `);
    shader.fragmentShader = 'varying vec3 bladeColour;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', 'diffuseColor.rgb *= bladeColour;');
  };
  const grass = new THREE.Mesh(geometry, material);
  grass.name = 'Moonlit meadow';
  grass.receiveShadow = true;
  // The shared five-vertex ribbon alone does not describe the field bounds.
  grass.frustumCulled = false;
  ground.add(grass);
  return {
    simplify() {
      // Keep every blade and its wind animation, but draw one triangle per blade.
      geometry.index.setX(2, 4);
      geometry.index.needsUpdate = true;
      geometry.setDrawRange(0, 3);
    },
    fit(aspect) { geometry.instanceCount = aspect < .85 ? middle : count; },
    update(time) { clock.value = time; }
  };
}

// Draw a subset of the same plants between terrain scanlines. Painting in
// depth order lets each nearer hillside hide the grass behind it. The canvas
// keeps the finished frame until the view changes, even on the loading screen.
export function drawGrassRow(view, j, tone) {
  const { meadow, values, image, base, scale, focal, radius, sy, cy, sp, cp, origin, eyeY } = view;
  const { width, height, data: pixels } = image;
  const { data, starts } = meadow;
  const step = width < 600 ? 2 : 3;
  for (let i = starts[j]; i < starts[j+1]; i += step) {
    const k = i * stride;
    const x = data[k], y = base - eyeY + data[k+1] * scale, z = data[k+2];
    const forward = x * sy + z * cy - radius;
    const zoom = focal / (-forward * cp - y * sp);
    const u = width / 2 + (x * cy - z * sy) * zoom;
    const v = origin - (y * cp - forward * sp) * zoom;
    const length = data[k+3] * zoom * scale;
    if (u < -length || u > width + length || v <= 0 || v - length >= height || length < 1) continue;
    const light = Math.min(255, Math.max(0, Math.round(values[data[k+7]] + data[k+6])));
    const p = 3 * (tone + light);
    const bend = data[k+5] * length;
    const halfWidth = Math.min(2.4, data[k+4] * zoom * 1.17);
    const foot = Math.max(.27, .26 - (z + 4) * .06);
    const end = Math.min(height, v);
    for (let row = Math.max(0, Math.ceil(v - length)); row < end; row++) {
      const t = (v - row) / length;
      const center = u + bend * t * t;
      const half = halfWidth * (1 - t * t);
      const shade = foot + (.79 - foot) * t;
      const right = Math.min(width, Math.ceil(center + half + .5));
      for (let col = Math.max(0, Math.floor(center - half)); col < right; col++) {
        const alpha = Math.min(1, half + .5 - Math.abs(col - center));
        if (alpha <= 0) continue;
        const index = (row * width + col) * 4;
        const mix = alpha * shade;
        pixels[index] = pixels[index] * (1-alpha) + blades[p] * mix;
        pixels[index+1] = pixels[index+1] * (1-alpha) + blades[p+1] * mix;
        pixels[index+2] = pixels[index+2] * (1-alpha) + blades[p+2] * mix;
        pixels[index+3] += (255 - pixels[index+3]) * alpha;
      }
    }
  }
}

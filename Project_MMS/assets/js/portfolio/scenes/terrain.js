import { cameraZ, eyeLevel, frameHeight, horizon, panRange, liftRange } from './willow-camera.js?v=crimson-1';
import { soil, colourRow, plantMeadow, drawGrassRow, shadeMeadow } from './meadow.js?v=midnight-1';

// Height field in the willow's world coordinates. The trunk is at x=z=0
// and the camera looks down the negative Z axis. Both renderers use this mesh.
const { sin, cos, exp, max, min, hypot } = Math;
export const sunlight = [8, 5.5, -2.25];
const [sx, sy, sz] = sunlight;
const sunLength = hypot(...sunlight);
const bell = t => exp(-t * t);
const clamp = t => max(0, min(1, t));

function terrainHeight(x, z) {
  const mound = .79 * bell(x / 2.35) * bell(z / 2.1);
  const banks = .34 * sin(1.18 * x + .45 * z + .6) * bell((z + 2.7) / 2.85);
  const near = (.68 + .33 * sin(.81 * x)) * bell((z + 7 + 1.5 * cos(.64 * x)) / 2.55);
  const middle = (.85 + .48 * sin(.44 * x - .7)) * bell((z + 13 - 1.9 * sin(.36 * x)) / 3.25);
  const rear = (1.04 + .54 * cos(.36 * x + .82)) * bell((z + 22 + 2.4 * sin(.3 * x)) / 4.3);
  const folds = .091 * sin(1.56 * x + .72 * z) + .065 * cos(2.55 * x - .91 * z);
  // Level the centre and the two small plinths so nothing balances on a slope.
  const centre = clamp((hypot(x,z) - .35) * .75);
  const sign = clamp((hypot(max(0, Math.abs(x) - 5.7, 4.2 - Math.abs(x)), z + 3.4) - .75) * .84);
  return (mound - .79 + (banks + near + middle + rear + folds) * centre) * sign - .25 * (1 - sign);
}

// Diffuse light on the folds with warm grazing highlights, atmospheric haze
// and soft occlusion where the willow and the tulips meet the ground.
function shade(x, z, y) {
  const dx = (terrainHeight(x + .055, z) - y) / .055;
  const dz = (terrainHeight(x, z + .055) - y) / .055;
  const len = hypot(dx, 1, dz);
  const key = clamp((sy - sx * dx - sz * dz) / (sunLength * len));
  const rim = clamp((.32 - .76 * dx + .41 * dz) / len);
  const distance = clamp((-z - 2) / 26);
  const texture = .034 * sin(11 * x + z) * sin(9 * z + 2 * x);
  const warm = bell((Math.abs(x) - 5.7) / 1.55) * bell(z / 2.3);
  const trunk = .82 * bell(x / 1.5) * bell(z / .73) + .56 * bell(x / .55) * bell(z / .34);
  const sign = .63 * bell((Math.abs(x) - 5.05) / 1.05) * bell((z + 3.4) / .62);
  const bounce = .17 * bell(z / 2.3) * bell(x / 3.8);
  const windowLight = .5 + .5 * Math.tanh((x - .8 + .32 * z) / 4.4);
  const lit = .21 + (.26 + .20 * windowLight) * key + .18 * rim ** 5 +
    .14 * warm + .06 * y + texture + bounce + .10 * windowLight;
  return clamp(lit * (1 - .58 * distance) * (1 - clamp(trunk + sign)) + .04);
}

export function createTerrain() {
  // Gradually increase horizontal and depth spacing towards the horizon.
  const columns = 301, rows = 179;
  const vertices = new Float32Array(columns * rows * 3);
  const values = new Uint8Array(columns * rows);
  for (let j = 0; j < rows; j++) {
    const t = 1 - j / (rows - 1);
    const z = 6.8 - 11.3 * t - 30 * t * t;
    for (let i = 0; i < columns; i++) {
      const u = 2 * i / (columns - 1) - 1;
      const x = (cameraZ - z) * u * (1.08 + 1.12 * u * u);
      const y = terrainHeight(x, z);
      const n = j * columns + i;
      vertices[n * 3] = x;
      vertices[n * 3 + 1] = y;
      vertices[n * 3 + 2] = z;
      values[n] = Math.round(shade(x, z, y) * 255);
    }
  }
  const field = { columns, rows, vertices, values };
  field.meadow = plantMeadow(field, matchMedia('(max-width: 760px)').matches);
  return field;
}

export function mountTerrain(THREE, scene, field) {
  const { columns, rows, vertices, values } = field;
  const geometry = new THREE.PlaneGeometry(1, 1, columns - 1, rows - 1);
  geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  const colors = new Float32Array(values.length * 3);
  const color = new THREE.Color();
  for (let i = 0; i < values.length; i++) {
    const p = (colourRow(vertices[i*3+2]) + values[i]) * 3;
    color.setRGB(soil[p]/255, soil[p+1]/255, soil[p+2]/255, THREE.SRGBColorSpace);
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false });
  // Velvet-like sheen along the silhouettes changes with the viewing angle.
  material.onBeforeCompile = shader => {
    shadeMeadow(shader);
    const varyings = 'varying float sheen; varying vec2 groundXZ;\n';
    shader.vertexShader = varyings + shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      groundXZ = position.xz;
      float edge = 1.0 - clamp(dot(normalize(normalMatrix * normal), normalize(-mvPosition.xyz)), 0.0, 1.0);
      sheen = pow(edge, 4.0);
    `);
    shader.fragmentShader = varyings + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float fibre = sin(groundXZ.x * 118. + 9. * sin(groundXZ.y * 4.2 + .8 * groundXZ.x));
      float grain = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) - .5;
      diffuseColor.rgb *= 1. + grain * .30 + .055 * fibre / (1. + fwidth(groundXZ.x) * 100.);
      diffuseColor.rgb += vec3(.13, .006, .008) * sheen * smoothstep(.0, .125, diffuseColor.r);
    `);
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.name = 'Willow hills';
  scene.add(mesh);
  return mesh;
}

export { terrainHeight };

// When WebGL is unavailable, project the same surface from back to front.
// Interpolate each row across screen columns and fill visible vertical spans.
// This path only redraws while the camera is moving or the viewport changes.
function previewLighting(field, height, scale) {
  // Project a soft canopy and plinth silhouettes along the same world-space
  // rays as the WebGL shadow map. Cache the result through camera movement.
  const { vertices, values } = field;
  const lit = values.slice();
  for (let i = 0; i < values.length; i++) {
    const x = vertices[i*3], y = vertices[i*3+1] * scale, z = vertices[i*3+2];
    if (z < -6 || x < -10 || x > 9) continue;
    const u = -(x - y * sx / sy) / height;
    const across = (z - x * sz / sx) / height;
    const penumbra = .3 + .056 * sin(14 * u) + .032 * sin(31 * across + 16 * u);
    const canopy = .60 * exp(-(((u-.55)/.92)**4 + (across/penumbra)**4));
    let shade = canopy;
    if (z < -1 && height > 3.5) {
      const offset = x < 0 ? -5.3 : 5;
      const dz = z + (x < 0 ? 3.7 : 3.1);
      const along = offset - x, side = dz + along * sz / sx;
      const bar = x < 0 ? 2.35 : 1.9;
      shade += .65 * bell(side/.14) * clamp(along * 6) * clamp((bar-along)*5);
      shade += .54 * bell(side/.38) * bell((along-bar)/.62);
    }
    lit[i] *= 1 - clamp(shade);
  }
  return lit;
}

export function createGroundPreview(canvas, poster, field) {
  const ctx = canvas.getContext('2d');
  const preview = poster.closest('.willow-preview');
  const { columns, rows, vertices } = field;
  let values, lastBase;
  let image, previousY, previousLight, lastX, lastY, lastHeight, lastTall;
  const grain = new Int8Array(4096);
  for (let i = 0; i < grain.length; i++) grain[i] = Math.round(11 * (Math.random() - .5));

  return (pan, tilt) => {
    const width = Math.min(1100, canvas.clientWidth);
    const height = Math.round(width * canvas.clientHeight / canvas.clientWidth);
    if (!width || !height) return;
    const treeHeight = poster.clientHeight;
    const isTall = poster.naturalHeight > poster.naturalWidth;
    if (width !== canvas.width || height !== canvas.height || !image) {
      canvas.width = width;
      canvas.height = height;
      image = ctx.createImageData(width, height);
      previousY = new Float32Array(width);
      previousLight = new Float32Array(width);
    } else if (lastTall === isTall && lastHeight === treeHeight && Math.abs(pan-lastX) + Math.abs(tilt-lastY) < .003) {
      return;
    }
    lastHeight = treeHeight;
    lastX = pan;
    lastY = tilt;
    lastTall = isTall;
    // The trunk lies at a different height in each transparent crop. Project
    // the contact point once, then follow it when the view changes.
    const offset = treeHeight / canvas.clientHeight * (isTall ? .19 : .381);
    const base = -offset * cameraZ * frameHeight;
    const scale = clamp(-base / 2.12) * .65 + .35;
    if (lastBase !== base) {
      values = previewLighting(field, -2 * base, scale);
      lastBase = base;
    }
    const pixels = image.data;
    pixels.fill(0);
    const focal = height / frameHeight;
    // The two plinths in the loading still are baked into the image at a
    // fixed height. Keep the ridge just above their bases while it is shown.
    const level = max(-.83, eyeLevel(width / height));
    const eyeX = pan * panRange, eyeY = level - tilt * liftRange;
    const radius = hypot(eyeX, cameraZ);
    const sy = eyeX / radius, cy = cameraZ / radius;
    const pitch = -tilt * (liftRange - .075);
    const distance = hypot(radius, pitch);
    const sp = pitch / distance, cp = radius / distance;
    const origin = horizon(level) * height;
    const view = { meadow: field.meadow, values, image, base, scale, focal, radius, sy, cy, sp, cp, origin, eyeY };
    const projected = origin / height - .5 - ((base - eyeY) * cp + radius * sp) /
      ((radius * cp - (base - eyeY) * sp) * frameHeight);
    const dx = -pan * min(11, width * .009);
    const dy = (projected - offset) * canvas.clientHeight;
    preview.style.setProperty('--still-pan', `translate3d(${dx}px,${dy / .93}px,0)`);
    for (let j = 0; j < rows; j++) {
      const tone = colourRow(vertices[3 * j * columns + 2]);
      let u0, v0, l0;
      for (let i = 0; i < columns; i++) {
        const n = j * columns + i;
        const x = vertices[n*3], y = base - eyeY + vertices[n*3+1] * scale, z = vertices[n*3+2];
        const forward = x * sy + z * cy - radius;
        const k = focal / max(.1, -forward * cp - y * sp);
        const u = width / 2 + (x * cy - z * sy) * k;
        const v = origin - (y * cp - forward * sp) * k;
        const light = values[n];
        if (i && u > 0 && u0 < width) {
          for (let col = max(0, Math.ceil(u0)); col < min(width, u); col++) {
            const t = (col-u0) / (u-u0);
            const end = v0 + (v-v0) * t;
            const b = l0 + (light-l0) * t;
            const start = previousY[col], a = previousLight[col];
            if (j && end > start) {
              const delta = (b-a) / (end-start);
              for (let row = max(0, Math.ceil(start)); row < min(height, end); row++) {
                const p = (row * width + col) * 4;
                const value = 3 * (tone + max(0, min(255, Math.round(a + (row-start) * delta) + grain[(p >> 2) & 4095])));
                pixels[p] = soil[value];
                pixels[p+1] = soil[value+1];
                pixels[p+2] = soil[value+2];
                pixels[p+3] = 255;
              }
            }
            previousY[col] = end;
            previousLight[col] = b;
          }
        }
        u0 = u; v0 = v; l0 = light;
      }
      drawGrassRow(view, j, tone);
    }
    ctx.putImageData(image, 0, 0);
  };
}

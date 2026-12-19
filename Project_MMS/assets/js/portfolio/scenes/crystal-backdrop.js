// The browser cannot sample live HTML in a WebGL texture. Run the demo's
// velocity step on a small grid and pass the field to a backdrop filter.
// No page snapshots, extra WebGL contexts or changes to pointer hit testing.
import { CFG } from './crystal-lens.js?v=fluid-1';

export function createBackdrop(light) {
  document.body.insertAdjacentHTML('beforeend', `
    <svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
      <defs>
        <filter id="willow-glass" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
          <feImage x="0" y="0" preserveAspectRatio="none" result="flow"/>
          <feDisplacementMap in="SourceGraphic" in2="flow" xChannelSelector="R" yChannelSelector="G" result="bent"/>
          <feGaussianBlur in="bent" stdDeviation="${CFG.blurScale * .22}" result="soft"/>
          <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="1" x="0" y="0" width="96" height="96" result="noise"/>
          <feTile in="noise" x="0" y="0" width="100%" height="100%" result="grain"/>
          <feDisplacementMap in="soft" in2="grain" xChannelSelector="R" yChannelSelector="G" scale="${CFG.blurScale * 2}" result="blur"/>
          <feColorMatrix in="blur" values="1.25 0 0 0 0  0 1.25 0 0 0  0 0 1.25 0 0  0 0 0 1 0" result="lit"/>
          <feColorMatrix in="flow" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0" result="density"/>
          <feComposite in="lit" in2="density" operator="in" result="trail"/>
          <feComposite in="trail" in2="SourceGraphic" operator="over"/>
        </filter>
      </defs>
    </svg>`);
  const filter = document.querySelector('#willow-glass');
  const map = filter.querySelector('feImage');
  const field = document.createElement('canvas');
  const ctx = field.getContext('2d', { alpha: false });
  let w, h, width, height, scale, image, a, b;

  function resize(bounds) {
    if (width === bounds.width && height === bounds.height) return;
    width = bounds.width;
    height = bounds.height;
    map.setAttribute('width', width);
    map.setAttribute('height', height);
    const resolution = Math.min(CFG.simScale, 180 / Math.max(width, height));
    w = field.width = Math.max(16, Math.round(width * resolution));
    h = field.height = Math.max(16, Math.round(height * resolution));
    image = ctx.createImageData(w, h);
    a = new Float32Array(w * h * 2);
    b = new Float32Array(a.length);
    scale = CFG.distortion * 16 * Math.max(width, height);
    filter.querySelector('feDisplacementMap').setAttribute('scale', scale);
  }

  // Bilinear backtrace, dissipation and quadratic impulse, like FS_SIM.
  // Grid rows run downwards, but the simulated Y velocity points upwards.
  function step(flow, fx, fy) {
    const ratio = width / height;
    const rad = CFG.cursorSize;
    const sx = CFG.dt * w, sy = CFG.dt * h * ratio;
    for (let y = 0; y < h; y++) {
      const dy = (1 - (y + .5) / h - flow.y) / (rad * ratio);
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 2;
        const u = Math.min(w - 1, Math.max(0, x - a[i] * sx));
        const v = Math.min(h - 1, Math.max(0, y + a[i + 1] * sy));
        const ix = Math.min(w - 2, Math.floor(u)), iy = Math.min(h - 2, Math.floor(v));
        const k = (iy * w + ix) * 2, next = k + 2 * w;
        const rx = u - ix, ry = v - iy;
        const dx = ((x + .5) / w - flow.x) / rad;
        const f = 1 - Math.min(1, Math.sqrt(dx * dx + dy * dy));
        for (let j = 0; j < 2; j++) {
          const top = a[k+j] * (1-rx) + a[k+j+2] * rx;
          const bottom = a[next+j] * (1-rx) + a[next+j+2] * rx;
          b[i+j] = (top * (1-ry) + bottom * ry) * CFG.dissipation + (j ? fy : fx) * f * f;
        }
      }
    }
    [a, b] = [b, a];
  }

  function render(flow) {
    if (flow.clear) a.fill(0);
    for (let i = 0; i < flow.steps; i++) step(flow, i ? 0 : flow.fx, i ? 0 : flow.fy);
    const pixels = image.data;
    const factor = 255 * CFG.distortion / scale;
    for (let i = 0; i < w * h; i++) {
      const vx = a[2*i], vy = a[2*i+1];
      pixels[4*i] = 127.5 + vx * width * factor;
      pixels[4*i+1] = 127.5 - vy * height * factor;
      pixels[4*i+2] = 255 * Math.sqrt(vx * vx + vy * vy) * CFG.brighten;
      pixels[4*i+3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    map.setAttribute('href', field.toDataURL());
    light.style.setProperty('--x', flow.x * 100 + '%');
    light.style.setProperty('--y', (1 - flow.y) * 100 + '%');
  }

  return { resize, render };
}

// HTML and the non-WebGL willow cannot be sampled as scene textures.
// Project the lens's velocity, diffusion and density onto a small flow map
// instead. SVG applies the refraction to the live backdrop, keeping DOM links,
// text selection and native controls intact.
import { crystal } from './crystal-lens.js?v=1';

const clamp = n => Math.min(1, Math.max(0, n));
const smooth = n => n * n * (3 - 2 * n);

export function createBackdrop(light) {
  document.body.insertAdjacentHTML('beforeend', `
    <svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
      <defs>
        <filter id="willow-glass" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
          <feImage x="0" y="0" preserveAspectRatio="none" result="flow"/>
          <feDisplacementMap in="SourceGraphic" in2="flow" xChannelSelector="R" yChannelSelector="G" result="bent"/>
          <feGaussianBlur in="bent" stdDeviation="2.2" result="soft"/>
          <feColorMatrix in="flow" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0" result="density"/>
          <feComposite in="soft" in2="density" operator="in" result="glass"/>
          <feComposite in="glass" in2="SourceGraphic" operator="over" result="image"/>
          <feColorMatrix in="flow" values="0 0 0 0 1  0 0 0 0 .98  0 0 0 0 .83  0 0 .085 0 0" result="glint"/>
          <feComposite in="glint" in2="image" operator="over"/>
        </filter>
      </defs>
    </svg>`);
  const filter = document.querySelector('#willow-glass');
  const map = filter.querySelector('feImage');
  const field = document.createElement('canvas');
  const ctx = field.getContext('2d', { alpha: false });
  let w, h, aspect, image, a, b;

  function resize(bounds) {
    // Percentages on feImage resolve against the hidden SVG in Chromium.
    map.setAttribute('width', bounds.width);
    map.setAttribute('height', bounds.height);
    aspect = bounds.width / bounds.height;
    w = field.width = Math.max(48, Math.round(152 * Math.min(1, aspect)));
    h = field.height = Math.max(48, Math.round(152 * Math.min(1, 1 / aspect)));
    image = ctx.createImageData(w, h);
    a = new Float32Array(w * h * 3);
    b = new Float32Array(a.length);
    filter.querySelector('feDisplacementMap').setAttribute('scale', .084 * crystal.refract * Math.max(bounds.width, bounds.height));
    filter.querySelector('feGaussianBlur').setAttribute('stdDeviation', 6 * crystal.frost);
  }

  function render(p, dt, time, clear) {
    if (clear) a.fill(0);
    const step = Math.min(2.5, Math.max(.25, dt * 60));
    const decay = crystal.decay ** step, drag = .92 ** step;
    const speed = Math.hypot(p.vx, p.vy);
    const radius = (.145 + .125 * smooth(clamp(speed / .075))) * crystal.volume;
    const dx = p.vx * aspect, dy = -p.vy;
    const len2 = Math.max(.000001, dx * dx + dy * dy);
    const vx = 2 * clamp(p.vx * 6 + .5) - 1, vy = 2 * clamp(-p.vy * 6 + .5) - 1;
    // Advect the previous stroke, diffuse it, then add a continuous segment.
    for (let y = 0; y < h; y++) {
      const py = (y + .5) / h - (1 - p.py);
      const drift = Math.sin(y * .24 + time * .82) * .0007;
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 3;
        const u = clamp((x - (a[i+1] * .011 + drift) * w * step) / (w-1)) * (w-1);
        const v = clamp((y - (a[i+2] - .01 * a[i] * step) * .011 * h * step) / (h-1)) * (h-1);
        const ix = Math.min(w-2, Math.floor(u)), iy = Math.min(h-2, Math.floor(v));
        const k = (iy * w + ix) * 3, fx = u - ix, fy = v - iy;
        const down = k + 3 * w;
        const adv = (a[k] * (1-fx) + a[k+3] * fx) * (1-fy) + (a[down] * (1-fx) + a[down+3] * fx) * fy;
        const near = (a[x ? i-3 : i] + a[x < w-1 ? i+3 : i] + a[y ? i-w*3 : i] + a[y < h-1 ? i+w*3 : i]) * .25;
        let m = Math.max(0, (.74 * adv + .26 * near) * decay - .0045 * step);
        let push = 0;
        if (p.active) {
          const px = ((x + .5) / w - p.px) * aspect;
          const f = clamp((px * dx + py * dy) / len2);
          const d = Math.sqrt((px - f*dx)**2 + (py - f*dy)**2);
          const splat = Math.max(0, 1 - d / radius) ** .72;
          m = Math.max(m, .96 * splat);
          push = splat * .72;
        }
        b[i] = m;
        b[i+1] = m ? a[k+1] * drag * (1-push) + vx * push : 0;
        b[i+2] = m ? a[k+2] * drag * (1-push) + vy * push : 0;
      }
    }
    [a, b] = [b, a];
    const pixels = image.data;
    const delta = Math.max(1, Math.round(.011 * h));
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y*w + x, m = a[3*i];
        const gx = a[3*(i + Math.min(delta,w-1-x))] - a[3*(i - Math.min(delta,x))];
        const gy = a[3*(i + Math.min(delta,h-1-y)*w)] - a[3*(i - Math.min(delta,y)*w)];
        const k = 127.5 * Math.min(3.8, 1 / Math.max(.001, Math.sqrt(gx*gx + gy*gy))) * smooth(clamp(m / .7));
        pixels[4*i] = 127.5 - k * gx * Math.min(1, aspect);
        pixels[4*i+1] = 127.5 - k * gy * Math.min(1, 1 / aspect);
        pixels[4*i+2] = 255 * m;
        pixels[4*i+3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    map.setAttribute('href', field.toDataURL());
    light.style.setProperty('--x', p.x * 100 + '%');
    light.style.setProperty('--y', (1 - p.y) * 100 + '%');
  }
  return { resize, render };
}

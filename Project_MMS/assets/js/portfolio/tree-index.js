(() => {
  'use strict';

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const menu = document.getElementById('siteMenu');
  const nav = menu?.querySelector('.menu-nav');
  const toggle = document.getElementById('menuToggle');

  // Trace the same cut of wood on every visit, fitting it to the real links.
  function drawCut(svg, count) {
    let seed = 73;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const turn = 2 * Math.PI;
    const step = 180 / count;
    const colors = ['#dbd69d', '#898b4e', '#cfbf8e', '#ad6350', '#494e20'];
    function point(a, r) {
      const radius = r * (1 + .032 * Math.sin(3*a + r*.007) + .021 * Math.cos(5*a - .8)
        + .012 * Math.sin(11*a + r*.009) + .005 * Math.sin(30*a + 1)) + .6 * Math.sin(55*a + r*.01);
      return (Math.cos(a) * radius).toFixed(1) + ' ' + (Math.sin(a) * radius).toFixed(1);
    }
    function ring(r) {
      let path = '';
      for (let i = 0; i < 230; i++) path += (i ? 'L' : 'M') + point(i * turn / 230, r);
      return path + 'Z';
    }
    let art = '<circle r="232" fill="none" stroke="#f5f3ce" stroke-opacity=".44" stroke-dasharray="1 4"/>';
    art += '<g class="growth">';
    for (let i = 0; i < count; i++) {
      const r = 30 + step * i;
      let grain = '';
      for (let j = 1; j < 10; j++) grain += ring(r + (j + random() * .35) * step / 10);
      for (let j = 0; j < 200; j++) {
        const a = random() * turn;
        grain += 'M' + point(a, r + step) + 'L' + point(a + .002, r + step - 2 - random() * 9);
      }
      art += '<g class="tree-band"><path class="grain" fill-rule="evenodd" fill="' + colors[i % colors.length]
        + '" d="' + ring(r + step) + ring(r) + '" stroke="#300007"/>'
        + '<path class="lines" fill="none" pointer-events="none" stroke="#410510" stroke-width=".54" opacity=".67" d="' + grain + '"/></g>';
    }
    for (let a of [.64, 2, 3.15, 4.98, 5.26]) {
      let d = 'M' + point(a, 210);
      const stop = 35 + random() * 122;
      for (let r = 200; r > stop; r -= 6) d += 'L' + point(a += (random() - .5) * .026, r);
      art += '<path pointer-events="none" fill="none" stroke="#2b0008" stroke-width="1.5" d="' + d + '"/>';
    }
    svg.innerHTML = art + '</g><circle fill="#f5f3ce" r="28"/><text font-family="Anton,serif" font-size="31" fill="#640011" text-anchor="middle" y="13">Z</text>';
    return [...svg.querySelectorAll('.tree-band')];
  }

  function buildIndex() {
    const divider = nav.querySelector('.menu-category');
    if (!divider) return;
    const links = [...nav.querySelectorAll('a')];
    const split = links.indexOf(divider.nextElementSibling);
    if (split <= 0 || split === links.length) return;
    const groups = [links.slice(0, split), links.slice(split)];
    const names = ['Navigation', divider.textContent.trim()];
    const tree = document.createElement('div');
    tree.className = 'index-tree';
    tree.setAttribute('aria-hidden', 'true');
    tree.innerHTML = '<svg viewBox="-242 -242 484 484" focusable="false"></svg><span class="tree-label"></span>';
    const label = tree.querySelector('.tree-label');
    const svg = tree.querySelector('svg');
    let bands = [], active, section = 0;

    function select(group, index) {
      const link = groups[group][index];
      if (active === link) return;
      active?.classList.remove('lit');
      active = link;
      section = group;
      active.classList.add('lit');
      tree.classList.toggle('is-work', group === 1);
      label.textContent = link.textContent.replace(/^[A-Z]+\s*\//, '').replace(/\s*\/\s*/, ' / ').trim();
      if (bands.length !== groups[group].length) {
        bands = drawCut(svg, groups[group].length);
        bands.forEach((band, i) => {
          band.addEventListener('pointerenter', () => select(section, i));
          band.addEventListener('click', () => groups[section][i].click());
        });
      }
      bands.forEach((band, i) => band.classList.toggle('lit', i === index));
    }

    // Keep the anchors themselves, including their keyboard and page transitions.
    const panels = groups.map((group, g) => {
      const block = document.createElement('div');
      block.className = 'index-links';
      const title = document.createElement('div');
      title.className = 'menu-category';
      const jump = document.createElement('button');
      jump.type = 'button';
      jump.className = 'index-jump';
      jump.textContent = names[1-g] + (g ? ' ↑' : ' ↓');
      jump.addEventListener('click', () => {
        groupScroll(1-g, !motion.matches);
        groups[1-g][0].focus({ preventScroll: true });
      });
      title.append(names[g], jump);
      block.append(title, ...group);
      group.forEach((link, i) => {
        link.addEventListener('pointermove', e => {
          if (e.pointerType !== 'touch') select(g, i);
        });
        link.addEventListener('focus', () => select(g, i));
      });
      return block;
    });
    nav.replaceChildren(tree, ...panels);
    menu.classList.add('has-rings');
    const inset = () => tree.offsetLeft === panels[0].offsetLeft ? tree.offsetHeight : 0;
    function groupScroll(group, smooth) {
      nav.scrollTo({ top: group ? panels[0].offsetHeight : 0, behavior: smooth ? 'smooth' : 'instant' });
    }
    // In portrait the sticky illustration can obscure a reverse-tabbed link.
    nav.addEventListener('focusin', event => {
      if (!event.target.matches(':focus-visible')) return;
      const top = nav.getBoundingClientRect().top + inset();
      if (event.target.getBoundingClientRect().top < top) {
        groupScroll(panels[0].contains(event.target) ? 0 : 1, false);
      }
    });
    nav.addEventListener('scroll', () => {
      const group = nav.scrollTop + (nav.clientHeight - inset()) / 2 >= panels[0].offsetHeight ? 1 : 0;
      if (section !== group) select(group, 0);
    }, { passive: true });
    select(0, 0);
  }

  if (toggle && nav && CSS.supports('height: 1cqh')) {
    toggle.addEventListener('click', buildIndex, { once: true, capture: true });
    toggle.addEventListener('click', () => {
      requestAnimationFrame(() => {
        if (!menu.classList.contains('is-open')) return;
        nav.scrollTop = 0;
        nav.querySelector('a')?.focus({ preventScroll: true });
      });
    });
    if (location.hash === '#portfolio-index') {
      const open = () => {
        toggle.focus({ preventScroll: true });
        toggle.click();
      };
      const loader = document.getElementById('portfolioLoader');
      if (!loader || loader.hidden) open();
      else {
        const ready = new MutationObserver(() => {
          ready.disconnect();
          open();
        });
        ready.observe(loader, { attributes: true, attributeFilter: ['hidden'] });
      }
    }
  }
})();

// Grow from the bottom margin towards the header. Stop drawing when caught up.
(() => {
  const vine = document.createElement('canvas');
  vine.className = 'scroll-vine';
  vine.setAttribute('aria-hidden', 'true');
  const ctx = vine.getContext('2d');
  if (!ctx) return;
  document.body.append(vine);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let width, height, current = 0, frame = 0;
  const x = s => width / 2 + Math.sin(s * 22) * Math.min(width * .16, 8);
  const y = s => height - 24 - s * (height - 48);

  function stem(progress, color, weight) {
    ctx.beginPath();
    ctx.moveTo(x(0), y(0));
    for (let i = .005; i < progress; i += .005) ctx.lineTo(x(i), y(i));
    ctx.lineTo(x(progress), y(progress));
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  function paint() {
    frame = 0;
    ctx.clearRect(0, 0, width, height);
    const distance = document.documentElement.scrollHeight - innerHeight;
    if (distance < 2 || height < 64) return;
    const progress = Math.min(1, Math.max(0, scrollY / distance));
    if (motion.matches || Math.abs(progress - current) < .0005) current = progress;
    else {
      current += (progress - current) * .18;
      schedule();
    }

    const scale = Math.min(width / 40, 1);
    stem(1, 'rgba(174,157,100,.28)', 1);
    if (current) stem(current, '#b0a66c', 1 + 1.5 * scale);
    const spacing = Math.max(.04, 16 / height);
    for (let n = 0, s = .03; s < current; n++, s += spacing) {
      const length = 12 * scale * Math.min(1, (current - s) / .05);
      ctx.save();
      ctx.translate(x(s), y(s));
      ctx.rotate(-Math.PI / 2 + (n % 2 ? .95 : -.95));
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(length * .5, -length * .32, length, 0);
      ctx.quadraticCurveTo(length * .5, length * .32, 0, 0);
      ctx.fillStyle = n % 2 ? '#b0a66c' : '#948c51';
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(x(current), y(current));
    ctx.scale(scale, scale);
    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 14);
    glow.addColorStop(0, 'rgba(255,230,160,.98)');
    glow.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-14, -14, 28, 28);
    if (current > .97) {
      const bloom = (current - .97) / .03;
      ctx.scale(bloom, bloom);
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.ellipse(9, 0, 8, 3.8, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#f5f3ce';
        ctx.strokeStyle = '#968956';
        ctx.fill();
        ctx.lineWidth = .8;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function resize() {
    const scale = Math.min(devicePixelRatio || 1, 2);
    width = vine.clientWidth;
    height = vine.clientHeight;
    vine.width = Math.round(width * scale);
    vine.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    schedule();
  }
  window.addEventListener('scroll', schedule, { passive: true });
  new ResizeObserver(resize).observe(vine);
  window.addEventListener('pageshow', schedule);
  new ResizeObserver(schedule).observe(document.body);
  resize();
})();

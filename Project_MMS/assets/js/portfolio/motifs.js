(function portfolioMotifs() {
  // Each drawing uses its host's ink and paper. Build repeated shapes once
  // per page, with no external SVG requests or per-frame geometry updates.
  const repeat = (n, draw) => Array.from({length: n}, (_, i) => draw(i)).join('');
  const radial = (count, shape) => repeat(count, i =>
    `<g transform="rotate(${i * 360 / count})">${shape}</g>`);
  const paper = 'var(--motif-paper)';
  const point = (x, y) => `${x.toFixed(2)} ${y.toFixed(2)}`;

  function rosette() {
    // The engraved vein follows the bend of the petal.
    const petal = `
      <path d="M-4 -28 C-10 -51 -40 -96 -32 -134 C-25 -172 19 -178 32 -146
        C45 -111 5 -69 -4 -28Z"/>
      <path d="M-4 -38 Q-2 -96 13 -134 Q1 -78 -4 -38" fill="${paper}"/>
      <path d="M-6 -65 Q-13 -119 -1 -147 M-13 -89 Q-22 -119 -14 -135"
        stroke="${paper}" stroke-width="1.6" fill="none"/>`;
    return `
      <g class="motif-turn"><g class="motif-bloom">${radial(11, petal)}</g></g>
      <circle r="35" fill="${paper}" stroke="currentColor" stroke-width="3"/>
      <circle r="26"/>
      <g fill="${paper}">${radial(10, '<circle cy="-17" r="2.8"/>')}<circle r="6"/></g>
      <g class="motif-flakes">
        <path d="M-160 -71 Q-188 -80 -188 -116 Q-153 -110 -160 -71"/>
        <path d="M-114 -134 Q-112 -162 -142 -169 Q-141 -138 -114 -134"/>
        <circle cx="-156" cy="-136" r="4"/>
      </g>`;
  }

  function portal() {
    // Successive archways share a vanishing point near the lower right.
    const arch = 'M-99 124V-33a99 99 0 0 1 198 0V124Z';
    const spiral = repeat(116, i => {
      const angle = -i * .115;
      const r = 3 + i * .47;
      return (i ? 'L' : 'M') + point(r * Math.cos(angle), r * Math.sin(angle));
    });
    return `
      <g transform="rotate(13)">
        ${repeat(7, i => `
          <g transform="translate(${(i-3)*17} ${(i-3)*7}) scale(${1.04-i*.05})">
            <g class="motif-gate" style="--layer:${i-6}">
              <path d="${arch}" fill="${paper}" stroke="${paper}" stroke-width="17"/>
              <path d="${arch}" fill="none" stroke="currentColor" stroke-width="10"/>
            </g>
          </g>`)}
        <g transform="translate(51 -2)">
          <g class="motif-turn"><path d="${spiral}" fill="none" stroke="currentColor" stroke-width="7"/>
            <circle cx="45" cy="-38" r="7"/></g>
        </g>
        <path d="M-19 113 38 65H53L-2 113ZM10 113 58 65H64L22 113ZM35 113 68 65H72L45 113ZM58 113 78 65H81L68 113ZM82 113 89 65H92L92 113Z"/>
      </g>`;
  }

  function sound() {
    // Two families of cubic curves meet along the same diagonal. Taper the
    // lines towards the knot to make the wave fold back over itself.
    const loop = i => {
      const a = i / 17;
      const h = 130 - a * 64;
      const x = 176 - a * 48;
      const y = (a - .5) * 64;
      return `M0 ${y} C${x*.51} ${h} ${x} ${h} ${x} 0
        C${x} ${-h} ${x*.51} ${-h} 0 ${y}
        C${-x*.51} ${h} ${-x} ${h} ${-x} 0
        C${-x} ${-h} ${-x*.51} ${-h} 0 ${y}`;
    };
    return `
      <g transform="rotate(-26)">
        <g class="motif-sound" fill="none" stroke="currentColor">
          ${repeat(18, i => `<path d="${loop(i)}" stroke-width="${i % 17 ? 1.85 : 3.8}"/>`)}
        </g>
        <g stroke="currentColor" stroke-width="3">
          ${repeat(13, i => {
            const height = 6 + 26 * Math.sin(i * Math.PI / 12) ** 2 * (i % 2 ? .55 : 1);
            const x = (i - 6) * 7;
            return `<path class="motif-meter" style="animation-delay:${-i * .13}s" d="M${x} ${-95-height/2}v${height}"/>`;
          })}
        </g>
        <g class="motif-pulse"><circle cx="100" r="11"/><circle cx="-100" r="11"/></g>
      </g>`;
  }

  function sculpture() {
    const tile = 'M-117 -5 -14 -48 Q0 -54 14 -48 L117 -5 Q130 0 117 5 L14 48 Q0 54 -14 48 L-117 5 Q-130 0 -117 -5Z';
    return `
      <g transform="translate(-6 23)">
        ${[78,42,6].map((y,i) => `
          <g transform="translate(0 ${y})">
            <g class="motif-slab" style="--layer:${1-i}" stroke="currentColor" stroke-width="3">
              <path d="M-123 0V14Q-123 17 -117 20L-14 63Q0 69 14 63L117 20Q123 17 123 14V0Z"/>
              <path d="M-122 1V14L-3 65V47Z" fill="${paper}"/>
              <path d="${tile}" fill="${paper}"/>
              <ellipse rx="66" ry="24"/>
              <path d="M-59 5Q0 -21 59 5Q0 42 -59 5Z" fill="${paper}" stroke="none"/>
            </g>
          </g>`).join('')}
      </g>
      <g transform="translate(6 -99) rotate(-21)">
        <g class="motif-planet">
          <ellipse rx="143" ry="26" fill="none" stroke="currentColor" stroke-width="3"/>
          <circle r="68" fill="${paper}" stroke="currentColor" stroke-width="3.5"/>
          <circle r="62"/>
          <g fill="none" stroke="${paper}" stroke-width="2">
            ${repeat(10, i => {
              const y = -51 + 11 * i;
              const x = Math.sqrt(62 * 62 - y * y);
              return `<path d="M${-x} ${y} Q0 ${y + x * .42} ${x} ${y}"/>`;
            })}
          </g>
          <path d="M-142 2C-137 36 137 36 142 2" stroke="${paper}" stroke-width="10" fill="none"/>
          <path d="M-143 0A143 26 0 0 0 143 0" stroke="currentColor" stroke-width="4" fill="none"/>
          <circle cx="-112" cy="16" r="9"/>
        </g>
      </g>`;
  }

  function emblem() {
    const loop = `<path d="M-52 -49C-85 -164 23 -210 60 -125C77 -84 34 -48 -15 -26"
      fill="none" stroke="currentColor" stroke-width="9"/>
      <path d="M-42 -54C-58 -142 17 -185 43 -121C58 -84 12 -54 -27 -40"
      fill="none" stroke="currentColor" stroke-width="2.5"/>`;
    return `
      <g class="motif-turn">
        ${radial(6, '<g class="motif-loop">' + loop + '</g>')}
        <g transform="rotate(30)">${radial(6, '<circle cy="-152" r="6"/>')}</g>
      </g>
      <circle r="80" fill="${paper}" stroke="currentColor" stroke-width="3"/>
      <circle r="70"/>
      <g fill="${paper}">
        <path d="M-43 -33H12L-28 21H2L10 8H13L8 31H-48L-9 -23H-33L-44 -9H-47Z"/>
        <path d="M18 -33H47L49 -14H46L39 -24H30V23L40 31H13L19 21V-24H12Z"/>
      </g>`;
  }

  function dandelion() {
    const seed = `
      <path d="M0 0V-49M-13 -58Q-11 -49 0 -49 Q12 -49 13 -58
        M-8 -62Q-6 -50 0 -49Q6 -50 8 -62 M0 -49V-64"
        fill="none" stroke="currentColor" stroke-width="1.7"/>
      <ellipse ry="5.5" rx="2.3"/>`;
    return `
      <defs><path id="seed-type" d="M0 -149A149 149 0 1 1 0 149A149 149 0 1 1 0 -149Z"/></defs>
      <g class="motif-turn">
        <text font-size="19" font-weight="bold" letter-spacing="3.2">
          <textPath href="#seed-type" textLength="929" lengthAdjust="spacing">ZHULDYZ TASHBOLAT • GRAPHIC DESIGN • ALMATY • MULTIMEDIA • </textPath>
        </text>
      </g>
      <circle r="134" fill="none" stroke="currentColor" stroke-width="1.2"/>
      <path d="M8 134Q13 47 -31 -21Q19 30 14 133Z"/>
      <path d="M9 103Q9 49 68 26Q51 66 9 103M8 105Q-38 98 -61 46Q-8 60 8 105"/>
      <path d="M-47 57L10 104L52 43" fill="none" stroke="${paper}" stroke-width="1.8"/>
      <g transform="translate(-29 -21)">
        <g class="motif-seedhead">
          ${repeat(27, i => {
            const angle = i * 12 + 76;
            const scale = .86 + .36 * Math.sin(i * 4.1) ** 2;
            return `<g transform="rotate(${angle}) scale(${scale})">${seed}</g>`;
          })}
          <circle r="11"/>
        </g>
      </g>
      ${[[14,-39,35,.93],[47,-17,63,.82],[29,-70,56,.57]].map(([x,y,angle,scale],i) =>
        `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})"><g class="motif-seed" style="animation-delay:${-i*2}s">${seed}</g></g>`).join('')}`;
  }

  function sprig() {
    const leaf = `
      <path d="M0 0C1 -59 22 -87 93 -95C75 -37 61 -7 0 0"/>
      <path d="M3 -4L78 -83M25 -28L23 -53M39 -43L41 -66M26 -28L55 -35M40 -44L67 -52"
        stroke="${paper}" stroke-width="2" fill="none"/>`;
    const side = `
      <path d="M0 0C-41 -4 -60 -43 -57 -86Q-6 -72 0 -13Z" stroke="${paper}" stroke-width="3"/>
      <path d="M-6 -9Q-32 -34 -46 -66" stroke="${paper}" stroke-width="2" fill="none"/>`;
    return `
      <path d="M-174 80Q-77 61 -7 10Q48 -29 87 -30 M-114 64Q-61 46 -47 -23"
        fill="none" stroke="currentColor" stroke-width="5"/>
      <g transform="translate(-82 50) rotate(-78) scale(.92)">${leaf}</g>
      <g transform="translate(-47 -19) rotate(-31) scale(.78)">${leaf}</g>
      <g transform="translate(-67 44) rotate(69) scale(.92)">${leaf}</g>
      <g transform="translate(11 0) rotate(75) scale(1.08)">${leaf}</g>
      <g transform="translate(80 -30) rotate(64)">
        <path d="M0 0C-57 -44 -8 -114 0 -119C12 -108 54 -38 0 0Z"/>
        <g class="motif-bud">${side}</g>
        <g transform="scale(-1 1)"><g class="motif-bud">${side}</g></g>
      </g>`;
  }

  function butterfly() {
    const wing = `
      <path d="M3 -14C29 -80 133 -147 166 -111C185 -91 148 -52 135 -23Q119 6 72 5
        Q138 19 98 74C88 93 66 78 56 95Q22 113 5 32Z" stroke="currentColor" stroke-width="5" fill="${paper}"/>
      <path d="M10 -3Q71 -102 141 -107C120 -83 100 -64 10 -3
        M23 -4L141 -86Q127 -25 23 -4M21 8Q89 3 87 55Q56 24 21 8M10 13Q56 38 53 79Q23 77 10 13"/>
      <circle cx="152" cy="-95" r="5"/><circle cx="121" cy="-20" r="5"/><circle cx="96" cy="-10" r="4"/>
      <circle cx="70" cy="66" r="6"/>`;
    return `<g class="motif-wing">${wing}</g><g transform="scale(-1 1)"><g class="motif-wing">${wing}</g></g>
      <ellipse rx="8" ry="49"/><path d="M-26 -74Q-2 -59 0 -22 Q2 -59 26 -74" fill="none" stroke="currentColor" stroke-width="5"/>`;
  }

  function constellation() {
    const pins = [[-176,42],[-106,-20],[-17,1],[60,-85],[104,-29],[176,8],[26,73]];
    return `
      <path d="M-176 42L-106 -20L-17 1L60 -85L104 -29L176 8M104 -29L26 73L-17 1"
        stroke="currentColor" stroke-width="1.4" opacity=".63" fill="none"/>
      <g transform="rotate(-21)">
        <ellipse rx="175" ry="53" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="3 7" opacity=".6"/>
        <circle cy="53" r="4"/>
      </g>
      ${pins.map(([x,y],i) => `
        <g transform="translate(${x} ${y})">
          <circle r="${i%3 === 0 ? 6 : 4}" class="motif-star" style="animation-delay:${-i*.6}s"/>
          ${i%3 === 0 ? '<circle r="12" fill="none" stroke="currentColor" opacity=".56"/>' : ''}
        </g>`).join('')}`;
  }

  const drawings = {rosette, portal, sound, sculpture, emblem, dandelion, sprig, butterfly, constellation};
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const observer = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
    for (const entry of entries) entry.target.classList.toggle('motif-paused', !entry.isIntersecting);
  });

  for (const el of document.querySelectorAll('[data-motif]')) {
    const name = el.dataset.motif;
    const draw = drawings[name];
    if (!draw) continue;
    const frame = name === 'sprig' ? '-190 -122 380 226' : '-190 -190 380 380';
    el.innerHTML = `<svg viewBox="${frame}" fill="currentColor" stroke-linecap="round" stroke-linejoin="round"
      focusable="false" aria-hidden="true">${draw()}</svg>`;
    if (observer) observer.observe(el);
  }

  // Move only the artwork, keeping titles and the link targets stationary.
  for (const host of document.querySelectorAll('.home-work-card, .portfolio-category-card, .page-hero, .s-home .hero, .intro-section, .about-story')) {
    const art = host.querySelector('.garden-sky, [data-motif]');
    if (!art) continue;
    host.addEventListener('pointermove', event => {
      if (motion.matches || event.pointerType === 'touch' || host.parentElement.classList.contains('is-dragging')) return;
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      art.style.setProperty('--mx', ((event.clientX - rect.left) / rect.width - .5) * 30 + 'px');
      art.style.setProperty('--my', ((event.clientY - rect.top) / rect.height - .5) * 22 + 'px');
    }, {passive:true});
    host.addEventListener('pointerleave', () => {
      art.style.removeProperty('--mx');
      art.style.removeProperty('--my');
    });
  }
})();

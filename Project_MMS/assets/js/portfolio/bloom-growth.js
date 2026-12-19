// Both gardens use the same clock. Only newly planted flowers get a clock.
// Capping the interval keeps a slow frame from skipping an entire stage.
const duration = 2700;

function ease(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

export function startGrowth() {
  return { elapsed: 0, last: performance.now() };
}

export function advanceGrowth(clock, now) {
  clock.elapsed += Math.max(0, Math.min(100, now - clock.last));
  clock.last = now;
  return clock.elapsed < duration;
}

export function growthAt(ms) {
  return {
    stem: ease(ms / 1180),
    lowerLeaf: ease((ms - 440) / 650),
    upperLeaf: ease((ms - 700) / 660),
    bud: ease((ms - 1080) / 520),
    bloom: ease((ms - 1580) / 1120),
    center: ease((ms - 1940) / 660)
  };
}

// Unfold the outer petals first, then the inner row, in a short spiral.
export function petalOpening(bloom, index, count) {
  const delay = .21 * (index % 2) + .25 * index / count;
  return ease((bloom - delay) / .56);
}

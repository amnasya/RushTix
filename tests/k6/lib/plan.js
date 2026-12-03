// Helper murni (tanpa import k6) untuk merencanakan beban. Durasi selalu dalam detik.

export function userEmail(n) {
  return `user${String(n).padStart(5, '0')}@rushtix.test`;
}

// Jumlah iterasi yang direncanakan executor arrival-rate = luas di bawah kurva laju (trapesium).
export function plannedIterations(stages, startRate = 0) {
  let total = 0;
  let previous = startRate;
  for (const { target, duration } of stages) {
    total += ((previous + target) / 2) * duration;
    previous = target;
  }
  return Math.ceil(total);
}

export function toK6Stages(stages) {
  return stages.map(({ target, duration }) => ({ target, duration: `${duration}s` }));
}

export function stairStages({ start, step, steps, ramp, hold }) {
  const stages = [];
  for (let i = 0; i < steps; i++) {
    const target = start + i * step;
    stages.push({ target, duration: ramp }, { target, duration: hold });
  }
  return stages;
}

export function totalDuration(stages) {
  return stages.reduce((sum, s) => sum + s.duration, 0);
}

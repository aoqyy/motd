function fieldScene(frame, sample, scale = Math.min(frame.width, frame.height) / 2) {
  const { columns, rows, advance, lineHeight, levels, cells } = frame;
  for (let row = 0; row < rows; row++) {
    const y = (row - rows / 2) * lineHeight / scale;
    for (let column = 0; column < columns; column++) {
      const x = (column - columns / 2) * advance / scale;
      cells[row * columns + column] = Math.min(levels, Math.floor(sample(x, y) * (levels + 1)));
    }
  }
}

function orbit(frame, time, intensity) {
  fieldScene(frame, (x, y) => {
    const radius = Math.hypot(x, y);
    if (radius < .33 || radius > .85) return 0;
    const angle = Math.atan2(y, x) + time * .24;
    const ring = .57 + (.08 + .06 * intensity) * Math.cos(angle * 3);
    const distance = Math.abs(radius - ring);
    if (distance > .095) return 0;
    return (1 - distance / .1) * (.53 + .47 * Math.cos(angle * 9 - time * .7) ** 2);
  });
}

function wave(frame, time, intensity) {
  const phase = time * 1.5;
  const amplitude = .35 + .25 * (intensity - .65);
  fieldScene(frame, (x, y) => {
    const distance = y - amplitude * Math.sin(5 * x + phase);
    if (Math.abs(distance) > .36) return 0;
    return Math.exp(-distance * distance * 18) * (.65 + .35 * Math.cos(x * 9 - phase));
  }, frame.height / 2);
}

function vortex(frame, time, intensity) {
  fieldScene(frame, (x, y) => {
    const radius = Math.hypot(x, y);
    if (radius > .94 || radius < .045) return 0;
    const angle = Math.atan2(y, x);
    const spiral = .5 + .5 * Math.cos(3 * angle - radius * 14 + time * (1.45 + intensity));
    if (spiral < .66) return 0;
    return spiral ** 3 * (1 - radius * .55);
  });
}

const TORUS_POINTS = (() => {
  const points = [];
  for (let major = 0; major < Math.PI * 2; major += .033) {
    const cosMajor = Math.cos(major);
    const sinMajor = Math.sin(major);
    for (let minor = 0; minor < Math.PI * 2; minor += .067) {
      const cosMinor = Math.cos(minor);
      const sinMinor = Math.sin(minor);
      const radius = 1.15 + .43 * cosMinor;
      points.push([radius * cosMajor, radius * sinMajor, .43 * sinMinor,
        cosMinor * cosMajor, cosMinor * sinMajor, sinMinor]);
    }
  }
  return points;
})();

function torus(frame, time, intensity) {
  const { width, height, advance, lineHeight, columns, rows, cells, depth, levels } = frame;
  const a = .35 + time * .29;
  const b = .3 + time * .19;
  const cosA = Math.cos(a), sinA = Math.sin(a);
  const cosB = Math.cos(b), sinB = Math.sin(b);
  const scale = Math.min(width, height) * 1.08;
  cells.fill(0);
  depth.fill(0);

  for (const [x, y, z, nx, ny, nz] of TORUS_POINTS) {
    // Rotate around X then Y, and project using perspective. Depth uses the reciprocal
    // camera distance so nearer surfaces replace farther surfaces in each character cell.
    const y1 = y * cosA - z * sinA;
    const z1 = y * sinA + z * cosA;
    const x2 = x * cosB + z1 * sinB;
    const z2 = z1 * cosB - x * sinB;
    const near = 1 / (4.4 - z2);
    const column = Math.floor(columns / 2 + x2 * near * scale / advance);
    const row = Math.floor(rows / 2 - y1 * near * scale / lineHeight);
    if (column < 0 || column >= columns || row < 0 || row >= rows) continue;
    const index = row * columns + column;
    if (near <= depth[index]) continue;

    const normalY = ny * cosA - nz * sinA;
    const normalZ = ny * sinA + nz * cosA;
    const facing = normalZ * cosB - nx * sinB;
    const light = Math.max(0, .62 * normalY + .78 * facing);
    depth[index] = near;
    cells[index] = Math.min(levels, Math.ceil((.19 + light * (.62 + .18 * intensity)) * levels));
  }
}

function plotPoint(frame, x, y, level) {
  const { columns, rows, cells, levels } = frame;
  const column = Math.floor(columns / 2 + x / frame.advance);
  const row = Math.floor(rows / 2 + y / frame.lineHeight);
  if (row < 0 || column < 0 || row >= rows || column >= columns) return;
  const index = row * columns + column;
  cells[index] = Math.max(cells[index], Math.round(Math.min(1, level) * levels));
}

const CUBE_EDGES = Array.from({ length: 8 }, (_, vertex) => [1, 2, 4]
  .filter((axis) => (vertex & axis) === 0)
  .map((axis) => [vertex, vertex | axis])).flat();

function cube(frame, time, intensity) {
  frame.cells.fill(0);
  const scale = Math.min(frame.width, frame.height) * .93;
  const a = .44 + time * .34;
  const b = .68 + time * .22;
  const vertices = Array.from({ length: 8 }, (_, i) => {
    const x = i & 1 ? 1 : -1;
    const y = i & 2 ? 1 : -1;
    const z = i & 4 ? 1 : -1;
    const y1 = y * Math.cos(a) - z * Math.sin(a);
    const z1 = y * Math.sin(a) + z * Math.cos(a);
    const x2 = x * Math.cos(b) + z1 * Math.sin(b);
    const z2 = z1 * Math.cos(b) - x * Math.sin(b);
    const perspective = scale / (4.8 - z2);
    return [x2 * perspective, y1 * perspective, z2];
  });
  for (const [a, b] of CUBE_EDGES) {
    const [x, y, z] = vertices[a];
    const [u, v, w] = vertices[b];
    const steps = Math.max(1, Math.ceil(Math.hypot((u - x) / frame.advance, (v - y) / frame.lineHeight) * 2));
    for (let step = 0; step <= steps; step++) {
      const t = step / steps;
      const depth = z + (w - z) * t;
      plotPoint(frame, x + (u - x) * t, y + (v - y) * t, .59 + depth * (.12 + intensity * .12));
    }
  }
}

function terrain(frame, time, intensity) {
  frame.cells.fill(0);
  const height = frame.height;
  const space = Math.min(frame.width, height) / 2;
  const hills = (x, z) => (.12 + .12 * intensity) * Math.sin(x * 2.8 + z * .7 + time * .5)
    + .13 * Math.sin(x * 3 - z * 1.3 - time * .32);
  for (let depth = 1; depth <= 12; depth++) {
    const z = depth / 12;
    const perspective = .3 + z * .7;
    const width = Math.min(frame.width * .49, space * 1.55 * perspective);
    for (let x = -width; x <= width; x += frame.advance * .52) {
      const y = height * (-.22 + .58 * z * z) + hills(x / space / perspective, depth) * height * perspective;
      plotPoint(frame, x, y, .26 + z * .62);
    }
  }
}

function fireflies(frame, time, intensity) {
  frame.cells.fill(0);
  const width = Math.min(frame.width * .84, frame.height * 2.5);
  for (let i = 1; i <= 42; i++) {
    const phase = i * 2.39996;
    const x = width * (.32 * Math.sin(phase * 2) + .13 * Math.cos(phase + time * (.21 + i % 4 * .04)));
    const y = frame.height * (.27 * Math.cos(phase * 3) + .12 * Math.sin(phase - time * .42));
    const glow = .3 + (.4 + .25 * intensity) * (.5 + .5 * Math.sin(time * .65 + phase)) ** 2;
    plotPoint(frame, x, y, glow);
  }
}

const ASCII_SCENES = { orbit, wave, vortex, torus, cube, terrain, fireflies };

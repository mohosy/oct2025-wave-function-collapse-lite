const canvas = document.getElementById("grid");
const ctx = canvas.getContext("2d");
const sizeEl = document.getElementById("size");
const speedEl = document.getElementById("speed");
const seedEl = document.getElementById("seed");
const collapsedEl = document.getElementById("collapsed");
const contradictionsEl = document.getElementById("contradictions");
const statusEl = document.getElementById("status");

const tiles = [
  { id: "field", color: "#6fbf73", edges: ["land", "land", "land", "land"], w: 5 },
  { id: "road-h", color: "#d1a46a", edges: ["land", "road", "land", "road"], w: 2 },
  { id: "road-v", color: "#c7955c", edges: ["road", "land", "road", "land"], w: 2 },
  { id: "river-h", color: "#57a5e5", edges: ["land", "river", "land", "river"], w: 1 },
  { id: "river-v", color: "#4c92cd", edges: ["river", "land", "river", "land"], w: 1 },
  { id: "cross", color: "#bf8d52", edges: ["road", "road", "road", "road"], w: 1 },
  { id: "pond", color: "#3d7db5", edges: ["river", "river", "river", "river"], w: 0.6 }
];

const dirs = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0]
];

let rng = mulberry32(2025);
let N = 26;
let grid = [];
let running = false;
let contradictions = 0;
let timer = null;

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function weightedPick(options) {
  let sum = 0;
  options.forEach((id) => {
    sum += tiles.find((t) => t.id === id).w;
  });
  let r = rng() * Math.max(sum, 0.0001);
  for (const id of options) {
    r -= tiles.find((t) => t.id === id).w;
    if (r <= 0) return id;
  }
  return options[options.length - 1];
}

function reset() {
  N = Number(sizeEl.value);
  rng = mulberry32(parseInt(seedEl.value, 10) || 2025);
  contradictions = 0;
  grid = Array.from({ length: N }, () =>
    Array.from({ length: N }, () => ({ options: tiles.map((t) => t.id), collapsed: false }))
  );
  collapsedEl.textContent = "0";
  contradictionsEl.textContent = "0";
  statusEl.textContent = "Ready";
  draw();
}

function entropy(cell) {
  return cell.collapsed ? Infinity : cell.options.length;
}

function pickCell() {
  let best = null;
  let bestE = Infinity;
  for (let y = 0; y < N; y += 1) {
    for (let x = 0; x < N; x += 1) {
      const e = entropy(grid[y][x]);
      if (e > 1 && e < bestE) {
        bestE = e;
        best = { x, y };
      }
    }
  }
  return best;
}

function compatible(a, b, dir) {
  const tA = tiles.find((t) => t.id === a);
  const tB = tiles.find((t) => t.id === b);
  const opposite = (dir + 2) % 4;
  return tA.edges[dir] === tB.edges[opposite];
}

function propagate(startX, startY) {
  const q = [[startX, startY]];
  while (q.length) {
    const [x, y] = q.shift();
    const cell = grid[y][x];

    for (let d = 0; d < 4; d += 1) {
      const nx = x + dirs[d][0];
      const ny = y + dirs[d][1];
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;

      const neighbor = grid[ny][nx];
      const before = neighbor.options.length;

      neighbor.options = neighbor.options.filter((nOpt) =>
        cell.options.some((cOpt) => compatible(cOpt, nOpt, d))
      );

      if (neighbor.options.length === 0) {
        contradictions += 1;
        neighbor.options = [tiles[Math.floor(rng() * tiles.length)].id];
      }

      if (neighbor.options.length !== before) q.push([nx, ny]);
    }
  }
}

function step() {
  const target = pickCell();
  if (!target) {
    statusEl.textContent = "Completed";
    stop();
    draw();
    return;
  }

  const cell = grid[target.y][target.x];
  const choice = weightedPick(cell.options);
  cell.options = [choice];
  cell.collapsed = true;

  propagate(target.x, target.y);
  draw();

  const collapsed = grid.flat().filter((c) => c.options.length === 1).length;
  collapsedEl.textContent = String(collapsed);
  contradictionsEl.textContent = String(contradictions);
  statusEl.textContent = running ? "Running" : "Stepping";
}

function draw() {
  const s = canvas.width / N;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < N; y += 1) {
    for (let x = 0; x < N; x += 1) {
      const c = grid[y][x];
      if (c.options.length === 1) {
        const tile = tiles.find((t) => t.id === c.options[0]);
        ctx.fillStyle = tile.color;
      } else {
        const shade = 30 + Math.min(180, c.options.length * 18);
        ctx.fillStyle = `rgb(${shade * 0.6}, ${shade * 0.7}, ${shade})`;
      }
      ctx.fillRect(x * s, y * s, s, s);
    }
  }

  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  for (let i = 0; i <= N; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * s, 0);
    ctx.lineTo(i * s, canvas.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * s);
    ctx.lineTo(canvas.width, i * s);
    ctx.stroke();
  }
}

function run() {
  stop();
  running = true;
  statusEl.textContent = "Running";
  timer = setInterval(step, Number(speedEl.value));
}

function stop() {
  running = false;
  if (timer) clearInterval(timer);
  timer = null;
}

document.getElementById("run").addEventListener("click", run);
document.getElementById("pause").addEventListener("click", () => {
  stop();
  statusEl.textContent = "Paused";
});
document.getElementById("step").addEventListener("click", () => {
  stop();
  step();
});
document.getElementById("reset").addEventListener("click", () => {
  stop();
  reset();
});

reset();

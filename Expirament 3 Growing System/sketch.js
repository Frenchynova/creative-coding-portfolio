// Growing System
// Generative artwork that slowly builds itself on screen.
// Press R for a new version, S to save, P to pause, and H to hide the info bar.

let seed;
let generation = 0;

let bgLayer;
let artLayer;

let agents = [];
let activeTips = [];

let paused = false;
let showHUD = true;
let finished = false;

let stepCount = 0;
let maxSteps;

let centre;
let bounds;
let settings;
let palette;

const palettes = [
  {
    name: "Museum Clay",
    bgTop: [34, 16, 95],
    bgBottom: [28, 22, 88],
    ink: [22, 24, 12],
    softInk: [26, 18, 32],
    colors: [
      [12, 76, 82],
      [34, 70, 90],
      [190, 46, 58],
      [335, 38, 72],
      [115, 26, 48],
    ],
  },
  {
    name: "Night Blueprint",
    bgTop: [226, 26, 10],
    bgBottom: [238, 34, 6],
    ink: [42, 10, 96],
    softInk: [210, 18, 30],
    colors: [
      [190, 70, 92],
      [165, 52, 78],
      [42, 64, 94],
      [315, 42, 84],
      [20, 76, 88],
    ],
  },
  {
    name: "Ivory Circuit",
    bgTop: [42, 10, 97],
    bgBottom: [34, 14, 91],
    ink: [28, 18, 14],
    softInk: [32, 16, 36],
    colors: [
      [20, 82, 78],
      [42, 68, 88],
      [198, 44, 56],
      [348, 42, 70],
      [140, 28, 46],
    ],
  },
  {
    name: "Digital Garden",
    bgTop: [160, 20, 13],
    bgBottom: [190, 26, 7],
    ink: [45, 8, 95],
    softInk: [170, 18, 26],
    colors: [
      [150, 66, 88],
      [188, 62, 92],
      [42, 48, 96],
      [310, 38, 80],
      [18, 68, 88],
    ],
  },
];

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);

  colorMode(HSB, 360, 100, 100, 100);
  angleMode(RADIANS);

  generate();
}

function draw() {
  image(bgLayer, 0, 0);
  image(artLayer, 0, 0);

  activeTips = [];

  if (!paused && !finished) {
    for (let i = 0; i < settings.speed; i++) {
      stepSystem();
    }
  }

  drawActiveTips();

  if (showHUD) {
    drawHUD();
  }
}

// Starts a new artwork
function generate() {
  generation++;
  seed = floor(random(999999999));

  randomSeed(seed);
  noiseSeed(seed);

  palette = random(palettes);

  centre = {
    x: width / 2 + random(-width * 0.06, width * 0.06),
    y: height / 2 + random(-height * 0.06, height * 0.06),
  };

  const margin = min(width, height) * 0.07;

  bounds = {
    x: margin,
    y: margin,
    w: width - margin * 2,
    h: height - margin * 2,
  };

  // These values change the personality of each generation.
  settings = {
    symmetry: floor(random(4, 8)),
    mirror: random() < 0.55,
    noiseScale: random(0.0022, 0.005),
    turn: random(0.035, 0.095),
    orbitBias: random(0.18, 0.44),
    spin: random([-1, 1]),
    maxAgents: floor(random(95, 145)),
    startAgents: floor(random(5, 9)),
    branchChance: random(0.004, 0.011),
    nodeChance: random(0.012, 0.026),
    glyphChance: random(0.006, 0.014),
    speed: 1,
    lineAlpha: random(34, 58),
  };

  maxSteps = floor(random(1600, 2600));

  stepCount = 0;
  finished = false;
  paused = false;

  bgLayer = createGraphics(width, height);
  bgLayer.pixelDensity(1);
  bgLayer.colorMode(HSB, 360, 100, 100, 100);

  artLayer = createGraphics(width, height);
  artLayer.pixelDensity(1);
  artLayer.colorMode(HSB, 360, 100, 100, 100);
  artLayer.angleMode(RADIANS);
  artLayer.clear();

  buildBackground();
  drawStartingSeed();

  agents = [];
  spawnOpeningAgents();
}

// Draws the background once, then leaves it alone
function buildBackground() {
  bgLayer.noStroke();

  for (let y = 0; y < height; y += 3) {
    const t = y / height;

    const h = lerp(palette.bgTop[0], palette.bgBottom[0], t);
    const s = lerp(palette.bgTop[1], palette.bgBottom[1], t);
    const b = lerp(palette.bgTop[2], palette.bgBottom[2], t);

    bgLayer.fill(h, s, b, 100);
    bgLayer.rect(0, y, width, 3);
  }

  // A bit of grain makes the background feel less flat.
  for (let i = 0; i < 2600; i++) {
    bgLayer.fill(0, 0, random(80, 100), random(1.5, 5));
    bgLayer.circle(random(width), random(height), random(0.5, 2.1));
  }

  for (let i = 0; i < 900; i++) {
    bgLayer.fill(
      palette.ink[0],
      palette.ink[1],
      palette.ink[2],
      random(1, 4)
    );
    bgLayer.circle(random(width), random(height), random(0.4, 1.4));
  }

  bgLayer.noFill();

  bgLayer.stroke(palette.ink[0], palette.ink[1], palette.ink[2], 40);
  bgLayer.strokeWeight(1.2);
  bgLayer.rect(bounds.x, bounds.y, bounds.w, bounds.h);

  bgLayer.stroke(palette.ink[0], palette.ink[1], palette.ink[2], 12);
  bgLayer.strokeWeight(6);
  bgLayer.rect(bounds.x, bounds.y, bounds.w, bounds.h);
}

// The small mark in the middle where the system begins
function drawStartingSeed() {
  const c = random(palette.colors);

  artLayer.push();
  artLayer.noFill();

  for (let r = 12; r < 75; r += 16) {
    artLayer.stroke(c[0], c[1], c[2], 18);
    artLayer.strokeWeight(1);
    artLayer.circle(centre.x, centre.y, r);
  }

  artLayer.noStroke();
  artLayer.fill(c[0], c[1], c[2], 70);
  artLayer.circle(centre.x, centre.y, 8);

  artLayer.fill(0, 0, 100, 60);
  artLayer.circle(centre.x - 2, centre.y - 2, 3);

  artLayer.pop();
}

// Creates the first few moving points
function spawnOpeningAgents() {
  const radius = min(width, height) * random(0.015, 0.06);

  for (let i = 0; i < settings.startAgents; i++) {
    const angle = (TWO_PI / settings.startAgents) * i + random(-0.25, 0.25);

    const x = centre.x + cos(angle) * radius;
    const y = centre.y + sin(angle) * radius;

    agents.push(new Grower(x, y, angle, random(palette.colors), 0));
  }
}

// One step of the drawing system
function stepSystem() {
  if (stepCount > maxSteps || agents.length === 0) {
    finished = true;
    drawFinalSignature();
    return;
  }

  // Every so often, add a few more agents away from the centre.
  if (stepCount % 220 === 0 && agents.length < settings.maxAgents * 0.65) {
    spawnSatelliteBurst();
  }

  for (let i = agents.length - 1; i >= 0; i--) {
    const agent = agents[i];

    if (agent.alive) {
      agent.update();
    } else {
      agents.splice(i, 1);
    }
  }

  stepCount++;
}

// Adds a small burst of growth somewhere around the centre
function spawnSatelliteBurst() {
  const ring = random(min(width, height) * 0.08, min(width, height) * 0.32);
  const count = floor(random(2, 5));

  for (let i = 0; i < count; i++) {
    if (agents.length >= settings.maxAgents) return;

    const angle = random(TWO_PI);
    const x = centre.x + cos(angle) * ring;
    const y = centre.y + sin(angle) * ring;

    if (!insideBounds(x, y)) continue;

    const dir = angle + HALF_PI * random([-1, 1]);

    agents.push(new Grower(x, y, dir, random(palette.colors), 1));
    drawNodeSym(x, y, random(palette.colors), random(10, 24), 35);
  }
}

// A grower is one moving point that leaves marks behind
class Grower {
  constructor(x, y, angle, col, depth) {
    this.pos = createVector(x, y);
    this.prev = this.pos.copy();

    this.angle = angle;
    this.col = col;
    this.depth = depth;

    this.speed = random(0.75, 1.85) * map(depth, 0, 4, 1, 0.72);
    this.weight = random(0.55, 1.7) * map(depth, 0, 4, 1, 0.66);

    this.life = floor(random(140, 420) * map(depth, 0, 4, 1, 0.68));
    this.maxLife = this.life;

    this.age = 0;
    this.alive = true;
    this.phase = random(9999);
  }

  update() {
    this.prev.set(this.pos);

    const dx = this.pos.x - centre.x;
    const dy = this.pos.y - centre.y;

    const radial = atan2(dy, dx);
    const tangent = radial + HALF_PI * settings.spin;

    const n = noise(
      this.pos.x * settings.noiseScale,
      this.pos.y * settings.noiseScale,
      stepCount * 0.003 + this.phase
    );

    const flowAngle = n * TWO_PI * 3.5;
    const targetAngle = mixAngle(flowAngle, tangent, settings.orbitBias);

    this.angle = lerpAngle(this.angle, targetAngle, settings.turn);

    // This small wave stops the paths from looking too mechanical.
    this.angle += sin(stepCount * 0.025 + this.phase) * 0.035;

    this.pos.x += cos(this.angle) * this.speed;
    this.pos.y += sin(this.angle) * this.speed;

    const alpha = settings.lineAlpha * map(this.life, 0, this.maxLife, 0.35, 1);

    drawSegmentSym(
      this.prev.x,
      this.prev.y,
      this.pos.x,
      this.pos.y,
      this.col,
      alpha,
      this.weight
    );

    activeTips.push({
      x: this.pos.x,
      y: this.pos.y,
      col: this.col,
      size: this.weight,
    });

    if (random() < settings.nodeChance) {
      drawNodeSym(
        this.pos.x,
        this.pos.y,
        this.col,
        random(6, 18),
        random(18, 44)
      );
    }

    if (random() < settings.glyphChance) {
      drawGlyphSym(this.pos.x, this.pos.y, this.col);
    }

    const canBranch =
      random() < settings.branchChance &&
      agents.length < settings.maxAgents &&
      this.depth < 4 &&
      this.age > 18;

    if (canBranch) {
      const dir = this.angle + random([-1, 1]) * random(0.45, 1.1);
      const newCol = random() < 0.7 ? this.col : random(palette.colors);

      agents.push(
        new Grower(this.pos.x, this.pos.y, dir, newCol, this.depth + 1)
      );
    }

    this.life--;
    this.age++;

    if (this.life <= 0 || !insideBounds(this.pos.x, this.pos.y)) {
      this.alive = false;

      if (insideBounds(this.pos.x, this.pos.y)) {
        drawNodeSym(
          this.pos.x,
          this.pos.y,
          this.col,
          random(5, 14),
          random(18, 36)
        );
      }
    }
  }
}

// Draws one segment many times using rotation and optional mirroring
function drawSegmentSym(x1, y1, x2, y2, col, alpha, weight) {
  for (let i = 0; i < settings.symmetry; i++) {
    const p1 = rotatePoint(x1, y1, i, false);
    const p2 = rotatePoint(x2, y2, i, false);

    drawSegmentRaw(p1.x, p1.y, p2.x, p2.y, col, alpha, weight);

    if (settings.mirror) {
      const m1 = rotatePoint(x1, y1, i, true);
      const m2 = rotatePoint(x2, y2, i, true);

      drawSegmentRaw(
        m1.x,
        m1.y,
        m2.x,
        m2.y,
        col,
        alpha * 0.82,
        weight * 0.9
      );
    }
  }
}

function drawSegmentRaw(x1, y1, x2, y2, col, alpha, weight) {
  artLayer.strokeCap(ROUND);

  artLayer.stroke(palette.ink[0], palette.ink[1], palette.ink[2], alpha * 0.16);
  artLayer.strokeWeight(weight * 3.2);
  artLayer.line(x1, y1, x2, y2);

  artLayer.stroke(col[0], col[1], col[2], alpha);
  artLayer.strokeWeight(weight);
  artLayer.line(x1, y1, x2, y2);

  artLayer.stroke(0, 0, 100, alpha * 0.17);
  artLayer.strokeWeight(max(0.25, weight * 0.28));
  artLayer.line(x1, y1, x2, y2);
}

function drawNodeSym(x, y, col, size, alpha) {
  for (let i = 0; i < settings.symmetry; i++) {
    const p = rotatePoint(x, y, i, false);
    drawNodeRaw(p.x, p.y, col, size, alpha);

    if (settings.mirror) {
      const m = rotatePoint(x, y, i, true);
      drawNodeRaw(m.x, m.y, col, size * 0.85, alpha * 0.85);
    }
  }
}

function drawNodeRaw(x, y, col, size, alpha) {
  artLayer.noFill();

  artLayer.stroke(col[0], col[1] * 0.85, col[2], alpha * 0.36);
  artLayer.strokeWeight(1);
  artLayer.circle(x, y, size * 2.5);

  artLayer.noStroke();
  artLayer.fill(col[0], col[1], col[2], alpha);
  artLayer.circle(x, y, size * 0.52);

  artLayer.fill(0, 0, 100, alpha * 0.55);
  artLayer.circle(x - size * 0.08, y - size * 0.08, size * 0.16);
}

function drawGlyphSym(x, y, col) {
  const kind = floor(random(4));
  const size = random(8, 26);

  for (let i = 0; i < settings.symmetry; i++) {
    const p = rotatePoint(x, y, i, false);
    drawGlyphRaw(p.x, p.y, col, size, kind, i);

    if (settings.mirror) {
      const m = rotatePoint(x, y, i, true);
      drawGlyphRaw(m.x, m.y, col, size * 0.9, kind, i);
    }
  }
}

function drawGlyphRaw(x, y, col, size, kind, index) {
  artLayer.push();

  artLayer.translate(x, y);
  artLayer.rotate(index * 0.45 + stepCount * 0.002);

  artLayer.noFill();
  artLayer.stroke(col[0], col[1] * 0.75, col[2], 22);
  artLayer.strokeWeight(0.75);

  if (kind === 0) {
    artLayer.line(-size, 0, size, 0);
    artLayer.line(0, -size, 0, size);
  } else if (kind === 1) {
    artLayer.arc(0, 0, size * 2, size * 2, 0, PI * 1.25);
  } else if (kind === 2) {
    artLayer.rectMode(CENTER);
    artLayer.rect(0, 0, size, size);
    artLayer.rectMode(CORNER);
  } else {
    for (let a = 0; a < TWO_PI; a += TWO_PI / 5) {
      artLayer.line(0, 0, cos(a) * size, sin(a) * size);
    }
  }

  artLayer.pop();
}

// Rotates a point around the centre.
// The mirror option flips it first, which gives the artwork extra symmetry.
function rotatePoint(x, y, index, mirror) {
  let dx = x - centre.x;
  let dy = y - centre.y;

  if (mirror) {
    dx *= -1;
  }

  const angle = (TWO_PI / settings.symmetry) * index;

  return {
    x: centre.x + dx * cos(angle) - dy * sin(angle),
    y: centre.y + dx * sin(angle) + dy * cos(angle),
  };
}

// Draws the glowing ends of active agents
function drawActiveTips() {
  push();

  blendMode(BLEND);
  noStroke();

  for (const tip of activeTips) {
    const pulse = sin(frameCount * 0.18 + tip.x * 0.01) * 0.5 + 0.5;

    fill(tip.col[0], tip.col[1], tip.col[2], 28);
    circle(tip.x, tip.y, 8 + pulse * 7);

    fill(0, 0, 100, 40);
    circle(tip.x, tip.y, 2.5 + pulse * 2);
  }

  pop();
}

// Adds a final set of rings when the system finishes
function drawFinalSignature() {
  const c = random(palette.colors);

  artLayer.push();

  artLayer.noFill();
  artLayer.stroke(c[0], c[1], c[2], 18);
  artLayer.strokeWeight(1);

  for (let r = 90; r < min(width, height) * 0.42; r += 38) {
    artLayer.circle(centre.x, centre.y, r);
  }

  artLayer.pop();
}

function insideBounds(x, y) {
  return (
    x > bounds.x &&
    x < bounds.x + bounds.w &&
    y > bounds.y &&
    y < bounds.y + bounds.h
  );
}

// Blends two angles without jumping around at the 0 / TWO_PI boundary
function mixAngle(a, b, t) {
  return atan2(
    sin(a) * (1 - t) + sin(b) * t,
    cos(a) * (1 - t) + cos(b) * t
  );
}

function lerpAngle(a, b, t) {
  const diff = atan2(sin(b - a), cos(b - a));
  return a + diff * t;
}

function drawHUD() {
  noStroke();

  fill(0, 0, 0, 42);
  rect(12, height - 54, width - 24, 38, 10);

  fill(0, 0, 100, 78);
  textSize(11);
  textAlign(LEFT, CENTER);

  const progress = floor(map(stepCount, 0, maxSteps, 0, 100));
  const status = paused ? "PAUSED" : finished ? "COMPLETE" : "GROWING";

  text(
    `GROWING SYSTEM  |  ${palette.name}  |  seed ${seed}  |  gen ${generation}  |  ${progress}%  |  ${status}  |  [R] new  [S] save  [P] pause  [H] hide`,
    24,
    height - 34
  );
}

function keyPressed() {
  if (key === "r" || key === "R") {
    generate();
  }

  if (key === "s" || key === "S") {
    saveCanvas(`growing_system_${seed}`, "png");
  }

  if (key === "p" || key === "P") {
    paused = !paused;
  }

  if (key === "h" || key === "H") {
    showHUD = !showHUD;
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  generate();
}
 // Signal / Noise
// A microphone-based audio visualiser made with p5.js.
// Click the screen to start the microphone.
// Press 1–4 to switch between visual modes.

let audioCtx;
let analyser;
let sourceNode;
let micStream;

let freqData;
let waveData;

let audioReady = false;
let audioError = "";

let mode = 1;
 
const FFT_SIZE = 2048;

// Used for the Ink Fracture effect
let inkNodes = [];

// Main colour palette
const COL = {
  amber: [28, 80, 96],
  ivory: [42, 25, 98],
  teal: [192, 70, 88],
  rust: [16, 85, 90],
  slate: [220, 30, 75],
  bone: [38, 15, 95],
  rose: [345, 50, 90],
  dark: [0, 0, 4],
};

function setup() {
  createCanvas(windowWidth, windowHeight);
  colorMode(HSB, 360, 100, 100, 100);
  angleMode(DEGREES);
  textFont("monospace");

  buildInkNodes();
}

function draw() {
  if (!audioReady) {
    drawStartScreen();
    return;
  }

  // Get the latest microphone frequency and waveform data
  analyser.getByteFrequencyData(freqData);
  analyser.getByteTimeDomainData(waveData);

  const audio = analyseAudio();

  // A transparent background gives the visuals a trail effect
  background(0, 0, 4, 20);

  if (mode === 1) drawBloomSpectrum(audio);
  if (mode === 2) drawDJLightRig(audio);
  if (mode === 3) drawInkFracture(audio);
  if (mode === 4) drawSonicCartography(audio);

  drawHUD(audio);
}

// Microphone and audio setup
async function startMic() {
  try {
    audioError = "";

    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();

      analyser = audioCtx.createAnalyser();
      analyser.fftSize = FFT_SIZE;
      analyser.smoothingTimeConstant = 0.86;

      freqData = new Uint8Array(analyser.frequencyBinCount);
      waveData = new Uint8Array(analyser.fftSize);
    }

    if (audioCtx.state === "suspended") {
      await audioCtx.resume();
    }

    micStream = await navigator.mediaDevices.getUserMedia({
      video: false,
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });

    sourceNode = audioCtx.createMediaStreamSource(micStream);
    sourceNode.connect(analyser);

    audioReady = true;
  } catch (err) {
    audioReady = false;
    audioError =
      "Microphone did not start. Allow microphone permission, then refresh.";
    console.error(err);
  }
}

// Turns the raw microphone data into useful values:
// bass, low mids, mids, treble, and volume.
function analyseAudio() {
  const bass = getEnergy(20, 140);
  const lowMid = getEnergy(140, 400);
  const mid = getEnergy(400, 2600);
  const treble = getEnergy(2600, 9000);

  let sum = 0;

  for (let i = 0; i < waveData.length; i++) {
    const v = (waveData[i] - 128) / 128;
    sum += v * v;
  }

  const rms = sqrt(sum / waveData.length);
  const vol = constrain(rms * 2.8, 0, 1);

  return {
    spectrum: freqData,
    waveform: waveData,
    bass,
    lowMid,
    mid,
    treble,
    vol,
  };
}

// Finds the average audio energy inside a frequency range
function getEnergy(minHz, maxHz) {
  if (!audioCtx || !analyser) return 0;

  const nyquist = audioCtx.sampleRate / 2;
  const start = floor(map(minHz, 0, nyquist, 0, freqData.length - 1));
  const end = floor(map(maxHz, 0, nyquist, 0, freqData.length - 1));

  let total = 0;
  let count = 0;

  for (let i = max(0, start); i <= min(freqData.length - 1, end); i++) {
    total += freqData[i];
    count++;
  }

  return count > 0 ? total / count : 0;
}

// Mode 1: Bloom Spectrum
// A circular flower-like shape that reacts to the sound spectrum.
function drawBloomSpectrum(audio) {
  const spectrum = audio.spectrum;
  const bass = audio.bass;
  const vol = audio.vol;

  push();
  translate(width / 2, height / 2);

  const numBins = 260;
  const baseR = 70 + bass * 0.32;

  const layers = [
    { hue: 28, sat: 78, bri: 96, alpha: 70, offset: 0, scale: 1.0 },
    { hue: 42, sat: 35, bri: 100, alpha: 44, offset: 38, scale: 0.75 },
    { hue: 16, sat: 88, bri: 88, alpha: 30, offset: 78, scale: 0.52 },
  ];

  for (const layer of layers) {
    stroke(layer.hue, layer.sat, layer.bri, layer.alpha);
    strokeWeight(0.9);
    noFill();

    beginShape();

    for (let i = 0; i <= numBins; i++) {
      const a = map(i, 0, numBins, 0, 360);
      const bin = constrain(floor(i * 1.7), 0, spectrum.length - 1);

      let r = map(
        spectrum[bin],
        0,
        255,
        baseR + layer.offset,
        baseR + layer.offset + 180 * layer.scale
      );

      r += sin(a * 9 + frameCount * 1.5) * 8 * vol;

      curveVertex(r * cos(a), r * sin(a));
    }

    endShape(CLOSE);
  }

  const core = map(bass, 0, 255, 14, 64);

  noStroke();

  for (let g = 8; g > 0; g--) {
    fill(32, 65, 100, g * 4);
    ellipse(0, 0, core * g * 0.55, core * g * 0.55);
  }

  fill(44, 20, 100, 95);
  ellipse(0, 0, core * 0.45, core * 0.45);

  pop();
}

// Mode 2: DJ Light Rig
// A concert-style lighting effect with beams, lasers, and a glowing LED wall.
function drawDJLightRig(audio) {
  const spectrum = audio.spectrum;
  const bass = audio.bass;
  const mid = audio.mid;
  const treble = audio.treble;
  const vol = audio.vol;

  push();

  // Changes the lighting pattern every couple of seconds
  const cue = floor(frameCount / 120);
  randomSeed(cue * 999);

  background(0, 0, 3, 28);

  // Soft glow near the bottom to make it feel like a stage
  noStroke();

  for (let i = 0; i < 12; i++) {
    const alpha = map(i, 0, 11, 18, 1);
    fill(28, 70, 95, alpha);
    ellipse(width / 2, height * 0.92, width * (0.15 + i * 0.11), height * 0.04);
  }

  // Bright flash when the bass is strong
  if (bass > 125) {
    noStroke();
    fill(42, 20, 100, map(bass, 125, 255, 4, 18));
    rect(0, 0, width, height);
  }

  blendMode(ADD);

  const lightCount = 10;
  const stageY = height * 0.9;
  const rigY = height * 0.08;

  // Moving stage beams
  for (let i = 0; i < lightCount; i++) {
    const side = i < lightCount / 2 ? -1 : 1;
    const pairIndex = i % (lightCount / 2);

    const x = map(pairIndex, 0, lightCount / 2 - 1, width * 0.18, width * 0.82);
    const mirrorX = side === -1 ? x : width - x;

    const sweep =
      sin(frameCount * 0.9 + pairIndex * 35 + cue * 20) *
      map(mid, 0, 255, 40, width * 0.32);

    const targetX = width / 2 + sweep * side;
    const targetY = stageY - map(vol, 0, 1, 20, height * 0.28);

    const hue = random([18, 28, 42, 192, 220, 345]);
    const beamAlpha = map(vol, 0, 1, 10, 45);
    const beamWidth = map(bass, 0, 255, 18, 75);

    noStroke();
    fill(hue, 70, 95, beamAlpha);

    beginShape();
    vertex(mirrorX - 10, rigY);
    vertex(mirrorX + 10, rigY);
    vertex(targetX + beamWidth, targetY);
    vertex(targetX - beamWidth, targetY);
    endShape(CLOSE);

    fill(hue, 45, 100, 80);
    ellipse(mirrorX, rigY, 10 + vol * 20, 10 + vol * 20);
  }

  // Thin laser lines controlled mostly by treble
  const laserCount = 22;

  for (let i = 0; i < laserCount; i++) {
    const angle = map(i, 0, laserCount - 1, -65, 65);
    const pulse = spectrum[floor(map(i, 0, laserCount - 1, 400, 900))] / 255;

    stroke(192, 70, 100, pulse * map(treble, 0, 255, 5, 70));
    strokeWeight(0.4 + pulse * 1.8);

    const startX = width / 2;
    const startY = height * 0.18;
    const len = height * 1.1;

    const movingAngle = angle + sin(frameCount * 1.4 + i * 13) * 10;

    line(
      startX,
      startY,
      startX + cos(movingAngle + 90) * len,
      startY + sin(movingAngle + 90) * len
    );
  }

  // Circular LED wall
  translate(width / 2, height * 0.45);

  const rings = 6;

  for (let r = 0; r < rings; r++) {
    const dots = 42;
    const radius = 45 + r * 42;

    for (let i = 0; i < dots; i++) {
      const a = map(i, 0, dots, 0, 360);
      const bin = floor(
        map(i + r * 10, 0, dots + rings * 10, 0, spectrum.length - 1)
      );

      const e = spectrum[bin] / 255;
      const chase = sin(frameCount * 2.2 + i * 18 + r * 40);
      const brightness = map(chase, -1, 1, 15, 100) * e;
      const hue = 25 + r * 4 + e * 35;

      noStroke();
      fill(hue, 65, brightness, 55);
      ellipse(radius * cos(a), radius * sin(a), 2 + e * 10);
    }
  }

  // Bass-reactive glowing orb
  const orb = map(bass, 0, 255, 20, 120);

  noStroke();

  for (let g = 8; g > 0; g--) {
    fill(28, 75, 100, g * 5);
    ellipse(0, 0, orb * g * 0.28);
  }

  fill(42, 20, 100, 85);
  ellipse(0, 0, orb * 0.35);

  blendMode(BLEND);
  pop();
}

// Creates the points used in the Ink Fracture mode
function buildInkNodes() {
  inkNodes = [];

  const NODE_COUNT = 52;

  for (let i = 0; i < NODE_COUNT; i++) {
    inkNodes.push({
      x: random(width * 0.08, width * 0.92),
      y: random(height * 0.1, height * 0.9),
      angle: random(360),
      energy: 0,
      branchA: random(-55, 55),
      branchB: random(-55, 55),
      lenBoost: random(0.75, 1.25),
      col: random([COL.bone, COL.rust, COL.teal, COL.rose]),
    });
  }
}

// Mode 3: Ink Fracture
// Glowing lines grow and branch depending on the audio frequencies.
function drawInkFracture(audio) {
  const spectrum = audio.spectrum;
  const bass = audio.bass;
  const vol = audio.vol;

  push();

  noStroke();
  fill(220, 18, 12, 5);
  ellipse(width / 2, height / 2, width * 0.75, height * 0.75);

  blendMode(ADD);

  for (let i = 0; i < inkNodes.length; i++) {
    const node = inkNodes[i];

    const bin = floor(map(i, 0, inkNodes.length - 1, 0, 360));
    const target = spectrum[bin] / 255;

    node.energy = lerp(node.energy, target, 0.16);

    const e = node.energy;
    if (e < 0.035) continue;

    const pulse = sin(frameCount * 1.8 + i * 9) * 0.5 + 0.5;
    const mainLen = (55 + e * 135 + bass * 0.12) * node.lenBoost;

    const ex = node.x + cos(node.angle) * mainLen;
    const ey = node.y + sin(node.angle) * mainLen;

    const c = node.col;

    // Soft glow around each line
    stroke(c[0], c[1] * 0.35, 100, e * 18);
    strokeWeight(7);
    line(node.x, node.y, ex, ey);

    // Thin bright line on top
    stroke(c[0], c[1] * 0.12, 100, e * 85);
    strokeWeight(0.8);
    line(node.x, node.y, ex, ey);

    // Stronger sounds create small branches
    if (e > 0.18) {
      drawFractureBranch(node, node.angle + node.branchA, mainLen * 0.45, e, c);
      drawFractureBranch(node, node.angle + node.branchB, mainLen * 0.35, e, c);
    }

    noStroke();
    fill(c[0], c[1] * 0.25, 100, e * 65);
    ellipse(node.x, node.y, 4 + e * 13);

    fill(c[0], c[1] * 0.1, 100, e * 90);
    ellipse(ex, ey, 2 + e * 7);

    if (e > 0.32 && i % 3 === 0) {
      fill(42, 10, 100, e * 65);
      ellipse(
        ex + sin(frameCount * 3 + i) * 9,
        ey + cos(frameCount * 2.5 + i) * 9,
        2 + e * 4
      );
    }

    node.angle += 0.12 * e + 0.01 * pulse;
  }

  // A simple pulse ring appears when the sound is louder
  if (bass > 115 || vol > 0.13) {
    noFill();

    for (let r = 0; r < 2; r++) {
      stroke(28 + r * 10, 55, 100, 22 - r * 8);
      strokeWeight(1.5 - r * 0.4);

      const size = map(bass, 0, 255, 90, 280) + r * 55;
      ellipse(width / 2, height / 2, size, size);
    }
  }

  blendMode(BLEND);
  pop();
}

function drawFractureBranch(node, angle, len, e, c) {
  const bx = node.x + cos(angle) * len;
  const by = node.y + sin(angle) * len;

  stroke(c[0], c[1] * 0.25, 100, e * 18);
  strokeWeight(3);
  line(node.x, node.y, bx, by);

  stroke(c[0], c[1] * 0.1, 100, e * 58);
  strokeWeight(0.55);
  line(node.x, node.y, bx, by);

  noStroke();
  fill(c[0], c[1] * 0.25, 100, e * 55);
  ellipse(bx, by, 2 + e * 5);
}

// Mode 4: Sonic Cartography
// The audio is drawn like a moving topographic map.
function drawSonicCartography(audio) {
  const spectrum = audio.spectrum;
  const bass = audio.bass;
  const mid = audio.mid;
  const treble = audio.treble;
  const vol = audio.vol;

  push();
  translate(width / 2, height / 2);

  rotate(sin(frameCount * 0.12) * 1.4);

  const maxR = min(width, height) * 0.46;
  const layers = 30;

  blendMode(ADD);

  // Glowing centre point
  noStroke();

  for (let g = 9; g > 0; g--) {
    fill(32, 60, 95, g * 3.2);
    ellipse(0, 0, bass * 0.18 * g + vol * 80);
  }

  // Rings shaped by the sound spectrum
  for (let l = 0; l < layers; l++) {
    const baseRadius = map(l, 0, layers - 1, 36, maxR);
    const binBase = floor(map(l, 0, layers - 1, 0, spectrum.length - 1));
    const layerEnergy = spectrum[binBase] / 255;

    const h = 22 + l * 0.55;
    const a = map(l, 0, layers - 1, 58, 10);

    stroke(h, 58, 96, a);
    strokeWeight(map(l, 0, layers - 1, 1.9, 0.35));
    noFill();

    beginShape();

    for (let deg = 0; deg <= 360; deg += 3) {
      const bin = floor(map(deg, 0, 360, 0, spectrum.length - 1));
      const e = spectrum[(bin + binBase) % spectrum.length] / 255;

      const fineWave = sin(deg * 4 + frameCount * 1.1 + l * 8) * 18 * e;
      const slowWave =
        cos(deg * 7 - frameCount * 0.65 + l * 3) * 10 * layerEnergy;
      const bassPush =
        map(bass, 0, 255, 0, 30) * sin(deg * 2 + frameCount * 0.8);

      const r = baseRadius + fineWave + slowWave + bassPush * 0.35;

      curveVertex(r * cos(deg), r * sin(deg));
    }

    endShape(CLOSE);
  }

  // Small particles orbiting around the map
  noStroke();

  for (let i = 0; i < 150; i++) {
    const deg = (i * 137.5 + frameCount * 0.22) % 360;
    const bin = floor(map(i, 0, 149, 0, spectrum.length - 1));
    const e = spectrum[bin] / 255;

    const r = map(i, 0, 149, 50, maxR * 1.06) + e * 80 + vol * 35;
    const size = 0.8 + e * 4.5;

    fill(42, 18, 100, e * 62);
    ellipse(r * cos(deg), r * sin(deg), size, size);
  }

  // Treble adds small spoke details around the outside
  const spokes = 16;

  for (let s = 0; s < spokes; s++) {
    const deg = map(s, 0, spokes, 0, 360);
    const strength = map(treble, 0, 255, 10, maxR * 0.65);

    stroke(COL.teal[0], COL.teal[1], COL.teal[2], 16);
    strokeWeight(0.5);

    line(
      cos(deg) * (maxR - strength),
      sin(deg) * (maxR - strength),
      cos(deg) * maxR,
      sin(deg) * maxR
    );
  }

  noStroke();
  fill(COL.ivory[0], COL.ivory[1], COL.ivory[2], map(mid, 0, 255, 8, 34));
  ellipse(0, 0, 6 + vol * 35);

  blendMode(BLEND);
  pop();
}

// Small text display at the bottom of the screen
function drawHUD(audio) {
  const names = [
    "",
    "Bloom Spectrum",
    "DJ Light Rig",
    "Ink Fracture",
    "Sonic Cartography",
  ];

  push();
  resetMatrix();

  noStroke();
  fill(0, 0, 0, 38);
  rect(12, height - 48, width - 24, 34, 10);

  fill(0, 0, 88, 72);
  textSize(11);
  textAlign(LEFT, CENTER);

  const volumeText = audio ? nf(audio.vol, 1, 2) : "0.00";

  text(
    `MIC INPUT  |  ${names[mode]}  |  volume ${volumeText}  |  [1][2][3][4] switch effects`,
    26,
    height - 31
  );

  pop();2
}

// Opening screen before the microphone starts
function drawStartScreen() {
  colorMode(RGB);
  background(10);

  fill(235);
  noStroke();
  textAlign(CENTER, CENTER);
  textSize(22);
  text("SIGNAL / NOISE", width / 2, height / 2 - 76);

  textSize(15);
  fill(210);
  text("Click anywhere to start microphone input", width / 2, height / 2 - 24);

  fill(150);
  textSize(13);
  text("Use keys 1, 2, 3, 4 to change visual effects", width / 2, height / 2 + 12);
  text("Play music out loud or speak near the microphone", width / 2, height / 2 + 36);

  if (audioError.length > 0) {
    fill(255, 120, 90);
    textSize(12);
    text(audioError, width / 2, height / 2 + 84);
  }

  colorMode(HSB, 360, 100, 100, 100);
}

// Starts the microphone after the user clicks
function mousePressed() {
  if (!audioReady) {
    startMic();
  }
}

// Switches between the four visual modes
function keyPressed() {
  if (key === "1") mode = 1;
  if (key === "2") mode = 2;
  if (key === "3") mode = 3;
  if (key === "4") mode = 4;
}

// Keeps the canvas full screen if the browser window changes size
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  buildInkNodes();
}
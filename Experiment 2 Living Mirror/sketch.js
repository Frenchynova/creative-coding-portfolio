// Living Mirror
// A webcam-based visualiser made with p5.js.
// It turns the camera image into circles, ASCII characters, or flow lines.
// Press 1–3 to change modes, and use the arrow keys to change detail level.

let cam;
let camReady = false;

let pixelMode = 1;
let gridSize = 14;

// Characters arranged from darkest to brightest
const ASCII = " .:-=+*#%@";

function setup() {
  createCanvas(windowWidth, windowHeight);
  colorMode(HSB, 360, 100, 100, 100);
  angleMode(RADIANS);

  // Start the webcam and mark it as ready once it loads
  cam = createCapture(
    { video: { width: 640, height: 480 } },
    () => {
      camReady = true;
    }
  );

  cam.hide();
}

function draw() {
  background(0, 0, 5);

  if (!camReady) {
    drawFallback();
    return;
  }

  cam.loadPixels();

  const scaleX = cam.width / width;
  const scaleY = cam.height / height;

  // Move across the screen in grid steps instead of checking every pixel.
  // This keeps the sketch faster and gives it a stylised pixel look.
  for (let x = 0; x < width; x += gridSize) {
    for (let y = 0; y < height; y += gridSize) {
      // Read a mirrored webcam pixel so the camera feels natural to use
      const camX = cam.width - 1 - constrain(floor(x * scaleX), 0, cam.width - 1);
      const camY = constrain(floor(y * scaleY), 0, cam.height - 1);
      const idx = (camX + camY * cam.width) * 4;

      const r = cam.pixels[idx];
      const g = cam.pixels[idx + 1];
      const b = cam.pixels[idx + 2];

      const brightness = (r + g + b) / 3 / 255;

      const cx = x + gridSize / 2;
      const cy = y + gridSize / 2;

      // The mouse slightly pulls the marks around.
      // Holding the mouse button reverses it, making the marks push away.
      let drawX = cx;
      let drawY = cy;

      const dx = mouseX - cx;
      const dy = mouseY - cy;
      const mouseDist = sqrt(dx * dx + dy * dy);
      const pullRadius = 130;

      if (mouseDist < pullRadius && mouseDist > 0) {
        const force = map(
          mouseDist,
          0,
          pullRadius,
          mouseIsPressed ? 0.55 : 0.18,
          0
        );

        const direction = mouseIsPressed ? -1 : 1;

        drawX += (dx / mouseDist) * force * pullRadius * direction;
        drawY += (dy / mouseDist) * force * pullRadius * direction;
      }

      if (pixelMode === 1) {
        drawCircle(drawX, drawY, brightness, r, g, b);
      }

      if (pixelMode === 2) {
        drawASCII(drawX, drawY, brightness);
      }

      if (pixelMode === 3) {
        drawFlowLine(drawX, drawY, brightness, mouseDist, pullRadius);
      }
    }
  }

  drawHUD();
}

// Mode 1: Circle Pixels
// Bright parts of the webcam image become larger glowing dots.
function drawCircle(x, y, bright, r, g, b) {
  const size = bright * gridSize * 0.51;

  if (size < 0.5) return;

  // Pick a colour based on which camera channel is strongest
  let hue;
  let saturation;

  if (r >= g && r >= b) {
    hue = map(r, 0, 255, 15, 40);
    saturation = 100;
  } else if (b >= r && b >= g) {
    hue = map(b, 0, 255, 195, 230);
    saturation = 100;
  } else {
    hue = map(g, 0, 255, 130, 160);
    saturation = 100;
  }

  const bri = map(bright, 0, 1, 30, 100);

  noStroke();
  fill(hue, saturation, bri, 88);
  ellipse(x, y, size, size);

  // Add a soft glow only on brighter areas
  if (bright > 0.55) {
    fill(hue, saturation * 0.4, 100, 20);
    ellipse(x, y, size * 2.1, size * 2.1);
  }
}

// Mode 2: ASCII Map
// Each grid cell becomes a character based on its brightness.
function drawASCII(x, y, bright) {
  if (bright < 0.04) return;

  let charIndex = floor(map(bright, 0, 1, 0, ASCII.length - 1));
  charIndex = constrain(charIndex, 0, ASCII.length - 1);

  const ch = ASCII[charIndex];

  const size = gridSize * 0.85;
  let alpha = map(bright, 0, 1, 25, 95);

  // A warm monochrome colour range
  const hue = map(bright, 0, 1, 220, 38);
  const saturation = map(bright, 0, 1, 15, 20);
  const bri = map(bright, 0, 1, 35, 98);

  // Adds a small shimmer to mid-bright areas
  if (bright > 0.3 && bright < 0.75) {
    const shimmer = sin(x * 0.04 + y * 0.03 + frameCount * 0.08) * 0.5 + 0.5;
    alpha *= 0.7 + shimmer * 0.3;
  }

  noStroke();
  fill(hue, saturation, bri, alpha);
  textAlign(CENTER, CENTER);
  textSize(size);
  text(ch, x, y);
}

// Mode 3: Flow Lines
// The webcam image becomes small moving strokes guided by noise.
function drawFlowLine(x, y, bright, mouseDist, pullRadius) {
  if (bright < 0.07) return;

  // Perlin noise gives each line a smooth direction
  let angle = noise(x * 0.005, y * 0.005, frameCount * 0.006) * TWO_PI * 2;

  // Near the mouse, the lines turn toward the cursor
  if (mouseDist < pullRadius) {
    const blend = map(mouseDist, 0, pullRadius, 0.75, 0);
    const toMouse = atan2(mouseY - y, mouseX - x);

    angle = lerp(angle, toMouse, blend);
  }

  const len = bright * gridSize * 1.4;
  const weight = map(bright, 0, 1, 0.3, 2.4);

  // Dark areas are cooler, bright areas become warmer
  const hue = map(bright, 0, 1, 200, 32);
  const saturation = map(bright, 0, 1, 60, 80);
  const bri = map(bright, 0, 1, 55, 98);
  const alpha = map(bright, 0, 1, 25, 92);

  const halfX = cos(angle) * len / 2;
  const halfY = sin(angle) * len / 2;

  stroke(hue, saturation, bri, alpha);
  strokeWeight(weight);
  line(x - halfX, y - halfY, x + halfX, y + halfY);
}

// Small text display at the bottom of the screen
function drawHUD() {
  const names = ["", "Circles [1]", "ASCII Map [2]", "Flow Lines [3]"];

  push();

  noStroke();
  fill(0, 0, 80, 40);
  textSize(11);
  textAlign(LEFT, BOTTOM);

  text(
    `Mode: ${names[pixelMode]}  |  Grid: ${gridSize}px [↑/↓]  |  Mouse attract / click repel`,
    16,
    height - 14
  );

  pop();
}

// Message shown while waiting for webcam permission
function drawFallback() {
  colorMode(RGB);

  fill(220);
  noStroke();
  textAlign(CENTER, CENTER);
  textSize(18);
  text("Allow camera access to begin.", width / 2, height / 2);

  colorMode(HSB, 360, 100, 100, 100);
}

// Keyboard controls
function keyPressed() {
  if (key === "1") pixelMode = 1;
  if (key === "2") pixelMode = 2;
  if (key === "3") pixelMode = 3;

  if (keyCode === UP_ARROW) {
    gridSize = constrain(gridSize - 2, 6, 40);
  }

  if (keyCode === DOWN_ARROW) {
    gridSize = constrain(gridSize + 2, 6, 40);
  }
}

// Keep the canvas full screen when the browser size changes
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}
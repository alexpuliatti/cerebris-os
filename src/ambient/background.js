/* ============================================================
   CEREBRIS OS — Ambient Background
   Generative gradient mesh that responds to cognitive state.
   ============================================================ */

import { store } from '../core/state.js';

let canvas, ctx;
let animFrame;
let time = 0;

// Color palettes for different cognitive states
const palettes = {
  relaxed:     { a: [15, 20, 45],   b: [20, 30, 55],   c: [12, 18, 38],   speed: 0.3 },
  focused:     { a: [12, 22, 52],   b: [18, 28, 58],   c: [10, 16, 42],   speed: 0.4 },
  flow:        { a: [18, 25, 48],   b: [28, 32, 45],   c: [15, 20, 40],   speed: 0.2 },
  overwhelmed: { a: [10, 12, 28],   b: [14, 16, 32],   c: [8, 10, 24],    speed: 0.15 },
  drowsy:      { a: [18, 20, 40],   b: [22, 24, 48],   c: [14, 16, 35],   speed: 0.25 },
};

let currentPalette = palettes.relaxed;
let targetPalette = palettes.relaxed;
let lerpFactor = 0;

// Simplex-like noise for smooth gradients
function noise(x, y, t) {
  return (
    Math.sin(x * 0.8 + t * 0.7) *
    Math.cos(y * 0.6 + t * 0.5) *
    Math.sin((x + y) * 0.4 + t * 0.3) +
    Math.sin(x * 1.2 - t * 0.4) *
    Math.cos(y * 0.9 + t * 0.6) * 0.5
  ) * 0.5 + 0.5;
}

function lerpColor(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

export function initAmbient() {
  canvas = document.getElementById('ambient-canvas');
  ctx = canvas.getContext('2d');

  resize();
  window.addEventListener('resize', resize);

  // React to EEG state changes
  store.subscribe('eegState', (state) => {
    targetPalette = palettes[state] || palettes.relaxed;
    lerpFactor = 0;
  });

  animate();
}

function resize() {
  // Render at lower resolution for performance
  const scale = 0.25;
  canvas.width = window.innerWidth * scale;
  canvas.height = window.innerHeight * scale;
  canvas.style.width = '100%';
  canvas.style.height = '100%';
}

function animate() {
  const w = canvas.width;
  const h = canvas.height;
  const speed = currentPalette.speed;

  time += 0.008 * speed;

  // Lerp palette
  if (lerpFactor < 1) {
    lerpFactor = Math.min(1, lerpFactor + 0.005);
    currentPalette = {
      a: lerpColor(currentPalette.a, targetPalette.a, lerpFactor * 0.02),
      b: lerpColor(currentPalette.b, targetPalette.b, lerpFactor * 0.02),
      c: lerpColor(currentPalette.c, targetPalette.c, lerpFactor * 0.02),
      speed: currentPalette.speed + (targetPalette.speed - currentPalette.speed) * lerpFactor * 0.02,
    };
  }

  const imageData = ctx.createImageData(w, h);
  const data = imageData.data;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = x / w;
      const ny = y / h;

      const n1 = noise(nx * 3, ny * 3, time);
      const n2 = noise(nx * 2 + 5, ny * 2 + 5, time * 0.7);

      const col = lerpColor(
        lerpColor(currentPalette.a, currentPalette.b, n1),
        currentPalette.c,
        n2 * 0.4
      );

      const idx = (y * w + x) * 4;
      data[idx]     = Math.floor(col[0]);
      data[idx + 1] = Math.floor(col[1]);
      data[idx + 2] = Math.floor(col[2]);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imageData, 0, 0);
  animFrame = requestAnimationFrame(animate);
}

export function destroyAmbient() {
  cancelAnimationFrame(animFrame);
  window.removeEventListener('resize', resize);
}
